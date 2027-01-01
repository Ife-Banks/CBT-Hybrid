# School-server review

NestJS application hosts local exam API, console/setup, sync, backup/restore, audit and update modules. SQLite migration-backed storage and local file pack/backup handling are present. Exam API includes ticket login/start, session resume/read, answers, submit and expiry; console API has PIN login, bearer session guard, sitting readiness/actions and audit endpoints. School sync agent uses HMAC signing for device requests and persists local cursors/metrics/checkpoints.

Fresh verification: 29 Vitest files, 256 tests passed. Those tests are local/isolated; cloud URLs are mocked and do not prove a cloud handshake. No target lab/browser, 30-device load, real cloud, or installer deployment was tested. Cloud delta contract findings are in [10_API_AND_INTEGRATION_AUDIT.md](../10_API_AND_INTEGRATION_AUDIT.md). Immediate dependency: authenticated durable cloud sync before claiming ecosystem completion.
