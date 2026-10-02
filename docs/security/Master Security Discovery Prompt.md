# CampusHire — Complete Pre-Production Security Discovery Audit

You are performing a **defensive security audit** of the CampusHire production application.

The goal of this task is NOT to immediately modify the code.

Your first responsibility is to **inspect the entire repository, identify security weaknesses, attack surfaces, missing controls, dangerous patterns, and potential vulnerabilities, and produce a detailed security audit report.**

Do not make code changes during this phase unless explicitly requested.

---

# 1. PROJECT CONTEXT

CampusHire is a college placement management platform.

Expected architecture:

* Next.js 15
* App Router
* TypeScript strict mode
* Prisma ORM
* Neon PostgreSQL
* Clerk authentication
* Vercel Blob for file storage
* Tailwind CSS
* shadcn/ui
* Server Actions
* Server-side rendering
* Role-based access control

Known roles:

* STUDENT
* DEPARTMENT_ADMIN
* SUPER_ADMIN

Important domain concepts include:

* Users
* Students
* Departments
* Department Admins
* Super Admins
* Master Drives
* Department Drives
* Drive eligibility
* Applications
* Application snapshots
* Recruitment stages
* Placement / selection
* Notifications
* Announcements
* Admin invitations
* Audit logs
* File uploads
* Exports

The application contains sensitive information including:

* Student personal information
* Academic information
* CGPA
* Backlogs
* Resume files
* Application information
* Placement information
* Company information
* Recruitment information
* Admin information

Treat all of this information as sensitive.

---

# 2. PRIMARY SECURITY OBJECTIVE

Determine whether an attacker can:

1. Access another user's data
2. Access another department's data
3. Become or impersonate an administrator
4. Escalate Student → Department Admin
5. Escalate Department Admin → Super Admin
6. Modify data they should not control
7. Bypass eligibility rules
8. Apply to drives they should not be eligible for
9. Modify another student's application
10. Modify application snapshots
11. Manipulate placement/selection results
12. Access unpublished drives
13. Modify locked/published drives
14. Upload malicious files
15. Execute JavaScript through stored or reflected content
16. Abuse endpoints through excessive requests
17. Enumerate users, students, drives, applications or IDs
18. Access private files
19. Obtain secrets or environment variables
20. Abuse invitations
21. Forge webhooks
22. Bypass middleware
23. Bypass UI restrictions by calling server functionality directly
24. Exploit race conditions
25. Trigger unauthorized state transitions
26. Extract sensitive information from API/server responses
27. Abuse exports/downloads
28. Exploit insecure business logic
29. Cause denial-of-service through expensive operations
30. Exploit dependencies or insecure production configuration

---

# 3. IMPORTANT AUDIT RULE

Do NOT assume that frontend restrictions provide security.

For every protected operation determine:

Frontend restriction
↓
Middleware restriction
↓
Server Action / API restriction
↓
Domain authorization
↓
Database query scoping
↓
Database constraints

Security must ultimately be enforced server-side.

If something is only protected in the UI, mark it as a vulnerability.

---

# 4. FIRST — MAP THE ENTIRE ATTACK SURFACE

Before analyzing individual vulnerabilities, inspect the entire repository.

Find and document:

* app routes
* route handlers
* Server Actions
* server components
* client components
* API endpoints
* middleware
* authentication utilities
* authorization utilities
* Prisma queries
* Prisma mutations
* database schema
* database migrations
* file upload logic
* file download logic
* Vercel Blob usage
* Clerk integration
* webhooks
* invitation functionality
* email functionality
* notification functionality
* exports
* search
* filtering
* pagination
* admin functionality
* student functionality
* public pages
* dynamic routes
* `[id]` routes
* `[slug]` routes
* query parameters
* forms
* redirect handlers
* external URLs
* third-party integrations

Create an attack-surface inventory.

For each item record:

* location
* functionality
* authentication required?
* role required?
* department scope?
* user-controlled input?
* database access?
* file access?
* external API?
* security-sensitive?

---

# 5. AUTHENTICATION AUDIT

Inspect the Clerk integration completely.

Check:

* authentication enforcement
* session validation
* session expiration
* session handling
* sign-in flow
* sign-out flow
* protected routes
* public routes
* authenticated routes
* admin routes
* server-side authentication checks
* client-side authentication checks
* role retrieval
* role trust boundaries
* Clerk metadata usage
* synchronization between Clerk and application User records

