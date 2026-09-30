# Staging security re-test

Run only after a protected staging deployment uses its own Clerk instance,
Neon branch, and Blob stores. Record the deployment URL and commit SHA, then
create five **test** accounts: Student A and Student B in separate departments,
Admin A and Admin B for those departments, and one Super Admin. Use disposable
test records and IDs.

For each denied attempt, capture the request and response status/body, then
confirm the target row did not change. A denial should not reveal whether a
foreign ID exists. Keep credentials, cookies, and student personal data out of
the report.

| Actor | Replay target | Expected |
| --- | --- | --- |
| Student A | Student B profile, document and application IDs | denied, no data |
| Student B | Student A profile, document and application IDs | denied, no data |
| Admin A | Admin B department's student, drive, application and export IDs | denied, no data or change |
| Admin B | Admin A department's student, drive, application and export IDs | denied, no data or change |
| Any non-Super Admin | Super Admin routes and actions, including invitations | denied |
| Admin A/B | Forbidden drive status transitions and locked-field edits | denied, no change |
| Admin A/B | Concurrent publish and concurrent application stage move | one valid transition, consistent event history |

Use all five accounts in a real browser for the CSP pass: sign-in, dashboard,
profile, drive details, upload, apply, exports, announcements and notifications.
Review `[csp-report]` logs afterward. Test direct access to a private Blob URL
without a token (denied) and `/api/files/<id>` as owner, foreign student and
foreign department admin (owner succeeds; others denied).

For the unauthenticated passive scan, after confirming the staging URL is
reachable and isolated, use the [official ZAP baseline scan](https://www.zaproxy.org/docs/docker/baseline-scan/):

```powershell
docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://STAGING-HOST
```

Save the summary and investigate each warning. The baseline only spiders and
passively scans public pages; authenticated routes need the five-account checks
above or a separate authenticated ZAP context.
