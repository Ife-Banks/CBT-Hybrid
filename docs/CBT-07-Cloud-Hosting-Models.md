# Cloud Hosting Models

**Status:** Hosting agreement capture, data-plane endpoint registration for both modes, signed one-time endpoint claims, and a public school-code directory lookup are implemented. The Cloud API now requires PostgreSQL in production, reports degraded dependencies accurately, and can deliver score-free result email through configured SMTP. Vendor deployment provisioning, request routing, independent endpoint health monitoring, and other outbound notification providers are not implemented.

## Decision

Every school uses its local School Server with SQLite for offline exam delivery. Separately, the Platform Admin chooses one of two cloud hosting agreements when registering a school:

- `vendor_hosted_isolated`: the vendor will provision and operate an isolated cloud data plane for the school.
- `school_managed`: the school (or its provider) will operate the cloud data plane and provide a compatible HTTPS API endpoint.

The selected mode is platform control-plane metadata. It is not proof that a data plane exists. New records start with `provisioning_required` or `awaiting_school_endpoint`; older records are reported as `legacy_shared` because they currently use the existing shared Cloud API/PostgreSQL deployment.

## School-managed onboarding implemented so far

1. Platform Admin registers the school API origin through `POST /api/v1/platform/schools/:id/data-plane/endpoint`. The origin must be HTTPS and contain no credentials, query, or fragment.
2. Platform Admin issues a one-use, 15-minute challenge through `POST /api/v1/platform/schools/:id/data-plane/challenge`. The secret is returned once and only its SHA-256 hash and expiry are stored.
3. The school API operator runs `pnpm --filter @cbt/cloud-api data-plane:claim` from the school-managed API deployment, supplying `DATA_PLANE_CHALLENGE_TOKEN`, `DATA_PLANE_ENDPOINT`, `PLATFORM_CLAIM_URL`, and `DATA_PLANE_PRIVATE_KEY_PATH`. The script creates or reuses a persistent Ed25519 keypair, signs `token + LF + endpoint + LF + protocol_version`, and calls `POST /api/v1/platform/data-plane/claim`.
4. The control plane checks that the challenge is live, the reported endpoint exactly matches the registered origin, the signature proves possession of the matching private key, and protocol version 1 is reported. A conditional database update consumes the token once and marks the registration `ready`.

The private key stays in the school API deployment. On Windows, the operator must set an NTFS ACL on the key file for the API service account; Unix mode bits alone do not define Windows access. The public key and endpoint are stored in platform metadata. No database URL or database credential is accepted or stored.

`ready` means that the configured school API process completed this authenticated claim. It does not mean the platform has independently tested network reachability, uptime, the full API contract, or data isolation. The claim proves key possession and a self-reported protocol version. The Cloud Web and School Server still do not route through this endpoint.

## Vendor-hosted path

There is no provider integration or API deployment automation. After an operator manually creates an isolated deployment, the vendor-hosted API origin can be registered and claimed through the same signed flow as a school-managed endpoint. That only records and verifies the deployment's identity; it does not create a separate database, prove isolation, or route requests. The shared Cloud API must not be presented as an isolated school deployment.

## Data boundaries

The platform control plane may hold the school identity, hosting agreement, licence/subscription/revenue information, provision state, and explicitly approved operational aggregates. It must not hold a school database URL containing credentials, private keys, passwords, or copied student/guardian/question/answer records as a side effect of provisioning.

The school data plane owns identifiable school users, students and guardians, academic structure, questions, exams, answers and results. The local School Server remains a separate SQLite data store for roster/pack copies and live sitting data needed for offline exams.

A vendor-operated API that uses school credentials still has technical access to the data; the product must not promise otherwise. Endpoint URLs must be protected against SSRF before any server-side health check or proxy call is added.

## Remaining work before production use

1. Decide the vendor hosting provider/deployment target and build the isolated provisioner (database, API deployment, secrets, migrations, backups, health checks, routing, and teardown).
2. Add independent school API health and schema compatibility checks with SSRF-safe networking, DNS rebinding defenses, and a way to revoke or rotate registered keys. Re-registering an endpoint invalidates its previous verification key and challenge.
3. Define trusted tenant routing for Cloud Web, Cloud API and School Server sync. Login and API routing must resolve the school from authenticated identity/subdomain, never a client-provided arbitrary URL.
4. Ensure per-school databases contain the necessary platform and school application modules, rather than only the current shared API database.
5. Add export, migration, and offboarding workflows, with audit records and retention/deletion policies.
6. Verify both hosting modes with integration and recovery tests, including isolation, routing failure, endpoint/key rotation, school server sync, and offline exam continuity.

## Notifications

The shared notification log remains in the configured API database. Parent result notices use SMTP when `SMTP_URL` is configured; a successful SMTP response is recorded as `sent`, and failures record a generic error so provider credentials and response details do not enter the notification log. Without SMTP, email stays queued. In-app notices are considered delivered when their durable row is stored. SMS and WhatsApp remain queued until an explicitly selected provider is integrated.
