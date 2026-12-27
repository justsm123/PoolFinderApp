"""Integration checks on a private socket-only MySQL instance, never db_config."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import os
import secrets
from unittest.mock import patch

import mysql.connector
import accounts
import recovery


def run():
    socket = os.environ['POOL_TEST_SOCKET']
    database = 'pool_test_' + secrets.token_hex(8)

    def connect(schema=database):
        return mysql.connector.connect(user='root', unix_socket=socket, database=schema)

    with closing(connect(None)) as admin, closing(admin.cursor()) as cursor:
        cursor.execute('SELECT @@skip_networking')
        assert cursor.fetchone()[0], 'Use a disposable socket-only server'
        cursor.execute(f'CREATE DATABASE {database}')
        try:
            with patch.object(accounts, 'connect', connect), patch.dict(os.environ, {
                'POOL_PUBLIC_ORIGIN': 'https://pool.test', 'POOL_MAIL_FROM': 'help@pool.test',
                'POOL_SMTP_HOST': 'smtp.invalid', 'POOL_SMTP_USER': '', 'POOL_SYNC_ON_START': '0'
            }), patch.object(recovery.mailer, 'submit') as mail:
                check(connect, mail)
        finally:
            cursor.execute(f'DROP DATABASE {database}')


def check(connect, mail):
    accounts.init_db()
    client = accounts.app.test_client()

    def post(path, status=204, **data):
        response = client.post('/api/' + path, json=data)
        assert response.status_code == status, (path, response.status_code, response.json)
        return response.get_json(silent=True)

    pools = client.get('/api/pools').json
    assert len(pools) > 1000
    with closing(connect()) as db, closing(db.cursor()) as cursor:
        cursor.execute("UPDATE directory_pools SET position_index=-1 WHERE position_index=0")
        cursor.execute("INSERT INTO directory_pools VALUES ('db-only',99999,%s)", ('{"id":"db-only"}',))
        db.commit()
        accounts.init_db()
        assert accounts.sync_directory(cursor) == (0, 1, 1)
        db.commit()
        with patch.dict(os.environ, {'POOL_SYNC_ON_START': '1'}):
            accounts.init_db()
        assert accounts.sync_directory(cursor) == (0, 0, 1)
        assert client.get('/api/pools').json == pools + [{'id': 'db-only'}]
        print('PASS database import, opt-in refresh, existing rows and repeat startup')
        email = 'tester@example.invalid'
        data = dict(email=email, message='Pool hours', category='feedback', subject='Correction',
                    name='Tester', related='Pool A')
        ticket = post('contact', 201, **data)['ticket']
        db.commit()
        cursor.execute('SELECT category,subject,name,related FROM contact_requests WHERE id=%s', (ticket,))
        assert cursor.fetchone() == ('feedback', 'Correction', 'Tester', 'Pool A')
        post('contact', 201, email=email, message='Login')
        for field, value in [('name', 'x'*101), ('category', 'unknown'), ('subject', ' '),
                             ('related', []), ('message', ' ')]:
            post('contact', 400, **{**data, field: value})
        print('PASS contact fields, legacy form and invalid values')
        old = secrets.token_urlsafe(20)
        new = secrets.token_urlsafe(20)
        session = post('register', 200, email=email, password=old)['token']
        headers = {'Authorization': 'Bearer ' + session}
        assert client.get('/api/profile', headers=headers).status_code == 200
        with patch.dict(os.environ, {'POOL_SMTP_HOST': ''}):
            post('forgot-password', 503, email=email)
        post('forgot-password', email='nobody@example.invalid')
        assert not mail.called

        def issue():
            post('forgot-password', email=email)
            send, recipient, link = mail.call_args.args
            assert recipient == email and link.startswith('https://pool.test/reset-password#token=')
            with patch.object(recovery.smtplib, 'SMTP_SSL') as smtp:
                send(recipient, link)
                message = smtp.return_value.__enter__.return_value.send_message.call_args.args[0]
                assert link in message.get_content() and message['To'] == email
            return link.split('=')[-1]

        first = issue()
        second = issue()
        post('reset-password', 400, token=first, password=new)
        cursor.execute('UPDATE password_resets SET expires=UTC_TIMESTAMP()-INTERVAL 1 DAY')
        db.commit()
        post('reset-password', 400, token=second, password=new)
        token = issue()
        post('forgot-password', email=email)
        assert mail.call_count == 3
        post('reset-password', 400, token=token, password='short')

        def redeem(_):
            return accounts.app.test_client().post('/api/reset-password',
                json=dict(token=token, password=new)).status_code

        with ThreadPoolExecutor(2) as workers:
            assert sorted(workers.map(redeem, range(2))) == [204, 400]
        assert client.get('/api/profile', headers=headers).status_code == 401
        post('login', 401, email=email, password=old)
        post('login', 200, email=email, password=new)
        for _ in range(5):
            post('forgot-password', email='nobody@example.invalid')
        other = 'other@example.invalid'
        post('register', 200, email=other, password=new)
        post('forgot-password', email=other)
        assert mail.call_count == 3
        print('PASS recovery configuration, mail content, expiry, replacement, limits, concurrent redemption and session revocation')


if __name__ == '__main__':
    run()
