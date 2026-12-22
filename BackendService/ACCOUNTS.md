# PoolFinder accounts

Start local MySQL with the database specified in `BackendService/db_config.py`.
Install Python dependencies with `python3 -m pip install -r BackendService/requirements.txt`.
With Node 22.12+ and npm dependencies installed, run `npm run dev` to start the API and UI together.
The UI proxies /api to 127.0.0.1:8190. To run only the API use `npm run accounts`.
Startup creates missing MySQL tables and imports the directory from src/data/seed.js when directory_pools is empty.
The app reads listings from directory_pools.listing. The public OSM download is the original source snapshot.

Review incoming requests with `SELECT * FROM contact_requests WHERE status='new' ORDER BY created_at`.
The API categorizes messages by keywords. It does not send mail or automatically change listings.

page_visits records the connecting IP, page path and time. Visits older than 30 days are purged on the next visit.
Local development records loopback. Only set POOL_TRUST_PROXY=1 behind one trusted reverse proxy that
overwrites X-Forwarded-For and prevents direct client access to Flask. Restrict access to these tables.

Use POOL_DB_USER and POOL_DB_PASSWORD to override the local database credentials.
For local integration testing, start both servers with the UI on 3190 and run
`python3 BackendService/test_accounts.py`. It creates and removes a random test account.

Each tab keeps its own bearer token in sessionStorage. Sessions expire after 24 hours.
Pool types, features and the open-now setting are saved to MySQL. Homepage location searches apply them.
Explicit category shortcuts replace saved filters for that search. Favorites and bookings remain browser-local per account.

For deployment, use a production server and HTTPS with a same-origin /api reverse proxy.
Provide separate database credentials outside source control, rotate existing embedded credentials,
and configure request throttling for registration and login before exposing the API publicly.
