# SEC-005 rate limits and external operation inventory

## Deployment and normal behavior observed

The app runs on Vercel, uses Clerk sessions and a shared Neon Postgres database through Prisma. No Redis, Upstash, or KV service is configured. The new counters and roster leases are atomic Postgres rows; a process-local map cannot grant allowance. The existing file reader caps multipart requests to the configured file size plus 64 KiB, and the roster parser has a 5 MB file cap. The UI calls the notification bell and sidebar counts once on mount; skill search runs while typing. Exports offer several datasets per drive, and one roster preview is followed by one commit. Reminder dispatch already has a per-drive, per-day dedupe key; announcements also dedupe fan-out. The limits below preserve those workflows.

All authenticated buckets use the database `User.id`; department-scoped operations add the *server-resolved* department ID. An admin's requested department, MIS number, drive ID, filename, or other client field never creates a new bucket. Public buckets use the Vercel-provided `x-vercel-forwarded-for` IP, ignoring ordinary `x-forwarded-for` and other client identifiers. [Vercel documents](https://vercel.com/docs/headers/request-headers) that this header is supplied to functions and is unaffected by an upstream proxy overriding `x-forwarded-for`. When the trusted header is absent, public requests share an `unknown` bucket and fail closed after its allowance. Keys are SHA-256 hashes. The fixed window is aligned to database time; the stated burst is the full window allowance because there is no extra burst capacity.

## Rate-limit matrix

| Endpoint / action | Authentication required | Identifier | Rate | Window | Burst | Failure response |
|---|---|---|---:|---:|---:|---|
| `POST /api/students/documents` | Student | user + department | 12 | 1 h | 12 | HTTP 429, `Retry-After` |
| `POST /api/students/profile-photo` | Student | user + department | 10 | 1 h | 10 | HTTP 429, `Retry-After` |
| `POST /api/admin/drives/logo` | Active dept admin or super admin | user + own department, or user | 30 | 1 h | 30 | HTTP 429, `Retry-After` |
| `uploadAnnouncementFile` | Admin | user + own department | 12 | 1 h | 12 | action error |
| `POST /api/admin/students/import` preview | Dept admin | user + own department; exclusive department lease | 6 | 1 h | 6 | HTTP 429, `Retry-After` (30 s on lease conflict) |
| `commitImport` | Dept admin | user + own department; same lease | 6 | 1 h | 6 | action error |
| `createStudent` MIS match | Signed-in student with verified email | user | 6 | 1 h | 6 | action error |
| `applyToDrive` | Registered student | user + own department | 12 | 1 h | 12 | action error |
| `exportDriveDataset` | Dept or super admin | user + own department (super admin: user only) | 20 | 1 h | 20 | action error |
| `GET /api/admin/students/import/template` | Dept admin | user + own department | 20 | 1 h | 20 | HTTP 429, `Retry-After` |
| `searchSkills` | Student | user + own department | 120 | 10 min | 120 | action error |
| `getNotificationsAction`, `getUnreadCountAction`, `getUnreadSummaryAction` | Signed-in user | user, shared poll bucket | 120 | 10 min | 120 | action error or empty chrome result |
| `saveAnnouncement`, `archiveAnnouncement` | Admin | user + own department | 30 | 1 h | 30 | action error |
| `publishAnnouncement` | Admin | user + own department | 10 | 1 h | 10 | action error |
| `sendDeadlineReminder` | Dept admin | user + own department | 6 | 1 h | 6 | action error; existing daily dedupe still applies |
| `getAuditLogsAction`, `getStudentDetailForAdmin`, `getAllStudents`, `getDepartmentStudents`, `getDepartmentDriveEligibleStudents`, `getDriveStudents` | Authorized admin | user + own department where scoped | 60 | 10 min | 60 | action error |
| `GET /api/files/[id]` | Authorized file reader | user | 300 | 10 min | 300 | HTTP 429, `Retry-After` |
| `POST /api/security/csp-report` | Public | trusted IP | 60 | 10 min | 60 | HTTP 429, `Retry-After` |
| `getActiveDepartments` | Public | trusted IP | 60 | 10 min | 60 | empty action result |
| `POST /api/webhooks/clerk` | Signed Svix webhook | trusted IP | 600 | 10 min | 600 | HTTP 429, `Retry-After` |
| `GET /api/internal/files/cleanup` | Cron bearer secret | Secret gate | No separate limit | — | — | 401 on bad secret |
| Remaining server actions and page reads in inventory below | See each action's authorization | Existing authorization and bounded query | No separate limit | — | — | Existing action response |

