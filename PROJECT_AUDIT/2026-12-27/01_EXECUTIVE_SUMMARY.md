# Executive summary

## What this product is

CBT-School is a Nigerian school computer-based testing system. Teachers and administrators prepare exams in cloud portals; a Windows school server delivers exams to lab computers without internet, marks objective answers, and later syncs rosters, packs and results to the cloud. Parents are intended to see released results for their children.

## Current state

There is one pnpm/Turborepo monorepo on `main` at `554642c`, seven local commits ahead of `origin/main`. The school-server exam, console, local SQLite migrations, backup/restore and installer source are substantial. Shared exam-core and shared-types have fresh passing tests. The two student/cloud web applications are static placeholder pages; their typecheck and test scripts are no-ops. Cloud API includes extensive modules, but static review found critical authentication principal mismatches, fixed tenant/user placeholders in exam handlers, absent permission declarations on those routes, and cloud sync endpoints backed by global in-memory state. Cross-system MVP completion is therefore not established.

## Main blockers

- Cloud `AuthGuard` sets `request.auth`; question handlers and most exam handlers read `req.user` (undefined by the declared request type). `ExamsController` also passes literal `school-id` and `user-id` across most operations.
- `AbilitiesGuard` permits every route with no `@CheckAbilities`; the examined question/exam controllers declare none. Database scoping must also be verified on each read and mutation.
- Cloud roster/pack/result sync controller has no device signature guard or tenant context. `CloudSyncStore` is in-memory and not tenant-scoped; real school/student/exam repositories do not visibly feed its delta methods. School device lifecycle endpoints are guarded separately, but that does not secure these delta routes.
- `cloud-web` and `exam-client` are placeholders, so required user journeys have no user-facing application.
- Invite claiming and real email/SMS delivery are documented as deferred; Windows lab acceptance and real cloud/database round trips are unverified.

## Verification

Fresh direct runs: exam-core 104/104; shared-types 35/35; school-server 256/256. Direct cloud-api Vitest was launched but did not return a completion summary within the audit window, so status is unverified. `pnpm typecheck` and `pnpm test` at the workspace level returned success entirely from Turbo cache; static web/installer test and typecheck tasks are no-op scripts. No builds were run because build tasks copy over or write into existing generated directories and the audit rule requires preserving project state. No DB migration, live service or installer compile was attempted.

## Recommended next action

Before implementing screens, isolate and repair/verify the cloud request identity contract and tenant/permission boundaries, then prove a single local end-to-end journey with test-only accounts and isolated databases. Keep exam delivery offline until the signed device sync contract is complete.
