# Bug register

| ID | Finding | Expected / observed | Severity / confidence |
|---|---|---|---|
| B01 | Auth principal mismatch | Guard writes `request.auth`; question handlers and some exam handlers access `req.user`; declared request type has no `user`. Authenticated calls can fail when handler dereferences it. | Critical / high (static source evidence; runtime reproduction pending) |
| B02 | Fixed tenant/actor IDs in exam controller | Calls should use authenticated principal; most class/exam/sitting handlers pass `'school-id'` and `'user-id'`. | Critical / high |
| B03 | Cloud sync delta route lacks device signature and tenant scope | School device sync should authenticate and scope by school; inspected `SyncController` has no guard/context and global store. | Critical / high |
| B04 | Cloud/web exam interfaces are placeholders | User tasks expected by MVP have no implemented page/client. | High / high |
| B05 | Permission metadata absent on examined question/exam controllers | `AbilitiesGuard` passes when no rule exists; routes rely on auth only and service-level scoping. | High / high; enumerate every route before repair |

No active exploit testing or production probing occurred. B01/B03 are source-confirmed defects; exact HTTP failure and exposure require isolated tests.
