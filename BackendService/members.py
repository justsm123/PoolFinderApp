"""Optional member accounts. These sessions never authorize admin actions."""
import json
import secrets

import mysql.connector
from argon2.exceptions import InvalidHashError, VerificationError
from flask import Blueprint, g, jsonify, request
from werkzeug.security import check_password_hash

from admin import COOKIE as ADMIN_COOKIE, auth, start_admin_session
from admin import DUMMY, allowed, digest, hasher, normalize_email, same_origin
from listings import FEATURES, TYPES

members = Blueprint('members', __name__, url_prefix='/api/member')
COOKIE = '__Host-poolfinder-member'


def init_members(cursor):
    cursor.execute("""CREATE TABLE IF NOT EXISTS pool_accounts (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        email VARCHAR(254) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(120) NULL,
        preferences JSON NOT NULL
    ) ENGINE=InnoDB""")
    cursor.execute("SHOW COLUMNS FROM pool_accounts LIKE 'full_name'")
    if not cursor.fetchone():
        cursor.execute('ALTER TABLE pool_accounts ADD full_name VARCHAR(120) NULL')
    cursor.execute("""CREATE TABLE IF NOT EXISTS member_sessions (
        digest BINARY(32) PRIMARY KEY,
        account_id BIGINT NOT NULL,
        expires DATETIME NOT NULL,
        INDEX (expires),
        FOREIGN KEY (account_id) REFERENCES pool_accounts(id) ON DELETE CASCADE
    ) ENGINE=InnoDB""")


@members.before_request
def prepare_member():
    if request.method not in ('GET', 'HEAD', 'OPTIONS') and not same_origin():
        return jsonify(error='Please use the configured PoolFinder address.'), 403
    g.member_digest = digest(request.cookies.get(COOKIE, ''))
    if request.method in ('POST', 'PUT'):
        g.data = request.get_json(silent=True)
        if not isinstance(g.data, dict):
            return jsonify(error='Expected a JSON object.'), 400


@auth.post('/login')
@members.post('/register')
@members.post('/login')
def authenticate():
    if request.blueprint == 'auth':
        invalid = prepare_member()
        if invalid is not None:
            return invalid
    full_name = g.data.pop('fullName', '') if request.path.endswith('/register') else ''
    if not isinstance(full_name, str) or len(full_name) > 120:
        return jsonify(error='Use up to 120 characters for your name.'), 400
    if set(g.data) != {'email', 'password'}:
        return jsonify(error='Enter your email and password only.'), 400
    raw, password = g.data['email'], g.data['password']
    email = normalize_email(raw) if isinstance(raw, str) else ''
    if not email:
        return jsonify(error='Enter a valid email address.'), 400
    if not isinstance(password, str) or not 12 <= len(password) <= 128 or not password.strip():
        return jsonify(error='Use 12 to 128 characters for your password.'), 400
    g.cursor.execute('DELETE FROM admin_login_limits WHERE expires<=UTC_TIMESTAMP()')
    register = request.endpoint == 'members.authenticate' and request.path.endswith('/register')
    bucket = ('register:' if register else 'email:') + email
    permitted = allowed('ip:' + str(request.remote_addr), 30) and allowed(bucket, 5)
    g.db.commit()
    if not permitted:
        return jsonify(error='Too many attempts. Try again in 15 minutes.'), 429
    row = None
    if register:
        prefs = dict(types=[], features=[], openNow=False)
        try:
            g.cursor.execute("""INSERT INTO pool_accounts (email,password_hash,preferences,full_name)
                VALUES (%s,%s,%s,%s)""", (email, hasher.hash(password), json.dumps(prefs),full_name.strip()))
        except mysql.connector.IntegrityError:
            return jsonify(error='This email already has a member account. Please log in.'), 409
        account_id = g.cursor.lastrowid
    else:
        g.cursor.execute("""SELECT p.*,a.id AS admin_id,a.role FROM pool_accounts p
            LEFT JOIN admins a ON a.account_id=p.id WHERE p.email=%s""", (email,))
        row = g.cursor.fetchone()
        stored = row['password_hash'] if row else DUMMY
        legacy = stored.startswith('scrypt:')
        try:
            valid = check_password_hash(stored, password) if legacy else hasher.verify(stored, password)
        except (VerificationError, InvalidHashError, ValueError):
            valid = False
        if not row or not valid or row['role'] == 'disabled':
            return jsonify(error='Incorrect email or password.'), 401
        full_name = row['full_name'] or ''
        account_id, prefs = row['id'], json.loads(row['preferences'])
        if legacy:
            g.cursor.execute('UPDATE pool_accounts SET password_hash=%s WHERE id=%s AND password_hash=%s',
                             (hasher.hash(password), account_id, stored))
    token = secrets.token_urlsafe(32)
    g.cursor.execute('DELETE FROM admin_login_limits WHERE bucket=%s', (digest(bucket),))
    g.cursor.execute('DELETE FROM member_sessions WHERE expires<=UTC_TIMESTAMP() OR digest=%s',
                     (g.member_digest,))
    # Changing accounts in a shared browser revokes both previous sessions.
    g.cursor.execute("""DELETE FROM admin_sessions WHERE expires<=UTC_TIMESTAMP()
        OR last_seen<=UTC_TIMESTAMP()-INTERVAL 30 MINUTE OR digest=%s""",
        (digest(request.cookies.get(ADMIN_COOKIE, '')),))
    if row and row['role'] == 'admin':
        response = start_admin_session(row)
        response.delete_cookie(COOKIE, secure=True, httponly=True, samesite='Strict', path='/')
        return response
    g.cursor.execute('INSERT INTO member_sessions VALUES (%s,%s,UTC_TIMESTAMP()+INTERVAL 1 DAY)',
                     (digest(token), account_id))
    g.db.commit()
    response = jsonify(role='member', redirect='/', user=dict(id=account_id, email=email, fullName=full_name.strip(), preferences=prefs))
    response.delete_cookie(ADMIN_COOKIE, secure=True, httponly=True, samesite='Strict', path='/')
    response.set_cookie(COOKIE, token, max_age=86400, secure=True, httponly=True, samesite='Strict', path='/')
    return response


@members.route('/profile', methods=['GET', 'PUT'])
def profile():
    g.cursor.execute("""SELECT a.id,a.email,a.full_name AS fullName,a.preferences FROM pool_accounts a
        JOIN member_sessions s ON a.id=s.account_id
        WHERE s.digest=%s AND s.expires>UTC_TIMESTAMP()""", (g.member_digest,))
    user = g.cursor.fetchone()
    if not user:
        if request.method == 'GET':
            return jsonify(user=None)
        return jsonify(error='Please log in again.'), 401
    user['preferences'] = json.loads(user['preferences'])
    if request.method == 'PUT':
        if set(g.data) != {'types', 'features', 'openNow'} or type(g.data['openNow']) is not bool:
            return jsonify(error='Invalid preferences.'), 400
        for field, choices in [('types', TYPES), ('features', FEATURES)]:
            values = g.data[field]
            if not isinstance(values, list) or len(values) > len(choices) or any(v not in choices for v in values):
                return jsonify(error='Invalid selection.'), 400
        g.cursor.execute('UPDATE pool_accounts SET preferences=%s WHERE id=%s',
                         (json.dumps(g.data), user['id']))
        g.db.commit()
        user['preferences'] = g.data
    return jsonify(user=user)


@members.delete('/logout')
def logout():
    g.cursor.execute('DELETE FROM member_sessions WHERE digest=%s', (g.member_digest,))
    g.db.commit()
    response = jsonify(user=None)
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite='Strict', path='/')
    return response
