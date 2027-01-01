# Infrastructure and deployment

Cloud target/provider, domain, DNS, TLS termination, autoscaling, secrets store, logs/metrics/alerts and staging environment were not available for inspection. Docs mention managed Postgres/Redis/R2, but that is a development setup description, not proof of a deployed system. GitHub Actions defines lint/typecheck/test/build and a tagged release. The migration workflow references paths/commands that should be reconciled against current migrations and package scripts; workflow behavior was not executed.

Installer has WinSW/Inno Setup sources and local service scripts. No code-signing certificate, vendor WinSW binary or Inno compiler was verified. Production deployment readiness is unknown.
