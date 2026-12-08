# PlotForge adoption inventory (forge-shell 2.7.15)

Every PlotForge source module and app-drawn interface block, set against the shell export that covers it (R65).
**covered**: the shell has it and this migration moves the app onto it, deleting the app's own code. **domain**: app
drawing or maths the shell does not do (`// app-owned: domain: <what>`). **missing**: the shell lacks it; a shell OPEN card is
filed and the app's stand-in carries `// app-owned: OPEN-<id>` until the pin that brings it. A DEF is a shell bug.

Written 2026-11-29 against `node_modules/forge-shell/package.json` `./app/*` exports and their types (OPEN-072, OPEN-088).

## Frame and wiring

| App code | Status | Shell part |
| --- | --- | --- |
| main.ts createApp call (frame, documents, stage, run, status, menuState, messages) | covered, adopted | `app/create-app` createApp |
| main.ts Inspector (inspector.ts once drew into #inspector) | covered, adopted | `app/create-app` `inspector: { parts() }`, `app/parts` InspectorParts, partsProblems |
| main.ts consolePanes measure, results, charts (once `mount: () => {}`) | covered, adopted | `app/create-app` AppConsolePane `mode: "menu"`, `app/menu-pane` createMenuPane |
| menu-bar.ts menus and shortcut registry | covered, adopted | `app/menu-bar` defineMenuBar, `app/standard-items` |
| commands.ts Terminal catalogue | covered, adopted | `app/command-definition` defineCommand, `app/shared-commands`, `app/item-command`, `app/workspace-commands` |
| Settings pages (main.ts defineSettings, settings-view.ts wording) | covered, adopted | `app/settings-block` defineSettings, `app/export-settings`, `app/font-choice` |
| settings-view.ts createSelectControl in createField | covered, adopted | `app/controls` createDropDown + createFieldRow (dropdown part) |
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
| results-view.ts sortable, selectable results table | covered, adopted (2.7.15) | `app/menu-pane` sub-pane `kind: "table"`: `set({ columns, rows })` with only the columns some row measured and units in the headings; the shell sorts and selects (`onSelect`). A cell with no value is empty text, so it sorts first ascending (shell item OPEN-115, accepted); the stand-in (pane-controls.ts, .pane-layer, .results-table, .results-sort) is gone |
| inspector.ts attachMeasure/renderMeasure menu (Measure, OD standard, Measurements, Density standard) | covered, adopted | `app/menu-pane` menu sections, `app/controls` createButton/createCheckbox/createValueRow |
| roi-view.ts renderRegions list in the Measure pane | covered, adopted | `app/menu-pane` sub-pane `kind: "list"` (`items`, `menu` made with `partMenu`, `selected`, `onSelect`, `set`, `setNote`); Rename… opens its field under the line, which the app finds by its place in the list |
| roi-view.ts selected region rows under the list | covered, adopted | the Inspector's Region section: `value`, `unit` parts (`regionRows`) |
| pane-controls.ts CheckControl (a menu row keeps one checkbox while its state changes) | covered, adopted | `app/controls` createCheckbox returns `{ element, set }`; the callers keep it |
| chart-view.ts the graph traces' combined notes (Pixels, Mean, Std dev, Min and max, Mode; the profile's) | covered, adopted | `GraphTrace.note`; each graph sub-pane's `setNote` says why it is empty (no region, not shown, colour image, no line or rectangle) |
| chart-view.ts the histogram's Log scale | covered, adopted | `GraphData.ranges` with `log: true`, the counts as they are |
| measure-view.ts density standard Points row (one field per point) | covered, adopted | `MenuPane.setRows("Density standard", rows)`, a `createTextField` row for each point |
| chart-view.ts, measure-view.ts, results-view.ts menu rows given an empty label | covered, adopted | a control with its own label spans the row (DEF-072): the value rows and checkboxes carry their labels; a row of buttons keeps an empty one |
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
| inspector.ts step list (createPartList, attachReorder, partMenu) | covered, adopted | `list` part with `menu` (partMenu), `reorder` and `empty`; a step that did not run says "Not run" in its detail, but a line has no tip for the reason (Messages has it) |
| fitting-view.ts fits list (createPartList) | covered, adopted | `list` part, each line with its `hover` and its own menu (Show and Hide, then the part's) |
| fitting-view.ts model rows | covered, adopted | `dropdown`, `value`, `check` parts; Model, Line, Label, Results (and Start values, Held parameters, Parameters for a long list) are sections |
| fitting-view.ts, plot-view.ts data colour menu | covered, adopted | `dataColour` part (`custom: true`, `automatic` for a fit's Series colour) in a field row with its tip |
| threshold-view.ts phases list (renderOutline) | covered, adopted | `list` part |
| threshold-view.ts range slider, colour picker, pick size, rows | covered, adopted | `range` part, `colour` part (`label`), `dropdown` part (eyedropper `setSize`) |
| threshold-view.ts histogram with the phase bands (SVG; app.css .phase-band) | covered, adopted (2.7.15) | `graph` part with `bands`: one per grey phase in its mask colour, the current one last and `current: true` (OPEN-110) |
| data-view.ts worksheet Columns (Names) list (app.css .data-column-row) | covered, adopted | `list` part; a line has no tip, so the cells are its detail |
| data-view.ts worksheet rows, Reading, Column | covered, adopted | `value`, `dropdown`, `unit`, `buttons` parts |
| inspector.ts Kernel textarea | covered, adopted | `text` part with `multiline`; text that is not a kernel is reported and put back |
| plot-view.ts series reference input (cell picking) | covered, adopted (2.7.15) | `text` part with `placeholder`, `onFocus` and `onBlur`; the focus asks the worksheet for cells and the blur gives up; `setWaiting` on the field row while it waits (OPEN-112), as `waiting` on the Choose cells button |
| plot-view.ts axis number format | covered, adopted (2.7.15) | `numberFormat` part with a `tip` on both its rows (OPEN-111) |
| plot-view.ts series rows, axis Auto rows, part lines | covered, adopted | `value` (allowEmpty, shownText, editText), `dropdown` parts; `app/properties` createPartLine (no eye or swatch: Show and Hide in the menu) |
| Gamma slider | covered, adopted | `slider` part, typeable + openRange |
| Import…/Export… panel buttons | covered, adopted | `buttons` part, `command: "file.import" / "file.export"`, `label: null` |
| inspector.ts reveal(section) (a menu's Properties…, a chosen part) | covered, adopted | createApp `revealInspector(sectionKey)`; the folds are the frame setting `inspectorFolds`, which createApp owns, so the app keeps none |
| sections and groups that start folded (Display, Placement) | covered, adopted (2.7.15) | `folded: true` on the groups; the person's folds are kept (OPEN-113) |
| app.css .overridden dot on shell .label and .slider-row .head | covered, adopted | the specs' `overridden`; no inspector row sets it now and the rules are gone |
| tips on rows | covered, adopted | `tip` in each row and control spec (a row's `row.tip` for a drop-down); a button that waits for cells has `waiting` (2.7.15, OPEN-112); a step that failed has its reason as the line's `tip` |
| shell check `selectionPropertiesProblems` (looks for `.properties(` calls in the source) | covered, adopted | the Properties section is `properties: { path }` of a SectionPart, which the check now accepts (DEF-074) |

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
