# FLOWCRAFT: notes for Claude Code

Read `PROJECT_STATE.md` first, then `DECISIONS.md`. Continue the existing project; never restart it.

## Commands

- `npm run dev`, `npm run build`, `npm test`, `npm run lint`, `npm run format`
- `npm run e2e` tests the production build, so run `npm run build` first.
- Before saying something works, run lint, build, unit tests and E2E, and report the real results.

## Rules

- `src/domain` and `src/engine` stay pure: no React, React Flow, Zustand, storage or timers.
- The engine and validation return codes with parameters. Sentences belong in `src/i18n`.
- Every text exists in `en.ts` and `ar.ts`. Use logical classes (`ms-`, `pe-`, `start-`), not `ml-` or `left-`.
- Colours come from the tokens in `src/styles/tokens.css`. Check dark and light.
- Changing the shape of a workflow means raising `SCHEMA_VERSION` and adding a migration with a test.
- User input is never evaluated as code.
- Do not claim users, statistics, or a backend that do not exist.

## Working with the owner

Explain in clear Arabic and keep code and identifiers in English. The owner is learning React and TypeScript and wants to be able to defend each decision in an interview.