Determine whether an attacker can:

* access protected pages without authentication
* call protected Server Actions without authentication
* call APIs without authentication
* manipulate role information
* manipulate user IDs
* access another user's account data
* continue using an invalid/expired session
* exploit inconsistent Clerk/application user state

Important:

Never trust a user ID supplied by the client when the authenticated identity can be obtained from the server session.

Look for patterns such as:

userId from form data
userId from query parameter
userId from URL
userId from request body

Determine whether these values are being trusted instead of the authenticated Clerk identity.

---

# 6. AUTHORIZATION / RBAC AUDIT

Perform a complete authorization audit.

Roles:

* STUDENT
* DEPARTMENT_ADMIN
* SUPER_ADMIN

Build an authorization matrix.

Example:

| Operation                 | Student | Dept Admin | Super Admin |
| ------------------------- | ------- | ---------- | ----------- |
| View own profile          | ?       | ?          | ?           |
| Modify own profile        | ?       | ?          | ?           |
| View another student      | ?       | ?          | ?           |
| Modify another student    | ?       | ?          | ?           |
| View department drives    | ?       | ?          | ?           |
| Create department drive   | ?       | ?          | ?           |
| Publish department drive  | ?       | ?          | ?           |
| Configure assigned drive  | ?       | ?          | ?           |
| Create master drive       | ?       | ?          | ?           |
| Assign departments        | ?       | ?          | ?           |
| View applications         | ?       | ?          | ?           |
| Modify application        | ?       | ?          | ?           |
| Manage recruitment stages | ?       | ?          | ?           |
| Mark student selected     | ?       | ?          | ?           |
| Manage admins             | ?       | ?          | ?           |
| Create invitations        | ?       | ?          | ?           |
| View audit logs           | ?       | ?          | ?           |

Do not assume the existing intended permissions are correct.

Verify actual implementation.

---

# 7. IDOR / BOLA AUDIT

This is one of the highest-priority checks.

Search for every dynamic identifier:

* userId
* studentId
* departmentId
* driveId
* masterDriveId
* departmentDriveId
* applicationId
* snapshotId
* notificationId
* announcementId
* invitationId
* auditLogId
* fileId
* blob URL/key

For every read/update/delete operation ask:

"Can I replace this ID with another valid ID and access something I don't own?"

Check examples such as:

/students/[studentId]

/applications/[applicationId]

/drives/[driveId]

/departments/[departmentId]

If the server performs:

findUnique({ where: { id } })

determine whether ownership / department / role is separately verified.

Prefer authorization-aware queries such as:

findFirst({
where: {
id,
departmentId: authorizedDepartmentId
}
})

where appropriate.

Identify every possible cross-user and cross-department access path.

---

# 8. CROSS-DEPARTMENT ISOLATION

This is extremely important for CampusHire.

Test whether Department A can access:

* Department B students
* Department B drives
* Department B applications
* Department B recruitment stages
* Department B placement information
* Department B notifications
* Department B announcements
* Department B exports
* Department B files
* Department B analytics

Check both:

READ operations

and

WRITE operations.

Do not rely only on middleware.

Verify department scoping at the query/domain layer.

Look for:

departmentId from request body
departmentId from query parameters
departmentId from URL
departmentId from hidden form fields

Determine whether these can be manipulated.

---

# 9. PRIVILEGE ESCALATION AUDIT

Try to identify every possible privilege escalation path.

Test conceptually:

STUDENT
→ DEPARTMENT_ADMIN

DEPARTMENT_ADMIN
→ SUPER_ADMIN

STUDENT
→ SUPER_ADMIN

Look for:

* editable role fields
* role fields accepted from forms
* role fields accepted by Server Actions
* Clerk metadata updates
* User table role updates
* admin invitation logic
* admin creation logic
* role synchronization bugs
* insecure API endpoints
* missing authorization checks

A user must never be able to promote themselves.

---

# 10. SERVER ACTION SECURITY AUDIT

This is mandatory because the application uses Server Actions.

Find every Server Action.

For each action document:

* authentication check
* authorization check
* role check
* ownership check
* department check
* input validation
* rate limiting
* transaction usage
* sensitive data exposure
* error handling
* state-transition validation

Ask:

"If a malicious user manually invokes this Server Action without using the UI, what happens?"

