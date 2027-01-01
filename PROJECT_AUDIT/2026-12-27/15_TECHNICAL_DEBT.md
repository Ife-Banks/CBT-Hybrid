# Technical debt

## Resolve before feature UI work

- Request principal and tenant identifiers are inconsistent in cloud exam/question controllers.
- Explicit endpoint permission coverage needs an auditable inventory.
- Cloud sync route/store is a demo implementation rather than durable, signed, tenant-scoped product data flow.

## Resolve before MVP

- Web portals and student exam client are placeholders; package scripts mask this with no-ops.
- Invite claim and delivery provider remain incomplete where MVP depends on them.
- Duplicate specs and progress docs need a canonical source.
- Cloud/Postgres migrations and complete cross-app acceptance are unverified.

## Resolve before production

- Installer build/upgrade/rollback and server replacement need Windows VM acceptance.
- Production secret/key rotation, monitoring, backup restore drills, mail delivery, privacy/retention and operational runbooks need verification.
- CI uses third-party actions by major tags; dependency audit step is configured to continue on error.

Avoid a rewrite: retain shared pack and local exam components that tests already exercise while fixing the boundaries first.
# Technical debt (addendum)

Fresh workspace lint failed with 122 errors across cloud API, school server and shared-types, including unused validation schemas in `exams.controller.ts`. This is a confirmed CI lint failure, separate from cached typecheck/test output. Resolve lint errors as part of R01–R03, but do not hide the security and product gaps behind a lint-only pass.
