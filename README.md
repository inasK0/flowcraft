# FLOWCRAFT

**Build. Connect. Automate.** A visual editor for automation workflows, with a simulation engine that shows what each step would do. It runs entirely in the browser, in English and Arabic.

**[Open the live app](https://inask0.github.io/flowcraft/)** · [UX and UI](docs/UX_UI.md) · [Architecture](docs/ARCHITECTURE.md) · [Case study](docs/CASE_STUDY.md) · [Decisions](DECISIONS.md) · [العربية](README.ar.md)

[![CI](https://github.com/inasK0/flowcraft/actions/workflows/ci.yml/badge.svg)](https://github.com/inasK0/flowcraft/actions/workflows/ci.yml)

![The editor while a workflow runs: finished steps are green, the path not taken is dimmed, and the log explains each step](docs/screenshots/editor-running.png)

## What it does

- **Build** a workflow from seven kinds of node: start, action, condition, notification, delay, data and end. Drag them in, or click to add one after the selected node.
- **Check** it while you work. Missing connections, loops, invalid settings and unknown variables are listed, and each problem opens the node it belongs to.
- **Run** it as a simulation. The engine evaluates conditions, fills in `{{variables}}`, follows one branch, skips the other and writes a log. The same workflow and data always give the same result.
- **Look back** at earlier runs. Each one keeps the workflow as it was when it ran.
- **Start from a template**: order processing, lead qualification, expense approval, customer onboarding or delivery notification.

Also included: undo and redo, copy and paste, keyboard shortcuts, auto-save, JSON import and export, dark and light themes, and a full right-to-left Arabic interface.

## Screens

| Workflows                                                                                     | Problems, named and located                                                                                   |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| ![The list of workflows with search, filters and recent runs](docs/screenshots/dashboard.png) | ![Two missing fields, marked on the node, in the panel and in the list](docs/screenshots/editor-problems.png) |

| Adding the next step                                                                   | Template preview                                                                     |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ![A menu of nodes where a connection was dropped](docs/screenshots/editor-connect.png) | ![The expense approval template in a preview](docs/screenshots/template-preview.png) |

| Arabic, right to left                                                                | A failed run, light theme                                                       |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| ![The editor in Arabic with its panels mirrored](docs/screenshots/editor-arabic.png) | ![Details of a failed run in the light theme](docs/screenshots/run-details.png) |

| Phone                                                         | Phone                                                           | Phone                                                         |
| ------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------- |
| ![Workflows on a phone](docs/screenshots/phone-dashboard.png) | ![A finished run on a phone](docs/screenshots/phone-editor.png) | ![Templates on a phone](docs/screenshots/phone-templates.png) |

More screens, the colours and the reasons behind the design are in [UX and UI](docs/UX_UI.md).

## What is real and what is simulated

| Real                                                             | Simulated                                                              | Not included                               |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------ |
| The editor, validation, undo history, storage, import and export | API requests: you write the response that the action returns           | A server, accounts or sync between devices |
| Conditions, variables, branching and joining                     | Emails, SMS and chat messages: they are written to the log, never sent | Scheduled or triggered runs                |
| Run history and logs                                             | Delays: a virtual clock moves forward, so two days take no time        | Loops, retries and sub-workflows           |

Everything is stored in IndexedDB in your own browser. Clearing the site data deletes it, so export what you want to keep.

## Run it locally

You need Node.js 22.22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

| Command           | What it does                                                                         |
| ----------------- | ------------------------------------------------------------------------------------ |
| `npm run build`   | Checks types and builds to `dist/`                                                   |
| `npm run preview` | Serves the build                                                                     |
| `npm test`        | Unit and component tests (Vitest)                                                    |
| `npm run e2e`     | End-to-end tests (Playwright). Run `npm run build` first. Uses your installed Chrome |
| `npm run lint`    | ESLint with type-aware rules                                                         |

## How it is built

React 19, TypeScript in strict mode, Vite, Tailwind CSS 4, React Flow, Zustand, TanStack Query, Zod, React Router, i18next, Radix UI and IndexedDB.

```
src/
  domain/     Workflow schema, graph rules, validation, migrations. No React.
  engine/     The simulator. Pure functions, no timers. No React.
  data/       Storage behind an API interface, templates, preferences
  features/   Editor, simulation, dashboard, templates, history, settings
  ui/         Buttons, dialogs, menus and other shared components
  i18n/       English and Arabic texts, number and date formats
  app/        Routes and the page frame
e2e/          Playwright tests
```

ESLint stops `domain` and `engine` from importing React or anything else from the interface. [The architecture guide](docs/ARCHITECTURE.md) explains why, and how a run works.

## Tests

105 unit and component tests cover the engine, validation, storage, undo history, import and the inspector. 46 end-to-end tests cover building, connecting, running and stopping workflows, import and export, Arabic, phone size, keyboard use, and automated accessibility checks with axe in both themes and both languages.

## Known limitations

- The app is meant for a desktop screen. On a phone you can view, run and edit, but connecting nodes is easier in the properties panel than by dragging.
- The first visit downloads about 240 kB of JavaScript (gzip), mostly libraries. The editor loads another 110 kB when it opens.
- Accessibility is checked with axe and by keyboard, not yet with a screen reader.
- Only Chrome has been tested.

## Next steps

- A backend behind the existing `Api` interface
- Retries and error branches
- Tests in Firefox and Safari

## Licence

[MIT](LICENSE)
