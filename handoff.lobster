name: handoff-ledger
steps:
  - id: initial
    command: python3 ledger.py fixture.json --at 2026-12-21T08:20:00+05:30
  - id: snapshot
    command: node state.mjs save
    stdin: $initial.stdout
  - id: revised
    command: python3 ledger.py revised.json --at 2026-12-21T08:20:00+05:30
  - id: changes
    command: node state.mjs compare
    stdin: $revised.stdout
  - id: accept
    approval:
      prompt: Accept this shift handoff? Open escalations and review items are attached.
      require_different_approver: true
    stdin: $changes.json
  - id: seal
    command: node signoff.mjs
    stdin: $changes.stdout
    when: $accept.approved
