# Evidence index

Evidence files intentionally contain sanitized command output and source references only. Secret values were not collected.

- `initial-git-status.txt` — initial tracked/untracked workspace state.
- `commands-summary.md` — executed commands and observed completion status.
- Root source references: `apps/cloud-api/src/modules/auth/guards/auth.guard.ts:62`, `modules/auth/http/request.ts:5`, `modules/auth/guards/abilities.guard.ts:27`, `modules/exams/exams.controller.ts:25`, `modules/sync/sync.controller.ts:22`, `modules/sync/sync.store.ts` class header/maps; placeholders in web/client `public/index.html` and no-op scripts in package manifests.
- Fresh tests: exam-core 104, shared-types 35, school-server 256.
- Cloud test command had no final output summary; unverified.
