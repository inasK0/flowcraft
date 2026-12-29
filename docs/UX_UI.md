# UX and UI

How FLOWCRAFT looks and behaves, and why. All screenshots show the running app.

No user research was done for this project. The decisions come from the tasks the app has to support, from reviewing the running app, and from automated accessibility checks.

## The main task

Someone wants to know what an automation will do before trusting it. Every screen serves one loop:

```mermaid
flowchart LR
  start["Start from a template<br/>or an empty canvas"] --> build["Build<br/>and connect"]
  build --> check["See problems<br/>while working"]
  check --> run["Run the<br/>simulation"]
  run --> read["Read what<br/>happened"]
  read --> build
```

## Screens

### Workflows

The first screen shows existing work, not a welcome page. Each card has a small drawing of its workflow, so you recognise it by shape before reading its name.

![The list of workflows with search, filters and recent runs](screenshots/dashboard.png)

### Editor

The canvas gets most of the space. The library is on one side. The properties panel opens over the canvas only when something is selected, so the workflow does not move.

![A selected condition with its rules and connections in the properties panel](screenshots/editor-inspector.png)

**Adding the next step takes one gesture.** Drop a connection on empty canvas and a menu offers the nodes that can follow.

![A menu of nodes where a connection was dropped](screenshots/editor-connect.png)

**Problems say where and what.** The same problem appears on the node, beside the field, and in a list. Choosing one in the list opens its node.

![Two missing fields, marked on the node, in the panel and in the list](screenshots/editor-problems.png)

**A run is easy to follow.** Finished steps turn green, the path not taken fades, and the log explains each step in a sentence.

![A run in progress](screenshots/editor-running.png)

### Templates

A template can be looked at in full before it is used.

| Gallery                                                                 | Preview                                                                         |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![Five templates with search and categories](screenshots/templates.png) | ![The expense approval template in a preview](screenshots/template-preview.png) |

### Run history

The main button on a failed run opens the node that failed, because that is the next thing you need.

| All runs                                                                | One failed run                                                         |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![A table of runs with status, time and steps](screenshots/history.png) | ![A failed run with its workflow and log](screenshots/run-details.png) |

### Light theme and settings

| Editor                                                         | Settings                                                                           |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ![The editor in the light theme](screenshots/editor-light.png) | ![Theme, language, editor and simulation settings](screenshots/settings-light.png) |

### Arabic

The interface mirrors, but the canvas does not. The positions of nodes belong to the document, so a workflow looks the same to every reader.

| Workflows                                                        | Editor                                                 |
| ---------------------------------------------------------------- | ------------------------------------------------------ |
| ![The workflow list in Arabic](screenshots/dashboard-arabic.png) | ![The editor in Arabic](screenshots/editor-arabic.png) |

### Phone

Navigation moves to the bottom, within reach of the thumb. The library and the properties open as sheets.

| Workflows                                                | Editor                                                     | Templates                                                |
| -------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------- |
| ![Workflows on a phone](screenshots/phone-dashboard.png) | ![A finished run on a phone](screenshots/phone-editor.png) | ![Templates on a phone](screenshots/phone-templates.png) |

## Visual language

![Colours of both themes, node kinds and type](screenshots/design-tokens.png)

- **One accent colour.** Lime marks the main action and whatever is active now: the selection, the current page, the running step. It is never decoration.
- **Two groups of colour that do not mix.** Icon colours say what kind of node it is. Border colours say how the run went.
- **Never colour alone.** Every status also has an icon and a word.
- **Shape carries meaning.** The start node is round on its outer side, and so is the end node. You can find both without reading.
- **One type family.** IBM Plex has matching Latin, Arabic and monospaced designs, so mixed text looks even. Monospace is used only for code.
- **Little motion.** Panels fade in within 140 ms. With "reduce motion" turned on in the system, the view jumps instead of sliding.

## Contrast

Measured from the colour values against the panel background. WCAG AA asks for 4.5 for normal text.

| Text                      | Dark | Light |
| ------------------------- | ---- | ----- |
| Main                      | 15.2 | 17.5  |
| Secondary                 | 8.1  | 7.5   |
| Hints                     | 5.2  | 5.4   |
| Success                   | 9.1  | 5.6   |
| Warning                   | 8.6  | 6.0   |
| Error                     | 7.2  | 6.1   |
| Text on the accent colour | 12.9 | 12.9  |

## Accessibility

- Nodes can be added, connected, moved, run and deleted with the keyboard. Press `?` in the editor for the shortcuts.
- Connections can be made from a list in the properties panel, so dragging is never required.
- Focus is always visible. Delete dialogs start on "Cancel".
- axe checks six screens in both themes and both languages on every test run. It cannot find everything, and the app has not been tried with a screen reader yet.

## What the review changed

| Found                                                                            | Changed                                                            |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Opening a workflow zoomed out to 30%, and names could not be read                | It opens at a readable size, and the view follows the running step |
| Selecting a node made the canvas narrower and moved everything                   | The properties panel opens over the canvas                         |
| An Arabic condition was displayed in reverse order                               | Code is isolated from the direction of the sentence around it      |
| The problem list said "This field is required" twice, without saying which field | Each problem names its field                                       |
| A new node could land right under a condition, almost touching it                | New nodes keep a clear distance                                    |
