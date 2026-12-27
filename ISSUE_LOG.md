# Pool Finder App issue log

**12 total · 0 open · 12 resolved**

Final testing accepted on December 22, 2026. The ten issues below were classified as medium-priority bugs. PF-001 and PF-004 were already resolved and are included in the totals.

| Issue | Status | Accepted outcome |
| --- | --- | --- |
| PF-002 | Resolved | Contact Us stores submissions in the MySQL inbox. |
| PF-003 | Resolved | A command previews and applies directory updates. No recurring job is scheduled. |
| PF-005 | Resolved | The pool details page uses a lane photo with a darker overlay. |
| PF-006 | Resolved | The directory loads pool listings from MySQL. |
| PF-007 | Resolved | The [map cost review](README.md#map-costs-pf-007) documents usage allowances and pricing. Confirm eligibility before deployment. |
| PF-008 | Resolved | My Oasis prompts guests to log in and opens after authentication. |
| PF-009 | Resolved | MySQL records visitor IP addresses and page paths with 30-day retention. |
| PF-010 | Resolved | MySQL stores accounts and sessions. |
| PF-011 | Resolved | Login passed integration testing. An incomplete success response now shows a retryable error. |
| PF-012 | Resolved | Registration passed integration testing. An incomplete success response now shows a retryable error. |

Six frontend tests passed, including login and registration tests with simulated API responses. Separate integration tests exercised the local API and MySQL. Lint passed.