The answer must be:

Unauthorized request rejected server-side.

Do not assume forms/buttons protect Server Actions.

---

# 11. API / ROUTE HANDLER AUDIT

Inspect every route handler.

For each:

* GET
* POST
* PUT
* PATCH
* DELETE

verify:

* authentication
* authorization
* input validation
* content type validation
* rate limiting
* request size limits
* output filtering
* error handling
* department isolation
* ownership verification

Look for endpoints that accidentally expose:

* complete database objects
* internal IDs
* emails
* phone numbers
* academic records
* audit information
* internal metadata
* Clerk information
* database errors

---

# 12. RATE LIMITING AUDIT

Determine where rate limiting is required.

High-risk operations include:

* login-related operations
* password/reset-related operations
* OTP operations
* invitation generation
* invitation acceptance
* email sending
* notifications
* file uploads
* application submission
* application withdrawal
* search
* exports
* analytics
* expensive queries
* AI operations
* webhooks
* admin operations

Determine whether rate limiting currently exists.

For every sensitive endpoint answer:

* Is it rate limited?
* What is the key?
* IP?
* User?
* Session?
* Account?
* Endpoint?
* Combination?
* What happens when limit is exceeded?
* Is the limit bypassable?

Also identify endpoints where attackers could create expensive repeated requests.

Do not implement rate limiting yet. Report missing controls first.

---

# 13. INPUT VALIDATION AUDIT

Find every user-controlled input.

Examples:

* names
* emails
* phone numbers
* CGPA
* backlog count
* company names
* job descriptions
* roles
* skills
* URLs
* application fields
* recruitment stage names
* announcements
* notifications
* search queries
* filters
* pagination
* IDs
* dates
* file metadata

Determine:

* Is validation performed server-side?
* Is schema validation used?
* Are types validated?
* Are ranges validated?
* Are strings length-limited?
* Are URLs validated?
* Are enums enforced?
* Are IDs validated?
* Are dates validated?
* Are unexpected fields rejected?

Client-side validation must NOT be considered sufficient.

---

# 14. SQL / DATABASE INJECTION AUDIT

Because Prisma is used, inspect all database access.

Look for:

* $queryRaw
* $executeRaw
* dynamic SQL
* unsafe SQL interpolation
* string-built queries
* dynamic filters
* dynamic sorting
* dynamic field names

Verify that Prisma parameterization is preserved.

Also inspect:

* search queries
* filtering
* sorting
* pagination
* reports
* exports
* analytics

Determine whether user input can influence raw SQL.

---

# 15. XSS AUDIT

Search for:

* dangerouslySetInnerHTML
* HTML rendering
* Markdown rendering
* rich text
* user-generated content
* job descriptions
* announcements
* notifications
* application answers
* profile fields

Test for:

Stored XSS

Reflected XSS

DOM XSS

Pay special attention to:

* job descriptions
* company information
* announcements
* student profiles
* admin-entered content

Determine whether sanitization is performed where required.

---

# 16. CSRF / REQUEST FORGERY AUDIT

Determine whether sensitive mutations can be triggered through unwanted requests.

Inspect:

* Server Actions
* POST endpoints
* DELETE endpoints
* PATCH endpoints
* cookie authentication
* origin checking
* SameSite configuration
* CSRF protection where applicable

Do not assume Server Actions automatically solve every CSRF-related concern.

Document the actual framework protections and any remaining risks.

---

# 17. FILE UPLOAD SECURITY AUDIT

CampusHire uses Vercel Blob.

Inspect every file upload.

Especially:

* resumes
* profile documents
* images
* company logos
* other attachments

Check:

* file type validation
* MIME validation
* extension validation
* file signature/magic-byte validation where appropriate
* maximum file size
* filename sanitization
* random storage names
* public/private access
* signed URLs
* URL expiration
* authorization before download
* authorization before deletion
* SVG handling
* HTML file handling
* executable file handling
* double extensions
* path traversal
* malicious content
* unrestricted file replacement

Critical question:

Can Student A obtain Student B's private resume simply by changing a file identifier or URL?

---

# 18. VERCEL BLOB / STORAGE SECURITY

Audit:

* public URLs
* private URLs
* token exposure
* signed URLs
* URL expiration
* storage keys
* blob deletion
* file replacement
* access control
* server/client exposure

Search the repository for:

