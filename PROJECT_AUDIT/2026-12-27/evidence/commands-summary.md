# Command results summary

Environment: Node v24.21.0; pnpm 12.11.2.

- `pnpm typecheck`: success, 11 cached tasks. Not fresh.
- `pnpm test`: success, 9 cached tasks. Not fresh; web/client/installer tasks are no-op scripts.
- Direct `pnpm --filter @cbt/exam-core exec vitest run`: pass, 8 files / 104 tests.
- Direct `pnpm --filter @cbt/shared-types exec vitest run`: pass, 4 files / 35 tests.
- Direct `pnpm --filter @cbt/school-server exec vitest run`: pass, 29 files / 256 tests.
- Direct cloud-api Vitest command was launched multiple times, but no completed summary was observed. Do not interpret that as failure or success; unverified.
- No build, offline check, migration, server start, install, deploy, external service or production command was run.
- `pnpm lint`: failed, 122 lint errors; no files modified.
- `pnpm check:offline`: passed, scanning existing built output only; may be stale.
