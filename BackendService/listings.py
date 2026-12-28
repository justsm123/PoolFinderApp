"""Moderated pool directory and private reports inbox."""
import json
import math
import re
import secrets
from pathlib import Path
from urllib.parse import urlsplit

from flask import Blueprint, g, jsonify, request

listings = Blueprint('listings', __name__)
STATUS = ('approved', 'pending', 'rejected')
TYPES = ('Public', 'Private Rental', 'Hotel', 'Community', 'Athletic Club', 'Indoor', 'Outdoor', 'Lap', 'Unverified')
FEATURES = ('Indoor', 'Outdoor', 'Heated', 'Saltwater', 'Lap Lanes', 'Diving Board',
            'Kiddie Pool', 'Accessibility')
OPTIONS = FEATURES + ('Lifeguards', 'Parking', 'Lockers', 'Showers')
ROLES = ('Owner', 'Manager', 'Lifeguard / Staff', 'Other')
PROVINCES = set('AB BC MB NB NL NS NT NU ON PE QC SK YT'.split())
STATES = json.loads((Path(__file__).resolve().parents[1] / 'src/data/states.json').read_text())
FIELDS = {'name': 150, 'description': 3000, 'street': 200, 'city': 100, 'state': 2, 'zip': 10,
          'hours': 1000, 'pricing': 200, 'website': 1000, 'phone': 40, 'imageUrl': 1000, 'bookingUrl': 1000}
COLUMNS = ('pool_id,listing,status,rejection_reason,created_at,updated_at,reviewed_by,'
           'submitted_by,submitter_name,submitter_email,submitter_phone,submitter_role,submitted_at,published_at')


def init_listings(cursor):
    for statement in Path(__file__).with_name('pools.sql').read_text().split(';'):
        if statement.strip():
            cursor.execute(statement)
    cursor.execute('SHOW COLUMNS FROM directory_pools')
    columns = {row[0]: row[4] for row in cursor.fetchall()}
    if 'status' not in columns:
        # The previous directory contained only published rows.
        cursor.execute("""ALTER TABLE directory_pools
            ADD status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved',
            ADD rejection_reason VARCHAR(500) NULL,
            ADD created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
            ADD updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
            ADD reviewed_by BIGINT UNSIGNED NULL,
            ADD FOREIGN KEY (reviewed_by) REFERENCES admins(id),
            ADD INDEX listing_status (status, position_index)""")
    if columns.get('status') != 'pending':
        cursor.execute("ALTER TABLE directory_pools ALTER COLUMN status SET DEFAULT 'pending'")


    if 'submitted_by' not in columns:
        cursor.execute("""ALTER TABLE directory_pools
            ADD submitted_by BIGINT NULL, ADD submitter_name VARCHAR(120) NULL,
            ADD submitter_email VARCHAR(254) NULL, ADD submitter_phone VARCHAR(40) NULL,
            ADD submitter_role VARCHAR(40) NULL, ADD submitted_at DATETIME(6) NULL,
            ADD published_at DATETIME(6) NULL,
            ADD FOREIGN KEY (submitted_by) REFERENCES pool_accounts(id) ON DELETE SET NULL,
            ADD INDEX submission_history (submitted_by,submitted_at)""")


def contact_details(data, errors):
    result = {}
    for key, limit in [('submitterName',120), ('submitterEmail',254), ('submitterPhone',40), ('submitterRole',40)]:
        raw = data.get(key)
        value = raw.strip() if isinstance(raw, str) else ''
        if not value or len(value)>limit:
            errors[key] = f'Enter a value up to {limit} characters.'
        result[key] = value
    result['submitterEmail'] = result['submitterEmail'].lower()
    if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', result['submitterEmail']):
        errors['submitterEmail'] = 'Enter a valid email address.'
    phone = result['submitterPhone']
    if not re.fullmatch(r'[0-9+(). x#-]{7,40}', phone) or not 7 <= len(re.sub(r'[^0-9]', '', phone)) <= 18:
        errors['submitterPhone'] = 'Enter a valid phone number with area code.'
    if result['submitterRole'] not in ROLES:
        errors['submitterRole'] = 'Select your relationship to the pool.'
    return result


