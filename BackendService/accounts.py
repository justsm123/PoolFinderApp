"""Local PoolFinder account API, served under /api by the frontend proxy."""
import hashlib
import json
import os
import re
import secrets
from contextlib import closing

import mysql.connector
from flask import Flask, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

import db_config

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16384
TYPES = {'Public', 'Private Rental', 'Hotel', 'Community', 'Athletic Club'}
FEATURES = {'Indoor', 'Outdoor', 'Heated', 'Saltwater', 'Lap Lanes', 'Accessibility', 'Kiddie Pool'}


def connect():
    return mysql.connector.connect(
        host=db_config.HOST, port=int(db_config.PORT), database=db_config.DATABASE,
        user=os.getenv('POOL_DB_USER', db_config.USER),
        password=os.getenv('POOL_DB_PASSWORD', db_config.PW), connection_timeout=5)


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
        g.cursor.execute('SELECT * FROM pool_accounts WHERE email=%s', (email,))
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
