# CampusHire deployment, costs, scaling and recovery

Research conducted 30 September–1 October 2026. Prices are USD, before taxes and currency conversion. This is a deployment recommendation, not a production-readiness certification. Provider documentation was checked online; Neon pages were also retrieved through its documentation connector where the web reader failed. No cloud resources or application code were changed by this research.

## Recommendation

Launch with **Vercel Pro + Neon Launch + Clerk + the existing public/private Vercel Blob model**. Keep the Next.js monolith. Vercel runs the UI, server components, server actions and API routes; you do not need to rent a separate backend server for these. The database, authentication and uploaded files remain managed services.

For initial budgeting, reserve **$50–100/month**, with a working estimate around **$40–60 with Clerk Free** or **$65–85 with monthly Clerk Pro**, under the small-workload assumptions below. These are planning ranges, not limits on the bill or a promise about capacity.

```mermaid
flowchart LR
    U[Students and administrators] --> V[Vercel: Next.js UI and server code]
    U --> C[Clerk: authentication]
    V --> C
    V --> N[Neon: production Postgres]
    V --> B[Vercel Blob: public logos and private files]
    N -. database exports .-> S[Independent encrypted backup storage]
    B -. file copies and manifest .-> S
```

The repository declares Next.js 15, Prisma 6 and Clerk Next.js 6. The separate `campushire_frontend` directory is a prototype; deploy the Next.js project at `CampusHire`, relative to this workspace, after checking the Git repository root in the hosting import screen.

Next.js supports full-featured Node.js and Docker deployment, so there is an escape path if the hosting choice changes. A static export does not support this application's server-dependent features. [Next.js deployment options](https://nextjs.org/docs/app/getting-started/deploying).

## Hosting alternatives

| Option | Current entry pricing | Fit for CampusHire |
| --- | --- | --- |
| Vercel Pro | $20/month platform fee, one deploying seat and $20 usage credit included | Recommended: direct fit for Next.js and the existing Blob/cron integration. Additional deploying seats cost $20 each; students and placement-office app users are not deploying seats. |
| Render paid Node web service | Small instance from $7/month; an example 2 GB instance is $25/month | Reasonable alternative for an always-running Node process. The smallest instance may be too small; measure memory and load. Workspace, bandwidth, worker and scaling charges can add to compute. |
| Railway | Hobby $5/month minimum usage; Pro $20/month minimum usage, each including that amount of resources | Useful for a Node service and future worker. These are billing floors, not an unlimited server price. Metered CPU, memory and egress determine the bill. |
| VPS or AWS container hosting | Depends on instance, region, traffic and supporting services | More operational work: patching, proxy/TLS, process management, monitoring, deployments and recovery. Consider when requirements or measured cost justify it. |

