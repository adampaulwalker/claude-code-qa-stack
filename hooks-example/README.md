# Tripwire gates (hooks example)

The skills in this repo tell Claude *how* to test. Hooks are what make the checks unskippable: small scripts that Claude Code itself runs at fixed moments - right before a tool action, or when the agent tries to finish - and a failing script blocks the action. The model never gets a vote, because the harness runs the script, not the model.

Two example gates are included:

| File | Event | What it enforces |
|---|---|---|
| `qa-before-push-gate.sh` | `PreToolUse` on Bash | Blocks `git push` until a QA pass has been recorded (a `.qa-passed` marker newer than the last commit) |
| `done-checklist-gate.sh` | `Stop` | Blocks the agent from finishing while the success-criteria file still has unchecked `- [ ]` items |

## Install

1. Copy the two scripts somewhere stable, e.g. `~/.claude/hooks/`, and `chmod +x` them.
2. Merge this into `~/.claude/settings.json` (or the project's `.claude/settings.json`):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [{ "type": "command", "command": "bash ~/.claude/hooks/qa-before-push-gate.sh" }]
      }
    ],
    "Stop": [
      {
        "matcher": "*",
        "hooks": [{ "type": "command", "command": "bash ~/.claude/hooks/done-checklist-gate.sh" }]
      }
    ]
  }
}
```

3. Have your QA flow write the marker when it passes: `date +%s > .qa-passed` (the `/qa` skill's fix-loop mode is the natural place).

## How blocking works

A `PreToolUse` hook receives the pending tool call as JSON on stdin. Exit code `2` blocks the call, and whatever the script wrote to stderr is fed back to Claude as the reason - so write the reason as an instruction ("run /qa first"). Exit `0` lets the action through. `Stop` hooks work the same way when the agent tries to end its turn.

Adapt freely: the pattern is always *marker file written by the check that passed, gate script that refuses the risky action unless the marker is fresh*.
