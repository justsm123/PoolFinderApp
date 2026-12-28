# Pool Finder App issue log

**December 27, 2026 update** — [Member accounts and admin access](BackendService/ACCOUNTS.md) are separate. Guest browsing and My Oasis remain available. Member signup and login are optional. Password recovery remains retired.

December 26, 2026 review of the six medium-priority issues in the open issues report. PF-001 and PF-004 were already resolved and are included in the totals.

| Issue | Status | Outcome |
| --- | --- | --- |
| PF-002 | Resolved | Contact Us stores submissions in the MySQL inbox. |
| PF-003 | Resolved | The API can refresh MySQL automatically from the local snapshot at startup. Opt in with POOL_SYNC_ON_START=1. No external download or recurring job was scheduled. |
| PF-005 | Resolved | The pool details page uses a lane photo with a darker overlay. |
| PF-006 | Resolved | Verified initial import and API reads against a disposable MySQL 9.4 database. Repeated imports preserve database-only rows. |
| PF-007 | Resolved | The [map cost review](README.md#map-costs-pf-007) documents usage allowances and pricing. Confirm eligibility before deployment. |
| PF-008 | Resolved | My Oasis prompts guests to log in and opens after authentication. |
| PF-009 | Resolved | MySQL records visitor IP addresses and page paths with 30-day retention. |
| PF-010 | Resolved | MySQL stores accounts and sessions. |
| PF-011 | Resolved | Login passed integration testing. An incomplete success response now shows a retryable error. |
| PF-012 | Resolved | Registration passed integration testing. An incomplete success response now shows a retryable error. |
| PF-013 | Resolved | Reduced the pool details banner padding, removed the fixed minimum height and left-aligned its content. |
| PF-014 | Resolved | Contact submissions store name, email, category, subject, message and related pool or URL. Existing clients can still submit email and message alone. |
| PF-015 | Retired | Public password recovery was removed with public accounts. |
| PF-016 | Resolved | See on Map selects the pool by ID, shows the address and centers the highlighted marker after map consent. |

## December 26 verification (historical)

- All 14 frontend tests passed, including new coverage for password recovery, comma-separated cities, canceled geolocation and ZIP radius boundaries. Lint and the production build passed.
- Isolated Chrome runs at 390 and 1440 pixels used the 4,787-row fixture and simulated API responses. Both verified the map marker position for the last listing, contact confirmation, password mismatch handling and return to login. External map tiles were blocked.
- A separate Flask integration run used real MySQL over a private socket. It checked directory refresh, legacy and expanded contact submissions, request limits by account and IP, reset email content with mocked SMTP, expired and replaced links, concurrent redemption, session revocation and login with the changed password. The test removed its temporary schema.
