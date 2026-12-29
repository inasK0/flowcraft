# Case study: FLOWCRAFT

## The problem

Automation tools ask people to trust a diagram before they have seen it work. Mistakes such as a branch that leads nowhere or a mistyped variable show up only when the workflow runs on real data.

FLOWCRAFT is a portfolio project that explores one question: can the editor itself show what a workflow will do, step by step, before anything is connected to the real world?

## The solution

A visual editor joined to a simulator. You define sample data, press Run, and watch the path. The log shows the data after each step, and a failure leads back to the node that caused it.

## Challenges

**Branches that meet again.** A condition takes one branch, and both may lead to the same next node. A simple engine either runs that node twice or waits forever for the branch that was not taken. The fix is to pass "skipped" along the unused branch, so each node knows when all its inputs are settled.

**An overview nobody can read.** The first version fitted the whole workflow on screen. With eight nodes on a laptop the zoom was 30% and the names were illegible. Now a workflow opens at a readable zoom, starting at its beginning, and the view follows the active node during a run.

**Arabic is more than a mirror.** Mirroring the panels was the easy part. The canvas had to stay left to right. Shortcuts had to work on an Arabic keyboard layout. A condition such as `stock.available أكبر من {{order.quantity}}` was at first displayed in the wrong order, which reversed its meaning for the reader.

**Two tabs, one workflow.** Auto-save in two tabs can silently overwrite work. Each save states which revision it started from. If that is no longer the latest, the user chooses which version to keep.

## Architecture

The rules of a workflow and the simulator are plain TypeScript without React, and a lint rule keeps them that way. Storage sits behind an asynchronous interface, so a server could replace IndexedDB. See [ARCHITECTURE.md](ARCHITECTURE.md).

## User experience

- Clicking a node in the library adds it after the selected one and connects it. Dropping a connection on empty canvas offers the next node.
- Problems appear beside the field that causes them and in one list, in words that say what to do.
- Deleting nodes does not ask for confirmation, because it can be undone. Deleting a whole workflow does ask.
- Every connection can also be made and removed in the properties panel, without a mouse.

## Performance

Measured with a workflow of 200 nodes in headless Chrome, on one development computer, using the production build:

| Action            | Median frame | 95th percentile |
| ----------------- | ------------ | --------------- |
| Dragging a node   | 12.7 ms      | 13.4 ms         |
| Panning           | 12.7 ms      | 13.3 ms         |
| Typing in a field | 12.5 ms      | 13.5 ms         |

No task blocked the main thread for more than 50 ms. There were a few single gaps of 250 to 470 ms. A trace of the drag placed them in Chrome's GPU process while it presented a frame, not in the app. This was not checked on other computers.

## Concepts behind the project

- Pure state transitions, and why they make a simulator testable
- Topological order and reachability in a directed graph
- Optimistic concurrency
- Structural sharing in an undo history
- Bidirectional text
- Testing behaviour through accessible names instead of CSS classes
