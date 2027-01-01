# SCHOOL CBT PLATFORM: LANDING PAGE EXPERIENCE AND MOTION UPGRADE

**A follow-up prompt for the coding agent that already built the first version.**
Version 1.0 · 28 December 2026

**How to use.** Open the agent in the repository where the landing page was built and say: _"Read docs/marketing/MOTION-UPGRADE-PROMPT.md completely and carry it out. Do not stop at a plan."_ Save this file at that path first.

This file **amends** `LANDING-PROMPT.md` (the first prompt). Everything in the first prompt still applies (truth gating, children's data safety, isolation from the portals and the exam client, no invented facts, accessibility) **except** where Section 1 below overrides it.

---

## 0. Why this upgrade exists

The owner reviewed a screen recording of the first build running on `localhost:3001`. Verdict: **content is good, hero and its visuals are good; the interaction, animation and flow feel static and dry.**

An independent look at the recording found:

1. **One layout repeated.** After the hero, most sections are "headline on the left, a paragraph or three text rows on the right". "A good exam starts with your teachers", "Every part has a place" and "Know who can see what" are the same shape. There is no change of pace down the page.
2. **Text where there should be product.** Those sections describe features in words and a small link. They show nothing.
3. **No moment that makes a visitor stop scrolling.** No pinned or scroll-linked sequence, no reveal caught mid-way, no section that reacts to the scroll. The "Every result has a story" demo (Prepare, Try an exam, Review) is the right idea but sits as a small card in a column.
4. **The hero's identity vanishes.** The notebook, the pen, the sticky note ("Internet taking a break?") are charming and then never appear again.
5. **Small, low-contrast type.** The role tabs ("School Admin / Teacher / Parent / Platform Owner / Invigilator / Student"), card body text and footer links are tiny and light grey. This is also an accessibility defect.
6. **Dead white bands** between short sections. The spacing separates unrelated blocks instead of building momentum.
7. **Little feedback.** Hover, press, tab-switch and accordion states barely respond.
8. **The offline story is not felt.** The product's whole promise ("the exam finishes even when the internet doesn't") should be the most memorable thing on the page. In the recording there was no moment that let the visitor _do_ it.

**Honest note on cause.** The first prompt was written to be restrained ("play once", "one focus at a time", "calm", a tight performance budget). A cautious agent could satisfy every line and still produce a flat page, because nothing set a _minimum_ amount of life. This upgrade sets minimums and measures them.

**Do not lose what works:** the copy, the hero, the white-and-blue palette, the serif and italic headline style, the truth labels (prelaunch mode, "Illustrative data"), the isolation rules, and the accessibility work.

---

## 1. Rules that change (these override the first prompt)

| First prompt said                             | Now                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "One focus at a time" (B.4.3)                 | **One _primary_ motion per viewport**, plus subordinate supporting motion (secondary elements may move at lower contrast and slower speed). A viewport may have three small things moving if one clearly leads                                                                                                                                                                                                                           |
| "Play once" (B.4.5)                           | **Entrances play once. Interactions, scroll-linked effects and idle "breathing" can repeat.** Idle loops (for example the pen hovering, a cursor blinking, a status dot) must be tiny, paused off-screen, and stop after 20 seconds of no interaction or when the tab is hidden                                                                                                                                                          |
| "Settle, do not bounce" (B.4.2)               | Still true for page structure. **Allowed:** one overshoot of at most 6 percent on _stamps, ticks, sticky notes and toggles_ (they are "physical" objects). No bouncing text or layout                                                                                                                                                                                                                                                    |
| Easing list had no springs                    | A spring is allowed for the physical objects above. Use `stiffness 260, damping 22` as the starting point, or the equivalent CSS `linear()` easing                                                                                                                                                                                                                                                                                       |
| Initial JS under 90 KB beyond framework (B.9) | **Initial JS stays under 90 KB.** _Lazy_ chunks for the motion layer may total up to **160 KB compressed**, loaded after first paint or when a section nears the viewport                                                                                                                                                                                                                                                                |
| "Avoid new dependencies" (A.7, B.4)           | **One animation library may be added (or the installed one used)** if CSS cannot do the job. It must be tree-shaken, lazy-loaded, and its cost reported. Preferred order: CSS scroll-driven animations and `linear()` easing; the `motion` library (`motion/react`, its small `animate`, `inView`, `scroll` functions) if installed or if one is added; GSAP only if a feature truly needs it, and then lazy-loaded with a justification |
| "Calm" tone for motion                        | **Calm copy, confident motion.** The words stay plain; the page should still feel crafted and alive                                                                                                                                                                                                                                                                                                                                      |

Still fixed: truth gating, no real children's data, no scroll-jacking (native scroll speed and direction), reduced-motion and no-JS fallbacks, 60 fps target, CLS under 0.05, no layout-affecting animation, no flashing, no autoplay video, no third-party scripts.

---

## 2. The motion identity: "the marking pen"

The hero already says it: this is a teacher's notebook. Make that the page's motion language so every section feels like the same product. Define it once in `components/marketing/motion/` and reuse everywhere.

| Element         | What it is                                                                                                                       | How it behaves                                                                                                                 | Used for                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| **Pen stroke**  | SVG path drawn with `stroke-dashoffset`, hand-drawn wobble (a slightly irregular path, not a perfect line)                       | Draws over 500 to 900 ms, ease-out, when its section enters; can be scroll-linked                                              | Underlines under key headline words, connecting lines in the story, circling a number |
| **Tick**        | A hand-drawn check mark                                                                                                          | Draws in 280 ms, then a tiny 1.0 to 1.06 to 1.0 scale                                                                          | Items marked as saved, confirmed, ready                                               |
| **Stamp**       | A rounded rectangle with a word ("SAVED", "RELEASED", "PACK READY", "RESUMED")                                                   | Drops from scale 1.25 and rotate -6deg to scale 1 and rotate -3deg with the allowed spring; faint ink-spread opacity 0.85 to 1 | State changes in previews. **Only in previews, never as a claim**                     |
| **Sticky note** | A pale-yellow or pale-blue note, slight rotation                                                                                 | Slides in 12 px with a 2deg rotate settle; can be dragged a few pixels (optional, `pointer` events)                            | Tips, "Internet taking a break?", annotations on screenshots                          |
| **Ruled lines** | Faint horizontal rules behind text blocks                                                                                        | Draw left to right once, staggered 40 ms                                                                                       | Section backgrounds, table rows                                                       |
| **Margin note** | Small handwritten-style annotation (use the existing italic serif, not a novelty font) with a pen arrow pointing at a UI element | Arrow draws, then the note fades in                                                                                            | Explaining a part of a preview ("The exam key appears here")                          |
| **Page lift**   | A paper card that lifts 4 px with a soft shadow on hover or focus                                                                | 160 ms                                                                                                                         | Interactive cards only                                                                |

**Colour rule.** One accent (the existing blue) for "pen" strokes and state changes; a warm highlight (pale yellow, used sparingly) for stickies. Status is never colour alone.

**Typography rule.** Keep the existing serif and italic headline treatment. Add a _handwritten feel_ only through the pen strokes and margin-note arrows, not through a script font (readability, load cost).

---

## 3. Aliveness quotas (minimums the build must meet)

These are acceptance criteria, not suggestions. Record how each is met in `docs/marketing/motion-spec.md`.

**Page level**

- **Q1.** No section is text-only. Each section contains at least one of: a product preview, an illustration with motion, an interactive control, or a scroll-linked graphic.
- **Q2.** No two adjacent sections use the same layout. Use at least **six** distinct layouts across the homepage (for example: hero split, full-bleed dark band, pinned sequence, three-up vignettes, horizontal scroll strip, offset overlap, table or matrix, centred closing).
- **Q3.** At least **one full-width dark (or deep-blue) band** to break up the white. It holds the offline story.
- **Q4.** At least **three "moments"**: a pinned scroll sequence, the "Pull the plug" interactive, and a role permission matrix with live toggles (Section 4).
- **Q5.** A **scroll progress** indicator (thin line under the navbar, or a vertical pen line down the page).
- **Q6.** **Page load orchestration:** navbar, hero text, hero visual and sticky note enter in a deliberate sequence over about 1.2 s (stagger 80 to 120 ms), then settle. Content must already be in the HTML and readable if JavaScript fails.
- **Q7.** At least **four distinct scroll-linked effects** (progress-driven, not just trigger-once), for example: pen line drawing, a number counting with scroll, a device mockup changing screens, a background colour shift between bands.
- **Q8.** Every interactive element has **hover, focus-visible and active** feedback.

**Section level**

- **Q9.** Every section has an entrance that is **not** the same fade-up. Choose from: pen-draw, mask reveal (`clip-path`), slide-from-edge, scale-in for devices, ruled-line draw, stamp-drop. The same fade-up may be used on at most two sections.
- **Q10.** Every product preview has at least **two distinct interactive states** the visitor can trigger.
- **Q11.** No more than **90 vertical px of unexplained white space** between a section's last content and the next section's first (excluding intentional hero and band padding). Where whitespace is intentional, it is filled with a quiet background rule or a connecting pen line.

**Verification of quotas.** See Section 9 (video recording and frame-difference check).

---

## 4. Section-by-section rebuild

First **re-derive the current section order from the code** (the recording showed, roughly: hero; role tabs "Your school. Your place in it."; "A good exam starts with your teachers"; "The work around an exam / Every part has a place"; "Every result has a story" demo; "Know who can see what"; FAQ "A few things you might ask"; footer). Keep the copy unless noted. Keep every truth label. Apply the following.

### 4.1 Hero (keep; add life)

Keep the headline, paragraph, notebook, pen and sticky note. Add:

- **Load orchestration (Q6).** Headline lines mask-reveal one by one (`clip-path` from the bottom, 90 ms stagger), the italic "For your school." gets a **pen underline** drawn under it after the lines land (700 ms).
- **The notebook writes.** The "Ready for the next chapter." line is drawn as if written (pen stroke follows the glyph baseline using a mask), and the three checklist rows below it tick one by one (240 ms apart). The pen in the corner rotates a few degrees as if it just finished (spring, once).
- **Pointer response (desktop only, fine pointer).** The notebook tilts up to 3deg toward the pointer and the sticky note shifts 6 px the opposite way (parallax by transform only). Disabled for reduced motion and coarse pointers.
- **The sticky note** ("Internet taking a break?") wobbles in once, and on hover or tap **flips to its answer** ("Your exam carries on. Answers are kept on the lab PC."). It becomes the **entry point to the offline story**: a small "See it happen" link under the note scrolls to Section 4.5.
- **Scroll cue:** a small pen-drawn arrow bobbing gently (idle loop, stops after 20 s).
- Primary CTA gets a subtle press and a hover arrow slide.

### 4.2 The role section ("Your school. Your place in it.") → "Pick your seat"

The current six tabs are tiny and flat. Rebuild:

- **Large, readable tabs** (at least 16 px, 44 px tall, strong contrast) with a **sliding pen-highlight indicator** under the active one (transform, 260 ms). Add a small icon per role.
- Switching tabs **changes the whole card, not only the text**: the right-hand panel cross-fades and re-composes with a different mini-preview for each role (admin: class and sync overview; teacher: question list; parent: child switcher on a phone; invigilator: seat grid; student: code entry; platform owner: schools list). Each preview has one small live detail (a tick drawing, a counter, a seat changing state).
- The checklist lines tick in with the **tick** element, staggered.
- The CTA text and destination update per role. Keep the real destinations and the "managed onboarding" explanation.
- Keyboard: arrow keys move between tabs (ARIA tabs pattern). On mobile the tabs become a horizontally scrollable chip row with snap and edge fade.

### 4.3 "A good exam starts with your teachers" → "Build it in minutes" (a scroll-linked demo)

Currently: a headline, a paragraph and a link. Replace the right column with a **scroll-linked import-wizard vignette** (inert, illustrative):

- Scroll progress (about 1.5 viewport heights, **not pinned**, just a tall section with a sticky card) drives: a Word file icon slides into a drop zone; rows of questions stream into a preview table; two rows turn amber (needs a fix); one gets fixed (a tick draws); a counter lands "40 questions ready" (use the real wording from the audit, labelled illustrative).
- A **margin note** with a pen arrow: "Check the preview before anything is added."
- Under it, a "Replay" button and the existing link. Provide a static three-step fallback for reduced motion.

### 4.4 "Every part has a place" → three product vignettes

Currently three text rows. Replace with **three cards in a row (stacked on mobile)**, each a mini live preview with a hover or focus interaction:

1. **Prepared for the school network:** a lab PC icon with a pack arriving; a progress ring fills; a **PACK READY** stamp drops. Hover replays.
2. **A score is only the start of the review:** a results table where bars grow once and one row opens to show a question-level view on click.
3. **Give families a clearer view of progress:** a phone frame with the child switcher; clicking a name slides to the other child's result card.

Cards have the **page lift** on hover and an entrance that differs from the others on the page (for example staggered rise with a slight rotation settle).

### 4.5 The offline story (new centrepiece): "The exam finishes, even when the internet doesn't"

A **full-width deep-blue band**, entered with a background colour transition driven by scroll (white to deep blue over about 30 percent of the section's entry). Contains two linked parts.

**A. The pinned exam-day sequence (desktop 1024 px and up).** Follow `LANDING-PROMPT.md` B.2 and B.5.2 (the 11-beat story, left rail with times, right stage with the product view, progress line, skip link, Prev/Next buttons, vertical-list fallback). Upgrades:

- A **pen line runs down the left rail and extends as you scroll**; each beat's node tick-draws when reached.
- The stage uses **shared-element morphing**: the exam key digits, the seat grid and the sync indicator persist across beats and change value.
- Each beat's entry uses a different physical element (stamp, sticky note, tick, pen circle) so it never repeats the same fade.

**B. "Pull the plug" (the interactive, directly below or inside beat 6).**

- A large, obvious toggle: **"Disconnect the school's internet."** Cloud card desaturates and the connection line breaks into dashes. The lab side **keeps moving**: seats keep turning from "in progress" to "submitted", a student screen keeps showing **SAVED**.
- A second button: **"Power blip on PC 12."** PC 12 dims, a short pause, then it returns; the student screen shows the resume message ("Your answers were kept on this PC"), the same question and the correct time left; a **RESUMED** stamp drops.
- Then **"Reconnect."** The line re-forms; a quiet sweep along it; the sync indicator moves from waiting to up to date; label: "Results are sent when the internet is available."
- **Do not use alarm red or shaking.** Use the neutral grey for "offline" and the accent blue for "carrying on".
- Keep the honesty rules from the first prompt (illustrative, never implying indefinite offline operation, no implied guarantee).
- Keyboard, touch and screen-reader operable; each state change announced politely.

### 4.6 "Every result has a story" (existing demo) → make it the "Try it" showcase

Keep the Prepare / Try an exam / Review tabs, which are good. Upgrade:

- Make the card **large** (at least 60 percent of the content width on desktop) inside a device frame, not a small card in a column.
- Add **tab-indicator sliding, panel cross-fade with a 12 px shared slide direction** (left or right depending on tab order).
- **Prepare:** ticking questions updates a running total with the number-landing effect.
- **Try an exam:** choosing an option highlights it, the "Saved" indicator ticks, the timer counts down a short sample, the navigator dot fills. A small toggle "Primary / Secondary" swaps layouts with a cross-fade.
- **Review:** bars grow; clicking a bar opens a question detail with a margin note.
- Show a hint ("Try it") with a pen arrow that disappears after the first interaction.

### 4.7 "Know who can see what" → a live permission matrix

Currently three text rows. Replace with an **interactive matrix**: rows are actions (Build questions, Open a sitting, See raw answers, Release results, See a child's result), columns are roles (Admin, Teacher, Invigilator, Student, Parent).

- Each cell is a **lock or open-door icon with text** ("Can", "Assigned only", "Linked children only", "Cannot"), never colour alone.
- Hovering or focusing a **role column** highlights it and the cells flip with a 60 ms stagger; hovering a **row** shows a one-line explanation in a margin note.
- A segmented control "View as: Teacher | Parent | Invigilator" dims everything but that role and animates the locks.
- **Every cell must match the real permission matrix and guards in the code** (Technical Design section 4.2, CASL abilities). If the code differs from the docs, the code wins. Record the source for each cell in `story-bible.md` or `motion-spec.md`.
- Mobile: becomes one card per role with the same lock states.

### 4.8 FAQ

- Questions animate open with a smooth height change (`grid-template-rows`), the plus rotates into a cross, and a **pen underline** draws under the opened question.
- A **search or filter chip row** (if there are enough questions): chips filter with a FLIP reflow.
- Keep full keyboard support.

### 4.9 Closing call to action (new or upgraded) and the footer

- A short, confident closing band. Its background returns to the light palette through a scroll-driven transition from the dark band. The hero's notebook reappears small with a **final tick** drawn ("Exam day, planned.") and the real CTAs (Sign in; Talk to us only if a contact exists; Explore all features).
- Footer links get a hover underline slide. Increase footer link size to at least 15 px and contrast to AA. Keep the "Pause animations" control.

### 4.10 Navigation and global behaviour

- **Navbar:** shrinks and gains a hairline border after 80 px; the active link has a sliding indicator; a thin **scroll progress line** runs along its bottom edge.
- **Buttons:** primary buttons have a 1 px press, an arrow that nudges 3 px on hover, and a focus ring that animates in (100 ms).
- **Links in prose:** underline draws from left to right on hover.
- **Cursor:** no custom cursor. Cards that are interactive show a pointer and a lift.
- **Page transitions:** View Transitions between public pages (200 ms cross-fade, persistent navbar and footer), fallback to normal navigation.
- **Anchor links:** smooth scroll with focus moved to the target heading.
- **Section background rhythm:** alternate white, pale blue-grey, deep blue band, white, so scrolling feels like moving through rooms.

---

## 5. Type, contrast and spacing fixes (do these first)

1. **Body text 17 px minimum** on desktop, 16 px on mobile; line-height 1.6. Small print never below 14 px.
2. **Contrast:** all text at least 4.5:1 (large text 3:1). Replace the light greys used for descriptions, tab labels, card captions and footer links. Check with an automated tool and by eye.
3. **Role tabs and chips:** at least 16 px, 44 px touch height.
4. **Section spacing:** use a 4-step vertical rhythm (for example 64, 96, 128 px) and remove the dead bands (Q11). Where two sections meet at a layout change, use a connecting pen line or a background shift, not empty space.
5. **Reading width:** paragraphs between 55 and 70 characters.
6. **Headline scale:** keep the serif and italic style, but allow display headlines to reach `clamp(2.5rem, 5vw, 4.5rem)` in the hero and `clamp(2rem, 3.5vw, 3rem)` elsewhere.

---

## 6. Implementation guidance

- **Architecture.** Server-render all text, previews' static states and links. Motion is added by small client islands marked `"use client"`, lazy-loaded (`next/dynamic` with `ssr: true` where the static state matters, or loaded on `IntersectionObserver` entry). `html.motion-ok` is set after hydration; **everything must also look correct and complete without it**.
- **Primitives to create** (in `components/marketing/motion/`): `Reveal` (variants: rise, mask, slide, scale, pen), `PenStroke`, `Tick`, `Stamp`, `StickyNote`, `RuledLines`, `MarginNote`, `ScrollProgress`, `ScrollSection` (sticky stage with progress), `Counter`, `TabIndicator`, `useInView`, `useScrollProgress`, `usePrefersReducedMotion`, `useMotionOk`.
- **Scroll-linked work.** Prefer CSS `animation-timeline: view()` / `scroll()` behind `@supports`, with an `IntersectionObserver` plus `requestAnimationFrame` fallback that writes a single CSS variable (`--p`, 0 to 1) per section. Animate only transform, opacity, clip-path, stroke-dashoffset and CSS variables that drive them.
- **Frame budget.** Never read layout (`getBoundingClientRect`) inside a scroll handler; cache measurements and update on resize with `ResizeObserver`. Use passive listeners. At most one `rAF` loop at a time.
- **Pause when idle.** A single global controller pauses idle loops when the tab is hidden, when the section is off-screen, after 20 s without interaction, and when "Pause animations" is on.
- **Reduced motion is still visual.** With `prefers-reduced-motion: reduce`, show each preview in its **final illustrative state with static pen marks, ticks and stamps drawn already**, not blank space. Keep hover colour changes. Remove movement, drawing, counting, parallax and View Transitions. State changes in the demos still work (instantly).
- **No-JS.** The pinned sequence becomes the vertical list; the matrix shows all cells; the tabs show the first panel and a list of the others; FAQ answers are visible in a `<details>` fallback.
- **Assets.** Draw pen strokes, ticks, stamps and icons as inline SVG, each under 4 KB. No video, no Lottie, no raster for motion.
- **Dependencies.** Follow the library rule in Section 1. Record the choice, the added bytes and the reason in the report.

---

## 7. Budgets (revised)

- Initial JS (compressed): under 90 KB beyond the framework baseline (unchanged).
- Lazy motion chunks: up to 160 KB compressed total, none loaded before first paint.
- LCP under 2.5 s, CLS under 0.05, INP under 200 ms on the mid-range Android profile (4x CPU, Slow 4G), production build.
- Scroll through the whole page with no run of dropped frames longer than 100 ms on that profile.
- `Save-Data` or `prefers-reduced-data`: skip the pinned sequence's motion, the hero orchestration and pointer parallax; interactions still work.

---

## 8. Truth and safety guardrails (unchanged, restated because motion tempts overreach)

- Stamps, ticks and counters in previews are **illustrative**. Each preview keeps its "Illustrative data" label.
- A stamp that says SAVED, RESUMED, PACK READY or RELEASED appears only where the audit shows that state exists in the real product. If not, use a neutral state name that is real.
- Never imply automatic release of results, automatic marking of theory answers, proctoring, guaranteed zero loss, or that the exam works with no internet forever.
- The permission matrix cells must come from the code. A wrong cell is a blocking defect.
- Student codes and exam keys in previews are invalid samples (not valid under the real check rule).
- No real names, no children's photographs, no competitor names, no invented statistics.
- Nothing in `apps/exam-client`, `apps/school-server`, `apps/installer` or `packages/exam-core` may change; `pnpm check:offline` and `pnpm test:perm` must still pass.
- Do not deploy.

---

## 9. Proof of aliveness (the agent must produce these)

The first build looked fine in tests and still felt dead. So passing tests is not enough. Produce evidence a person can look at.

1. **Scroll-through recording.** With Playwright, record a video (`recordVideo`) of the homepage at 1440 by 900 and at 390 by 844: load, wait 2 s, scroll smoothly to the bottom over 20 s with realistic wheel steps, hover the controls listed in Section 3 Q8, operate the role tabs, the "Pull the plug" demo, the matrix and the FAQ. Save under `docs/marketing/recordings/`.
2. **Frame-difference check.** A script (`scripts/aliveness.mjs`) samples the recording at 10 fps and reports, for every second of the scroll, the mean pixel difference between consecutive frames **after subtracting the scroll offset** (so plain scrolling does not count as motion). Report the percentage of one-second windows that contain real motion (target at least 70 percent while scrolling) and list any run of 3 s or more with none.
3. **Layout rhythm sheet.** Capture a full-page screenshot and a contact sheet of every section, with each section's layout name written beside it, to show that no two adjacent sections share a layout (Q2) and that no gap exceeds the Q11 limit.
4. **Quota table.** In the report, list Q1 to Q11 with the evidence for each (file, screenshot or timestamp in the recording).
5. **Reduced-motion capture.** Screenshots of every section with `prefers-reduced-motion: reduce` showing the full static states (no blank areas).
6. **Metrics.** Lighthouse and a trace on the mid-range profile: LCP, CLS, INP, longest frame, lazy-chunk sizes. Report measured numbers and anything NOT RUN.
7. **Before and after.** Place the first recording's contact sheet beside the new one in `docs/marketing/motion-upgrade-report.md`.

Update `docs/marketing/motion-spec.md` with the new animations, tokens and reduced-motion behaviour for each.

---

## 10. Independent verification (run in a fresh session)

```text
You are an independent verifier for the experience and motion upgrade of the School CBT Platform landing page. You have not seen how it was built. Do not trust the builder's report, recordings or tests. Run the site yourself and write your own scripts under verification/. You may not edit source files.

Fail closed: UNVERIFIED counts as FAIL for MUST items. Every line needs evidence (command output, file and line, screenshot or video timestamp).

MUST
M-01 LIVENESS. Record your own scroll-through at 1440x900 and 390x844 (Playwright recordVideo, 20 s, realistic wheel steps). Compute frame differences with scroll offset removed. Report the share of one-second windows with real motion while scrolling and any stretch of 3 s or more with none. Fewer than 70 percent of windows with motion is a FAIL.
M-02 LAYOUT VARIETY. Screenshot every homepage section. Name its layout. Report any two adjacent sections that share a layout, the number of distinct layouts (at least six), whether a full-width dark band exists, and any vertical gap over 90 px that is not intentional.
M-03 MOMENTS. Confirm the pinned exam-day sequence, the "Pull the plug" demo and the permission matrix exist and work by mouse, touch and keyboard. In the demo, disconnect, power blip, resume and reconnect must all be reachable, and states must never contradict each other (for example "offline" and "results sent" at once). Click every control rapidly in odd orders.
M-04 SCROLL INTEGRITY. Scroll the pinned section by wheel, keyboard, touch emulation and scrollbar drag, both directions. Native speed and direction must never be altered and the page must never trap focus or scroll. The skip link and Prev/Next buttons must work.
M-05 NO-JS AND REDUCED MOTION. With JavaScript off, and separately with prefers-reduced-motion: reduce, and with Save-Data on: every section shows complete, correct content with no blank areas; the pinned sequence is a vertical list; the matrix is complete; previews appear in a final illustrative state.
M-06 TRUTH. For every stamp, tick, counter and state name in the previews, find the real feature in the code or mark it unsupported. For every cell of the permission matrix, compare with the real guards and permission tests. Any wrong cell is blocking. Check every preview carries "Illustrative data". Check no sample student code is valid under the real check-character rule. Check no implied automation, no guarantee, no indefinite-offline claim, no competitor name, no real child data.
M-07 TYPE AND CONTRAST. Measure body text size (17 px desktop, 16 px mobile minimum), the role tabs (16 px, 44 px touch height), the smallest text on the page (14 px minimum) and run an automated contrast check on every text and state. Any failure of WCAG AA is blocking.
M-08 PERFORMANCE. Production build, 4x CPU throttle, Slow 4G: LCP, CLS, INP/TBT, initial JS (under 90 KB beyond baseline), total lazy motion chunks (under 160 KB), longest frame and any run of dropped frames over 100 ms during a full scroll. Confirm no motion code loads before first paint.
M-09 ANIMATION HYGIENE. List every animated CSS property and every JS-driven style write. Only transform, opacity, clip-path, stroke-dashoffset and CSS custom properties that drive them are allowed (plus grid-template-rows for accordions). Find any layout read inside scroll handlers. Confirm idle loops pause off-screen, when the tab is hidden, after 20 s idle and when "Pause animations" is on.
M-10 ACCESSIBILITY. Keyboard-only pass of every interactive element; ARIA tabs pattern with arrow keys; matrix reachable and announced; live regions polite; focus visible and never hidden by sticky bars; axe with zero serious or critical issues on every public page at 390 and 1280 px; state which screen reader was used or mark NOT RUN.
M-11 ISOLATION AND REGRESSION. git diff shows no change under apps/exam-client, apps/school-server, apps/installer, packages/exam-core. pnpm check:offline and pnpm test:perm pass. Marketing code imports nothing authenticated. Typecheck, lint, unit and browser tests pass. No new third-party network request on any public page.
M-12 QUOTAS. Check Q1 to Q11 from the upgrade prompt one by one and report PASS or FAIL with evidence.

SHOULD
S-01 The added animation dependency (if any) is justified, lazy-loaded and its cost reported.
S-02 Copy was not weakened or inflated: no banned phrases, no new claims introduced by the motion work.
S-03 Mobile feel: the pinned story is replaced by a pleasant vertical sequence, not a degraded desktop version.

ATTACKS
Throttle CPU 6x and scroll quickly up and down; resize while the pinned sequence is active; rotate a mobile viewport; toggle reduced motion while open; use browser back and forward during a view transition; zoom to 200 and 400 percent; enable forced colours; block JavaScript chunks that load lazily and check the static fallback holds.

SABOTAGE (scratch copy)
(a) Flip one permission matrix cell to something false. Does a check catch it?
(b) Remove "Illustrative data" from one preview.
(c) Replace a sample code with a valid code.
(d) Animate height on a large element.
(e) Put a layout read in a scroll handler.
(f) Make two adjacent sections use the same layout.
(g) Delete the reduced-motion branch of one component.
Report UNTESTED for any sabotage that nothing catches.

REPORT (verification/motion-run-N.md)
Verdict: PASS / PASS WITH CONDITIONS / FAIL. Table: check id | PASS, FAIL or UNVERIFIED | evidence. Blocking findings, non-blocking findings, what was NOT run and who must run it. Any MUST that is FAIL or UNVERIFIED means FAIL.
```

If verification fails, fix only what the report names and re-run in a new fresh session. After two failed runs, stop and show the owner the reports.

---

## 11. Final report (what the agent hands back)

1. What changed, section by section, with before and after screenshots.
2. The quota table (Q1 to Q11) with evidence.
3. The aliveness numbers (share of windows with motion, longest still stretch).
4. Measured performance, separately from targets.
5. The library decision and its measured cost.
6. Reduced-motion and no-JS screenshots.
7. Truth review of every stamp, tick and matrix cell.
8. Anything NOT RUN and why.
9. Questions that need the owner's decision.

**The owner's own test.** Watch the recording on mute at normal speed. If there is a stretch where nothing on the page responds to the scroll, the work is not finished.
