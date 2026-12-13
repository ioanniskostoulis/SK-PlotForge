# PlotForge adoption inventory (forge-shell 2.7.41)

What PlotForge still reads or draws itself, written from the code (OPEN-173). Everything not listed here is the shell's:
the frame (createApp), menus, toolbar, Terminal, Inspector rows, console panes, graphs, tables, lists, dialogs, Settings,
status bar drawing, Messages, Help and About, documents (autosave, recovery, close guard, Open recent) and export files.
A card that takes a line over deletes the app's code and the line.

## Shell mechanisms wired in the app

| Mechanism | Where |
| --- | --- |
| Frame, documents, shared settings, focus boxes, Open recent that follows the files | `createApp` (source/app/main.ts); the one recent list is the frame's |
| File dialogs that open where they were last used | `rememberFolders` (source/desktop/main.ts), for its six dialogs |
| Open recent's check of the files | `registerRecentFilesIpc` (source/desktop/main.ts) |
| Open documents that follow their files | `approvals` on `registerRecentFilesIpc`; createApp's `moved` hook (source/app/main.ts, which also takes linked files moved with the document) |
| Focus box only after an arrow key, on the app's own canvas | `:where([data-focus-boxes])` (public/app.css) |

## Typed text the app reads itself

The shell draws the field; PlotForge reads what is typed.

| Reader | What it reads | Card |
| --- | --- | --- |
| calibration-view.ts `parsePositive`, its own Unit drop-down | Calibration lengths and pixel size | OPEN-154 |
| inspector.ts `parsePx`, `parseValue`; step-wording.ts `parseNumber` | Step values (pixels, grey values, numbers with a unit) | OPEN-154 |
| placement-view.ts (two patterns) | X, Y, width, height and angle | OPEN-154 |
| roi-view.ts (one pattern) | Region X, Y, width and height | OPEN-154 |
| data-view.ts (one pattern) | Skip rows | OPEN-154 |
| inspector.ts label position, fields.ts `readNumbers` | Two numbers in one field (At), and number lists | OPEN-154, OPEN-188 |
| step-wording.ts `parseKernel` | A filter kernel: decimal point only, since a comma parts its numbers | OPEN-188 |
| plot-view.ts `parseAxisValue`, `parseAxisDate` | Axis ends and steps; a date only as 2026-03-01 | OPEN-188 |
| display-view.ts `parseStops` | Custom lookup table colours | app's own: `#rrggbb` lists |
| main.ts Terminal parsers (`signed`, `positive`, `parseAxisValue`) | Command values, always with a decimal point | app's own: the Terminal keeps the point |

## Numbers and dates the app writes without the chosen format

| Where | What | Card |
| --- | --- | --- |
| main.ts, engine/coordinates.ts `toLocaleString("en")` | Row and pixel counts in Messages | OPEN-188 |
| main.ts `maskReport` | The masked share in a Messages line | OPEN-188 |
| engine `formatDate`, plot ticks | Dates in the worksheet and on axes, year first | OPEN-188 (figures and CSV keep it) |
| Summaries of several numbers passed to `numberText` as one text | Only the first number follows the format (image size, calibration size) | OPEN-188 |

## Shell parts not yet taken

| App's own | Shell part | Card |
| --- | --- | --- |
| main.ts Settings calibration: a number and a Unit choice | a number with a unit | OPEN-187 |
| Images and plots exported with no preview | the export window (`ExportHost.window`) | OPEN-189 |

## Drawing and maths the shell does not do

| Code | What |
| --- | --- |
| workspace.ts | The work surface canvas: images, plots and worksheets on it, drawn with the shell's viewport, selection, handle, mark, grid and wheel modules |
| plot-view.ts | Plot rendering and raster export |
| data-view.ts | Worksheet cells |
| images.ts | Image decoding and bitmaps |
| crisp.ts | Crisp lines and the plot's material |
| plot-document.ts, step-wording.ts, plot-icons.ts | Document model, step names, plot kind icons |
| chart-view.ts, measure-view.ts, results-view.ts | A `span` each for the count or name in a sub-pane's header |
| main.ts | The work surface's element; copying and pasting objects, images and table text; Escape and the canvas keys (`installWorkspaceKeys`) |
| public/app.css | The work surface and its canvas only |
| source/desktop/main.ts, preload.ts, plotforge-bridge.ts | Electron windows, read-only image and data file calls, its Open and Import dialogs, copying an image |
| source/engine/* | Image processing, measurement, fitting, plot layout, file formats |
