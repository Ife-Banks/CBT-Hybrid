# Feature completion matrix (bounded source review)

| ID | Feature | Evidence | Status | Remaining work / priority |
|---|---|---|---|---|
| FM1 | Shared pack/crypto/marking core | `packages/exam-core/src/packs/*`, `marking/*`; 104 fresh tests | Implemented and unit-verified | Integrate through end-to-end system acceptance; P1 |
| FM2 | Shared contracts and permissions | `packages/shared-types/src/*`; 35 fresh tests | Implemented and unit-verified | Verify application enforcement; P1 |
| FM3 | Cloud authentication | `apps/cloud-api/src/modules/auth/*` | Backend implemented, but request principal contract mismatch affects consumers | Fix/verify routes and test authenticated HTTP flows; P0 |
| FM4 | Question bank | API/service/repositories/migrations/tests | Backend implemented; controller principal/permission/tenant concerns | E2E auth/tenant tests, complete UI; P0 |
| FM5 | Exam/class/sitting management | API/service/repository | Partially implemented; most controller calls use literal IDs | Replace identity placeholders, scope and validate all routes; P0 |
| FM6 | Cloud pack generation | exam-pack service/controllers | Implemented in code; DB/signing key path unverified | Isolated Postgres + pack download/import E2E; P1 |
| FM7 | Local exam lifecycle | school-server exam module and E2E tests | Backend/local DB verified by fresh tests | Browser client absent; lab restart/30-user tests not done; P1 |
| FM8 | Invigilator console | API + static `public/admin.html` | Implemented backend/static UI, no browser acceptance | Verify real lab flows/accessibility; P1 |
| FM9 | School sync agent | school-server `sync` | Backend implementation/tests | Cloud endpoint auth/tenant/durability mismatch; P0 |
| FM10 | Cloud sync intake/delta | cloud `sync.controller.ts`, `sync.store.ts` | Demo/scaffolded in-memory | Durable school-scoped data flow + signed requests + idempotent E2E; P0 |
| FM11 | Results/release/parent API | cloud results/parent modules | Backend code and tests; parent UI absent | Verify route permissions and sync persistence; UI; P1 |
| FM12 | Invite claim and real notifications | docs progress indicates missing claim/transport | Partially implemented/deferred | Confirm MVP decision; implement claim/provider only if pilot requires; P1/P2 |
| FM13 | Cloud portals | `apps/cloud-web/public/index.html` | Placeholder | Implement UI after API boundaries pass; P1 |
| FM14 | Student exam client | `apps/exam-client/public/index.html` | Placeholder | Implement offline Chrome 109 client; P1 |
| FM15 | Windows installer | source build scripts/iss/WinSW | Implemented source, unverified build | Controlled Windows VM build/upgrade/rollback acceptance; P1 |

No row is called verified complete at whole-product acceptance level. See detailed findings and test caveats in [17_BUILD_AND_TEST_RESULTS.md](17_BUILD_AND_TEST_RESULTS.md).
