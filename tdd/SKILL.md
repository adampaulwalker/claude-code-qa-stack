---
name: tdd
description: Test-driven development workflow enforcing red-green-refactor, failing test before production code, and deletion of untested code. Use for any feature, fix, or refactor that changes behavior or logic. Exceptions require explicit user approval.
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - AskUserQuestion
  - Skill
---

# Test-Driven Development (TDD)

## Overview

TDD is mandatory. The cycle is RED -> GREEN -> REFACTOR.

**Iron Law: NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST.**

## When to Use

Use for ALL code changes that affect behavior:
- New features
- Bug fixes
- Refactors with behavior risk
- Any logic change

## Exceptions (require explicit user approval)

- Pure formatting changes (no behavior change)
- Comment-only edits
- Documentation-only changes
- Build/dependency changes with no runtime behavior impact

## The TDD Cycle

1. **RED**
   - Write the smallest failing test that describes the desired behavior.
   - Confirm it fails for the right reason.

2. **GREEN**
   - Write the minimal production code to pass the test.
   - No extra behavior.

3. **REFACTOR**
   - Clean up code and tests without changing behavior.
   - Re-run tests to confirm stability.

**Delete-first rule:** Any production code written without a failing test must be deleted and re-written under RED. No exceptions, no reference copies.

## Iron Laws

| Excuse | Reality | Correct Action |
|--------|---------|----------------|
| "I can sketch it first, test later" | Un-tested code becomes permanent. | Delete it. Start with a failing test. |
| "It's obvious, no test needed" | Obvious failures ship fast. | Write the failing test. |
| "We don't have time for tests" | You don't have time for rework. | TDD is the fastest path. |
| "I'll add tests after it works" | After it works = never. | Red first. Always. |
| "This is just a small change" | Small changes break big things. | Write the test. |
| "This is a refactor, tests aren't needed" | Refactors with behavior risk require tests. | Write the failing test first. |

## Red Flags - STOP

If you catch yourself:
- Writing production code before a failing test
- Expanding scope during GREEN
- Skipping REFACTOR because it "already passes"
- Keeping code written outside the RED phase
- Keeping "reference" code in comments or scratch files

**STOP and return to RED.**

## Integration

- **Design first:** For new features or complex changes, produce an approved spec before TDD begins (a design/brainstorm step with explicit user approval). The spec's tests/verification section defines the initial RED phase. Trivial fixes may skip the design step but never skip TDD.
- **Verification freshness gate:** The failing test must be run on the current codebase (no stale runs). Re-run after GREEN and after REFACTOR.
- **Second-model review (optional):** If you have a second-model code review tool available (e.g., another LLM reviewing the diff), have it review the test strategy and the final diff. Otherwise skip.
- **Systematic debugging:** If a test fails unexpectedly, switch to `/systematic-debugging` before fixing.
- **Evidence:** Keep test outputs (with counts and exit codes) as evidence of verification - "tests pass" without output is not evidence.

