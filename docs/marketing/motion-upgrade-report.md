# Landing page motion and interaction upgrade report

Updated: 28 December 2026

The follow-up experience brief is implemented on the Cloud Web public site. The white, navy, and blue palette and notebook hero remain. Page motion follows the marking-pen motif and supports reduced-motion, reduced-data, keyboard, and no-JavaScript states.

The homepage now includes keyboard-operable workspace and exam-demo tabs, a fictional question-import preview, three role/product vignettes, an 11-beat exam-day walkthrough, a clearly labeled local-only connection simulation, a permission matrix, FAQ, and final workspace links. The motion pause control is available in the navigation; on narrow screens it appears inside the opened menu so it does not obscure the artwork. `prefers-reduced-motion` forces animated reveals into their visible static state. Interactive content remains present in server-rendered HTML.

The hero was refined to match the supplied reference: a larger editorial serif headline on the left, a wider tilted notebook with the blue sticky note and pencil on the right, and larger notebook labels. The hero grid, responsive breakpoints, spacing, and type scale now use Tailwind v4 utilities in the page markup. The Features, How it works, and Who it’s for page layouts use responsive Tailwind utilities as well; CSS remains for the custom notebook illustration, shared visual details, and motion. The layout stacks cleanly on narrow screens.

The shared public header now animates an underline on hover, keyboard focus, and the current route, while hash links use smooth scrolling unless reduced motion is requested. On mobile, the menu expands beneath the brand row; the animation control remains fixed at the bottom right.

The connection controls change only the illustration. They do not call a server, disconnect a real network, prove offline completion, or establish recovery behavior. Student/child examples use generic fictional content. The permission matrix wording reflects the current role abilities and service-level assignment/release constraints documented in `motion-spec.md`.

## Local verification

- Cloud Web typecheck and production build passed; 14 static routes generated.
- Browser smoke run against `http://localhost:3001`: 32 viewport/page combinations (320 through 1920 px), 61 local links, interaction checks passed, reduced-motion and no-JavaScript captures completed, zero browser errors, 12 screenshots.
- A text-size audit after the final build reports a minimum visible text size of 12px across checked public pages; the 320px viewport has no document overflow.
- `pnpm check:offline` passed.
- Shared auth/permission tests passed (13 tests).
- Screenshots and machine-readable output are in `PROJECT_AUDIT/public-website/`; the contact sheet is `contact-sheet.png`.

## Remaining evidence and launch gates

This environment did not have Playwright, ffmpeg, axe, or Lighthouse available. There is no verified baseline recording. The requested 20-second motion recordings, frame-difference timing, independent contrast/accessibility scan, and throttled performance trace are therefore not claimed. Q11 section-gap measurements also remain unverified. See `verification/motion-run-1.md` for the evidence verdict. This is a local implementation and smoke test, not a public launch approval. Keep `SITE_MODE=prelaunch` until product/runtime acceptance and owner approval are recorded.
