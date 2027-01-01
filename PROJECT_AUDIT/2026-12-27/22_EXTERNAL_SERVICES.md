# External services

| Service | Evidence | Status |
|---|---|---|
| Postgres | `DATABASE_URL`, Drizzle and migrations | Configured in source; no live instance inspected |
| Redis | `.env.example` and config schema | Runtime usage in current app not established |
| S3/R2 | `.env.example`; storage intent | Production upload path not verified |
| Email/SMS/WhatsApp | PRD and progress docs | Real delivery deferred; logging/simulated behavior exists |
| Cloud sync | HMAC and device lifecycle code | lifecycle code exists; delta contract has major gaps |
| Windows runtime/service | Inno Setup/WinSW source | Requires tool/vendor prerequisites and VM verification |

No external account was accessed and no project data was sent outside the workspace.
