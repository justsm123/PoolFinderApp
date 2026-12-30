# Pool Finder App issue log

## December 30, 2026 review

| Issue | Result |
| --- | --- |
| PF-003 | Startup processes the local source snapshot by default. External downloads remain manual. |
| PF-006 | MySQL stores enriched directory records. The local migration updated 4,775 records and a second preview found zero changes. |
| PF-013 | Pool banner actions and heading share a left edge. |
| PF-014 | Contact Us offers account help, category-specific guidance and a remaining character count. |
| PF-015 | Added request and reset screens. Isolated tests intercepted outgoing mail and verified single use and session revocation. Live delivery needs SMTP configuration. |
| PF-016 | See on Map shows only the requested listing and its full address. Missing coordinates produce an empty state. |
| PF-017 | Owners can edit and resubmit rejected listings under the original ID for fresh review. |
| PF-018 | Leaflet tests check selected marker, map center, popup and return navigation. External tile delivery is separate. |
| PF-019 | Public app visits record the page path and IP address. The next visit removes records older than 30 days. |
| PF-020 | Left-aligned the disclaimer in the public app, photo credits and admin dashboard. |

## December 29, 2026 review (historical)

The submitted dashboard counted 10 open and 10 closed issues before this review. The table below distinguishes existing functionality from work completed this round. Feature IDs are tracked separately.

| Issue | Status | Evidence or next step |
| --- | --- | --- |
| PF-003 | Available, opt-in | Startup can process the local snapshot with POOL_SYNC_ON_START=1. External data refresh remains manual. |
| PF-006 | Implemented | The directory API reads approved MySQL rows. Supplemental public facts still load from local files. |
| PF-013 | Implemented | The compact pool banner uses left-aligned text and wrapping actions. |
| PF-014 | Implemented | Contact Us includes name, email, category, subject, related listing and message. |
| PF-015 | Open | Email-based password recovery is unavailable. |
| PF-016 | Verified | The new route test opens the selected pool in Map View and returns to its details. |
| PF-017 | Open | Members can read rejection feedback but cannot yet edit and resubmit. |
| PF-018 | Partially verified | Selection and navigation passed without requesting external tiles. Live tile and marker checks remain. |
| PF-019 | Deferred | Page and IP tracking was removed for the low-cost version. The footer no longer claims visits are logged. |
| PF-020 | Implemented | The exact student disclaimer links to the listing correction form across the site. |

| Feature | Status | Scope |
| --- | --- | --- |
| F001 | Partial | Contact Us responds to the selected category and supports editable listing context. Further dynamic fields are undefined. |
| F002 | Existing module | Admin review, publication and report management are available. |
| F003 | Implemented | Report an issue sits beside Save to Oasis. It preselects the listing category and fills the subject and related pool from the directory. |

Verification included 24 passing frontend tests, lint on the changed JavaScript files and a production build. Contact submission tests used a mock API.

## Previous records (historical)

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
