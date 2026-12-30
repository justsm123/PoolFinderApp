"""Public intake and the signed-in submitter's private status history."""
import json
import secrets

from flask import Blueprint, g, jsonify, request

from admin import allowed, digest, same_origin
from listings import body, build_pool, contact_details, validation
from members import COOKIE

submissions = Blueprint('submissions', __name__)


def member_id():
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    g.cursor.execute("""SELECT account_id FROM member_sessions
        WHERE digest=%s AND expires>UTC_TIMESTAMP()""", (digest(token),))
    row = g.cursor.fetchone()
    return row['account_id'] if row else None


@submissions.get('/api/my-submissions/<key>')
def draft(key):
    account = member_id()
    if not account:
        return jsonify(error='Log in to edit a listing.'), 401
    g.cursor.execute("""SELECT listing,submitter_name AS submitterName,submitter_email AS submitterEmail,
        submitter_phone AS submitterPhone,submitter_role AS submitterRole,rejection_reason AS feedback
        FROM directory_pools WHERE pool_id=%s AND submitted_by=%s AND status='rejected'""", (key, account))
    row = g.cursor.fetchone()
    if not row:
        return jsonify(error='Listing unavailable for editing.'), 404
    return jsonify({**json.loads(row.pop('listing')), **row})


@submissions.post('/api/my-submissions/<key>')
@submissions.post('/api/pools/submit')
def submit(key=None):
    if not same_origin():
        return jsonify(error='Open the submission form on PoolFinder and try again.'), 403
    account = member_id()
    if not account:
        return jsonify(error='Log in to submit a pool.'), 401
    data = body()
    errors = {}
    contact = contact_details(data, errors)
    if data.get('verified') is not True:
        errors['verified'] = 'Confirm your authority or the accuracy of this information.'
    for field in ('status', 'submitted_by', 'reviewed_by', 'published_at', 'submitted_at', 'reason'):
        if field in data:
            return jsonify(error='Review and account fields are assigned by the server.'), 400
    # Never copy contact phone into the public listing.
    data['phone'] = ''
    editing = key is not None
    key = key or 'pool-' + secrets.token_hex(12)
    listing = build_pool(data, None, key, errors, submission=True)
    if errors:
        return validation(errors)
    g.cursor.execute('DELETE FROM admin_login_limits WHERE expires<=UTC_TIMESTAMP()')
    if not (allowed('submit-ip:' + str(request.remote_addr), 10)
            and allowed('submit-email:' + contact['submitterEmail'], 4)
            and allowed('submit-user:' + str(account), 4)):
        g.db.commit()
        return jsonify(error='Submission limit reached. Try again in 15 minutes.'), 429, {'Retry-After': '900'}
    if editing:
        g.cursor.execute("""UPDATE directory_pools SET listing=%s,status='pending',
            submitted_at=UTC_TIMESTAMP(6),submitter_name=%s,submitter_email=%s,
            submitter_phone=%s,submitter_role=%s,rejection_reason=NULL,reviewed_by=NULL,published_at=NULL
            WHERE pool_id=%s AND submitted_by=%s AND status='rejected'""",
            (json.dumps(listing), contact['submitterName'], contact['submitterEmail'],
             contact['submitterPhone'], contact['submitterRole'], key, account))
        if not g.cursor.rowcount:
            return jsonify(error='Listing unavailable for editing.'), 409
    else:
        g.cursor.execute("""INSERT INTO directory_pools
            (pool_id,position_index,listing,status,submitted_by,submitted_at,submitter_name,
             submitter_email,submitter_phone,submitter_role)
            VALUES (%s,-1,%s,'pending',%s,UTC_TIMESTAMP(6),%s,%s,%s,%s)""",
            (key, json.dumps(listing), account, contact['submitterName'], contact['submitterEmail'],
             contact['submitterPhone'], contact['submitterRole']))
    g.db.commit()
    return jsonify(id=key, status='pending', tracked=True), 201


@submissions.get('/api/my-submissions')
def mine():
    account = member_id()
    if not account:
        return jsonify(error='Log in to view your submissions.'), 401
    g.cursor.execute("""SELECT pool_id AS id,listing->>'$.name' AS name,
        listing->>'$.address' AS address,status,submitted_at,published_at,
        CASE WHEN status='rejected' THEN rejection_reason END AS feedback
        FROM directory_pools WHERE submitted_by=%s ORDER BY submitted_at DESC""", (account,))
    return jsonify(items=g.cursor.fetchall())
