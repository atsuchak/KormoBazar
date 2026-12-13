---
name: verification-before-completion
description: >-
  Mandatory verification gate before claiming any task, bug fix, or feature is
  done. Use before final responses after editing code, configs, or tests.
---

# Verification Before Completion

Adapted from `obra/superpowers` (`verification-before-completion`).

**Iron Rule:** Never claim "fixed", "passing", or "done" without fresh tool output after your final edit.

## Checklist
1. **Identify the proof command:** Pick the exact build, lint, typecheck, or test command for what you changed (`frontend/`, `backend/`, or both).
2. **Run it after the last edit:** Any edit after a test run invalidates the earlier result.
3. **Read the actual output:** Confirm exit code `0`, zero unintended failures, and no skipped/relaxed assertions.
4. **Check scope:** Ensure no unintended files, secrets, or debug leftovers remain (`git status` / diff check if needed—never commit without permission).
5. **Report honestly:** State the exact command run and observed result, or explicitly state if no tests/checks exist or could not be run.
