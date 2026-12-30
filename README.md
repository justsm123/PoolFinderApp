# PoolFinder

## Local setup

Follow the [installation, database and admin setup guide](BackendService/ACCOUNTS.md) to configure the Flask backend, initialize MySQL and create the first admin from a terminal. With the virtual environment active, run `npm run dev`.

[Public PoolFinder](http://127.0.0.1:3190/) supports guest browsing and browser-local My Oasis lists. Use **[Login](http://127.0.0.1:3190/account)** beside My Oasis or [Sign up](http://127.0.0.1:3190/register). The server sends members to the homepage and authorized staff to the dashboard. Public signup creates only a regular member. The [management dashboard](BackendService/ACCOUNTS.md#managing-the-directory) supports submissions, approval, editing, deletion and report resolution. Both `/admin` and `/api` must reach Flask in production.

## Submit a pool

[Submit a pool](http://127.0.0.1:3190/submit-pool) while signed in. Track decisions in [My Submissions](http://127.0.0.1:3190/dashboard). Public listings require approval. See the [review workflow, API and migration instructions](BackendService/ACCOUNTS.md#submission-and-publication).

## Directory updates

After [rebuilding the source snapshot](scripts/README.md), run `python3 BackendService/sync_directory.py` to preview changes. Add `--apply` to import new listings and replace matching unreviewed records with snapshot data in one transaction. Review manual edits before applying. Database-only listings are retained. Automatic processing defaults to `POOL_SYNC_ON_START=1`. Start the API with `npm run accounts` or `npm run dev`. Each initialization imports the current local snapshot, including updates to matching unreviewed IDs. Admin edits and deletions are preserved. Set `POOL_SYNC_ON_START=0` to seed only empty directories. Processing includes supplemental pool facts and uses local snapshots. External downloads remain manual.

## Low-traffic hosting

Serve the production build as static files and proxy /api and /admin to Flask. The approved directory is compressed once per revision per worker and revalidated with an ETag. Account and admin responses stay private. The API stores public app page paths and IP addresses and removes records older than 30 days on the next visit. See [configuration](BackendService/ACCOUNTS.md) for proxy and password reset settings. Refresh the page or return to the tab to check for updates.

The optional map loads standard OpenStreetMap tiles only after consent. Follow the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Keep browser caching, attribution and the Referer header enabled. This service is best-effort and intended here for light interactive use. Reassess before increasing traffic. Directions and booking links open externally.

## Production build

Build the app for production:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Learn more

To learn more about Rsbuild, check out the following resources:

- [Rsbuild documentation](https://rsbuild.rs) - explore Rsbuild features and APIs.
- [Rsbuild GitHub repository](https://github.com/web-infra-dev/rsbuild) - your feedback and contributions are welcome!
