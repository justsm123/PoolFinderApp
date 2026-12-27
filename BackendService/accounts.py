"""Local PoolFinder account API, served under /api by the frontend proxy."""
import subprocess
from pathlib import Path
import hashlib
import json
import os
import re
import secrets
from contextlib import closing

import mysql.connector
from flask import Flask, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from werkzeug.middleware.proxy_fix import ProxyFix

import db_config
from recovery import recovery, init_recovery

app = Flask(__name__)
app.register_blueprint(recovery)
if os.getenv('POOL_TRUST_PROXY') == '1':
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1)
app.config['MAX_CONTENT_LENGTH'] = 16384
TYPES = {'Public', 'Private Rental', 'Hotel', 'Community', 'Athletic Club'}
FEATURES = {'Indoor', 'Outdoor', 'Heated', 'Saltwater', 'Lap Lanes', 'Accessibility', 'Kiddie Pool'}


def connect():
    return mysql.connector.connect(
        host=db_config.HOST, port=int(db_config.PORT), database=db_config.DATABASE,
        user=os.getenv('POOL_DB_USER', db_config.USER),
        password=os.getenv('POOL_DB_PASSWORD', db_config.PW), connection_timeout=5)


def sync_directory(cursor, *, apply=False):
    """Compare the generated snapshot with MySQL. The caller owns the transaction."""
    rows = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {pools} from './src/data/seed.js'; console.log(JSON.stringify(pools))"
    ], cwd=Path(__file__).resolve().parents[1]))
    cursor.execute('SELECT pool_id, position_index, listing FROM directory_pools')
    existing = {key: (position, json.loads(data)) for key, position, data in cursor}
    seen = set()
    inserts, updates = [], []
    for position, row in enumerate(rows):
        key = str(row['id'])
        if key in seen or not re.fullmatch(r'[a-zA-Z0-9_-]{1,100}', key):
            raise ValueError(f'Duplicate or invalid pool ID {key!r}')
        seen.add(key)
        if key not in existing:
            inserts.append((key, position, json.dumps(row)))
        elif existing[key] != (position, row):
            updates.append((position, json.dumps(row), key))
    if apply:
        for start in range(0, len(inserts), 250):
            cursor.executemany(
                'INSERT INTO directory_pools (pool_id,position_index,listing) VALUES (%s,%s,%s)',
                inserts[start:start + 250])
        if updates:
            cursor.executemany(
                'UPDATE directory_pools SET position_index=%s, listing=%s WHERE pool_id=%s',
                updates)
    return len(inserts), len(updates), len(existing.keys() - seen)


def init_db():
    with closing(connect()) as db, closing(db.cursor()) as cursor:
        cursor.execute("""CREATE TABLE IF NOT EXISTS pool_accounts (
            id BIGINT PRIMARY KEY AUTO_INCREMENT,
            email VARCHAR(254) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            preferences JSON NOT NULL
        ) ENGINE=InnoDB""")
        cursor.execute("""CREATE TABLE IF NOT EXISTS pool_sessions (
            digest BINARY(32) PRIMARY KEY,
            account_id BIGINT NOT NULL,
            expires DATETIME NOT NULL,
            INDEX (expires),
            FOREIGN KEY (account_id) REFERENCES pool_accounts(id) ON DELETE CASCADE
        ) ENGINE=InnoDB""")


        cursor.execute("""CREATE TABLE IF NOT EXISTS directory_pools (
            pool_id VARCHAR(100) PRIMARY KEY, position_index INT NOT NULL, listing JSON NOT NULL
        ) ENGINE=InnoDB""")
        cursor.execute("""CREATE TABLE IF NOT EXISTS page_visits (
            id BIGINT AUTO_INCREMENT PRIMARY KEY, ip_address VARCHAR(45) NOT NULL,
            page VARCHAR(120) NOT NULL, visited_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX (visited_at)
        ) ENGINE=InnoDB""")
        cursor.execute("""CREATE TABLE IF NOT EXISTS contact_requests (
            id BIGINT AUTO_INCREMENT PRIMARY KEY, email VARCHAR(254) NOT NULL,
            message TEXT NOT NULL, category VARCHAR(32) NOT NULL,
            status VARCHAR(20) DEFAULT 'new', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB""")
        init_recovery(cursor)
        cursor.execute("SHOW COLUMNS FROM contact_requests")
        columns = {row[0] for row in cursor.fetchall()}
        for field, size in [('name', 100), ('subject', 160), ('related', 500)]:
            if field not in columns:
                cursor.execute(f"ALTER TABLE contact_requests ADD COLUMN {field} VARCHAR({size})")
        cursor.execute('SELECT COUNT(*) FROM directory_pools')
        if not cursor.fetchone()[0] or os.getenv('POOL_SYNC_ON_START') == '1':
            sync_directory(cursor, apply=True)
            db.commit()


@app.get('/api/pools')
def directory():
    g.cursor.execute('SELECT listing FROM directory_pools ORDER BY position_index')
    return app.response_class('[' + ','.join(r['listing'] for r in g.cursor) + ']',
                              mimetype='application/json')


@app.post('/api/visits')
def visit():
    page = g.data.get('page')
    if not isinstance(page, str) or not re.fullmatch(
            r'/(?:account|forgot-password|reset-password|contact|map|search|my-oasis|pool/[a-zA-Z0-9_-]{1,100}|404)?', page):
        return jsonify(error='Invalid page'), 400
    g.cursor.execute('INSERT INTO page_visits (ip_address,page) VALUES (%s,%s)',
                     (request.remote_addr, page))
    g.cursor.execute('DELETE FROM page_visits WHERE visited_at < NOW() - INTERVAL 30 DAY')
    g.db.commit()
    return '', 204


