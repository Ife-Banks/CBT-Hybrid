# Repository and project inventory

| ID | Project | Purpose and technology | Status / confidence |
|---|---|---|---|
| A1 | `apps/cloud-api` | NestJS/TypeScript REST, auth, users, questions, exams, results, sync, platform operations; Drizzle/Postgres | Broad backend implementation; critical route and sync concerns; high |
| A2 | `apps/cloud-web` | Intended admin/teacher/parent/platform-owner browser portals; actual static HTML served via Node | Placeholder; high |
| A3 | `apps/school-server` | NestJS local server, SQLite, exam and console APIs, sync agent, backups/update/setup | Extensive implementation and tests; field acceptance unknown; high |
| A4 | `apps/exam-client` | Intended offline student UI; actual static placeholder | Not implemented; high |
| A5 | `apps/installer` | Windows service/installer build scripts, Inno Setup/WinSW sources | Source exists; build/test scripts are no-ops; packaging not verified; high |
| P1 | `packages/exam-core` | Pure TS marking, shuffle, pack/crypto, phone/student codes | Implemented; 104 fresh tests pass; high |
| P2 | `packages/shared-types` | Shared Zod contracts, DB schema, roles/permissions | Implemented; 35 fresh tests pass; high |
| P3 | `packages/config` | Shared TS configuration | Small config package; high |
| P4 | `packages/test-fixtures` | Fixtures/demo data | Source/package exists; no test script; purpose not exhaustively inspected; medium |
| P5 | `packages/ui` | Intended design tokens/components | Placeholder package; no UI framework dependency in app manifests; high |
| D1 | `docs/` | Draft product/API/data/build/site/UI specs, phase plans, runbooks | Extensive but duplicate and stale status sources; high |
| X1 | `.github/workflows` | CI, security, migration-test, tag release | Defined; cloud external CI not inspected; high |
| X2 | `scripts/` | Setup/start/log/clean/static serving/check scripts | Local Node helpers; cleanup scripts delete generated dirs; high |
| X3 | `demo/` | Demo fixtures/scripts | Present; only partial review; medium |

Workspace: pnpm 12.11.2, Node 24 (`.nvmrc`), Turbo 2.11.8, TypeScript 6, Vitest 5. Root is `C:\Users\USER\Desktop\Projects\CBT-School`; no nested repositories, submodules, stashes or tags were reported. One worktree (this root). No `AGENTS.md` was found. No package can be independently deployed from evidence available; app-level deployment targets are partly documented but cloud hosting credentials/config are unknown.

Start/build/test commands are in root `package.json` and package manifests. Cloud API expects Postgres configuration; school-server uses local SQLite. Workspace setup docs mention Neon, Upstash and R2, although current package/module review did not establish Redis/R2 as active runtime requirements for the reviewed local workflows. See [16_DEVELOPMENT_ENVIRONMENT.md](16_DEVELOPMENT_ENVIRONMENT.md).
Additional source present: `demo/` includes an interactive prototype and demo scripts, useful as a visual reference but not proof of shipped UI. `packages/ui` is a minimal placeholder; `packages/test-fixtures` intended use is documented but fixture coverage has not been exhaustively inspected.
