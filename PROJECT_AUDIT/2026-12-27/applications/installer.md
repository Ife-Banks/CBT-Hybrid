# Installer review

`apps/installer` has `build.mjs`, `compile.mjs`, Inno Setup and service/tooling source referenced by progress docs. Its package `build`, `typecheck` and `test` scripts call `scripts/noop.mjs`; only explicit `package:win`/`compile` invoke packaging code. Required vendor/runtime/compiler and code-signing prerequisites were not verified. No installer build or Windows VM test was run. Treat install, upgrade, firewall, service restart, rollback and data preservation as unverified until a clean VM acceptance run.
