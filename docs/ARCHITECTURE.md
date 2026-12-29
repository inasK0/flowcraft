# Architecture

## Layers

```mermaid
flowchart LR
  features["features<br/>pages and editor"] --> data["data<br/>API interface, IndexedDB"]
  features --> engine["engine<br/>simulator"]
  data --> engine
  data --> domain["domain<br/>schema, graph, validation"]
  engine --> domain
```

Arrows show who may import whom. `domain` and `engine` know nothing about React, React Flow or storage. ESLint enforces this (`no-restricted-imports` in `eslint.config.js`). It means the rules of a workflow can be tested without a browser, and could run on a server unchanged.

## Where state lives

| State                                      | Place                                   | Why                                        |
| ------------------------------------------ | --------------------------------------- | ------------------------------------------ |
| Saved workflows and runs                   | TanStack Query over the `Api` interface | It is a cache of data that lives elsewhere |
| The open workflow, selection, undo history | One Zustand store per open editor       | Changes many times a second while dragging |
| The current run                            | A second Zustand store                  | A run must not enter the undo history      |
| Search and filters                         | The URL                                 | They survive a reload and can be shared    |
| Theme, language, editor preferences        | Zustand with `localStorage`             | Needed before the first paint              |

## How a run works

The engine (`src/engine/engine.ts`) is a discrete-event simulator:

1. `compile` validates the workflow and drops nodes that cannot be reached from the start.
2. `createRun` returns the first state, with the start node in a queue.
3. `step` takes a state and returns the next one. It is a pure function and does not use timers.

The interface decides how fast to call `step`. "Instant" and "slow" therefore give the same log.

**Time is virtual.** A delay of two days adds two days to the finish time of its queue item. The engine then jumps there.

**The order is fixed.** The queue is sorted by virtual time, then by position in the workflow. There are no ties, so there is no randomness.

**Skipping spreads.** When a condition picks one branch, the edges of the other are marked as skipped. A node waits until all its incoming edges are settled. It runs if at least one was taken, and is skipped otherwise, which skips its own edges in turn. Without this, a node where two branches meet would wait forever.

**Events are codes, not sentences.** The engine emits `NODE_SKIPPED` with parameters, and the interface translates it. Switching the language also translates logs that already exist.

## Saving

- Auto-save waits for a pause in the edits and never sends two saves at once.
- Each document has a `revision`. If another tab saved a newer one, `save` throws `ConflictError` and the editor asks which version to keep.
- Each document also has a `schemaVersion`. Files and stored documents go through the same reader (`src/domain/migrations.ts`), which upgrades old versions and rejects newer ones with a clear message.

## Undo

Undo keeps up to 100 snapshots. A snapshot is cheap because unchanged nodes are shared between them. Typing in one field within a second is one step, and so is a whole drag.

## Arabic

- Layout uses logical classes such as `ms-2` and `start-0`. A test fails if a physical one such as `ml-2` appears.
- The canvas always runs left to right, because the positions belong to the document. The text inside nodes follows the language.
- Code inside Arabic sentences is wrapped in bidirectional isolates, so `order.total` does not swap sides with the words around it.
- The Arabic texts are typed against the English ones. A missing translation fails the build.

## Replacing the storage with a backend

Implement `Api` from `src/data/api.ts` and export it from `src/data/index.ts`. The interface is already asynchronous and already handles conflicts. Nothing in `features` needs to change.

## Hosting

`npm run build` produces static files. Set `BASE_PATH` (for example `/flowcraft/`) when the app is not at the root of the domain. The host must serve `index.html` for unknown paths. On GitHub Pages this is done by copying it to `404.html`, as `.github/workflows/ci.yml` does.
