// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The inspector follows the content selection: with nothing selected it shows the document's settings, with one image
// the image's properties, its step list and the parameters of the current step, and with several the size of the
// selection. It is stated as parts (`forge-shell/app/parts`): sections of typed rows, each drawn by the shell with its
// controls.ts builder. `Inspector.parts` makes the list; createApp draws it and draws it again when its key changes.
import { numberText } from "forge-shell/app/formats";
import { dataColour } from "forge-shell/app/colour-palettes";
import { showContextMenu, type MenuEntry } from "forge-shell/app/context-menu";
import type { GroupPart, InspectorParts, RowPart, SectionPart } from "forge-shell/app/parts";
import { partMenu } from "forge-shell/app/properties";
import { type RenameOptions, validateName } from "forge-shell/app/rename";
import { shortcutText } from "forge-shell/app/menus";
import { stepPhases, thresholdStep, type MaskDisplay, type Phase, dependencyCycle, CALCULATOR_OPERATIONS, annotationName, pictureFrame, pictureTextSize, type PlotAnnotation, maxValue, FILTER_VALUES, SIGMA_FILTERS, formatMeasure, type DisplaySettings, resolveCalibration, type Calibration, type Threshold, scaleAfterSteps, scaleOf, traceShapes, workingShape, type ImageCalibration, type DataReadOptions, type ColourModel, type ImageFormat, type ProjectImage, type Shape, type Step, type ProjectPlot, type DataTable, selectionEmpty, selectionPlan, selectionRanges, namesFromFirstRow, rangeLabel, rangeName, rangeReference, RANGE_ROLES, RANGE_ROLE_NAMES, TEXT_ROLES, type CellRange, type NamedRange, type RangeRole, type SheetSelection, type FitKind, type MeasureText, type Roi, type PlotPart } from "../engine";
import { beginParts, findPartsWith, foldGroups, mergeSingles, buttonRow, checkRow, commandRow, emptyNote, readRow, renameRow, selectRow, sliderRow, textValueRow, unitRow, WHOLE_PX } from "./fields";
import type { PlotDocument } from "./plot-document";
import { IMPORT_KEY } from "./menu-bar";
import { calibrationRows } from "./calibration-view";
import { placementRows } from "./placement-view";
import { maskRows, thresholdRows } from "./threshold-view";
import { displayRows } from "./display-view";
import { CALCULATOR_LABELS, CALCULATOR_TIPS, STEP_GROUPS, stepGroupItems, AXIS_LABELS, CONTRAST_LABELS, MATH_LABELS, MATH_TIPS, conversionText, FILTER_LABELS, FILTER_TIPS, kernelText, parseKernel, GREY_METHOD_LABELS, MAPPING_LABELS, phaseNameIn, stepName, stepSummary, TURN_LABELS } from "./step-wording";
import { dataSections } from "./data-view";
import { plotSections } from "./plot-view";
import { regionRows } from "./roi-view";
import { annotationColours, annotationSettings } from "./annotation-view";

/** The keys of the sections a menu or the work surface can reveal. */
export type SectionKey = "document" | "subject" | "placement" | "steps" | "step" | "calibration" | "annotations" | "annotation" | "region";

export interface InspectorHost {
  /** Rename an unsaved document: the name its first Save offers. */
  renameDocument(name: string): void;
  renameImage(id: string, name: string): void;
  setSnap(on: boolean): void;
  moveImage(id: string, x: number, y: number): void;
  turnImage(id: string, degrees: number): void;
  /** Add a step to the selected image, by the id of its Add step menu item. */
  addStep(item: string): void;
  removeStep(stepId: string): void;
  setStepEnabled(stepId: string, enabled: boolean): void;
  /** Move the step at `from` to before the step at `to` (which may be the number of steps). */
  moveStep(from: number, to: number): void;
  selectStep(stepId: string): void;
  /** Change a step's parameters, as one undoable edit. */
  changeStep(stepId: string, change: Partial<Step>): void;
  /** While a slider is dragged: the state before it, the live change (shown, not yet recorded), and its end. */
  beginPreview(): string;
  previewStep(stepId: string, change: Partial<Step>): void;
  endPreview(before: string): void;
  /** The Document section's actions: File › Import… (images and data files) and File › Export image…. */
  importImages(): void;
  /** Data mode: a data file's read options, and its name. */
  setDataRead(id: string, patch: Partial<DataReadOptions>): void;
  /** Choose a named range's cells in its worksheet. */
  selectName(name: NamedRange): void;
  /** Name the chosen cells (one column), or rename their name; give it a unit; remove it. */
  nameChosen(name: string): void;
  setNameUnit(id: string, unit: string): void;
  removeName(id: string): void;
  /** Name the chosen columns' cells from their first row, as Excel's Create from Selection. */
  nameFromFirstRow(): void;
  /** Add the chosen cells to a plot as series. */
  addChosenToPlot(plotId: string): void;
  /** Plot templates (app preferences): their names, the one new plots take, saving, applying; batch plotting. */
  templates(): string[];
  /** The app's data palette (Settings › General › Data colours), whose colours a series is offered first. */
  dataPalette(): string;
  saveTemplate(plotId: string): void;
  applyTemplate(plotId: string, name: string): void;
  batchPlot(plotId: string, sheetIds: string[]): void;
  /**
   * Wait for cells chosen in a worksheet to become a series' X, Y, error or labels, while its field has the focus
   * (quietly, the inspector kept as it is); null stops waiting.
   */
  pick(plotId: string, seriesId: string | null, which: "x" | "y" | "error" | "labels" | null): void;
  /** Give a chosen range a role for plotting (X, Y, Y error, Skip), for the session. */
  setCellRole(cells: CellRange, role: RangeRole): void;
  renameData(id: string, name: string): void;
  /** Relink…: choose the worksheet's file anew (one moved or renamed outside the app). */
  relinkData(id: string): void;
  /** A worksheet's position or size on the work surface, as one undoable edit. */
  placeData(id: string, box: Partial<{ x: number; y: number; width: number; height: number }>): void;
  /** Change a plot as one undoable edit. */
  editPlot(id: string, change: (plot: ProjectPlot) => void): void;
  /** Add a fit of a kind to a plot's series, make it the series' current fit and show it. */
  addFit(plotId: string, seriesId: string, kind: FitKind): void;
  addArea(plotId: string): void;
  /** Take several shaded areas off a plot as one undoable edit (OPEN-334). */
  removeAreas(plotId: string, ids: readonly string[]): void;
  /** Choose a part of the selected plot, as a click on it does; mark one while the pointer is on its line; its context menu. */
  choosePart(plotId: string, part: PlotPart): void;
  markPart(plotId: string, part: PlotPart | null): void;
  partMenu(plotId: string, part: PlotPart): MenuEntry[];
  exportSelection(): void;
  /** The app's default calibration, read-only here: it is set in Settings (an app preference). */
  appCalibration(): Calibration | null;
  /** The current phase's threshold: set (one undo step), drawn live while a slider moves, and recorded on release. */
  setThreshold(next: Threshold | null): void;
  /** The selected image's phases: add one, remove one, make one current, rename or recolour one; how masks are shown. */
  addPhase(): void;
  removePhase(id: string): void;
  selectPhase(id: string): void;
  changePhase(id: string, patch: Partial<Pick<Phase, "name" | "colour">>): void;
  setMaskDisplay(mode: MaskDisplay): void;
  previewThreshold(next: Threshold): void;
  /** Turn on the Crop tool, which shows the current Crop step's image uncropped with its box and handles. */
  editCrop(): void;
  /** Calibrate the selected image by a line region's length. */
  calibrateFromLine(roiId: string): void;
  /** Set the selected image's calibration ("image") or the document's default ("document"). */
  setCalibration(target: "image" | "document", next: ImageCalibration): void;
  /** Put text on the clipboard and say what was copied. */
  copyText(text: string, what: string): void;
  /** Set the selected image's display settings as one edit, or show them while a slider moves. */
  setDisplay(next: DisplaySettings | undefined): void;
  previewDisplay(next: DisplaySettings): void;
  /** Report a result or a rejected value: status bar and Messages. */
  report(text: string, kind: "info" | "error"): void;
  /** Turn on the eyedropper for the selected image's colour threshold; set the ranges around a chosen colour; its size choice. */
  pickColour(): void;
  pickFrom(rgb: [number, number, number], tolerance: number): void;
  setPickSize(size: number): void;
  /** The selected image's annotations: a new text at its middle; change some of them as one edit; take some off. */
  addLabel(): void;
  editAnnotations(imageId: string, ids: readonly string[], change: (item: PlotAnnotation) => PlotAnnotation): void;
  removeAnnotations(ownerId: string, ids: readonly string[]): void;
  /** Change a region of the selected image (its name or its box). */
  changeRoi(roiId: string, patch: Partial<Roi>): void;
  /** How a plot's text is measured, for the headroom its legend takes (a canvas in the page). */
  measure(): MeasureText;
  /** Open a section of the inspector and bring it into view (`app.revealInspector`). */
  reveal(section: SectionKey): void;
  /** What the drawn part with this id built (`app.inspectorPart`): a slider's `set`. */
  part<T = unknown>(id: string): T | null;
}

