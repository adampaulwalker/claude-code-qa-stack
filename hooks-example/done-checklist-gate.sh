#!/bin/bash
# done-checklist-gate.sh - Stop hook
# Blocks the agent from finishing while the success-criteria file has unchecked items.
# Exit 2 = block stopping; stderr is shown to Claude as the reason.

INPUT=$(cat)
CWD=$(echo "$INPUT" | jq -r '.cwd // empty' 2>/dev/null)
cd "${CWD:-.}" 2>/dev/null || exit 0

CRITERIA="SUCCESS-CRITERIA.md"
[[ -f "$CRITERIA" ]] || exit 0   # no checklist in this project - nothing to enforce

OPEN=$(grep -c '^\- \[ \]' "$CRITERIA" 2>/dev/null || echo 0)
if (( OPEN > 0 )); then
  echo "BLOCKED: $CRITERIA still has $OPEN unchecked item(s). Verify each one (or mark it explicitly out of scope with a note) before finishing." >&2
  exit 2
fi
exit 0
