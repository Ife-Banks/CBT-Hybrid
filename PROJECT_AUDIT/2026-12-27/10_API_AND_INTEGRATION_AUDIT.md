# API and integration audit

Cloud routes live under Nest global `/api/v1`; school APIs are local `/api/v1/exam`, `/api/v1/console`, and `/api/v1/sync`. The cloud sync controller is `/sync/v1` under global prefix. School signer canonicalizes request path/query and body hash, and lifecycle controller uses `SyncSignatureGuard` for heartbeat and backup routes. However, the cloud roster/result/pack delta controller has no such guard; it reads/writes `CloudSyncStore`, whose maps are process memory and are not scoped by school. `SyncModule` creates it even when the database is configured. This is a confirmed contract/architecture gap; actual open-network exposure was not probed.

`AuthGuard` attaches `request.auth`, while selected cloud handlers use `req.user`; `AuthRequest` defines only `auth`. Exam routes also use fixed `school-id`/`user-id`. `AbilitiesGuard` passes routes without an explicit ability declaration. Findings are in [25_MASTER_BACKLOG.md](25_MASTER_BACKLOG.md).

External integrations found in configuration/source: Postgres, optional Redis config, S3-compatible storage config, email/SMS/WhatsApp intent (transport deferred), signed device calls, backup file storage, Windows service and update distribution. No external credentials or services were accessed. API contract mismatch counts are not claimed without running generated/consumer comparisons.
The school-server signer uses HMAC signatures (not Ed25519); Ed25519 applies to exam-pack signing. Cloud device lifecycle routes use `SyncSignatureGuard`; the inspected cloud delta `SyncController` does not.
