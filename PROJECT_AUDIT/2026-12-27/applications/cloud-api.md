# Cloud API source review (partial)

NestJS modules cover auth, user management, questions, exams/packs, results, sync/device lifecycle, platform owner, parent portal, exports, imports, analytics, settings and notifications. Postgres-backed Drizzle repositories are conditional in places; in-memory adapters support tests/demos.

Critical evidence: `src/modules/auth/guards/auth.guard.ts` assigns `request.auth`; `src/modules/auth/http/request.ts` declares only `auth`; `src/modules/questions/questions.controller.ts` and `src/modules/exams/exams.controller.ts` read `req.user`. Exams controller also passes literal school/user IDs through most non-pack methods. `AbilitiesGuard` allows requests when no ability metadata is declared, and the examined questions/exams controllers have no `@CheckAbilities` declarations. Verify service/repository tenant boundaries independently; repository methods such as question `findById/update/delete` accept only a record ID in the reviewed implementation, so controller/service authorization is essential.

`SyncController` has no request guard and `SyncModule` mounts it regardless of DB config. It reads/writes `CloudSyncStore`; that store is maps keyed only by record IDs, in process memory, and documents replacement for production DB. The school server's sync agent signs device calls; lifecycle device controller has separate `SyncSignatureGuard`. This is a confirmed mismatch in the implemented contract. Static source does not by itself prove external reachability or exploitability.

Cloud API full Vitest execution did not return a finished summary in the observed command window; result is unverified. Migration test source explicitly skips real DB migration. Findings and ordered work are in [25_MASTER_BACKLOG.md](../25_MASTER_BACKLOG.md).
