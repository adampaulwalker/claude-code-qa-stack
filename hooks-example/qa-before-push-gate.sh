#!/bin/bash
# qa-before-push-gate.sh - PreToolUse hook (matcher: Bash)
# Blocks `git push` unless a QA pass marker exists and is newer than the last commit.
# Exit 2 = block the tool call; stderr is shown to Claude as the reason.

INPUT=$(cat)
CMD=$(echo "$INPUT" | jq -r '.tool_input.command // empty' 2>/dev/null)

# Only gate pushes; let everything else through.
case "$CMD" in
  *"git push"*) ;;
  *) exit 0 ;;
esac

CWD=$(echo "$INPUT" | jq -r '.cwd // empty' 2>/dev/null)
cd "${CWD:-.}" 2>/dev/null || exit 0

MARKER=".qa-passed"
if [[ ! -f "$MARKER" ]]; then
  echo "BLOCKED: no QA pass recorded. Run the QA flow (/qa with the success-criteria file) until it passes; it writes $MARKER. Then push." >&2
  exit 2
fi

LAST_COMMIT=$(git log -1 --format=%ct 2>/dev/null || echo 0)
MARKER_TIME=$(stat -f %m "$MARKER" 2>/dev/null || stat -c %Y "$MARKER" 2>/dev/null || echo 0)
if (( MARKER_TIME < LAST_COMMIT )); then
  echo "BLOCKED: the QA pass predates the latest commit, so the current code is untested. Re-run the QA flow, then push." >&2
  exit 2
fi
exit 0
