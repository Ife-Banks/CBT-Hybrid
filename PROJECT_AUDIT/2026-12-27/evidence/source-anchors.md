# Findings and source anchors

- Auth identity source: `apps/cloud-api/src/modules/auth/guards/auth.guard.ts` assigns `request.auth` at line 62; request contract at `modules/auth/http/request.ts` line 5; guard checks absent abilities at `modules/auth/guards/abilities.guard.ts` line 27.
- Exam fixed identity: `apps/cloud-api/src/modules/exams/exams.controller.ts` line 25 and many other handlers; controller has class auth guards but uses literal IDs.
- Cloud sync route: `apps/cloud-api/src/modules/sync/sync.controller.ts` line 22; store comments/maps in `sync.store.ts` state it is in-memory.
- UI placeholders: `apps/cloud-web/public/index.html`, `apps/exam-client/public/index.html`; package no-op scripts in each `package.json`.
- Test evidence: summary in `commands-summary.md`; the cloud full suite outcome was not observed.

Output is sanitized. No secret values, project env values or customer information are included.
