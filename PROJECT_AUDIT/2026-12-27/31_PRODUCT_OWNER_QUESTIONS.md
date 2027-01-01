# Product owner questions

| ID | Decision | Why / options | Recommended default | Blocks |
|---|---|---|---|---|
| Q01 | Which spec copy is canonical? | Several `(1)` duplicates differ; keep original/newest/diff and merge | Reconcile by requirements and Git history, record one canonical copy | Documentation changes |
| Q02 | Who approves questions and who releases results? | PRD leaves approval/release roles open; admin only vs class teacher | Preserve documented least privilege until confirmed | Role policy/UI |
| Q03 | Is email/SMS/WhatsApp delivery required for first pilot? | Invitations/parent notifications currently lack real delivery | Choose one pilot channel and sandbox provider; retain manual path only for controlled demo | Invites/notifications |
| Q04 | Are student scores shown immediately on submit? | PRD explicitly open; score visibility affects integrity/privacy | Hide pending admin release by default | Exam completion screen |
| Q05 | What grade scale and retention period apply? | School-specific policy and PRD open questions | Make configurable and get school approval | Result launch |
| Q06 | Does MVP include online fees? | Requirements place fees in Phase 2 | Defer fees | No MVP block |
| Q07 | Which target Windows/Chrome versions and minimum hardware are guaranteed? | Installer/UI specs mention compatibility but no site survey | Run site survey and pin support matrix | Installer/pilot |
| Q08 | What is the pilot school/size and recovery target? | Needed to judge 30-user load and replacement target | Choose a representative school after lab survey | Acceptance planning |

No business model, price or cloud provider contract was confirmed by this local evidence. Architecture and provider specifics should remain implementation choices unless they alter the pilot requirements.
