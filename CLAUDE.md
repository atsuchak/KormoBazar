# KormoBazar — Claude Code Instructions

## Project Context
- **Product:** KormoBazar, a marketplace for hiring workers, booking home services, and renting machinery.
- **Stack:** `frontend/` uses Next.js and Tailwind CSS; `backend/` uses Java Spring Boot; database is PostgreSQL with PostGIS.
- **Integrations:** SSLCommerz, Leaflet/Google Maps, and Google Gemini API.
- **Requirements source of truth:** Follow the latest approved KormoBazar SRS. Do not treat proposed defaults or OPEN decisions as approved requirements.
- **Skills:** Use installed skills only when relevant. Skills are on-demand workflows, not instructions to load every skill for every task.

## Hard Guardrails
- **Git/GitHub:** Never run `git add`, `git commit`, `git push`, `git reset`, `git clean`, or create/merge branches or PRs unless the user explicitly asks.
- **Workspace:** Do not read, modify, or execute files/commands outside the project workspace/IDE without explicit permission.
- **Destructive actions and secrets:** Never run destructive database/filesystem commands. Do not read, print, expose, or commit secrets such as `.env` files, API keys, database credentials, or payment keys. Use environment variables for secrets.
- **Dependencies and external services:** Ask before installing dependencies, changing lockfiles, or calling external paid/production APIs.
- **Product decisions:** Ask when requirements are ambiguous. Do not invent business rules, payment behavior, cancellation policies, or other decisions marked OPEN in the SRS.

## Working Style
- Search before reading. Use `rg`/`grep` to locate relevant files and inspect only the necessary sections.
- Make the smallest complete change. Reuse existing project utilities and installed packages before adding abstractions or dependencies.
- Preserve existing conventions, directory structure, and unrelated comments/docstrings.
- Keep frontend, backend, and database responsibilities separated.
- Never bypass validation, authentication/authorization, error handling, SSLCommerz payment verification, or safe PostGIS/SQL query practices.
- Do not implement later-phase features or optional technologies before the relevant phase is approved.

## Verification
- After code changes, run relevant checks that exist in the project:
  - Frontend: available lint, type-check, tests, and/or build commands in `frontend/`.
  - Backend: available Maven/Gradle tests and build commands in `backend/`.
- Report only commands actually run and results actually observed.
- Clearly state when tests do not exist or checks were skipped. Do not claim completion without appropriate verification.

## Response Style
- Be concise and direct. Avoid filler and unnecessary explanations.
- Use simple words and short paragraphs. Prefer bullets or tables when useful.
- Use Banglish in conversation when appropriate. Keep all repository files in English.
- Avoid em dashes. Use commas or full stops instead.

## Related Instructions
- Read relevant path-scoped instructions from `.claude/rules/` when working on frontend, backend, database, or security-related files.
- Do not duplicate large rule sets here. Keep this file short and use the SRS and scoped rules for detailed requirements.

## Session Handoff
- At the start of a new chat, read `summary.md` in the project root if it exists. Verify its claims against the code before relying on them.
- When the user asks for a summary or ends a session, add a dated section at the top of `summary.md` with at most 10 bullets: what changed, decisions, test status, known gaps, and next step. Never write secrets there.