BLOB
BLOB_READ_WRITE_TOKEN
BLOB_READ_WRITE_TOKEN
storage URLs
blob URLs

Make sure secrets never reach client-side JavaScript.

---

# 19. APPLICATION SECURITY

Audit the complete application lifecycle.

For every operation:

* create application
* edit application
* submit application
* withdraw application
* upload resume
* update answers
* freeze application
* snapshot application
* shortlist
* reject
* select

verify:

* ownership
* eligibility
* deadline
* drive status
* department
* application state
* role
* immutable fields
* race conditions

Important:

A user should not be able to modify protected application information after submission merely by directly calling the backend.

---

# 20. APPLICATION SNAPSHOT SECURITY

CampusHire uses immutable application snapshots.

Verify:

* snapshots cannot be edited
* snapshots cannot be deleted by ordinary users
* students cannot modify snapshot content
* admins cannot silently modify historical snapshot data
* snapshot references are correctly protected
* historical application state cannot be rewritten

Check whether immutability is:

* enforced by application logic
* enforced by database constraints
* protected through append-only architecture

Identify any bypass.

---

# 21. DRIVE SECURITY

Audit MasterDrive and DepartmentDrive.

Test:

* unauthorized creation
* unauthorized editing
* unauthorized publishing
* unauthorized closing
* unauthorized archiving
* unauthorized assignment
* unauthorized department modification

Verify lifecycle transitions.

For example:

DRAFT
→ PUBLISHED
→ ARCHIVED

and:

ASSIGNED
→ CONFIGURED
→ PUBLISHED
→ CLOSED
→ ARCHIVED

Determine whether users can skip lifecycle states by directly invoking server functions.

---

# 22. PUBLISHED / LOCKED DATA

Inspect all fields that should become immutable after publishing or locking.

Examples:

* eligibility rules
* application fields
* deadline
* selection configuration
* recruitment configuration
* drive identity
* published content

Determine whether the UI prevents editing only visually or whether the server actually rejects modifications.

---

# 23. ELIGIBILITY SECURITY

Audit eligibility enforcement.

Rules may include:

* department
* CGPA
* active backlogs
* batch
* other eligibility rules

Critical question:

Can a student manipulate request data to become eligible?

For example:

student sends:

cgpa = 10

backlogs = 0

departmentId = another department

Determine whether eligibility is calculated using trusted database records rather than client-provided values.

Eligibility must be authoritative server-side.

---

# 24. PLACEMENT / SELECTION SECURITY

Audit:

* shortlist
* reject
* select
* placement status
* package offered
* company
* recruitment stage

Determine whether unauthorized users can:

* mark themselves selected
* mark another student selected
* modify package
* alter placement status
* bypass recruitment stages
* bypass approval requirements

Check race conditions where two administrators modify the same application simultaneously.

---

# 25. ADMIN INVITATION SECURITY

Audit invitation functionality.

Check:

* token randomness
* token length
* token entropy
* expiration
* one-time use
* revocation
* role
* department binding
* invitation ownership
* replay protection
* brute force resistance

Critical scenario:

Can a Department Admin create an invitation that grants Super Admin privileges?

Can a user modify the invitation's department or role?

---

# 26. WEBHOOK SECURITY

Find all webhooks.

Especially:

* Clerk
* external services
* email providers
* payment providers if present
* storage services

Check:

* signature verification
* timestamp validation
* replay protection
* idempotency
* event validation
* authorization
* logging

A webhook endpoint must not blindly trust request bodies.

---

# 27. NOTIFICATION SECURITY

Audit:

* notifications
* announcements
* email notifications
* drive notifications

Determine whether a user can:

* create notifications for another user
* read another user's notifications
* modify another user's notifications
* trigger spam notifications
* send admin-only announcements
* target another department

Check notification recipient authorization.

---

# 28. EXPORT / DOWNLOAD SECURITY

Audit:

* CSV export
* Excel export
* PDF export
* reports
* student lists
* application lists
* placement reports

Critical question:

Can a Department Admin export students/applications belonging to another department?

Check whether exports bypass normal authorization.

Also check whether exports can cause:

* excessive database load
* memory exhaustion
* huge file generation
* unauthorized bulk data extraction

---

# 29. INFORMATION DISCLOSURE

Search for accidental leakage.

Check:

* API responses
* Server Action responses
* logs
* error messages
* console logs
* stack traces
* Prisma errors
* Clerk errors
* environment variables
* source maps
* debug routes