def valid_url(value):
    try:
        url = urlsplit(value)
        return (url.scheme == 'https' and url.hostname and url.username is None
                and url.port != 0 and not re.search(r'[\s\\]', value))
    except ValueError:
        return False


def changed(cursor):
    cursor.execute('UPDATE directory_version SET revision=revision+1 WHERE id=1')


def serialize(row):
    item = json.loads(row['listing'])
    if row['submitted_at']:
        item.update(submitted_by=row['submitted_by'], submitted_at=row['submitted_at'].isoformat()+'Z',
                    submitterName=row['submitter_name'], submitterEmail=row['submitter_email'],
                    submitterPhone=row['submitter_phone'], submitterRole=row['submitter_role'])
    item['published_at'] = row['published_at'].isoformat()+'Z' if row['published_at'] else None
    return dict(item, status=row['status'], reason=row['rejection_reason'] or '',
                reviewed_by=row['reviewed_by'], created_at=row['created_at'].isoformat(),
                updated_at=row['updated_at'].isoformat())


def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def validation(errors):
    return jsonify(error='Check the highlighted fields.', fields=errors), 422


def validate_status(data, errors):
    status = data.get('status')
    if status not in STATUS:
        errors['status'] = 'Choose pending, approved or rejected.'
    reason = data.get('reason', '')
    if not isinstance(reason, str) or len(reason) > 500:
        errors['reason'] = 'Use up to 500 characters.'
        return status, None
    return status, reason.strip() if status == 'rejected' else None


def build_pool(data, original, key, errors, submission=False):
    values = {}
    for field, limit in FIELDS.items():
        value = data.get(field, '')
        if not isinstance(value, str) or len(value) > limit:
            errors[field] = f'Use up to {limit} characters.'
            value = ''
        values[field] = value.strip()
    for field in ('name', 'street', 'city', 'state'):
        if not values[field]:
            errors[field] = 'This field is required.'
    values['state'] = values['state'].upper()
    if submission and values['state'] in PROVINCES:
        if not re.fullmatch(r'[A-Za-z][0-9][A-Za-z] ?[0-9][A-Za-z][0-9]', values['zip']):
            errors['zip'] = 'Enter a Canadian postal code.'
    elif values['state'] not in STATES:
        errors['state'] = 'Enter a valid state or province code.'
    elif values['zip'] and not re.fullmatch(r'[0-9]{5}(-[0-9]{4})?', values['zip']):
        errors['zip'] = 'Use a five-digit ZIP or ZIP+4.'
    if values['phone'] and not re.fullmatch(r'[0-9+(). x#-]{7,40}', values['phone']):
        errors['phone'] = 'Enter a phone number with area code.'
    if submission:
        for field in ('description', 'zip', 'hours', 'pricing'):
            if not values[field]:
                errors[field] = 'This field is required.'
    for field in ('website', 'bookingUrl'):
        if values[field] and not valid_url(values[field]):
            errors[field] = 'Enter a full HTTPS URL.'
    photos = data.get('images', [values['imageUrl']] if values['imageUrl'] else [])
    if not isinstance(photos, list) or len(photos) > 5 or any(
            not isinstance(v, str) or len(v)>1000 or not valid_url(v) for v in photos):
        errors['images'] = 'Provide up to five valid HTTPS image URLs.'
    else:
        values['images'] = photos
        values['imageUrl'] = photos[0] if photos else ''
    for field, limit in [('lat', 90), ('lng', 180)]:
        number = data.get(field)
        if submission and data.get('lat') is None and data.get('lng') is None:
            values[field] = None
            continue
        if type(number) not in (float, int) or not -limit <= number <= limit or not math.isfinite(number):
            errors[field] = f'Enter a number between −{limit} and {limit}.'
        else:
            values[field] = number
    kind = data.get('type')
    if kind not in TYPES or (submission and kind == 'Unverified'):
        errors['type'] = 'Choose a pool type.'
    choices = data.get('amenities', [])
    if not isinstance(choices, list) or any(option not in OPTIONS for option in choices):
        errors['amenities'] = 'Choose amenities from the list.'
    if errors:
        return None

    # Keep imported metadata, but only accept explicitly validated fields from the client.
    item = dict(original or {'id': key, 'rating': 0, 'distance': None,
                             'gradient': 'linear-gradient(135deg,#06405a,#138f93)'})
    item.update(values)
    item['type'] = kind
    item['address'] = f"{values['street']}, {values['city']}, {values['state']} {values['zip']}".strip()
    item['source'] = 'PoolFinder'
    if kind in ('Indoor', 'Outdoor', 'Lap'):
        choices = choices + ['Lap Lanes' if kind == 'Lap' else kind]
    item['features'] = [v for v in FEATURES if v in choices]
    for field, options in [('activities', ['Lifeguards']), ('amenities', ['Parking', 'Lifeguards', 'Wheelchair Access', 'Lockers', 'Showers'])]:
        item[field] = [v for v in item.get(field, []) if v not in options]
        item[field].extend(v for v in options if v in choices or
                           (v == 'Wheelchair Access' and 'Accessibility' in choices))
    pricing = values['pricing']
    item['priceDisplay'] = pricing or 'Check fees'
    free = pricing.lower() == 'free'
    item['price'] = 0 if free else None
    item['priceType'] = 'Free' if free else ''
    # Editing a seeded demo must not silently turn simulated details into real claims.
    if item.get('example'):
        item['managedDemo'] = True
    item.pop('isOpenNow', None)
    return item


