#!/usr/bin/env bash
# Proves the OpenClaw agent path: the workspace skill loads as Ready in the real
# OpenClaw CLI, and the two-message handoff (check now, accept later in a new
# process) refuses the outgoing lead and seals for the incoming lead.
set -euo pipefail
cd "$(dirname "$0")"
OC=.runtime/node_modules/openclaw/openclaw.mjs
export OPENCLAW_STATE_DIR="$(mktemp -d)"
export OPENCLAW_CONFIG_PATH="$OPENCLAW_STATE_DIR/openclaw.json"
printf '{"agents":{"defaults":{"workspace":"%s"}}}\n' "$PWD" > "$OPENCLAW_CONFIG_PATH"
node "$OC" skills info handoff-ledger 2>/dev/null | tee /tmp/skill-info.txt | head -3
grep -q 'handoff-ledger ✓ Ready' /tmp/skill-info.txt

rm -rf .handoff
node handoff.mjs check --outgoing ananya.rao | tail -2
set +e; node handoff.mjs accept --by ananya.rao; code=$?; set -e
test "$code" -eq 2 || { echo "self-approval was not refused"; exit 1; }
node handoff.mjs accept --by dev.patel | tee /tmp/sealed.txt
grep -q 'sha256 463cd3c44132' /tmp/sealed.txt
test ! -e .handoff/pending.json
echo "Agent path verified"
