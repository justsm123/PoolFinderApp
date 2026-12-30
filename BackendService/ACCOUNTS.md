# PoolFinder administration

The public React application supports guest search, map access, contact and browser-local My Oasis lists. Flask renders the admin pages separately. Members can sign up and log in from the Login button beside My Oasis. Everyone uses the same sign-in form. Only a direct database update grants administrator access.

## Files

| Path relative to the repository root | Responsibility |
| --- | --- |
| BackendService/members.sql | Member accounts, admin flag and member sessions |
| BackendService/accounts.sql | Contact requests |
| BackendService/migrations/ | Conditional schema upgrades for older databases |
| BackendService/members.py | Optional member signup, authentication, session schema and preferences |
| BackendService/admin.sql | MySQL schema for admins, opaque sessions and login limits |
| BackendService/admin.py | Argon2id, server authorization, login, logout and dashboard |
| BackendService/create_admin.py | Interactive administrator provisioning |
| src/pages/Account.jsx | Shared sign-in form, signup and member preferences |
| BackendService/templates/dashboard.html, dashboard.css, dashboard.js | Dashboard, listing dialogs and reports |
| BackendService/pools.sql | Directory schema, deletion history and revision counter |
| BackendService/submissions.py | Member intake, rate limits and private history |
| src/pages/SubmitPool.jsx, MySubmissions.jsx, Submissions.css | Public form, confirmation and member status page |
| BackendService/listings.py | Schema migration, moderation, search, validation and reports |
| BackendService/accounts.py | Flask application, public API, request guard and schema initialization |
| BackendService/.env.example | Configuration template |
| BackendService/test_isolated.py | Private MySQL integration tests |
| rsbuild.config.js | Local proxies for /admin and /api |
| src/App.jsx and src/components/layout/Navbar.jsx | Public routes and navigation |

## First run

Use Node 22.12+, Python 3.11+ and MySQL 8+. Create a dedicated MySQL database and user through your database administrator. Initialization needs CREATE, ALTER, REFERENCES and data access on that database. Use a separate, restricted runtime identity in production.

From the repository root on macOS or Linux, prepare the environment once.

```sh
npm ci
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r BackendService/requirements.txt
cp -n BackendService/.env.example BackendService/.env
chmod 600 BackendService/.env
```

Edit the ignored BackendService/.env file before starting. Process environment variables take precedence. Never put these credentials into the frontend environment or a client bundle. The PoolFinder API no longer reads db_config.py. For an existing installation, point these variables to its database and rotate any credentials previously committed to source control.

| Variable | Value |
| --- | --- |
| POOL_DB_NAME, POOL_DB_USER, POOL_DB_PASSWORD | Required database name, username and nonempty password |
| POOL_DB_HOST, POOL_DB_PORT | Defaults to 127.0.0.1 and 3306 |
| POOL_PUBLIC_ORIGIN | Required for admin form submissions. Use http://127.0.0.1:3190 locally or the exact public HTTPS origin in production, without a path |
| POOL_TRUST_PROXY | Default 0. Set to 1 only behind one trusted proxy that overwrites X-Forwarded-For and blocks direct Flask access |
| POOL_SYNC_ON_START | Default 1. Set to 0 to skip refreshing a populated directory at initialization |

Run the following with the virtual environment active. Stop any older PoolFinder API first. Each time you run `npm run dev`, it starts its own API on port 8190 (or a free local port if occupied) using the configured MySQL database. If PoolFinder is already running on port 3190, the command prints its URL and exits. Press Ctrl+C in the original terminal before restarting. Keep the same database settings across restarts. If running the API separately, use `npx rsbuild dev` for the frontend alone.

```sh
python -m flask --app BackendService/accounts.py init-db
python BackendService/create_admin.py
npm run dev
```

For manual setup of an empty MySQL database, run `members.sql`, `admin.sql`, `pools.sql`, then `accounts.sql` from BackendService. For upgrades, use `init-db` so column checks select only the required migration scripts.

