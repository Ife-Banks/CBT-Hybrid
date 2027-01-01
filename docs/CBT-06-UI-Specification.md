# CBT-06 — UI Specification and Build Brief

**Status:** Draft for build. Written 2026-10-19.
**Supersedes:** nothing. This is the document `CBT-Technical-Design.md` §19 item 6 asks for ("UX brief, wireframes and design system"), which does not yet exist.
**Applies to:** `apps/cloud-web`, `apps/exam-client`, the invigilator console and the first-run setup page served by `apps/school-server` (`apps/school-server/public/*`).

---

## §0 How to use this document

### 0.1 Purpose

There is a working backend and no UI. This document specifies every screen needed to demo the product, grounded in the endpoints, DTOs, state machines and error codes that actually exist in this repository.

It has two uses:

1. **As a specification.** Build the screens in this order (§9). Each screen lists its endpoint, the exact response fields, and its states.
2. **As a prompt.** §10 is a condensed, self-contained brief you can paste into a design or code-generation tool (Figma Make, v0, Lovable, a designer's brief). It assumes §1–§4 as context. If you paste only §10, also paste §1 and §3.

### 0.2 Provenance and confidence

Every screen below is marked **MANDATED** or **PROPOSED**:

- **MANDATED** — the screen or element is named in `CBT-01-Product-Requirements.md` §8 "Screens by role", `CBT-04-Build-Specification.md` §5 milestones, or `CBT-Technical-Design.md`. Do not rename or merge these; the docs and the acceptance criteria refer to them by name.
- **PROPOSED** — I invented it because the mandated flow needs it and no doc names it. Safe to change.

Every backend claim in this document was read out of the source. Where the docs and the code disagree, **the code wins** and the disagreement is listed in §7. Where a mandated screen has no backing endpoint, it is marked **BLOCKED** in §5 and again on the screen itself.

### 0.3 Two things to understand before you start

1. **The backend has real defects that will surface as broken screens.** §7 is not optional reading. The single most likely way to lose a day is building a list screen against an endpoint that is shadowed by another route and returns `404`. Four such routes exist.
2. **No design system exists.** `CBT-04` §5 says: *"Until the designer delivers, use `packages/ui` with plain Tailwind and Radix and keep screens simple. Do not spend time on visual polish before the design system exists."* `packages/ui` currently exports one string constant. §3 therefore specifies a design system — I have marked it PROPOSED throughout, and grounded the palette in the only colours already present in the repo (`apps/school-server/public/admin.html`).

---

## §1 Standing constraints (non-negotiable)

These come from the authoritative specs. Violating any of them fails a defined acceptance criterion.

| # | Constraint | Source | Consequence for UI work |
|---|---|---|---|
| C1 | The exam client and school server never depend on the internet during a sitting | `CBT-04` §14.1 | The exam client must be a self-contained static bundle. No CDN, no remote fonts, no analytics, no `fetch` to any third party. |
| C2 | `pnpm check:offline` fails the build if a built exam-client/console file references an external URL | `CBT-04` §2.4, `scripts/check-offline.mjs` | Non-negotiable CI gate. Bundle fonts and icons. |
| C3 | Exam client build target is **Chrome 109** | `CBT-04` §2.2 | No `:has()`, no container queries, no CSS nesting, no top-level `await`. Tailwind v3 or a Chrome-109-compiled CSS pipeline. |
| C4 | Exam client initial JS **under 400 KB gzipped** | `CBT-04` M10 | Lazy-load KaTeX and anything heavy. Do not ship a component library into the exam client. |
| C5 | Exam client must run on **2 GB RAM / Chrome 109** | `CBT-04` M10 | No large images, no animation libraries, no runtime CSS-in-JS. |
| C6 | Console live seat progress updates must appear **within 3 seconds** | `CBT-01` US-9.3, `CBT-04` M11 | Needs polling or push. See §7 D5 — no push transport exists. |
| C7 | Zoom/legibility: the exam key must be readable **from the back of the room** | `CBT-01` US-9.2 | Console key display is a hero element, not a table cell. |
| C8 | Exam client: **adjustable text size, high contrast, no reliance on colour alone** | `CBT-04` M10 | Every status that uses colour also uses text or an icon. Text-size control is a real feature. |
| C9 | Accessibility: **keyboard-only completion of an exam**; axe-core reports no serious or critical issues | `CBT-04` M10 | Full keyboard operation, visible focus rings, correct roles/labels. |
| C10 | All user-facing strings live in `messages/en.json` per app; never build a sentence from fragments | `CBT-04` §3.14 | No concatenated strings. Interpolation via named placeholders. |
| C11 | English only, but text kept ready for translation | `CBT-01` §2.3 | No hard-coded strings in components. |
| C12 | Timestamps stored UTC, **displayed in `Africa/Lagos`** | `CBT-02` §1 | One shared date formatter. Schools are in Nigeria. |
| C13 | Answer keys are **never** sent to a browser | `CBT-01` BR-23, `CBT-04` §14.1 | The exam client never receives `correct_option_ids`. Verified by HAR scan. |
| C14 | Never log or display secrets, tokens, OTPs, student codes or exam keys | `CBT-04` §3.13 | Do not echo tokens into the DOM, `console.log`, or error surfaces. |
| C15 | Hiding a button is never the protection; the backend must refuse the call | `CBT-Technical-Design` §4.3 | Hide for usability, but treat every load failure as reachable. §7 D2 makes this urgent. |
| C16 | Autosave latency budget **p95 < 200 ms**, p99 < 500 ms on the lab network | `CBT-04` §7.4, `CBT-Technical-Design` §15 | Autosave must be a small, batched, non-blocking request. |
| C17 | Submit and mark **under 2 seconds per student** | `CBT-Technical-Design` §15 | The submit confirmation must not block on a long spinner. |
| C18 | Parent result list: Lighthouse performance **>= 85** on throttled mobile, server-rendered first paint, no large images | `CBT-04` M8 | Parent portal is mobile-first SSR. No client-only shell. |
| C19 | Exam client works at **1024x768 and 1366x768** | `CBT-04` M10 | Design the exam client for 1024x768 as the floor. |
| C20 | Mobile-first only for the parent portal | `CBT-04` M8 | Admin and teacher portals target desktop. Do not spend effort on mobile admin. |

---

## §2 Surfaces, roles, and access

### 2.1 The five surfaces

| Surface | App | Users | Where | Auth mechanism |
|---|---|---|---|---|
| Admin portal | `apps/cloud-web` | School Admin | Cloud, browser | Email + password, optional TOTP |
| Teacher portal | `apps/cloud-web` | Teacher (incl. Class Teacher flag) | Cloud, browser | Email + password |
| Parent portal | `apps/cloud-web` | Parent / guardian | Cloud, browser, **phone-first** | Phone or email + one-time code; link-claim on first use |
| Platform Owner portal | `apps/cloud-web` | Platform Owner | Cloud, browser | Email + password, **TOTP required** |
| Invigilator console | `apps/school-server` (`/console`) | Invigilator | School lab | **6-digit console PIN** |
| First-run setup | `apps/school-server` (`/setup`) | Whoever installs the server | School lab | None (only before setup completes) |
| Exam client | `apps/exam-client`, served at `/` | Student | School lab, offline | **Student code + exam key** |

### 2.2 Roles, verbatim from `packages/shared-types/src/permissions.ts`

```
platform_owner, school_admin, teacher, invigilator, parent, student
```

Class Teacher is **not** a role. It is a flag on a teacher assignment for a class. It grants nothing on its own; it only matters at release time via the school setting `release_policy`.

### 2.3 Cloud RBAC matrix — the truth, and a trap

There are **two** authorization tables in the codebase and they disagree.

**`ROLE_PERMISSIONS`** (`packages/shared-types/src/permissions.ts:62-101`) — coarse, `resource:action` strings.

| Role | Permissions |
|---|---|
| `platform_owner` | `platform:manage_schools`, `platform:manage_licences`, `audit:read` |
| `school_admin` | `school:manage`, `school:manage_staff`, `student:manage`, `student:read`, `guardian:manage`, `guardian:read`, `question:manage`, `question:read`, `exam:manage`, `exam:read`, `exam:publish`, `sitting:manage`, `result:read`, `result:release`, `report:read`, `device:manage`, `audit:read`, `data:export` |
| `teacher` | `student:read`, `question:manage`, `question:read`, `exam:read`, `exam:manage`, `sitting:manage`, `result:read`, `report:read` |
| `invigilator` | `sitting:manage`, `student:read`, `exam:read` |
| `parent` | `result:read`, `report:read` |
| `student` | *(none)* |

**`ROLE_ABILITIES`** (`packages/shared-types/src/auth/abilities.ts:102-156`) — the CASL table actually enforced at request time by `AbilitiesGuard`.

| Role | Enforced abilities |
|---|---|
| `platform_owner` | `manage` → Platform, Licence, School, Device; `read` → AuditLog, Exam; `create` → Invitation |
| `school_admin` | `manage` → everything except Platform and Licence |
| `teacher` | `read` → Teacher, Student, ClassSubject, Result, Report, Dashboard; `[read,create,update,delete,import]` → Question; `[read,create,update,delete,publish]` → Exam; `[read,create,update,delete,execute]` → Sitting; `release` → Result |
| `parent` | `read` → Guardian, Student, Result, Report; `update` → Guardian |
| `invigilator` | **none** |
| `student` | **none** |

> **Trap (see §7 D1):** `invigilator` has three permissions in the coarse table and **zero** enforced abilities. Invigilators and students never use the cloud portals, so this is mostly harmless — but do not build any cloud screen for those roles.

**Tenant scoping:** every role except `platform_owner` gets `conditions: { school_id: user.schoolId }` on all school-scoped subjects. A `platform_owner` has **no `school` object**. Any screen that assumes `user.school` exists must handle its absence.

### 2.4 Login method and session lifetime per role

| Role | Login | Session TTL | Notes |
|---|---|---|---|
| `platform_owner` | Email + password + TOTP (**required**) | 12 h | Cannot disable their own TOTP (`403`). |
| `school_admin` | Email + password + TOTP (recommended) | 12 h | |
| `teacher` | Email + password | 12 h | |
| `parent` | Phone/email + OTP on first claim, then password | **30 days, sliding** | Only role whose session slides forward on each request. |
| `invigilator` | Console PIN | 8 h (`expires_in: 28800`) | Token returned by `POST /api/v1/console/login`. |
| `student` | Student code + exam key | Session length = exam length | Token is a per-session bearer token. |

Constants: `SESSION_TTL_STAFF_SECONDS` = 43200, `SESSION_TTL_PARENT_SECONDS` = 2592000, `CONSOLE` token = 28800 s, exam login ticket = 900 s.

### 2.5 Password and PIN policy (drives validation copy)

| Rule | Value | Error |
|---|---|---|
| Min length | 10 | `TOO_SHORT` |
| Max length | 1024 | `TOO_LONG` |
| Common password list | ~100 entries, case-insensitive | `TOO_COMMON` |
| Must not equal email or phone | — | `EQUALS_IDENTIFIER` |
| Composition rules | **none** | — |
| Reuse history | **none** | — |

Cloud login lockout: **5 failures → locked 15 minutes** → `423 ACCOUNT_LOCKED` with `locked_until`. Login rate limit: **10 requests / 60 s / IP** → `429 RATE_LIMITED`. These are independent; show them differently.

Console PIN: 6 digits. **5 failures → locked 5 minutes** → `423 CONSOLE_LOCKED`.

Exam login: **5 failures per seat / 60 s** → `429 SEAT_LOCKED`.

OTP (password reset, guardian email): 6 digits, TTL 600 s, max 5 attempts, resend cooldown 60 s.

### 2.6 Student code and exam key formats (drives input UX)

```
STUDENT CODE   <SCHOOL>-<BODY8><CHECK>
               SCHOOL: 3-6 chars, /^[A-Z0-9]{3,6}$/
               BODY:   8 chars
               CHECK:  1 weighted mod-31 check character
               Total body length: 9

ALPHABET       23456789ABCDEFGHJKMNPQRSTUVWXYZ   (31 chars)
               Deliberately excludes 0, 1, I, L, O
               so a code can be read aloud without ambiguity

EXAM KEY       6 digits, /^\d{6}$/
```

Input requirements: **auto-uppercase**, strip whitespace and hyphens on paste, split the display into a `school` group and a 9-character group. Normalisation is `input.replace(/[\s-]/g, '').toUpperCase()`.

---

## §3 The design system (PROPOSED — none exists)

`packages/ui` currently exports `VERSION` and nothing else. `packages/config` contains only `tsconfig.base.json`; the Tailwind, ESLint and Vitest presets `CBT-04` §2.1 promises are not there. There are no `tailwind.config.*`, `postcss.config.*`, `next.config.*` or `vite.config.*` files anywhere in the repo, and `apps/cloud-web` / `apps/exam-client` have **no dependencies at all** — both are a single static `public/index.html` copied by `scripts/copy-static.mjs`.

Building any UI therefore means first standing up the frontend toolchain. That is real work, listed in §9.

### 3.1 Stack (MANDATED)

| App | Stack |
|---|---|
| `cloud-web` | Next.js (App Router), React, Tailwind CSS, Radix primitives, TanStack Query, KaTeX |
| `exam-client` | React + Vite, built to static files, Chrome 109 target |
| Console / setup | Plain HTML + CSS + JS served by the school server (matches the existing `setup.html` / `setup.js`) |

### 3.2 Colour (PROPOSED)

These are the exact values already present in `apps/school-server/public/admin.html`, extended into a full semantic set. Adopting them keeps the console, setup page and portals visually consistent without inventing anything.

**Base seed (from `admin.html`)**

```
primary      #2563eb      primary-dark  #1e40af
success      #059669      danger        #dc2626
warning      #d97706      secondary     #64748b
bg           #f8fafc      card          #ffffff
text         #1e293b      muted         #94a3b8
```

**Semantic tokens (use these, not raw colour names)**

| Token | Value | Use |
|---|---|---|
| `--bg` | `#f8fafc` | App background |
| `--surface` | `#ffffff` | Cards, panels, table rows |
| `--border` | `#e2e8f0` | Dividers, input borders |
| `--text` | `#1e293b` | Body text |
| `--text-muted` | `#64748b` | Secondary text, labels |
| `--text-subtle` | `#94a3b8` | Placeholders, disabled |
| `--primary` | `#2563eb` | Primary action, links, focus |
| `--primary-hover` | `#1e40af` | Primary hover/active |
| `--primary-soft` | `#dbeafe` | Primary tint backgrounds |
| `--success` / `--success-soft` | `#059669` / `#d1fae5` | Released, saved, passed |
| `--warning` / `--warning-soft` | `#d97706` / `#fef3c7` | Withdrawn, needs attention, clock skew |
| `--danger` / `--danger-soft` | `#dc2626` / `#fee2e2` | Errors, destructive actions, offline |
| `--info` / `--info-soft` | `#0284c7` / `#e0f2fe` | Reviewed, informational |

**Result status colours** (must pair with text, per C8):

| Status | Treatment |
|---|---|
| `draft` | Neutral / `--text-muted`, label "Draft" |
| `reviewed` | `--info`, label "Reviewed" |
| `released` | `--success`, label "Released" |
| `withdrawn` | `--warning`, label "Withdrawn" |
| released + `updated: true` | `--success` + an "Updated" pill in `--info` |

**Contrast:** body text on surface exceeds 7:1. `--primary` on white is 4.8:1 — acceptable for large text and UI borders, **not** for small text; use `--primary-hover` for small primary text.

### 3.3 Typography (PROPOSED)

Use a **system font stack**. This is a deliberate choice driven by C1–C5: it satisfies `check:offline` with zero bytes, needs no download on a 2 GB machine, and renders identically on Chrome 109.

```css
--font-sans: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
--font-mono: ui-monospace, 'Cascadia Mono', Consolas, monospace;
```

Mono is used for student codes, exam keys, pack ids and device ids.

| Token | Size / line-height | Use |
|---|---|---|
| `display` | 36 / 44 | Exam key on console, big numbers |
| `h1` | 30 / 38 | Page titles |
| `h2` | 24 / 32 | Section titles |
| `h3` | 20 / 28 | Card titles |
| `body` | 16 / 24 | Default |
| `small` | 14 / 20 | Table cells, labels |
| `tiny` | 12 / 16 | Badges, helper text |

**Exam client overrides (larger, per C7/C8):** base `20/30`, question stem `28/38`, option label `22/32`, primary button label `22`, minimum tap target `56x56`. The primary-school variant uses the same scale with more spacing and one question per screen.

### 3.4 Spacing, radius, elevation, motion (PROPOSED)

```
spacing   4 8 12 16 20 24 32 40 48 64        (4px base)
radius    4 (inputs, badges) 8 (cards) 12 (panels) 999 (pills)
shadow    1: 0 1px 2px rgb(15 23 42 / .06)
          2: 0 4px 12px rgb(15 23 42 / .08)
          3: 0 12px 32px rgb(15 23 42 / .12)   (dialogs only)
motion    120ms ease-out (hover, focus) | 180ms ease-out (panels, dialogs)
          Honour prefers-reduced-motion: reduce -> 0ms
```

Avoid motion in the exam client entirely. It is a distraction on an exam screen and costs bundle size.

### 3.5 Breakpoints (PROPOSED)

```
sm 640   md 768   lg 1024   xl 1280   2xl 1536
```

- **Parent portal:** mobile-first. Design at 375 px, verify at 320 px.
- **Admin / teacher:** desktop-first. Minimum supported width **1024 px**. Below that, collapse the sidebar — do not attempt a full mobile admin (C20).
- **Exam client:** floor is **1024x768**. Verify at 1366x768.
- **Console:** designed to be readable across a room. Desktop only, minimum 1024 px.

### 3.6 Theming and dark mode

**Not specified by any document and not required.** Do not build dark mode. Ship light only. If asked, note that no authoritative document mentions it.

### 3.7 Iconography (PROPOSED)

Icons must be bundled locally (C2). Recommend **inline SVG components** in `packages/ui` — no icon font, no sprite fetch. Keep the set small: `check`, `x`, `alert-triangle`, `info`, `chevron-*`, `search`, `filter`, `download`, `upload`, `refresh`, `user`, `users`, `calendar`, `clock`, `lock`, `wifi-off`, `server`, `file-text`, `printer`, `flag`, `arrow-left/right`. Each at 16/20/24 px.

### 3.8 Component inventory (PROPOSED, built on Radix)

**From Radix:** Dialog, AlertDialog, DropdownMenu, Select, Tabs, Tooltip, Toast, Checkbox, RadioGroup, Switch, Popover, Progress, Accordion, ScrollArea, Separator, Label, Slot.

**Custom, in `packages/ui`:**

| Component | Notes |
|---|---|
| `Button` | variants: primary, secondary, ghost, danger; sizes sm/md/lg; loading state |
| `Input`, `Textarea`, `Select`, `Combobox` | label + helper + error slot |
| `CodeInput` | student-code field: auto-uppercase, hyphen-aware, mono font |
| `PinInput` | 6-digit console PIN / exam key |
| `DataTable` | sortable headers, sticky header, empty state, row actions, pagination |
| `FilterBar` | chip filters + search; used on students, questions, results, audit |
| `PageHeader` | title, breadcrumb, primary action, secondary actions |
| `Card`, `Panel` | surface + border + optional header/footer |
| `StatusPill` | text + optional icon; never colour-only |
| `EmptyState` | icon, headline, description, single action |
| `ErrorState` | renders a problem+json error (§4.3); includes `request_id` in a details disclosure |
| `Skeleton` | table and card variants |
| `ConfirmDialog` | supports a required **reason** field (used by withdraw, reset, extra time, override) |
| `StatTile` | label, value, delta, optional sparkline |
| `SavedIndicator` | exam client only: "Saved HH:MM" / "Your answers are kept on this PC" |
| `Countdown` | exam client only: mm:ss + warning states |

### 3.9 App shells

**Cloud shell (admin / teacher / parent / owner)**
- Top bar: product name, school name (omit for owner), user menu, sync freshness label.
- Left sidebar: role-scoped nav (§2.3, §5), collapsible, 240 px.
- Content area: `PageHeader` + content, max-width 1440 px.
- Route guard: `GET /api/v1/auth/me` on load. `must_change_password: true` forces `/account/password`. Missing `school` for a non-owner is a configuration error state.

**Console shell (invigilator)**
- Deliberately minimal and large. No sidebar.
- Big header with school name, sitting state, and server clock.
- Primary action area. Everything reachable in one tap.
- Persistent status strip: sync state, last backup, disk, clock (§7 D5 gives the limits).

**Exam client shell**
- Full-viewport, no browser chrome assumed (kiosk mode), no navigation away.
- Fixed top strip: exam title, countdown, save indicator.
- Content area.
- Fixed bottom strip (secondary only): Previous / question N of M / Next / Flag.
- One visible escape hatch: "Having a problem? Raise your hand" — no navigation.

---

## §4 Cross-cutting UI contracts

### 4.1 Auth transport — cookie, not bearer (cloud only)

| Item | Value |
|---|---|
| Session cookie | `cbt_session` — **HttpOnly, never read it from JS** |
| CSRF cookie | `cbt_csrf` — JS-readable |
| CSRF header | `x-csrf-token` |
| Required on | every `POST`, `PUT`, `PATCH`, `DELETE` **while a session exists** |
| Value | the `csrf_token` from login or `GET /auth/me` (identical to the cookie) |

Setup: an API client wrapper reads `cbt_csrf`, attaches `x-csrf-token`, and sends `credentials: 'include'`. A missing or mismatched token is `403 FORBIDDEN` with detail "Invalid CSRF token" — this is **not** a session problem; do not redirect to login.

**School server is different.** The exam client and console use `Authorization: Bearer <token>`, no CSRF, no cookies.

### 4.2 Redirect rules

| Condition | UI action |
|---|---|
| `401` with `code: AUTH_REQUIRED` | Session gone. Redirect to sign-in, preserve intended path. |
| `401` with `code: INVALID_CREDENTIALS` | Form error. Do **not** redirect. |
| `401` with `code: TOTP_REQUIRED` / `TOTP_INVALID` | Stay on the 2FA step, show a code field. |
| `403` with `code: FORBIDDEN` | Authenticated but not permitted. Show a "You do not have access to this" panel. **Do not** redirect. |
| `403` with `code: LICENCE_EXPIRED` | Persistent banner: read-only mode. |
| `403` with `code: SCHOOL_REQUIRED` | The user has no school (a platform owner hitting a school route). Show a "switch school" message. |
| `423` `ACCOUNT_LOCKED` | Show `locked_until` as a countdown. |
| `429` `RATE_LIMITED` | "Too many attempts. Try again in a minute." |
| `5xx` / `INTERNAL` | Error panel with `request_id`. |

### 4.3 Error rendering contract

All cloud and school-server errors are `application/problem+json`:

```json
{
  "type": "...",
  "title": "Validation failed",
  "status": 422,
  "code": "VALIDATION_FAILED",
  "detail": "...",
  "errors": [{ "field": "new_password", "code": "TOO_SHORT", "message": "..." }],
  "request_id": "..."
}
```

Build one `ApiError` type and one `ErrorState` component. Rules:

- Switch on **`code`**, never on `title` or `status`.
- Prefer `errors[].message` for field errors, mapping `errors[].field` to the input.
- Three codes carry extra members the UI must render:
  - `ACCOUNT_LOCKED` → `locked_until` (ISO timestamp)
  - `OTP_INVALID` → `attempts_left` (number)
  - `CLOCK_SKEW` → `server_time`
- Always surface `request_id` in a collapsed "Technical details" area, for support.

### 4.4 Error code → UI copy

Use this to seed `messages/en.json`. Codes are stable; copy is editable.

| Code | HTTP | Suggested user-facing copy |
|---|---|---|
| `AUTH_REQUIRED` | 401 | Your session has ended. Please sign in again. |
| `INVALID_CREDENTIALS` | 401 | That email or password is not correct. |
| `TOTP_REQUIRED` | 401 | Enter the 6-digit code from your authenticator app. |
| `TOTP_INVALID` | 401 | That code is not valid. Check your app and try again. |
| `ACCOUNT_LOCKED` | 423 | Too many failed attempts. Try again after {locked_until}. |
| `RATE_LIMITED` | 429 | Too many attempts. Please wait a minute and try again. |
| `FORBIDDEN` | 403 | You do not have access to do that. |
| `LICENCE_EXPIRED` | 403 | This school's licence has expired. The account is read-only. |
| `SCHOOL_REQUIRED` | 403 | Your account is not linked to a school. |
| `NOT_FOUND` | 404 | We could not find that. |
| `CONFLICT` | 409 | That change conflicts with the current state. Refresh and try again. |
| `VALIDATION_FAILED` | 422 | Check the highlighted fields. |
| `TOO_SHORT` | — | Password must be at least 10 characters. |
| `TOO_LONG` | — | Password is too long. |
| `TOO_COMMON` | — | That password is too common. Choose something less guessable. |
| `EQUALS_IDENTIFIER` | — | Password must not be the same as your email or phone number. |
| `OTP_INVALID` | 400 | That code is not correct. {attempts_left} attempts left. |
| `OTP_LOCKED` | 429 | Too many wrong codes. Request a new one. |
| `GUARDIAN_MATCH_FOUND` | 409 | A guardian with these details already exists. |
| `EXAM_FROZEN` | 409 | This exam is frozen and cannot be changed. |
| `EXAM_NOT_PUBLISHABLE` | 422 | This exam is not ready to publish. |
| `INVITE_EXPIRED` | 410 | This invitation has expired. Ask the school for a new one. |
| `INVITE_USED` | 410 | This invitation has already been used. |
| `INVITE_REVOKED` | 410 | This invitation was cancelled. |
| `IMPORT_FILE_REJECTED` | 422 | We could not read that file. Check the template and try again. |
| `INVALID_GRADE_BANDS` | 400 | Grade bands must cover 0 to 100 with no gaps or overlaps. |
| `RESULTS_NOT_REVIEWED` | 409 | Some results have not been reviewed yet. |
| `ACTIVATION_CODE_INVALID` | 404 | That activation code is not recognised. |
| `ACTIVATION_CODE_USED` | 410 | That activation code has already been used. |
| `ACTIVATION_CODE_EXPIRED` | 410 | That activation code has expired. |
| `SYNC_PROTOCOL_UNSUPPORTED` | 426 | This server is too old to sync. Update it. |
| `DEVICE_REVOKED` | 403 | This school server has been revoked. Contact support. |
| `CODE_FORMAT_INVALID` | 422 | That code does not look right. Check it and type it again. |
| `CODE_NOT_FOUND` | 404 | We do not recognise that student code. |
| `CODE_REVOKED` | 403 | That student code has been cancelled. See the invigilator. |
| `KEY_INVALID` | 401 | That exam key is not correct. Check the board and try again. |
| `NOT_IN_SITTING` | 403 | You are not in a class with an exam running now. |
| `SITTING_NOT_OPEN` | 409 | This exam has not opened yet. Please wait. |
| `ALREADY_SUBMITTED` | 409 | You have already submitted this exam. |
| `SESSION_ACTIVE_ELSEWHERE` | 409 | Someone is already using this computer. Call the invigilator. |
| `SEAT_LOCKED` | 429 | Too many attempts on this computer. Wait a minute, then ask the invigilator. |
| `SESSION_CLOSED` | 409 | This exam has ended. |
| `CONSOLE_LOCKED` | 423 | Console locked. Try again in a few minutes. |

### 4.5 Shared formatting helpers

| Input | Rule |
|---|---|
| Timestamps | UTC from API → render `Africa/Lagos`, format `19 Oct 2026, 14:32` |
| Relative time | "2 minutes ago" for activity, always with absolute time in a `title` |
| Dates only | `19 Oct 2026` |
| Duration | `1h 45m`, and `45m` under an hour |
| Countdown | `mm:ss`, and `h:mm:ss` when over an hour |
| Percent | One decimal place, e.g. `72.5%` |
| Currency | **Integer kobo.** Never floats. `₦` prefix. (Phase 2 only.) |
| Student code | Uppercase, mono, visually grouped |
| Exam key | 6 digits, mono, letter-spaced |

---

## §5 Backend coverage map — what you can actually build

This is the most important table in the document. It maps every screen named in `CBT-01` §8 to its backend state **as the code stands today**.

Legend: **OK** = endpoint exists and works · **PARTIAL** = exists but incomplete or fragile · **BLOCKED** = no endpoint, cannot be built without backend work.

### 5.1 Platform Owner

| Screen | Status | Evidence |
|---|---|---|
| Schools list | **BLOCKED** | No controller. `School` is a CASL subject only. |
| School detail and licence | **BLOCKED** | No `schools` or `licences` module. |
| Server health list | **BLOCKED** | No endpoint. And by C1 the cloud never connects to a school, so this must be built from heartbeat data that is not stored. |
| Server detail | **BLOCKED** | Same. |
| Activation codes | **BLOCKED** | `SyncActivationService.issueCode()` exists but **no HTTP route exposes it** (`sync-activation.service.ts:74`). |

**Verdict: the entire Platform Owner portal is unbuildable today.** Do not promise it in a demo. See §9.

### 5.2 School Admin

| Screen | Status | Endpoint |
|---|---|---|
| Dashboard | **PARTIAL** | `GET /api/v1/dashboard/admin` — works, but **hardcodes `role: 'school_admin'`** and is reachable by teachers (gated only on `read Dashboard`). |
| Academic years and terms | **BLOCKED** | No endpoint. `term_id` is accepted by some result filters but "not yet modelled". |
| Levels and classes | OK | `GET/POST /api/v1/questions/levels`, `GET/POST /api/v1/exams/classes` |
| Subjects | OK | `GET/POST /api/v1/questions/subjects` |
| Teacher list and invite | **PARTIAL** | Invitations: `POST /api/v1/users/invitations`. But there is **no create-teacher endpoint** (only students and guardians can be created), and the whole `users` module registers **only when `DATABASE_URL` is set**. |
| Teacher assignments | **BLOCKED** | No endpoint. `ClassSubject` is a CASL subject only. |
| Students list and detail | **PARTIAL** | `GET /api/v1/users/students` — but see §7 D3 (reads `req.user`, which is never set) and D4 (conditional mount). |
| Student import | OK | `POST /api/v1/imports` (`kind=students`) → `202` + job id |
| Code sheets | **PARTIAL** | `POST /api/v1/users/students/:id/code` issues one code. **No A4 8-slip PDF endpoint exists.** |
| Guardians list and detail | **PARTIAL** | `GET /api/v1/users/guardians` — same D3/D4 caveats. |
| Guardian import | OK | `POST /api/v1/imports` (`kind=guardians`) |
| Invitations | **PARTIAL** | Full CRUD exists; resend/revoke/copy-link/print-slip are UI-only over `GET/POST/DELETE`. |
| Exams overview | OK | `GET /api/v1/exams` |
| Sittings calendar | **BROKEN** | The list routes are **shadowed by `:id`**. See §7 D6. |
| Pack status | OK | `GET /api/v1/exams/:id/packs`, `GET /api/v1/packs/:id`, `POST /api/v1/packs/validate` |
| Results awaiting review | OK | `GET /api/v1/results?status=draft` |
| Release results | OK | `POST /api/v1/results/release` (idempotent via `Idempotency-Key`) |
| Make-up sittings | OK | `POST /api/v1/exams/sittings` on an exam |
| Notifications log | OK | `GET /api/v1/notifications/log`, `GET /api/v1/notifications/usage` |
| Sync and server status | **BLOCKED** (cloud) | No cloud endpoint exposes sync/device status. The admin dashboard returns only `lastSyncedAt`. |
| Audit log | OK | `GET /api/v1/audit-logs` (cursor-paginated, no `total`) |
| Settings | OK | `GET/PATCH /api/v1/settings`, `GET/PUT /api/v1/grade-scale` |
| Consent | **BLOCKED** | No endpoint. |

### 5.3 Teacher

| Screen | Status | Endpoint |
|---|---|---|
| Dashboard | OK | `GET /api/v1/dashboard/teacher` |
| Question bank list | OK | `GET /api/v1/questions` (page/limit/sortBy/sortOrder + nested filter) |
| Question editor | OK | `POST/PUT /api/v1/questions`, plus `:id/approve`, `:id/retire`, `:id/version` |
| Import wizard | OK | `POST /api/v1/imports` → poll `GET /api/v1/imports/:id` → `GET /api/v1/imports/:id/rows` → `POST /api/v1/imports/:id/confirm` |
| Exam builder | OK | Exam CRUD + `POST /api/v1/exams/:id/questions` (+ `/bulk`, `/reorder`) |
| Exam preview | OK | `GET /api/v1/packs/:id` gives the manifest; `POST /api/v1/packs/validate` |
| Schedule sitting | OK | `POST /api/v1/exams/sittings`, `POST /api/v1/exams/:id/sittings/bulk` |
| Results by exam | OK | `GET /api/v1/results?exam_id=&class_id=`, `GET /api/v1/exams/:examId/result-report` |
| Result detail | OK | `GET /api/v1/results/:id` (includes per-answer breakdown and `correctAnswer`) |
| Question statistics | OK | `GET /api/v1/exams/:examId/stats` |
| Re-mark | OK | `POST /api/v1/exams/:examId/key-corrections` → preview → `/apply` |

**Teacher is the best-covered surface.** Note the `questions` controller has **no `@CheckAbilities`** (§7 D2), and `GET /api/v1/questions/assets` / `/import-jobs` are shadowed (§7 D6).

### 5.4 Invigilator console

| Screen | Status | Endpoint |
|---|---|---|
| PIN sign-in | OK | `POST /api/v1/console/login` → `{ token, expires_in }` |
| Overview and readiness | **PARTIAL** | `GET /api/v1/console/overview` returns **only** `{ school_name, open_sittings, in_progress_sessions, submitted_sessions }`. The mandated readiness checks (pack missing/unverified, roster incomplete, low disk, clock off, backup old, window passed) have **no endpoint**. |
| Sitting detail (key, seats, progress) | **BLOCKED** | No endpoint returns a seat list, a per-session status, `lastSeq`, `focusLostCount` or `lastSeenAt`. `ExamSessionService.getSessionStatus()` computes exactly this and is **wired to no route**. |
| Session actions (extra time, reset) | **BLOCKED** | No endpoint. Also the `reset` session status has **no code path that sets it**. |
| Sync and backup | OK | `GET /api/v1/sync/status`, `/progress`, `/conflicts`, `/retries`; console backup/restore routes. |
| Server health | OK | `GET /health`, `GET /health/details` (school server) |
| Import pack from file | **BLOCKED** | `PackImportService.importPack()` is called by sync only; **no HTTP route**. USB pack import (PRD US-8.6) is unbuildable. |

**Verdict:** the console API is **6 routes total** (`login`, `pin/change`, `pin/reset`, `overview`, `sittings/:id/open`, `sittings/:id/close`). The mandated console in `CBT-01` §8 and `CBT-Technical-Design` §8.5 is roughly three times that.

### 5.5 Student exam client

| Screen | Status | Endpoint |
|---|---|---|
| Code and key entry | OK | `GET /api/v1/exam/status`, `POST /api/v1/exam/login` |
| Instructions and start | OK | `POST /api/v1/exam/start` |
| Question screen (secondary) | OK | `GET /api/v1/exam/session`, `PUT /api/v1/exam/session/answers`, `POST /api/v1/exam/ping` |
| Question screen (primary) | OK | Same endpoints, different presentation |
| Review and submit | OK | `POST /api/v1/exam/session/submit` |
| Submitted confirmation | OK | Submit response `{ status, submitted_at, score \| null }` |
| Error and reconnect messages | OK | `POST /api/v1/exam/ping` answers even after close, so the client can learn the exam ended |

**Verdict:** the exam client is **fully backed** and is the best demo asset in the project.

### 5.6 Parent portal

| Screen | Status | Endpoint |
|---|---|---|
| Invite claim | **PARTIAL** | No self-serve claim endpoint. `POST /api/v1/users/invitations/:id/use` exists but is behind `AuthGuard` and the users module is conditional. |
| Sign in | **PARTIAL** | `POST /api/v1/auth/login` accepts an identifier; the *one-time code* path is the guardian email OTP, which requires an existing session. |
| Reset password | OK | `POST /api/v1/auth/password/forgot` → `/reset` |
| Children and switcher | OK | `GET /api/v1/parent/children` |
| Result list for a child | OK | `GET /api/v1/parent/children/:studentId/results` |
| Result detail | OK | `GET /api/v1/parent/children/:studentId/results/:resultId` |
| Trends | OK | `GET /api/v1/parent/children/:studentId/trends` |
| Account and notifications | OK | `GET/PATCH /api/v1/parent/me`, `GET /api/v1/parent/notifications`, `POST /api/v1/parent/notifications/:id/read`, `POST /api/v1/parent/me/email/otp`, `/verify` |

**Parent portal is well covered** apart from first-time claim and its sign-in method.

### 5.7 Coverage summary

| Surface | Screens | Buildable now | Blocked |
|---|---|---|---|
| Exam client | 7 | 7 | 0 |
| Parent portal | 8 | 6 | 0 (2 partial) |
| Teacher portal | 11 | 11 | 0 |
| Admin portal | 22 | 15 | 4 |
| Invigilator console | 7 | 2 | 4 |
| Platform owner | 5 | 0 | 5 |

---

## §6 Screen specifications

Format: **Purpose · Roles · Route · Data · States · Interactions · Acceptance.**

### 6.1 Cloud — Auth (all roles)

#### 6.1.1 Sign in — MANDATED (`CBT-04` M2)

- **Route:** `/sign-in`
- **Data:** `POST /api/v1/auth/login` — body `{ identifier, password, totp? }` → `{ user: { id, role, full_name, school?, must_change_password }, csrf_token }`
- **States:** idle · submitting · invalid credentials · TOTP required (second step) · account locked (`423` + `locked_until` countdown) · rate limited (`429`) · suspended (returns `401 INVALID_CREDENTIALS` — intentionally indistinguishable)
- **Interactions:**
  - Single `identifier` field labelled "Email or phone number".
  - On `401 TOTP_REQUIRED`, reveal a 6-digit code field in place; also accept an `XXXXX-XXXXX` recovery code.
  - Password field has a show/hide toggle.
  - "Forgot password?" → `/forgot-password`.
  - On success: load `GET /auth/me`, then route by `role` and redirect to the intended path if one was stored.
  - If `must_change_password`, go to `/account/password` and do not allow other navigation.
- **Acceptance:** wrong password shows a field-level error and does not clear the identifier. Five failures shows the lock countdown.

#### 6.1.2 Forgot password — MANDATED (`CBT-04` M3)

- **Route:** `/forgot-password`
- **Data:** `POST /api/v1/auth/password/forgot` — body `{ identifier }` → `202 { challenge_id }`. **Always** `202`, even for unknown accounts.
- **States:** idle · submitting · code-sent · resend-cooldown (60 s)
- **Interactions:** always show "If that account exists, we have sent a code." Never reveal whether the account exists. Resend button disabled with a 60 s countdown.

#### 6.1.3 Reset password — MANDATED (`CBT-04` M3)

- **Route:** `/reset-password` (carries `challenge_id`)
- **Data:** `POST /api/v1/auth/password/reset` — `{ challenge_id, code (6), new_password }` → `204`
- **States:** idle · submitting · wrong code (show `attempts_left`) · locked (`429 OTP_LOCKED`) · policy violation (`422` with `errors[]`)
- **Interactions:** live password policy checklist driven by `TOO_SHORT` / `TOO_COMMON` / `EQUALS_IDENTIFIER`. On success, route to sign-in with a success banner.

#### 6.1.4 Account — password + 2FA — MANDATED (`CBT-04` M2)

- **Route:** `/account`, `/account/password`, `/account/2fa`, `/account/sessions`
- **Data:** `POST /auth/password/change`, `POST /auth/2fa/{setup,enable,disable}`, `GET /auth/sessions`, `DELETE /auth/sessions/:id`
- **States:** 2FA not set up · setup in progress (QR + secret) · enabled · recovery codes shown once · disable confirmation
- **Interactions:**
  - Change password: `current_password` + `new_password`; warn that **all other sessions are revoked**.
  - 2FA setup: render `otpauth_uri` as a QR (bundled QR renderer — no remote image service, per C2), show `secret` as selectable mono text, then require a code to enable.
  - On enable, show **all 10 recovery codes once** with copy and download. There is no way to retrieve them later.
  - Disable requires password **and** a code. Hide this entirely for `platform_owner` (returns `403`).
  - Sessions list: device, IP, created, last seen, current. Revoke others with a confirm.
- **Acceptance:** recovery codes are never re-displayed after leaving the page.

#### 6.1.5 Signed-in shell — MANDATED (`CBT-04` M2)

Role-scoped nav placeholders. `GET /auth/me` provides `user.school` (absent for owner) and `licence.state`. When `licence.state === 'read_only'`, show a persistent banner and disable all mutating actions.

---

### 6.2 Cloud — Admin

#### 6.2.1 Dashboard — MANDATED

- **Route:** `/dashboard`
- **Data:** `GET /api/v1/dashboard/admin` → `{ role, results: { awaitingReview, awaitingRelease, released }, sittings: { total, upcoming, completed }, pendingInvitations, activeImports, lastSyncedAt, exams: [{ id, title, subject, classes }] }`
- **States:** loading (skeletons) · empty (new school: "No exams yet" + create CTA) · error · stale-sync
- **Interactions:** four `StatTile`s; an "Exams" table; `lastSyncedAt` rendered as "Last synced 2 hours ago" with an absolute time in the tooltip (PRD US-15.2). Clicking a stat deep-links into the filtered list.
- **Caveat:** this endpoint **hardcodes `role: 'school_admin'`** and is reachable by teachers (§7 D7). Use `/api/v1/dashboard/teacher` for teachers instead.

#### 6.2.2 Students list and detail — MANDATED

- **Route:** `/students`, `/students/:id`
- **Data:** `GET /api/v1/users/students` (bare array — **no pagination**), `GET /api/v1/users/students/:id`, `PUT`, `DELETE`, `POST /students/:id/code`, `GET /students/:id/code`, `GET /students/:id/code/history`, `DELETE /student-codes/:id`, `GET /students/:studentId/guardians`
- **Fields:** `{ id, schoolId, admissionNo, firstName, lastName, otherNames?, gender?, dateOfBirth?, photoAssetId?, status, metadata, createdAt, updatedAt }`
- **States:** loading · empty · filtered-empty · error · code-active / code-none / code-revoked
- **Interactions:** search + filter (client-side, since the API returns everything). Row → detail. Detail tabs: Profile · Guardians · Codes. Code actions: issue, revoke (requires a `reason`), view history. Guardian linking via `POST /users/guardians/:guardianId/students/:studentId` with `relationship`, `canViewResults`, `canPayFees`.
- **Blocked sub-feature:** "Code sheets" (A4, 8 slips/page, name + class + code + school name + instructions) has **no endpoint**. The UI can list codes and offer browser print with `@media print` styles, but there is no server-rendered PDF.
- **Caveats:** §7 D3 and D4. Build a graceful `ErrorState` and verify this screen against a running API with `DATABASE_URL` set before demoing.

#### 6.2.3 Guardians — MANDATED

- **Route:** `/guardians`, `/guardians/:id`
- **Data:** `GET/POST /api/v1/users/guardians`, `DELETE /guardians/:id`, `GET /guardians/:guardianId/students`, `POST/DELETE /guardians/:guardianId/students/:studentId`
- **Fields:** `{ id, schoolId, userId?, fullName, email?, phoneE164?, relationship?, createdAt, updatedAt }`
- **Interactions:** create shows a **duplicate warning** when the API returns `409 GUARDIAN_MATCH_FOUND`, offering "link to the existing guardian" rather than creating a second record. This is the "several children" case the docs call out. Show linked children with per-link `canViewResults` / `canPayFees` toggles.

#### 6.2.4 Invitations — MANDATED (`CBT-04` M3)

- **Route:** `/invitations`
- **Data:** `POST /api/v1/users/invitations` (`{ kind: 'staff'|'guardian'|'password_reset', channel, sentTo, guardianId?, expiresAt? }`, returns the record plus a runtime `token`), `GET /invitations`, `POST /invitations/:id/use`, `DELETE /invitations/:id`
- **Fields:** `{ id, kind, userId?, guardianId?, tokenHash, channel, sentTo?, status, expiresAt, createdBy?, usedAt?, createdAt }`
- **States:** pending · sent · used · expired · revoked · failed
- **Interactions:** the plaintext `token` is returned **only** at creation. Build the copy-link and printed-slip actions to fire immediately, from that response — never from the list. Actions per row: copy link, print slip, resend, revoke. Bulk "resend to all pending" (PRD US-2.7).
- **Note:** the claim link this generates points at a public claim route that **has no backend endpoint yet** (§5.6). For a demo, the teacher/admin side works; the claim side needs faking.

#### 6.2.5 Levels, classes, subjects — MANDATED

- **Route:** `/academic/levels`, `/academic/classes`, `/academic/subjects`
- **Data:** `GET/POST/PUT/DELETE /api/v1/questions/levels` (`{ name, section?, sortOrder }`), `/api/v1/exams/classes` (`{ name, levelName?, section }`), `/api/v1/questions/subjects` (`{ name, code?, section? }`)
- **Interactions:** plain CRUD tables. `section` is an enum: `nursery | primary | secondary` for classes and levels, `primary | secondary | both` for subjects. Levels sort by `sortOrder`, other lists alphabetically.
- **Blocked:** "Academic years and terms" has no endpoint. Omit it, or ship a read-only stub with an explicit "coming soon" state.

#### 6.2.6 Exams overview — MANDATED

- **Route:** `/exams`, `/exams/:id`
- **Data:** `GET /api/v1/exams`, `GET /api/v1/exams/:id`, `PUT`, `DELETE`, `POST /exams/:id/duplicate`
- **Fields:** `{ id, title, subjectId, kind, durationMin, shuffleQuestions, shuffleOptions, negativeMarking, showScoreToStudent, passMarkPct?, instructions?, status: 'draft'|'ready'|'published'|'archived', frozenAt?, createdBy, createdAt, updatedAt }`
- **States:** draft · ready · published (*frozen* — edits are rejected with `409`) · archived
- **Interactions:** when `frozenAt` is set or status is `published`/`archived`, switch the editor to read-only **and** handle the `409 EXAM_FROZEN` that the backend will return regardless (C15). Status pill with text label. Duplicate is the escape hatch for editing a published exam.

#### 6.2.7 Exam builder — MANDATED (`CBT-04` M6)

- **Route:** `/exams/:id/build`
- **Data:** `GET/POST/DELETE /api/v1/exams/:id/questions`, `POST /exams/:id/questions/bulk`, `PUT /exams/:id/questions/reorder`
- **Interactions:** two panes — the exam paper (ordered, drag to reorder → `PUT .../reorder` with `{ questionPositions: [{ questionId, position }] }`) and a question picker.
- **Critical:** `POST /exams/:id/questions/bulk` only implements `method: 'individual'`. `filter`, `random` and `import` all return `409 ConflictException`. Ship the picker as individual multi-select only; disable the other modes with a tooltip.
- **Caveat:** the `:id/questions` GET returns `[{ questionId, position, marksOverride? }]` — it does **not** include question bodies. You must join against the question bank client-side.

#### 6.2.8 Publish + Pack status — MANDATED

- **Route:** `/exams/:id/publish`, `/exams/:id/packs`
- **Data:** `POST /api/v1/exams/:id/publish` → `ExamPackDomainRecord { id, examId, version, keyVersion, manifest, storageKey, sizeBytes, sha256, signature, createdAt }`; `GET /exams/:id/packs`; `GET /packs/:id`; `GET /packs/:id/download` (`.cbtpack` stream); `POST /packs/validate` (`{ packId }` or `{ packBase64, packKeyBase64 }`) → `{ ok, failures: [{ code, message }], manifest? }`
- **States:** not published · building · published (v N) · validation failed
- **Interactions:** show the manifest summary (title, subject, `question_count`, `total_marks`, `duration_min`, `key_version`, `built_at`). A "Validate" button surfaces `failures[]` verbatim. Download streams the pack.
- **Errors to render:** `409` "Exam has no questions to publish"; `409` when any question has no usable key. Both are common and must read as actionable text, not a raw 409.
- **Failure codes from `packs/validate`:** `PACK_NOT_ZIP`, `MANIFEST_MISSING`, `MANIFEST_INVALID`, `FORMAT_VERSION_UNKNOWN`, `SIGNATURE_MISSING`, `SIGNATURE_INVALID`, `FILE_MISSING`, `FILE_HASH_MISMATCH`, `SCHOOL_MISMATCH`, `KEYS_DECRYPT_FAILED`, `KEYS_INCOMPLETE`.

#### 6.2.9 Sittings calendar — MANDATED (BROKEN — read §7 D6)

- **Route:** `/sittings`
- **Data:** `GET /api/v1/exams/sittings/upcoming|active|past` — **all three are shadowed and unreachable**. `GET /api/v1/exams/sittings` is also shadowed.
- **Workaround for the demo:** `GET /api/v1/exams/:id/sittings` and `GET /api/v1/exams/classes/:classId/sittings` are **not** shadowed and do work. Build the calendar by fetching exams first, then per-exam sittings, and assembling client-side. Or fix the route order (§7 D6) — this is a two-line backend change and I recommend doing it.
- **Data shape:** `{ id, schoolId, examId, classId, windowStart, windowEnd, extraTimeMin, status: 'scheduled'|'open'|'closed'|'cancelled', examKeyHash?, openedAt?, closedAt?, closedBy?, createdAt }`
- **Interactions:** month/week grid. Create via `POST /api/v1/exams/sittings` (single) or `POST /api/v1/exams/:id/sittings/bulk` (`{ classIds[], windowStart, windowEnd, extraTimeMin }`) — bulk is the "one exam, many classes" flow. Actions: open, close, cancel with reason, edit window/extra time.
- **Overlap warning** (PRD US-7.4): two sittings for the same class whose windows overlap. Compute client-side.
- **Note:** `examKeyHash` is a hash — the console generates and displays the key. Do not try to display it here.

#### 6.2.10 Results, review and release — MANDATED (`CBT-04` M7)

- **Route:** `/results`, `/results/:id`, `/results/review`, `/results/release`
- **Data:**
  - `GET /api/v1/results?exam_id=&class_id=&status=&student_id=&cursor=&limit=` → `{ data: ResultListItem[], next_cursor, last_synced_at }`
  - `GET /api/v1/results/:id` → `ResultDetail` (adds `submissionId, submittedAt, submitReason, focusLostCount, extraSeconds, answers[]`)
  - `POST /api/v1/results/review` → `{ reviewed, skipped }`
  - `POST /api/v1/results/release` → `{ released, notificationsQueued }` (requires `Idempotency-Key`)
  - `POST /api/v1/results/withdraw` → `{ withdrawn }`
  - `POST /api/v1/results/:id/answers/:questionId/marks` → `{ marks, comment? }` → recomputed `ResultDetail`
- **Result status machine:** `draft → reviewed → released`, any → `withdrawn` (terminal). This is the spine of the UI.

| Status | Available actions |
|---|---|
| `draft` | Review, Manual mark, Withdraw |
| `reviewed` | Release, Withdraw |
| `released` | Withdraw |
| `withdrawn` | *(none — terminal)* |

- **States:** loading · empty · filtered-empty · error · partial (some rows ineligible)
- **Interactions:**
  - Bulk select with a filter bar. The primary flow is "filter to draft → Review all → filter to reviewed → Release all".
  - **Release must show a pre-flight summary** before confirming: how many will be released, how many are not yet reviewed, and whether notifications will be queued.
  - On `409 RESULTS_NOT_REVIEWED`, the response carries an `unreviewed` count — offer "review them now".
  - `notificationsQueued` in the response is the only signal that parents were told. Surface it.
  - Withdraw requires a reason (optional in the API, mandatory in the UI).
  - Release permission depends on `release_policy === 'class_teacher'`; a teacher attempting it gets `403 RELEASE_FORBIDDEN`. Hide the action for teachers unless the setting allows it, and handle the 403 anyway.
- **Acceptance:** releasing a mixed selection never partially succeeds silently.

#### 6.2.11 Result detail — MANDATED

- **Route:** `/results/:id`
- **Data:** `ResultDetail` — includes `answers: [{ questionId, answer, marks, maxMarks, flagged, correct, correctAnswer }]`
- **Interactions:** header with student, exam, score, percent, grade, status, `submitReason`, `focusLostCount`, `extraSeconds`. Per-question table with correct/incorrect, the student's answer and the correct answer. An "Integrity" strip showing `focusLostCount` and `submitReason` — `time_up` and `window_closed` mean the session was ended by the server, not the student, and that must be legible.
- **Manual marking:** for `essay` questions, `marks` is always `0` until a human sets it (§7 D8). `400 MARKS_OUT_OF_RANGE` if above the question max — validate in the UI first.
- **This screen shows `correctAnswer`.** It is admin/teacher-only and must never be reachable from a parent or student context.

#### 6.2.12 Reports and exports — MANDATED

- **Route:** `/reports`, `/reports/exam/:examId`
- **Data:** `GET /api/v1/exams/:examId/result-report?class_id=`, `GET /api/v1/exams/:examId/results.{xlsx,csv,pdf}?class_id=`, `GET /api/v1/students/:studentId/result-report`, `GET /api/v1/students/:studentId/results.pdf`, `GET /api/v1/exports/:file` where file is `<name>.<ext>`, `name ∈ {students, guardians, invitations, notifications, audit}` and `ext ∈ {csv, xlsx}`
- **PRD §9 report list:** class results sheet, student result history, question statistics, student code sheet, invitations/activation status, sitting attendance, notification delivery log, audit log, server health summary.
- **Blocked:** `attendance` is a documented export name that returns `404`. `PDF` for class results exists; **the code sheet PDF does not**.
- **Interactions:** downloads are direct `GET`s. Cloud downloads are **cookie-authenticated**, so a plain `<a href>` works; do not try to stream through `fetch` and re-blob.

#### 6.2.13 Question statistics — MANDATED

- **Route:** `/exams/:examId/stats`
- **Data:** `GET /api/v1/exams/:examId/stats?class_id=` → `{ aggregate: { count, averagePercent, highestPercent, lowestPercent, medianPercent, stdDev, passRate, gradeDistribution }, perQuestion: [{ questionId, attempted, correct, percentCorrect, optionCounts }] }`
- **Interactions:** aggregate tiles + a grade distribution bar chart. Per-question table sorted by `percentCorrect` ascending — the worst questions first, which is the pedagogical point. Option counts as a small horizontal bar per option.
- **Also available:** `GET /api/v1/analytics/classes/:classId/exams/:examId/stats` and `GET /api/v1/analytics/exams/:examId/anomalies` (types: `score_mismatch`, `blank_paper`, `focus_loss`, `too_hard`, `too_easy`, `outlier_low`, `outlier_high`; severity `info|warning|critical`). Anomalies are a strong demo moment — render as a warning panel with plain-language descriptions.

#### 6.2.14 Re-mark (key correction) — MANDATED

- **Route:** `/exams/:examId/re-mark`
- **Data:** `POST /api/v1/exams/:examId/key-corrections` → `{ run, changes: [{ student_id, old_score, new_score }] }`; `GET /exams/:examId/key-corrections/:runId`; `POST .../apply`; `POST .../cancel`
- **States:** previewed · applied · cancelled
- **Interactions:** a two-step wizard, and the preview step is the whole point — show a diff table of affected students with `old_score → new_score`. Apply requires `Idempotency-Key`. Apply is **long-running** (it re-marks every submission and rebuilds the pack), so show progress affordance and expect `packBuilt: false` as a *successful* outcome with a warning. After apply, guardians are notified unless `notify_on_remark` is off; the response reports `notificationsQueued`.
- **Acceptance:** the preview never mutates anything. Applying the same run twice is idempotent.

#### 6.2.15 Import wizard — MANDATED (`CBT-04` M4/M5)

- **Route:** `/imports`, `/imports/new`, `/imports/:id`
- **Data:** `GET /api/v1/imports/templates/:file` (`:file` = `<kind>.<format>`), `POST /api/v1/imports` (multipart: file + `kind` + optional `subject_id`, `level_id`) → **`202 { id, status: 'queued' }`**, `GET /api/v1/imports`, `GET /imports/:id`, `GET /imports/:id/rows?status=&cursor=&limit=`, `PATCH /imports/:id/rows/:rowId` (`{ parsed }`), `POST /imports/:id/rows/:rowId/skip`, `POST /imports/:id/confirm`, `GET /imports/:id/report.csv`, `DELETE /imports/:id`
- **Import state machine:** `queued → parsing → parsed` (or `failed`) → `completed` (on confirm) / `cancelled` (on delete). Row statuses: `ok`, `warning`, `error`, `skipped`, `imported`.
- **Interactions:** three steps — Upload (pick kind + file, download the template), Preview (paginated row table, colour **and** text per status, inline edit of `parsed`, skip a row, "fix all errors" affordance), Confirm (`{ created, skipped, fixed, report_url }`).
- **Limits to show in the UI:** file ≤ 10 MB; questions ≤ 200 rows; students/guardians/teachers ≤ 5000 rows; `.docx` only for `questions`.
- **Errors:** `400 IMPORT_FILE_REJECTED` ("We could not read that file"), `409 IMPORT_ALREADY_CONFIRMED`.
- **Accepted formats:** questions `xlsx|csv|docx`; students/guardians/teachers `xlsx|csv`.
- **Acceptance:** a row with an error can be fixed inline without re-uploading.

#### 6.2.16 Notifications log — MANDATED

- **Route:** `/notifications`
- **Data:** `GET /api/v1/notifications/log?status=&channel=` → `{ data: NotificationRecord[] }`; `POST /api/v1/notifications/:id/retry`; `GET /api/v1/notifications/usage` → `{ paidMessages, cap }`
- **Fields:** `{ id, userId, guardianId, studentId, resultId, channel: 'email'|'sms'|'whatsapp'|'in_app', template, payload, status: 'queued'|'sent'|'failed', attempts, error, sentAt, readAt, createdAt }`
- **Interactions:** filter by status and channel; retry a failed row. A usage meter for paid channels against `cap` — this is a cost control the school admin cares about, so give it prominence. Note the controller exposes **only** `status` and `channel` filters, though the repository supports more.

#### 6.2.17 Audit log — MANDATED

- **Route:** `/audit-log`
- **Data:** `GET /api/v1/audit-logs?actor_id=&action=&entity=&from=&to=&cursor=&limit=` → `{ data, next_cursor }` (no `total`)
- **Fields:** `{ id, schoolId, actorUserId, actorRole, action, outcome: 'success'|'failure', entityType, entityId, ip, userAgent, requestId, detail, at }`
- **Interactions:** infinite scroll (cursor, not pages). Filters: actor, action, entity, date range. `outcome: 'failure'` rows styled with `--danger`. Read-only by design.

#### 6.2.18 Settings — MANDATED

- **Route:** `/settings`, `/settings/grades`
- **Data:** `GET/PATCH /api/v1/settings`; `GET/PUT /api/v1/grade-scale`
- **Settings shape:** `{ release_policy: 'admin_only'|'class_teacher', require_question_approval, notify_on_remark, paid_channels_enabled: { sms, whatsapp }, paid_message_monthly_cap, strict_seats, retention: { results_years_after_leaving, sessions_months }, invite_expiry_days: { staff, guardian }, exam_key_digits }`
- **Interactions:** grouped form with save-per-section. `release_policy` is high-impact — explain that `class_teacher` lets class teachers release results. `strict_seats` changes invigilator behaviour.
- **Grade scale:** a band editor. Validation is strict — bands must cover **0 to 100 with no gaps and no overlaps**, else `400 INVALID_GRADE_BANDS`. Show a live coverage bar so the user can see the gap before saving. `GET` auto-creates the default A–F scale on first use.
- **Note:** `platform_owner` is **blocked** here (no `Setting` ability) and non-school users get `403 SCHOOL_REQUIRED`.

---

### 6.3 Cloud — Teacher

#### 6.3.1 Dashboard — MANDATED

- **Route:** `/dashboard`
- **Data:** `GET /api/v1/dashboard/teacher` → `DashboardData` scoped to exams the teacher created.
- **Note:** use this, **not** `/dashboard/admin`.

#### 6.3.2 Question bank list — MANDATED

- **Route:** `/questions`
- **Data:** `GET /api/v1/questions?page=&limit=&sortBy=&sortOrder=&filter[subjectId]=&filter[levelId]=&filter[type]=&filter[difficulty]=&filter[topic]=&filter[tags]=&filter[status]=&filter[createdBy]=&filter[search]=` → `{ questions: QuestionDomainRecord[], total }`
- **Fields:** `{ id, subjectId, levelId?, type, stem, explanation?, marks, difficulty?, topic?, tags[], fillAnswers?, matchingPairs?, correctOrder?, status: 'draft'|'approved'|'retired', supersedesId?, version, usageCount, createdBy, approvedBy?, approvedAt?, createdAt, updatedAt, importRowId? }`
- **Question types (7):** `single_choice`, `multi_choice`, `true_false`, `fill_blank`, `essay`, `matching`, `ordering`.
- **Interactions:** server-side pagination (`page`/`limit`, default 20, max 100). Filter chips + search. Bulk actions via `/questions/bulk/*`: create, update, approve, retire, tag (`{ questionIds, tags, operation: 'add'|'remove'|'replace' }`).
- **Note:** `GET /api/v1/questions/assets` and `/import-jobs` are **shadowed** (§7 D6). Do not build list screens on them.

#### 6.3.3 Question editor — MANDATED

- **Route:** `/questions/new`, `/questions/:id`
- **Data:** `POST/PUT /api/v1/questions`; `POST /questions/:id/approve`, `/retire`, `/version`; assets via `POST/DELETE /questions/questions/:questionId/assets`
- **Interactions:** the editor must change shape by `type`:
  - `single_choice` / `true_false` → one correct option
  - `multi_choice` → two or more correct options
  - `fill_blank` → `fillAnswers[]` + a case-sensitivity toggle
  - `essay` → no key. **Warn the author explicitly** that essay answers are always scored 0 automatically and need manual marking (§7 D8).
  - `matching` → `matchingPairs[]` (left/right)
  - `ordering` → `correctOrder[]`
- **Status flow:** `draft → approved → retired`. Versioning only works from `approved` (`409` otherwise) — disable the button in other states.
- **Acceptance:** the editor cannot save a choice question without a correct answer if the exam is to be publishable.

#### 6.3.4 Import wizard — see §6.2.15 (shared component)

#### 6.3.5 Exam builder, preview, sittings, results — see §6.2.6, §6.2.7, §6.2.8, §6.2.9, §6.2.10

Reuse the admin components with teacher-scoped permissions.

#### 6.3.6 Preview as student — MANDATED (`CBT-04` M5)

- **Route:** `/exams/:id/preview`
- **Data:** `GET /api/v1/packs/:id` for the manifest and question order.
- **Interactions:** render the questions with the exam's real shuffle settings applied, in exam-client visual style. **Never render a correct answer** (C13) — but a teacher preview may show a separate "answer key" panel alongside, since teachers already see keys in the result detail. Keep the two visually distinct so nobody confuses preview mode for exam mode.

---

### 6.4 Cloud — Parent (mobile-first)

#### 6.4.1 Children and switcher — MANDATED

- **Route:** `/children`
- **Data:** `GET /api/v1/parent/children` → `{ data: [{ studentId, fullName, className, photoUrl, resultsVisible, latestResultAt }] }`
- **Interactions:** if a guardian has one child, land directly on that child. If more than one, show cards and a **persistent child switcher** (PRD US-12.2 — "always visible"). Record the selection in the URL so it is shareable and survives refresh.
- **Critical state:** `resultsVisible: false` means the school has restricted this link. Show an explicit, non-blaming message ("The school has not shared results for this child with you. Contact the school office.") and hide results affordances. Do not show an empty list that looks like a bug.

#### 6.4.2 Result list — MANDATED

- **Route:** `/children/:studentId/results`
- **Data:** `GET /api/v1/parent/children/:studentId/results?subject_id=&term_id=`
- **Fields:** `{ resultId, examTitle, subject, date, score, maxScore, percent, grade, classAveragePercent, updated, status: 'released' }`
- **States:** loading (SSR skeleton) · empty ("No results have been released yet") · restricted (`resultsVisible: false`) · error
- **Interactions:** mobile cards, not a wide table. Show `percent` large, `grade`, and a `classAveragePercent` comparison — the docs call out that parents should "trust the numbers", so context beats a bare score. Results with `updated: true` get an "Updated" pill (PRD US-12.3).
- **Only `released` results ever appear.** Non-released results are filtered server-side and detail returns `404` — do not build UI for states you cannot receive.
- **`term_id` is accepted but does nothing yet** — do not ship a term filter as if it works.

#### 6.4.3 Result detail — MANDATED

- **Route:** `/children/:studentId/results/:resultId`
- **Data:** `ParentResultView` **or** `{ status: 'under_review' }`
- **Critically withheld from parents:** per-answer breakdown, `teacherComment`, `submissionId`, `revision`, reviewer/releaser metadata, key version. Parents get a summary view. Do not attempt to render a question-by-question breakdown here.
- **States:** normal · `{ status: 'under_review' }` (the result was withdrawn after release — PRD US-12.7) · `resultsVisible: false` → `404 RESULT_NOT_FOUND`
- **Interactions:** summary card (score, max, percent, grade, subject, date, class average), and a "what this means" explainer. The `under_review` state needs its own calm copy, not an error.

#### 6.4.4 Trends — MANDATED

- **Route:** `/children/:studentId/trends`
- **Data:** `GET /api/v1/parent/children/:studentId/trends` → `{ subjects: [{ subjectId, subjectName, latestPercent, averagePercent, direction: 'up'|'down'|'flat', points: [{ examId, date, percent }] }], overall: { averagePercent, latestPercent, direction } }`
- **Interactions:** per-subject sparkline + direction arrow with a text label (C8: never colour alone). Overall summary at the top.
- **States:** no points → "Not enough results to show a trend yet." `resultsVisible: false` → empty `{ subjects: [], overall: { averagePercent: 0, latestPercent: null, direction: 'flat' } }`, which must render as the restricted message, not a broken chart.

#### 6.4.5 Account and notifications — MANDATED

- **Route:** `/account`, `/account/notifications`
- **Data:** `GET/PATCH /api/v1/parent/me` (`{ notification_prefs: { email, sms, whatsapp, inApp } }`), `GET /api/v1/parent/notifications`, `POST /parent/notifications/:id/read`, `POST /parent/me/email/otp` → `{ challengeId, email, expiresAt }`, `POST /parent/me/email/verify` (`{ challenge_id, code, email }`)
- **Interactions:** channel toggles with **cost honesty** — SMS and WhatsApp are paid (`paid_channels_enabled`, `paid_message_monthly_cap`). "Add email" is a two-step OTP flow. Resend is throttled at 60 s (`429 EMAIL_OTP_THROTTLED`). OTP errors are `OTP_INVALID`, `OTP_CONSUMED`, `OTP_EXPIRED`, `OTP_LOCKED`.
- **Parent session lasts 30 days and slides** — do not build aggressive re-auth prompts for parents.

---

### 6.5 School server — First-run setup (MANDATED, `CBT-04` M9/M12)

- **Route:** `/setup`
- **Status:** **partially built.** `apps/school-server/public/setup.html`, `setup.css` and `setup.js` exist and `GET /setup` serves them. Treat this as an existing screen to polish, not to build from scratch.
- **Data:** `GET /api/v1/setup/status` → `{ setup_complete, activated, console_pin_set, school: { id, name } | null, second_backup_path, cloud_url, server, setup_completed_at }`
- **Steps (each its own panel):**
  1. **School name** — `POST /api/v1/setup/school` `{ name }`
  2. **Activation code** — `POST /api/v1/setup/activate` `{ activation_code, device_name?, cloud_url? }`. Show progress; the server calls out to the cloud. Map failures: `ACTIVATION_CODE_INVALID`, `ACTIVATION_CODE_USED`, `ACTIVATION_CODE_EXPIRED`.
  3. **Console PIN** — `POST /api/v1/setup/console-pin` `{ pin }` (6 digits). Only settable while no PIN exists, else `409`.
  4. **Backup path** — `POST /api/v1/setup/backup-path` `{ path }`. Must be writable, else `422`. Show the actual error.
  5. **Lab shortcut** — `GET /api/v1/setup/lab-shortcut[.url|.bat]`. Offer both downloads.
- **Extras:** `setup_complete = activated && console_pin_set`. Show a completion screen with a QR code pointing at the exam client URL and the lab shortcut download (`CBT-Technical-Design` §7 step 6).
- **Acceptance:** if the server is already activated, the activation panel must not be reachable (`409`).

---

### 6.6 School server — Invigilator console (MANDATED)

**Served at `/console`. This page does not exist** — only `admin.html` (an unrelated static page) and `setup.*` are in `public/`. The API is 6 routes. Expect to build the frontend against a thin API and to fake the rest (see §8).

#### 6.6.1 PIN sign-in — MANDATED

- **Route:** `/console`
- **Data:** `POST /api/v1/console/login` `{ pin (6 digits), label? }` → `{ token, expires_in: 28800 }`
- **States:** idle · submitting · wrong PIN · locked (`423 CONSOLE_LOCKED`, retry-after in `detail`) · not configured (`409 "Console PIN is not configured"` → link to `/setup`)
- **Interactions:** a large 6-digit PIN pad. Store the token for the console session. Note `label` is accepted but **unused by the service** — do not build UI around it.
- **Accessibility:** must be operable with a numeric keypad and by touch.

#### 6.6.2 Overview and readiness — MANDATED (PARTIAL)

- **Route:** `/console/overview`
- **Data:** `GET /api/v1/console/overview` → `{ school_name, open_sittings, in_progress_sessions, submitted_sessions }`
- **States:** ready · `open_sittings: 0` ("No sitting open") · error
- **Blocked:** the mandated readiness check (`CBT-04` M11 acceptance) requires six specific checks — pack missing, pack unverified, roster incomplete, low disk, clock off, backup old — each with **plain-English text and an action**. No endpoint provides them. Real inputs exist elsewhere (`GET /health` for disk/backup/clock, `GET /api/v1/sync/status` for roster/outbox), so a read-only readiness panel can be **assembled client-side from `/health` and `/sync/status`**. That is the recommended demo approach.
- **Acceptance (when built):** a failing check shows what is wrong and what to do, in plain words.

#### 6.6.3 Sitting detail: key, seats, progress — MANDATED (BLOCKED)

- **Route:** `/console/sittings/:id`
- **Data available:** `GET /api/v1/console/overview` (aggregate counts only).
- **Data required by the docs and not available:** seat list, per-student status (`not started` / `in progress` with last-saved time / `submitted` / `offline >30s`), `focusLostCount`, `lastSeenAt`, `lastSeq`. `ExamSessionService.getSessionStatus()` computes exactly this and is wired to **no route** (§7 D5).
- **Interactions required by the docs:**
  - Open a sitting: `POST /api/v1/console/sittings/:id/open`. Then display the freshly generated 6-digit exam key **large enough to read from the back of the room** (C7 — `display` type token, high contrast, ideally full-width). This is the single most visible moment of the whole console; make it the hero.
  - Close a sitting: `POST /api/v1/console/sittings/:id/close`, preceded by a confirmation showing **how many sessions are still in progress** (PRD US-9.7). The overview counts give you that number.
  - Blocked from the docs: assign seats (US-9.4), extra time (US-9.5), reset a session (US-9.6), move a student to another PC (US-9.8). None have endpoints.
- **Demo approach:** open → show key → show aggregate counts → close. That is the honest, working subset.

#### 6.6.4 Sync and backup — MANDATED

- **Route:** `/console/sync`
- **Data:** `GET /api/v1/sync/status` → `{ status, last_sync, pending_events, school_id, progress }`; also `/sync/progress`, `/sync/conflicts`, `/sync/retries`, `/sync/checkpoints`; console backups: `GET /api/v1/console/backups`, `POST /api/v1/console/backup/now`, `GET/POST /api/v1/console/restore`; updates: `GET/POST /api/v1/console/updates/...`
- **Interactions:** "Last synced" with pending count (PRD US-15.2). Manual "Sync now". Backup now + a list of recent backups with age. Update status, including the reason it is blocked — `blocked_reason ∈ nothing_staged | sitting_open | sitting_due` with `blocked_sitting_id`, and `SITTING_BLOCK_WINDOW_MS` = 2 hours. Surface that plainly ("Cannot update: a sitting is open").
- **Clock warning:** if the clock is skewed, show "Check the PC clock" (PRD + `CBT-Technical-Design` §9.4). Sync refuses beyond 300 s skew and returns `401 CLOCK_SKEW` with `server_time`.

#### 6.6.5 Server health — MANDATED

- **Route:** `/console/health`
- **Data:** `GET /health` → `{ status, service, version, timestamp, uptime, services: { database, filesystem, memory, backup, sync } }`; `GET /health/details` adds `offlineMode`, `syncDisabled`, `lastSyncAt`, `pendingOutboxEvents`, `pendingOutboxByType`, `rosterCursor`, `packCursor`, `cloudSyncUrl`, `databaseIntegrity`
- **Style:** a traffic-light list where **each item carries a text label**, not just a colour (C8). `degraded` means a warning: a backup older than `STALE_BACKUP_HOURS` = 48 is `degraded`.

#### 6.6.6 Import pack from file (USB) — MANDATED (BLOCKED)

- **PRD US-8.6 / `CBT-Technical-Design` §9.11:** import a pack from a USB drive. `PackImportService.importPack()` exists but has **no HTTP route**. Cannot be built.

---

### 6.7 Exam client (MANDATED — the demo centrepiece)

This surface is fully backed and is the strongest thing you can show a client. Build it well.

**Engine facts you must respect:**

- The client **never downloads a pack**. Questions arrive inline from `POST /start` and `GET /session`. Assets are fetched per-id from `GET /api/v1/exam/assets/:asset_id` using `assets_base`.
- The client **never receives a correct answer** (C13).
- The server holds the clock. Every response carries `remaining_ms`, `ends_at` and `server_time`. **Never trust the client clock** — derive the countdown from server-provided values and re-sync on every response.
- The client is **never trusted to end its own session**. A 5-second server sweep force-submits at `ends_at` (`time_up`) or at the sitting window end (`window_closed`).
- Autosave is **client-driven** with a monotonic `seq`. The database ignores any batch whose `seq` is not greater than the stored one. So a late-arriving batch cannot overwrite a newer one — but you must never reuse or decrease `seq`.
- No grace period, no per-question time limit exist. Do not invent them.

#### 6.7.1 Code and key entry — MANDATED

- **Route:** `/`
- **Data:** `GET /api/v1/exam/status` (on load) → `{ school_name, server_time, open_sittings, seat }`; `POST /api/v1/exam/login` `{ student_code, exam_key, seat? }`
- **Login response is one of two shapes — handle both:**

| Shape | Meaning | What to do |
|---|---|---|
| `{ state: 'ready', ticket, student, exam }` | Fresh login | Go to instructions, then `POST /start` with `Authorization: Bearer <ticket>` |
| `{ state: 'in_progress', session_token, session_id, student, exam, remaining_ms, ends_at, seq }` | **Resume.** The old token has been rotated and no longer works | Go **straight to the question screen**, restoring answers from `GET /session`. Do not show instructions again. |

- **States and required copy** (map each to its code):

| Result | Code | Screen behaviour |
|---|---|---|
| Bad format | `CODE_FORMAT_INVALID` | "That code does not look right." Keep focus in the field. |
| Unknown code | `CODE_NOT_FOUND` | "We do not recognise that student code." |
| Revoked code | `CODE_REVOKED` | "That student code has been cancelled. See the invigilator." |
| Wrong key | `KEY_INVALID` | "That exam key is not correct." |
| Not in a sitting | `NOT_IN_SITTING` | "You are not in a class with an exam running now." |
| Not open yet | `SITTING_NOT_OPEN` | "This exam has not opened yet. Please wait." |
| Already done | `ALREADY_SUBMITTED` | "You have already submitted this exam." |
| Seat busy | `SESSION_ACTIVE_ELSEWHERE` | "Someone is already using this computer. Call the invigilator." |
| Too many tries | `SEAT_LOCKED` | "Too many attempts. Wait a minute." Show a countdown. |

- **Interactions:** two fields, code first. **Auto-uppercase** the code and strip spaces/hyphens on paste (C: `CBT-04` M10). Mono font, letter-spaced. Big "Start exam" button. Show the school name and, when `open_sittings: 0`, a passive "No exam is open right now" state so a student does not blame themselves. Offer the QR/link display option from M10 for phones.
- **Acceptance:** a wrong key and an unknown code produce visibly different messages.

#### 6.7.2 Instructions and start — MANDATED

- **Data:** the `exam` object from login: `{ title, subject, duration_min, instructions_html, question_count, total_marks, ... }`
- **Interactions:** render `instructions_html` — **sanitise it**. Show duration and question count. One "I am ready — start" button. This is the last point before the timer starts.
- **On start:** `POST /api/v1/exam/start` → `{ session_token, session_id, started_at, ends_at, remaining_ms, seq, questions, assets_base }`. Store `session_token` for all subsequent calls.
- **Error:** `409 SITTING_NOT_OPEN` and `409 ALREADY_SUBMITTED` are both reachable here and must be handled.

#### 6.7.3 Question screen — secondary — MANDATED

- **Data:** `GET /api/v1/exam/session` → questions + saved answers + `remaining_ms` + `server_time` + `seq`; `PUT /api/v1/exam/session/answers` `{ seq, answers }` → `{ ack_seq, saved_at, server_time, remaining_ms, ends_at, status }`; `POST /api/v1/exam/ping` → `{ remaining_ms, ends_at, server_time, status }`
- **Question shape the client receives:** `{ question_id, question_version, position, type, stem, options: [{ id, label, body }], marks, asset_ids }`. **No correctness field exists.**
- **Answer payloads by type:**

| Type | Payload |
|---|---|
| `single_choice`, `true_false` | `{ option_id }` |
| `multi_choice` | `{ option_ids: [] }` |
| `fill_blank` | `{ text }` |
| `ordering` | `{ order: [ids] }` |
| `matching` | `{ pairs: [{ left, right }] }` |
| `essay` | `{ text }` |
| unanswered | `null` |

- **Required elements (all mandated):**
  - **Question navigator** showing answered / unanswered / flagged (US-10.3)
  - **Flag for review** toggle per question
  - **Previous / Next**, plus keyboard shortcuts for options and navigation (US-10.3)
  - **Countdown with warnings at 10, 5 and 1 minute** (US-10.8, `CBT-04` M10). At zero the server submits automatically; the client shows "Time is up. Submitting…"
  - **Autosave indicator:** "Saved 14:32" or, when the server is unreachable, "Your answers are kept on this PC" — and the client keeps working (US-10.6, `CBT-Technical-Design` §8.3)
  - **Images** via `assets_base + asset_id`
  - Maths via KaTeX for secondary (`CBT-Technical-Design` §3). **Lazy-load it** — the 400 KB gzipped budget (C4) will not survive bundling KaTeX eagerly.
- **Autosave behaviour:** batch changes and PUT with an incrementing `seq`. Debounce on the order of a second; the budget is p95 < 200 ms (C16). Buffer in memory with an IndexedDB write-through and a `localStorage` fallback (`CBT-Technical-Design` §8.3). On failure, keep retrying with backoff while the student keeps working. **Never block answering on save.**
- **Resume:** after a reload, `GET /session` returns the saved answers and the same question order (the server applies a per-session seed). Restore silently (US-10.7).
- **Offline:** `POST /ping` is the one endpoint that answers **even after the session closes**, so the client can discover that the exam ended while it was offline. Ping on a short interval and on reconnect; on `SESSION_CLOSED`, stop accepting input and show "This exam has ended."
- **Integrity signal:** `POST /api/v1/exam/events` with `{ type: 'focus_lost' | 'focus_regained', at }` on window blur/focus. Server-side this increments `focusLostCount`. It is visible to staff in the result detail and in sync payloads. Send it, and do not tell the student it is happening in alarming words.
- **Acceptance (`CBT-04` M10):** the client keeps working and shows the offline status when the server is off for 60 seconds mid-exam. A HAR scan of a full run finds no `is_correct`, `correct_option_ids` or fill answers.

#### 6.7.4 Question screen — primary — MANDATED

- **Detection:** the class level decides which screen loads (`CBT-Technical-Design` §3). Both use the same engine and endpoints.
- **Layout:** one large question per screen, large buttons, more spacing, fewer elements (US-10.4).
- **Type:** base `20/30`, stem `28/38`, options `22`, tap targets `>= 56px`.
- **Optional read-aloud** using the browser speech API **only if an offline voice is available** (`CBT-04` M10). Feature-detect; hide the control if no voice exists. Never fall back to a network TTS.
- **Timer:** gentle and always visible, rather than an alarming countdown (per the primary/secondary table).

#### 6.7.5 Review and submit — MANDATED

- **Data:** the local answer state, plus `POST /api/v1/exam/session/submit` with an optional final batch → `{ status: 'submitted', submitted_at, score | null }`
- **Interactions:** a grid of all questions showing answered / unanswered / flagged, with **the unanswered count stated in words** (US-10.9). Clicking a cell jumps to that question. A confirmation step before submitting: "You have 3 unanswered questions. Submit anyway?"
- **Submit is idempotent in effect** — but the server returns `409 SESSION_CLOSED` if the session already closed. Treat that as **success**, not failure: show the submitted screen.

#### 6.7.6 Submitted confirmation — MANDATED

- **Data:** `{ status: 'submitted', submitted_at, score }`
- **Interactions:** a calm, unambiguous confirmation with the submit time and reason. **`score` is `null` unless `show_score_to_student` is on** — this defaults to **false**. If `score` is present, show an optional score screen (`{ score, max_score, percent }`) behind a "Show my score" button, never automatically.
- **No navigation away.** The student is done; the kiosk stays put.

#### 6.7.7 Error and reconnect messages — MANDATED

- **Types:** cannot reach the server · session closed (`SESSION_CLOSED`, with `detail` distinguishing expired / reset / already submitted) · auth lost (`401 AUTH_REQUIRED`) · unexpected `5xx`.
- **Behaviour:** for a connectivity error, **keep working** and show the offline banner. For `SESSION_CLOSED`, stop and explain. For `401`, the session token is gone — show "See the invigilator" rather than a login form, because re-login mid-exam is not a supported flow.
- **Copy rule:** every message says what happened, what the student should do, and reassures them about their work. This is the highest-anxiety screen in the product.

---

## §7 Backend defects that will break the UI

Read this before writing any list screen. Each item is verified in source. Ranked by how likely it is to cost you a demo.

### D1 — `invigilator` has permissions in one table and none in the other
`ROLE_PERMISSIONS.invigilator` grants three permissions; `ROLE_ABILITIES.invigilator = []`, and the latter is what `AbilitiesGuard` enforces. **Impact:** none for cloud screens (invigilators do not use them). **Do not** build cloud UI for `invigilator` or `student`.

### D2 — `exams`, `questions` and `imports` have no `@CheckAbilities` at all
All three controllers use `@UseGuards(AuthGuard, AbilitiesGuard)` but declare **no** `@CheckAbilities` on any route. A route with no declaration passes for **any authenticated user**. **Impact:** a `parent` can call every exam, question, asset, import-job and bulk endpoint. C15 says hiding a button is not protection. Do not assume role-gating works on these modules; treat every response as reachable and validate on render.

### D3 — `UsersController` reads `req.user`, which is never set
`AuthGuard` sets `request.auth`, not `req.user`. Grepping for `req.user =` / `request.user =` across the repo returns nothing. **Impact:** if the `users` module is mounted, its handlers will throw at runtime. Every admin screen built on `/api/v1/users/*` (students, guardians, invitations, code sheets) is affected. **Verify these endpoints against a running server before building on them.** This is the highest-value fix in the backend.

### D4 — the `users` module only mounts when `DATABASE_URL` is set
`users.module.ts`: `controllers: process.env.DATABASE_URL ? [UsersController] : []`. Same for `sync-device.controller.ts`. **Impact:** with no `DATABASE_URL`, every `/api/v1/users/*` route is a `404` — including student and guardian lists. **Check this env var first if those screens 404.**

### D5 — the invigilator console cannot show live seat progress
The console API is **6 routes**: `login`, `pin/change`, `pin/reset`, `overview`, `sittings/:id/open`, `sittings/:id/close`. `overview` returns aggregate counts only. Per-seat status is mandated (PRD US-9.3, 3-second latency, C6) and `ExamSessionService.getSessionStatus()` already computes exactly the right shape — it is **wired to no route**. Also: no WebSocket or SSE transport exists anywhere (`/ws` is mandated in `CBT-Technical-Design` §6.2 but grep finds zero WebSocket references). **Impact:** the console's headline feature is not buildable. See §8 for the demo workaround.

### D6 — four list routes are shadowed by `:id` and return the wrong thing
Express/Nest registers routes in declaration order:

| Shadowed route | Caught by | Result |
|---|---|---|
| `GET /api/v1/exams/sittings` | `@Get(':id')` | `id = "sittings"` → likely `404` |
| `GET /api/v1/exams/sittings/upcoming` | `@Get('sittings/:id')` | `id = "upcoming"` |
| `GET /api/v1/exams/sittings/active` | `@Get('sittings/:id')` | `id = "active"` |
| `GET /api/v1/exams/sittings/past` | `@Get('sittings/:id')` | `id = "past"` |
| `GET /api/v1/questions/assets` | `@Get(':id')` | `id = "assets"` |
| `GET /api/v1/questions/import-jobs` | `@Get(':id')` | `id = "import-jobs"` |

**Fix:** move the literal-segment routes **above** the `:id` routes. It is a reordering, not a rewrite. **I strongly recommend doing this before building the sittings calendar** — it is the cleanest backend change available and it unblocks a mandated screen.

### D7 — `/api/v1/dashboard/admin` hardcodes `role: 'school_admin'` and is open to teachers
Gated only on `read Dashboard`, which teachers have. A teacher calling it receives school-admin-scoped data with `role: 'school_admin'`. **Fix in UI:** use `/dashboard/teacher` for teachers. **Fix in backend:** add the ability check.

### D8 — essay questions are always scored 0 and need manual marking, but manual marking is admin-only
`pack-marking.ts` scores `essay` as `0` ("marked by a human"). The only manual-marking endpoint is `POST /api/v1/results/:id/answers/:questionId/marks`, gated on `update Result` = **school_admin only**. **Impact:** a teacher cannot mark essays; a school admin must. And an essay exam's totals are wrong until someone does. **Tell the client this in the demo** — it is a real workflow, but surface it deliberately rather than letting them discover it as a bug. Warn question authors in the editor (§6.3.3).

### D9 — console PIN reset does not verify the reset code
`ConsoleService.resetPin` has a `TODO` and skips validation entirely; it just sets the new PIN. **Impact:** do not present the reset flow as secure recovery. `packages/exam-core/src/crypto/pin-reset.ts` implements the correct algorithm — it is simply not called.

### D10 — most `ExamsController` handlers pass literal `'school-id'` / `'user-id'`
Acknowledged `// TODO`s in the controller. Only `:id/publish` and `:id/packs` read the real `req.user`. **Impact:** list and create responses in the exams module may not be tenant-scoped. For a single-school demo this is invisible; for multi-tenant it is severe.

### D11 — sync delta and intake endpoints are unauthenticated
`POST /api/v1/sync/v1/results`, `GET /roster`, `GET /packs`, `POST /roster`, `POST /packs` have **no guard**. Only `heartbeat` and `backups` are signature-verified. **Impact:** not a UI issue, but if the client's technical team reviews the API, know this is deliberate-looking rather than accidental, and be ready to explain it.

### D12 — no design system, no frontend toolchain, no Tailwind preset
`packages/ui` exports `VERSION`. `packages/config` has only `tsconfig.base.json` — the ESLint/Tailwind/Vitest presets `CBT-04` §2.1 promises do not exist. There are **no** `tailwind.config.*`, `postcss.config.*`, `next.config.*` or `vite.config.*` files. `cloud-web` and `exam-client` have **no dependencies**; each is a static `public/index.html` plus `scripts/copy-static.mjs`. **Impact:** standing up the frontend toolchain is step 1 of the UI work (§9), not an afterthought.

### D13 — smaller items worth knowing
- `platform_owner` has no `school` object; any screen assuming it will crash. Handle absent `school`.
- `POST /api/v1/exams/:id/questions/bulk` implements only `method: 'individual'`; `filter`/`random`/`import` return `409`.
- `GET /api/v1/notifications/log` returns `{ data }` with no pagination; `/audit-logs` returns `{ data, next_cursor }` with no `total`; `users` list endpoints return **bare arrays**. Three different list shapes — normalise in a query layer.
- `GET /api/v1/exports/attendance` is documented but returns `404`.
- `docs/demo/Mx.md` milestone demos are mandated but only `Phase-0/1/2.md` exist.
- `versions.md` pins no frontend, CSS, icon or component library versions.
- No authoritative document states a WCAG level; only the non-authoritative `CBT-Infrastructure-Analysis.md` says "WCAG 2.1 AA". Adopt AA anyway (C8/C9 in practice).
- The users controller has no validation pipe; `CreateGuardianSchema` / `CreateInvitationSchema` exist but are never wired. Validate client-side and expect the server to accept bad input.

---

## §8 Demo plan

### 8.1 The honest position

You cannot demo everything. Here is what is real, in descending order of demo value:

| Rank | What | Why it lands | Backing |
|---|---|---|---|
| 1 | **A student sits an exam end to end** | The whiniest problem in CBT is lost work. Show a page reload mid-exam, answers restored, timer preserved. Then pull the network cable and keep answering. | Fully backed |
| 2 | **An exam is marked instantly** | Auto-marking on submit, with a real score. | Fully backed |
| 3 | **Results review → release → parent sees it** | The full value chain, and it shows the trust model (parents see only released results). | Fully backed |
| 4 | **Teacher builds an exam and publishes a signed pack** | Shows the security story: answer keys never reach the browser. | Fully backed |
| 5 | **A guardian with two children, one restricted** | The multi-child switcher and the restricted case are the trust demos. Seed data includes both. | Fully backed |
| 6 | **Invigilator opens a sitting, key on the big screen** | Visually the strongest single moment. | Partially backed (open/close only) |
| 7 | **Import wizard** | Fix an error inline, confirm, see the rows appear. | Fully backed |

### 8.2 The seven mandated journeys (`CBT-04` §7.3)

J1 Admin creates school data → J2 Teacher builds and publishes → J3 Server activates and pulls → J4 30 students sit, including resume after reload → J5 Results sync, review, release, parent sees → J6 Key correction and re-mark, parent sees "updated" → J7 Replace a dead server.

**Demo J1–J6. J7 is a backend story without a UI.** J4 is your centrepiece.

### 8.3 What to fake, and how to say so

| Gap | Demo approach | What to tell the client |
|---|---|---|
| Platform Owner portal | Do not show it | "The platform-owner console is scoped for a later phase." |
| Console live seat grid | Show aggregate counts from `/overview`, plus a **read-only readiness panel assembled from `/health` and `/sync/status`** | "Per-seat live progress is specced and the data is recorded server-side; the console view is next." |
| Console extra time / reset | Not shown | Same |
| Sittings calendar list | Either apply the §7 D6 route reorder, or assemble per-exam client-side | Do not mention it — it should just work |
| Parent invite claim / first sign-in | Pre-create the guardian session, or stub the claim screen | "Claim links are generated; the self-serve claim screen is next." |
| Code sheet PDF | Browser print of a styled list | "The printable slip sheet is next; here is the data." |
| Academic years / terms / consent / teacher assignments | Omit | "Scheduled for a later phase." |
| USB pack import | Omit | — |

### 8.4 Fix these two backend things first

Both are small and both unblock mandated screens:

1. **Reorder the shadowed routes (§7 D6).** Unblocks the sittings calendar.
2. **Fix `req.user` → `request.auth` in `UsersController` (§7 D3).** Unblocks every admin student/guardian/invitation screen.

If you fix only one thing, fix D3.

---

## §9 Build order

Standing up the toolchain is step 0 and it is not small — `cloud-web` and `exam-client` have no dependencies today.

### Phase A — Foundation (do first, ship nothing to the client)
1. Add frontend tooling: Tailwind (v3, for the Chrome 109 target), PostCSS, React, Next.js App Router, TanStack Query, Radix for `cloud-web`; Vite + React + Chrome 109 target for `exam-client`. Replace the `copy-static.mjs` build scripts.
2. Create the `apps/cloud-web/messages/en.json` and `apps/exam-client/messages/en.json` scaffolds (C10).
3. Implement `packages/ui`: tokens (§3.2–3.4), the component inventory (§3.8), and the icon set (§3.7).
4. Implement the API client: cookie + `x-csrf-token` (§4.1), the `ApiError` type and `ErrorState` (§4.3), the `Africa/Lagos` formatters (§4.5).
5. Build the cloud auth screens (§6.1) and the shell. **This validates the whole toolchain against a real backend** — do it before any feature screen.

### Phase B — The demo centrepiece
6. Exam client: login (§6.7.1) → instructions (§6.7.2) → secondary question screen with autosave, offline buffer and countdown (§6.7.3) → review and submit (§6.7.5) → submitted (§6.7.6) → error/reconnect (§6.7.7).
7. Primary-school variant (§6.7.4).

### Phase C — The value chain
8. Console: PIN sign-in, overview, open sitting + big key, close sitting (§6.6.1–6.6.3, in the working subset).
9. Teacher: question bank, editor, import wizard, exam builder, publish (§6.3).
10. Admin: dashboard, results review/release, result detail, settings/grade scale (§6.2.1, 6.2.10, 6.2.11, 6.2.18).
11. Parent: children/switcher, result list, result detail, trends (§6.4).

### Phase D — Completeness
12. Admin: students, guardians, invitations, levels/classes/subjects, sittings calendar, notifications, audit log, reports (§6.2).
13. Console: readiness panel, sync/backup, health (§6.6.2, 6.6.4, 6.6.5).
14. Setup page polish (§6.5) — it mostly exists.

### Phase E — Deferred until the backend catches up
15. Platform Owner portal. Teacher assignments. Academic years and terms. Consent. Code sheet PDF. Console seat grid, extra time, session reset. USB pack import. Invite claim.

---

## §10 The prompt

Paste this, plus §1 and §3, into a design or code-generation tool.

> **Project:** a school computer-based-testing platform. Monorepo, TypeScript. Cloud portals plus an offline school-lab exam system.
>
> **Build these five surfaces.** Do not merge them; they have different constraints.
>
> 1. **Student exam client** — React + Vite, static bundle, served by the school lab server, works with no internet. Runs in Chrome 109 kiosk on 2 GB Windows PCs. Must work at 1024x768. Large type (base 20px, question stem 28-38px, tap targets >= 56px), high contrast, no colour-only signalling, fully keyboard operable. Screens: code + exam-key entry (auto-uppercase, mono, two fields, one specific error message per failure code), instructions and start, the question screen (navigator with answered/unanswered/flagged, flag toggle, previous/next, keyboard shortcuts, countdown with warnings at 10/5/1 minutes, an autosave indicator reading "Saved 14:32" or "Your answers are kept on this PC", inline images, lazily-loaded maths rendering), review and submit (states the unanswered count in words, requires confirmation), submitted confirmation (score hidden unless the exam enables it), and error/reconnect states. Critically: the client never receives a correct answer; the server owns the clock; a page reload must silently restore saved answers and remaining time; a network outage must not block answering.
> 2. **Invigilator console** — plain HTML/CSS/JS served by the school server, viewed on a desktop in a lab. A 6-digit PIN sign-in, an overview, a sitting page whose hero element is a freshly generated 6-digit exam key **large enough to read from the back of the room**, an open-sitting action, and a close-sitting action preceded by a confirmation stating how many sessions are still in progress. Plus a sync/backup panel showing "last synced" and a pending count, a server-health panel where every status carries a text label and not just a colour, and a readiness panel listing failing checks in plain English with the action to take.
> 3. **School Admin portal** — Next.js App Router, Tailwind, Radix, TanStack Query, desktop-first, minimum 1024px. Screens: dashboard (stat tiles + last-synced label), students list and detail (profile / guardians / codes tabs), guardians (with a duplicate-detection warning that offers to link an existing guardian instead of creating a second record), invitations (copy link, print slip, resend, revoke, bulk resend), levels / classes / subjects CRUD, exams overview, exam builder (two panes, drag to reorder, individual question picking only), publish + pack status (manifest summary, a validate action, and a download), sittings calendar (create single or bulk across classes, open/close/cancel, overlap warnings), results list with review and release (a pre-flight summary before release; withdraw requires a reason), result detail with a per-answer breakdown and an integrity strip, reports and exports, question statistics, re-mark (a preview-then-apply wizard showing an old-score-to-new-score diff), import wizard (upload / preview with per-row error fixing / confirm), notifications log with a paid-message usage meter, audit log, and settings including a grade-scale band editor with a live coverage bar.
> 4. **Teacher portal** — same stack and shell as Admin, teacher-scoped. Dashboard, question bank list, question editor whose form changes by question type (single choice, multi choice, true/false, fill in the blank, essay, matching, ordering), import wizard, exam builder, exam preview, schedule sitting, results by exam, result detail, question statistics, re-mark.
> 5. **Parent portal** — same stack, **mobile-first** (design at 375px), server-rendered first paint, no large images. Screens: sign-in, invite claim, reset password, an always-visible child switcher, a result list for the selected child, result detail, trends, and account/notification preferences with cost-honest labels for paid channels. Parents see **only released results**, never a per-answer breakdown, and a restricted link must show a calm explanatory state rather than an empty list.
>
> **Cross-cutting rules for every surface:**
> - All errors arrive as `application/problem+json` with a stable `code`, a `title`, an optional `detail`, an optional field-level `errors[]`, and a `request_id`. Switch on `code`, never on the HTTP status. Restate the request_id in a collapsed technical-details area.
> - Cloud auth is cookie-based: an HttpOnly session cookie plus a readable CSRF cookie that must be echoed in an `x-csrf-token` header on every POST/PUT/PATCH/DELETE. The school server uses bearer tokens instead.
> - Display all timestamps in Africa/Lagos, formatted "19 Oct 2026, 14:32", always with an absolute time available alongside any relative time.
> - All user-facing strings live in `messages/en.json`. Never assemble a sentence from fragments. English only, translation-ready.
> - No status may be conveyed by colour alone; every status carries a text label.
> - Use a system font stack. Every asset — fonts, icons, maths renderer — must be bundled locally. No CDN references anywhere in the exam client or console; a CI check fails the build if one appears.
> - The exam client's initial JS must stay under 400 KB gzipped and must not use any CSS or JS feature newer than Chrome 109.
> - Hide actions a role cannot perform for usability, but always handle the resulting 403 gracefully rather than assuming the action is unreachable.
>
> **Visual design:** there is no design system yet, so build to the tokens in §3. Adopt the existing palette already present in the repo: primary #2563eb, primary-dark #1e40af, success #059669, warning #d97706, danger #dc2626, secondary #64748b, background #f8fafc, surface #ffffff, text #1e293b, muted #94a3b8. Extend it into the semantic tokens listed there. 4px spacing scale, radii 4/8/12, three shadow levels, 120-180ms motion, and no dark mode. Keep screens simple and do not invest in visual polish beyond these tokens.

---

## Appendix A — Source map

| Claim | Source |
|---|---|
| Roles, permission strings, role matrix | `packages/shared-types/src/permissions.ts`, `auth/abilities.ts` |
| Guards, CSRF, cookies, session TTLs | `apps/cloud-api/src/modules/auth/**`, `common/config/config.schema.ts` |
| Error catalogue | `packages/shared-types/src/errors/error-codes.ts` |
| Cloud endpoints | `apps/cloud-api/src/modules/*/*.controller.ts`, global prefix in `main.ts:30` |
| Result status machine, release rules | `apps/cloud-api/src/modules/results/domain/result-status.ts`, `results.service.ts` |
| Parent visibility rules | `apps/cloud-api/src/modules/parent-portal/parent-portal.service.ts` |
| Pack format, question types, marking | `packages/exam-core/src/packs/*`, `marking/marking-engine.ts` |
| Student code alphabet and check digit | `packages/exam-core/src/alphabet.ts`, `student-codes/generator.ts` |
| Exam session lifecycle, timer, expiry sweep | `apps/school-server/src/modules/exam/exam-session.service.ts`, `session-expiry.service.ts` |
| Console API | `apps/school-server/src/modules/console/console.controller.ts` |
| Setup API | `apps/school-server/src/modules/setup/setup.controller.ts` |
| Sync protocol and signing | `apps/school-server/src/modules/sync/**`, `packages/shared-types/src/sync/signing.ts` |
| Mandated screen list | `docs/CBT-01-Product-Requirements.md` §8 |
| Milestone screen lists and acceptance criteria | `docs/CBT-04-Build-Specification.md` §5, §7, §12 |
| Offline law, HTTP-only lab, `/console` and `/ws` | `docs/CBT-Technical-Design.md` §4, §6.2, §8.5, §14 |
| Device and power constraints | `docs/CBT-05-Site-Survey-Checklist.md` §4–§8 |
| Seed library for the demo | `docs/CBT-04-Build-Specification.md` §12 |
| Seed palette | `apps/school-server/public/admin.html` |

## Appendix B — Screens with no backend (consolidated)

Fix or fake these; they are the full list of blockers.

Platform Owner: Schools list · School detail and licence · Server health list · Server detail · Activation codes.

Admin: Academic years and terms · Teacher assignments · Consent · Sync and server status (cloud) · Code sheet PDF (partial) · Sittings calendar (needs the D6 route fix or a client-side workaround).

Invigilator console: Seat list with live status · Extra time · Reset a session · Readiness checks (assemble from `/health` + `/sync/status`) · Import pack from file.

Parent: Invite claim · One-time-code sign-in.

Teacher: none blocked.
Exam client: none blocked.
