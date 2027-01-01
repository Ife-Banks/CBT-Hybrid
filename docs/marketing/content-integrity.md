# Public website content integrity

Updated: 28 December 2026

| Public claim or presentation | Evidence | Decision |
|---|---|---|
| Question banks, exam planning, and imports | Teacher and School Admin routes; question and import APIs/services | Describe as implemented in code; `.docx` and `.xlsx` import has row review. Do not imply a verified live import run. |
| Local exam sitting | Exam client, school-server exam and console modules | Say “designed for prepared sittings served over the school network”; name server, local network, and power requirements. |
| Offline completion | Product specifications and architecture, but no blocked-network end-to-end proof in this pass | Explicitly state full offline acceptance remains unverified. The demo toggle is display-only. |
| Essay marking | Teacher portal and results service | Manual teacher marking for assigned courses; never auto-marked essays. |
| Parent results | Parent portal and guardian/result authorization code | Say parents can view linked children's released results. Do not imply draft visibility or claim a live two-child demonstration. |
| School onboarding | Platform Owner route and first-admin invitation claim code | Managed invitation flow; no public self-service sign-up claim. |
| Brand | Public pages previously used “Schooldesk”; product docs inspected do not establish an approved product name | Public pages use the neutral `School CBT Platform` placeholder in one central config until owner confirms a brand. Portal metadata/UI is unchanged. |
| Contact, pricing, legal pages, customer proof | No approved values or evidence found in repository | Omit; do not manufacture placeholders that appear real. |
| Operational status | No `DATABASE_URL` and no seeded demo command in this workspace | Keep `SITE_MODE` at `prelaunch`; do not label features SHIPPED. |

The detailed evidence and unresolved product claims are in [`feature-inventory.md`](./feature-inventory.md). The governing narrative and motion decisions are in [`story-bible.md`](./story-bible.md) and [`motion-spec.md`](./motion-spec.md).
