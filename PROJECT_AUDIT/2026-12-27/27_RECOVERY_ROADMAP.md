# Recovery roadmap

## Foundation
R01–R04 in dependency order; use isolated data and synthetic identities. Exit: identity, tenant, role checks and school sync contracts have HTTP integration tests and durable restart-safe behavior.

## MVP surfaces
R05 and R06 can proceed in parallel once API contracts are stable. R08 should settle only decisions that block the pilot. Exit: student sits offline, server survives restart, result sync is idempotent, admin releases, parent sees only their child's released result.

## Pilot hardening and launch
R07 clean Windows VM install/upgrade/replacement, then R09 security/performance/accessibility/backup/restore and field pilot. R10 only if notification/invite requirements are confirmed. Fees and later features wait.

Quick win: add focused HTTP tests around auth principal and tenant boundaries before UI work. Critical path: R01 → R02/R03 → R04 → R05/R06 → R07/R09. Risk: substantial unverified cross-app boundary despite green component tests. Definition of done is the PRD §11 real-lab acceptance list, with privacy-preserving synthetic test data and agreed pass criteria.