// =====================================================================================================================
// WORDING                                                                                     @anchor inspector.wording
// =====================================================================================================================

export const FORMAT_LABELS: Record<ImageFormat, string> = { png: "PNG", jpeg: "JPEG", tiff: "TIFF" };
export const COLOUR_LABELS: Record<ColourModel, string> = { grey: "Grey", "grey-alpha": "Grey with alpha", rgb: "RGB", rgba: "RGB with alpha", palette: "Palette", cmyk: "CMYK", ycbcr: "YCbCr" };

/** The Add step menu: a submenu per group (Convert, Geometry, Adjust, Filters, Combine), as Document › Add step. */
export function addStepMenu(add: (id: string) => void): MenuEntry[] {
  return STEP_GROUPS.map((group) => ({ label: group, items: stepGroupItems(group).map((item) => ({ label: item.label, action: () => add(item.id) })) }));
}

/** A file size with a binary unit and a space before it: 84 B, 12.1 KB, 3.4 MB. */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024, unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

/** Content pixels: whole numbers, with the unit after a space. */
const formatPx = (value: number, unit: string) => `${Math.round(value)} ${unit}`;
/** Grey values: whole numbers without a unit. */
const formatValue = (value: number) => String(Math.round(value));
/** Gamma: two decimals at most. */
const formatGamma = (value: number) => String(Math.round(value * 100) / 100);
/** The gamma slider's range; the field takes any value above 0. */
const GAMMA_MIN = 0.1, GAMMA_MAX = 5;

/** A filter's number fields: label, key, unit and tip. */
const FILTER_FIELDS: Record<"sigma" | "radius" | "weight" | "threshold", [string, "radius" | "weight" | "threshold", string, string]> = {
  sigma: ["Sigma", "radius", "px", "The standard deviation of the Gaussian, in pixels; the kernel reaches 4 sigma."],
  radius: ["Radius", "radius", "px", "The radius of the circular neighbourhood, in pixels, as ImageJ's rank filters take it."],
  weight: ["Weight", "weight", "", "How much of the blur is taken away, from 0.1 to 0.9; the result is divided by 1 minus the weight."],
  threshold: ["Threshold", "threshold", "", "How far from the neighbourhood's median a value must be to be replaced, in the image's own values."],
};

/** A short, stable text for a string: part of the inspector's key. */
function hashed(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}

/** Sliders and range sliders are left out of the key's text: a drag changes their value without redrawing the inspector. */
const keyText = (_name: string, value: unknown): unknown => {
  const row = value as { part?: string; spec?: { value?: unknown } } | null;
  return row && (row.part === "slider" || row.part === "range") ? { ...row, spec: { ...row.spec, value: 0 } } : value;
};

// =====================================================================================================================
// THE INSPECTOR                                                                         @anchor inspector.the-inspector
// =====================================================================================================================

export class Inspector {
  /** Where the person last scrolled the inspector, kept across rebuilds as a design app keeps its panels still. */
  private wantedScroll = 0;
  /** The position the inspector last set itself, to tell its own scroll events from the person's. */
  private placedScroll = 0;
  /** Keyboard moves in the step list redraw the inspector; the current row takes the focus back. */
  private focusCurrent = false;
  /** Worksheets left out of batch plotting this session (they are ticked by default). */
  private readonly batchOff = new Set<string>();

  constructor(private readonly root: HTMLElement, private readonly host: InspectorHost) {
    root.setAttribute("aria-label", "Inspector");
    findPartsWith((id) => host.part(id));
    // Only the person's own scrolling moves the remembered position; a scroll the browser makes when a redraw is
    // briefly shorter is not taken as theirs.
    root.addEventListener("scroll", () => { if (Math.abs(root.scrollTop - this.placedScroll) > 1) this.wantedScroll = root.scrollTop; this.placedScroll = root.scrollTop; });
  }

