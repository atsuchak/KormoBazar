# KormoBazar — Agent Rules

## 1. Project Context
- **Product:** KormoBazar (labor marketplace, machinery rental, home services).
- **Stack:** `frontend/` (Next.js, Tailwind CSS), `backend/` (Java Spring Boot), Database (PostgreSQL + PostGIS), Integrations (SSLCommerz, Leaflet/Google Maps, Google Gemini API).
- **Skill Library:** Check `.agents/skills/` for on-demand workflows (`ponytail`, `caveman`, `systematic-debugging`, `verification-before-completion`).

## 2. Hard Guardrails (Require Explicit Permission)
- **Git & GitHub:** Never run `git add`, `git commit`, `git push`, `git reset`, `git clean`, or create/merge branches or PRs unless explicitly instructed by the user.
- **Workspace Boundary:** Never read, modify, or execute files/commands outside the project workspace/IDE without explicit permission.
- **Destructive Actions & Secrets:** Never run destructive database/filesystem commands or read/print/commit secrets (`.env`, API keys, DB credentials, payment keys). Keep all secrets in environment variables.
- **External Network & Installs:** Ask before installing new dependencies, changing lockfiles, or calling external paid/production APIs.

## 3. Token-Efficient Workflow
- **Locate Before Reading:** Search with `rg` / `grep` first and read only the needed line ranges—avoid loading entire large files unnecessarily.
- **Minimal Diffs:** Make the smallest complete change that solves the task. Reuse existing project utilities, standard library APIs, and installed packages before writing custom abstractions or adding dependencies.
- **Concise Output:** Lead with the answer or result. Skip filler, greetings, and obvious recaps of edits. Only cite file paths, symbols, and command results directly observed.

## 4. Code Quality & Security
- Keep existing project conventions, directory structure, and unrelated comments/docstrings intact.
- Never bypass validation, auth, error handling, payment verification (SSLCommerz), or PostGIS/SQL parameterization.
- Ask for clarification when requirements or product choices are ambiguous rather than guessing.

## 5. Verification Before Done
- Run relevant build, lint, or test checks after code edits (e.g., Next.js lint/build in `frontend/`, Maven/Gradle tests in `backend/`).
- Report only what was actually run and observed; state clearly if no tests exist yet or if checks were skipped.

# Response style

| Rule | Meaning |
|---|---|
| No over-explain | Get to the point. Skip extra background. |
| Simple words | Use easy words. Avoid heavy jargon. |
| Banglish in chat | Chat replies use a Bangla+ English mix. |
| English in the repo | Every file in the repo stays in English. |
| No long paragraphs | Break the answer into short pieces. |
| Points and tables | Use bullets or tables. |
| Proper spacing | Leave space between lines. Do not pack text together. |
| Crisp | Say only what is needed. |
| No em-dashes | Do not use an em-dash. Use a comma or a period. |

Apply this to every response: code, explanation, and discussion.
