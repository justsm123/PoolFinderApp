# PoolFinder

## Local setup

Install Node 22.12+, Python 3 and MySQL. Follow the [database setup](BackendService/ACCOUNTS.md), then run these commands from the repository root.

```sh
npm install
python3 -m pip install -r BackendService/requirements.txt
npm run dev
```

Open [PoolFinder](http://127.0.0.1:3190/). Keep the API running on port 8190 for login, registration, contact, visits and directory access. Run `python3 BackendService/test_accounts.py` while both services are running.

## Directory updates

After [rebuilding the source snapshot](scripts/README.md), run `python3 BackendService/sync_directory.py` to preview changes. Add `--apply` to import new listings and replace matching records with snapshot data in one transaction. Review manual edits before applying. Database-only listings are retained. For automatic processing, set `POOL_SYNC_ON_START=1` on the API server and start the API with `npm run accounts` or `npm run dev`. Each initialization imports the current local snapshot, including updates to matching IDs. Leave this disabled when manual edits must take precedence. This does not download new source data. Without the flag only an empty directory is seeded.

See [account setup](BackendService/ACCOUNTS.md#password-recovery) to configure password reset emails.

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