  /**
   * The inspector for the document and its selection, as the shell's parts: one list of sections grouped by subject, each
   * with its own actions as its first row. A section that does not apply to the selection is left out. With no document
   * the document's rows stay, dimmed. The key is what is shown (the selection and the document's revision) with a hash of
   * the rows' text, so that anything that changes what a row says draws the inspector again.
   */
  parts(doc: PlotDocument | null): InspectorParts {
    beginParts();
    const sections: SectionPart[] = [this.documentSection(doc)];
    let mode = "none", ids = "";
    const selected = doc?.selectedImages() ?? [];
    const data = doc?.selectedData() ?? null;
    const plot = doc?.selectedPlot() ?? null;
    if (doc && data) {
      mode = "data"; ids = data.id;
      sections.push(...this.dataSections(doc, data));
    } else if (doc && plot) {
      mode = "plot"; ids = `${plot.id}:${JSON.stringify(doc.selectedPart())}`;
      sections.push(...this.plotSections(doc, plot));
    } else if (doc && selected.length === 1 && doc.selection.size === 1) {
      mode = "image"; ids = [selected[0].id, ...(doc.selectedAnnotations()?.ids ?? [])].join(",");
      sections.push(...this.imageSections(doc, selected[0]));
    } else if (doc && doc.selection.size > 1) {
      mode = "selection"; ids = [...doc.selection].join(",");
      sections.push(this.selectionSection(doc.selectedObjects()));
    } else {
      // The selection's section stays in its place with nothing selected, showing Nothing selected., so the inspector does
      // not jump as the selection comes and goes.
      sections.push({ key: "subject", title: "Selection", place: "content", rows: [emptyNote("Nothing selected.")] });
      sections.push({ key: "calibration", title: "Default calibration", place: "extras", rows: this.documentCalibrationRows(doc) });
    }
    // One fold rule for every part: its rows and first group open, the other groups folded.
    const merged = mode === "plot" || mode === "image" ? sections.map(mergeSingles) : sections;
    const folded = merged.map(foldGroups);
    const shown = JSON.stringify(folded, keyText);
    const key = `${mode}:${ids}:${doc?.revision ?? 0}:${hashed(shown)}`;
    // The shell draws the parts after this returns: the scroll and the focus follow.
    queueMicrotask(() => this.drawn());
    return { key, sections: folded };
  }

  /** After the shell drew the parts: put the scroll back and the focus on the current step. */
  private drawn(): void {
    if (this.focusCurrent) { this.focusCurrent = false; this.root.querySelector<HTMLElement>('.part-line[aria-selected="true"]')?.focus(); }
    // A redraw that is shorter for a moment clamps the position; the next full one returns to where the person was.
    this.root.scrollTop = this.wantedScroll;
    this.placedScroll = this.root.scrollTop;
  }

  /** Open and show the chosen part's Properties (a part chosen on the plot, a fit added, Properties…). */
  revealPart(doc: PlotDocument | null): void {
    if (doc?.selectedPlot()) this.host.reveal("subject");
    else if (doc?.selectedAnnotations()) this.host.reveal("annotation");
  }

  // ===================================================================================================================
  // THE DOCUMENT SECTION                                                         @anchor inspector.the-document-section
  // ===================================================================================================================

  /**
   * The Document section, first in every mode (documentation/INSPECTOR-LAYOUT.md): Import… and Export…, then
   * the document's Name (editable while unsaved), File, Images and Grid, and Snap to grid. An action that does not apply
   * is disabled, its tip saying why. Copy, Duplicate and Delete are Edit's (Cmd+C, Cmd+D, Backspace).
   */
  private documentSection(doc: PlotDocument | null): SectionPart {
    const selected = doc?.selectedImages() ?? [], shown = selected.filter((image) => doc!.ready(image.id));
    const plots = doc ? doc.project.plots.filter((plot) => doc.selection.has(plot.id)) : [];
    const actions = commandRow([
      { command: "file.import", disabled: !doc, onClick: () => this.host.importImages(), tip: doc ? `Import images or data files (CSV, text, Excel)… (${shortcutText(IMPORT_KEY)})` : "Open or create a document first." },
      { command: "file.export", primary: true, disabled: !(shown.length > 0 || plots.length > 0), onClick: () => this.host.exportSelection(),
        tip: shown.length ? "Choose the options with a preview, then export the result of the steps; the original is never written."
          : plots.length ? `Choose the options with a preview, then export ${plots.length === 1 ? "the plot" : "the plots"}.`
          : "Select images or plots on the work surface to export them." },
    ]);
    // A saved document keeps its file's name (renaming it on disk is not offered yet); an unsaved one renames here.
    const name = this.nameRow(doc?.name ?? "", doc && !doc.path ? {
      current: () => doc.name, label: "Document name",
      validate: (next) => validateName(next), apply: (next) => this.host.renameDocument(next.trim()),
      onError: (message) => this.host.report(message, "error"),
    } : null);
    // A toggle of the subject sits at the foot of its section.
    return {
      key: "document", title: "Document", place: "document",
      rows: [actions, name,
        readRow("File", doc?.path ? doc.path.split(/[\\/]/).pop()! : "Not saved", doc?.path ? `Saved at ${doc.path}.` : null),
        readRow("Images", String(doc?.project.images.length ?? 0)), ...(doc?.project.data.length ? [readRow("Data", String(doc.project.data.length))] : []),
        readRow("Grid", numberText(`${doc?.project.grid.spacing ?? 16} px`)),
        checkRow("Snap to grid", doc?.project.grid.snap ?? true, (on) => this.host.setSnap(on), { tip: "Move images in grid steps; hold Option while dragging to place them freely." })],
    };
  }

  /** A Name row that renames in place (click or F2); a plain row without `options`. */
  private nameRow(name: string, options: RenameOptions | null, label = "Name"): RowPart {
    return options ? renameRow(label, options) : readRow(label, name);
  }

  // ===================================================================================================================
  // A WORKSHEET AND A PLOT                                                          @anchor inspector.a-worksheet-and-a
  // ===================================================================================================================

  private dataSections(doc: PlotDocument, data: NonNullable<ReturnType<PlotDocument["selectedData"]>>): SectionPart[] {
    return dataSections({
      actions: (table) => this.cellRows(doc, data.id, data.name, table, doc.selectedColumn?.id === data.id ? doc.selectedColumn.cells : null),
      setRead: (id, patch) => this.host.setDataRead(id, patch), selectName: (name) => this.host.selectName(name), rename: (id, name) => this.host.renameData(id, name), relink: (id) => this.host.relinkData(id),
      report: (text, kind) => this.host.report(text, kind), fileSize, place: (id, box) => this.host.placeData(id, box),
    }, data, doc.project.data, doc.tables.get(data.id), doc.selectedColumn?.id === data.id ? doc.selectedColumn.column : null, doc.project.ranges);
  }

