# Public website motion and interaction spec

Updated: 28 December 2026

## Motion identity and implementation

The motion identity is a teacher's notebook and marking pen: ruled rows, drawn underlines, checklist ticks, paper cards, and a small sticky note. No animation package was added. CSS keyframes and scroll timelines provide visual movement; React state is used only for explicit interaction and scroll observation. Initial server-rendered content is complete before `motion-ok` is added after hydration.

### Tokens and behaviors

| Element               | Implementation                                                                                                                                                    | Reduced motion / data                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Hero headline         | Short mask reveal; italic headline underline draws after copy; paper and sticky note arrive with a small transform                                                | Static, fully visible; underline shown                                                             |
| Checklist             | Existing notebook checks remain in server HTML; no state is asserted beyond the illustration                                                                      | Static checks remain visible                                                                       |
| Sticky note           | Button flips to a qualification explaining server/network/power requirements and unverified offline acceptance; link moves to the walkthrough                     | Instant state change; no rotation required                                                         |
| Scroll progress       | CSS `animation-timeline: scroll(root block)` scales one fixed blue line                                                                                           | Static line hidden/zero; page scroll unaffected                                                    |
| Workspace tabs        | ARIA tabs with roving focus, arrows/Home/End, moving blue underline, six role-specific mini-previews                                                              | Tabs still work; all links and initial panel are server-rendered; `noscript` links show all routes |
| Import vignette       | Three ruled preview rows draw at staggered scroll progress; local Fix/Undo and Replay controls                                                                    | All preview rows and controls remain visible; no animation                                         |
| Three vignettes       | Independent local pack illustration, answer detail, and generic linked-child selector states; paper-lift on focus/hover                                           | All text stays visible and interactions change immediately                                         |
| Exam-day story        | Eleven semantic beats are an ordinary scroll list; an `IntersectionObserver` updates the sticky illustration label. This does not change scroll position or speed | List stays vertical and complete; stage is not sticky on mobile; state controls remain available   |
| Connection simulation | Disconnect, power-blip, reconnect, answer and reset controls change only local fictional state. No server request is made. Results never say sent/up-to-date      | State changes instantly; complete explanatory copy remains present                                 |
| Try-it demo           | ARIA tabs with arrow keys; question selection, sample layout switch, sample timer, score and question detail; data is local and fictional                         | Final static content remains readable; controls remain usable                                      |
| Permission matrix     | Interactive View-as selector; desktop table and mobile role cards; hover/focus row updates an explanation                                                         | Full matrix remains visible in its responsive representation                                       |
| FAQ                   | Native `details`/`summary`; plus rotates and underline draws on open                                                                                              | Native instant details behavior                                                                    |
| Global pause          | “Pause animations / Play motion” toggles `motion-paused`; it sits in desktop navigation and the expanded mobile menu. There are no idle loops                     | No essential information depends on motion                                                         |

Motion timelines use transforms, opacity, clip paths, and colors. No scroll handler performs layout reads. Scroll tracking uses CSS timelines; the story's observer reads entry intersection data, not layout geometry. There are no custom cursor effects, autoplay, long-running idle loops, or third-party requests.

## Reduced motion, reduced data, and no JavaScript

`prefers-reduced-motion: reduce` disables movement and transitions while leaving all preview states, text, ticks, and marks present. If `navigator.connection.saveData` is true, the runtime applies `reduced-data`; the CSS omits the scroll-timeline motion on the story, hero, and other views. The sticky sequence remains a semantic vertical list. No-JS HTML contains the initial workspace and first demo view, the full eleven-beat list, the complete permission table, all FAQ answers through native details, and regular links. Workspace role links are repeated in a `noscript` list.

## Permission matrix evidence

Each matrix row is backed by current code. “Can” is subject to the applicable school scope. The source of the base role rule is `packages/shared-types/src/auth/abilities.ts` (`ROLE_ABILITIES`); the runtime factory adds `school_id` constraints in `apps/cloud-api/src/modules/auth/abilities/ability.factory.ts`.

