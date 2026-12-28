# PoolFinder

## Local setup

Follow the [installation, database and admin setup guide](BackendService/ACCOUNTS.md) to configure the Flask backend, initialize MySQL and create the first admin from a terminal. With the virtual environment active, run `npm run dev`.

[Public PoolFinder](http://127.0.0.1:3190/) supports guest browsing and browser-local My Oasis lists. Use **[Login](http://127.0.0.1:3190/account)** beside My Oasis or [Sign up](http://127.0.0.1:3190/register). The server sends members to the homepage and authorized staff to the dashboard. Public signup creates only a regular member. The [management dashboard](BackendService/ACCOUNTS.md#managing-the-directory) supports submissions, approval, editing, deletion and report resolution. Both `/admin` and `/api` must reach Flask in production.

## Submit a pool

[Submit a pool](http://127.0.0.1:3190/submit-pool) as a guest or member. Sign in before submitting to track decisions in [My Submissions](http://127.0.0.1:3190/dashboard). Public listings require approval. See the [review workflow, API and migration instructions](BackendService/ACCOUNTS.md#submission-and-publication).

## Directory updates

After [rebuilding the source snapshot](scripts/README.md), run `python3 BackendService/sync_directory.py` to preview changes. Add `--apply` to import new listings and replace matching unreviewed records with snapshot data in one transaction. Review manual edits before applying. Database-only listings are retained. For automatic processing, set `POOL_SYNC_ON_START=1` on the API server and start the API with `npm run accounts` or `npm run dev`. Each initialization imports the current local snapshot, including updates to matching unreviewed IDs. Admin edits and deletions are preserved. Leave this disabled when manual edits must take precedence. This does not download new source data. Without the flag only an empty directory is seeded.

## Map costs (PF-007)

React Leaflet loads CARTO Dark Matter raster tiles after consent. Panning and zooming can request more tiles. Budget by tile requests, since one map view can fetch many tiles.

[CARTO's published basemap pricing](https://www.carto.com/basemaps/) includes 1 million monthly requests for commercial use or 5 million for noncommercial use, with paid plans starting at $500 per month. At an illustrative 20 requests per visit, those allowances cover about 50,000 or 250,000 map visits respectively. Measure actual requests before budgeting. The current URL sends no API key. Confirm eligibility and key requirements with CARTO before deploying and monitor usage against the applicable allowance.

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