The route handlers emit HTTP 429 with whole-second `Retry-After` from the database window and a generic body. Next.js server actions own their HTTP transport; these return a typed slow-down result where their result types permit it or throw `RateLimitError` for direct query actions. Their transport does not provide a supported way for an action to set status 429 or a response header. This remains a protocol limitation of the action endpoints and should be revisited if those operations move to route handlers.

## Why these numbers

Documents and photos are individual profile slots, so a dozen attempts per hour allows corrections while bounding Blob writes. Logos support an admin editing multiple drives in a session (30 per hour). A roster workflow typically needs a preview and one commit, with a few corrections; six previews and six commits per hour per admin are enough for normal department work. The shared department lease prevents simultaneous CPU-heavy parses without limiting the number of rows in a legitimate file. Registration has one verification card and limited corrections; six lookups per hour bounds MIS probing. A student can apply to several drives in one session; 12 attempts per hour covers that and throttles duplicate submission attempts. An admin can export several datasets for several drives; 20 per hour is stricter than ordinary reads but does not block that bulk workflow. Skill autocomplete and the three notification calls are frequent lightweight interactions; 120 in ten minutes is well above a normal form or navigation session. Announcement drafts can be edited repeatedly; publication and reminder fan-out are much less frequent, and each already has a dedupe key. The expensive read allowance permits filtering a directory or checking several drives without allowing indefinite rapid scans. File reads include images rendered repeatedly across pages, hence a higher allowance. Webhook allowance is deliberately high to accommodate Clerk delivery bursts and retries.

## Other abuse controls and deployment

The existing upload reader rejects bodies larger than each slot's size before multipart parsing when possible and enforces the actual byte count. Roster preview and commit share a department-level Postgres lease, released in `finally`, with a five-minute crash expiry. A conflicting parse receives a 30-second retry interval. Import commit only accepts the admin's own recent private upload. Application uniqueness and notification dedupe remain active as separate correctness controls. Counter and lease rows are swept by the existing secret-protected file cleanup cron. Apply the new Prisma migration before deploying the code; database failure fails closed for limited operations.

## Complete externally callable inventory

The following list is generated from every file-level `use server` export and every `app/api/**/route.ts` handler. A file-level server export is callable even if today's UI does not use it. Route group pages also accept GET requests; these are listed after the actions. Low-cost reads and ordinary authenticated writes retain their existing authorization and validation rather than sharing one indiscriminate limit. Any new expensive action must be added to the matrix during review.

### HTTP route handlers

- `app/api/admin/drives/logo/route.ts`: POST
- `app/api/admin/students/import/route.ts`: POST
- `app/api/admin/students/import/template/route.ts`: GET
- `app/api/files/[id]/route.ts`: GET
- `app/api/internal/files/cleanup/route.ts`: GET
- `app/api/security/csp-report/route.ts`: POST
- `app/api/students/documents/route.ts`: POST
- `app/api/students/profile-photo/route.ts`: POST
- `app/api/webhooks/clerk/route.ts`: POST

### Server actions and callable queries