  private plotSections(doc: PlotDocument, plot: ProjectPlot): SectionPart[] {
    return plotSections({
      part: doc.selectedPart() ?? { kind: "plot" },
      choose: (part) => this.host.choosePart(plot.id, part), mark: (part) => this.host.markPart(plot.id, part), menu: (part) => this.host.partMenu(plot.id, part),
      edit: (id, change) => this.host.editPlot(id, change), report: (text, kind) => this.host.report(text, kind),
      chosenCells: () => {
        const last = doc.lastCells, table = last ? doc.table(last.id) : null, link = last ? doc.dataLink(last.id) : null;
        const ranges = last && table && link ? selectionRanges(table, last.cells, last.id) : [];
        return ranges.length ? { ranges, text: ranges.map((cells) => rangeReference(cells, link!.name, table)).join(", ") } : null;
      },
      addChosen: (id) => this.host.addChosenToPlot(id),
      pick: (plotId, seriesId, which) => this.host.pick(plotId, seriesId, which),
      picking: doc.picking?.plotId === plot.id ? { seriesId: doc.picking.seriesId, which: doc.picking.which } : null,
      sheets: doc.project.data.map((link) => ({ id: link.id, name: link.name, table: doc.table(link.id) })),
      templates: this.host.templates(), dataPalette: this.host.dataPalette(),
      saveTemplate: (id) => this.host.saveTemplate(id), applyTemplate: (id, name) => this.host.applyTemplate(id, name),
      batchPlot: (id, sheets) => this.host.batchPlot(id, sheets),
      batchOff: this.batchOff,
      addFit: (plotId, seriesId, kind) => this.host.addFit(plotId, seriesId, kind), addArea: (plotId) => this.host.addArea(plotId), removeAreas: (plotId, ids) => this.host.removeAreas(plotId, ids), removeAnnotations: (plotId, ids) => this.host.removeAnnotations(plotId, ids),
      copy: (text, what) => this.host.copyText(text, what),
      measure: () => this.host.measure(),
    }, plot, doc.project.plots, doc.plotSources());
  }

