"""Integration checks on a private socket-only MySQL instance, never db_config."""
from contextlib import closing
import os
import gzip
import json
import secrets
from unittest.mock import patch

import mysql.connector
import accounts
import admin
import create_admin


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
                'POOL_PUBLIC_ORIGIN': 'https://pool.test', 'POOL_SYNC_ON_START': '0'
            }):
                check(connect)
        finally:
            cursor.execute(f'DROP DATABASE {database}')


def check(connect):
    # Reproduce pre-dashboard installations before checking normal startup and seeding.
    with closing(connect()) as db, closing(db.cursor()) as cursor:
        cursor.execute("""CREATE TABLE directory_pools (
            pool_id VARCHAR(100) PRIMARY KEY, position_index INT NOT NULL, listing JSON NOT NULL
        ) ENGINE=InnoDB""")
        cursor.execute("""INSERT INTO directory_pools VALUES ('legacy',1,'{"id":"legacy"}')""")
        db.commit()
        accounts.init_db()
        cursor.execute("SELECT status,reviewed_by FROM directory_pools WHERE pool_id='legacy'")
        assert cursor.fetchone() == ('approved', None)
        cursor.execute("""INSERT INTO directory_pools(pool_id,position_index,listing)
                          VALUES ('new',2,'{"id":"new"}')""")
        cursor.execute("SELECT status FROM directory_pools WHERE pool_id='new'")
        assert cursor.fetchone()[0] == 'pending'
        cursor.execute('DELETE FROM directory_pools')
        db.commit()
        print('PASS legacy migration and pending default')
    accounts.init_db()
    client = accounts.app.test_client()

    def post(path, status=204, **data):
        response = client.post('/api/' + path, json=data)
        assert response.status_code == status, (path, response.status_code, response.json)
        return response.get_json(silent=True)

    pools = client.get('/api/pools').json
    assert len(pools) > 1000
    packed = client.get('/api/pools', headers={'Accept-Encoding': 'gzip'})
    assert packed.headers['Content-Encoding'] == 'gzip'
    assert json.loads(gzip.decompress(packed.data)) == pools
    assert packed.cache_control.public and packed.cache_control.no_cache
    assert client.get('/api/member/profile').cache_control.no_store
    origin = {'Origin': 'https://pool.test'}
    assert client.post('/api/visits', json={'page': '/'}).status_code == 403
    assert client.post('/api/visits', headers=origin,json={'page':'/search?q=private'}).status_code == 400
    assert client.post('/api/visits', headers={**origin,'X-Forwarded-For':'192.0.2.4'},json={'page':'/map'}).status_code == 204
    with closing(connect()) as db, closing(db.cursor()) as cursor:
        cursor.execute('SELECT page,ip_address FROM directory_visits')
        assert cursor.fetchone()==('/map','127.0.0.1')
    assert next(row for row in pools if row['id']=='atl-ct')['phone']
    print('Directory bytes, original and gzip:', len(gzip.decompress(packed.data)), len(packed.data))
    with closing(connect()) as db, closing(db.cursor()) as cursor:
        cursor.execute("UPDATE directory_pools SET position_index=-1 WHERE position_index=0")
        cursor.execute("INSERT INTO directory_pools(pool_id,position_index,listing,status) VALUES ('db-only',99999,%s,'approved')", ('{"id":"db-only"}',))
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

        for route in ('register', 'login', 'forgot-password', 'reset-password', 'logout', 'profile'):
            assert client.post('/api/' + route, json={}).status_code == 404
        for path in ('/admin', '/admin/', '/admin/dashboard', '/admin/reports'):
            response = client.get(path)
            assert response.status_code == 303 and response.location == '/account'
        for method in ('POST', 'PUT', 'PATCH', 'DELETE'):
            for path in ('/api/pools', '/api/pools/123', '/api/admin/reports'):
                assert client.open(path, method=method).status_code == 401

        denial = client.delete('/api/pools/123', headers={'Accept': 'text/html'})
        assert denial.status_code == 303 and denial.location == '/account'
        password = secrets.token_urlsafe(24)
        with patch.object(create_admin, 'connect', connect), patch('sys.stdin.isatty', return_value=True), \
                patch('builtins.input', return_value=email), patch.object(create_admin, 'getpass', return_value=password):
            create_admin.main()
            try:
                create_admin.main()
            except SystemExit as error:
                assert 'already exists' in str(error)
            else:
                raise AssertionError('Duplicate seed accepted')
        db.commit()
        cursor.execute('SELECT p.password_hash,a.role,p.is_admin FROM admins a JOIN pool_accounts p ON a.account_id=p.id')
        stored, role, flag = cursor.fetchone()
        assert flag == 0
        cursor.execute('UPDATE pool_accounts SET is_admin=1 WHERE email=%s', (email,))
        assert role == 'admin' and stored.startswith('$argon2id$') and admin.hasher.verify(stored, password)
        db.commit()
        origin = {'Origin': 'https://pool.test'}

        def login(secret=password):
            return client.post('/api/auth/login', json=dict(email=email, password=secret), headers=origin)

        assert client.get('/api/admin/pools').status_code == 401
        assert client.get('/api/admin/reports').status_code == 401
        member = accounts.app.test_client()
        credentials = dict(email="member@example.invalid", password=secrets.token_urlsafe(24))
        def member_post(path, **extra):
            return member.post('/api/member/'+path, headers=origin,json={**credentials,**extra})
        assert member_post('register',is_admin=1).status_code == 400
        assert member_post('register',role='admin').status_code == 400
        assert member.post('/api/member/register',json=credentials).status_code == 403
        result = member_post('register')
        assert result.status_code == 200 and result.json['user']['email']==credentials['email']
        member_id = result.json['user']['id']
        cursor.execute('UPDATE pool_accounts SET is_admin=1 WHERE id=%s', (member_id,))
        db.commit()
        assert member_post('login').json['redirect'] == '/admin/dashboard'
        assert member.get('/admin/dashboard').status_code == 200
        cursor.execute('UPDATE pool_accounts SET is_admin=0 WHERE id=%s', (member_id,))
        db.commit()
        assert member.get('/api/admin/pools').status_code == 401
        assert member_post('login').json['role'] == 'member'
        # Restart with both account types populated. The following logins must
        # still resolve the same credentials and the manually assigned roles.
        accounts.init_db()
        accounts.init_db()
        assert member_post('register').status_code == 409
        assert member.get('/admin/dashboard').location == '/account'
        assert member.get('/api/admin/pools').status_code == 401
        assert member.delete('/api/pools/1', headers=origin).status_code == 401
        assert member.post('/api/auth/login', headers=origin,json=credentials).json['redirect'] == '/'
        assert member_post('register',email=email).status_code == 409
        prefs = dict(types=['Public'], features=['Indoor'], openNow=False)
        assert member.put('/api/member/profile', headers=origin,json=prefs).json['user']['preferences']==prefs
        assert member.delete('/api/member/logout', headers=origin).status_code == 200
        assert member.get('/api/member/profile').json['user'] is None
        assert member_post('login').json['user']['preferences']==prefs
        assert member.get('/api/admin/reports').status_code==401
        print('PASS member signup, preferences, logout, login and admin isolation')
        api = accounts.app.test_client()
        auth = api.post('/api/auth/login', headers=origin, json=dict(email=email, password=password))
        assert auth.status_code == 200 and auth.json['role'] == 'admin'
        assert api.post('/api/auth/logout', headers=origin).status_code == 200
        assert api.get('/api/admin/pools').status_code == 401
        assert api.post('/api/auth/login',headers=origin,json=dict(email=email,password=password)).status_code == 200
        assert api.post('/api/auth/login',headers=origin,json=credentials).json['role']=='member'
        assert api.get('/api/admin/pools').status_code==401
        print('PASS JSON authentication and server-side session revocation')
        assert client.post('/api/auth/login', json=dict(email=email, password=password)).status_code == 403
        assert login('incorrect password').status_code == 401
        response = login()
        assert response.status_code == 200 and response.json['redirect'] == '/admin/dashboard'
        header = response.headers['Set-Cookie']
        for flag in ('Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/'):
            assert flag in header
        token = client.get_cookie(admin.COOKIE).value
        assert b'Welcome, Admin' in client.get('/admin/dashboard').data
        root = '/api/admin/pools'
        def write(url, method, data, status=200, version=None):
            headers = dict(origin)
            if version:
                headers['If-Match'] = '"' + version + '"'
            response = client.open(url, method=method, json=data, headers=headers)
            assert response.status_code == status, (response.status, response.data[:500])
            return response.get_json(silent=True)

        listing = dict(name='Quartz Basin', type='Public', street='1 Summer Drive', city='Atlanta',
                       state='GA', zip='30312', lat=33.74, lng=-84.38, status='pending',
                       amenities=['Indoor','Heated','Lifeguards','Parking','Accessibility'],
                       pricing='Free', hours='Weekdays 9–5', website='https://example.org')
        assert client.get(root).json['counts']['approved'] == len(pools)+1
        for field, val in [('lat', 91),('lng', False),('website','ftp://example.org'),
                           ('state','XX'),('name','  '),('amenities',['Other']),('zip','42'),('status','live')]:
            result = write(root, 'POST', {**listing, field:val}, 422)
            assert field in result['fields']
        created = write(root, 'POST', listing, 201)
        key = created['id']
        url = root + '/' + key
        assert created['reviewed_by'] and created['created_at'] and created['updated_at']
        assert client.get(url).json == created
        assert client.get(root+'?status=pending&q=summer&sort=name').json['items'] == [created]
        assert client.get(root+'?sort=status&limit=2').json['items']
        assert client.get(root+'?sort=unknown').status_code == 400
        public = client.get('/api/pools')
        assert key.encode() not in public.data
        etag = {'If-None-Match':public.headers['ETag']}
        assert client.get('/api/pools',headers=etag).status_code == 304
        approved = write(url+'/status', 'PATCH', dict(status='approved'), version=created['updated_at'])
        visible = client.get('/api/pools',headers=etag)
        row = next(p for p in visible.json if p['id'] == key)
        assert 'reviewed_by' not in row and 'reason' not in row and 'Lifeguards' in row['activities']
        assert row['hours'] == listing['hours'] and row['price'] == 0
        write(url,'PUT',listing,409,version=created['updated_at'])
        listing.update(name='Quartz Pool',status='approved')
        edited = write(url,'PUT',listing,version=approved['updated_at'])
        assert edited['name'] == listing['name'] and edited['created_at'] == created['created_at']
        rejected = write(url+'/status','PATCH',dict(status='rejected',reason='Internal note'))
        assert rejected['reason'] == 'Internal note' and key.encode() not in client.get('/api/pools').data
        assert client.get(root+'?q=Quartz&status=rejected').json['total'] == 1
        write('/api/pools/'+key,'DELETE',None,204)
        assert client.get(url).status_code == 404
        imported = root+'/'+str(pools[0]['id'])
        write(imported+'/status','PATCH',dict(status='rejected'))
        write(root+'/'+str(pools[1]['id']),'DELETE',None,204)
        with patch.dict(os.environ, {'POOL_SYNC_ON_START':'1'}):
            accounts.init_db()
        assert client.get(imported).json['status']=='rejected'
        assert client.get(root+'/'+str(pools[1]['id'])).status_code==404
        assert client.get('/api/admin/reports').json['total']==2
        write('/api/admin/reports/'+str(ticket),'PATCH',dict(status='resolved'))
        assert any(r['id']==ticket and r['status']=='resolved' for r in client.get('/api/admin/reports').json['items'])
        print('PASS pool validation, audit, stats, approval, edit, conflict, rejection, deletion, refresh and reports')
        guest = accounts.app.test_client()
        intake = '/api/pools/submit'
        history = '/api/my-submissions'
        submission = dict(submitterName='Pool Owner',submitterEmail='owner@example.invalid',
                          submitterPhone='404-555-0152',submitterRole='Owner',verified=True,
                          name='Cedar Waves',description='All ages',type='Indoor',street='20 Pine St',
                          city='Atlanta',state='GA',zip='30312',pricing='Free',hours='Daily 9–5',
                          amenities=['Showers','Lockers','Heated'],bookingUrl='https://example.org/book',
                          images=['https://example.org/photo'+str(n) for n in range(5)])

        def submit_as(actor, **changes):
            return actor.post(intake, headers=origin, json={**submission,**changes})

        assert guest.get(history).status_code==401
        assert submit_as(member,status='approved').status_code==400
        assert submit_as(member,submitted_by=1).status_code==400
        for field, value in [('verified',False),('lat',30),('images',['bad']),
                             ('images',submission['images']+['https://example.org/extra']),
                             ('submitterEmail','bad'),('submitterPhone','-------'),
                             ('submitterRole','Unknown'),('pricing',''),('hours',' '),
                             ('bookingUrl','http://example.org'),('description',None)]:
            invalid=submit_as(member,**{field:value})
            assert invalid.status_code==422 and invalid.json['fields'], (field,invalid.data)
        assert submit_as(guest).status_code==401
        result=submit_as(member)
        assert result.status_code==201 and result.json['tracked']
        ref=result.json['id']
        review=root+'/'+ref
        pending=client.get(root+'?status=pending').json
        assert pending['counts']['pending']==1
        assert {r['id'] for r in pending['items']}=={ref}
        assert [r['id'] for r in member.get(history).json['items']]==[ref]
        assert member.patch(review+'/approve',headers=origin,json={}).status_code==401
        assert ref.encode() not in guest.get('/api/pools').data
        admin_view=client.get(review).json
        assert admin_view['submitted_by']==member_id and admin_view['submitted_at'] and not admin_view['reviewed_by']
        assert admin_view['submitterName']==submission['submitterName'] and admin_view['lat'] is None
        admin_edit={**submission,'lat':33.7,'lng':-84.4,'name':'Cedar Wave Center'}
        write(review,'PUT',admin_edit)
        live=write(review+'/approve','PATCH',{})
        assert live['published_at'] and live['reviewed_by']
        public=next(item for item in guest.get('/api/pools').json if item['id']==ref)
        assert public['name']==admin_edit['name'] and public['lat']==33.7
        assert not any(key.startswith('submit') for key in public) and not public['phone']
        assert public['images']==submission['images'] and 'Showers' in public['amenities']
        assert member.get(history).json['items'][0]['status']=='approved'
        write(review+'/reject','PATCH',{'reason':' '},422)
        write(review+'/status','PATCH',{'status':'rejected'},422)
        write(review+'/reject','PATCH',{'reason':'Please confirm hours.'})
        assert member.get(history).json['items'][0]['feedback']=='Please confirm hours.'
        assert ref.encode() not in guest.get('/api/pools').data
        other = accounts.app.test_client()
        assert other.post('/api/member/register',headers=origin,json=dict(email=submission['submitterEmail'],
                          password=secrets.token_urlsafe(24))).status_code==200
        assert other.get(history).json['items']==[]
        assert all(submit_as(other).status_code==201 for _ in range(3))
        assert submit_as(other).status_code==429
        edit=history+'/'+ref
        assert other.get(edit).status_code==404
        assert member.get(edit).json['images']==submission['images']
        revised={**submission,'hours':'Weekdays','submitterEmail':'revised@example.invalid'}
        assert other.post(edit,headers=origin,json=revised).status_code==409
        assert member.post(edit,headers=origin,json=revised).status_code==201
        assert member.post(edit,headers=origin,json=revised).status_code==409
        assert member.get(history).json['items'][0]['status']=='pending'
        assert client.get(review).json['hours']=='Weekdays'
        with patch.dict(os.environ,POOL_SMTP_HOST='smtp.invalid',POOL_SMTP_FROM='test@example.invalid'), patch('recovery._mail.submit') as mail:
            assert member_post('forgot-password').status_code==200
            token=mail.call_args.args[-1].split('#')[1]
            new=secrets.token_urlsafe(24)
            assert member_post('reset-password',token=token,password=new).status_code==200
            assert member.get(history).status_code==401
            assert member_post('reset-password',token=token,password=new).status_code==400
            assert member_post('login',password=new).status_code==200
        print('PASS guest and member intake, private queue, publishing, attribution, feedback, isolation, limits')
        assert client.post('/api/pools', headers=origin).status_code == 405
        assert client.post('/admin/logout', headers={'Origin': 'https://other.test'}).status_code == 403
        cursor.execute("UPDATE admins SET role='disabled'")
        db.commit()
        assert client.get('/admin/dashboard').status_code == 303
        assert client.delete('/api/pools/1', headers=origin).status_code == 403
        assert login().status_code == 401
        cursor.execute("UPDATE admins SET role='admin'")
        db.commit()
        assert client.post('/admin/logout', headers=origin).status_code == 303
        assert client.get_cookie(admin.COOKIE) is None
        client.set_cookie(admin.COOKIE, token)
        assert client.get('/admin/dashboard').status_code == 303
        for field in ('last_seen', 'expires'):
            assert login().status_code == 200
            cursor.execute(f'UPDATE admin_sessions SET {field}=UTC_TIMESTAMP()-INTERVAL 1 DAY')
            db.commit()
            assert client.get('/admin/dashboard').status_code == 303
        for _ in range(5):
            assert login('wrong password').status_code == 401
        assert login().status_code == 429
        cursor.execute('UPDATE admin_login_limits SET expires=UTC_TIMESTAMP()-INTERVAL 1 DAY')
        db.commit()
        assert login().status_code == 200
        cursor.execute('UPDATE admin_login_limits SET hits=30 WHERE bucket=%s',
                       (admin.digest('ip:127.0.0.1'),))
        db.commit()
        assert login().status_code == 429
        print('PASS CLI, Argon2id, removed routes, authorization, origin checks, cookies, logout, expiry and lockout')


if __name__ == '__main__':
    run()
