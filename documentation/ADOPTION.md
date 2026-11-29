# PlotForge adoption inventory (forge-shell 2.7.12)

Every PlotForge source module and app-drawn interface block, set against the shell export that covers it (R65).
**covered**: the shell has it and this migration moves the app onto it, deleting the app's own code. **domain**: app
drawing or maths the shell does not do (`// app-owned: domain: <what>`). **missing**: the shell lacks it; a shell DEF is
filed and the app's stand-in carries `// app-owned: DEF-<id>` until the pin that brings it.

Written 2026-11-29 against `node_modules/forge-shell/package.json` `./app/*` exports and their types (OPEN-072, OPEN-088).

## Frame and wiring

| App code | Status | Shell part |
| --- | --- | --- |
| main.ts createApp call (frame, documents, stage, run, status, menuState, messages) | covered, adopted | `app/create-app` createApp |
| main.ts Inspector (none given to createApp; inspector.ts draws into #inspector) | covered | `app/create-app` `inspector: { parts() }`, `app/parts` InspectorParts, partsProblems |
| main.ts consolePanes measure, results, charts (`mount: () => {}`) | covered | `app/create-app` AppConsolePane `mode: "menu"`, `app/menu-pane` createMenuPane |
| menu-bar.ts menus and shortcut registry | covered, adopted | `app/menu-bar` defineMenuBar, `app/standard-items` |
| commands.ts Terminal catalogue | covered, adopted | `app/command-definition` defineCommand, `app/shared-commands`, `app/item-command`, `app/workspace-commands` |
| Settings pages (main.ts defineSettings, settings-view.ts wording) | covered, adopted | `app/settings-block` defineSettings, `app/export-settings`, `app/font-choice` |
| settings-view.ts createSelectControl in createField | covered | `app/controls` createDropDown + createFieldRow (dropdown part) |
| about.ts About section | covered, adopted | `app/about` HelpSection via createApp `about` |
| Open, save, export, recent, autosave, recovery, external change, file drop (main.ts) | covered, adopted | `app/file-open`, `app/file-save`, `app/export-files`, `app/saving`, `app/external-change`, `app/file-drop`, `app/dialogs` |
| Context menus, field popover, part menu, workspace menu (main.ts, plot-view.ts, fitting-view.ts, threshold-view.ts) | covered, adopted | `app/context-menu` showContextMenu/showFieldPopover, `app/properties` partMenu/workspaceMenu |
| Toolbar, tool modes, eyedropper, workspace keys, hover details | covered, adopted | `app/toolbar`, `app/tool-modes`, `app/eyedropper`, `app/workspace-keys`, `app/hover-details` |
| Status bar, Messages | covered, adopted | createApp `status`, `messages` (`app/messages` MessageLog) |
| Tips | covered, adopted | `app/tips` setTip |
| Rename validation | covered, adopted | `app/rename` validateName |
| desktop/main.ts, preload.ts, plotforge-bridge.ts | domain: Electron windows and PlotForge's read-only image and data file calls | shell bridge `window.forge` for the rest |

## Console panes

| App code | Status | Shell part |
| --- | --- | --- |
| inspector.ts attachCharts/renderCharts, chartSection/tileSection | covered | `app/menu-pane` menu sections; `app/controls` createCheckbox |
| chart-view.ts renderHistogram, renderProfile (SVG charts, peak labels; app.css .mini-chart, .chart-wrap, .peak-label) | covered | `app/menu-pane` graph sub-pane, `app/graph` GraphData (bars as x/xEnd + y, peaks as marks) |
| chart-view.ts prominenceRow | covered | `app/controls` createValueRow |
| chart-view.ts tableText, histogram and profile data | domain: histogram and profile maths | |
| Charts Copy values buttons | covered | sub-pane `actions` (PaneAction) |
| results-view.ts ResultsPanel menu (Measurements check rows) | covered | `app/menu-pane` menu sections, `app/controls` createCheckbox |
| results-view.ts sortable, selectable results table (app.css .results-table, .results-sort) | missing: DEF-053 | stand-in `// app-owned: DEF-053`; its sort button on `app/controls` createButton now |
| inspector.ts attachMeasure/renderMeasure menu (Measure, OD standard, Measurements, Density standard) | covered | `app/menu-pane` menu sections, `app/controls` createButton/createCheckbox/createValueRow |
| roi-view.ts renderRegions list in the Measure pane | missing: DEF-054 | stand-in `// app-owned: DEF-054`; its rows on `app/properties` createPartList/partMenu now |

## Inspector

| App code | Status | Shell part |
| --- | --- | --- |
| inspector.ts section drawing (InspectorSections, section(), NOTHING_SELECTED, createGroupHeading) | covered | `app/parts` sections, groups, `place`; `note` part |
| fields.ts wrappers that forward to controls | covered | `app/parts` rows `{ part, spec }` with the `app/controls` specs |
| section-actions.ts actionsFirst | covered | `buttons` part as a section's first row |
| createRow, createButton, createButtonGroup, createCheckRow, createField, createEmptyNote (`app/builders`) in chart-view, data-view, fitting-view, inspector, plot-view, results-view, roi-view | covered | `value`, `buttons`, `check`, `note` parts (`app/controls`) |
| inspector-widgets editableValue, sliderRow (display-view.ts, inspector.ts) | covered | `slider` part (createSlider typeable, openRange), `value` part |
| display-view.ts lookup table, Custom colours, display range | covered | `dropdown`, `text` (DEF-044, adopted), `range`/`slider` parts |
| placement-view.ts X, Y, Width, Height, angle | covered | `unit` part (createUnitField) in a Placement group |
| calibration-view.ts scale rows | covered | `dropdown`, `value`, `unit`, `buttons`, `info` parts |
| roi-view.ts selected region rows, unit field | covered | `value`, `unit`, `buttons` parts |
| roi-view.ts regions outline (renderOutline) | missing: DEF-055 | stand-in `// app-owned: DEF-055` |
| inspector.ts step list (createPartList, attachReorder, partMenu) | missing: DEF-055 | stand-in `// app-owned: DEF-055` |
| fitting-view.ts fits list (createPartList) | missing: DEF-055 | stand-in `// app-owned: DEF-055` |
| fitting-view.ts model rows, data colour | covered | `dropdown`, `value`, `check`, `colour` parts; createDataColourControl `custom: true` where Custom… stays |
| threshold-view.ts phases list (renderOutline) | missing: DEF-055 | stand-in `// app-owned: DEF-055` |
| threshold-view.ts range slider, colour picker, rows | covered | `range` part, `colour` part (createColourPicker `label`) |
| threshold-view.ts histogram with the phase band (SVG; app.css .phase-band) | missing: DEF-056 | stand-in `// app-owned: DEF-056` |
| data-view.ts worksheet Columns list (app.css .data-column-row) | missing: DEF-055 | stand-in `// app-owned: DEF-055` |
| data-view.ts worksheet rows, Use as X/Y, Kind and Plot (app.css .inspector-action-rows, .plot-kind-row) | covered | `buttons` and `dropdown` parts; the two-row action grid and the Kind + Plot row go |
| inspector.ts:874 Kernel textarea | covered | `app/inputs` makeTextArea wrapped by `app/text-field` textField |
| plot-view.ts:598 series reference input (cell picking; app.css .picking, .reference-field) | covered | `app/inputs` makeInput wrapped by `app/text-field` textField (the app drives focus and picking) |
| plot-view.ts series rows, axis Auto rows, number format, data colour, part lines | covered | `value` (allowEmpty, shownText, editText), `dropdown`, `colour` parts; `app/number-format` createNumberFormatField; `app/properties` createPartLine (no eye or swatch: Show/Hide in partMenu) |
| Gamma slider | covered | `slider` part, typeable + openRange |
| Import…/Export… panel buttons | covered | `buttons` part, createButton `command: "file.import" / "file.export"`, `label: null` |
| app.css .overridden dot on shell .label and .slider-row .head | missing: DEF-057 | stand-in `// app-owned: DEF-057` |

## Work surface and domain

| App code | Status | Shell part |
| --- | --- | --- |
| workspace.ts canvas, images, plots and worksheets placed on it | domain: work surface drawing | uses `app/viewport`, `app/content-selection`, `app/box-handles`, `app/canvas-overlay`, `app/canvas-marks`, `app/sheet-grid`, `app/wheel` |
| crisp.ts crisp lines and acrylic | domain: canvas line snapping and the plot's material | |
| plot-view.ts plot rendering, raster export | domain: plot rendering | `app/text-math`, `app/raster-export` |
| data-view.ts worksheet cells drawing | domain: worksheet drawing | `app/sheet-grid`, `app/canvas-icons` |
| images.ts decoding and bitmaps | domain: image decoding | `app/raster-export`, `app/canvas-overlay` |
| plot-document.ts, step-wording.ts, plot-icons.ts | domain: document model, step names, plot kind icons (`app/tool-icons`) | |
| source/engine/* | domain: image processing, measurement, fitting, plot layout, file formats | |