The first command initializes tables and seeds an empty directory. The second prompts for an email and a unique 15–128 character password twice, with hidden input. Duplicate emails are rejected. Skip the CLI for an existing account. All accounts, including existing administrators on first migration, default to is_admin=0. Verify the intended account ID and email before running this statement in MySQL with the actual values.

```sql
UPDATE pool_accounts SET is_admin=1 WHERE id=123 AND email='admin@example.org';
```

Log in again to open the dashboard. No default credentials are supplied.

Open http://127.0.0.1:3190/account in Chrome. Use the exact configured origin. Secure cookies are always enabled. For devices or browsers without loopback secure-cookie support, use HTTPS. Check that the dashboard survives refresh, then log out and revisit /admin/dashboard. The browser should return to login. Public search is available at the site root.

## Member accounts

The public Login button opens /account. Sign up opens /register. Member POST /api/member/register and POST /api/member/login accept only email and password (12–128 characters). GET and PUT /api/member/profile retrieve and save preferences. DELETE /api/member/logout invalidates the member session. All credentials are stored in pool_accounts. The server checks pool_accounts.is_admin and honors disabled admin records after verifying the password. A successful sign-in invalidates previous sessions in this browser. The migration stops on duplicate legacy email addresses to avoid promoting a member by mistake.

Member passwords use Argon2id. Existing scrypt credentials upgrade after successful sign-in. The member cookie expires after 24 hours. A member session cannot authorize dashboard or moderation actions. Favorites and bookings stay browser-local, separated by member ID. Guest lists are separate. The login form links to /forgot-password. Set POOL_SMTP_HOST and POOL_SMTP_FROM in BackendService/.env, plus POOL_SMTP_USER and POOL_SMTP_PASSWORD if the mail server requires authentication. POOL_SMTP_PORT defaults to 587 with STARTTLS. Port 465 uses implicit TLS. Set POOL_PUBLIC_ORIGIN to the site serving /reset-password. Links expire after 30 minutes. A successful reset invalidates outstanding links and existing member and admin sessions.

## Admin access policy

- Sessions use a random 256-bit cookie with Secure, HttpOnly, SameSite=Strict, Path=/ and no Domain. MySQL stores its SHA-256 digest. Idle timeout is 30 minutes and absolute lifetime is eight hours. Logout deletes the session server-side.
- Each protected request requires pool_accounts.is_admin=1 and an active admin record. To revoke access, set is_admin to 0 and delete that administrator's admin_sessions rows in the same transaction.
- Login permits five attempts per normalized email and 30 attempts per connecting IP in a 15-minute window. Success clears the email counter. All workers share MySQL counters. State-changing requests require a matching Origin.
- Protected HTML requests and the legacy /admin/login URL redirect to /account. JSON clients receive 401 or 403 and the login location. The guard covers /api/admin and its children and mutations under /api/pools except the dedicated public POST /api/pools/submit. GET /api/pools remains public. The JSON login endpoint accepts credentials without a session. Logout requires admin access.
- Contact messages remain public submissions. POST /api/visits records allowlisted public app paths and the client IP in directory_visits. Each accepted visit purges records older than 30 days. Restrict database access to this data.

## Managing the directory

Open `/admin/dashboard` after logging in. The totals cover all statuses, independent of the current search. Use **Add pool** to enter a submission. The form defaults to pending. Only approved pools appear in public search. Submission feedback is visible to the submitting member. Notes for admin-created rows remain internal. **Reports** shows the existing Contact Us inbox, including listing corrections. Resolve or reopen a ticket there. A report never changes a listing automatically.

For an existing database, back it up before deployment, stop old workers, then run the same `init-db` command above once before starting new workers. It upgrades `directory_pools` in place. Existing published rows remain approved. Their creation time is the migration time, and their reviewer is null until an admin acts. The default for new rows is pending. The trusted source snapshot initializes an empty directory with approved rows. Snapshot refresh skips admin-managed rows. Deletion removes the listing and keeps only its ID in `removed_pool_ids` so a later import cannot recreate it.

