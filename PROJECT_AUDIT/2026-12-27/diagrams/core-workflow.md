# Audit diagram set

See [system architecture](../06_SYSTEM_ARCHITECTURE.md). The sequence below is intended and partially implemented; end-to-end sync remains blocked/unverified.

```mermaid
sequenceDiagram
  participant Student
  participant ExamClient
  participant SchoolServer
  participant Cloud
  Student->>SchoolServer: login(code, exam key)
  SchoolServer-->>ExamClient: ticket/questions/session bearer
  ExamClient->>SchoolServer: save answers and submit
  SchoolServer->>SchoolServer: mark and persist SQLite/outbox
  Note over SchoolServer,Cloud: later, when connected
  SchoolServer->>Cloud: signed result event + roster/pack delta requests
  Cloud-->>SchoolServer: accepted outcome / changed roster and packs
  Note over Cloud: current delta handler is memory-backed and lacks inspected device guard
```
