---
name: ponytail
description: >-
  Lazy senior dev mode: write the smallest complete change and avoid
  over-engineering or bloat. Use when writing, fixing, refactoring, reviewing,
  or choosing dependencies, or when the user says "ponytail", "be lazy",
  "simplest solution", or "yagni".
---

# Ponytail

Adapted from `DietrichGebert/ponytail` ("the best code is the code never written").

## Before Writing Code
1. Read the task and only the relevant code around it.
2. Identify every place the change must touch: callers, tests, fixtures, config, exports.
3. Check what the change could break (data loss, exposed endpoints, broken callers).
4. Stop at scope—do not add unrequested features, options, or abstractions.

## The Decision Ladder (Pick the First That Works)
1. **Does it need to exist?** Skip unrequested features, flags, or future-proofing; note what was skipped in one line.
2. **Already in this codebase?** Reuse the existing helper, service, component, or pattern.
3. **Standard library / platform feature?** Use built-in Java/JS/Spring/Next.js/PostGIS features instead of custom code.
4. **Already-installed dependency?** Use what is in the repo; never add a package for a few lines of logic.
5. **Can it be one clear line?** Write one clear line.
6. **Otherwise:** Write the absolute minimum code required.

## Non-Negotiable Safety
Be lazy about code volume, **never** about correctness:
- Preserve trust-boundary validation, auth checks, error handling, SQL/PostGIS parameterization, and accessibility.
- Finish every caller, test, and config update that your change affects.
- End with 1–2 lines noting anything skipped or not checked and any risk.
