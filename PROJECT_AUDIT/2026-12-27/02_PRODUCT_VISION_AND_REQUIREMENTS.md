# Product vision and requirements

## Reconstructed vision

The 11 October 2026 PRD describes a narrower product than a school-management suite: cloud exam preparation and result administration, local/offline lab exam delivery, synchronization when connected, and a mobile-friendly parent results portal. The stated reference is J-Card. The audience includes platform owner, school admin, teacher/class teacher, invigilator, students and parents. Bursar/fees are Phase 2; attendance, report cards, proctoring, home exams, mobile apps and theory marking are outside first release.

## MVP as written

PRD §4 puts epics 1–16 in MVP: setup/accounts/academic structure, student and guardian records, question authoring/import, exam scheduling, local setup/console/exam delivery, marking/results/release, parent access, notifications, dashboards, sync/resilience, audit/privacy. Fees (epic 17) are Phase 2. The acceptance list in §11 additionally requires a 30-student lab pilot, interruption/restart recovery, offline sitting, duplicate-safe sync, re-mark, parent multi-child privacy and server replacement from backup.

## Requirement versus implementation

Backend domain code exists for many listed concerns, but repository presence and unit tests do not prove an end-user workflow. Cloud web and exam client remain placeholder HTML; invite claim is explicitly incomplete; email/SMS transport is deferred. The API principal and tenant defects in [25_MASTER_BACKLOG.md](25_MASTER_BACKLOG.md) undermine critical cloud workflows. Thus documented MVP breadth materially exceeds verified product behavior.

## Documentation authority and conflicts

The PRD and core specs (`CBT-01` through `CBT-05`) say draft for review; `CBT-06-UI-Specification.md` says draft for build and explicitly notes implementation defects. `docs/questions.md` establishes precedence rules and records unresolved owner decisions. `docs/IMPLEMENTATION-PROGRESS.md` (last updated Oct 2026) calls later phases complete, yet also lists deferred work; those status claims need runtime evidence. Duplicate `(1)` specification files exist for PRD, data model, API, and technical design. Their differences should be reconciled before being treated as authoritative. The git history and untracked UI spec post-date or outpace some docs.

## Decisions that affect scope

The PRD still asks whether question approval is required, who can release results, immediate student score visibility, grade scale, retention, invite channel and whether fees belong in release one. Resolve only decisions needed by the first pilot; do not add fees or other Phase 2 work to the MVP by default.
