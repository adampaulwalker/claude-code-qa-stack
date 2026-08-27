---
name: systematic-debugging
description: Use when encountering any bug, test failure, or unexpected behavior. Enforces root cause investigation before fixes. 4-phase process. Triggered by build/QA failures.
allowed-tools:
  - Bash
  - Read
  - Glob
  - Grep
---

# Systematic Debugging

## Overview

Random fixes waste time and create new bugs. Quick patches mask underlying issues.

**Iron Law: NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST.**

If you haven't completed Phase 1, you cannot propose fixes. Violating the letter of this rule is violating the spirit.

## When to Use

Use for ANY technical issue:
- Test failures
- Build failures
- Bugs found during QA
- Unexpected behavior
- Performance problems
- Integration issues

**Use this ESPECIALLY when:**
- Under time pressure (emergencies make guessing tempting)
- "Just one quick fix" seems obvious
- You've already tried multiple fixes
- Previous fix didn't work

## The Four Phases

### Phase 1: Root Cause Investigation

**BEFORE attempting ANY fix:**

1. **Get a second opinion first (optional).** If you have a second-model debugging or review tool available, send it the error, stack trace, and relevant file paths raw - let another model analyze before you form hypotheses. Otherwise skip to step 2.

2. **Read error messages completely.** Don't skip past errors or warnings. Read stack traces top to bottom. Note line numbers, file paths, error codes.

3. **Reproduce consistently.** Can you trigger it reliably? What are the exact steps? If not reproducible, gather more data - don't guess.

4. **Check recent changes.** `git diff`, recent commits, new dependencies, config changes. What changed that could cause this?

5. **Trace data flow backward.** Where does the bad value originate? What called this with bad data? Keep tracing up until you find the source. Fix at source, not at symptom.

### Phase 2: Pattern Analysis

1. **Find working examples.** Locate similar working code in the codebase. What works that's similar to what's broken?

2. **Compare against references.** If implementing a pattern, read the reference implementation COMPLETELY. Don't skim.

3. **Identify differences.** What's different between working and broken? List every difference, however small.

### Phase 3: Hypothesis Testing

1. **Form a single hypothesis.** State clearly: "I think X is the root cause because Y." Be specific.

2. **Test minimally.** Make the SMALLEST possible change to test. One variable at a time. Don't fix multiple things at once.

3. **Verify.** Did it work? Yes -> Phase 4. No -> new hypothesis. DON'T add more fixes on top.

4. **3-fix escalation rule.** If 3+ fixes have failed, STOP. This is an architectural problem, not a tactical one. Question the fundamental approach. Discuss with the user before attempting more fixes.

### Phase 4: Implementation

1. **Write a failing test** that reproduces the bug.
2. **Implement the fix** addressing the root cause identified in Phase 1.
3. **Add defense-in-depth** - validation at multiple layers to make the bug structurally impossible.
4. **Verify** - run the test, run the full suite, confirm the fix.

## Iron Laws

| Excuse | Reality | Correct Action |
|--------|---------|----------------|
| "Issue is simple, skip the process" | Simple issues have root causes too. Process is fast for simple bugs. | Follow all 4 phases. |
| "Emergency, no time" | Systematic debugging is FASTER than guess-and-check thrashing. | The process IS the fast path. |
| "Just try this first" | First fix sets the pattern. Do it right from the start. | Phase 1 first. Always. |
| "I see the problem, let me fix it" | Seeing symptoms != understanding root cause. | Trace to root cause before fixing. |
| "One more fix attempt" (after 2+) | 3+ failures = architectural problem. Stop fixing symptoms. | Escalate. Question the approach. |

## Red Flags - STOP and Return to Phase 1

If you catch yourself:
- Proposing solutions before tracing data flow
- Adding multiple changes without verifying each
- Thinking "it's probably X" without evidence
- Fixing where the error appears instead of where it originates
- Trying a 4th fix without questioning architecture

**ALL of these mean: STOP. Return to Phase 1.**

## Integration

- **Build failures:** When a build encounters test failures or errors, invoke this skill before attempting fixes.
- **QA failures:** When `/qa` finds bugs, use Phase 1 before the fix loop.
- **Second-model diagnosis (optional):** If you have a second-model review or debugging tool available, use it in Phase 1 - multiple model perspectives catch blind spots - and again in Phase 3 to validate hypotheses on complex issues. Otherwise skip.