Public GET requests see committed changes immediately. A same-browser dashboard save signals open public tabs to revalidate. Other tabs check on focus. Unchanged requests use an ETag. Each API worker caches only the most recent approved directory in plain and gzip formats. Use the dashboard or sync tool for changes. If editing public listings directly in SQL, increment directory_version.revision for id=1 in the same transaction. A refreshed location search cannot recompute distances for new or moved pools until the visitor requests location again. The app does not retain the device coordinates.

## Submission and publication

Signed-in members can use **List Your Pool** at `/submit-pool`. Members can open **My Submissions** from their account, the confirmation page or `/dashboard`. Registration can store an optional full name. Members with no saved name enter it on the form. The form returns a reference ID. Only the member signed in at submission time can see that submission in their history. Neither entering another user's email nor signing up later gives access to an existing submission.

Open **Pending Review** on the management dashboard. Its count refreshes on focus. Count requests do not extend idle sessions. Same-browser submissions also signal the queue immediately. Select a listing name to check the submitter, timestamp, photos, location, amenities, links and schedule. Save corrections as pending or choose **Approve & Publish**. **Request changes** requires reviewer feedback. Enter feedback suitable for the submitter because members can read it. The review actions do not send email.

The migration in `init-db` extends the existing directory table in place. Contact data, member ID and review metadata live outside the JSON sent to public search. The backend assigns a random ID, pending status, signed-in member ID and UTC submission timestamp. Publication records the reviewer and UTC publication time. Unpublishing removes the public listing and clears its publication time. Existing imported rows may have unknown submission and publication dates.

### Member submission request

POST JSON to `/api/pools/submit` with the member session cookie and configured Origin. The following example uses optional HTTPS photos. The API accepts up to five direct image links. Use only links suitable for public display. PoolFinder does not host images. Submitters can provide a website and booking link or leave either blank. Submit both coordinates as numbers or omit both. Listings without coordinates appear in text search and can match an exact US ZIP, but are omitted from the map. Supported addresses use US state/territory or Canadian province/territory codes.

```json
{
  "submitterName": "Example Owner",
  "submitterEmail": "owner@example.org",
  "submitterPhone": "404-555-0102",
  "submitterRole": "Owner",
  "name": "Example Aquatic Center",
  "description": "Community pool with lap swimming.",
  "type": "Public",
  "street": "100 Example Way",
  "city": "Atlanta",
  "state": "GA",
  "zip": "30312",
  "hours": "Daily 9 am to 6 pm",
  "pricing": "Free",
  "website": "https://example.org",
  "bookingUrl": "https://example.org/book",
  "amenities": ["Heated", "Lap Lanes", "Lockers", "Showers"],
  "images": ["https://example.org/pool.jpg"],
  "verified": true
}
```

The JSON response includes id, status and tracked. Validation failures return 422 with inline field messages. The server rejects attempts to set review or ownership metadata. Each 15-minute window permits ten valid submissions per IP and four per email or signed-in account. Configure the proxy as described below so each visitor is counted correctly.

## JSON API

Send requests to the same origin using the session cookie. Include `Content-Type: application/json` for JSON bodies. Browser requests supply Origin automatically. A non-browser client must send the configured Origin for writes and maintain a cookie jar. A 401 or 403 from the admin guard includes the login location. The dashboard redirects back to login. HTML requests use 303.

