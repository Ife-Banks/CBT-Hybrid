# Application dependencies

| Provider | Consumer | Mechanism | Status |
|---|---|---|---|
| `exam-core` | cloud API, school server | workspace TS package: pack build/verify, marking and algorithms | Implemented; fresh unit tests pass |
| `shared-types` | cloud API, school server | workspace types/schema/permissions/signing | Implemented; fresh unit tests pass |
| Cloud API | cloud portals | HTTP JSON, intended cookie session/CSRF | API exists; consumer UI absent and identity mismatch in handlers |
| Cloud API | school server | HMAC signed activation/heartbeat/backup; result/roster/pack delta | Lifecycle code exists, but delta routes use memory and lack signature/tenant guard; end-to-end contract unverified |
| School server | exam client | local HTTP JSON, static assets, bearer session | Server routes exist; client is placeholder |
| School server | invigilator console | local HTTP JSON, console bearer; static admin page | API exists; visual/browser path not verified |
| Cloud API | Postgres | Drizzle, conditional DB providers | Static/config exists; live DB unavailable |
| School server | SQLite | Drizzle SQLite + startup migration | tests cover isolated DB; real install data not touched |
| Installer | school-server | Windows bundle, service, Inno Setup / WinSW | source exists; packaging/compiler unavailable/unverified |

No production hosts, credentials, domain, mail/SMS account, object-store bucket or release artifact was verified.
