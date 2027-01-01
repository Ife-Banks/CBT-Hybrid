# Landing page build and verification report

Updated: 28 December 2026

## Delivered

- Reworked the homepage around the notebook hero from the previous design, using the existing white, navy, and blue visual system.
- Added the school assessment story, feature index, local-lab requirements, result review and release, role chooser, access boundaries, FAQ, and connected public-page navigation.
- Added public feature details with per-feature `BUILT` maturity labels and evidence caveats.
- Added a fictional local assessment walkthrough. Its connection interruption control is explicitly display-only and does not call a server or prove offline operation.
- Added the motion and interaction upgrade: role-specific workspace preview, interactive question-import preview, product vignettes, 11-beat exam-day walkthrough, local-only connection simulation, keyboard-operable tabs, permission matrix, and motion pause control.
- Reduced-motion users receive static visible content, and the primary experience remains available without JavaScript. The pause control stays in the opened mobile navigation to avoid covering content.
- Added the exact prelaunch disclosure and central site configuration. `SITE_MODE` remains `prelaunch`; the neutral public product name is centralized as `School CBT Platform` pending an approved brand decision.
- Added the repo-backed inventory, story bible, motion spec, and content-integrity report.

## Verification completed

- `pnpm --filter @cbt/cloud-web typecheck` — passed.
- `pnpm --filter @cbt/cloud-web build` — passed; 14 routes generated.
- Browser smoke test against the local production server — passed at 320, 375, 390, 768, 1024, 1280, 1440, and 1920 CSS pixels for `/`, `/features`, `/how-it-works`, and `/use-cases` (32 viewport checks).
- Browser test checked one `h1` per page, descriptions, no unnamed buttons, no horizontal document overflow, local links and anchors, skip-link order, mobile menu open/close and focus return, demo stage controls, display-only connection simulation wording, the student local-client boundary, FAQ expansion, and six feature maturity labels.
- Browser reported no exceptions or failed network responses. Screenshots were saved in `PROJECT_AUDIT/public-website/`.
- Follow-up smoke run checked 32 page/viewport combinations and 61 local links; keyboard interactions, reduced-motion/no-JavaScript content, and 12 screenshots passed with zero browser errors. The visible text audit measured a minimum 11px in notebook detail labels.
- `pnpm check:offline` and `pnpm --filter @cbt/shared-types test -- auth.spec.ts` passed (13 tests).
- See [motion-upgrade-report.md](motion-upgrade-report.md) and [verification/motion-run-1.md](verification/motion-run-1.md) for scoped evidence and remaining verification gaps.

## Not established by this build

This is a local website build. No school database or seeded account environment was configured, and the work did not run a real school sitting, prove offline completion/recovery, validate a deployed subdomain, or verify delivery providers. No independent accessibility scanner, Lighthouse performance audit, video/frame analysis, or section-gap measurement was run. `SITE_MODE` must remain `prelaunch` until product/runtime acceptance evidence and the owner’s public-launch decision are available.