- `features/admin-accounts/actions/assign-department-admin.ts`: assignDepartmentAdmin
- `features/admin-accounts/actions/manage-admin-invitations.ts`: inviteDepartmentAdmin, resendAdminInvitation, revokeAdminInvitation
- `features/admin-accounts/actions/set-account-status.ts`: deactivateUserAccount, reactivateUserAccount
- `features/admin-accounts/actions/set-admin-status.ts`: disableDepartmentAdmin, reactivateDepartmentAdmin, changeAdminDepartment
- `features/admin-accounts/queries/get-available-users.ts`: getAvailableUsers
- `features/announcements/actions/manage-announcement.ts`: saveAnnouncement, publishAnnouncement, archiveAnnouncement, uploadAnnouncementFile
- `features/applications/actions/apply-to-drive.ts`: applyToDrive
- `features/applications/actions/bulk-update-application-stage.ts`: validateBulkStageMove, bulkUpdateApplicationStage
- `features/applications/actions/update-application-stage.ts`: updateApplicationStage
- `features/applications/queries/get-application-record.ts`: getApplicationRecord
- `features/applications/queries/get-application-stage-history.ts`: getApplicationStageHistory
- `features/applications/queries/get-drive-applications.ts`: getDriveApplications
- `features/applications/queries/get-super-admin-drive-applications.ts`: getSuperAdminDriveApplications
- `features/audit/actions/get-audit-logs-action.ts`: getAuditLogsAction
- `features/departments/actions/create-department.ts`: createDepartment
- `features/departments/actions/toggle-department-status.ts`: toggleDepartmentStatus
- `features/departments/actions/update-department.ts`: updateDepartment
- `features/departments/queries/get-department-matrix.ts`: getDepartmentMatrix
- `features/departments/queries/get-system-stats.ts`: getSystemStats
- `features/drives/actions/assign-drive-departments.ts`: assignDriveToDepartments
- `features/drives/actions/cancel-drive.ts`: cancelDepartmentDrive, cancelDepartmentDriveAsSuperAdmin, cancelMasterDrive
- `features/drives/actions/drive-form-actions.ts`: postDrive, saveDrive
- `features/drives/actions/get-admin-drives.ts`: getAdminDrives
- `features/drives/actions/manage-master-drive.ts`: setDepartmentEditPermissions, saveMasterPipeline, extendDepartmentDriveDeadline, remindDepartmentsAboutDrive
- `features/drives/actions/publish-department-drive.ts`: publishDepartmentDrive
- `features/drives/actions/save-drive-department-config.ts`: saveDriveDepartmentConfig
- `features/drives/actions/set-department-drive-status.ts`: setDepartmentDriveStatus
- `features/drives/actions/set-master-drive-status.ts`: setMasterDriveStatus
- `features/drives/actions/unassign-drive-department.ts`: unassignDriveDepartment
- `features/drives/queries/get-central-drive-by-id.ts`: getCentralDriveById
- `features/drives/queries/get-central-drives-for-department.ts`: getCentralDrivesForDepartment
- `features/drives/queries/get-central-drives.ts`: getCentralDrives, getRecentCentralDrives
- `features/drives/queries/get-department-central-drives.ts`: getDepartmentCentralDrives
- `features/drives/queries/get-department-drive-eligible-students.ts`: getDepartmentDriveEligibleStudents
- `features/drives/queries/get-department-drive-preview.ts`: getDepartmentDrivePreview
- `features/drives/queries/get-department-own-drives.ts`: getDepartmentOwnDrives
- `features/drives/queries/get-drive-activity.ts`: getDriveActivity
- `features/drives/queries/get-drive-assignments.ts`: getDriveAssignments
- `features/drives/queries/get-drive-detail.ts`: getDriveDetail
- `features/drives/queries/get-drive-operations-activity.ts`: getDriveOperationsActivity
- `features/drives/queries/get-drive-students.ts`: getDriveStudents
- `features/drives/queries/get-eligible-drives.ts`: getEligibleDrives
- `features/excel-import/actions/commit-import.ts`: abandonImport, commitImport
- `features/exports/actions/export-drive-dataset.ts`: exportDriveDataset
- `features/notifications/actions/get-notifications-action.ts`: getNotificationsAction
- `features/notifications/actions/get-unread-count-action.ts`: getUnreadCountAction
- `features/notifications/actions/get-unread-summary-action.ts`: getUnreadSummaryAction
- `features/notifications/actions/mark-all-notifications-read.ts`: markAllNotificationsRead
- `features/notifications/actions/mark-notification-read.ts`: markNotificationRead
- `features/notifications/actions/retry-notification-dispatch.ts`: retryNotificationDispatch
- `features/notifications/actions/send-deadline-reminder.ts`: sendDeadlineReminder
- `features/notifications/actions/set-notification-preference.ts`: setNotificationPreference, getMyMutedEvents
- `features/recruitment/actions/manage-pipeline.ts`: saveDraftPipeline, proposePipelineChange, reviewPipelineChange, setPipelineAsSuperAdmin
- `features/recruitment/queries/get-drive-recruitment.ts`: getDriveRecruitment
- `features/recruitment/queries/get-pipeline-requests.ts`: getPipelineRequests
- `features/settings/actions/save-settings.ts`: saveInstitutionSettings, saveDepartmentSettings
- `features/skills/actions/review-skill.ts`: approveSkill, rejectSkill
- `features/skills/queries/get-pending-skills.ts`: getPendingSkills
- `features/skills/queries/search-skills.ts`: searchSkills
- `features/students/actions/academic-cutover.ts`: ensureAcademicCutoverRecorded
- `features/students/actions/add-student-manual.ts`: addStudentManual
- `features/students/actions/get-student-detail-for-admin.ts`: getStudentDetailForAdmin
- `features/students/actions/manage-drop.ts`: dropStudent, undoStudentDrop
- `features/students/actions/manage-placement.ts`: recordManualPlacement, revokePlacement
- `features/students/actions/profile-academic.ts`: updateAcademicInfo
- `features/students/actions/profile-certifications.ts`: addCertification, updateCertification, removeCertification
- `features/students/actions/profile-experience.ts`: addExperience, updateExperience, removeExperience
- `features/students/actions/profile-personal.ts`: updatePersonalInfo
- `features/students/actions/profile-photo.ts`: updateProfilePhoto
- `features/students/actions/profile-preferences.ts`: updatePreferences
- `features/students/actions/profile-projects.ts`: addProject, updateProject, removeProject
- `features/students/actions/profile-semester-marks.ts`: updateSemesterMarks
- `features/students/actions/profile-skills.ts`: addSkill, removeSkill
- `features/students/actions/profile-sync-collections.ts`: syncProjects, syncExperiences, syncCertifications
- `features/students/actions/registration.ts`: createStudent, getActiveDepartments
- `features/students/actions/review-access-request.ts`: reviewAccessRequest
- `features/students/actions/set-placement-opt-in.ts`: setMyPlacementOptIn, setStudentPlacementOptIn
- `features/students/queries/get-admin-dashboard-stats.ts`: getAdminDashboardStats
- `features/students/queries/get-all-students.ts`: getAllStudents, getAllStudentsBatches
- `features/students/queries/get-department-insights.ts`: getDepartmentInsights
- `features/students/queries/get-department-students.ts`: getDepartmentStudents
- `features/students/queries/get-drive-placements.ts`: getDrivePlacements
- `features/students/queries/get-global-placements.ts`: getGlobalPlacements
- `features/students/queries/get-student-academic-record.ts`: getStudentAcademicRecord
- `features/students/queries/get-student-placements.ts`: getStudentPlacements

