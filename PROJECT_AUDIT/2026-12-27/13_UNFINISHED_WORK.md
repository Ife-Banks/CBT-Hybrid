# Unfinished work

- Implement cloud admin/teacher/parent/platform-owner browser UI.
- Implement offline student exam client, including resume, autosave, accessibility and Chrome 109 constraints.
- Replace exam-controller placeholder principal/tenant values and define consistent `request.auth` extraction.
- Add explicit permission checks and tenant-scoped repository methods for question/exam/sitting routes.
- Replace or complete cloud sync demo store with durable, signed, school-scoped contracts tied to actual roster/packs/results.
- Complete invitation claim and choose/implement real delivery provider if required for pilot.
- Confirm local server activation and replacement recovery across real machines.
- Build and test installer in Windows VM, including upgrade, rollback, firewall and service lifecycle.
- Run real cloud DB migration and integration tests on disposable Postgres.
- Reconcile duplicate specs and stale completion claims.

See [25_MASTER_BACKLOG.md](25_MASTER_BACKLOG.md) for order and acceptance tests.
