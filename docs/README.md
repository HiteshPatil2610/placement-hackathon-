# CampusHire documentation

Start with the [project README](../README.md). Current decisions and progress live in `context/`. Older roadmaps, reports, and specifications preserve their original status and may differ from the current application.

## Core development context

- [project-overview](../context/project-overview.md)
- [architecture](../context/architecture.md)
- [ui-context](../context/ui-context.md)
- [code-standards](../context/code-standards.md)
- [ai-workflow-rules](../context/ai-workflow-rules.md)
- [progress-tracker](../context/progress-tracker.md)

## Setup

- [ADMIN_SETUP](<setup/ADMIN_SETUP.md>)
- [CLERK_SETUP](<setup/CLERK_SETUP.md>)
- [NEON_SETUP](<setup/NEON_SETUP.md>)
- [SETUP](<setup/SETUP.md>)

## Architecture references

- [COMPONENT_TREE](<architecture/COMPONENT_TREE.md>)
- [PROJECT_STRUCTURE](<architecture/PROJECT_STRUCTURE.md>)

## Feature and role guides

- [ROLE_MANAGEMENT](<guides/ROLE_MANAGEMENT.md>)
- [offer-rejection-bans](<guides/offer-rejection-bans.md>)
- [package-upgrade-policy](<guides/package-upgrade-policy.md>)

## Design and UI

- [UI_REVIEW_CAMPUSHIRE](<design/UI_REVIEW_CAMPUSHIRE.md>)
- [app-patterns](<design/app-patterns.md>)
- [design-system-portability-guide](<design/design-system-portability-guide.md>)
- [landing-page](<design/landing-page.md>)

- [Landing responsive review — 2 October 2026](design/LANDING_RESPONSIVE_REVIEW_2026-10-02.md)
- [Signed-in background options (chosen: D · Deep navy)](design/background-options.png)

## Planning and owner tasks

- [FRONTEND_QUICK_REFERENCE](<planning/FRONTEND_QUICK_REFERENCE.md>)
- [FRONTEND_ROADMAP](<planning/FRONTEND_ROADMAP.md>)
- [owner-action-items](<planning/owner-action-items.md>)

## Historical implementation reports

- [ARCH_FIX_CHANGES](<reports/ARCH_FIX_CHANGES.md>)
- [UNIT_05_PROGRESS](<reports/UNIT_05_PROGRESS.md>)
- [UNIT_07_FINAL_REPORT](<reports/UNIT_07_FINAL_REPORT.md>)
- [UNIT_07_IMPLEMENTATION_SUMMARY](<reports/UNIT_07_IMPLEMENTATION_SUMMARY.md>)

## Security

- [FINAL-VERIFICATION-2026-09-29](<security/FINAL-VERIFICATION-2026-09-29.md>)
- [Master Security Discovery Prompt](<security/Master Security Discovery Prompt.md>)
- [SEC-004](<security/SEC-004.md>)
- [SEC-008-009](<security/SEC-008-009.md>)
- [SEC-011-013-014-017](<security/SEC-011-013-014-017.md>)
- [SEC-018-019](<security/SEC-018-019.md>)
- [SEC-020-023](<security/SEC-020-023.md>)
- [cloud-closeout](<security/cloud-closeout.md>)
- [csp-enforcement](<security/csp-enforcement.md>)
- [neon-role-separation](<security/neon-role-separation.md>)
- [sec-005-rate-limits](<security/sec-005-rate-limits.md>)
- [security-audit-report](<security/security-audit-report.md>)
- [security-discovery](<security/security-discovery.md>)
- [security-phase-4-private-files](<security/security-phase-4-private-files.md>)
- [staging-retest](<security/staging-retest.md>)

## Feature specifications

- [01-project-setup](<../context/specs/01-project-setup.md>)
- [02-Database_Schema](<../context/specs/02-Database_Schema.md>)
- [03-Authentication & Role Synchronization](<../context/specs/03-Authentication & Role Synchronization.md>)
- [04-Student Registration & Profile Management](<../context/specs/04-Student Registration & Profile Management.md>)
- [05-Drive Management & Eligibility](<../context/specs/05-Drive Management & Eligibility.md>)
- [06-Student Applications & Application Management](<../context/specs/06-Student Applications & Application Management.md>)
- [07-Excel_CSV_Bulk_Student](<../context/specs/07-Excel_CSV_Bulk_Student.md>)
- [08-DEPARTMENT_ADMIN_ACCOUNT_MANAGEMENT](<../context/specs/08-DEPARTMENT_ADMIN_ACCOUNT_MANAGEMENT.md>)
- [09-audit-logging](<../context/specs/09-audit-logging.md>)
- [10-Notifications_&_System_Communication](<../context/specs/10-Notifications_&_System_Communication.md>)

## Historical architecture specifications

- [02-database-and-student-foundation](<../context/specs_architecture/02-database-and-student-foundation.md>)
- [02b-Database_schema](<../context/specs_architecture/02b-Database_schema.md>)
- [03-authentication-role-synchronization](<../context/specs_architecture/03-authentication-role-synchronization.md>)
- [04-student-registration-profile-management](<../context/specs_architecture/04-student-registration-profile-management.md>)
- [05-drive-management-eligibility](<../context/specs_architecture/05-drive-management-eligibility.md>)
- [06-student-applications](<../context/specs_architecture/06-student-applications.md>)
- [07-excel-csv-bulk-import](<../context/specs_architecture/07-excel-csv-bulk-import.md>)
- [08-department-admin-management](<../context/specs_architecture/08-department-admin-management.md>)
- [10-notifications](<../context/specs_architecture/10-notifications.md>)

## Frontend prototype documentation

- [DUMMY_DATA](<../campushire_frontend/DUMMY_DATA.md>)
- [README](<../campushire_frontend/README.md>)
- [SYSTEM_ARCHITECTURE_AND_BACKEND_SPEC](<../campushire_frontend/SYSTEM_ARCHITECTURE_AND_BACKEND_SPEC.md>)

## Filing new documents

Keep `README.md` and `CLAUDE.md` at the root. Keep core development context and feature specifications in `context/`. Add supporting documents to the matching `docs/` category. Keep prototype documentation in `campushire_frontend/`. Tool-managed files in hidden folders and dependencies stay in their original locations.
