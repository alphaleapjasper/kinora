# Contributing to Kinora

Thanks for helping build Kinora, the AI film studio anyone can direct. This guide covers setup, how requirements are tracked, and what a pull request needs.

## Before you start

- **Sign the CLA.** Your first pull request will ask you to sign the [Contributor License Agreement](CLA.md) by commenting on the PR. It lets the project be offered under other licenses later (for example a commercial license) while you keep your copyright.
- **Look for an existing requirement.** Every feature has an ID in the [PRD](docs/PRD.md) or [Technical Design](docs/TECHNICAL_DESIGN.md), such as `FR-TL-016` (clip speed). Open gaps are listed in [docs/requirements/RTM.md](docs/requirements/RTM.md). Reference the ID in your issue or PR.
- **Discuss big changes first.** Open an issue for new features, schema changes, or anything touching credits, safety or the Director's permissions.

## Set up

```bash
npm install
npm run dev               # guest mode: no keys or database needed
```

For accounts and server storage, copy `.env.example` to `.env.local`, set `DATABASE_URL` and `BETTER_AUTH_SECRET`, then run `npm run db:migrate`. See the [README](README.md) for the rest.

## Checks

Run these before pushing. CI runs the same steps.

```bash
npm run typecheck
npm run lint
npm test                      # unit tests + database tests on in-process Postgres
npm run req:check -- --check  # requirement IDs, traces and evidence
npm run build
```

## Requirements tracking

Kinora tracks every requirement so anyone (or any agent) can see what is built.

1. When you build or change a feature, update its row in [docs/requirements/status.csv](docs/requirements/status.csv) in the same PR:
   - `status`: `Built`, `Partial`, `Simulated`, `Untested`, `Not built` or `Doc`.
   - `evidence`: `path#text`, where `text` appears in that file. Separate several with `;`.
   - `verification`: how you checked it (test name, browser walk-through).
   - `notes`: what is still missing.
2. Run `npm run req:check` to regenerate the matrix, and commit the result.
3. New requirements get the next free ID in their area. Never reuse or renumber an ID.

## Rules that protect users

These are product guarantees. PRs that weaken them won't be merged.

- **Money:** nothing is charged without a person approving the price first; failed jobs are never charged; a charge never exceeds the approved quote. Ledger changes need tests in `tests/integration/ledger.test.ts`.
- **Director:** the Director acts only through typed tools that call the same commands as the UI. It must never buy credits, change plans, raise caps, delete projects, publish, or turn kids-safe or safety settings off.
- **Safety:** keep the AI-generated label, Content Credentials, and kids-safe protections intact.
- **Guest mode:** the app must keep working with no API keys and no database.
- **Secrets:** never commit `.env.local`, keys or tokens.

## Pull requests

- Keep each PR to one change, and branch from `master`.
- Fill in the PR template: what changed, the requirement IDs, and how you tested.
- Add or update tests for behaviour you change.
- Write UI text in plain language, in sentence case, describing outcomes rather than model names.

## Reporting security issues

Please don't open public issues for security problems. Use GitHub's private vulnerability reporting on this repository (Security tab → "Report a vulnerability").