def pagination():
    page = min(1000000, max(1, request.args.get('page', 1, type=int)))
    size = min(100, max(1, request.args.get('limit', 20, type=int)))
    return size, (page - 1) * size


@listings.get('/api/admin/pools/counts')
def counts():
    g.cursor.execute('SELECT status,COUNT(*) AS n FROM directory_pools GROUP BY status')
    totals = dict.fromkeys(STATUS, 0)
    totals.update({r['status']:r['n'] for r in g.cursor})
    return jsonify(counts=totals)


@listings.get('/api/admin/pools')
def index():
    order = {'newest': 'created_at DESC', 'name': "listing->>'$.name' ASC",
             'status': 'status ASC'}.get(request.args.get('sort', 'newest'))
    status = request.args.get('status', 'all')
    if not order or status not in ('all', *STATUS):
        return jsonify(error='Invalid filter or sort order.'), 400
    g.cursor.execute('SELECT status,COUNT(*) AS n FROM directory_pools GROUP BY status')
    counts = dict.fromkeys(STATUS, 0)
    counts.update({row['status']: row['n'] for row in g.cursor})
    where, args = ['1=1'], []
    if status != 'all':
        where.append('status=%s')
        args.append(status)
    query = request.args.get('q', '').strip()
    if query:
        where.append("""LOCATE(LOWER(%s), LOWER(CONCAT_WS(' ',listing->>'$.name',
                      listing->>'$.city',listing->>'$.address'))) > 0""")
        args.append(query)
    condition = ' AND '.join(where)
    g.cursor.execute('SELECT COUNT(*) AS n FROM directory_pools WHERE ' + condition, args)
    total = g.cursor.fetchone()['n']
    size, offset = pagination()
    g.cursor.execute(f"""SELECT {COLUMNS} FROM directory_pools WHERE {condition}
                     ORDER BY {order}, pool_id LIMIT %s OFFSET %s""", [*args, size, offset])
    return jsonify(items=[serialize(r) for r in g.cursor], total=total, counts=counts)


