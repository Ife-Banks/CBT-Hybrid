# Documentation audit

| Document set | Purpose | Authority and observed state |
|---|---|---|
| `docs/CBT-01-Product-Requirements.md` | Vision, roles, MVP, acceptance | Draft for review; primary product scope |
| `docs/CBT-02-Data-Model.md` | Data model | Draft; duplicate `(1)` copy differs in length/content |
| `docs/CBT-03-API-and-Sync-Specification.md` | Cloud/sync/school contracts | Draft; duplicate `(1)` copy exists |
| `docs/CBT-04-Build-Specification.md` | Build sequence and quality rules | Draft; portions describe frameworks/dependencies not present in app manifests |
| `docs/CBT-05-Site-Survey-Checklist.md` | Lab/install discovery | Needed before deployment; runtime/school survey not done |
| `docs/CBT-06-UI-Specification.md` | Screen/API build brief | Untracked at audit start; preserve as user work. Calls cloud defects out and says draft for build |
| `docs/CBT-Technical-Design.md` and `(1)` | Architecture | Duplicate versions; resolve divergence |
| `docs/CBT-Backend-Architecture.md`, `CBT-Database-Architecture.md` | Backend and persistence | Detailed design; compare to code on next implementation pass |
| `docs/CBT-Phase-*`, `CBT-Backend-Build-Phases.md`, overview | Sequencing | Older roadmap differs from Oct progress updates |
| `docs/IMPLEMENTATION-PROGRESS.md` | Work log | Last updated Oct 2026; useful history, not proof of runtime completion |
| `docs/questions.md` | Decisions/conflicts | Running decisions and open questions; review before changing disputed behavior |
| `docs/NEW-SESSION-START.md`, `QUICK-START.md`, `SETUP.md`, runbooks | Developer operations | Some advice is stale (including suggestion to commit existing workspace state); don't use commit/stash suggestions during recovery without inspecting current state |
| `docs/versions.md`, `TECHNICAL-REFERENCE.md`, `DOCUMENT-READING-GUIDE.md` | Tooling and conventions | Useful orientation; check claims against manifests |

Other README, CONTRIBUTING, demo docs and code comments were found. This inventory is not a line-by-line reconciliation of every long specification. The duplicate files and changing implementation status require a canonical-document decision. The untracked UI spec explicitly documents important cloud defects and should remain preserved.
