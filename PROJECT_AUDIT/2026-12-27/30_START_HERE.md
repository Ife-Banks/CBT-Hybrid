# Start here: recovery guide

Open the `main` checkout at `554642c` and first preserve awareness of the already-untracked `docs/CBT-06-UI-Specification.md`. Do not stage or overwrite it. Read this audit, that UI spec, `docs/CBT-01-Product-Requirements.md`, `docs/questions.md`, and the newest sections of `docs/IMPLEMENTATION-PROGRESS.md`. The spec’s progress claims are not runtime proof.

This is a pnpm workspace. Use Node 24 and pnpm 12.11.2. Begin with read-only inspection and fresh component checks. Do not run `dev:setup` if you don't intend it to create `.env`; do not run clean/build scripts without reviewing their generated output targets. For functional local tests use synthetic accounts and a disposable SQLite file; do not point cloud commands at a real school Postgres URL.

First journey after resolving API principal/tenant issues: synthetic teacher creates/publishes one objective exam, school-server imports a signed pack and roster, one lab student completes with internet disabled, session resumes after server restart, sync occurs after reconnection, admin releases, parent sees only that student’s released result. Start with R01 in the backlog because every cloud workflow depends on trusting the right user and school.

## My first 60 minutes

- Confirm `git status` and preserve the pre-existing untracked UI spec.
- Read this report, the UI spec defects section, PRD MVP checklist and open decisions.
- Confirm Node/pnpm versions and inspect `.env` existence without printing its contents.
- Run fresh exam-core/shared-types and school-server tests; target cloud auth controller tests once available.
- Trace `AuthGuard` → `AuthRequest` → `ExamsController` and map all endpoint permission/tenant scopes.

## First development day

Write/agree a controller auth contract, add targeted authenticated two-school HTTP tests, fix principal extraction and ID scoping, and enumerate route permission requirements. Do not build UI atop unsafe assumptions.

## First week and two weeks

Complete cloud identity/tenant/permission work and durable signed sync; establish synthetic cross-app E2E harness; build minimal student exam and teacher/admin vertical slices; then run installer and replacement recovery in clean Windows VM. Dates depend on scope and test feedback; no fixed timelines are asserted.

## First ten engineering tasks

Use R01–R10 in [25_MASTER_BACKLOG.md](25_MASTER_BACKLOG.md); the exact order and acceptance are there. R01 first, R02/R03 next, then R04; UI tasks R05/R06 are blocked on those contracts.
