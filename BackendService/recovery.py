"""Single-use recovery links sent to the account's existing email address."""
from concurrent.futures import ThreadPoolExecutor
from email.message import EmailMessage
import logging
import os
import re
import secrets
import smtplib
import ssl

from flask import g, jsonify, request
from admin import allowed, digest, hasher, normalize_email

_mail = ThreadPoolExecutor(max_workers=2)


def deliver(recipient, link):
    message = EmailMessage()
    message['From'] = os.environ['POOL_SMTP_FROM']
    message['To'] = recipient
    message['Subject'] = 'Reset your PoolFinder password'
    message.set_content(f'Choose a new password within 30 minutes:\n\n{link}\n\n'
                        'If you did not request this, ignore this email.')
    port = int(os.getenv('POOL_SMTP_PORT', '587'))
    host = os.environ['POOL_SMTP_HOST']
    context = ssl.create_default_context()
    connection = (smtplib.SMTP_SSL(host, port, timeout=10, context=context)
                  if port == 465 else smtplib.SMTP(host, port, timeout=10))
    with connection as smtp:
        if port != 465:
            smtp.starttls(context=context)
        if os.getenv('POOL_SMTP_USER'):
            smtp.login(os.environ['POOL_SMTP_USER'], os.environ['POOL_SMTP_PASSWORD'])
        smtp.send_message(message)


def send_email(recipient, link):
    try:
        deliver(recipient, link)
    except (OSError, ValueError, KeyError):
        # Never log the email body, token, credentials or recipient.
        logging.error('PoolFinder recovery email failed. Check SMTP configuration.')


def forgot_password():
    raw = g.data.get('email')
    email = normalize_email(raw) if isinstance(raw, str) else ''
    if not email:
        return jsonify(error='Enter a valid email address.'), 400
    if not os.getenv('POOL_SMTP_HOST') or not os.getenv('POOL_SMTP_FROM'):
        return jsonify(error='Email recovery is not configured. Please contact support.'), 503
    g.cursor.execute('DELETE FROM admin_login_limits WHERE expires<=UTC_TIMESTAMP()')
    g.cursor.execute('DELETE FROM password_resets WHERE expires<=UTC_TIMESTAMP()')
    if allowed('recovery-ip:'+str(request.remote_addr), 10) and allowed('recovery:'+email, 3):
        token = secrets.token_urlsafe(32)
        g.cursor.execute("""INSERT INTO password_resets (digest,account_id,expires)
            SELECT %s,id,UTC_TIMESTAMP()+INTERVAL 30 MINUTE FROM pool_accounts WHERE email=%s""",
            (digest(token),email))
        found = g.cursor.rowcount == 1
        g.db.commit()
        if found:
            origin = os.environ['POOL_PUBLIC_ORIGIN'].rstrip('/')
            _mail.submit(send_email, email, origin+'/reset-password#'+token)
    else:
        g.db.commit()
    return jsonify(ok=True)


def reset_password():
    token, password = g.data.get('token'), g.data.get('password')
    if not isinstance(password,str) or not password.strip() or not 12 <= len(password) <= 128:
        return jsonify(error='Use a password with 12–128 characters.'), 400
    invalid = 'This link is invalid or expired. Request a new one.'
    if not isinstance(token,str) or not re.fullmatch(r'[A-Za-z0-9_-]{43}',token):
        return jsonify(error=invalid), 400
    g.cursor.execute('SELECT account_id FROM password_resets WHERE digest=%s', (digest(token),))
    row = g.cursor.fetchone()
    if not row:
        return jsonify(error=invalid), 400
    account = row['account_id']
    # Serialize all links for the same account, then recheck expiry under lock.
    g.cursor.execute('SELECT id FROM pool_accounts WHERE id=%s FOR UPDATE', (account,))
    g.cursor.fetchone()
    g.cursor.execute("""SELECT account_id FROM password_resets WHERE digest=%s
        AND account_id=%s AND expires>UTC_TIMESTAMP() FOR UPDATE""", (digest(token),account))
    if not g.cursor.fetchone():
        return jsonify(error=invalid), 400
    g.cursor.execute('UPDATE pool_accounts SET password_hash=%s WHERE id=%s',
                     (hasher.hash(password), account))
    g.cursor.execute('DELETE FROM password_resets WHERE account_id=%s', (account,))
    g.cursor.execute('DELETE FROM member_sessions WHERE account_id=%s', (account,))
    g.cursor.execute("""DELETE s FROM admin_sessions s JOIN admins a ON a.id=s.admin_id
        WHERE a.account_id=%s""", (account,))
    g.db.commit()
    return jsonify(ok=True)
