# Development setup

## 1. Toolchain

| Tool    | Version       | Notes                                          |
| ------- | ------------- | ---------------------------------------------- |
| Node.js | 24 (`.nvmrc`) | `engines.node >= 24`                           |
| pnpm    | 12            | `npm install -g pnpm@12`, or `corepack enable` |
| Git     | any recent    |                                                |

On Windows, if `npm` fails with an execution-policy error, allow locally signed
scripts:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## 2. Install

```bash
pnpm install
```

pnpm blocks dependency build scripts by default. `esbuild` is approved in
`pnpm-workspace.yaml` (`allowBuilds`). If a new dependency needs a build script,
add it there.

## 3. Reproducible local development (recommended)

The Dev Container gives every contributor the same Node.js/pnpm toolchain and a
local PostgreSQL instance. It does not use Supabase, Neon, Upstash, or cloud
object storage, and it needs no hosted-service credentials.

1. Install Docker Desktop (or Docker Engine with Compose), VS Code, and the
   Dev Containers extension.
2. Open the repository in VS Code and select **Dev Containers: Reopen in
   Container**. The container installs dependencies with the frozen lockfile.
3. In the container terminal, apply the Cloud API database migrations and
   start the apps:

   ```bash
   pnpm --filter @cbt/cloud-api db:migrate
   pnpm dev
   ```

The local database is persisted in a Docker volume. To start the same setup
without VS Code:

```bash
docker compose -f .devcontainer/compose.yaml up --build -d
docker compose -f .devcontainer/compose.yaml exec workspace pnpm install --frozen-lockfile
docker compose -f .devcontainer/compose.yaml exec workspace pnpm --filter @cbt/cloud-api db:migrate
docker compose -f .devcontainer/compose.yaml exec workspace pnpm dev
```

Stop the services with `docker compose -f .devcontainer/compose.yaml down`.
The named PostgreSQL volume remains available for the next run.

## 4. Host-based development (optional)

You can still use your own PostgreSQL and optional hosted services. Copy
`.env.example` to `.env`, then provide `DATABASE_URL` and any service settings
you need. `pnpm dev:setup` reports missing values for the host-based setup.

## 5. Run

```bash
pnpm dev
```

| App           | URL                          |
| ------------- | ---------------------------- |
| cloud-api     | http://localhost:3000/health |
| school-server | http://localhost:8080/health |
| cloud-web     | http://localhost:3001        |
| exam-client   | http://localhost:5173        |

## 6. Verify

```bash
pnpm verify
```

Runs lint, typecheck, tests, build, and the offline check.
The test command also enforces per-package Vitest coverage minimums and creates
HTML reports in each package's ignored `coverage/` folder.
