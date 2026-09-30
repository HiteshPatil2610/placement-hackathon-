# Security closeout status — 2026-09-30

This records what was observed in the signed-in dashboards and on the isolated
Neon branch. The application is **not production-ready** until the staging
rollout and the remaining cloud controls below pass.

| Item | Verified state | Next action |
| --- | --- | --- |
| CSP | `CSP_ENFORCE=true` locally sent the full policy with nonce-stamped scripts; default remains Report-Only. | Deploy to protected staging, collect `/api/security/csp-report` logs for several days, resolve violations, then enable the flag on staging and later production. |
| Neon runtime role | DML grants and ACL probe passed on the isolated `integration-tests` branch with a NOLOGIN role. Production continues to use the table owner. | Create a LOGIN runtime role in the production branch, apply grants as owner, probe privileges and app flows, then rotate deployed `DATABASE_URL` and `DATABASE_URL_UNPOOLED`. Keep migration credentials outside app runtime. |
| Clerk development | Session claim is already `{ "publicMetadata": "{{user.public_metadata}}"`; email verification at sign-up is on. Maximum session lifetime shows 7 days. Inactivity timeout is off and marked Pro. Self-deletion was disabled and the change was applied to existing users. | Repeat the controls on a production Clerk instance when created. Set a supported inactivity timeout if the plan permits; verify redirect origins against the final deployment domain. |
| Vercel | The signed-in `aditya-khebades-projects` scope shows no project or deployment. Blob has a separate `CampusHire` Public store and `Test_branch` Private store. | Import or identify the CampusHire project; configure separate staging/production env vars, preview protection, `CRON_SECRET`, private Blob token, and a protected staging URL. Test unauthenticated direct access to a private object. |
| Neon recovery/network | Free plan history window is 6 hours. Manual backup branches exist. Public internet is on; any IP may connect with credentials, and the IP allowlist control is disabled on this plan. | Establish a backup/restore drill and retention appropriate to the data. Upgrade if IP allowlisting is required, then restrict to actual egress IPs. |
| Integration suite | Five additive migrations were applied to isolated `integration-tests`; all 55 tests pass. The former department roster mock omitted its authenticated `user`. | Keep the isolated branch current and run the suite in CI with a dedicated URL. Do not point it at production. |
| Five-account and ZAP re-test | No protected staging deployment URL exists in the accessible Vercel scope. | Use [staging-retest.md](staging-retest.md) once deployed; record exact denied HTTP results, row invariants, CSP reports and ZAP findings. |

Do not set `CSP_ENFORCE=true` in production on the basis of the local probe.
The staging report period and authenticated re-test are required to detect
legitimate script, Clerk, and upload flows that code review cannot exercise.
