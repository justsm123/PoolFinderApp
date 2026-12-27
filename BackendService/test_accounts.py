"""Integration test against the running local dev proxy and MySQL."""
import json
import secrets
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from accounts import connect


def test_accounts():
    email = secrets.token_hex(16) + '@example.invalid'
    credentials = dict(email=email, password=secrets.token_urlsafe(20))
    prefs = dict(types=['Hotel'], features=['Heated'], openNow=True)

    def call(path, method='GET', data=None, token='', status=200):
        req = Request('http://127.0.0.1:3190/api/' + path, method=method,
                      headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token},
                      data=json.dumps(data).encode() if data else None)
        try:
            with urlopen(req, timeout=8) as response:
                assert response.status == status
                if status != 204:
                    return json.load(response)
        except HTTPError as err:
            assert err.code == status, err.code

    db = connect()
    try:
        call('profile', status=401)
        token = call('register', 'POST', credentials)['token']
        call('register', 'POST', credentials, status=409)
        call('profile', 'PUT', {'types': 'invalid'}, token, 400)
        call('profile', 'PUT', prefs, token)
        call('logout', 'DELETE', token=token, status=204)
        call('profile', token=token, status=401)
        call('login', 'POST', dict(credentials, password='incorrect password'), status=401)
        new_token = call('login', 'POST', credentials)['token']
        assert call('profile', token=new_token)['user']['preferences'] == prefs
        print('Account flow passed')
    finally:
        cursor = db.cursor()
        cursor.execute('DELETE FROM pool_accounts WHERE email=%s', (email,))
        db.commit()
        db.close()


def test_directory_and_inbox():
    from accounts import app
    client = app.test_client()
    rows = client.get('/api/pools').get_json()
    assert any(row['id'] == 'osm-a233540896' for row in rows)
    email = secrets.token_hex(16) + '@example.invalid'
    page = '/pool/test-' + secrets.token_hex(8)
    db = connect()
    cursor = db.cursor()
    try:
        assert client.post('/api/contact', json={'email': email, 'message': '  '}).status_code == 400
        result = client.post('/api/contact', json={'email': email, 'message': 'Incorrect pool hours'})
        assert result.status_code == 201
        cursor.execute('SELECT category FROM contact_requests WHERE id=%s', (result.json['ticket'],))
        assert cursor.fetchone() == ('listing',)
        db.commit()
        assert client.post('/api/visits', json={'page': '/search?q=private'}).status_code == 400
        assert client.post('/api/visits', json={'page': page},
                           environ_base={'REMOTE_ADDR': '192.0.2.1'}).status_code == 204
        cursor.execute('SELECT ip_address FROM page_visits WHERE page=%s', (page,))
        assert cursor.fetchone() == ('192.0.2.1',)
    finally:
        cursor.execute('DELETE FROM contact_requests WHERE email=%s', (email,))
        cursor.execute('DELETE FROM page_visits WHERE page=%s', (page,))
        db.commit()
        db.close()


def test_directory_sync():
    from accounts import sync_directory
    with connect() as db, db.cursor() as cursor:
        cursor.execute("""CREATE TEMPORARY TABLE directory_pools (
            pool_id VARCHAR(100) PRIMARY KEY, position_index INT NOT NULL, listing JSON NOT NULL
        ) ENGINE=InnoDB""")
        added, changed, retained = sync_directory(cursor, apply=True)
        assert added > 0 and changed == retained == 0
        cursor.execute('UPDATE directory_pools SET position_index=-1 LIMIT 1')
        assert sync_directory(cursor) == (0, 1, 0)
        assert sync_directory(cursor, apply=True) == (0, 1, 0)
        assert sync_directory(cursor) == (0, 0, 0)


if __name__ == '__main__':
    test_accounts()
    test_directory_and_inbox()
    print('Directory, contact and visit logging passed')
    test_directory_sync()
    print('Directory sync passed')
