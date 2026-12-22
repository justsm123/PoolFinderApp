# PoolFinder accounts

Start local MySQL with the database specified in `BackendService/db_config.py`.
Install Python dependencies with `python3 -m pip install -r BackendService/requirements.txt`.
Run these commands from the project root in separate terminals.

1. `npm run accounts` starts the Flask API on 127.0.0.1:8190 and creates pool_accounts and pool_sessions if missing.
2. `npm run dev` starts the UI and proxies /api to Flask. Open /account on the URL printed by Rsbuild.

Use POOL_DB_USER and POOL_DB_PASSWORD to override the local database credentials.
For local integration testing, start both servers with the UI on 3190 and run
`python3 BackendService/test_accounts.py`. It creates and removes a random test account.

Each tab keeps its own bearer token in sessionStorage. Sessions expire after 24 hours.
Pool types, features and the open-now setting are saved to MySQL. Homepage location searches apply them.
Explicit category shortcuts replace saved filters for that search. Favorites and bookings remain browser-local per account.

For deployment, use a production server and HTTPS with a same-origin /api reverse proxy.
Provide separate database credentials outside source control, rotate existing embedded credentials,
and configure request throttling for registration and login before exposing the API publicly.