@listings.post('/api/admin/pools')
@listings.route('/api/admin/pools/<key>', methods=['GET', 'PUT', 'DELETE'])
@listings.patch('/api/admin/pools/<key>/approve', defaults={'decision':'approved'})
@listings.patch('/api/admin/pools/<key>/reject', defaults={'decision':'rejected'})
@listings.patch('/api/admin/pools/<key>/status')
@listings.delete('/api/pools/<key>')
def manage(key=None, decision=None):
    data = body()
    errors = {}
    original = None
    if key is not None:
        g.cursor.execute(f'SELECT {COLUMNS} FROM directory_pools WHERE pool_id=%s FOR UPDATE', (key,))
        row = g.cursor.fetchone()
        if not row:
            return jsonify(error='Pool no longer exists.'), 404
        key = row['pool_id']
        if request.method == 'GET':
            return jsonify(serialize(row))
        version = request.headers.get('If-Match')
        if version and version != '"' + row['updated_at'].isoformat() + '"':
            return jsonify(error='Someone else changed this pool. Refresh and try again.'), 409
        original = json.loads(row['listing'])
    else:
        key = 'pool-' + secrets.token_hex(12)

    if request.method == 'DELETE':
        g.cursor.execute('INSERT IGNORE INTO removed_pool_ids (pool_id) VALUES (%s)', (key,))
        g.cursor.execute('DELETE FROM directory_pools WHERE pool_id=%s', (key,))
        changed(g.cursor)
        g.db.commit()
        return '', 204

    submitted = bool(original and row['submitted_at'])
    if decision:
        data['status'] = decision
    if submitted and request.method == 'PUT':
        data.setdefault('status',row['status'])
        previous = serialize(row)
        contact = contact_details({**previous, **data}, errors)
    status, reason = validate_status(data, errors)
    if submitted and status == 'rejected' and not reason:
        errors['reason'] = 'Explain what the submitter needs to change.'
    if request.method == 'PATCH':
        item = original
    else:
        item = build_pool(data, original, key, errors, submission=submitted)
    if errors:
        return validation(errors)
    if submitted and request.method == 'PUT':
        g.cursor.execute("""UPDATE directory_pools SET submitter_name=%s,submitter_email=%s,
            submitter_phone=%s,submitter_role=%s WHERE pool_id=%s""",
            (contact['submitterName'],contact['submitterEmail'],contact['submitterPhone'],contact['submitterRole'],key))
    params = (json.dumps(item), status, reason, g.admin['id'], key)
    if request.method == 'POST':
        g.cursor.execute("""INSERT INTO directory_pools
            (listing,status,rejection_reason,reviewed_by,pool_id,position_index)
            VALUES (%s,%s,%s,%s,%s,-1)""", params)
    else:
        g.cursor.execute("""UPDATE directory_pools SET listing=%s,status=%s,rejection_reason=%s,
            reviewed_by=%s,updated_at=CURRENT_TIMESTAMP(6) WHERE pool_id=%s""", params)
    if status == 'approved' and (original is None or row['status'] != 'approved'):
        g.cursor.execute('UPDATE directory_pools SET published_at=UTC_TIMESTAMP(6) WHERE pool_id=%s', (key,))
    elif status != 'approved':
        g.cursor.execute('UPDATE directory_pools SET published_at=NULL WHERE pool_id=%s', (key,))
    changed(g.cursor)
    g.cursor.execute(f'SELECT {COLUMNS} FROM directory_pools WHERE pool_id=%s', (key,))
    result = serialize(g.cursor.fetchone())
    g.db.commit()
    return jsonify(result), 201 if request.method == 'POST' else 200


@listings.get('/api/admin/reports')
def reports():
    size, offset = pagination()
    g.cursor.execute('SELECT COUNT(*) AS n FROM contact_requests')
    total = g.cursor.fetchone()['n']
    g.cursor.execute("""SELECT id,name,email,category,subject,related,message,status,created_at
        FROM contact_requests ORDER BY id DESC LIMIT %s OFFSET %s""", (size, offset))
    return jsonify(items=g.cursor.fetchall(), total=total)


@listings.patch('/api/admin/reports/<int:ticket>')
def review_report(ticket):
    status = body().get('status')
    if status not in ('new', 'resolved'):
        return jsonify(error='Invalid report status.'), 422
    g.cursor.execute('SELECT id FROM contact_requests WHERE id=%s FOR UPDATE', (ticket,))
    if not g.cursor.fetchone():
        return jsonify(error='Report no longer exists.'), 404
    g.cursor.execute('UPDATE contact_requests SET status=%s WHERE id=%s', (status, ticket))
    g.db.commit()
    return jsonify(status=status)
