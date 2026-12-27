"""Password recovery with shared MySQL limits and single-use links."""
from concurrent.futures import ThreadPoolExecutor
from email.message import EmailMessage
import hashlib
import logging
import os
import re
import secrets
import smtplib
import ssl
from urllib.parse import urlsplit

from flask import Blueprint, g, jsonify, request
from werkzeug.security import generate_password_hash

recovery = Blueprint('recovery', __name__)
mailer = ThreadPoolExecutor(max_workers=2)


def init_recovery(cursor):
    cursor.execute("""CREATE TABLE IF NOT EXISTS password_resets (
        account_id BIGINT PRIMARY KEY,
        digest BINARY(32) NOT NULL UNIQUE,
        expires DATETIME NOT NULL,
        FOREIGN KEY (account_id) REFERENCES pool_accounts(id) ON DELETE CASCADE
    ) ENGINE=InnoDB""")
    cursor.execute("""CREATE TABLE IF NOT EXISTS reset_limits (
        bucket BINARY(32) PRIMARY KEY,
        hits INT NOT NULL, expires DATETIME NOT NULL, INDEX (expires)
    ) ENGINE=InnoDB""")


def digest(value):
    return hashlib.sha256(value.encode()).digest()


def allowed(key, limit):
    bucket = digest(key)
    g.cursor.execute("""INSERT INTO reset_limits VALUES (%s,1,UTC_TIMESTAMP()+INTERVAL 1 HOUR)
        ON DUPLICATE KEY UPDATE hits=hits+1""", (bucket,))
    g.cursor.execute('SELECT hits FROM reset_limits WHERE bucket=%s', (bucket,))
    return g.cursor.fetchone()['hits'] <= limit


def send_link(email, link):
    try:
        message = EmailMessage()
        message['From'] = os.environ['POOL_MAIL_FROM']
        message['To'] = email
        message['Subject'] = 'Reset your PoolFinder password'
        message.set_content(f'Choose a new password within 30 minutes:\n{link}\n\n'
                            'If you did not request this, ignore this email.')
        with smtplib.SMTP_SSL(os.environ['POOL_SMTP_HOST'],
                              int(os.getenv('POOL_SMTP_PORT', '465')),
                              timeout=10, context=ssl.create_default_context()) as smtp:
            if os.getenv('POOL_SMTP_USER'):
                smtp.login(os.environ['POOL_SMTP_USER'], os.environ['POOL_SMTP_PASSWORD'])
            smtp.send_message(message)
    except (OSError, ValueError, KeyError, smtplib.SMTPException):
        logging.error('PoolFinder reset email delivery failed')


@recovery.post('/api/forgot-password')
def forgot_password():
    email = g.data.get('email')
    if not isinstance(email, str) or len(email) > 254 or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email):
        return jsonify(error='Enter a valid email address.'), 400
    origin = os.getenv('POOL_PUBLIC_ORIGIN', '').rstrip('/')
    url = urlsplit(origin)
    if (url.scheme != 'https' or not url.hostname or url.path or url.query or url.fragment
            or url.username or not os.getenv('POOL_SMTP_HOST') or not os.getenv('POOL_MAIL_FROM')
            or (os.getenv('POOL_SMTP_USER') and not os.getenv('POOL_SMTP_PASSWORD'))):
        return jsonify(error='Password recovery is unavailable. Please contact support.'), 503

    g.cursor.execute('DELETE FROM reset_limits WHERE expires<=UTC_TIMESTAMP()')
    if not allowed('ip:' + str(request.remote_addr), 10):
        g.db.commit()
        return '', 204
    g.cursor.execute('SELECT id,email FROM pool_accounts WHERE email=%s FOR UPDATE',
                     (email.strip().lower(),))
    account = g.cursor.fetchone()
    if not account or not allowed('account:' + str(account['id']), 3):
        g.db.commit()
        return '', 204

    token = secrets.token_urlsafe(32)
    hashed = digest(token)
    g.cursor.execute("""INSERT INTO password_resets VALUES (%s,%s,UTC_TIMESTAMP()+INTERVAL 30 MINUTE)
        ON DUPLICATE KEY UPDATE digest=%s, expires=UTC_TIMESTAMP()+INTERVAL 30 MINUTE""",
                     (account['id'], hashed, hashed))
    g.db.commit()
    # Keep SMTP latency out of the response. Never use a client-provided host or recipient.
    mailer.submit(send_link, account['email'], f'{origin}/reset-password#token={token}')
    return '', 204


@recovery.post('/api/reset-password')
def reset_password():
    token, password = g.data.get('token'), g.data.get('password')
    if not isinstance(password, str) or not 12 <= len(password) <= 128:
        return jsonify(error='Use 12 to 128 characters for your password.'), 400
    invalid = 'Invalid or expired link. Request a new one.'
    if not isinstance(token, str) or not re.fullmatch(r'[A-Za-z0-9_-]{43}', token):
        return jsonify(error=invalid), 400
    hashed = digest(token)
    g.cursor.execute('SELECT account_id FROM password_resets WHERE digest=%s', (hashed,))
    row = g.cursor.fetchone()
    if not row:
        return jsonify(error=invalid), 400
    account_id = row['account_id']
    # Lock the account first, matching login and link issuance. Only one redemption can win.
    g.cursor.execute('SELECT id FROM pool_accounts WHERE id=%s FOR UPDATE', (account_id,))
    g.cursor.fetchone()
    g.cursor.execute("""DELETE FROM password_resets WHERE account_id=%s AND digest=%s
        AND expires>UTC_TIMESTAMP()""", (account_id, hashed))
    if g.cursor.rowcount != 1:
        return jsonify(error=invalid), 400
    g.cursor.execute('UPDATE pool_accounts SET password_hash=%s WHERE id=%s',
                     (generate_password_hash(password, method='scrypt'), account_id))
    g.cursor.execute('DELETE FROM pool_sessions WHERE account_id=%s', (account_id,))
    g.db.commit()
    return '', 204
