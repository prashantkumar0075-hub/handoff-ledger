# Handoff Ledger

**A shift-change check for marketing operations, run by OpenClaw Lobster, with a four-eyes approval gate.**

At 08:20 the Linden renewal audience has a QA reference and a team assigned. It looks ready. The check is due at 09:00, and the first person on that team starts at 09:30. Handoff Ledger catches that gap before the outgoing lead logs off, shows what changes when the roster is fixed, and will not let the outgoing lead approve her own handoff.

Entry for the [OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16), Workshop Wonders track. All records are fictional.

## What OpenClaw does

```mermaid
flowchart TD
  initial["initial: classify the 08:20 queue (ledger.py)"]
  snapshot["snapshot: save it to the OpenClaw JSON store"]
  revised["revised: classify again with the fixed roster and QA-411"]
  changes["changes: compare with the saved state"]
  accept{"accept: approval gate, different approver required"}
  seal["seal: SHA-256 handoff record"]
  initial --> snapshot --> revised --> changes --> accept -->|approved| seal
```

The official OpenClaw Lobster plugin (`@openclaw/lobster@2026.12.16`) runs `handoff.lobster`:

1. **initial**: `ledger.py` sorts the 08:20 queue into ESCALATE, HOLD or REVIEW. A completed task drops out.
2. **snapshot**: the queue is saved through OpenClaw's `writeJsonFileAtomically` JSON store.
3. **revised**: the same classifier runs on the revised roster (Dev Patel starts at 08:30) and evidence list (QA-411 attached).
4. **changes**: the comparison loads the saved state and rejects mismatched task IDs.
5. **accept**: Lobster pauses with a resume token. `require_different_approver: true` means Ananya Rao, the outgoing lead, cannot accept her own handoff. Lobster refuses her and accepts Dev Patel.
6. **seal**: once accepted, `signoff.mjs` writes `handoff-record.json` with who handed over, who accepted, what stays open, and a SHA-256 over the exact before and after queues.

| Campaign | Original shift | Revised shift |
| --- | --- | --- |
| Westmere (HO-104) | Overdue at 08:15 | Still escalated |
| Linden (HO-102) | No coverage before 09:00 | Dev starts at 08:30, ready for review |
| Harborline (HO-101) | Suppression proof missing | QA-411 attached, ready for review |
| Northline (HO-103) | Ready for review | Unchanged |

Three blockers become one. Westmere is the control: a better roster cannot undo a missed deadline.

## Run it

Linux with Node 22+ (CI uses 24) and Python 3.11+. No Gateway, model, account or paid service.

    npm install --prefix .runtime --ignore-scripts --no-audit --no-fund openclaw@2026.12.16 @openclaw/lobster@2026.12.16
    python3 -m unittest -v
    node demo.mjs
    python3 verify.py

Expected output of `node demo.mjs`:

    initial    3 blocked · 1 for review
    snapshot   4 tasks saved to the OpenClaw JSON store
    revised    1 blocked · 3 for review
    changes    HO-102, HO-101 cleared
    PAUSED     Accept this shift handoff? Open escalations and review items are attached.
    BLOCKED    Workflow step accept approval must be granted by someone other than 'ananya.rao'
    SEALED     accepted by dev.patel · open HO-104 · sha256 463cd3c44132

![Terminal replay of node demo.mjs and verify.py](docs/handoff-ledger-replay.gif)

`verify.py` checks the receipt, the saved state, every decision, the refused self-approval and recomputes the seal. `example.json` is one verified receipt; a repeat run produces the same seal. CI replays all of this on every push.

**Try the boundary:** set Dev's revised start in `revised.json` to `09:00`. Linden returns to ESCALATE because zero minutes remain to do the check.

## Use it from an OpenClaw agent

The repository is also an OpenClaw workspace. `skills/handoff-ledger/SKILL.md` teaches the agent the handoff, so the outgoing lead can ask for it in chat and the incoming lead can accept it later, from their own message.

```mermaid
sequenceDiagram
  participant A as Ananya (outgoing)
  participant O as OpenClaw agent
  participant L as Lobster
  participant D as Dev (incoming)
  A->>O: /handoff-ledger
  O->>L: handoff.mjs check --outgoing ananya.rao
  L-->>O: paused at the approval gate
  O-->>A: 1 blocked, 3 for review (table)
  A->>O: "I'll accept it myself"
  O->>L: accept --by ananya.rao
  L-->>O: REFUSED: needs someone other than ananya.rao
  D->>O: "Accepting the handoff"
  O->>L: accept --by dev.patel
  L-->>O: SEALED, sha256 463cd3c44132
```

Point an agent workspace at this folder, run the `npm install` line above, and the skill shows as **Ready** in `openclaw skills info handoff-ledger`. The agent uses its `exec` tool to call `handoff.mjs`, which runs the official Lobster plugin and keeps the paused approval in `.handoff/pending.json`, so the accept can arrive hours later in a new process. A second handoff can't be opened while one is waiting.

    node handoff.mjs check  --outgoing ananya.rao
    node handoff.mjs accept --by ananya.rao   # exit 2: REFUSED
    node handoff.mjs accept --by dev.patel    # SEALED · sha256 463cd3c44132

`./agent-check.sh` proves this path with the real OpenClaw CLI (Node 24.16+): the skill loads as Ready, the self-approval is refused in a separate process, and the seal matches `example.json`. CI runs it on every push.

## Limits

Fictional data only. Nothing connects to Salesforce or any production system, and nothing sends a message. The ledger checks that a proof reference exists; a person still inspects the evidence and decides. Review is always a human decision.

## Credits

Built by Prashant Kumar with help from OpenAI's ChatGPT and Anthropic's Claude for development, testing and drafting. Uses OpenClaw and the OpenClaw Lobster plugin (MIT). MIT licensed.
