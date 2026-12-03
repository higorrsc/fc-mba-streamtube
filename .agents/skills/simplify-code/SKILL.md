---
name: simplify-code
description: Simplify, review, and clean up code across any programming language or AI agent without changing external behavior. Use when the user asks to simplify code, do a code review, clean up dead code or over-engineering, refactor for readability, or run a Claude Code simplify-style pass on diffs, files, or functions.
---

# simplify-code

## Summary

Perform a disciplined code simplification, review, and cleanup pass that preserves external behavior while reducing unnecessary complexity, dead code, and over-engineering. Designed as a portable `SKILL.md` so any AI agent can execute it consistently.

## When to Use

Use this skill when the user asks to:

- Simplify, streamline, or make code easier to read without changing functionality
- Run a code review focused on bugs, edge cases, maintainability, and scope creep
- Clean up dead code, unused imports, redundant abstractions, or over-engineered helpers
- Audit recently changed code, git diffs, functions, or modules before committing or merging

## Steps

1. **Scope and preserve behavior**: Identify the target files, functions, or diff. Read surrounding context, types, and tests so external contracts, public APIs, and edge-case behaviors remain intact.

2. **Review before editing**: Check for real bugs, subtle edge cases, security or resource issues, and unintended changes first. Separate high-signal findings from style preferences so fixes stay targeted.

3. **Eliminate clutter and over-engineering**: Remove dead code, unreachable branches, unused variables or imports, and speculative abstractions or wrappers used only once where direct code is clearer. Flatten deep nesting with guard clauses and early returns.

4. **Refactor with restraint**: Extract cohesive helpers only when they clarify intent or remove genuine duplication across distinct call sites. Match the project's existing language idioms, naming conventions, and error-handling style rather than introducing new frameworks or patterns.

5. **Verify and report**: Run available tests, linters, or type checks to confirm behavior is preserved. Summarize what changed, why each change improves clarity or safety, and any remaining risks or skipped checks.

## Gotchas

- Do not alter external behavior, public signatures, or data schemas while simplifying unless explicitly asked.
- Avoid rewriting working code purely for personal style or churning unrelated lines across untouched files.
- Do not over-fragment logic into tiny single-use functions that force readers to jump across files to follow a simple flow.
- When test runners or linters cannot be executed in the current environment, state that clearly instead of assuming everything passed.
