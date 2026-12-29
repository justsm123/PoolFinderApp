"""Server-rendered administration and shared authorization for privileged routes."""
import hashlib
import os
import re
import secrets
from urllib.parse import urlsplit

from listings import TYPES, OPTIONS, ROLES
from argon2 import PasswordHasher
from argon2.low_level import Type
from schema_sql import run_sql
from flask import Blueprint, abort, g, jsonify, redirect, render_template, request

admin = Blueprint('admin', __name__, url_prefix='/admin')
auth = Blueprint('auth', __name__, url_prefix='/api/auth')
hasher = PasswordHasher(type=Type.ID, memory_cost=65536, time_cost=3, parallelism=2)
DUMMY = hasher.hash(secrets.token_urlsafe(32))
COOKIE = '__Host-poolfinder-admin'
LIFETIME = 8 * 3600
SAFE = {'GET', 'HEAD', 'OPTIONS'}


def init_admin(cursor):
    run_sql(cursor, 'admin.sql')
    cursor.execute('SHOW COLUMNS FROM admins')
    if 'account_id' not in {row[0] for row in cursor.fetchall()}:
        run_sql(cursor, 'migrations/admin_account.sql')
    # Only migrate credentials into a new account. Never promote an existing member by email.
    cursor.execute('SELECT id,email,password_hash FROM admins WHERE account_id IS NULL FOR UPDATE')
    for admin_id, email, stored in cursor.fetchall():
        account_id = insert_account(cursor, email, stored)
        cursor.execute("UPDATE admins SET account_id=%s,password_hash='!' WHERE id=%s",
                       (account_id, admin_id))


def insert_account(cursor, email, stored):
    cursor.execute("""INSERT INTO pool_accounts (email,password_hash,preferences)
        VALUES (%s,%s,JSON_OBJECT('types',JSON_ARRAY(),'features',JSON_ARRAY(),'openNow',FALSE))""",
                   (email, stored))
    return cursor.lastrowid


def normalize_email(value):
    email = value.strip().lower()
    if len(email) <= 254 and re.fullmatch(r'[a-z0-9._+%-]+@[a-z0-9.-]+\.[a-z]{2,}', email):
        return email
    return ''


def digest(value):
    return hashlib.sha256(value.encode()).digest()


def same_origin():
    origin = os.getenv('POOL_PUBLIC_ORIGIN', '').rstrip('/')
    if not origin or request.headers.get('Origin') != origin:
        return False
    url = urlsplit(origin)
    return bool(url.hostname and (url.scheme == 'https' or
                (url.scheme == 'http' and url.hostname in ('localhost', '127.0.0.1'))))


def authorize():
    """Run before parsing request bodies, including for future pool mutations."""
    path = request.path
    page = path == '/admin' or path.startswith('/admin/')
    privileged = path.startswith('/api/auth/') or path == '/api/admin' or path.startswith('/api/admin/')
    pool_write = (path == '/api/pools' or path.startswith('/api/pools/')) and request.method not in SAFE
    if request.endpoint == 'submissions.submit':
        return None
    if not (page or privileged or pool_write):
        return None
    g.nonce = secrets.token_urlsafe(20)
    if request.endpoint not in ('admin.login', 'auth.authenticate'):
        token = request.cookies.get(COOKIE, '')
        g.admin = None
        if re.fullmatch(r'[A-Za-z0-9_-]{43}', token):
            g.session_digest = digest(token)
            g.cursor.execute("""SELECT a.id,p.email,a.role FROM admins a
                JOIN pool_accounts p ON p.id=a.account_id AND p.is_admin=1
                JOIN admin_sessions s ON s.admin_id=a.id
                WHERE s.digest=%s AND s.expires>UTC_TIMESTAMP()
                AND s.last_seen>UTC_TIMESTAMP()-INTERVAL 30 MINUTE""", (g.session_digest,))
            g.admin = g.cursor.fetchone()
        if not g.admin or g.admin['role'] != 'admin':
            if page or request.accept_mimetypes.best == 'text/html':
                return redirect('/account', 303)
            return (jsonify(error='Administrator access required.', login='/account'),
                    403 if g.admin else 401, {'Location': '/account'})
        if request.endpoint == 'listings.counts':
            return None  # Background badge polls must not extend the idle timeout.
        g.cursor.execute('UPDATE admin_sessions SET last_seen=UTC_TIMESTAMP() WHERE digest=%s',
                         (g.session_digest,))
        g.db.commit()
    if request.method not in SAFE and not same_origin():
        abort(403, 'Origin rejected. Open the configured PoolFinder address and retry.')
    return None


def allowed(key, limit):
    bucket = digest(key)
    g.cursor.execute("""INSERT INTO admin_login_limits VALUES (%s,1,UTC_TIMESTAMP()+INTERVAL 15 MINUTE)
        ON DUPLICATE KEY UPDATE hits=hits+1""", (bucket,))
    g.cursor.execute('SELECT hits FROM admin_login_limits WHERE bucket=%s', (bucket,))
    return g.cursor.fetchone()['hits'] <= limit


@admin.get('/login')
def login():
    return redirect('/account', 303)


def start_admin_session(row):
    # Sessions and review history reference admins.id, including for newly flagged members.
    if row['admin_id'] is None:
        g.cursor.execute("""INSERT INTO admins (account_id,email,password_hash,role)
            SELECT id,email,'!','admin' FROM pool_accounts WHERE id=%s AND is_admin=1
            ON DUPLICATE KEY UPDATE id=admins.id""", (row['id'],))
    token = secrets.token_urlsafe(32)
    g.cursor.execute("""INSERT INTO admin_sessions (digest,admin_id,expires,last_seen)
        SELECT %s,a.id,UTC_TIMESTAMP()+INTERVAL 8 HOUR,UTC_TIMESTAMP()
        FROM admins a JOIN pool_accounts p ON p.id=a.account_id
        WHERE p.id=%s AND p.is_admin=1 AND a.role='admin' AND CAST(p.password_hash AS BINARY)=%s""",
        (digest(token), row['id'], row['password_hash']))
    if g.cursor.rowcount != 1:
        abort(403)
    g.db.commit()
    response = jsonify(role='admin', redirect='/admin/dashboard')
    response.set_cookie(COOKIE, token, max_age=LIFETIME, secure=True, httponly=True,
                        samesite='Strict', path='/')
    return response


@admin.get('/')
@admin.get('/dashboard')
def dashboard():
    return render_template('dashboard.html', account=g.admin, types=TYPES, options=OPTIONS, roles=ROLES)


@auth.post('/logout')
@admin.post('/logout')
def logout():
    g.cursor.execute('DELETE FROM admin_sessions WHERE digest=%s', (g.session_digest,))
    g.db.commit()
    response = jsonify(ok=True) if request.blueprint == 'auth' else redirect('/account', 303)
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite='Strict', path='/')
    return response
