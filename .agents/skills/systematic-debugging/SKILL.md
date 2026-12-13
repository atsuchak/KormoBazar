---
name: systematic-debugging
description: >-
  Structured 4-phase root-cause debugging before writing any fix. Use when
  investigating bugs, test failures, build errors, or unexpected behavior so
  the agent does not waste tokens guessing random patches.
---

# Systematic Debugging

Adapted from `obra/superpowers` (`systematic-debugging`).

**Iron Rule:** No fixes without root-cause investigation first.

## Phase 1: Root-Cause Investigation
1. Read the full error message, stack trace, and failing test output.
2. Reproduce the failure reliably (exact command, input, or request).
3. Trace the failing data flow backward from the symptom to its origin—do not stop at the surface caller.
4. Check recent changes (`git diff` / modified files) if it used to work.

## Phase 2: Pattern Analysis
1. Compare the failing path against a working similar path in the codebase.
2. Check environment/config differences (env vars, ports, DB schema/PostGIS SRID, dependency versions).

## Phase 3: Single Hypothesis & Test
1. State one specific hypothesis: *"X fails because Y; changing Z will fix it."*
2. Test with the smallest possible change or targeted check.

## Phase 4: Fix & Verify
1. Fix the root cause (not just the symptom) with minimal diff.
2. Add or run a regression test and run `verification-before-completion`.
3. **3-Strike Stop Rule:** If 3 consecutive fix attempts fail, STOP patching and re-evaluate the underlying architecture or ask the user.