| Method and path | Body or result |
| --- | --- |
| POST /api/auth/login | email and password. Returns the role and destination, and sets the appropriate session cookie. Members go to / and authorized staff go to /admin/dashboard. |
| POST /api/auth/logout | Invalidates the session and clears the cookie. |
| GET /api/pools | Approved listings only. Excludes review notes, reviewer identity and internal timestamps. |
| POST /api/pools/submit | Requires a member session. Creates only pending rows. Returns 201 with the reference ID. |
| GET or POST /api/my-submissions/:id | Only the owner can load and resubmit a rejected listing. A successful POST returns it to pending review. |
| GET /api/my-submissions | Signed-in member history, including feedback on rejected submissions. Guests receive 401. |
| GET /api/admin/pools/counts | Live moderation counts. |
| PATCH /api/admin/pools/:id/approve | Publishes immediately. |
| PATCH /api/admin/pools/:id/reject | Rejects a submission. Supply reason, up to 500 characters. |
| GET /api/admin/pools | Returns items, total and counts. Query parameters are q, status (all, approved, pending, rejected), sort (newest, name, status), page and limit (1–100). |
| POST /api/admin/pools | Create from a listing body. Returns 201. |
| GET /api/admin/pools/:id | Fetch a listing with its status, reason, reviewed_by, created_at and updated_at. |
| PUT /api/admin/pools/:id | Replace editable fields with a full listing body. |
| PATCH /api/admin/pools/:id/status | Supply status and reason (up to 500 characters, required when rejecting a public submission). Only rejected listings retain the reason. |
| DELETE /api/admin/pools/:id or /api/pools/:id | Permanently delete after UI confirmation. Returns 204. Both paths require admin authorization. |
| GET /api/admin/reports | Paginated inbox using page and limit. |
| PATCH /api/admin/reports/:id | Supply status new or resolved. |

The dashboard sends the quoted updated_at value as If-Match for edits, status changes and deletion. A stale edit returns 409. Validation errors return 422 with a fields object. The backend records the authenticated admin ID on each create, edit and review. Search sorting and filtering run in MySQL.

Example listing body for POST or PUT:

```json
{
  "name": "Example Aquatic Center",
  "type": "Public",
  "street": "100 Example Way",
  "city": "Atlanta",
  "state": "GA",
  "zip": "30312",
  "lat": 33.75,
  "lng": -84.37,
  "description": "Community swimming facility.",
  "hours": "Mon–Fri 7 am–8 pm\nSat–Sun 9 am–5 pm",
  "amenities": ["Heated", "Indoor", "Lap Lanes", "Lifeguards", "Parking", "Accessibility"],
  "pricing": "Free",
  "website": "https://example.org",
  "imageUrl": "https://example.org/pool.jpg",
  "phone": "404-555-0102",
  "status": "pending"
}
```

Name, type, street, city, state, numeric lat/lng and status are required. Other fields are optional. Use HTTPS websites and photo URLs. Hours are display text. They do not drive automatic opening-time calculations. Public filters use the existing feature, activity and amenity names. The dashboard translates ADA access and kids' area into the directory's Accessibility and Kiddie Pool values.

## Production

Build with `npm run build`. Initialize the schema using a migration identity, provision the first administrator, then start Flask with the runtime identity from the repository root.

```sh
.venv/bin/gunicorn --chdir BackendService --bind 127.0.0.1:8190 --workers 2 accounts:app
```

Serve only dist/ from the web root. Terminate HTTPS at your reverse proxy and redirect HTTP to HTTPS. Preserve Origin, cookies and Set-Cookie. Route /admin, /admin/* and /api/* to Flask before the React fallback. Never cache these responses. Example Nginx locations inside the TLS server block, with the root set to the absolute dist directory and POOL_TRUST_PROXY=1 for this single proxy.

```nginx
location ~ ^/(admin|api)(/|$) {
    proxy_pass http://127.0.0.1:8190;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_cache off;
}
location / {
    try_files $uri $uri/ /index.html;
}
```

Keep the backend and MySQL private. Grant the runtime identity SELECT/INSERT/UPDATE on pool_accounts, SELECT/INSERT/DELETE on member_sessions, SELECT on admins, SELECT/INSERT/UPDATE/DELETE on admin_sessions and admin_login_limits, SELECT/INSERT/UPDATE/DELETE on directory_pools, SELECT/UPDATE on directory_version, INSERT on removed_pool_ids, SELECT/INSERT/UPDATE on contact_requests. Restrict CLI and migration credentials to operators. Remove stale cached frontend builds and retire the previous API during rollout.

## Testing

Run `npm run test`, `npm run lint` and `npm run build`. For database integration, supply a disposable MySQL socket with networking disabled and a passwordless local root inside a private directory. The suite creates and drops its own random schema and does not use the configured application database.

```sh
POOL_TEST_SOCKET=/path/to/private/mysql.sock .venv/bin/python -B BackendService/test_isolated.py
```
