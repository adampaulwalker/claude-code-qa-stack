# Claude Code QA Stack

Skills for testing software that Claude Code builds - so the person prompting isn't also the person catching every bug.

Atlantic Labs AI uses these in production client work. They cover four jobs:

| Skill | What it does |
|---|---|
| `qa` | A testing agent that opens your app in a real browser, works through it like a user, compares what it sees against your written goals, deliberately tries to break things, and loops test → fix → retest with the building agent until everything passes. |
| `discovery` | Extracts a complete, written contract of what "correct" looks like from any source (an existing app, a spec, designs) before any code is written - so the build has something objective to be tested against. |
| `tdd` | Test-driven development: the test is written first and must fail, then the code makes it pass. |
| `systematic-debugging` | A root-cause-first debugging method that stops the fix-the-symptom loop. |
| `visual-regression` | Screenshot comparison so visual changes are caught, not guessed at. |

## Install

Copy any skill folder into `~/.claude/skills/` (or your project's `.claude/skills/`). Claude Code discovers it automatically. Invoke with `/qa`, `/discovery`, etc.

The browser-based skills need the Playwright MCP:

```
claude mcp add playwright -- npx @playwright/mcp@latest --browser chromium --isolated
```

## Tripwire gates

The `hooks-example/` folder shows how to make the checks unskippable: two small gate scripts (block `git push` until QA has passed, block "done" while the checklist has open items) plus the settings snippet that wires them into Claude Code's hooks. See `hooks-example/README.md`.

## The idea behind them

The agent that builds should never be the agent that certifies. Run QA in a separate subagent with its own context, give it the written goals rather than the builder's claims, and make it report failures back instead of asking a human to screenshot every error.

MIT licensed. Use freely.