  /**
   * The worksheet's rows for the cells chosen in it: each range's role in a plot (X, Y, Y error, Label, Skip), where
   * they are (Sheet!B2:B40) and, for one column, their Name and Unit, as Excel's Name Box; Name from row n, as Excel's
   * Create from Selection. Plots are made from the toolbar's plot kinds, as Excel's Insert › Chart; none with no cells.
   */
  private cellRows(doc: PlotDocument, id: string, sheet: string, table: DataTable | null, cells: SheetSelection | null): RowPart[] {
    const rows: RowPart[] = [];
    const chosen = !selectionEmpty(cells);
    const ranges = table && chosen ? selectionRanges(table, cells, id) : [];
    const plan = table && chosen ? selectionPlan(table, cells, id, doc.roleOf) : { ranges: [], pairs: [] };
    const label = (range: CellRange) => rangeLabel(doc.project.ranges, range, sheet, table).replace(/^.*!/, "");
    if (!table || !ranges.length) return rows;
    const report = (message: string) => this.host.report(message, "error");
    // What each chosen range is to a plot, as Origin's Plot Setup designates columns; plots are made from the toolbar.
    for (const item of plan.ranges) {
      rows.push(selectRow<RangeRole>(label(item.cells), (item.numeric ? RANGE_ROLES : TEXT_ROLES).map((role) => [role, RANGE_ROLE_NAMES[role]] as const), item.role,
        (role) => this.host.setCellRole(item.cells, role),
        { tip: item.numeric ? "What these cells are to the plot: X, Y (against the nearest X chosen before it), Y error (± bars for the Y before it), Label (text by each point of the Y before it) or Skip." : "These cells hold text: Label writes it by each point of the Y before it; Skip leaves them out." }));
    }
    if (ranges.length === 1) {
      rows.push(readRow("Cells", ranges.map((range) => rangeReference(range, sheet, table).replace(/^.*!/, "")).join(", "), `The chosen cells of ${sheet}, as Origin and Excel write them.`));
      const names = doc.project.ranges, own = names.find((name) => name.data === id && name.column === ranges[0].column && (name.rows === null ? ranges[0].rows === null : !!ranges[0].rows && name.rows.first === ranges[0].rows.first && name.rows.last === ranges[0].rows.last));
      const labelled = own ?? rangeName(names, ranges[0]);
      rows.push(textValueRow("Name", own?.name ?? "", () => null, (next) => this.host.nameChosen(next), report,
        { tip: own ? "The name in the legend and axis titles; empty removes it. Type =B1 to take a cell's text." : `Name these cells to label them in plots${labelled ? ` (now labelled ${labelled.name} by their column's name)` : ""}. Type a name, or =B1 to take a cell's text.`, editText: own?.name ?? "" }));
      if (own) {
        rows.push(textValueRow("Unit", own.unit, () => null, (next) => this.host.setNameUnit(own.id, next), report,
          { tip: `The unit in axis titles: ${own.unit ? `${own.name} (${own.unit})` : own.name}. Type =C1 to take a cell's text.`, editText: own.unit }));
      }
    } else {
      rows.push(readRow("Cells", ranges.map((range) => rangeReference(range, sheet, table).replace(/^.*!/, "")).join(", "), `The chosen columns of ${sheet}, as Origin and Excel write them.`));
    }
    // Offered only when the chosen cells start with a heading: text above numbers, named here before it is pressed.
    const headings = namesFromFirstRow(ranges, table);
    if (headings.length) {
      const first = (ranges[0].rows?.first ?? 0) + 1;
      const names = headings.map((item) => (item.unit ? `${item.name} (${item.unit})` : item.name)).join(", ");
      rows.push(buttonRow([{ label: `Name from row ${first}`, onClick: () => this.host.nameFromFirstRow(),
        tip: `Name the cells below row ${first} by its text, as Excel's Create from Selection: ${names}.` }]));
    }
    return rows;
  }

  // ===================================================================================================================
  // AN IMAGE                                                                                 @anchor inspector.an-image
  // ===================================================================================================================

  /** The document's default calibration, with nothing selected. */
  private documentCalibrationRows(doc: PlotDocument | null): RowPart[] {
    return calibrationRows({
      target: "document", own: doc?.project.calibration ?? null, documentDefault: doc?.project.calibration ?? null,
      apply: (next) => this.host.setCalibration("document", next), report: (message) => this.host.report(message, "error"),
    });
  }

  /**
   * One image, below the Document section, in the order of the work: the image with its file (its display and placement
   * as groups), its calibration, the steps, the current step, its annotations and the selected region.
   */
  private imageSections(doc: PlotDocument, image: ProjectImage): SectionPart[] {
    const sections: SectionPart[] = [this.imageSection(doc, image), this.calibrationSection(doc, image), this.stepsSection(doc, image)];
    const step = image.steps.find((item) => item.id === doc.currentStep.get(image.id));
    if (step) sections.push(this.stepSection(doc, image, step));
    if (image.annotations?.length) sections.push(...this.annotationSections(doc, image));
    const roi = doc.selectedRoi?.imageId === image.id ? image.rois.find((item) => item.id === doc.selectedRoi!.roiId) ?? null : null;
    if (roi) sections.push(this.regionSection(doc, image, roi));
    return sections;
  }

  /** The Image section: its name and pixels; its file's details in a popover; how it is drawn (open) and where it sits (folded) as groups. */
  private imageSection(doc: PlotDocument, image: ProjectImage): SectionPart {
    const state = doc.images.get(image.id);
    const ready = doc.ready(image.id);
    const groups: GroupPart[] = [];
    // How the image is drawn; left out while the image cannot be shown.
    if (ready) {
      groups.push({ key: "display", title: "Display", folded: true, rows: displayRows({
        display: image.display, working: ready.working, set: (next) => this.host.setDisplay(next),
        beginPreview: () => this.host.beginPreview(), preview: (next) => this.host.previewDisplay(next), endPreview: (before) => this.host.endPreview(before),
        report: (message) => this.host.report(message, "error"), slider: (id) => this.host.part<{ set(value: number): void }>(id),
      }) });
    }
    groups.push({ key: "placement", title: "Placement", folded: true, rows: placementRows({
      noun: "the image", box: image, editable: ["x", "y"],
      apply: (key, value) => this.host.moveImage(image.id, key === "x" ? value : image.x, key === "y" ? value : image.y),
      tips: { width: "The image's width in pixels, after its steps; it is drawn a pixel to a pixel.", height: "The image's height in pixels, after its steps; it is drawn a pixel to a pixel." },
      angle: { value: image.angle ?? 0, apply: (degrees) => this.host.turnImage(image.id, degrees) },
    }) });
    // What was read from the file is looked up rarely: a popover group, its summary the format, depth and size, with the
    // status in view while the file cannot be read.
    const trouble = state?.kind === "missing" || state?.kind === "unreadable";
    const status = readRow("Status", state?.kind === "missing" ? "Missing" : state?.kind === "unreadable" ? "Unreadable" : state?.kind === "loading" ? "Loading" : image.embedded ? "Inside the document" : "Linked, read-only");
    const file: GroupPart = { key: "file", title: "File details", popover: { summary: `${FORMAT_LABELS[image.source.format]}, ${image.source.bitDepth} bit, ${numberText(fileSize(image.source.bytes))}` }, rows: [
      readRow("File", image.file, image.embedded ? "Pasted, and kept inside the document; it has no file of its own." : image.path ? `Read-only original at ${image.path}.` : "Read-only original; the browser preview gives no folder."),
      ...(trouble ? [] : [status]),
      readRow("Format", FORMAT_LABELS[image.source.format]),
      readRow("Bit depth", `${image.source.bitDepth} bit`),
      readRow("Colour", COLOUR_LABELS[image.source.colour]),
      readRow("File size", numberText(fileSize(image.source.bytes))),
    ] };
    return {
      key: "subject", title: "Image", place: "properties",
      rows: [
        this.nameRow(image.name, {
          current: () => image.name, label: "Image name",
          validate: (next) => validateName(next, { taken: doc.project.images.filter((other) => other !== image).map((other) => other.name) }),
          apply: (next) => this.host.renameImage(image.id, next.trim()), onError: (message) => this.host.report(message, "error"),
        }),
        ...(trouble ? [status] : []),
        readRow("Pixels", `${numberText(image.source.widthPx)} × ${numberText(image.source.heightPx)}`),
      ],
      groups: [file, ...groups],
    };
  }

  /** The image's calibration: its own, or the document's default it follows. */
  private calibrationSection(doc: PlotDocument, image: ProjectImage): SectionPart {
    const resolved = resolveCalibration(image.calibration, doc.project.calibration, this.host.appCalibration()).calibration;
    const result = traceShapes(workingShape(image.source), image.steps).at(-1)!;
    const selectedRoi = doc.selectedRoi?.imageId === image.id ? image.rois.find((roi) => roi.id === doc.selectedRoi!.roiId) ?? null : null;
    const own = image.calibration && image.calibration !== "pixels" ? image.calibration : null;
    return {
      key: "calibration", title: "Calibration", place: "properties",
      rows: calibrationRows({
        target: "image", own: image.calibration, documentDefault: doc.project.calibration ?? this.host.appCalibration(),
        result: { scale: scaleAfterSteps(scaleOf(resolved), image.steps), widthPx: result.widthPx, heightPx: result.heightPx },
        source: image.source,
        apply: (next) => this.host.setCalibration("image", next), report: (message) => this.host.report(message, "error"),
        selectedLine: selectedRoi?.type === "line" ? { id: selectedRoi.id, name: selectedRoi.name } : null,
        followedLine: own?.line !== undefined ? image.rois.find((roi) => roi.id === own.line)?.name ?? null : null,
        useLine: (roiId) => this.host.calibrateFromLine(roiId),
      }),
    };
  }

  /** The selected region's name, box and measures, below the image's own rows; the regions' list is the Measure pane's. */
  private regionSection(doc: PlotDocument, image: ProjectImage, roi: Roi): SectionPart {
    const result = doc.ready(image.id) ? traceShapes(workingShape(image.source), image.steps).at(-1)! : null;
    const resolved = resolveCalibration(image.calibration, doc.project.calibration, this.host.appCalibration()).calibration;
    return {
      key: "region", title: "Region", place: "properties",
      rows: regionRows({
        image, result, scale: scaleAfterSteps(scaleOf(resolved), image.steps), current: roi,
        rename: (id, name) => this.host.changeRoi(id, { name }), change: (id, patch) => this.host.changeRoi(id, patch),
        report: (message) => this.host.report(message, "error"),
      }),
    };
  }

  /** The texts and arrows over the image, one line each, the chosen ones marked; the Properties of those follow. */
  private annotationSections(doc: PlotDocument, image: ProjectImage): SectionPart[] {
    const all = image.annotations ?? [], part = doc.chosenOn(image), ids = part.kind === "annotation" ? part.ids : [], chosen = all.filter((item) => ids.includes(item.id));
    const target = (id: string): PlotPart => ({ kind: "annotation", ids: [id] });
    const list: SectionPart = {
      key: "annotations", title: "Annotations", place: "properties",
      rows: [
        buttonRow([
          { label: "Add text", tip: "Add a text at the centre of the selected region, or of the image. Texts and arrows are drawn over the image and kept out of its pixels.", onClick: () => this.host.addLabel() },
          { label: "Remove", disabled: !chosen.length, tip: chosen.length ? "Remove the chosen annotations; the image is unchanged." : "Choose an annotation to remove it.", onClick: () => this.host.removeAnnotations(image.id, ids) },
        ]),
        { id: "annotations", part: "list", spec: { label: "Annotations of the image", noun: "annotations", items: all.map((item) => ({
          id: item.id, name: annotationName(item.id, all), detail: item.kind === "text" ? item.text.replace(/\s+/g, " ") : "", selected: ids.includes(item.id),
          select: () => this.host.choosePart(image.id, target(item.id)), hover: (on) => this.host.markPart(image.id, on ? target(item.id) : null), menu: () => this.host.partMenu(image.id, target(item.id)),
        })), selection: {
          // Several annotations are chosen together as in Finder (OPEN-344), and Delete removes them in one edit.
          ids, current: ids.at(-1) ?? null,
          select: (next) => this.host.choosePart(image.id, next.length ? { kind: "annotation", ids: [...next] } : { kind: "plot" }),
          remove: (next) => this.host.removeAnnotations(image.id, next),
        } } },
      ],
    };
    if (!chosen.length) return [list];
    const { widthPx, heightPx } = traceShapes(doc.ready(image.id)?.decoded.raster ?? workingShape(image.source), image.steps).at(-1)!;
    const { rows, groups } = annotationSettings({
      items: chosen, frame: pictureFrame({ widthPx, heightPx }), picture: { size: pictureTextSize({ widthPx, heightPx }) }, palette: this.host.dataPalette(), used: annotationColours(all),
      report: (message) => this.host.report(message, "error"),
      edit: (change) => this.host.editAnnotations(image.id, ids, change),
    });
    return [list, { key: "annotation", title: chosen.length === 1 ? annotationName(ids[0], all) : `${chosen.length} annotations`, place: "properties", rows, groups }];
  }

  // ===================================================================================================================
  // STEPS                                                                                       @anchor inspector.steps
  // ===================================================================================================================

  /** The step list: what import changed, then each step, with Add step and Remove first. */
  private stepsSection(doc: PlotDocument, image: ProjectImage): SectionPart {
    const ready = doc.ready(image.id);
    const current = doc.currentStep.get(image.id);
    const problems = new Map((ready?.problems ?? []).map((problem) => [problem.id, problem.message]));
    const rows: RowPart[] = [buttonRow([
      { label: "Add step", disabled: !ready, tip: ready ? "Add a step at the end of the list." : "The image must be shown before steps can be added.", onClick: (button) => {
        const opener = button(), rect = opener?.getBoundingClientRect();
        if (rect) showContextMenu(rect.left, rect.bottom + 2, addStepMenu((id) => this.host.addStep(id)), rect.top, opener);
      } },
      { label: "Remove", disabled: !current, tip: "Remove the current step.", onClick: () => { if (current) this.host.removeStep(current); } },
    ])];
    if (ready?.decoded.conversions.length) rows.push(readRow("On import", conversionText(ready.decoded.conversions), "Import made these changes to reach a grey or RGB image; the file is unchanged."));
    const details = image.steps.map((step) => (problems.get(step.id) ? "Not run" : stepSummary(step, (id) => doc.image(id)?.name ?? "a missing image", phaseNameIn(image.steps), numberText)));
    // Each step is a part line: its number and name, its summary; a click, Enter or Space makes it current, a right-click
    // opens its menu (which holds Step enabled), and a drag reorders the list.
    rows.push({
      id: "steps", part: "list",
      spec: {
        label: "Steps", noun: "steps",
        items: image.steps.map((step, index) => ({
          id: step.id, name: `${index + 1}. ${stepName(step)}`, selected: step.id === current, detail: details[index], tip: problems.get(step.id),
          select: () => { this.host.selectStep(step.id); this.focusCurrent = true; },
        })),
        menu: (id) => {
          const index = image.steps.findIndex((item) => item.id === id), step = image.steps[index];
          if (!step) return [];
          return partMenu({
            actions: [{ label: "Step enabled", checked: step.enabled, action: () => this.host.setStepEnabled(step.id, !step.enabled) }],
            edit: [{ label: "Remove step", action: () => this.host.removeStep(step.id) }],
            arrange: [
              index > 0 ? { label: "Move step up", action: () => this.host.moveStep(index, index - 1) } : { label: "Move step up", title: "This is the first step." },
              index < image.steps.length - 1 ? { label: "Move step down", action: () => this.host.moveStep(index, index + 1) } : { label: "Move step down", title: "This is the last step." },
            ],
          });
        },
        reorder: { move: (from, to) => this.host.moveStep(from, to) },
      },
    });
    return { key: "steps", title: "Steps", place: "properties", rows };
  }

  /** The parameters of the current step, for the image it receives. */
  private stepSection(doc: PlotDocument, image: ProjectImage, step: Step): SectionPart {
    const ready = doc.ready(image.id);
    const before = traceShapes(ready ? ready.decoded.raster : workingShape(image.source), image.steps)[image.steps.indexOf(step)];
    const built = this.stepRows(doc, image, step, before);
    return { key: "step", title: stepName(step), place: "properties", rows: built.rows, ...(built.groups ? { groups: built.groups } : {}) };
  }

  private stepRows(doc: PlotDocument, image: ProjectImage, step: Step, before: Shape): { rows: RowPart[]; groups?: GroupPart[] } {
    const rows: RowPart[] = [];
    const change = (patch: Partial<Step>) => this.host.changeStep(step.id, patch);
    const report = (message: string) => this.host.report(message, "error");
    const M = maxValue(before.bitDepth);
    const valueField = (label: string, key: string, value: number, unit: string, tip: string) => {
      rows.push(unitRow(label, value, unit, unit ? formatPx : formatValue, unit ? WHOLE_PX : { whole: true, least: 0 }, (next) => change({ [key]: next } as Partial<Step>), tip));
    };
    if (step.type === "grey") {
      rows.push(selectRow("Method", Object.entries(GREY_METHOD_LABELS), step.method, (method) => change({ method } as Partial<Step>),
        { tip: "Luminance weighs red, green and blue by 0.299, 0.587 and 0.114 (Rec. 601)." }));
    } else if (step.type === "8-bit") {
      rows.push(selectRow("Mapping", Object.entries(MAPPING_LABELS), step.mapping, (mapping) => change({ mapping } as Partial<Step>),
        { tip: "Min-max stretches the image's own range to 0 to 255; a fixed range clips outside it." }));
      // The range's ends apply only to a fixed range: left out otherwise, not greyed (Applies or absent).
      if (step.mapping === "range") {
        valueField("Low", "low", step.low, "", `The value that becomes 0, from 0 to ${M}.`);
        valueField("High", "high", step.high, "", `The value that becomes 255, from 0 to ${M}.`);
      }
    } else if (step.type === "crop") {
      rows.push(buttonRow([{ label: "Edit on image", onClick: () => this.host.editCrop(),
        tip: "Turn on the Crop tool: the image is shown uncropped with the box; drag the box, an edge or a corner to change it. Esc or the Select tool shows it cropped again." }]));
      rows.push(readRow("Image", `${numberText(before.widthPx)} × ${numberText(before.heightPx)} px`, "The image this step receives; the image stays shown cropped unless the Crop tool is on."));
      valueField("X", "x", step.x, "px", "The left edge of the rectangle, in pixels of the image this step receives.");
      valueField("Y", "y", step.y, "px", "The top edge of the rectangle, in pixels of the image this step receives.");
      valueField("Width", "width", step.width, "px", "The width of the rectangle, in pixels.");
      valueField("Height", "height", step.height, "px", "The height of the rectangle, in pixels.");
    } else if (step.type === "rotate") {
      rows.push(selectRow("Angle", Object.entries(TURN_LABELS), String(step.quarterTurns), (turns) => change({ quarterTurns: Number(turns) } as Partial<Step>)));
    } else if (step.type === "canvas") {
      rows.push(readRow("Image", `${numberText(before.widthPx)} × ${numberText(before.heightPx)} px`, "The image this step receives. A canvas of the same size with the image moved is a translation."));
      valueField("Width", "width", step.width, "px", "The canvas's width, in pixels.");
      valueField("Height", "height", step.height, "px", "The canvas's height, in pixels.");
      valueField("X", "x", step.x, "px", "Where the image's left edge goes on the canvas; negative cuts the left side off.");
      valueField("Y", "y", step.y, "px", "Where the image's top edge goes on the canvas; negative cuts the top off.");
      valueField("Background", "value", step.value, "", `The value of the canvas outside the image, from 0 to ${M}, in every channel.`);
    } else if (step.type === "flip") {
      rows.push(selectRow("Axis", Object.entries(AXIS_LABELS), step.axis, (axis) => change({ axis } as Partial<Step>)));
    } else if (step.type === "levels") {
      rows.push(this.levelSlider(step, "black", "Black point", 0, M, `Values at or below this become 0. From 0 to ${M}.`));
      rows.push(this.levelSlider(step, "white", "White point", 0, M, `Values at or above this become ${M}. From 0 to ${M}.`));
      rows.push(this.levelSlider(step, "gamma", "Gamma", GAMMA_MIN, GAMMA_MAX, "Above 1 brightens the middle values, below 1 darkens them."));
    } else if (step.type === "filter") {
      rows.push(...this.filterRows(step, change, report));
    } else if (step.type === "fill") {
      rows.push(readRow("Region", step.region.name));
      rows.push(selectRow("Area", [["inside", "Inside the region"], ["outside", "Outside the region"]], step.outside ? "outside" : "inside", (value) => change({ outside: value === "outside" } as Partial<Step>),
        { tip: "Fill the region's pixels, or clear everything outside it." }));
      rows.push(this.numberRow(step.value, "Value", "", (value) => change({ value } as Partial<Step>), `The value given to every channel, from 0 to ${M}.`));
    } else if (step.type === "math") {
      rows.push(selectRow("Operation", Object.entries(MATH_LABELS), step.operation, (value) => change({ operation: value } as Partial<Step>),
        { tip: `${MATH_TIPS[step.operation]} Results are rounded and kept from 0 to ${M}.` }));
      if (step.operation !== "log") rows.push(this.numberRow(step.value, "Value", "", (value) => change({ value } as Partial<Step>), "The value the operation uses."));
    } else if (step.type === "contrast") {
      rows.push(selectRow("Method", Object.entries(CONTRAST_LABELS), step.method, (value) => change({ method: value } as Partial<Step>),
        { tip: step.method === "normalize" ? "Stretch the values to the full range, leaving a few pixels saturated at each end." : "Spread the values so that each level holds about as many pixels." }));
      if (step.method === "normalize") rows.push(this.numberRow(step.saturated, "Saturated", "%", (saturated) => change({ saturated } as Partial<Step>), "The share of pixels pushed to 0 or the maximum, half at each end."));
    } else if (step.type === "calculator") {
      rows.push(selectRow("Operation", CALCULATOR_OPERATIONS.map((op) => [op, CALCULATOR_LABELS[op]]), step.operation, (value) => change({ operation: value } as Partial<Step>),
        { tip: `${CALCULATOR_TIPS[step.operation]} Results are rounded and kept from 0 to ${M}.` }));
      // An image that reads this one cannot be chosen, so that no image depends on itself.
      const choices = doc.project.images.filter((other) => other.id !== image.id && !dependencyCycle(doc.project.images, image.id, [{ type: "calculator", enabled: true, imageId: other.id }]));
      const held: [string, string][] = step.imageId && !choices.some((item) => item.id === step.imageId) ? [[step.imageId, doc.image(step.imageId)?.name ?? "A missing image"]] : [];
      rows.push(selectRow("Other image", [["", "Choose…"], ...choices.map((item) => [item.id, item.name] as [string, string]), ...held], step.imageId, (imageId) => change({ imageId } as Partial<Step>),
        { tip: "The image to combine with this one; the result of its own steps is read. It must have the same size, channels and depth." }));
    } else if (step.type === "paste") {
      const name = doc.image(step.imageId)?.name;
      rows.push(readRow("Pasted image", name ?? "Missing", "Kept in the document; its result is read, never changed."),
        readRow("Into", step.region.name, "Only the pixels inside this region change, from its top-left corner. The original file is unchanged."));
    } else if (step.type === "threshold") {
      return this.thresholdStepRows(doc, image, step);
    } else if (step.type === "mask") {
      rows.push(...maskRows(step, thresholdStep(image.steps)?.phases ?? [], change, report));
    } else {
      rows.push(readRow("Values", `${M} minus each value`));
    }
    return { rows };
  }

  /** The Threshold step's parameters: its phases, how they are shown, and the current phase's range or colours. */
  private thresholdStepRows(doc: PlotDocument, image: ProjectImage, step: Extract<Step, { type: "threshold" }>): { rows: RowPart[]; groups?: GroupPart[] } {
    const working = doc.ready(image.id)?.working ?? null;
    if (!step.enabled) {
      return { rows: [readRow("Phases", `${step.phases.length}, off`, "The step is off, so no masks are made and every pixel is measured. Turn it on to see and change its phases.")] };
    }
    const phase = doc.phase(image);
    return thresholdRows({
      phases: stepPhases(image.steps), current: phase, working, mask: phase ? doc.mask(image.id, phase.id) : null, maskOf: (item) => doc.mask(image.id, item.id),
      coverage: doc.coverage(image.id), display: image.maskDisplay ?? "colours", colour: dataColour(this.host.dataPalette(), 0, 1),
      addPhase: () => this.host.addPhase(), removePhase: (id) => this.host.removePhase(id), selectPhase: (id) => this.host.selectPhase(id),
      renamePhase: (id, name) => this.host.changePhase(id, { name }), setColour: (id, colour) => this.host.changePhase(id, { colour }), setDisplay: (mode) => this.host.setMaskDisplay(mode),
      set: (next) => this.host.setThreshold(next), beginPreview: () => this.host.beginPreview(), preview: (next) => this.host.previewThreshold(next), endPreview: (before) => this.host.endPreview(before),
      pickColour: () => this.host.pickColour(), pickFrom: (rgb, tolerance) => this.host.pickFrom(rgb, tolerance), setPickSize: (size) => this.host.setPickSize(size),
      report: (message) => this.host.report(message, "error"),
    });
  }

  /** A number typed in, with an optional unit, in the shared field layout. */
  private numberRow(value: number, label: string, unit: string, apply: (value: number) => void, tip: string): RowPart {
    return unitRow(label, value, unit, (v, u) => (u ? `${v} ${u}` : String(v)), unit ? { units: [unit] } : {}, apply, tip);
  }

  /** A filter step: its kind, then the options that kind reads (`FILTER_VALUES`). */
  private filterRows(step: Extract<Step, { type: "filter" }>, change: (patch: Partial<Step>) => void, report: (message: string) => void): RowPart[] {
    const rows: RowPart[] = [selectRow("Filter", Object.entries(FILTER_LABELS), step.filter, (filter) => change({ filter } as Partial<Step>), { tip: FILTER_TIPS[step.filter] })];
    const numberField = (label: string, key: "radius" | "weight" | "threshold", unit: string, tip: string) =>
      rows.push(this.numberRow(step[key], label, unit, (value) => change({ [key]: value } as Partial<Step>), tip));
    const sigma = SIGMA_FILTERS.includes(step.filter);
    for (const key of FILTER_VALUES[step.filter]) numberField(...(key === "radius" && sigma ? FILTER_FIELDS.sigma : FILTER_FIELDS[key]));
    if (step.filter === "convolve") {
      // The kernel is a block of lines: the text part with `multiline`. Text that is not a kernel is reported and put back.
      const kernel = kernelText(step.kernel);
      rows.push({
        id: "kernel", part: "text",
        spec: {
          label: "Kernel", type: "text", value: kernel, width: "fill", disabled: false, multiline: true, validate: () => true,
          tip: "One row per line, weights separated by spaces; applied as written, centred on each pixel.",
          onCommit: (text) => {
            const parsed = parseKernel(String(text));
            if (parsed) { change({ kernel: parsed } as Partial<Step>); return; }
            report("Invalid kernel. Enter an odd square of numbers, one row per line, such as 3 rows of 3.");
            this.host.part<{ set(value: string): void }>("kernel")?.set(kernel);
          },
        },
      });
      rows.push(checkRow("Normalise", step.normalize, (on) => change({ normalize: on } as Partial<Step>), { tip: "Divide by the sum of the weights, when it is not 0, so the brightness stays the same." }));
    }
    return rows;
  }

  /** A levels parameter as a slider row; its readout can be typed in. A drag is one undoable change. */
  private levelSlider(step: Extract<Step, { type: "levels" }>, key: "black" | "white" | "gamma", label: string, min: number, max: number, tip: string): RowPart {
    const gamma = key === "gamma";
    let before = "";
    return sliderRow({
      id: `level-${key}`, label, value: step[key], min, max, step: gamma ? 0.01 : 1, reset: key === "black" ? min : key === "white" ? max : 1,
      format: gamma ? formatGamma : formatValue,
      undo: { begin: () => { before = this.host.beginPreview(); }, end: () => this.host.endPreview(before) },
      onChange: (value) => this.host.previewStep(step.id, { [key]: gamma ? Math.round(value * 100) / 100 : Math.round(value) }),
      // The field takes any gamma above 0, beyond the slider's range.
      ...(gamma ? { openRange: (value: number) => value > 0 } : {}), tip,
    });
  }

  // ===================================================================================================================
  // SEVERAL OBJECTS                                                                   @anchor inspector.several-objects
  // ===================================================================================================================

  /** Several objects, below the Document section: their count, then the box around them on the work surface. */
  private selectionSection(selected: readonly { x: number; y: number; width: number; height: number; read?: unknown; series?: unknown }[]): SectionPart {
    const left = Math.min(...selected.map((image) => image.x)), top = Math.min(...selected.map((image) => image.y));
    const right = Math.max(...selected.map((image) => image.x + image.width)), bottom = Math.max(...selected.map((image) => image.y + image.height));
    const sheets = selected.filter((object) => object.read !== undefined).length, plots = selected.filter((object) => object.series !== undefined).length;
    const images = selected.length - sheets - plots;
    const plural = (n: number, noun: string) => (n ? `${n} ${noun}${n === 1 ? "" : "s"}` : "");
    const count = [plural(images, "image"), plural(sheets, "worksheet"), plural(plots, "plot")].filter(Boolean).join(", ");
    const kinds = [images, sheets, plots].filter(Boolean).length;
    return {
      key: "subject", title: kinds > 1 ? "Selection" : sheets ? "Worksheets" : plots ? "Plots" : "Images", place: "properties",
      rows: [readRow("Selected", count)],
      groups: [{ key: "placement", title: "Placement", folded: true, rows: placementRows({ noun: "the box around the selection", box: { x: left, y: top, width: right - left, height: bottom - top } }) }],
    };
  }
}
