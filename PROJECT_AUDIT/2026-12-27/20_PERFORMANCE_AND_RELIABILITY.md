# Performance and reliability

Measured runtime performance is unknown. No benchmark/load test was run. The architecture targets offline exam delivery, resumable sessions, autosave, deterministic marking, retryable sync and backups. School-server unit/E2E tests freshly pass, including lifecycle and recovery-adjacent behavior; this does not validate 30 concurrent lab clients or service restart on target PCs.

The cloud delta store is process-local memory, so restart/multiple replicas can lose or disagree on roster/pack deltas. Sync contract is the first reliability boundary to repair. Verify database indexes/queries, timeouts/retry idempotency, disk/backup capacity, lab LAN latency, supported PC/browser versions and rollback under realistic but isolated conditions before making scaling claims.
