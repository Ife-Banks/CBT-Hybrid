# Application reports — cloud-web, exam-client and shared packages

## cloud-web

`apps/cloud-web/public/index.html` explicitly calls itself a placeholder. Package scripts serve/copy static files; typecheck and test call `scripts/noop.mjs`. The package manifest has no Next.js/React/Tailwind/Radix/TanStack dependencies. Admin, teacher, parent and platform-owner UI journeys are absent. Cloud API endpoints exist for several related domains, but API route existence does not establish readiness; critical auth/tenant/sync issues and unimplemented invitation claim remain. No browser review.

## exam-client

`apps/exam-client/public/index.html` explicitly calls itself a placeholder. Package scripts serve/copy static files; typecheck and test are no-op. Manifest does not include React or Vite. Student code/key entry, instructions, question screen, autosave/resume and submit UI are absent even though school-server exam API exists and has fresh E2E coverage. Chrome 109/browser behavior unverified.

## packages/ui

`src/index.ts` is a minimal placeholder export; design tokens and components have not been built. Manifest has no React runtime dependency.

## packages/test-fixtures and demo

`packages/test-fixtures` manifest describes sample files/demo builders/load clients; source coverage is partial and the claimed full fixture catalogue is not verified. `demo/` includes an interactive prototype and Phase demo scripts; it is not the production UI. Keep demo artifacts separate from release output and inspect before relying on the prototype as acceptance evidence.

## remaining shared packages

`packages/exam-core`: substantial pure TS algorithms/pack/crypto; 104 fresh tests pass. `packages/shared-types`: contracts/schema/permissions; 35 fresh tests pass. `packages/config`: shared TypeScript base configuration. Both frontends and package UI remain unfinished.
