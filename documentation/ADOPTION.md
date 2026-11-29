# PlotForge adoption inventory (forge-shell 2.7.12)

Every PlotForge source module and app-drawn interface block, set against the shell export that covers it (R65).
**covered**: the shell has it and this migration moves the app onto it, deleting the app's own code. **domain**: app
drawing or maths the shell does not do (`// app-owned: domain: <what>`). **missing**: the shell lacks it; a shell OPEN card is
filed and the app's stand-in carries `// app-owned: OPEN-<id>` until the pin that brings it. A DEF is a shell bug.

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
| inspector.ts attachCharts/renderCharts, chartSection/tileSection | covered, adopted | `app/menu-pane` menu sections; `app/controls` createCheckbox |
| chart-view.ts renderHistogram, renderProfile (SVG charts, peak labels; app.css .mini-chart, .chart-wrap, .peak-label) | covered, adopted | `app/menu-pane` graph sub-pane, `app/graph` GraphData (bars as x/xEnd + y, peaks as marks) |
| chart-view.ts prominenceRow | covered, adopted | `app/controls` createValueRow |
| chart-view.ts tableText, histogram and profile data | domain: histogram and profile maths | |
| Charts Copy values buttons | covered, adopted | sub-pane `actions` (PaneAction) |
| results-view.ts ResultsPanel menu (Measurements check rows) | covered, adopted | `app/menu-pane` menu sections, `app/controls` createCheckbox |
| results-view.ts sortable, selectable results table (app.css .results-table, .results-sort) | missing: OPEN-099 | stand-in `// app-owned: OPEN-099`; its sort button on `app/controls` createButton now |
| inspector.ts attachMeasure/renderMeasure menu (Measure, OD standard, Measurements, Density standard) | covered, adopted | `app/menu-pane` menu sections, `app/controls` createButton/createCheckbox/createValueRow |
| roi-view.ts renderRegions list in the Measure pane | missing: OPEN-099 | stand-in `// app-owned: OPEN-099`; its rows on `app/properties` createPartLine/createPartList/partMenu now |
| roi-view.ts selected region rows under the list | covered, adopted | the Inspector's Region section: `value`, `unit` parts (`regionRows`) |
| pane-controls.ts CheckControl (a menu row keeps one checkbox while its state changes) | missing: OPEN-100 | stand-in `// app-owned: OPEN-100`: createCheckbox has no `set` |
| chart-view.ts the graph traces' combined notes (Pixels, Mean, Std dev, Min and max, Mode; the profile's) | missing: OPEN-099 | stand-in `// app-owned: OPEN-099` |
| chart-view.ts the histogram's Log scale, log10(1 + count) | missing: OPEN-101 | stand-in `// app-owned: OPEN-101` |
| measure-view.ts density standard Points row (one field per point, several in one row) | missing: OPEN-099 | stand-in `// app-owned: OPEN-099` |
| chart-view.ts, measure-view.ts, results-view.ts menu rows given an empty label (the control carries its own, so the row's is not doubled) | missing: DEF-072 | stand-in `// app-owned: DEF-072` |
| chart-view.ts Profile read-only row (the kind of profile: Line or Lane; kept because it says which of the two the region gives) | covered, adopted | `app/controls` createValueRow in the Selection menu section |

## Inspector

| App code | Status | Shell part |
| --- | --- | --- |
| main.ts Inspector (inspector.ts drew into #inspector) | covered, adopted | `app/create-app` `inspector: { parts() }`, `app/parts` InspectorParts, partsProblems; `Inspector.parts(doc)` (documentation/INSPECTOR-PARTS.md lists every section and row) |
| inspector.ts section drawing (InspectorSections, section(), NOTHING_SELECTED, createGroupHeading) | covered, adopted | `app/parts` sections, groups, `place`; `note` part; the current phase is a group titled by its name |
| fields.ts wrappers that forward to controls | covered, adopted | spec helpers returning `RowPart`s (`readRow`, `renameRow`, `unitRow`, `selectRow`, `checkRow`, `buttonRow`, `commandRow`, `sliderRow`, `rangeRow`, `textValueRow`, `numberValueRow`, `emptyNote`) |
| section-actions.ts actionsFirst | covered, adopted | `buttons` part as a section's first row; the file is gone |
| createRow, createButton, createButtonGroup, createCheckRow, createField, createEmptyNote (`app/builders`) in chart-view, data-view, fitting-view, inspector, plot-view, results-view, roi-view | covered, adopted | `value`, `buttons`, `check`, `note` parts (`app/controls`); no import of them remains |
| inspector-widgets editableValue, sliderRow (display-view.ts, inspector.ts) | covered, adopted | `slider` part (createSlider typeable, openRange), `value` part |
| display-view.ts lookup table, Custom colours, display range | covered, adopted | `dropdown`, `text` (DEF-044), `slider` parts; Display is a group of the Image section |
| placement-view.ts X, Y, Width, Height, angle | covered, adopted | `unit` part (createUnitField) in a Placement group |
| calibration-view.ts scale rows | covered, adopted | `dropdown`, `value`, `unit`, `buttons` parts |
| roi-view.ts selected region rows, unit field | covered, adopted | `value`, `unit` parts in the Region section |
| inspector.ts step list (createPartList, attachReorder, partMenu) | missing: OPEN-098 | own part `// app-owned: OPEN-098` |
| fitting-view.ts fits list (createPartList) | missing: OPEN-098 | own part `// app-owned: OPEN-098`; Show and Hide are in the line's menu |
| fitting-view.ts model rows | covered, adopted | `dropdown`, `value`, `check` parts; Model, Line, Label, Results (and Start values, Held parameters, Parameters for a long list) are sections |
| fitting-view.ts, plot-view.ts data colour menu | missing: OPEN-100 | own part around `app/data-colour` createDataColourControl (`custom: true`), reason "No data-colour part (OPEN-100)." |
| threshold-view.ts phases list (renderOutline) | missing: OPEN-098 | own part `// app-owned: OPEN-098` |
| threshold-view.ts range slider, colour picker, pick size, rows | covered, adopted | `range` part, `colour` part (`label`), `dropdown` part (eyedropper `setSize`) |
| threshold-view.ts histogram with the phase band (SVG; app.css .phase-band) | missing: OPEN-098 | own part `// app-owned: OPEN-098` |
| data-view.ts worksheet Columns (Names) list (app.css .data-column-row) | missing: OPEN-098 | own part `// app-owned: OPEN-098` |
| data-view.ts worksheet rows, Reading, Column | covered, adopted | `value`, `dropdown`, `unit`, `buttons` parts |
| inspector.ts Kernel textarea | missing: OPEN-100 | own part around `app/inputs` makeTextArea wrapped by `app/text-field` textField; TextFieldSpec is one line |
| plot-view.ts series reference input (cell picking; app.css .picking, .reference-field) | missing: OPEN-100 | own part around `app/inputs` makeInput wrapped by `app/text-field` textField; TextFieldSpec has no focus, blur or placeholder |
| plot-view.ts axis number format | missing: OPEN-100 | own part around `app/number-format` createNumberFormatField |
| plot-view.ts series rows, axis Auto rows, part lines | covered, adopted | `value` (allowEmpty, shownText, editText), `dropdown` parts; `app/properties` createPartLine (no eye or swatch: Show and Hide in the menu) |
| Gamma slider | covered, adopted | `slider` part, typeable + openRange |
| Import…/Export… panel buttons | covered, adopted | `buttons` part, `command: "file.import" / "file.export"`, `label: null` |
| inspector.ts reveal(section) (a menu's Properties…, a chosen part) and sections that start closed (Display, Placement) | missing: OPEN-097 | stand-in `// app-owned: OPEN-097` finds the drawn section by `data-section` and opens it; every section and group starts open, and what a person opens or closes is not kept between sessions |
| app.css .overridden dot on shell .label and .slider-row .head | missing: OPEN-100 | stand-in `/* app-owned: OPEN-100 */`; no inspector row carries the class now (the Measure pane's settings rows did) |
| tips on rows (a tip is in a value row's spec only) | missing: OPEN-096 | `fields.ts` `applyDecorations` sets `aria-description` on the drawn row through `app.inspectorPart` |
| shell check `selectionPropertiesProblems` (looks for `.properties(` calls in the source) | missing: DEF-074 | the Properties section is `properties: { path }` of a SectionPart; the check does not know it |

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
