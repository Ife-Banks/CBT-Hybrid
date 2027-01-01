# Motion upgrade verification run 1

Date: 28 December 2026
Environment: local production build, Cloud Web at `http://localhost:3001`, Edge headless through Chrome DevTools Protocol.

## Verdict

**FAIL for the brief's complete independent-verification gate; local implementation and smoke checks pass.** The brief treats missing evidence as a failed gate. This verdict does not mean the page failed to build or the exercised interactions failed.

## Evidence observed

| Check | Result |
|---|---|
| Typecheck / production build | Pass; 14 static routes |
| Browser viewport smoke | Pass; 32 checks across 320, 375, 390, 768, 1024, 1280, 1440, and 1920 CSS px on four public routes |
| Local link check | Pass; 61 links |
| Interaction smoke | Pass; keyboard tabs, navigation focus return, offline story state sequencing, local demo/review, permission role selector, FAQ, and scroll progress |
| Reduced motion / no JavaScript | Semantic content retained and screenshots captured |
| Browser errors | 0 |
| Text audit | Minimum visible size 11px |
| Offline-reference check | Pass |
| Permission/auth tests | Pass; 13 tests |
| Screenshots | 12; see `PROJECT_AUDIT/public-website/verification.json` and `contact-sheet.png` |

## Not verified

No Playwright video, ffmpeg frame analysis, independent axe/contrast scan, Lighthouse trace, or measured section-gap report was produced. No existing baseline recording was found. The local checks above do not replace those requested independent artifacts. Connection interruption is a UI simulation only; no real offline exam behavior or recovery was exercised. The overall motion-evidence gate therefore remains failed/unverified pending those tools and a real acceptance environment.
