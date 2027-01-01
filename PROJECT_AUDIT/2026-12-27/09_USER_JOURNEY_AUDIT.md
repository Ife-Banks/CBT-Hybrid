# User journey audit

| Journey | Evidence/status | First known gap |
|---|---|---|
| Student sits offline exam | School API lifecycle and SQLite E2E tests exist; whole journey unverified | Static exam client contains no login/session UI |
| Invigilator opens and closes sitting | Console controller/auth and service tests exist | Browser UI/runtime lab acceptance not exercised |
| Teacher prepares and publishes exam | Cloud modules and pack code exist | Cloud UI is placeholder; exams controller uses fixed IDs; cloud identity mismatch |
| School downloads pack and roster | School pull agent and pack import code exist | Cloud delta store is memory-only and unauthenticated/tenantless in inspected route |
| Results return to cloud and release | Local outbox, cloud results intake, release APIs exist | Durable authenticated sync chain not verified; cloud suite incomplete |
| Parent sees released results for multiple children | Parent service enforces guardianship in source/docs | Parent portal absent; invite claim and delivery remain deferred |
| Server replacement recovery | Backup upload/download and restore code/tests exist | Real two-machine recovery and time-to-restore not exercised |

The exact evidence supports component-level functionality, not complete user journeys. Do not use live student data for the missing acceptance tests.
