# Security and privacy review (defensive, static)

Positive controls visible in source include Argon2 password/PIN hashing, cookie sessions and CSRF, account throttling/lockout, hashed session tokens and OTPs, device HMAC signing with nonce support, console session guard/audit trail, local pack signatures/encryption, and student data export/anonymization paths. These are implementation observations, not a security certification.

High-priority gaps: tenant/identity handling in exam endpoints; missing explicit ability declarations on reviewed routes; unauthenticated/unscoped cloud sync delta routes; in-memory sync data; and local-school API deployment on HTTP as specified. Verify role matrix and school boundaries end-to-end before real student records. `AUTH_DEV_SEED` is intended only for development; use synthetic test identities and never copy production secrets into logs/reports.

Unverified: production CORS/cookie/proxy settings, key rotation and backup encryption, actual device secret storage on target Windows versions, server hardening, dependency CVEs, data retention schedule, privacy notices/consent, real provider handling and independent review. No penetration tests, credential attacks or live system checks were run. Regulatory compliance is unknown and not asserted.
