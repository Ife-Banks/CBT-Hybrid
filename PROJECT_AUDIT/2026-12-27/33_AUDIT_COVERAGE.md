# Audit coverage register

| Area | Scope reviewed | Status |
|---|---|---|
| Workspace/Git | Root, manifests, branches, recent log, worktrees, submodules, stashes/tags, initial status | Reviewed |
| Cloud API | App/module architecture, auth guard, request type, permissions guard, questions/exams/sync and selected repositories | Partially reviewed; broad module tests launched but final cloud test outcome unverified |
| School server | Exam/console/sync modules, local DB migration test, config, fresh full app test suite | Reviewed source highlights; 29 files/256 tests passed |
| Cloud web | package manifests/static entry page | Reviewed; placeholder confirmed; no browser review |
| Exam client | package manifest/static entry page | Reviewed; placeholder confirmed; no browser review |
| Installer | package scripts, progress docs and integration references | Partially reviewed; no Windows packaging |
| Shared packages | exam-core/shared-types manifests/tests and selected algorithms | Reviewed; 104 + 35 fresh tests pass |
| Config/UI/fixtures/demo | inventories/manifests, partial source | Partially reviewed |
| Product docs | PRD, API spec, build spec, UI spec, progress, session/start docs, questions and runbooks listing | Broad review, not a line-by-line read of every spec; duplicate files called out |
| Databases | migration directories/journals, schemas, cloud migration test | Static review; local SQLite covered by tests; Postgres runtime unverified |
| Infrastructure/external systems | workflow source/config only | Production and connected service access excluded/unavailable |
| UX/accessibility/performance | source-based observations | Browser, accessibility, load and device tests not done |

Generated artifacts were excluded from routine source review. No active security probing, production access, external data transfer, or code edits occurred. Source evidence can support defect findings; integration behavior requiring isolated runtime remains marked unverified.