Sources: [Vercel Pro](https://vercel.com/docs/plans/pro-plan), [Render instance examples](https://render.com/articles/render-vs-railway), [Railway pricing](https://railway.com/pricing).

Vercel Hobby is for personal, non-commercial use. For an institutional production system, budget Pro rather than assume Hobby is the appropriate plan. [Vercel pricing and plan purpose](https://vercel.com/pricing).

Moving to Render or Railway can keep Neon and Clerk. Keep Blob initially if desired, but review credential integration, file flows, the Vercel-specific IP header used by the rate limiter, cron scheduling and caching on the new host. Portability requires a deployment review, not a rewrite of placement logic.

## Prices that matter

### Hosting and file storage

New Vercel Pro teams use Flat Rate CDN by default; existing teams can opt in. Its included tier covers **1 million CDN requests and 1 TB transfer/month**. Higher tiers add $20/month for 10M requests/50 TB, $100 for 50M/50 TB, or $300 for 150M/50 TB. Covered resources include CDN, fast data transfer and Blob transfer; sustained use can change the following month's tier. **Function execution, Blob storage and other metered resources remain separate.** [Flat Rate CDN](https://vercel.com/blog/introducing-flat-rate-cdn).

Vercel Functions bill active CPU, provisioned memory and invocations. Singapore's published compute rates are $0.160/CPU-hour and $0.0133/GB-hour; the invocation rate starts at $0.60/million. Waiting on a database is not active CPU time, but memory and other applicable usage still count. [Functions pricing](https://vercel.com/docs/functions/usage-and-pricing).

Blob's base published rates are **$0.023/GB-month**, **$0.40/million simple operations** and **$5/million advanced operations**. Region affects pricing. For example, Mumbai storage is $0.025/GB-month. At the base rate, 20 GB costs $0.46/month for storage; 100 GB costs $2.30. Operations and applicable transfer/serving costs are additional, and private file reads also invoke the authorized Next.js route. [Blob pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing), [Mumbai regional rates](https://vercel.com/docs/pricing/regional-pricing/bom1).

The $20 Vercel usage credit is applied across eligible metered resources: do not add the full Blob cost again if it is already covered by that credit. Do not assume Hobby allowances are extra Pro allowances.

The documented V1 scope uses Clerk for signup verification/admin invitations and in-app notifications for placement updates. It does not require a separate transactional-email service or AI API subscription at launch. Adding email alerts or AI features later would introduce their own usage costs.

### Neon database

| Plan | Compute | Data storage | Recovery window | Suggested use |
| --- | --- | --- | --- | --- |
| Free | 100 CU-hours/project/month | 0.5 GB/project included | 6 hours, capped history | Development or a disposable pilot |
| Launch | $0.106/CU-hour | $0.35/GB-month | Up to 7 days | Initial production recommendation |
| Scale | $0.222/CU-hour | $0.35/GB-month | Up to 30 days | When longer recovery, SLA or advanced network controls are required |

Current plan documentation says paid plans have **no minimum monthly fee**; older pricing announcements mention historical minimums. Launch includes 10 branches/project, Scale 25. Extra branches cost $1.50/branch-month, prorated hourly; branch compute and changed data also cost money. Paid plans include 500 GB/project/month public egress, then $0.10/GB. [Neon plans](https://neon.com/docs/introduction/plans).

History costs **$0.20/GB-month**, separate from live data. Paid projects default to a **one-day** history window: upgrading does not automatically select seven or thirty days. Configure the chosen window explicitly. [History window](https://neon.com/docs/postgres/backup-restore/history-window).

### Clerk authentication

Clerk Free includes **50,000 monthly retained users per application**. MRU counts a user active in the month after their initial signup day; it is not the total number of database records. Pro is **$25/month billed monthly**, or **$20/month equivalent billed annually**. The first overage band above 50,000 MRUs is $0.02/user/month, with volume tiers beyond it.

For one college, feature requirements are more likely to trigger Pro than user count. Pro includes MFA and custom session lifetime. CampusHire's department roles live in its own database/metadata; they do not by themselves require Clerk's paid Organizations add-on. Production instance activation is separate from choosing a paid subscription. [Clerk pricing](https://clerk.com/pricing).

## Illustrative monthly budget

No audience size, concurrency, measured usage or budget has been provided. These scenarios model a modest launch, not a claim that a certain compute size supports a given number of students.

Assume one Vercel deploying seat; the included CDN tier; all eligible Vercel compute/build/Blob usage fits within its $20 credit; a 5 GB production database; 2 GB average retained WAL history; below the Neon egress allowance; no paid observability add-ons or extra branch fees. Always-on scenarios use 730 hours/month.

| Production database workload | Compute arithmetic | Database total, including $1.75 data and $0.40 history | Hosting + database + $3 staging + $3 backup allowance | With monthly Clerk Pro |
| --- | --- | --- | --- | --- |
| 0.25 CU, active 8 hours/day for 30 days | 0.25 × 240 × $0.106 = $6.36 | $8.51 | $34.51 | $59.51 |
| 0.25 CU, always on | 0.25 × 730 × $0.106 = $19.35 | $21.50 | $47.50 | $72.50 |
| 0.5 CU, always on | 0.5 × 730 × $0.106 = $38.69 | $40.84 | $66.84 | $91.84 |
| 1 CU average, always on | 1 × 730 × $0.106 = $77.38 | $79.53 | $105.53 | $130.53 |

These calculations use the verified unit rates above. History size depends on writes, not just database size or retention days. The staging/backup allowances are assumptions, not vendor quotes; file-backup size, requests, export traffic and runner costs can exceed them. Any Vercel resources above credit increase the totals. Domains, tax, foreign-exchange fees, support and labor are excluded.

For INR planning only, using an assumed ₹90/USD makes the $50–100 reserve approximately ₹4,500–9,000 before tax. This is deliberately not a live exchange-rate quote.

## Environment design

| Environment | App deployment | Database | Authentication and files |
| --- | --- | --- | --- |
| Production | Release branch, custom HTTPS domain | Dedicated production root branch, restricted runtime role | Clerk production instance; production public/private Blob stores |
| Staging/UAT | Protected, stable staging deployment | Schema-only branch with synthetic data, or separate project | Separate Clerk app/instance and separate public/private stores |
| PR preview | Temporary preview | Isolated temporary database branch | Development auth and test stores; no production credentials |
| CI integration | GitHub runner | Disposable Postgres container or isolated branch | Mocks/test credentials, never the production services |

A separate staging Vercel project is the easiest initial arrangement to audit; projects in the same Pro team still share usage and credit. A protected preview with branch-specific environment variables is also viable. A staging branch isolates writes, but a separate Neon project provides a stronger administrative boundary. Ordinary full-data branches contain student PII; use schema-only/synthetic data for routine testing. A tightly restricted temporary production-data clone can be useful for migration rehearsal.

Database branches do not merge business records like Git merges code. Promote code and apply tested schema migrations to the existing production database. Replacing production with staging would replace its user records and application history.

Clerk development instances are unsuitable for real users and capped at 100 users. Current Clerk docs explicitly say development users cannot be migrated to a production instance. Treat existing development users as a re-enrollment/linkage task, not a settings clone. CampusHire's `relink-clerk-identity.ts` requires a verified matching email, privileged actor and specific identity checks; rehearse it before claiming it will handle every account. [Clerk environments](https://clerk.com/docs/guides/development/managing-environments), [Clerk migration limitations](https://clerk.com/docs/guides/development/migrating/overview).

Production setup needs a domain under your control, DNS access, live keys, production webhook URL/signing secret, and any required production OAuth credentials. Start this before launch day. [Clerk production deployment](https://clerk.com/docs/guides/development/deployment/production).

## Database scaling without rebuilding

For a new India-focused project, **Singapore is a sensible candidate for both Vercel functions and Neon**. Current Neon regions include Singapore but do not list Mumbai. Match application compute to the database region, then measure latency from campus. If an existing database is elsewhere, first place functions near it or rehearse a migration. A Neon project's region is fixed; moving it requires a new project and data migration. [Neon regions](https://neon.com/docs/introduction/regions), [Vercel function region configuration](https://vercel.com/docs/functions/configuring-functions/region).

Suggested starting point to load-test: 0.25 or 0.5 CU minimum, 1–2 CU maximum. This is a tuning hypothesis. Autoscaling adds compute within configured bounds; it cannot repair missing indexes or inefficient queries. [Neon autoscaling](https://neon.com/docs/introduction/autoscaling).

Keep scale-to-zero enabled on staging. On production, compare the first-request delay after inactivity with the always-on cost. Neon normally suspends after five idle minutes and resumes on the next query; paid plans can disable suspension. Notification polling and database-backed health probes can keep it active, so an eight-hour usage estimate requires observation. [Scale to zero](https://neon.com/docs/introduction/scale-to-zero).

Use pooled runtime `DATABASE_URL` and direct connections for migrations/dumps. The repository already uses a shared Prisma client, `relationJoins`, a per-process connection limit of five and a direct migration URL. Five is not a whole-application limit: every running function process has its own pool. Connection pooling helps accommodate clients; it does not guarantee query throughput. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling).

Scale in this order:

1. Measure SQL latency, pool waits, CPU/memory, query count and slow pages during realistic concurrent registration/application/import/export traffic.
2. Keep pagination, select needed columns, batch independent reads, and verify indexes for actual department/drive/application filters. Preserve the existing database constraints and server-side permissions.
3. Increase the compute ceiling when measurements show resource pressure. Monitor actual CU-hours and bills.
4. Move long imports, exports and notification fan-out into durable jobs only when needed. A worker can call existing domain services without splitting the whole monolith.
5. Add a read replica if heavy reports measurably contend with writes. Replicas cost additional compute and are eventually consistent; keep authorization, eligibility and post-write confirmations on the primary. A replica is not a historical backup. [Neon read replicas](https://neon.com/docs/introduction/read-replicas).

For future portability, retain the existing feature/domain boundaries and storage adapter; keep internal IDs independent of Clerk IDs; keep migrations and operational SQL in Git; parameterize provider settings. Use additive schema releases: add new fields, deploy compatible code, backfill, migrate readers, and remove old fields only in a later reviewed release. If multiple colleges become a requirement, plan tenant isolation before onboarding them—the documented V1 model is single-college.

## Production data and backup design

Use three distinct tools for different failures:

| Tool | Purpose | Limitation |
| --- | --- | --- |
| Neon point-in-time recovery | Recover mistakes within seven days on Launch | Same provider; only configured retained history is available |
| Pre-release branch or snapshot | Fast inspection/recovery around a migration | Same account/provider; a static checkpoint, not an independent continuously updated backup |
| Encrypted independent database and file backups | Recover from provider/account loss or older incidents | Recovery takes a tested restore procedure and can lose writes since the last successful export |

Suggested starting policy: nightly custom-format `pg_dump`, 30 daily copies and 12 monthly copies; pre-release export; incremental copies of durable Blob files; documented user/account recovery. Adjust long-term retention to the college's approved data policy. Neon also supports paid scheduled snapshots, but they complement independent exports. [Neon backup strategies](https://neon.com/docs/postgres/backup-restore/backups).

Store exports in an independent private object-storage account, such as S3, with encryption, versioning and a suitable retention policy. Use separate backup credentials with narrow permissions. Object Lock can protect retained copies from deletion; choose its mode/retention deliberately. [S3 encryption](https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingServerSideEncryption.html), [S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html).

CampusHire already has a local `scripts/backup-db.ts`. It is not scheduled off-site protection. It excludes ownership/privilege restoration, so grants and roles need their own recovery definition. It also loads local env files with `override: true`, which must be addressed before using it in an environment-selected scheduled job; a production job must not silently pick a developer's database.

Back up the complete system: Postgres records/schema/migrations and role configuration; durable Blob objects plus a manifest of keys/checksums; Clerk user identifiers/metadata using supported export procedures; DNS, webhook and environment-variable inventory in a secure place. Postgres does not contain Clerk passwords or sessions. Temporary roster files can follow their short lifecycle instead of permanent archival.

The current app deletes replaced files. A restored database may reference a file deleted later. Archive old durable objects or retain recoverable versions/copies long enough to cover database restore points; coordinate the file manifest with database exports. Otherwise the database can restore successfully while documents remain missing.

Define recovery targets before launch: for example, maximum 24 hours of data loss if relying on the nightly independent export, and a 1–2 hour restoration target. These are targets to test, not provider guarantees. PITR can recover more recent retained states while Neon remains available.

Monthly drill: restore into an isolated empty database; recreate roles/grants; check migration status, counts, constraints and representative files; reconcile DB roles with Clerk metadata; exercise representative authorized flows; record elapsed time. During a real incident, pause writes, restore into a new isolated target first, reconcile newer valid writes, then cut over deliberately. A wholesale rewind loses good submissions after the restore point. A Vercel code rollback does not undo database, Clerk or Blob changes.

## Release process and project-specific gaps

The pasted plan is partly outdated. The latest 30 September repository closeout says no deployed project was visible in the accessible Vercel scope, while an older tracker section says earlier academic fixes were live. **Actual production existence, project owner and production Git branch remain unverified here.** Do not base release commands on either assumption.

Verified from the current files:

- CI exists and runs client generation, migrations on disposable Postgres, type checks, unit tests and integration tests. The inspected workflow does not run lint or a production Next.js build. Add these release gates and confirm the remote run passes.
- `package.json` lacks explicit `postinstall: prisma generate`. Add generation to installation/build so Vercel's dependency cache cannot leave the client stale.
- Several uploads accept **5 MiB** and send bytes through Next.js route handlers. Vercel's documented request limit is **4.5 MB**: near-limit uploads can be rejected before app validation. Choose a lower cap with multipart overhead allowed, or authenticated direct-to-private-Blob uploads followed by server byte validation/quarantine before binding a file. Preserve ownership and roster privacy. [Function limits](https://vercel.com/docs/functions/limitations), [Blob client uploads](https://vercel.com/docs/vercel-blob/client-upload).
- The latest closeout records CSP enforcement rehearsed locally, runtime-role permissions rehearsed on an isolated branch, and no production runtime-role switch. Signed-in staging checks are still required; these historical results were not rerun for this research.
- Daily file cleanup is configured at `0 3 * * *` in `vercel.json`: 03:00 UTC, or 08:30 IST. Verify the desired timing, secret, successful execution and failure alerting. [Vercel cron timezone](https://vercel.com/docs/cron-jobs).

Recommended release sequence:

1. Identify cloud owners, Git production branch and domain; choose the production region; confirm billing and recovery settings.
2. Configure isolated staging, including separate database, auth, stores and secrets. Test at least two departments, students, department admins and the super admin; include denied access and maximum-size uploads.
3. Rehearse pending migrations and backfills on a restricted production-like database clone; document locks, timings and recovery steps. Verify both old and new app versions against additive schema changes.
4. Make CI green, run a staging load test around deadline traffic, and complete the remaining authentication/CSP/cloud checks in `docs/security/cloud-closeout.md`.
5. Before cutover, verify recoverable DB/file backups and establish the production runtime role. Keep owner/migration secrets in an approved release job, outside the deployed app.
6. Apply the rehearsed migrations with direct privileged credentials in one controlled release step; deploy/promote the tested commit only afterward. Do not automatically run production migrations on every preview build. In this Prisma 6 project, `DATABASE_URL_UNPOOLED` may also be required by deployed configuration: if present in app runtime, it should be a restricted direct URL, not the owner's credential.
7. Smoke-test the real domain, role scope, webhook signature rejection, file access, cleanup and support contacts; observe errors and latency; retain the last known good deployment.

Use budget alerts on every provider. On Vercel, decide deliberately whether a spend threshold pauses production; an alert-only setting and an automatic shutdown have different availability consequences. Monitor backup freshness, webhook failures, 5xx rates, database pool waits and cleanup failures. Scrub student data and secrets from logs.

The remaining sizing inputs are enrolled/retained users, peak concurrent sessions near deadlines, file quantities/average sizes/downloads, whether admin MFA is required, desired recovery/uptime, and monthly budget. Load-test results and the first billing month should replace these illustrative estimates.
