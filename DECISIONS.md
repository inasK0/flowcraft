# Decisions

| Decision                                                     | Reason                                                                        | Cost                                         |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------- | -------------------------------------------- |
| A pure `step` function instead of `setTimeout` in the engine | Deterministic, testable, and independent of the display speed                 | The interface has to do the pacing           |
| "Skipped" spreads along unused branches                      | Nodes where branches meet know when to run                                    | Each edge needs a state                      |
| No loops in a workflow                                       | A run always ends, and the order is easy to explain                           | Some real automations need loops             |
| Zustand for the editor, TanStack Query for saved data        | Fast local edits and a cache of stored data are different problems            | Two libraries                                |
| Snapshots for undo instead of commands                       | Simple and hard to get wrong. Unchanged nodes are shared                      | Slightly more memory                         |
| IndexedDB behind an `Api` interface                          | Realistic asynchronous code, and a server can replace it                      | More code than `localStorage`                |
| Error codes instead of sentences                             | Logs and problems can be translated at any time                               | One more mapping                             |
| The canvas always runs left to right                         | Positions belong to the document and must not depend on the reader's language | Arabic readers follow the flow from the left |
| Dark theme by default                                        | It suits a tool that is open for a long time. Light and system are available  |                                              |
| CSS animations, no Framer Motion                             | Only small transitions were needed                                            |                                              |
| No form library                                              | Each inspector field writes straight to the store                             |                                              |
| TypeScript 6.0 instead of 7                                  | `typescript-eslint` 8.79 does not support 7 yet                               | Upgrade later                                |

## Dropped from the original plan

Landing page, dashboard charts, retries, loops and sub-workflows, and drag-first editing on phones. The time went into the editor, the engine and Arabic.