### Page GET routes

- `app/(admin)/admin-dashboard/announcements/[id]/page.tsx`
- `app/(admin)/admin-dashboard/announcements/page.tsx`
- `app/(admin)/admin-dashboard/drives/[id]/applications/page.tsx`
- `app/(admin)/admin-dashboard/drives/[id]/edit/page.tsx`
- `app/(admin)/admin-dashboard/drives/[id]/page.tsx`
- `app/(admin)/admin-dashboard/drives/new/page.tsx`
- `app/(admin)/admin-dashboard/drives/page.tsx`
- `app/(admin)/admin-dashboard/notifications/page.tsx`
- `app/(admin)/admin-dashboard/page.tsx`
- `app/(admin)/admin-dashboard/reports/page.tsx`
- `app/(admin)/admin-dashboard/settings/page.tsx`
- `app/(admin)/admin-dashboard/skills/page.tsx`
- `app/(admin)/admin-dashboard/students/add/page.tsx`
- `app/(admin)/admin-dashboard/students/import/page.tsx`
- `app/(admin)/admin-dashboard/students/page.tsx`
- `app/(auth)/(split)/sign-in/[[...sign-in]]/page.tsx`
- `app/(auth)/(split)/sign-up/[[...sign-up]]/page.tsx`
- `app/(auth)/accept-invitation/page.tsx`
- `app/(student)/student-dashboard/ai-analyzer/page.tsx`
- `app/(student)/student-dashboard/announcements/[id]/page.tsx`
- `app/(student)/student-dashboard/announcements/page.tsx`
- `app/(student)/student-dashboard/applications/page.tsx`
- `app/(student)/student-dashboard/drives/[id]/page.tsx`
- `app/(student)/student-dashboard/drives/page.tsx`
- `app/(student)/student-dashboard/notifications/page.tsx`
- `app/(student)/student-dashboard/page.tsx`
- `app/(student)/student-dashboard/profile/page.tsx`
- `app/(student)/student-dashboard/readiness/page.tsx`
- `app/(student)/student-dashboard/resume-builder/page.tsx`
- `app/(student)/student-dashboard/self-assessment/page.tsx`
- `app/(student)/student-dashboard/settings/page.tsx`
- `app/(super-admin)/audit-logs/page.tsx`
- `app/(super-admin)/super-admin-dashboard/admins/page.tsx`
- `app/(super-admin)/super-admin-dashboard/announcements/[id]/page.tsx`
- `app/(super-admin)/super-admin-dashboard/announcements/page.tsx`
- `app/(super-admin)/super-admin-dashboard/departments/[id]/page.tsx`
- `app/(super-admin)/super-admin-dashboard/departments/page.tsx`
- `app/(super-admin)/super-admin-dashboard/drives/[id]/applications/page.tsx`
- `app/(super-admin)/super-admin-dashboard/drives/new/page.tsx`
- `app/(super-admin)/super-admin-dashboard/drives/page.tsx`
- `app/(super-admin)/super-admin-dashboard/notification-deliveries/page.tsx`
- `app/(super-admin)/super-admin-dashboard/notifications/page.tsx`
- `app/(super-admin)/super-admin-dashboard/page.tsx`
- `app/(super-admin)/super-admin-dashboard/pipeline-requests/page.tsx`
- `app/(super-admin)/super-admin-dashboard/placements/page.tsx`
- `app/(super-admin)/super-admin-dashboard/reports/page.tsx`
- `app/(super-admin)/super-admin-dashboard/settings/page.tsx`
- `app/(super-admin)/super-admin-dashboard/students/page.tsx`
- `app/access-revoked/page.tsx`
- `app/account-unavailable/page.tsx`
- `app/notifications/page.tsx`
- `app/page.tsx`

## Addendum (2026-10-01): offer-rejection bans

- New policy `banWrite`: 30 per hour per account (per department for department
  admins). Used by `rejectOfferAndBan`, `adjustBan`, `waiveBan` and
  `saveBanPolicy` in `features/student-bans/actions/`. Issuing, adjusting and
  waiving are deliberate, reviewed actions; 30 an hour covers a busy session.
- `getStudentBans` (admin history read) uses `expensiveQuery`.
- `/api/internal/bans/reconcile` is authenticated by `CRON_SECRET` like the
  cleanup route and is not rate limited.

Package policy writes and annual-CTC confirmations use packagePolicyWrite (30/hour per authenticated account). The Super Admin manual notification continuation shares this bucket; drive review uses expensiveQuery. Cron uses the existing Bearer CRON_SECRET guard.
