"""PoolFinder public API and private admin pages."""
import gzip
from functools import lru_cache
import subprocess
from pathlib import Path
import json
import os
import re
from contextlib import closing

import mysql.connector
from schema_sql import run_sql
from flask import Flask, g, jsonify, request
from dotenv import load_dotenv

from werkzeug.middleware.proxy_fix import ProxyFix

from submissions import submissions
from members import members, init_members
from admin import admin, auth, authorize, init_admin, same_origin
from listings import listings, init_listings, changed

load_dotenv(Path(__file__).with_name('.env'), interpolate=False)
app = Flask(__name__)
app.register_blueprint(submissions)
app.register_blueprint(members)
app.register_blueprint(admin)
app.register_blueprint(auth)
app.register_blueprint(listings)
if os.getenv('POOL_TRUST_PROXY') == '1':
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1)
app.config['MAX_CONTENT_LENGTH'] = 65536


def connect():
    if not all(os.getenv(key) for key in ('POOL_DB_USER', 'POOL_DB_NAME', 'POOL_DB_PASSWORD')):
        raise RuntimeError('Set database credentials in BackendService/.env. See ACCOUNTS.md.')
    return mysql.connector.connect(
        host=os.getenv('POOL_DB_HOST', '127.0.0.1'), port=int(os.getenv('POOL_DB_PORT', '3306')),
        database=os.environ['POOL_DB_NAME'], user=os.environ['POOL_DB_USER'],
        password=os.environ['POOL_DB_PASSWORD'], connection_timeout=5)


def sync_directory(cursor, *, apply=False):
    """Compare the generated snapshot with MySQL. The caller owns the transaction."""
    rows = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {pools} from './src/data/seed.js'; console.log(JSON.stringify(pools))"
    ], cwd=Path(__file__).resolve().parents[1]))
    cursor.execute('SELECT pool_id FROM removed_pool_ids')
    removed = {row[0] for row in cursor}
    cursor.execute('SELECT pool_id, position_index, listing, reviewed_by FROM directory_pools')
    existing = {key: (position, json.loads(data), reviewer) for key, position, data, reviewer in cursor}
    seen = set()
    inserts, updates = [], []
    for position, row in enumerate(rows):
        key = str(row['id'])
        if key in seen or not re.fullmatch(r'[a-zA-Z0-9_-]{1,100}', key):
            raise ValueError(f'Duplicate or invalid pool ID {key!r}')
        seen.add(key)
        if key in removed:
            continue
        if key not in existing:
            inserts.append((key, position, json.dumps(row)))
        elif existing[key][2] is None and existing[key][:2] != (position, row):
            updates.append((position, json.dumps(row), key))
    if apply:
        for start in range(0, len(inserts), 250):
            cursor.executemany(
                "INSERT INTO directory_pools (pool_id,position_index,listing,status) VALUES (%s,%s,%s,'approved')",
                inserts[start:start + 250])
        if updates:
            cursor.executemany(
                'UPDATE directory_pools SET position_index=%s, listing=%s WHERE pool_id=%s AND reviewed_by IS NULL',
                updates)
        if inserts or updates:
            changed(cursor)
    return len(inserts), len(updates), len(existing.keys() - seen)


def init_db():
    with closing(connect()) as db, closing(db.cursor()) as cursor:
        init_members(cursor)
        init_admin(cursor)
        init_listings(cursor)
        run_sql(cursor, 'accounts.sql')
        cursor.execute("SHOW COLUMNS FROM contact_requests")
        columns = {row[0] for row in cursor.fetchall()}
        for field in ('name', 'subject', 'related'):
            if field not in columns:
                run_sql(cursor, f'migrations/contact_{field}.sql')
        cursor.execute('SELECT COUNT(*) FROM directory_pools')
        if not cursor.fetchone()[0] or os.getenv('POOL_SYNC_ON_START', '1') == '1':
            sync_directory(cursor, apply=True)
        db.commit()


app.cli.command('init-db')(init_db)


@lru_cache(maxsize=1)
def public_directory(revision):
    # Only approved, public data is shared. Mutations bump the revision in MySQL.
    g.cursor.execute("SELECT listing FROM directory_pools WHERE status='approved' ORDER BY position_index,pool_id")
    payload = ('[' + ','.join(r['listing'] for r in g.cursor) + ']').encode()
    return payload, gzip.compress(payload, compresslevel=5, mtime=0)


@app.get('/api/pools')
def directory():
    g.cursor.execute('SELECT revision FROM directory_version WHERE id=1')
    revision = g.cursor.fetchone()['revision']
    tag = f'directory-{revision}'
    if request.if_none_match.contains_weak(tag):
        response = app.response_class(status=304)
    else:
        plain, compressed = public_directory(revision)
        use_gzip = request.accept_encodings.best_match(['gzip', 'identity']) == 'gzip'
        response = app.response_class(compressed if use_gzip else plain, mimetype='application/json')
        if use_gzip:
            response.headers['Content-Encoding'] = 'gzip'
    response.set_etag(tag, weak=True)
    response.vary.add('Accept-Encoding')
    response.headers['Cache-Control'] = 'public, no-cache'
    return response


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


@app.post('/api/visits')
def visit():
    if not same_origin():
        return '', 403
    data = request.get_json(silent=True)
    page = data.get('page') if isinstance(data, dict) else None
    if not isinstance(page, str) or not re.fullmatch(
            r'/(?:account|register|submit-pool|dashboard|contact|search|map|my-oasis|forgot-password|reset-password|pool/[A-Za-z0-9_-]{1,100})?', page):
        return '', 400
    g.cursor.execute('DELETE FROM directory_visits WHERE visited_at < UTC_TIMESTAMP() - INTERVAL 30 DAY')
    g.cursor.execute('INSERT INTO directory_visits(page,ip_address,visited_at) VALUES (%s,%s,UTC_TIMESTAMP())',
                     (page, request.remote_addr))
    g.db.commit()
    return '', 204


@app.before_request
def prepare():
    g.db = connect()
    g.cursor = g.db.cursor(dictionary=True)
    denial = authorize()
    if denial is not None:
        return denial
    if request.endpoint == 'contact':
        g.data = request.get_json(silent=True)
        if not isinstance(g.data, dict):
            return jsonify(error='Expected JSON.'), 400


@app.teardown_request
def cleanup(_error):
    if 'db' in g:
        g.db.close()


@app.after_request
def no_cache(response):
    response.headers.setdefault('Cache-Control', 'no-store')
    if hasattr(g, 'nonce'):
        response.headers['Content-Security-Policy'] = (
            f"default-src 'none'; style-src 'nonce-{g.nonce}'; script-src 'nonce-{g.nonce}'; "
            "connect-src 'self'; img-src https:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'")
        response.headers['Referrer-Policy'] = 'same-origin'
        response.headers['X-Content-Type-Options'] = 'nosniff'
    return response


@app.errorhandler(mysql.connector.Error)
def unavailable(_error):
    return jsonify(error='Account database unavailable. Try again later.'), 503


if __name__ == '__main__':
    init_db()
    app.run(host='127.0.0.1', port=8190)