Look for:

* passwords
* tokens
* secrets
* internal IDs
* private emails
* private phone numbers
* database information
* stack traces
* API keys

---

# 30. ENVIRONMENT / SECRET SECURITY

Inspect:

.env
.env.local
.env.production
.env.example
Vercel environment configuration

Find all environment variables.

Classify each as:

PUBLIC
PRIVATE
SECRET

Check for:

* secrets committed to Git
* secrets exposed through NEXT_PUBLIC_*
* API keys in client code
* Clerk secret keys exposed
* database URLs exposed
* Blob tokens exposed
* webhook secrets exposed
* hardcoded credentials
* test credentials
* development credentials

Search the entire repository for:

password
secret
token
api_key
apikey
private_key
DATABASE_URL
CLERK_SECRET
BLOB_READ_WRITE_TOKEN

Do not print secret values in the report.

Only report:

SECRET FOUND AT: path:line

---

# 31. SECURITY HEADERS

Inspect production response headers.

Check for:

* Content-Security-Policy
* Strict-Transport-Security
* X-Content-Type-Options
* Referrer-Policy
* Permissions-Policy
* frame protection
* secure cookie configuration

Determine whether headers are missing or too permissive.

Do not blindly recommend headers that could break the application.

Explain each finding.

---

# 32. CORS / ORIGIN SECURITY

Inspect:

* CORS configuration
* allowed origins
* wildcard origins
* credentialed requests
* API access
* webhook endpoints

Determine whether:

Access-Control-Allow-Origin: *

is used unnecessarily.

Check whether credentials can be sent from unauthorized origins.

---

# 33. OPEN REDIRECT AUDIT

Search for:

redirect()
router.push()
router.replace()
NextResponse.redirect()

Determine whether user-controlled URLs are accepted.

Examples:

?redirect=
?next=
?returnUrl=

Determine whether an attacker can create:

https://campushire.com/login?redirect=https://evil.example

and redirect users to an external domain.

---

# 34. SSRF AUDIT

Search for server-side requests where users can influence URLs.

Examples:

* image fetching
* URL previews
* resume processing
* external API calls
* webhook testing
* company logo fetching

Determine whether attackers could force the server to request:

localhost
127.0.0.1
private IPs
cloud metadata endpoints
internal services

Report any SSRF possibilities.

---

# 35. RACE CONDITION AUDIT

Look for operations such as:

* apply
* withdraw
* select
* reject
* publish
* close
* invite
* create application
* upload
* delete

Ask:

"What happens if two identical requests arrive simultaneously?"

Check:

* database transactions
* unique constraints
* optimistic locking
* atomic updates
* state checks

Examples:

Two simultaneous applications should not create duplicates.

Two admins should not be able to perform conflicting state transitions that violate business rules.

---

# 36. DATABASE SECURITY

Inspect Prisma schema and migrations.

Check:

* primary keys
* foreign keys
* unique constraints
* indexes
* cascade behavior
* nullable fields
* enum constraints
* decimal handling
* deletion behavior
* referential integrity

Pay special attention to:

* User ↔ Student
* User ↔ DepartmentAdmin
* Department ↔ Student
* Department ↔ DepartmentDrive
* MasterDrive ↔ DepartmentDrive
* DepartmentDrive ↔ Application
* Application ↔ Snapshot

Identify where database constraints should enforce security/integrity rather than relying only on application code.

---

# 37. MASS ASSIGNMENT / OVERPOSTING

Search for code that accepts entire objects from clients.

Dangerous pattern:

update({
data: request.body
})

or equivalent.

Determine whether attackers can send unexpected fields such as:

role
departmentId
isAdmin
isSuperAdmin
status
selected
packageOffered
createdBy
publishedAt

Only explicitly allowed fields should be accepted.

---

# 38. ENUM / STATE MANIPULATION

Inspect all state fields.

Examples:

status
role
applicationStatus
driveStatus
recruitmentStage
placementStatus

Determine whether a client can submit arbitrary enum/state values.

Also verify that valid values are not enough by themselves.

State transitions must be authorized.

For example:

PUBLISHED → DRAFT

may be syntactically valid but business-rule invalid.

---

# 39. PAGINATION / QUERY ABUSE

Search for endpoints where users control:

* limit
* offset
* page
* sort
* filters
* search

