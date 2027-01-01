# Public website story bible

## Core story

The school assessment story follows work that already exists in the product: a teacher prepares questions and an exam; the school team prepares the local lab; students use the school-provided exam address; teachers review results and manually mark assigned-course essay answers; an authorised school user releases results; parents see released results for linked children.

The page keeps the visual language of a working notebook and a clear school-day sequence. White paper, deep navy type, and blue details carry through every section. The notebook is an illustration, not a screenshot or customer artifact.

## Audience and promise

The public site helps School Admins, teachers, parents, Platform Owners, students, and invigilators understand where their work happens and how assessment work connects. It must not promise that the complete local exam workflow has passed operational acceptance. Until an owner changes `SITE_MODE`, the exact prelaunch note is shown: “These pages describe how the platform is designed to work.”

## Evidence-backed beats

1. Prepare and organise a question bank; current import code accepts `.docx` and `.xlsx` for review.
2. Build an exam and prepare a pack for a school server.
3. Use the local exam client and invigilator console for a school lab sitting.
4. Sync records when connected; review objective marks and manually mark essays in assigned courses.
5. Release reviewed results and show linked parents released results.

These are implementation-backed beats, not end-to-end deployment certification. The public copy uses “designed for” where runtime proof is missing.

## Boundaries

- Do not say students finish a sitting through an internet outage until the blocked-network proof gate passes.
- Do not promise recovery after power/server restart, moving to another PC, zero lost answers, or answer-key secrecy without the required demonstrations.
- Do not imply that the homepage demo contacts the API, changes actual connectivity, persists a result, or sends a result to a parent. It uses fictional local state only.
- Do not invent school names, customer stories, testimonials, metrics, support details, prices, legal terms, or deployment readiness.
- Do not call essay marking automatic. The current workflow is manual teacher marking.
- Keep school-server invigilator and student flows distinct from cloud portals.

## Visual and motion language

Retain the editorial notebook hero from the previous landing page, with the current white-and-blue palette. Use restrained transitions on controls and small state changes only. No scroll hijacking, autoplay, or motion-dependent content. All workflow steps remain readable as normal page content and keyboard operable.