@app.post('/api/contact')
def contact():
    email, message = g.data.get('email'), g.data.get('message')
    if not isinstance(email, str) or len(email) > 254 or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email):
        return jsonify(error='Enter a valid email.'), 400
    if not isinstance(message, str) or not 1 <= len(message.strip()) <= 2000:
        return jsonify(error='Enter a message of up to 2000 characters.'), 400
    details = {}
    for field, size in [('name', 100), ('subject', 160), ('related', 500)]:
        value = g.data.get(field, '')
        if not isinstance(value, str) or len(value) > size:
            return jsonify(error=f'Invalid {field} field.'), 400
        details[field] = value.strip()
    if 'subject' in g.data and not details['subject']:
        return jsonify(error='Enter a subject.'), 400
    category = g.data.get('category')
    if category is not None and category not in ('general', 'account', 'listing', 'feedback'):
        return jsonify(error='Select a valid category.'), 400
    category = category or infer_category(message)
    g.cursor.execute("""INSERT INTO contact_requests (email,message,category,name,subject,related)
        VALUES (%s,%s,%s,%s,%s,%s)""",
        (email.strip(), message.strip(), category, details['name'], details['subject'], details['related']))
    g.db.commit()
    return jsonify(ticket=g.cursor.lastrowid), 201


def infer_category(message):
    for label, pattern in [('account', r'login|log in|password|register|sign up|account'),
                           ('listing', r'pool|address|hours|closed|listing|price')]:
        if re.search(pattern, message, re.I):
            return label
    return 'general'


@app.before_request
def prepare():
    if request.method in ('POST', 'PUT'):
        g.data = request.get_json(silent=True)
        if not isinstance(g.data, dict):
            return jsonify(error='Expected JSON.'), 400
    g.db = connect()
    g.cursor = g.db.cursor(dictionary=True)
    if request.endpoint in ('profile', 'logout'):
        token = request.headers.get('Authorization', '').removeprefix('Bearer ')
        g.digest = hashlib.sha256(token.encode()).digest()
        g.cursor.execute("""SELECT a.id, a.email, a.preferences FROM pool_accounts a
            JOIN pool_sessions s ON a.id=s.account_id
            WHERE s.digest=%s AND s.expires>UTC_TIMESTAMP()""", (g.digest,))
        g.user = g.cursor.fetchone()
        if not g.user:
            return jsonify(error='Please log in again.'), 401
        g.user['preferences'] = json.loads(g.user['preferences'])


@app.teardown_request
def cleanup(_error):
    if 'db' in g:
        g.db.close()


@app.after_request
def no_cache(response):
    response.headers['Cache-Control'] = 'no-store'
    return response


@app.errorhandler(mysql.connector.Error)
def unavailable(_error):
    return jsonify(error='Account database unavailable. Try again later.'), 503


@app.post('/api/register')
@app.post('/api/login')
def authenticate():
    email, password = g.data.get('email'), g.data.get('password')
    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify(error='Enter your email and password.'), 400
    email = email.strip().lower()
    if len(email) > 254 or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email):
        return jsonify(error='Enter a valid email address.'), 400
    if not 12 <= len(password) <= 128:
        return jsonify(error='Use 12 to 128 characters for your password.'), 400
    if request.path == '/api/register':
        prefs = dict(types=[], features=[], openNow=False)
        try:
            g.cursor.execute("""INSERT INTO pool_accounts (email,password_hash,preferences)
                VALUES (%s,%s,%s)""", (email, generate_password_hash(password, method='scrypt'), json.dumps(prefs)))
        except mysql.connector.IntegrityError:
            return jsonify(error='Email already registered. Try logging in.'), 409
        account_id = g.cursor.lastrowid
    else:
        g.cursor.execute('SELECT * FROM pool_accounts WHERE email=%s FOR UPDATE', (email,))
        row = g.cursor.fetchone()
        if not row or not check_password_hash(row['password_hash'], password):
            return jsonify(error='Incorrect email or password.'), 401
        account_id, prefs = row['id'], json.loads(row['preferences'])
    token = secrets.token_urlsafe(32)
    g.cursor.execute('DELETE FROM pool_sessions WHERE expires<=UTC_TIMESTAMP()')
    g.cursor.execute("""INSERT INTO pool_sessions VALUES
        (%s,%s,UTC_TIMESTAMP()+INTERVAL 1 DAY)""", (hashlib.sha256(token.encode()).digest(), account_id))
    g.db.commit()
    return jsonify(token=token, user=dict(id=account_id, email=email, preferences=prefs))


@app.route('/api/profile', methods=['GET', 'PUT'])
def profile():
    if request.method == 'PUT':
        if set(g.data) != {'types', 'features', 'openNow'} or type(g.data['openNow']) is not bool:
            return jsonify(error='Invalid preferences.'), 400
        for field, choices in [('types', TYPES), ('features', FEATURES)]:
            values = g.data[field]
            if not isinstance(values, list) or any(not isinstance(v, str) or v not in choices for v in values):
                return jsonify(error='Invalid selection.'), 400
        g.cursor.execute('UPDATE pool_accounts SET preferences=%s WHERE id=%s',
                         (json.dumps(g.data), g.user['id']))
        g.db.commit()
        g.user['preferences'] = g.data
    return jsonify(user=g.user)


@app.delete('/api/logout')
def logout():
    g.cursor.execute('DELETE FROM pool_sessions WHERE digest=%s', (g.digest,))
    g.db.commit()
    return '', 204


if __name__ == '__main__':
    init_db()
    app.run(host='127.0.0.1', port=8190)
