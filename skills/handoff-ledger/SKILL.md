---
name: handoff-ledger
description: Run the marketing-ops shift handoff check with Lobster, post what is blocked, and seal it only when a different person accepts.
user-invocable: true
metadata: { "openclaw": { "requires": { "bins": ["node", "python3"] } } }
---

# Handoff Ledger

Use this when the outgoing shift lead asks for a handoff check ("run the handoff", "/handoff-ledger"), or when someone in the chat accepts or asks about a waiting handoff.

The workflow is `handoff.lobster` in the repository root, two levels above this skill (`{baseDir}/../..`). It runs through the OpenClaw Lobster plugin and pauses at an approval gate with `require_different_approver: true`.

## Start a handoff

Use the `exec` tool with the sender's handle (lowercase, for example `ananya.rao`):

```bash
node {baseDir}/../../handoff.mjs check --outgoing <sender-handle>
```

Post the output as it is: the counts line, the table and the waiting line. Do not reword a decision. ESCALATE means a person has to act now; HOLD means proof is missing; REVIEW means a person still checks the evidence before anything runs.

## Accept a handoff

Only when a person other than the outgoing lead says they accept, run:

```bash
node {baseDir}/../../handoff.mjs accept --by <that-person's-handle>
```

- Never run `accept` on your own initiative, and never with the outgoing lead's handle.
- Exit code 2 with `REFUSED` means Lobster rejected the approver. Post the line and ask the incoming lead to accept.
- On `SEALED`, post the three lines. `handoff-record.json` holds the record and its SHA-256.

## Check what is waiting

```bash
node {baseDir}/../../handoff.mjs status
```

## Limits

The data is fictional. Nothing here sends a message or touches a production system. The check confirms that a proof reference exists; a person still opens the evidence and decides.
