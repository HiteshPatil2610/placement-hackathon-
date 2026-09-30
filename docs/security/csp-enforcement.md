# CSP rollout (Security Unit 05)

The full nonce policy is Report-Only by default. `CSP_ENFORCE=true` switches
the same policy to `Content-Security-Policy` on requests and responses. Leave
the variable unset on production until staging has been reviewed.

1. Deploy this change to staging with `CSP_ENFORCE` unset. Confirm an HTML
   response has `Content-Security-Policy-Report-Only` with `script-src` and a
   fresh `'nonce-…'`, plus the small enforced `Content-Security-Policy` with
   `frame-ancestors 'none'`. Confirm the nonce changes on another request.
2. Use real staging sessions as Student, Department Admin, and Super Admin.
   Exercise sign-in, sign-up, dashboards, forms, uploads, drives, applications,
   exports, announcements, and notifications. Include a new session and a
   refreshed session. Review `[csp-report]` entries in Vercel runtime logs for
   several days. The collector is `POST /api/security/csp-report`; it logs
   only normalized origins and paths. Resolve every unexpected violation.
3. Set `CSP_ENFORCE=true` for **staging only** and redeploy. Verify the full
   policy appears as `Content-Security-Policy`, Report-Only is absent, and
   Clerk and the signed-in flows still work. Check browser console and logs.
4. Apply the same environment value to production only after that pass. Verify
   the live response headers and repeat the three-role smoke test. If a needed
   flow breaks, unset `CSP_ENFORCE` and redeploy while investigating reports.

Changing a Vercel environment value requires a new deployment. Never put
credentials or report payloads in a ticket or commit.
