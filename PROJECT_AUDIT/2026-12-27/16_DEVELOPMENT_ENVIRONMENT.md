# Development environment

## Local tools

Root manifest requires Node `>=24`, `.nvmrc` pins major 24, package manager `pnpm@12.11.2`; Turbo orchestrates the workspace. This machine reported Node 24.21.0 and pnpm 12.11.2, and dependencies were already installed. No install command was run.

## Services/configuration

School server uses a local SQLite DB under `CBT_DATA_DIR` (default `./data`) and listens on `SCHOOL_SERVER_PORT` (default 8080). Cloud API defaults to port 3000 and may use Postgres via `DATABASE_URL`; `.env.example` also contains `REDIS_URL`, S3/R2 variables and auth/provider configuration. Never copy actual secret values into reports. No `.env` was created/modified and no external account was accessed. Cloud services can fall back to in-memory repositories, which is useful for tests but not production persistence.

## Commands (after reviewing scripts)

- `pnpm --filter @cbt/exam-core exec vitest run`
- `pnpm --filter @cbt/shared-types exec vitest run`
- `pnpm --filter @cbt/school-server exec vitest run`
- `pnpm --filter @cbt/cloud-api exec vitest run` (long; audit run timed out without final status)
- `pnpm typecheck` (cached in this audit)

Root `pnpm dev:setup` writes `.env` if missing; do not run during read-only recovery without intending that file creation. `pnpm dev:clean`, `pnpm clean`, and some build tasks remove/replace generated output, so inspect destination and working state first. See `scripts/clean.mjs` and `copy-static.mjs`.

| Variable | Purpose | Status |
|---|---|---|
| `DATABASE_URL` | Cloud Postgres | Template placeholder, not verified |
| `REDIS_URL` | Optional/configured service | Template placeholder; active usage unverified |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | Object store | Template fields; active integration unverified |
| `SESSION_SECRET`, `AUTH_DEV_SEED` | Cloud auth/dev account | Names documented; no values recorded |
| `SCHOOL_SERVER_PORT`, `CBT_DATA_DIR` | Local school server | Defaults in source |
| `PACK_SIGNING_PRIVATE_KEY`, `PACK_SIGNING_KEY_ID` | Exam pack signing | Required when generating production packs; provisioning unknown |
| School device secret and cloud URL | HMAC sync | Stored/configured by activation/setup code; end-to-end setup unverified |

Do not run against a production URL or existing school database during first-day recovery.
