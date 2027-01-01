# System architecture

```mermaid
flowchart LR
  Admin[Admin / teacher / parent browser] -->|cookie API| Cloud[Cloud API]
  Owner[Platform owner browser] -->|cookie API| Cloud
  Cloud --> PG[(PostgreSQL)]
  Student[Lab student browser] -->|local HTTP / bearer| School[School server]
  Invigilator[Lab console browser] -->|local HTTP / console bearer| School
  School --> SQLite[(Local SQLite + packs + backups)]
  School -. signed sync when available .-> Cloud
  Core[exam-core + shared-types] --> Cloud
  Core --> School
  Core --> Client[Planned exam client]
```

The diagram mixes intended and implemented boundaries: browser portals and student client are placeholders. Source shows Nest APIs, cloud Drizzle schema and school SQLite migration-backed schema. `exam-core` provides shared pack/marking/crypto functions. School server has local console and exam APIs, backup/restore/update and sync modules. Cloud has identity, exam, results, platform and device lifecycle modules.

Cloud authentication is cookie session + CSRF for unsafe methods; school student and console sessions use bearer tokens; device sync uses HMAC signing. The cloud delta/intake route is separate from signed device lifecycle endpoints and currently has no apparent signature guard or tenant scoping. `CloudSyncStore` is process-local memory. This breaks the intended architecture until a durable, authenticated, school-scoped contract is wired.

Databases: Postgres for cloud (migrations under `apps/cloud-api/src/shared/database/migrations`); SQLite for school server (migrations under its `src/shared/database/migrations`). Runtime data services were not connected to a real database during this review. No external service deployment or network connectivity was tested.