Check:

* maximum page size
* maximum query complexity
* expensive sorting
* unindexed queries
* unrestricted exports
* large joins
* repeated expensive searches

Look for potential denial-of-service through database-heavy queries.

---

# 40. DEPENDENCY SECURITY

Inspect:

package.json
package-lock.json / pnpm-lock.yaml / yarn.lock

Identify:

* outdated dependencies
* known vulnerable dependencies
* abandoned packages
* unnecessary packages
* duplicated packages
* suspicious packages
* packages with dangerous install scripts

Run appropriate dependency audit tooling available in the repository.

Do NOT automatically upgrade dependencies during this discovery phase.

Report:

package
version
severity
affected functionality
recommended remediation

---

# 41. SUPPLY-CHAIN SECURITY

Inspect:

* npm scripts
* postinstall scripts
* build scripts
* CI/CD workflows
* GitHub Actions
* deployment configuration

Look for:

* secrets exposed to builds
* untrusted pull request execution
* unsafe GitHub Actions permissions
* dependency installation from arbitrary URLs
* shell execution using user-controlled input

---

# 42. ERROR HANDLING

Search for:

try/catch
console.error
throw new Error
Prisma errors
Clerk errors

Determine whether production users can see:

* stack traces
* SQL errors
* database schema
* internal paths
* environment information
* internal IDs

Errors should be useful for developers but minimal for attackers.

---

# 43. LOGGING / AUDIT TRAIL

Determine whether security-sensitive operations are logged.

Important operations:

* login-related security events
* role changes
* admin invitations
* admin creation
* drive publishing
* drive configuration changes
* eligibility changes
* application state changes
* placement selection
* deletion
* exports
* sensitive file access

Check whether logs contain enough information to investigate incidents.

Do NOT log:

* passwords
* secrets
* authentication tokens
* sensitive personal data unnecessarily

---

# 44. AUDIT LOG TAMPERING

Because CampusHire has AuditLog functionality, verify:

* who can create logs
* who can modify logs
* who can delete logs
* whether ordinary admins can manipulate logs
* whether historical logs are immutable
* whether users can erase evidence of their own actions

Audit logs should be treated as security-sensitive records.

---

# 45. FRONTEND SECURITY

Inspect client-side code for:

* secrets
* sensitive data
* insecure localStorage usage
* sensitive tokens
* dangerous HTML
* unsafe redirects
* exposed internal APIs
* hidden security fields

Remember:

Anything sent to the browser should be considered accessible to the user.

Hidden inputs are NOT security controls.

---

# 46. LOCAL STORAGE / SESSION STORAGE

Search for:

localStorage
sessionStorage
document.cookie

Determine whether sensitive information is stored there.

Especially:

* JWTs
* access tokens
* refresh tokens
* session information
* personal data

Report risky usage.

---

# 47. COOKIE SECURITY

Inspect cookies for:

* HttpOnly
* Secure
* SameSite
* Domain
* Path
* expiration

Do not expose authentication/session cookies to JavaScript unnecessarily.

---

# 48. BUSINESS LOGIC ATTACKS

Do not restrict the audit to traditional vulnerabilities.

Try to break the business rules.

Examples:

Can a student:

* apply after deadline?
* apply after drive closes?
* apply without eligibility?
* apply twice?
* withdraw after withdrawal deadline?
* modify application after submission?
* manipulate academic information?
* apply after being placed if policy prohibits it?

Can an admin:

* publish someone else's drive?
* edit another department's drive?
* select an ineligible student?
* modify locked recruitment data?
* access another department's applicants?
* create unauthorized admin invitations?

Can a super admin:

* accidentally violate data isolation?

Document every business-logic weakness.

---

# 49. SECURITY TEST MATRIX

For every security-sensitive feature create tests for:

### Positive test

Authorized user should succeed.

### Negative test

Unauthorized user should be rejected.

### Cross-user test

User A cannot access User B.

### Cross-department test

Department A cannot access Department B.

### Role escalation test

Student cannot perform admin action.

### Direct-request test

Calling backend directly must still be rejected.

### Modified-ID test

Changing IDs must not bypass authorization.

### Modified-body test

Changing protected fields must not bypass rules.

### Race-condition test

Concurrent requests must preserve integrity.

---

# 50. FINAL SECURITY FINDINGS FORMAT