| Action                | School Admin | Teacher        | Invigilator   | Student     | Parent                | Evidence / qualifier                                                                                                                                                                                |
| --------------------- | ------------ | -------------- | ------------- | ----------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build questions       | Can          | Assigned only  | Cannot        | Cannot      | Cannot                | Admin `manage Question`; Teacher Question read/create/update/delete/import plus assignment/service checks; Invigilator and Student cloud abilities are empty.                                       |
| Open a sitting        | Can          | Assigned only  | Local console | Cannot      | Cannot                | Admin manages Sitting; Teacher has Sitting `execute` with assignment; Invigilator uses the school-server console, not cloud role abilities.                                                         |
| See answer detail     | Can          | Assigned only  | Cannot        | Own sitting | Released summary only | Admin manages Result; Teacher reads Result and service asserts teacher assignment; student client handles own session answers; parent service returns released result view rather than raw answers. |
| Release results       | Can          | Policy-limited | Cannot        | Cannot      | Cannot                | Admin manages Result. Teacher has release ability, but `ResultsService.assertMayRelease` and `onlyTeacherResults` constrain policy and assignment. Parent service only reads released results.      |
| View a child's result | Can          | Assigned only  | Cannot        | Cannot      | Linked and released   | Admin/Teacher Result abilities and teacher assignment checks; `ParentPortalService` requires guardian link, `can_view_results`, and `status: released`.                                             |

The matrix uses icon plus text, never color alone. Teacher release is deliberately “Policy-limited,” not “Can.” The parent cell does not imply answer-key/raw-answer visibility.

## Motion quota evidence (implementation review)

| Quota | Status                                                | Evidence                                                                                                                                                                                            |
| ----- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1    | PASS by code review                                   | Every homepage section has a preview, illustration, scroll-linked graphic, or interactive control in `apps/cloud-web/app/page.tsx` and `components/public/interactive-stories.tsx`.                 |
| Q2    | PASS by code review; screenshot contact sheet pending | Hero split, tab workspace, import vignette, three-up cards, dark sticky sequence, large demo, matrix, FAQ split, closing band.                                                                      |
| Q3    | PASS                                                  | `.offline-story` is full-width deep blue.                                                                                                                                                           |
| Q4    | PASS by implementation review                         | Sticky eleven-beat stage, local connection simulation, permission matrix. Mouse/keyboard runtime verification pending.                                                                              |
| Q5    | PASS in supported CSS timeline browsers               | `.public-scroll-progress` uses `scroll(root block)`. Cross-browser fallback not verified.                                                                                                           |
| Q6    | PASS by code review; recording pending                | `motion-ok` orchestration delays the SSR-visible hero copy, paper and sticky note.                                                                                                                  |
| Q7    | PASS in supported CSS timeline browsers               | Root scroll progress; import-row progress; dark-band transition; sticky stage and closing notebook view progress.                                                                                   |
| Q8    | Local interaction smoke passed; independent audit pending | The browser smoke exercised the permission matrix role selector, keyboard workspace/demo tabs, and explicit offline/story controls; axe and manual assistive-technology review remain pending. |
| Q9    | Partial                                               | Hero mask/paper, import draw, vignettes lift, offline band/stage, demo panel shift, matrix reveal, FAQ underline and closing paper have distinct treatments; all entrance timings not yet captured. |
| Q10   | Local interaction smoke passed; independent audit pending | Browser smoke exercised workspace and exam-demo tabs, offline-story controls, sample answer/review, and matrix role selection. Import/vignette interaction coverage is described in `verification.json`. |
| Q11   | UNVERIFIED                                            | Full-page captures exist at desktop and mobile widths, but section-boundary gap measurements and frame-by-frame motion timing have not been captured.                                               |

## Verification limits

The local Chromium DevTools Protocol smoke captures desktop, mobile, reduced-motion, and no-JavaScript screenshots and checks interaction states. The current environment has no Playwright package or `ffmpeg` command available. Therefore this spec does not claim the requested 20-second recordings, frame-difference percentages, automated contrast/axe results, or throttled Lighthouse/trace metrics. Those remain outstanding evidence work, rather than being inferred from a successful build.
