# Schooldesk public website audit

Date: 28 December 2026

## Scope and source of truth

Adapted the supplied CoopLedger website brief to this repository's school assessment product. Financial/cooperative features, commercial claims, and unrelated branding were excluded. The existing homepage was a minimal entry linking to School Admin. It did not explain the product, exam lifecycle, other roles, or local-network delivery.

Implementation evidence takes precedence over stale planning documents. In particular, CBT-01 described essay marking as a non-goal, but current results services and the Teacher portal support manual essay marking. No production deployment or database configuration was changed. Public pages work independently of the Cloud API.

## Verified feature inventory

Statuses below mean implementation found in the repository, not certification of a deployed production service. Paths are relative to the repository root. Public-facing claims are intentionally narrower than the full API surface.

| Feature / category | Implementation status and evidence | User / workflow | Benefit and problem addressed | Homepage / detail suitability | Qualification |
| --- | --- | --- | --- | --- | --- |
| Subject question bank / preparation | Implemented: `apps/cloud-web/app/teach/page.tsx`, `apps/cloud-api/src/modules/questions/questions.service.ts` | Teacher prepares questions and submits them for approval | Reuse approved questions and reduce repeated setup | Home card; `/features#question-bank` | School/subject permissions apply; no claim of AI generation |
| Exam planning / preparation | Implemented: `apps/cloud-api/src/modules/exams/exam-builder.service.ts`, `apps/cloud-web/app/teach/page.tsx` | Teacher selects questions, sets duration and instructions, and targets classes | Connect preparation to a scheduled assessment | Home card; `/features#exam-planning` | Selection modes exist in API; no claim that every mode has a dedicated public-facing screen |
| Local exam delivery / sitting | Implemented: `apps/school-server/src/modules/exam/`, `apps/exam-client/public/app.js` | School prepares server and roster; students use local exam address | Prepared exams can run during loss of internet | Home network diagram; `/features#school-lab`; `/how-it-works` | Requires preloaded exams, working local network, school server and power; cloud preparation/sync requires connectivity |
| Teacher review and essay marking / results | Implemented: `apps/cloud-api/src/modules/results/results.service.ts`, Teacher portal | Assigned teachers review results and mark essay answers | Combine automatic objective scoring with manual review | Home card; `/features#marking` | Course authorization and review/release workflow apply; not automatic essay scoring |
| Linked-child results / family access | Implemented: `apps/cloud-api/src/modules/parent-portal/parent-portal.service.ts`, `apps/cloud-web/app/parent/page.tsx` | Parent sees permitted linked children, released results and trends | Families follow learning without accessing other students | Home card; `/features#families`; `/use-cases` | Results remain unavailable until release; access permissions apply |
| School administration / management | Implemented: `apps/cloud-web/app/sch-admin/page.tsx`, API users and settings modules | School Admin manages classes, subjects, assignments and accounts | Keep school setup and permissions organized | Home card; `/features#school-management` | Database-backed runtime integration was not exercised in this public-site task |
| Branding / school identity | Implemented: `apps/cloud-api/src/modules/settings/`, School Admin settings | Admin configures school name, logo and colors | Give the School Admin workspace a school identity | Feature details and FAQ | Avoid universal all-portal theming claims; subdomain operation additionally requires DNS/hosting setup |
| Managed onboarding / platform operations | Implemented: `apps/cloud-api/src/modules/platform/`, `apps/cloud-web/app/platform/page.tsx`, `apps/cloud-web/app/claim-invitation/page.tsx` | Platform Owner creates school and first-admin invitation; admin claims access | Establish an authorized school account and operator | Role selector, workflow and FAQ | No open signup or unverified email-delivery promise; DB-backed platform routes require configured database |

## Delivered information architecture

- `/`: value proposition, interactive illustrative preview, lifecycle, six capability groups, cloud/local explanation, four workspace links, access boundaries, FAQs and CTA.
- `/features`: deeper capability explanations, user benefit, role context and illustrative preview.
- `/how-it-works`: six stages from school setup through result release, with explicit local-network prerequisites.
- `/use-cases`: four role scenarios plus student/invigilator exam-day guidance.
- Existing `/sch-admin`, `/teach`, `/parent`, `/platform` and `/claim-invitation` remain the application entry points. Students use the school-provided local exam address.

The preview is a working three-view interface with fictional data, explicitly labeled illustrative. It is not a live tenant dashboard or a pixel-exact portal screenshot. No pricing, customer logos, testimonials, adoption statistics, security certifications, fabricated contact details, or unsupported self-service onboarding were introduced.

## Implementation

Shared public frame, navigation, preview and scoped styles live in `apps/cloud-web/components/public/`. Reusable editorial content and metadata helpers live in `apps/cloud-web/lib/public-content.ts` and `public-metadata.ts`. Existing shadcn Button and Card components are reused. No new dependencies, external fonts, analytics scripts or large image downloads were added.

Navigation includes a mobile menu, Escape/focus restoration, visible keyboard focus and skip link. FAQs use native details/summary. Layouts support narrow mobile widths and reduced motion. Page metadata includes distinct titles/descriptions, Open Graph and Twitter descriptions. Private portal layouts have noindex metadata and robots excludes those routes; these are indexing controls, not access controls.

Set `NEXT_PUBLIC_SITE_URL` to the real public origin in the Cloud Web build environment before deployment. Canonical URLs and absolute sitemap entries are generated only when a valid origin is configured. Without it, the sitemap intentionally has no URLs; localhost or a fabricated production domain is not published. `app/icon.svg` supplies the site icon.

## Verification and limits

Production build and targeted ESLint passed. Browser verification is reproducible with `PROJECT_AUDIT/public-website/verify-browser.mjs`, a running production app on port 3001 and an isolated Chromium/Edge instance with remote debugging on port 9226. It checks four pages at eight widths (320, 375, 390, 768, 1024, 1280, 1440 and 1920), horizontal overflow, heading/description presence, accessible button names, menu interaction, keyboard skip-link order, Escape focus restoration, preview switching, FAQ expansion, links/anchors and failed browser requests. Screenshots and the successful run's `verification.json` are saved next to the script.

Final results: production build, TypeScript check and targeted lint passed; 32 viewport checks and 62 link checks passed, all five interaction checks passed, and the browser reported zero asset/runtime errors. Ten screenshots were saved, including two homepage viewport captures. Desktop/mobile screenshots were visually reviewed. These checks are smoke verification, not a complete assistive-technology or WCAG audit. No Lighthouse score, production performance benchmark, database-backed onboarding test or live tenant-isolation certification is claimed. The initial browser run caught a missing site icon; this was corrected before the final run.

Before public deployment: configure the real public origin, confirm branding/editorial approval, configure hosting and DNS, and validate real account onboarding with the deployment's database and mail delivery. Any future commercial pricing, contact CTA or testimonial needs approved factual content.

## Visual revision after design feedback

Rebuilt the homepage with an editorial school-notebook direction: warm paper background, forest-green ink, terracotta accents, serif display typography and a CSS-built assessment notebook. Replaced the repeated feature-card grid with a before/during/after narrative, a local-network explanation, one interactive product preview and a compact role directory. Shared navigation and footer adopt the public palette; application portal styling is unchanged.

Revision verification: production build (including TypeScript) and homepage ESLint passed. Browser smoke checks passed at all 32 page/viewport combinations, with 61 link checks, five interaction checks and zero failed requests/runtime errors. Desktop and mobile viewport screenshots were inspected. Fixed a decorative pencil overflow at 320px. Screenshots and verification.json in PROJECT_AUDIT/public-website now represent this revision.