Do NOT simply provide generic recommendations.

For every finding use:

## SEC-001 — Short vulnerability title

Severity:
CRITICAL / HIGH / MEDIUM / LOW

Category:
Authentication / Authorization / IDOR / XSS / etc.

Location:
file/path

Function:
function name

Line:
line number if available

Attack surface:
what can be attacked

Current behavior:
what the application currently does

Attack scenario:
describe a realistic unauthorized scenario

Impact:
what an attacker could achieve

Root cause:
why the vulnerability exists

Evidence:
specific code pattern / implementation

Recommended fix:
specific remediation

Required tests:
tests that should prove the vulnerability is fixed

Dependencies:
other modules affected by the fix

---

# 51. SEVERITY RULES

Use:

CRITICAL

* authentication bypass
* privilege escalation
* cross-department bulk data access
* arbitrary server-side code execution
* database compromise
* exposed production secrets
* unauthorized admin access

HIGH

* IDOR
* sensitive data exposure
* stored XSS
* unauthorized file access
* application manipulation
* placement manipulation
* webhook forgery
* missing authorization on sensitive mutations

MEDIUM

* missing rate limiting
* insufficient validation
* security headers
* information disclosure
* weak audit logging
* unsafe configuration

LOW

* minor hardening issues
* low-impact information leakage
* defense-in-depth improvements

Do not inflate severity.

Explain why each severity was chosen.

---

# 52. SECURITY SCORECARD

At the end create:

## Authentication

PASS / PARTIAL / FAIL

## Authorization

PASS / PARTIAL / FAIL

## IDOR/BOLA

PASS / PARTIAL / FAIL

## Rate Limiting

PASS / PARTIAL / FAIL

## Input Validation

PASS / PARTIAL / FAIL

## XSS

PASS / PARTIAL / FAIL

## CSRF

PASS / PARTIAL / FAIL

## File Upload

PASS / PARTIAL / FAIL

## Database

PASS / PARTIAL / FAIL

## Secrets

PASS / PARTIAL / FAIL

## Webhooks

PASS / PARTIAL / FAIL

## Business Logic

PASS / PARTIAL / FAIL

## Logging

PASS / PARTIAL / FAIL

## Dependencies

PASS / PARTIAL / FAIL

## Production Configuration

PASS / PARTIAL / FAIL

Do not give a generic overall "security score".

Instead, summarize the actual blockers.

---

# 53. FINAL OUTPUT

Produce the following sections:

1. Executive Security Summary

2. Complete Attack Surface Map

3. Authentication Findings

4. Authorization Findings

5. IDOR/BOLA Findings

6. Cross-Department Isolation Findings

7. Server Action Findings

8. API Findings

9. Rate Limiting Findings

10. Input Validation Findings

11. XSS Findings

12. CSRF Findings

13. File Upload Findings

14. Storage Findings

15. Application Security Findings

16. Drive Security Findings

17. Eligibility Security Findings

18. Placement Security Findings

19. Admin Invitation Findings

20. Webhook Findings

21. Notification Findings

22. Export / Download Findings

23. Secret Management Findings

24. Database Findings

25. Dependency Findings

26. Infrastructure / Deployment Findings

27. Logging / Audit Findings

28. Business Logic Findings

29. Race Condition Findings

30. Security Test Matrix

31. Critical Findings

32. High Findings

33. Medium Findings

34. Low Findings

35. Recommended Fix Order

36. Files That Need Modification

37. Tests That Need To Be Added

38. Final Production Security Checklist

---

# 54. VERY IMPORTANT

Do not modify the code during this audit.

Do not automatically install packages.

Do not automatically upgrade dependencies.

Do not change the database.

Do not change authentication configuration.

Do not change production infrastructure.

This phase is ONLY:

INSPECT → ANALYZE → FIND → CLASSIFY → DOCUMENT

After producing the complete report, wait for the next instruction.

The next phase will be the actual security remediation, performed in controlled modules with regression testing after each module.

---

# 55. FINAL REQUIREMENT

Do not tell me:

"Your application looks secure."

Security cannot be established from superficial inspection.

Instead explicitly identify:

* what was verified
* what could not be verified
* what is vulnerable
* what requires manual testing
* what requires production configuration verification
* what requires external security tooling
* what requires authenticated testing with different roles

The goal is to produce a **real security audit baseline that can be converted into an execution plan.**
