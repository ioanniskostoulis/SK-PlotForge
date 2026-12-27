// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The interface of PlotForge: the shell's frame (menus, tool strip, document tabs, panels, Terminal, Messages, status
// bar, welcome screen, Help dialogs) around the work surface, where the images of a document are placed on the dot
// grid, each shown as the result of its step list. Menus, toolbar, keys and Terminal run the same actions (`run`,
// `stepAction`). Original images are only read.
import config from "../../forge.config.json";
import type { ForgeDesktopBridge } from "forge-shell/desktop/bridge";
import { arrangedPairs } from "forge-shell/app/select-control";
import { appStorage } from "forge-shell/app/app-storage";
import { createApp, frameStore, type DocumentDraft, type ForgeApp, type FrameSettings, type IncomingFile } from "forge-shell/app/create-app";
import type { PaneAction } from "forge-shell/app/bottom-tabs";
import { ABOUT_SECTIONS } from "./about";
import { consoleTabCommand } from "forge-shell/app/console-tabs";
import { createTextInputState } from "forge-shell/app/text-input";
import { exportFiles, type ExportHost, type ExportWindow } from "forge-shell/app/export-files";
import { documentFigureOptions, readFigureDefaults, type FigureDefaults, type FigureOptions } from "forge-shell/app/export-settings";
import { exportFigures, type FigureExport } from "forge-shell/app/export-figures";
import { numberText } from "forge-shell/app/formats";
import { defineSettings, type SettingItemDefinition, type SettingsSectionDefinition } from "forge-shell/app/settings-block";
import { askToSave, askToSaveAll } from "forge-shell/app/dialogs";
import { closeDocumentTab, hasUnsavedWork, untitledName } from "forge-shell/app/documents";
import { openBrowserFiles } from "forge-shell/app/file-open";
import { saveDocument } from "forge-shell/app/file-save";
import { listNumber, numberedItem } from "forge-shell/app/listing";
import { setReply, stateReply, takesReply } from "forge-shell/app/replies";
import { MessageLog, type MessageKind } from "forge-shell/app/messages";
import { drawsMenubar } from "forge-shell/app/menus";
import { settingsStorageKey } from "forge-shell/app/profile";
import { blockStorageKey, migrateBlockStorage } from "forge-shell/app/block-storage";
import { type Draft } from "forge-shell/app/saving";
import type { StatusPlaces } from "forge-shell/app/status-bar";
import { DEFAULT_DATA_PALETTE, dataPaletteOf } from "forge-shell/app/colour-palettes";
import { createHealthTracker, healthCommand } from "forge-shell/app/health";
import { moveItem } from "forge-shell/app/content-selection";
import { setWindowBusy } from "forge-shell/app/busy-cursor";
import { askExternalChange, externalAction } from "forge-shell/app/external-change";
import { runSharedCommand } from "forge-shell/app/shared-commands";
import { dataColourFromWord, dataColourWords } from "forge-shell/app/data-colour";
import { type ConsoleRow, type ConsoleResult } from "forge-shell/app/terminal";
import { numberFormatFromWords, numberFormatWords, NUMBER_FORMAT_WORDS } from "forge-shell/app/number-format";
import { validateName } from "forge-shell/app/rename";
import { showContextMenu, showFieldPopover, type MenuEntry } from "forge-shell/app/context-menu";
import { UI_ICONS } from "forge-shell/app/tool-icons";
import type { ToolButtonOptions } from "forge-shell/app/tool-button";
import type { ToolbarOptions } from "forge-shell/app/toolbar";
import { createToolModes } from "forge-shell/app/tool-modes";
import { createEyedropper, EYEDROPPER_ID } from "forge-shell/app/eyedropper";
import { installWorkspaceKeys } from "forge-shell/app/workspace-keys";
import type { PlotForgeBridge } from "../desktop/plotforge-bridge";
import {
  basename, crc32, dirname, DATA_EXTENSIONS, IMAGE_EXTENSIONS, isImagePath, maxValue, newProjectImage, newStep, parseProject, pixelAt, placeNew, PROJECT_EXTENSION, resultSize,
  serializeProject, stem, traceShapes, workingShape, type PixelValue, type ProjectImage, type Step,
  addPieces, convertedRoi, turnRoi, type BoxRoi, outlinePoints, pathShape, roiPath, setRoiPath, type PointsRoi, formatArea, formatLength, hullOf, isBox, maskCount, newRoiId, newRoiName, isDefaultStyle, roiArea, roiMask, roiPerimeter, roiProblem, type Roi, type RoiType,
  thresholdProblem, type Threshold, type ThresholdMethod, measureRecord, newResultId, resultsCsv, xyCoordinatesCsv, xyProblem, strictNumber, cellValue, columnHeading, imagePixels, type MeasureKey, type ResultRow,
  BUILT_IN_EXPORT, BUILT_IN_IMAGE, cleanExportSettings, cleanImageSettings, effective, MASK_COLOURS, parseCalibration, resetOverride, setOverride, type ImageSettings,
  EXPORT_FORMATS, EXPORT_FORMAT_LIST, DEFAULT_EXPORT, type ExportOptions, type ExportWindowOptions, type OverwriteChoice,
  calibrationProblem, directScale, formatMeasure, knownLength, positionOf, resolveCalibration, scaleAfterSteps, scaleOf, type Calibration, type CropBox, type ImageCalibration, type Scale,
  cropFromRoi, followCalibrationLine, lineCalibration, moveRoi, type LengthUnit,
  DEFAULT_BINS, histogramOf, laneProfile, lineProfile, peakArea, type Profile,
  scaleBarFor, MATH_OPERATIONS, mathProblem, type MathOperation, DEFAULT_DISPLAY, autoRange, displayProblem, type DisplaySettings, type LutName,
  FILTER_DEFAULTS, FILTER_KINDS, FILTER_VALUES, filterProblem, type FilterKind, maskOperationProblem, type MaskOperationKind, MASK_OPERATION_KINDS, type MaskStep,
  insertIndex, rangeOnly, stepPhases, thresholdStep, type Raster,
  MASK_DISPLAYS, THRESHOLD_METHODS,
  objectAt, newPhase, phaseNameProblem, type MaskDisplay, type Phase, rangesAround, sampleColour, roiBounds, measureRegion, labelledPeaks, dependencyCycle, CALCULATOR_OPERATIONS, COLOUR_MODELS, MODEL_LIMITS,
  newSheetSize, sheetAxes, SHEET, DATA_FORMAT_LABELS, DEFAULT_READ, DELIMITER_NAMES, describeData, isDataPath, newProjectData, parseRangeInput, readData, ROLE_NAMES, PLOTTED_ROLES, type ColumnRole, type DataReadOptions, type Delimiter, type ProjectData,
  PLOT_KINDS, RANGE_ROLES, RANGE_ROLE_NAMES, TEXT_ROLES, selectionPlan, type RangeRole,
  newPlot, nextPlotId, pointInfo, pointLines, resolvePlot, seriesName, rangeName, seriesReference, addSeries, namesFromFirstRow, nameProblem, newNamedRange, rangeLabel, sameCells, selectionRanges, cellAt, type SheetSelection, parseReference, applyTemplate, batchPlots, parseTemplate, plotSheet, plotTemplate, templateRecord, type PlotTemplate, newFit, refit, FIT_NAMES, FIT_KINDS, FIT_GROUPS, FIT_WEIGHTS, hasOrder, isSmoothing, fitParameterNames, type FitKind, type FitWeights, type SeriesFit, cellsKey, cellsText, snapValue, columnLetterOf, splitUnit, type CellRange, type DataTable, type NamedRange, PLOT_EXPORT_FORMATS, type PlotExportFormat, rowsText, selectionEmpty, selectionPairs, selectedColumns, selectionText, columnLetters, PLOT_KIND_NAMES, PLOT_SIZE, setDataPalette, currentDataPalette, AXIS_FORMAT_NAMES, type AxisFormat, axisNumbers, LABEL_ANGLES, type LabelAngle, axisTitle, tickLabel, scaleLabel, type AxisScale, type LineConnect, type LineDash, type PlotKind, type ProjectPlot, type SymbolShape,
  densityProblem, describeFit, fitDensity, DENSITY_FITS, type DensityStandard, type ColourModel3, type Range, type CalculatorOperation,
  parentPart, parsePart, partName, type PlotPart, SERIES_AXES, SERIES_AXIS_NAMES, SERIES_X_AXES, SERIES_X_AXIS_NAMES, type PlotSeries,
  LEGEND_PLACES, LEGEND_BACKS, type LegendPlace, type LegendBack,
  BUILT_IN_PLOT_TEXT, cleanPlotText, plotText, setPlotText, type PlotText,
  CALLOUT_NAMES, CALLOUT_TEXTS, calloutAt, setCallout, type CalloutText, pointRow, chosenPoints, swapAxes, linkFromWords, linkProblem, tickListFromText,
  normalAngle, keepTurnedPlace,
  BREAK_GAP, BREAK_MARK_NAMES, BREAK_MARKS, TICK_MARKS, tickMarks, type TickMark, breakProblem, newBreak, type AxisBreak, AREA_LIMITS, AREA_OPACITY, areaName, newArea, nextAreaId, type AreaEdge, type ShadedArea, annotationName, annotationPlace, annotationsThrough, nextAnnotationId, pictureFrame, picturePen, pictureTextSize, pixelPoint, type PlotAnnotation, type TextAnnotation,
} from "../engine";
import { annotationMenu } from "./annotation-view";
import { edgeFromWord, shadeEntries } from "./area-view";
import { breakable, nextBreak } from "./break-view";
import { calibrationSummary, parseUnit, pixelSizeText } from "./calibration-view";
import { ACTIONS, APP_DEFINED, BLOCKS, ENVIRONMENT, bindItems, WORKSPACE, CATALOG, COMMANDS, FRAME_COMMANDS, ITEM_VERBS, PROFILE, runItemVerb, STEP_ADD_FORMS, STEP_PARAMETERS, valueProblem } from "./commands";
import { setObjectShadows } from "./crisp";
import { decode, exportPicture, exportPng, loadImage, pictureMeasure, processed, shownPng, type ScaleBarDrawing } from "./images";
import { ADD_STEP_ITEMS, conversionText, FILTER_LABELS, GREY_METHOD_LABELS, phaseNameIn, STEP_NAMES, stepName, stepSummary } from "./step-wording";
import { addStepMenu, COLOUR_LABELS, fileSize, FORMAT_LABELS, Inspector } from "./inspector";
import { nodeSubcommand } from "forge-shell/app/node-command";
import { applyNodeOperation, type NodeOperationResult } from "forge-shell/app/node-menu";
import { partMenu, workspaceMenu } from "forge-shell/app/properties";
import { EXPORT_KEY, IMPORT_KEY, IMPORT_LABEL, MENU_BAR, menuHookState, menuWord, type MenuState } from "./menu-bar";
import { isImage, PlotDocument, followedLinks, type ImageState, type SurfaceObject } from "./plot-document";
import { isPlotTool, Workspace, ZOOM_STEP, type CropEdit, type DrawnRoi, type Tool } from "./workspace";
import { newRegionStyles } from "./roi-view";
import { ANNOTATION_TOOLS, CROP_MODE_OBJECT, PLOT_CANVAS_TOOLS, ROI_LABELS, ROI_MODE_OBJECTS, ROI_TOOLS } from "./roi-view";
import { canvasToolForKey } from "forge-shell/app/canvas-tools";
import { LUT_LABELS } from "./display-view";
import { picker, startThreshold, thresholdSummary, type ThresholdChoice } from "./threshold-view";
import { cellText, MEASURE_KEY, ResultsPanel, visibleColumns } from "./results-view";
import { ChartsPane } from "./chart-view";
import { MeasurePane } from "./measure-view";
import { addFitMenu, chooseFit as makeCurrentFit, currentFit, documentFits, fitInfoLines, fitName, fitStatus, modelName, type FitEntry } from "./fitting-view";
import { DATA_ACCEPT, inflateRaw, STATUS_TEXT, tableKey, type DataState } from "./data-view";
import { exportShowsTitle, exportTitleOf, plotExportBytes, plotExportFigure, plotMeasure } from "./plot-view";
import { imagePreview, plotPreview, previewUrls } from "./export-preview";
import { createHoverDetails } from "forge-shell/app/hover-details";
import { PLOT_KIND_ICONS, PLOT_TOOL_KEYS, plotKindForKey } from "./plot-icons";
import { calibrationSettings, DECIMALS, FORMAT_LABELS as EXPORT_FORMAT_LABELS, imageExportSections, newPlotStyleItem, MASK_COLOUR_LABELS, THRESHOLD_MODE_LABELS } from "./settings-view";

declare const __APP_LOGO__: string;
declare const __FORGE_VERSION__: string;
declare global { interface Window { forge?: ForgeDesktopBridge<"pfg">; plotforge?: PlotForgeBridge } }

const desktop = window.forge ?? null;
const files = window.plotforge ?? null;
const platform = desktop?.platform ?? (navigator.platform.includes("Mac") ? "darwin" : "browser");
const mac = platform === "darwin";
const $ = (id: string) => document.getElementById(id)!;
const EXT = PROJECT_EXTENSION;
const OPEN_ACCEPT = [EXT, ...IMAGE_EXTENSIONS].map((extension) => `.${extension}`).join(",") + `,${DATA_ACCEPT}`;
const IMPORT_ACCEPT = IMAGE_EXTENSIONS.map((extension) => `.${extension}`).join(",") + `,${DATA_ACCEPT}`;

// =====================================================================================================================
// SETTINGS                                                                                        @anchor main.settings
// =====================================================================================================================

/** PlotForge's own settings, kept beside the frame's under the one key (createApp's `appSettings` hook). */
interface PlotSettings {
  /** The app layer of the export settings (format, JPEG quality, overlays, if the file exists); a key it leaves out takes the built-in value. */
  exportOptions: Partial<ExportOptions>;
  /** The app layer of the image settings (IMAGE-ANALYSIS.md, Settings layers); a key it leaves out takes the built-in value. */
  imageSettings: Partial<ImageSettings>;
  /** The app's default calibration, beneath each document's; null: pixels. */
  appCalibration: Calibration | null;
  /** Plot templates (plot-template.ts), as stored records; a damaged one is left out when read. */
  plotTemplates: unknown[];
  /** The template new plots take, by name; null: the default look. */
  newPlotTemplate: string | null;
  /** Plots' text and size (Settings › Plots): sizes, whether a plot's look scales with it, and fonts a person changed; the rest are built in (plot-text.ts). */
  plotText: Partial<PlotText>;
  /** Settings › Export's file defaults (format, resolution, JPEG quality) every export window starts from; how a figure looks is each document's. */
  figureDefaults: FigureDefaults;
  /** Whether images, worksheets and plots cast shadows on the work surface (Settings › General › Object shadows); never in exports. */
  objectShadows: boolean;
  /** Whether the item under the pointer is described in a card beside it (shell hover details; Settings › General › Show hover card). */
  hoverCard: boolean;
}
/** The frame's settings and PlotForge's, as `app.store.settings` reads them. */
type Settings = FrameSettings & PlotSettings;
const APP_SETTINGS = {
  defaults: { exportOptions: {}, imageSettings: {}, appCalibration: null, plotTemplates: [], newPlotTemplate: null, plotText: {}, figureDefaults: readFigureDefaults({}, PLOT_EXPORT_FORMATS), objectShadows: true, hoverCard: true } as PlotSettings,
  parse: (stored: Record<string, unknown>): PlotSettings => {
    // The two text sizes are each document's now (its plot export options); an old stored size is left out.
    const { titlePt: _titlePt, textPt: _textPt, ...plotText } = cleanPlotText(stored.plotText);
    return {
    exportOptions: cleanExportSettings(stored.exportOptions),
    imageSettings: cleanImageSettings(stored.imageSettings),
    appCalibration: (() => { try { return stored.appCalibration ? parseCalibration(stored.appCalibration) : null; } catch { return null; } })(),
    plotTemplates: Array.isArray(stored.plotTemplates) ? stored.plotTemplates.filter((item: unknown) => parseTemplate(item) !== null) : [],
    newPlotTemplate: typeof stored.newPlotTemplate === "string" ? stored.newPlotTemplate : null,
    plotText,
    // Until 2.4 the export window's last options were kept (plotExport): their format, resolution and quality become the defaults.
    figureDefaults: readFigureDefaults(stored.figureDefaults ?? stored.plotExport, PLOT_EXPORT_FORMATS),
    objectShadows: stored.objectShadows !== false,
    // Before 4.12.0 the card was PlotForge's own point tip (pointTips); a tip turned off stays off.
    hoverCard: typeof stored.hoverCard === "boolean" ? stored.hoverCard : stored.pointTips !== false,
    };
  },
};
/** General's Data colours row, which has the frame keep the palette chosen (`settings.dataPalette`). */
const DATA_PALETTE_ROW = {};
// Recent files and update preferences moved under their blocks in forge-shell 5.0.0; move them once, before any store.
migrateBlockStorage(PROFILE);
/**
 * The stored settings as createApp will read them, for the Settings definition made before the frame; from then on this
 * is the frame store's own record. The palette was PlotForge's own until forge-shell 4.7.0 (`plotPalette`): it is moved
 * to the frame's key once, and a former palette id is stored as the id that replaced it.
 */
function storedSettings(): Settings {
  const key = settingsStorageKey(PROFILE);
  let stored: Record<string, unknown> = {};
  try { stored = JSON.parse(appStorage().getItem(key) ?? "{}") ?? {}; } catch { /* a damaged record reads as new */ }
  const palette = typeof stored.dataPalette === "string" ? stored.dataPalette : typeof stored.plotPalette === "string" ? stored.plotPalette : undefined;
  if (palette !== undefined && dataPaletteOf(palette).id !== stored.dataPalette) {
    stored = { ...stored, dataPalette: dataPaletteOf(palette).id };
    try { appStorage().setItem(key, JSON.stringify(stored)); } catch { /* storage full or closed */ }
  }
  return frameStore(DATA_PALETTE_ROW, APP_SETTINGS).parse(stored);
}
let settings: Settings = storedSettings();
/** The frame (createApp), made at the end of this module; `ready` once every view it draws exists. */
let app: ForgeApp<PlotDocument, PlotSettings>;
let store: ForgeApp<PlotDocument, PlotSettings>["store"];
let ready = false;
/** The data palette chosen (General's Data colours row). */
const chosenPalette = () => settings.dataPalette ?? DEFAULT_DATA_PALETTE;

/** Health: active use, recorded on this device only, and the break reminder (Settings › Health, `health reminder`). */
const health = createHealthTracker({ storageKey: `${config.identity.id}.health` });

/**
 * The window's busy cursor while files are read or made (a workbook parsed, images decoded, an export drawn): the
 * window still takes input. Nested work keeps it until the outermost ends.
 */
let busyDepth = 0;
async function busy<T>(work: () => Promise<T>): Promise<T> {
  if (busyDepth++ === 0) setWindowBusy("progress");
  try { return await work(); } finally { if (--busyDepth === 0) setWindowBusy(null); }
}

// =====================================================================================================================
// DOCUMENTS                                                                                      @anchor main.documents
// =====================================================================================================================

const documents: PlotDocument[] = [];
let active: PlotDocument | null = null;
/** Messages belong to the active document; the frame's own log is used while none is open. */
const logs = new WeakMap<PlotDocument, MessageLog>();
const logOf = (doc: PlotDocument | null) => (doc ? logs.get(doc) ?? logs.set(doc, new MessageLog()).get(doc)! : app.messages);
/** The name the first Save offers, for a document made from an image. */
const suggestedNames = new WeakMap<PlotDocument, string>();

/** Show an open document, as a click on its tab does; the active one is only drawn again. */
function activate(doc: PlotDocument | null): void {
  if (doc && doc !== app.active()) app.activate(doc);
  else refresh();
}

/** Add a document after the active tab and show it; a pristine blank Untitled tab alone is replaced by an opened file. */
function addDocument(doc: PlotDocument, replaceBlank: boolean): void {
  const blank = replaceBlank && documents.length === 1 && active && !active.path && !active.dirty && !active.project.images.length ? active : null;
  app.addDocument(doc);
  if (blank) app.removeDocument(blank);
}

/** File › Open: documents and images. An image opens as a new document that links to it. */
async function open(): Promise<void> {
  if (files) {
    const chosen = await files.openDialog();
    const images = chosen.filter((file) => isImagePath(file.path));
    const data = chosen.filter((file) => isDataPath(file.path));
    for (const file of chosen) if (file.text !== undefined) openDocumentText(file.path, file.text);
    if (images.length) await openImagesAsDocument(images.map((file) => ({ path: file.path, file: basename(file.path) })));
    if (data.length) await openDataAsDocument(data.map((file) => ({ path: file.path, file: basename(file.path) })));
    return;
  }
  openBrowserFiles(OPEN_ACCEPT, async (file) => {
    if (file.name.toLowerCase().endsWith(`.${EXT}`)) openDocumentText(null, await file.text(), file.name);
    else if (isDataPath(file.name)) await openDataAsDocument([{ path: null, file: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }]);
    else await openImagesAsDocument([{ path: null, file: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }]);
  });
}

async function openRecent(path: string): Promise<void> {
  if (!files) return;
  try { openDocumentText(path, await files.readDocument(path)); }
  catch (error) { report(`Couldn't open ${basename(path)}: ${reason(error)}`, "error"); }
}

/** What each saved document's file held when PlotForge last read or wrote it, to tell a change made outside from its own. */
const onDisk = new WeakMap<PlotDocument, string>();

/**
 * When the window comes back, each saved document is compared with its file: a change made outside PlotForge is taken
 * at once while the document has no unsaved edits, and asked about when it has (Reload, or Keep mine to replace the
 * file at the next save). Desktop only; one check at a time.
 */
let checkingDisk = false;
async function checkOutsideChanges(): Promise<void> {
  if (!files || checkingDisk) return;
  checkingDisk = true;
  try {
    for (const doc of [...documents]) {
      const known = onDisk.get(doc);
      if (!doc.path || known === undefined || !documents.includes(doc)) continue;
      let text: string;
      try { text = await files.readDocument(doc.path); } catch { continue; }
      const action = externalAction(text, known, doc.dirty ? serializeProject(doc.project, doc.path) : known);
      if (action === "none") continue;
      if (action === "ask") {
        activate(doc);
        if (await askExternalChange(doc.name, config.identity.name) === "keep") { onDisk.set(doc, text); continue; }
      }
      try {
        doc.replaceFromDisk(parseProject(text, doc.path));
        onDisk.set(doc, text);
        void loadLinkedImages(doc);
        void loadLinkedData(doc);
        // Saved again, as the file holds it: the frame drops its draft.
        app.edited(doc);
        report(`${doc.name} changed outside ${config.identity.name}; its new version is shown. Undo goes back.`, "info", doc);
      } catch (error) { report(`${doc.name} changed outside ${config.identity.name}, but couldn't be read: ${reason(error)}`, "warning", doc); }
    }
  } finally { checkingDisk = false; }
}
window.addEventListener("focus", () => void checkOutsideChanges());

/** A moved document's links being looked for again; a save waits, so that it never writes the old places. */
const relinking = new WeakMap<PlotDocument, Promise<void>>();

/** createApp's `moved`: the document's file was renamed or moved outside PlotForge (`path`), or deleted (null). */
function movedDocument(doc: PlotDocument, path: string | null): void {
  const from = doc.path;
  doc.moved(path);
  if (!path) onDisk.delete(doc);
  else if (from) relinking.set(doc, followLinks(doc, from, path));
}

/** Take along the linked files that moved with the document (followedLinks). */
async function followLinks(doc: PlotDocument, from: string, to: string): Promise<void> {
  if (!files) return;
  const reads = (path: string) => (isDataPath(path) ? files.readData(path) : files.readImage(path)).then(() => true, () => false);
  const moves = await followedLinks(doc.project, from, to, reads);
  if (!moves.size) return;
  doc.relink(moves);
  refresh();
}

/** Open a document from its text; a document already open is shown instead. */
function openDocumentText(path: string | null, text: string, browserName?: string): void {
  const existing = path ? documents.find((doc) => doc.path === path) : undefined;
  if (existing) { activate(existing); return; }
  const name = basename(path ?? browserName ?? `Untitled.${EXT}`);
  try {
    const doc = new PlotDocument(name, path, parseProject(text, path));
    if (!path) doc.markSaved(null);
    else onDisk.set(doc, text);
    addDocument(doc, true);
    if (path) desktop?.addRecentDocument(path);
    void loadLinkedImages(doc);
    void loadLinkedData(doc);
  } catch (error) {
    report(`Couldn't open ${name}: ${reason(error)}`, "error");
  }
}

/** An image to add: a linked file, or (`embed`) bytes kept inside the document, as a pasted image is. */
interface IncomingImage { path: string | null; file: string; bytes?: Uint8Array; embed?: boolean }

/**
 * Edit › Paste (Cmd+V) outside a text field: an image on the clipboard becomes a new image kept inside the document,
 * since it has no file of its own; with no document open, a new one is made for it.
 */
function pasteImage(event: ClipboardEvent): void {
  if (typing() || document.activeElement?.closest?.("#terminal-pane")) return;
  const hasImage = [...(event.clipboardData?.types ?? [])].some((type) => type.startsWith("image/") || type === "Files");
  if (active && pastesObjects(event.clipboardData?.getData("text/plain"), hasImage)) { event.preventDefault(); report(pasteObjects(active), "info"); return; }
  const file = [...(event.clipboardData?.files ?? [])].find((item) => /^image\/(png|jpeg|tiff)$/.test(item.type));
  if (!file) {
    if ([...(event.clipboardData?.types ?? [])].some((type) => type.startsWith("image/") || type === "Files")) report("The clipboard holds no PNG, JPEG or TIFF image to paste.", "error");
    return;
  }
  event.preventDefault();
  void file.arrayBuffer().then((buffer) => pasteBytes(new Uint8Array(buffer), file.type));
}
document.addEventListener("paste", pasteImage);

/** A pasted image: kept inside the open document, or a new one when none is open. */
function pasteBytes(bytes: Uint8Array, type: string): void {
  const extension = type === "image/jpeg" ? "jpg" : type === "image/tiff" ? "tif" : "png";
  const incoming = [{ path: null, file: `Pasted.${extension}`, bytes, embed: true }];
  if (active) void addImages(active, incoming);
  else void openImagesAsDocument(incoming);
}

/** The toolbar's Paste: it reads the clipboard itself, since a click has no paste event. */
async function pasteFromClipboard(): Promise<void> {
  try {
    // A clipboard that cannot be read (no permission) pastes the copied objects, the likelier intent inside PlotForge.
    const text = objectClip ? await navigator.clipboard.readText().catch(() => null) : "";
    if (active && objectClip && (text === null || pastesObjects(text))) { report(pasteObjects(active), "info"); return; }
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find((kind) => /^image\/(png|jpeg|tiff)$/.test(kind));
      if (type) { pasteBytes(new Uint8Array(await (await item.getType(type)).arrayBuffer()), type); return; }
    }
    report("The clipboard holds no PNG, JPEG or TIFF image to paste.", "error");
  } catch (error) {
    report(`Couldn't read the clipboard: ${reason(error)}`, "error");
  }
}

/**
 * Cut: the selected objects go on the object clipboard and leave the document, as one undoable edit. In a text field,
 * with text selected, or with nothing selected, Cut is the text's own.
 */
async function cut(): Promise<void> {
  const doc = active;
  if (typing() || window.getSelection()?.toString() || !doc?.selection.size) { document.execCommand("cut"); return; }
  const said = await copyObjects(doc);
  if (!said) return;
  removeSelection(doc);
  report(`${said.replace(/^Copied/, "Cut")} Paste puts it back; Undo too.`, "info");
}
document.addEventListener("cut", (event) => {
  if (typing() || window.getSelection()?.toString() || !active?.selection.size) return;
  event.preventDefault();
  void cut();
});

/**
 * Duplicate the selected images: each copy links the same original (or keeps the same pasted bytes) with its steps,
 * calibration, regions, threshold, settings and display, named and placed as a new image; the copies are selected.
 */
function duplicateImages(): void {
  const doc = active;
  if (!doc?.selection.size) return;
  const originals = doc.selectedImages();
  const plots = doc.project.plots.filter((plot) => doc.selection.has(plot.id));
  const copies: ProjectImage[] = [], plotCopies: ProjectPlot[] = [];
  doc.edit((project) => {
    for (const image of originals) {
      const { x, y } = placeNew([...project.images, ...project.data, ...project.plots], project.grid.spacing);
      const fresh = newProjectImage(project, image.path, image.file, image.source, x, y);
      const copy: ProjectImage = { ...structuredClone({ ...image, embedded: undefined }), id: fresh.id, name: `${image.name} copy`, x: fresh.x, y: fresh.y };
      if (image.embedded) copy.embedded = image.embedded; else delete copy.embedded;
      const taken = new Set(project.images.map((other) => other.name.toLowerCase()));
      for (let n = 2; taken.has(copy.name.toLowerCase()); n++) copy.name = `${image.name} copy ${n}`;
      project.images.push(copy);
      copies.push(copy);
      const ready = doc.ready(image.id);
      if (ready) doc.images.set(copy.id, processed(ready.decoded, copy.steps, copy.display));
    }
    // A plot's copy reads the same columns, with its own name, placed as a new object is.
    for (const plot of plots) {
      const place = placeNew([...project.images, ...project.data, ...project.plots], project.grid.spacing);
      const copy: ProjectPlot = { ...structuredClone(plot), id: nextPlotId(project.plots), name: `${plot.name} copy`, ...place };
      const taken = new Set(project.plots.map((other) => other.name.toLowerCase()));
      for (let n = 2; taken.has(copy.name.toLowerCase()); n++) copy.name = `${plot.name} copy ${n}`;
      project.plots.push(copy);
      plotCopies.push(copy);
    }
  });
  doc.selection = new Set([...copies.map((image) => image.id), ...plotCopies.map((plot) => plot.id)]);
  app.edited(doc);
  const total = copies.length + plotCopies.length;
  if (!total) return;
  report(total === 1 ? `Duplicated ${originals[0]?.name ?? plots[0].name} as ${copies[0]?.name ?? plotCopies[0].name}.` : `Duplicated ${total} objects.`, "info");
}

// =====================================================================================================================
// THE OBJECT CLIPBOARD                                                                @anchor main.the-object-clipboard
// =====================================================================================================================

/**
 * Objects copied or cut on the work surface (2026-11-19): images, worksheets and plots, with what makes them show at
 * once when pasted (a decoded image, a read table), the worksheets a copied plot reads (`carried`, pasted only into
 * another document that lacks them) and the names of the copied worksheets' cells. The system clipboard holds a line of
 * text that names them; a paste whose text is that line pastes these objects, so that anything copied elsewhere since
 * pastes as itself. It lives for the session and crosses document tabs.
 */
interface ObjectClip {
  marker: string; source: PlotDocument;
  /** Whether the marker reached the system clipboard; when it could not, a paste with no image pastes these objects. */
  written: boolean;
  images: { image: ProjectImage; state: ImageState | undefined }[];
  data: { link: ProjectData; state: DataState | undefined; carried: boolean }[];
  plots: ProjectPlot[]; ranges: NamedRange[];
}
let objectClip: ObjectClip | null = null;

/** The cells a plot reads, by worksheet id. */
const plotSheets = (plot: ProjectPlot) => plot.series.flatMap((series) => [series.x, series.y, series.error, series.labels].flatMap((cells) => (cells ? [cells.data] : [])));

/** Copy the selected objects to the object clipboard; returns what was said. */
async function copyObjects(doc: PlotDocument): Promise<string | null> {
  const images = doc.selectedImages(), plots = doc.project.plots.filter((plot) => doc.selection.has(plot.id));
  const chosen = new Set(doc.project.data.filter((link) => doc.selection.has(link.id)).map((link) => link.id));
  const read = new Set(plots.flatMap(plotSheets));
  const data = doc.project.data.filter((link) => chosen.has(link.id) || read.has(link.id))
    .map((link) => ({ link: structuredClone(link), state: doc.tables.get(link.id), carried: !chosen.has(link.id) }));
  const names = [...images.map((image) => image.name), ...data.filter((item) => !item.carried).map((item) => item.link.name), ...plots.map((plot) => plot.name)];
  if (!names.length) return null;
  objectClip = {
    marker: `PlotForge: ${names.join(", ")}`, source: doc, written: false,
    images: images.map((image) => ({ image: { ...structuredClone({ ...image, embedded: undefined }), ...(image.embedded ? { embedded: image.embedded } : {}) }, state: doc.images.get(image.id) })),
    data, plots: structuredClone(plots), ranges: structuredClone(doc.project.ranges.filter((name) => data.some((item) => item.link.id === name.data))),
  };
  try { await navigator.clipboard.writeText(objectClip.marker); objectClip.written = true; } catch { /* the objects still paste inside PlotForge from this session's clipboard */ }
  return names.length === 1 ? `Copied ${names[0]}.` : `Copied ${names.length} objects.`;
}

/** A name not among `taken` (lower case): the name, or the name with " copy", " copy 2" … when asked to differ. */
function freeName(name: string, taken: Set<string>, copy: boolean): string {
  let next = copy ? `${name} copy` : name;
  for (let n = 2; taken.has(next.toLowerCase()); n++) next = `${name} copy${n === 2 && !copy ? "" : ` ${n}`}`;
  taken.add(next.toLowerCase());
  return next;
}

/**
 * Paste the object clipboard into a document as one undoable edit. In the document it came from, the copies stand two
 * grid steps down and right of the originals and read the same worksheets; in another, the group keeps its arrangement
 * right of everything, and a pasted plot brings the worksheets it reads unless the document links the same file.
 * The pasted objects are selected.
 */
function pasteObjects(doc: PlotDocument): string {
  const clip = objectClip!;
  const same = clip.source === doc, spacing = doc.project.grid.spacing;
  const pasted: string[] = [];
  doc.edit((project) => {
    const boxes = [...clip.images.map((item) => item.image), ...clip.data.filter((item) => !item.carried || !same).map((item) => item.link), ...clip.plots];
    const left = Math.min(...boxes.map((box) => box.x)), top = Math.min(...boxes.map((box) => box.y));
    const at = same ? { x: left + 2 * spacing, y: top + 2 * spacing } : placeNew([...project.images, ...project.data, ...project.plots], spacing);
    const shift = { dx: at.x - left, dy: at.y - top };
    const sheets = new Map<string, string>();
    const sheetNames = new Set(project.data.map((link) => link.name.toLowerCase()));
    for (const { link, state, carried } of clip.data) {
      if (carried && same) { sheets.set(link.id, link.id); continue; }
      const linked = carried ? project.data.find((other) => other.file === link.file && other.path === link.path) : undefined;
      if (linked) { sheets.set(link.id, linked.id); continue; }
      let n = project.data.length + 1;
      while (project.data.some((other) => other.id === `data-${n}`)) n++;
      const copy: ProjectData = { ...structuredClone(link), id: `data-${n}`, name: freeName(link.name, sheetNames, same), x: link.x + shift.dx, y: link.y + shift.dy };
      project.data.push(copy);
      if (state) doc.tables.set(copy.id, state);
      sheets.set(link.id, copy.id);
      if (!carried) pasted.push(copy.id);
    }
    for (const name of clip.ranges) {
      const data = sheets.get(name.data);
      if (!data || data === name.data && same) continue;
      if (project.ranges.some((other) => other.data === data && other.name.toLowerCase() === name.name.toLowerCase())) continue;
      project.ranges.push({ ...newNamedRange(project.ranges, { ...name, data }, name.name, name.unit) });
    }
    const imageNames = new Set(project.images.map((image) => image.name.toLowerCase()));
    for (const { image, state } of clip.images) {
      const fresh = newProjectImage(project, image.path, image.file, image.source, image.x + shift.dx, image.y + shift.dy);
      const copy: ProjectImage = { ...structuredClone({ ...image, embedded: undefined }), id: fresh.id, name: freeName(image.name, imageNames, same), x: fresh.x, y: fresh.y };
      if (image.embedded) copy.embedded = image.embedded; else delete copy.embedded;
      project.images.push(copy);
      if (state?.kind === "ready") doc.images.set(copy.id, processed(state.decoded, copy.steps, copy.display));
      else if (state) doc.images.set(copy.id, state);
      pasted.push(copy.id);
    }
    const plotNames = new Set(project.plots.map((plot) => plot.name.toLowerCase()));
    for (const plot of clip.plots) {
      const copy: ProjectPlot = { ...structuredClone(plot), id: nextPlotId(project.plots), name: freeName(plot.name, plotNames, same), x: plot.x + shift.dx, y: plot.y + shift.dy };
      for (const series of copy.series) for (const cells of [series.x, series.y, series.error, series.labels]) if (cells) cells.data = sheets.get(cells.data) ?? cells.data;
      project.plots.push(copy);
      pasted.push(copy.id);
    }
  });
  doc.selection = new Set(pasted);
  doc.plotPart = null;
  if (!same) { void loadLinkedImages(doc); void syncTables(doc); }
  app.edited(doc);
  workspace.reveal();
  return pasted.length === 1 ? `Pasted ${doc.selectedObjects()[0]?.name ?? "1 object"}.` : `Pasted ${pasted.length} objects.`;
}

/**
 * Whether a paste pastes the copied objects: its text is the line the object clipboard wrote, or that line could not
 * be written and the clipboard holds no image of its own.
 */
const pastesObjects = (text: string | undefined, image = false) => !!objectClip && (text?.trim() === objectClip.marker || (!objectClip.written && !image && !text?.trim()));

/**
 * Edit › Copy as image (Shift+Cmd+C): the one selected plot as a PNG at its export resolution, or the one selected
 * image as it is shown, on the system clipboard, to paste into a report or slide.
 */
async function copyAsImage(): Promise<void> {
  const doc = active;
  const plot = doc?.selection.size === 1 ? doc.selectedPlot() : null;
  const image = !plot && doc?.selection.size === 1 ? exportable(doc)[0] : undefined;
  if (!doc || (!plot && !image)) { report("Select one plot or one image to copy as an image.", "error"); return; }
  try {
    const look = plotFigure(doc).value();
    const bytes = plot ? await plotExportBytes(plot, doc.plotSources(), { ...look, format: "png", showTitle: exportShowsTitle(plot) }) : await shownPng(doc.ready(image!.id)!.canvas);
    if (files) await files.copyImage(bytes);
    else await navigator.clipboard.write([new ClipboardItem({ "image/png": new Blob([bytes as BlobPart], { type: "image/png" }) })]);
    report(plot ? `Copied ${plot.name} as a PNG image at ${look.dpi} dpi.` : `Copied ${image!.name} as it is shown.`, "info");
  } catch (error) { report(`Couldn't copy the image: ${reason(error)}`, "error"); }
}

async function openImagesAsDocument(images: IncomingImage[]): Promise<void> {
  const doc = new PlotDocument(untitledName(documents));
  const added = await addImages(doc, images, false);
  if (!added.length) return;
  suggestedNames.set(doc, `${stem(added[0].file)}.${EXT}`);
  addDocument(doc, true);
  workspace.fit();
}

/** What Import takes: images and data files (createApp's `imports`, and the app's own Import buttons). */
const IMPORTS = { name: "Images and data", extensions: [...IMAGE_EXTENSIONS, ...DATA_EXTENSIONS] };

/** Link chosen files to a document: data files as worksheets, the rest as images. */
async function linkFiles(doc: PlotDocument, incoming: IncomingImage[]): Promise<void> {
  const data = incoming.filter((item) => isDataPath(item.file)), images = incoming.filter((item) => !isDataPath(item.file));
  if (images.length) await addImages(doc, images);
  if (data.length) await addData(doc, data);
}

/** createApp's `imports`: the files File › Import… chose, linked to the active document. */
async function importChosen(chosen: readonly IncomingFile[]): Promise<void> {
  const doc = active;
  if (doc) await linkFiles(doc, await Promise.all(chosen.map(async (file) => ({ path: file.path, file: file.name, bytes: await file.bytes() }))));
}

/** The shell's import dialog on the desktop, for the buttons and the Terminal that cannot run the menu's Import. */
async function chooseOriginals(name: string, extensions: readonly string[]): Promise<{ path: string; file: string; bytes: Uint8Array }[]> {
  const chosen = await app.desktop!.importDialog!(name, extensions);
  return chosen.flatMap(({ path, bytes }) => {
    if (bytes) return [{ path, file: basename(path), bytes }];
    report(`Couldn't read ${basename(path)}.`, "error");
    return [];
  });
}

/** The inspector's Import and the `import` command: images and data files linked to the active document. */
async function importImages(): Promise<void> {
  const doc = active;
  if (!doc) return;
  if (files) return linkFiles(doc, await chooseOriginals(IMPORTS.name, IMPORTS.extensions));
  openBrowserFiles(IMPORT_ACCEPT, async (file) => {
    await linkFiles(doc, [{ path: null, file: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }]);
  });
}

/** Read, describe and place images; each placement is one undoable edit. Returns the images added. */
function addImages(doc: PlotDocument, incoming: IncomingImage[], announce = true): Promise<ProjectImage[]> { return busy(() => addImagesNow(doc, incoming, announce)); }
async function addImagesNow(doc: PlotDocument, incoming: IncomingImage[], announce = true): Promise<ProjectImage[]> {
  const added: ProjectImage[] = [];
  for (const item of incoming) {
    try {
      const bytes = item.bytes ?? await files!.readImage(item.path!);
      const loaded = await loadImage(bytes);
      const { x, y } = placeNew(doc.objects(), doc.project.grid.spacing);
      const image = newProjectImage(doc.project, item.path, item.file, loaded.source, x, y);
      if (item.embed) image.embedded = bytes;
      doc.edit((project) => { project.images.push(image); });
      doc.images.set(image.id, processed(loaded.decoded, image.steps, image.display));
      doc.selection = new Set([image.id]);
      added.push(image);
      if (announce) report(item.embed
        ? `Pasted ${image.name}, ${numberText(loaded.info.widthPx)} × ${numberText(loaded.info.heightPx)} px, kept inside the document.`
        : `Added ${image.file}, ${numberText(loaded.info.widthPx)} × ${numberText(loaded.info.heightPx)} px.`, "info", doc);
    } catch (error) {
      report(`Couldn't add ${item.file}: ${reason(error)}`, "error", doc);
    }
  }
  app.edited(doc);
  // What was just placed comes into view, as in a design app; the placement rule puts it right of everything.
  if (doc === active && added.length) workspace.reveal();
  return added;
}

/** Read the images a document links to. A missing or changed original is reported; the document still opens. */
function loadLinkedImages(doc: PlotDocument): Promise<void> { return busy(() => loadLinkedImagesNow(doc)); }
async function loadLinkedImagesNow(doc: PlotDocument): Promise<void> {
  for (const image of doc.project.images) {
    if (image.embedded) {
      try { doc.images.set(image.id, processed(await decode(image.embedded), image.steps, image.display)); }
      catch (error) { doc.images.set(image.id, { kind: "unreadable", reason: reason(error) }); report(`Couldn't show ${image.name}: ${reason(error)}`, "warning", doc); }
      if (doc === active) refresh();
      continue;
    }
    if (!files || !image.path) {
      doc.images.set(image.id, { kind: "missing" });
      report(`${image.file} is not shown: the browser preview cannot read linked files.`, "warning", doc);
      continue;
    }
    doc.images.set(image.id, { kind: "loading" });
    try {
      const bytes = await files.readImage(image.path);
      if (crc32(bytes) !== image.source.crc32) report(`${image.file} changed since it was added. The new version is shown.`, "warning", doc);
      doc.images.set(image.id, processed(await decode(bytes), image.steps, image.display));
    } catch (error) {
      const missing = /ENOENT|no such file/i.test(String(error));
      doc.images.set(image.id, missing ? { kind: "missing" } : { kind: "unreadable", reason: reason(error) });
      report(missing ? `${image.file} is missing from ${dirname(image.path)}.` : `Couldn't read ${image.file}: ${reason(error)}`, "warning", doc);
    }
    if (doc === active) refresh();
  }
}

// =====================================================================================================================
// DATA FILES                                                                                    @anchor main.data-files
// =====================================================================================================================

/** A data file to add: a linked file, with its bytes when they are already read (a drop, the browser preview). */
interface IncomingData { path: string | null; file: string; bytes?: Uint8Array }

async function openDataAsDocument(incoming: IncomingData[]): Promise<void> {
  const doc = new PlotDocument(untitledName(documents));
  const added = await addData(doc, incoming, false);
  if (!added.length) return;
  suggestedNames.set(doc, `${stem(added[0].file)}.${EXT}`);
  addDocument(doc, true);
  workspace.fit();
}

/**
 * Read and link data files, each as one undoable edit. Each becomes a worksheet on the work surface, placed right of
 * everything as a new image is, selected and brought into view.
 */
async function addData(doc: PlotDocument, incoming: IncomingData[], announce = true): Promise<ProjectData[]> {
  const added: ProjectData[] = [];
  for (const item of incoming) {
    try {
      const bytes = item.bytes ?? await files!.readData(item.path!);
      const source = describeData(bytes);
      const loaded = await readData(bytes, DEFAULT_READ, [], inflateRaw);
      const spacing = doc.project.grid.spacing;
      const size = newSheetSize(loaded.table.columns.length, loaded.table.rows, source.format === "xlsx" && loaded.sheets.length > 0, spacing, sheetAxes(loaded.table));
      // Roles stay automatic until one is set, so that another sheet, range or header row finds its own X and Y columns.
      const link = newProjectData(doc.project.data, item.path, item.file, source, DEFAULT_READ, [], { ...placeNew(doc.objects(), spacing), ...size });
      doc.edit((project) => { project.data.push(link); });
      doc.tables.set(link.id, { kind: "ready", bytes, key: tableKey(link), loaded });
      doc.selection = new Set([link.id]);
      doc.selectedColumn = null;
      added.push(link);
      const sheet = loaded.sheet && loaded.sheets.length > 1 ? `, sheet ${loaded.sheet} of ${loaded.sheets.length}` : "";
      if (announce) report(`Added ${link.file}: ${numberText(loaded.table.columns.length)} columns, ${numberText(loaded.table.rows)} rows${sheet}.`, "info", doc);
    } catch (error) {
      report(`Couldn't add ${item.file}: ${reason(error)}`, "error", doc);
    }
  }
  app.edited(doc);
  if (doc === active && added.length) workspace.reveal();
  return added;
}

/** Read the data files a document links to. A missing or changed file is reported; the document still opens. */
function loadLinkedData(doc: PlotDocument): Promise<void> { return busy(() => loadLinkedDataNow(doc)); }
async function loadLinkedDataNow(doc: PlotDocument): Promise<void> {
  for (const link of doc.project.data) {
    if (!files || !link.path) {
      doc.tables.set(link.id, { kind: "missing" });
      report(`${link.file} is not read: the browser preview cannot read linked files.`, "warning", doc);
      continue;
    }
    doc.tables.set(link.id, { kind: "loading" });
    try {
      const bytes = await files.readData(link.path);
      if (crc32(bytes) !== link.source.crc32) report(`${link.file} changed since it was added. The new version is read.`, "warning", doc);
      await readTable(doc, link, bytes);
    } catch (error) {
      const missing = /ENOENT|no such file/i.test(String(error));
      doc.tables.set(link.id, missing ? { kind: "missing" } : { kind: "unreadable", reason: reason(error) });
      report(missing ? `${link.file} is missing from ${dirname(link.path)}.` : `Couldn't read ${link.file}: ${reason(error)}`, "warning", doc);
    }
    if (doc === active) refresh();
  }
}

/** Make a data file's table from its bytes with the document's options; a refusal (a sheet that is gone) keeps the bytes. */
async function readTable(doc: PlotDocument, link: ProjectData, bytes: Uint8Array): Promise<void> {
  return busy(async () => {
  const key = tableKey(link);
  try { doc.tables.set(link.id, { kind: "ready", bytes, key, loaded: await readData(bytes, link.read, link.columns, inflateRaw) }); }
  catch (error) { doc.tables.set(link.id, { kind: "unreadable", reason: reason(error), bytes, key }); }
  });
}

/** After an edit or an undo: tables whose read options or column settings changed are made again from their bytes. */
let syncing = false;
async function syncTables(doc: PlotDocument): Promise<void> {
  if (syncing) return;
  syncing = true;
  let changed = false;
  try {
    for (const link of doc.project.data) {
      const state = doc.tables.get(link.id);
      if (!state || !("bytes" in state) || !state.bytes || state.key === tableKey(link)) continue;
      await readTable(doc, link, state.bytes);
      changed = true;
    }
  } finally { syncing = false; }
  if (changed && doc === active) refresh();
}

function dataLink(id: string): ProjectData | undefined { return active?.project.data.find((data) => data.id === id); }

/** Select a worksheet, and choose one of its columns (null: none), from its heading, the inspector or `data`. */
function selectData(id: string, column: string | null): void {
  if (!active) return;
  active.selection = new Set([id]);
  const index = column ? active.table(id)?.columns.findIndex((item) => item.key === column) ?? -1 : -1;
  active.selectedColumn = column ? { id, column, cells: index >= 0 ? { ranges: [{ c0: index, c1: index, rows: null }], anchor: { column: index, row: null } } : null } : null;
  refresh();
}

/** The re-read mark on a worksheet's title bar: read the file again from disk, as Origin's Data Connector re-imports. */
async function reloadData(id: string): Promise<void> {
  const doc = active, link = doc?.dataLink(id);
  if (!doc || !link) return;
  if (!files || !link.path) { report(`${link.file} cannot be read again: the browser preview cannot read linked files.`, "warning"); return; }
  try {
    const bytes = await files.readData(link.path);
    await readTable(doc, link, bytes);
    const state = doc.tables.get(link.id);
    report(state?.kind === "ready" ? `Read ${link.file} again: ${numberText(state.loaded.table.columns.length)} columns, ${numberText(state.loaded.table.rows)} rows.` : `Couldn't read ${link.file}: ${state?.kind === "unreadable" ? state.reason : "unknown"}`, state?.kind === "ready" ? "info" : "error");
  } catch (error) {
    const missing = /ENOENT|no such file/i.test(String(error));
    doc.tables.set(link.id, missing ? { kind: "missing" } : { kind: "unreadable", reason: reason(error) });
    report(missing ? `${link.file} is missing from ${dirname(link.path)}.` : `Couldn't read ${link.file}: ${reason(error)}`, "error");
  }
  refresh();
}

/** `data move` and the Placement fields: a worksheet's top-left corner, or its size, as one undoable edit. */
function placeData(id: string, box: Partial<{ x: number; y: number; width: number; height: number }>): void {
  editActive((doc) => {
    const link = doc.dataLink(id);
    if (!link) return;
    Object.assign(link, box);
    link.width = Math.max(SHEET.minWidth, Math.round(link.width));
    link.height = Math.max(SHEET.minHeight, Math.round(link.height));
  });
}

/** How a data file is read, as one undoable edit; returns what changed, or nothing when nothing did. */
function setDataRead(id: string, patch: Partial<DataReadOptions>): string {
  const link = dataLink(id);
  if (!link) return "Select a data file first.";
  if (Object.entries(patch).every(([key, value]) => link.read[key as keyof DataReadOptions] === value)) return "";
  editActive((doc) => { const target = doc.project.data.find((data) => data.id === id)!; target.read = { ...target.read, ...patch }; });
  return `${link.name} is read again with the new setting.`;
}

/** The cells chosen in the selected worksheet, one range per column, with the worksheet; or why there are none. */
function chosenRanges(): { link: ProjectData; table: DataTable; ranges: CellRange[] } | string {
  const doc = active, chosen = doc?.selectedColumn;
  if (!doc || !chosen || selectionEmpty(chosen.cells)) return "Choose cells of a worksheet first.";
  const link = doc.dataLink(chosen.id), table = doc.table(chosen.id);
  if (!link || !table) return "The worksheet is not read yet.";
  return { link, table, ranges: selectionRanges(table, chosen.cells, link.id) };
}

/** A name or unit as typed: =B1 takes the text of that cell of the worksheet; anything else is itself. */
function typedOrCell(text: string, table: DataTable): string {
  const reference = /^=\s*([A-Z]{1,3}\d+)\s*$/i.exec(text.trim());
  if (!reference) return text.trim();
  const cell = cellAt(table, reference[1]);
  if (cell === null) throw new Error(`The worksheet has no cell ${reference[1].toUpperCase()}.`);
  return cell;
}

/**
 * The Name field of the chosen cells (one column), as Excel's Name Box: a name labels them, a new name renames theirs,
 * and an empty one removes it; =B1 takes a cell's text. One undoable edit.
 */
function nameChosen(text: string): { ok: boolean; text: string } {
  const found = chosenRanges();
  if (typeof found === "string") return { ok: false, text: found };
  if (found.ranges.length !== 1) return { ok: false, text: "Choose cells in one column to name them." };
  return nameCells(found.link, found.table, found.ranges[0], text);
}

/** Name cells of a worksheet (the Name field, `data name`): see nameChosen. */
function nameCells(link: ProjectData, table: DataTable, cells: CellRange, text: string): { ok: boolean; text: string } {
  const found = { link, table };
  const names = active!.project.ranges, own = names.find((name) => sameCells(name, cells));
  let value: string;
  try { value = typedOrCell(text, found.table); } catch (error) { return { ok: false, text: reason(error) }; }
  const where = rangeLabel([], cells, found.link.name, found.table);
  if (!value) {
    if (!own) return { ok: true, text: "" };
    editActive((doc) => { doc.project.ranges = doc.project.ranges.filter((name) => name.id !== own.id); });
    return { ok: true, text: `${where} is no longer named ${own.name}.` };
  }
  // A cell's text brings its unit with it, as Name from first row does: Time (s) is Time, in s.
  const { name, unit } = text.trim().startsWith("=") ? splitUnit(value) : { name: value, unit: own?.unit ?? "" };
  const problem = nameProblem(name, names, own?.id ?? null);
  if (problem) return { ok: false, text: problem };
  editActive((doc) => {
    const target = own && doc.project.ranges.find((item) => item.id === own.id);
    if (target) { target.name = name; target.unit = unit; } else doc.project.ranges.push(newNamedRange(doc.project.ranges, cells, name, unit));
  });
  return { ok: true, text: `${where} is named ${name}${unit ? `, in ${unit}` : ""}.` };
}

/** A named range's unit, as one undoable edit; =C1 takes a cell's text. */
function setNameUnit(id: string, text: string): { ok: boolean; text: string } {
  const own = active?.project.ranges.find((name) => name.id === id), table = own ? active!.table(own.data) : null;
  if (!own || !table) return { ok: false, text: "That name is no longer in the document." };
  let unit: string;
  try { unit = typedOrCell(text, table); } catch (error) { return { ok: false, text: reason(error) }; }
  editActive((doc) => { const target = doc.project.ranges.find((name) => name.id === id); if (target) target.unit = unit; });
  return { ok: true, text: unit ? `${own.name} is in ${unit}.` : `${own.name} has no unit.` };
}

function removeName(id: string): void {
  editActive((doc) => { doc.project.ranges = doc.project.ranges.filter((name) => name.id !== id); });
}

/**
 * Name from first row, as Excel's Create from Selection: each chosen column's cells below its first row take the text
 * in it as their name, and a unit written with it (Time (s)). A name already used elsewhere is left out, saying so. The
 * cells named stay chosen. One undoable edit.
 */
function nameFromFirstRow(): { ok: boolean; text: string } {
  const found = chosenRanges();
  if (typeof found === "string") return { ok: false, text: found };
  const made = namesFromFirstRow(found.ranges, found.table);
  if (!made.length) return { ok: false, text: "The first chosen row holds no text to name the cells below it. Choose the cells with their heading at the top." };
  const named: string[] = [], skipped: string[] = [];
  editActive((doc) => {
    for (const item of made) {
      const own = doc.project.ranges.find((name) => sameCells(name, item.cells));
      const problem = nameProblem(item.name, doc.project.ranges, own?.id ?? null);
      if (problem) { skipped.push(problem); continue; }
      if (own) { own.name = item.name; own.unit = item.unit; } else doc.project.ranges.push(newNamedRange(doc.project.ranges, item.cells, item.name, item.unit));
      named.push(item.unit ? `${item.name} (${item.unit})` : item.name);
    }
    const chosen = doc.selectedColumn;
    if (chosen?.cells && named.length) {
      chosen.cells = { ...chosen.cells, ranges: chosen.cells.ranges.map((range) => ({ ...range, rows: { first: (range.rows?.first ?? 0) + 1, last: range.rows?.last ?? Math.max(0, found.table.rows - 1) } })) };
      doc.lastCells = chosen;
    }
  });
  const text = named.length ? `Named ${named.join(", ")}.` : "";
  return { ok: named.length > 0, text: `${text}${skipped.length ? `${text ? " " : ""}${skipped.join(" ")} Name ${skipped.length === 1 ? "that range" : "those ranges"} by hand.` : ""}` };
}

const PICK_WHAT = { x: "X", y: "Y", error: "error bars", labels: "labels" } as const;

/**
 * A series field with the focus, as Excel's reference boxes: the next cells chosen in any worksheet become its X, Y,
 * error or labels; Esc cancels. The field keeps its place, so the inspector is not drawn again; null stops waiting.
 */
function startPick(plotId: string, seriesId: string | null, which: "x" | "y" | "error" | "labels" | null): void {
  const doc = active, plot = doc?.plot(plotId), index = plot?.series.findIndex((series) => series.id === seriesId) ?? -1;
  if (!doc) return;
  if (which === null) { if (doc.picking?.plotId === plotId && doc.picking.seriesId === seriesId) { doc.picking = null; if (seriesId === null) refresh(); } return; }
  if (!plot || (seriesId !== null && index < 0)) return;
  doc.picking = { plotId, seriesId, which, kind: seriesId === null ? newKinds.get(plotId) ?? "scatter" : undefined };
  if (seriesId === null) { refresh(); report(`Choose cells in any worksheet to plot them in ${plot.name}: one range plots against the row number; with more, the first is X. Esc cancels.`, "info"); }
}

/** The kind each plot made empty from the toolbar was made as, for its first series (this session). */
const newKinds = new Map<string, PlotKind>();

/** The cells chosen while a field waits for them: its first column becomes the series' range, and the plot is selected again. */
function finishPick(id: string, cells: SheetSelection): void {
  const doc = active, picking = doc?.picking, table = doc?.table(id), link = doc?.dataLink(id);
  if (!doc || !picking || !table || !link) return;
  const ranges = selectionRanges(table, cells, id);
  if (!ranges.length) return;
  doc.picking = null;
  if (picking.seriesId === null) {
    const plot = doc.plot(picking.plotId), pairs = selectionPairs(table, cells, id, doc.roleOf);
    if (!plot || !pairs.length) { doc.picking = plot ? picking : null; report("The chosen cells hold no numbers. Choose cells of numbers, or press Esc.", "error"); return; }
    editActive((current) => {
      const target = current.plot(picking.plotId);
      if (target) { for (const pair of pairs) addSeries(target, pair, picking.kind ?? "scatter"); target.legend = target.series.length > 1; }
      current.lastCells = { id, column: null, cells };
      current.selection = new Set([picking.plotId]);
      current.selectedColumn = null;
    });
    const first = pairs[0], label = (range: CellRange) => rangeLabel(doc.project.ranges, range, link.name, table);
    report(`${plot.name}: ${pairs.length === 1 ? `${label(first.y)} against ${first.x ? label(first.x) : "the row number"}` : `${pairs.length} series`}.`, "info");
    return;
  }
  const plot = doc.plot(picking.plotId), index = plot?.series.findIndex((series) => series.id === picking.seriesId) ?? -1;
  if (!plot || index < 0) { refresh(); return; }
  editActive((current) => {
    const series = current.plot(picking.plotId)?.series.find((item) => item.id === picking.seriesId);
    if (series) series[picking.which] = ranges[0];
    current.selection = new Set([picking.plotId]);
    current.selectedColumn = null;
  });
  const label = rangeLabel(doc.project.ranges, ranges[0], link.name, table);
  report(`Series ${index + 1}'s ${PICK_WHAT[picking.which]}: ${label}.${ranges.length > 1 ? " A series takes one column; the first chosen was taken." : ""}`, "info");
}

/** Esc while a field waits for cells: it stops waiting, and the plot is selected again. */
function cancelPick(): boolean {
  const picking = active?.picking;
  if (!active || !picking) return false;
  active.picking = null;
  active.selection = new Set([picking.plotId]);
  active.selectedColumn = null;
  refresh();
  report("Picking cells cancelled.", "info");
  return true;
}

/** Choose a named range's cells in its worksheet, which is selected. */
function selectName(name: NamedRange): void {
  const doc = active, table = doc?.table(name.data);
  if (!doc || !table) return;
  const index = table.columns.findIndex((column) => column.key === name.column);
  if (index < 0) return;
  doc.selection = new Set([name.data]);
  const cells = { ranges: [{ c0: index, c1: index, rows: name.rows }], anchor: { column: index, row: name.rows?.first ?? null } };
  doc.selectedColumn = { id: name.data, column: name.column, cells };
  doc.lastCells = doc.selectedColumn;
  refresh();
}

/**
 * Add the cells last chosen in a worksheet to a plot, as one undoable edit: with one range, a Y against the plot's
 * first series' X (or the row number); with more, the first is X and each other a Y against it.
 */
function addChosenToPlot(plotId: string): { ok: boolean; text: string } {
  const doc = active, last = doc?.lastCells ?? null, plot = doc?.plot(plotId);
  if (!doc || !plot) return { ok: false, text: "That plot is no longer in the document." };
  const table = last ? doc.table(last.id) : null;
  if (!last || !table || selectionEmpty(last.cells)) return { ok: false, text: "Choose cells in a worksheet first." };
  let pairs = selectionPairs(table, last.cells, last.id, doc.roleOf);
  if (!pairs.length) return { ok: false, text: "The chosen cells hold no numbers." };
  if (pairs.length === 1 && !pairs[0].x && plot.series[0]?.x) pairs = [{ ...pairs[0], x: plot.series[0].x }];
  editPlot(plotId, (target) => {
    for (const pair of pairs) addSeries(target, pair, target.series.at(-1)?.kind ?? newKinds.get(plotId) ?? "scatter");
    if (target.series.length > 1) target.legend = true;
  });
  return { ok: true, text: `Added ${pairs.length === 1 ? "a series" : `${pairs.length} series`} to ${plot.name}.` };
}

// =====================================================================================================================
// RIGHT-CLICK MENUS ON THE WORK SURFACE                                               @anchor main.right-click-menus-on
// =====================================================================================================================

/**
 * The menu of chosen cells, as Excel's and Origin's: Copy; New plot of them in any kind, or Add to any plot; what the
 * range under the pointer is to a plot (Use as); and naming them (Name…, Name from row n). An action that cannot be
 * taken is shown disabled, its tip saying why.
 */
function cellsMenu(dataId: string, column: number | null, x: number, y: number): MenuEntry[] {
  const doc = active, link = doc?.dataLink(dataId), table = doc?.table(dataId), chosen = doc?.selectedColumn;
  if (!doc || !link || !table || chosen?.id !== dataId || selectionEmpty(chosen.cells)) return [];
  const plan = selectionPlan(table, chosen.cells, dataId, doc.roleOf);
  const why = plan.ranges.some((item) => item.numeric) ? "Give a range the role Y to plot it." : "The chosen cells hold no numbers.";
  const plots = doc.project.plots;
  const done = (result: { ok: boolean; text: string }) => { if (result.text) report(result.text, result.ok ? "info" : "error"); };
  const entries: MenuEntry[] = [
    { label: "Copy", key: "CmdOrCtrl+C", action: () => void copyCells() },
    { separator: true, label: "" },
    plan.pairs.length
      ? { label: "New plot", items: PLOT_KINDS.map((kind) => ({ label: PLOT_KIND_NAMES[kind], action: () => done(createPlot(kind)) })) }
      : { label: "New plot", title: why },
    plan.pairs.length && plots.length
      ? { label: "Add to plot", items: plots.map((plot) => ({ label: plot.name, action: () => {
        const result = addChosenToPlot(plot.id);
        if (result.ok) { doc.selection = new Set([plot.id]); doc.selectedColumn = null; refresh(); }
        done(result);
      } })) }
      : { label: "Add to plot", title: plots.length ? why : "The document has no plots yet." },
  ];
  // What the range under the pointer is to a plot; on a row number, the first chosen range.
  const key = column === null ? null : table.columns[column]?.key;
  const item = plan.ranges.find((range) => key === null || range.cells.column === key);
  if (item) {
    entries.push({ separator: true, label: "" }, {
      label: `Use ${rangeLabel(doc.project.ranges, item.cells, link.name, table).replace(/^.*!/, "")} as`,
      items: (item.numeric ? RANGE_ROLES : TEXT_ROLES).map((role: RangeRole) => ({
        label: RANGE_ROLE_NAMES[role], checked: role === item.role,
        action: () => { doc.cellRoles.set(cellsKey(item.cells), role); refresh(); },
      })),
    });
  }
  const ranges = selectionRanges(table, chosen.cells, dataId);
  if (ranges.length === 1) {
    const own = doc.project.ranges.find((name) => sameCells(name, ranges[0]));
    entries.push({ label: own ? "Rename…" : "Name…", action: () => showFieldPopover(x, y, "Name the chosen cells", [{ label: "Name", value: own?.name ?? "" }, { label: "Unit", value: own?.unit ?? "" }], ([name, unit]) => {
      const named = nameCells(link, table, ranges[0], name);
      if (!named.ok) return { field: 0, error: named.text };
      const made = active?.project.ranges.find((range) => sameCells(range, ranges[0]));
      const united = made && unit.trim() !== made.unit ? setNameUnit(made.id, unit.trim()) : null;
      if (united && !united.ok) return { field: 1, error: united.text };
      done(united ?? named);
      return null;
    }) });
  }
  const headings = namesFromFirstRow(ranges, table);
  if (headings.length) entries.push({ label: `Name from row ${(ranges[0].rows?.first ?? 0) + 1}`, action: () => done(nameFromFirstRow()) });
  return entries;
}

/** Bring to front and Send to back, as Edit › Arrange has them, for the selected object. */
function arrangeEntries(): MenuEntry[] {
  return [{ label: "Bring to front", action: () => run("arrange.bringToFront") }, { label: "Send to back", action: () => run("arrange.sendToBack") }];
}

/**
 * A part of a plot's context menu, the same on the plot and on its line in the inspector (forge-shell `partMenu`): the
 * part's own actions, then editing, then arranging, then Properties…, which shows its section.
 */
function plotPartMenu(plotId: string, part: PlotPart): MenuEntry[] {
  if (part.kind === "annotation") return annotationMenuOf(plotId, part.ids);
  const doc = active, plot = doc?.plot(plotId);
  if (!doc || !plot) return [];
  const properties = () => { choosePart(plotId, part); app.revealInspector("subject"); };
  if (part.kind === "legend") return partMenu({ actions: legendEntries(plotId), properties });
  if (part.kind === "series" || part.kind === "point" || part.kind === "points") {
    const series = plot.series.find((item) => item.id === part.series);
    return partMenu({
      actions: seriesAxisEntries(plotId, part),
      edit: series ? [{ label: "Remove series", action: () => editPlot(plotId, (target) => { target.series = target.series.filter((item) => item.id !== series.id); }) }] : [],
      properties,
    });
  }
  if (part.kind === "fit") {
    const fit = plot.series.find((item) => item.id === part.of)?.fits.find((item) => item.id === part.fit);
    if (!fit) return [];
    return partMenu({
      actions: [{ label: "Draw fit", checked: fit.enabled, action: () => editFit(plotId, part.of, part.fit, (item) => ({ ...item, enabled: !item.enabled })) }],
      edit: [{ label: "Remove fit", action: () => { editFit(plotId, part.of, part.fit, () => null); choosePart(plotId, { kind: "series", series: part.of }); } }],
      properties,
    });
  }
  if (part.kind === "shade") {
    const area = plot.areas?.find((item) => item.id === part.area);
    if (!area) return [];
    const set = (patch: Partial<ShadedArea>) => editArea(plotId, area.id, (item) => ({ ...item, ...patch }));
    return partMenu({
      actions: [
        { label: "Fill", items: (["solid", "hatched"] as const).map((fill) => ({ label: fill === "solid" ? "Solid" : "Hatched", checked: area.fill === fill, action: () => set({ fill, ...(area.opacity === AREA_OPACITY[area.fill] ? { opacity: AREA_OPACITY[fill] } : {}) }) })) },
        { label: "Draw outline", checked: !!area.outline, action: () => set({ outline: area.outline ? null : { dash: "solid", width: 1, colour: null } }) },
        { label: "Show in legend", checked: area.legend, action: () => set({ legend: !area.legend }) },
      ],
      edit: [{ label: "Delete", key: "Backspace", action: () => report(removeArea(plotId, area.id), "info") }],
      properties,
    });
  }
  if (part.kind === "axis" || part.kind === "title") return partMenu({ properties });
  const last = doc.lastCells, table = last ? doc.table(last.id) : null;
  const can = !!last && !!table && selectionPairs(table, last.cells, last.id, doc.roleOf).length > 0;
  const kinds = new Set(plot.series.map((series) => series.kind));
  return partMenu({
    actions: [
      can ? { label: "Add chosen cells", action: () => { const result = addChosenToPlot(plotId); report(result.text, result.ok ? "info" : "error"); } }
        : { label: "Add chosen cells", title: "Choose cells with numbers in a worksheet first." },
      plot.series.length
        ? { label: "Kind", items: PLOT_KINDS.map((kind) => ({ label: PLOT_KIND_NAMES[kind], checked: kinds.size === 1 && kinds.has(kind), action: () => editPlot(plotId, (target) => { for (const series of target.series) series.kind = kind; }) })) }
        : { label: "Kind", title: "The plot has no series yet." },
      { label: "Export…", action: () => run("file.export") },
      { label: "Export with options…", action: () => run("file.exportOptions") },
    ],
    edit: [{ label: "Duplicate", key: "CmdOrCtrl+D", action: () => run("edit.duplicate") }, { label: "Delete", key: "Backspace", action: () => run("edit.delete") }],
    arrange: arrangeEntries(),
    properties,
  });
}

/** Delete: the annotations chosen on a plot or an image, else the objects selected. */
function deleteChosen(doc: PlotDocument): void {
  const chosen = doc.selectedAnnotations(), part = doc.selectedPart(), plot = doc.selectedPlot();
  if (chosen) report(removeAnnotations(chosen.owner.id, chosen.ids), "info");
  else if (plot && part?.kind === "shade") report(removeArea(plot.id, part.area), "info");
  else removeSelection(doc);
}

/** The menu of annotations of a plot or an image, the same on the work surface and on their line in the inspector. */
function annotationMenuOf(ownerId: string, ids: readonly string[]): MenuEntry[] {
  const doc = active, owner = doc?.annotated(ownerId);
  if (!doc || !owner) return [];
  workspace.annotationMenuOpened(ownerId);
  return annotationMenu({
    items: (owner.annotations ?? []).filter((item) => ids.includes(item.id)), palette: chosenPalette(), ...(isImage(owner) ? { picture: { size: pictureTextSize(pictureSize(doc, owner)) } } : {}),
    edit: (change) => editAnnotations(ownerId, ids, change), typeIn: (id) => workspace.typeIn(ownerId, id), remove: () => report(removeAnnotations(ownerId, ids), "info"),
    properties: () => { choosePart(ownerId, { kind: "annotation", ids: [...ids] }); inspector.revealPart(doc); },
  });
}

/** Take annotations off a plot or an image, as one undoable edit; it stays chosen. Says what was removed. */
function removeAnnotations(plotId: string, ids: readonly string[]): string {
  const plot = active?.annotated(plotId), all = plot?.annotations ?? [];
  if (!plot) return "";
  const name = partName({ kind: "annotation", ids: [...ids] }, [], all);
  editActive((doc) => {
    const target = doc.annotated(plotId)!;
    target.annotations = (target.annotations ?? []).filter((item) => !ids.includes(item.id));
    if (!target.annotations.length) delete target.annotations;
  });
  choosePart(plotId, { kind: "plot" });
  return `Removed ${name.replace(/^[A-Z]/, (letter) => letter.toLowerCase())} from ${plot.name}.`;
}

/** Change a plot's shaded area as one undoable edit. */
function editArea(plotId: string, id: string, change: (area: ShadedArea) => ShadedArea): void {
  editPlot(plotId, (plot) => { plot.areas = plot.areas?.map((item) => (item.id === id ? change(item) : item)); });
}

/** Shade an area of a plot between two edges, and choose it; without them, from the series chosen or the first one to the X axis. */
function addArea(plotId: string, upper?: AreaEdge, lower?: AreaEdge, range: Pick<ShadedArea, "from" | "to"> = { from: null, to: null }): string {
  const plot = active?.plot(plotId), part = active?.selectedPart();
  if (!plot) return "";
  const series = plot.series.find((item) => part && "series" in part && item.id === part.series) ?? plot.series[0], id = nextAreaId(plot.areas ?? []);
  const area = { ...newArea(id, upper ?? (series ? { kind: "series", series: series.id } : { kind: "formula", formula: "x" }), lower ?? { kind: "value", axis: "y", value: 0 }), ...range };
  editPlot(plotId, (target) => { target.areas = [...(target.areas ?? []), area]; });
  choosePart(plotId, { kind: "shade", area: id });
  if (active) inspector.revealPart(active);
  return `Shaded ${areaName(id, active?.plot(plotId)?.areas ?? []).replace(/^A/, "a")} of ${plot.name}.`;
}

/** Take a shaded area off its plot, which stays chosen. Says what was removed. */
function removeArea(plotId: string, id: string): string {
  return removeAreas(plotId, [id]);
}

/** Take shaded areas off their plot as one undoable edit (OPEN-334); the plot stays chosen. Says what was removed. */
function removeAreas(plotId: string, ids: readonly string[]): string {
  const plot = active?.plot(plotId), all = plot?.areas ?? [];
  const names = ids.filter((id) => all.some((item) => item.id === id)).map((id) => areaName(id, all).replace(/^A/, "a"));
  if (!plot || !names.length) return "";
  editPlot(plotId, (target) => { target.areas = target.areas?.filter((item) => !ids.includes(item.id)); if (!target.areas?.length) delete target.areas; });
  choosePart(plotId, { kind: "plot" });
  return `Removed ${names.length === 1 ? names[0] : `${names.length} areas`} from ${plot.name}.`;
}

/** An image's or a worksheet's context menu (selected by the right-click): its own actions, editing, arranging, Properties…. */
function objectMenu(id: string): MenuEntry[] {
  const doc = active, image = doc?.image(id);
  return partMenu({
    actions: image ? [
      { label: "Add step", items: addStepMenu((step) => run(`document.step.add.${step}`)) },
      { label: "Measure", key: MEASURE_KEY, action: () => run("document.measure") },
      { label: "Export…", action: () => run("file.export") },
      { label: "Export with options…", action: () => run("file.exportOptions") },
    ] : [],
    edit: [
      { label: "Cut", action: () => run("edit.cut") }, { label: "Copy", action: () => run("edit.copy") },
      { label: "Duplicate", key: "CmdOrCtrl+D", action: () => run("edit.duplicate") }, { label: "Delete", key: "Backspace", action: () => run("edit.delete") },
    ],
    arrange: arrangeEntries(),
    properties: () => app.revealInspector("subject"),
  });
}

/** The empty work surface's menu (forge-shell `workspaceMenu`): add, edit, view, then Project properties…. */
function surfaceMenu(): MenuEntry[] {
  const doc = active;
  return workspaceMenu({
    add: [
      { label: IMPORT_LABEL, action: () => void importImages() },
      { label: "New plot", items: PLOT_KINDS.map((kind) => ({ label: PLOT_KIND_NAMES[kind], action: () => run(`document.plot.${kind}`) })) },
    ],
    edit: [{ label: "Paste", action: () => run("edit.paste") }, { label: "Select all", action: () => run("edit.selectAll") }],
    view: [{ label: "Fit", action: () => run("view.fit") }, { label: "Snap to grid", checked: !!doc?.project.grid.snap, action: () => run("view.snap") }],
    project: () => { if (!doc) return; doc.selection = new Set(); doc.plotPart = null; refresh(); app.revealInspector("document"); },
  });
}

/** Choose a part of a plot, or annotations of an image (from a line in the inspector, its path, Esc or its menu): the plot or image is selected with it. */
function choosePart(plotId: string, part: PlotPart): void {
  const doc = active;
  if (!doc) return;
  doc.selection = new Set([plotId]);
  doc.plotPart = { plotId, part };
  doc.selectedRoi = null;
  workspace.markPart(plotId, null);
  workspace.draw();
  refresh();
  refreshStatus();
}

/**
 * With a series or a point chosen on the plot, its own options first, as a chart program's right-click: for a point,
 * its callout; for its series, callouts on every point and its Y and X axes. The plot's options follow.
 */
function seriesAxisEntries(plotId: string, part: PlotPart): MenuEntry[] {
  const plot = active?.plot(plotId);
  const index = plot && part && "series" in part ? plot.series.findIndex((item) => item.id === part.series) : -1;
  if (!plot || !part || index < 0) return [];
  const series = plot.series[index], number = index + 1;
  const set = (change: (target: PlotSeries) => void) => editPlot(plotId, (target) => { const item = target.series.find((entry) => entry.id === series.id); if (item) change(item); });
  // `current` undefined: several points that differ, so nothing is checked.
  const choices = (current: CalloutText | null | undefined, apply: (text: CalloutText | null) => void): MenuEntry[] => [
    { label: "None", checked: current === null, action: () => apply(null) },
    ...CALLOUT_TEXTS.map((text) => ({ label: CALLOUT_NAMES[text], checked: current === text, action: () => apply(text) })),
  ];
  const entries: MenuEntry[] = [];
  const points = chosenPoints(part);
  if (points.length) {
    // Several points show a choice as checked only while they all have it.
    const shown = points.map((at) => calloutAt(series, at)), same = shown.every((text) => text === shown[0]);
    entries.push(
      { label: partName(part, plot.series), header: true },
      { label: points.length > 1 ? "Callouts" : "Callout", items: choices(same ? shown[0] : undefined, (text) => set((item) => { for (const at of points) setCallout(item, at, text); })) },
      { separator: true, label: "" },
    );
  }
  entries.push(
    { label: `Series ${number}`, header: true },
    { label: "Callouts", items: choices(series.callouts.all, (text) => set((item) => setCallout(item, null, text))) },
    { label: "Y axis", items: SERIES_AXES.filter((axis) => axis === "y" || !plot.y2Axis.link).map((axis) => ({ label: SERIES_AXIS_NAMES[axis], checked: series.axis === axis, action: () => set((item) => { item.axis = axis; }) })) },
    { label: "X axis", items: SERIES_X_AXES.filter((axis) => axis === "x" || !plot.x2Axis.link).map((axis) => ({ label: SERIES_X_AXIS_NAMES[axis], checked: series.xAxis === axis, action: () => set((item) => { item.xAxis = axis; }) })) },
    { label: "Add fit", items: addFitMenu((kind) => addFit(plotId, series.id, kind)) },
    { label: "Shade to", items: shadeEntries(plot, series, (item) => seriesName(item, rangeName(active!.project.ranges, item.y), seriesReference(item, active!.plotSources())), (lower) => addArea(plotId, { kind: "series", series: series.id }, lower)) },
  );
  return entries;
}

/** A right-click on a plot's legend: where it stands and its backing, and hiding it; the plot's options follow. */
function legendEntries(plotId: string): MenuEntry[] {
  const plot = active?.plot(plotId);
  if (!plot) return [];
  return [
    { label: "Legend", header: true },
    { label: "Place", items: arrangedPairs(Object.entries(LEGEND_PLACES).filter(([place]) => place !== "custom" || plot.legendPlace === "custom")).map(([key, label]) => { const place = key as LegendPlace; return ({ label, checked: plot.legendPlace === place, action: () => editPlot(plotId, (target) => { target.legendPlace = place; }) }); }) },
    { label: "Background", items: (Object.keys(LEGEND_BACKS) as LegendBack[]).map((back) => ({ label: LEGEND_BACKS[back], checked: plot.legendBack === back, action: () => editPlot(plotId, (target) => { target.legendBack = back; }) })) },
    { label: "Hide legend", action: () => editPlot(plotId, (target) => { target.legend = false; }) },
  ];
}

/** Whether cells of a worksheet are chosen (what Copy copies before an image). */
function cellsChosen(): boolean {
  return !!active?.selectedColumn && !selectionEmpty(active.selectedColumn.cells);
}

/** The chosen cells as tab-separated text, as a spreadsheet copies them: each block's columns side by side, its rows as shown. */
function chosenCellsText(): string | null {
  const doc = active, chosen = doc?.selectedColumn, table = chosen ? doc!.table(chosen.id) : null;
  if (!chosen || !table || selectionEmpty(chosen.cells)) return null;
  const columns: string[][] = [];
  for (const range of chosen.cells!.ranges) {
    const first = range.rows?.first ?? 0, last = Math.min(range.rows?.last ?? table.rows - 1, table.rows - 1);
    for (let index = range.c0; index <= Math.min(range.c1, table.columns.length - 1); index++) columns.push(table.columns[index].text.slice(first, last + 1));
  }
  const height = Math.max(0, ...columns.map((cells) => cells.length));
  return Array.from({ length: height }, (_, row) => columns.map((cells) => cells[row] ?? "").join("\t")).join("\n");
}

async function copyCells(): Promise<void> {
  const text = chosenCellsText();
  if (text === null) return;
  try {
    await navigator.clipboard.writeText(text);
    const rows = text.split("\n").length;
    report(`Copied ${numberText(rows)} row${rows === 1 ? "" : "s"} of cells.`, "info");
  } catch (error) { report(`Couldn't copy the cells: ${reason(error)}`, "error"); }
}

/**
 * Relink…: point a worksheet at a file chosen anew, for one that was moved or renamed outside the app (or any other of
 * the same layout). The worksheet keeps its id, name, place, read options and names, so the plots that read it draw
 * again; one undoable edit. A file that cannot be read leaves the link as it was.
 */
async function relinkData(id: string): Promise<void> {
  const doc = active, link = doc?.dataLink(id);
  if (!doc || !link) return;
  const apply = async (path: string | null, file: string, bytes: Uint8Array) => {
    let source;
    try { source = describeData(bytes); await readData(bytes, link.read, link.columns, inflateRaw); }
    catch (error) { report(`Couldn't relink ${link.name} to ${file}: ${reason(error)}`, "error", doc); return; }
    doc.edit((project) => { const target = project.data.find((item) => item.id === id); if (target) { target.path = path; target.file = file; target.source = source; } });
    const relinked = doc.dataLink(id)!;
    await readTable(doc, relinked, bytes);
    report(`${relinked.name} is linked to ${file}.`, "info", doc);
    app.edited(doc);
  };
  if (files) {
    const chosen = (await chooseOriginals("Data files", DATA_EXTENSIONS)).find((item) => isDataPath(item.path));
    if (chosen) await apply(chosen.path, chosen.file, chosen.bytes);
    return;
  }
  openBrowserFiles(DATA_ACCEPT, async (file) => { await apply(null, file.name, new Uint8Array(await file.arrayBuffer())); });
}

function renameData(id: string, name: string): void {
  editActive((doc) => { const target = doc.project.data.find((data) => data.id === id); if (target) target.name = name; });
}

/** Remove data links as one undoable edit; the files are not touched. */
function removeData(ids: readonly string[]): void {
  editActive((doc) => {
    doc.project.data = doc.project.data.filter((data) => !ids.includes(data.id));
    for (const id of ids) doc.selection.delete(id);
    if (doc.selectedColumn && ids.includes(doc.selectedColumn.id)) doc.selectedColumn = null;
    if (doc.lastCells && ids.includes(doc.lastCells.id)) doc.lastCells = null;
    doc.project.ranges = doc.project.ranges.filter((name) => !ids.includes(name.data));
  });
}

/** Edit › Delete and Backspace: the selected images and worksheets leave the document as one edit; no file is touched. */
function removeSelection(doc: PlotDocument): void {
  const ids = [...doc.selection];
  const sheets = doc.project.data.filter((data) => doc.selection.has(data.id));
  editActive((current) => {
    current.project.images = current.project.images.filter((image) => !ids.includes(image.id));
    current.project.data = current.project.data.filter((data) => !ids.includes(data.id));
    current.project.plots = current.project.plots.filter((plot) => !ids.includes(plot.id));
    current.project.ranges = current.project.ranges.filter((name) => !ids.includes(name.data));
    if (current.lastCells && ids.includes(current.lastCells.id)) current.lastCells = null;
    current.selection = new Set();
    current.selectedColumn = null;
  });
  if (sheets.length) report(sheets.length === 1 ? `Removed ${sheets[0].name}; the file ${sheets[0].file} is unchanged. Undo brings it back.` : `Removed ${ids.length} objects; their files are unchanged. Undo brings them back.`, "info");
}

// =====================================================================================================================
// PLOTS                                                                                              @anchor main.plots
// =====================================================================================================================

/**
 * New › Plot of the cells chosen in a worksheet (the inspector's Kind and Plot, Document › New plot,
 * `plot new`), as one undoable edit, by Origin's rule (`selectionPairs`): one range against the row number; with more,
 * the first is X and each other a Y against it, each over its own rows. The plot is placed right of everything,
 * selected and brought into view; the cells stay the last chosen, so that a series can take them again.
 */
function createPlot(kind: PlotKind, dataId: string | null = null, at: { x: number; y: number } | null = null): { ok: boolean; text: string } {
  const doc = active;
  if (!doc) return { ok: false, text: "Open a document first." };
  const link = dataId ? doc.dataLink(dataId) : doc.selectedData() ?? (doc.lastCells ? doc.dataLink(doc.lastCells.id) : null) ?? (doc.project.data.length === 1 ? doc.project.data[0] : null);
  if (!link) return { ok: false, text: "Select a worksheet and choose the cells to plot." };
  const table = doc.table(link.id);
  if (!table) return { ok: false, text: `${link.name} is not read yet.` };
  const chosen = doc.selectedColumn?.id === link.id ? doc.selectedColumn : doc.lastCells?.id === link.id ? doc.lastCells : null;
  const cells = chosen && !selectionEmpty(chosen.cells) ? chosen.cells : null;
  if (!cells) return { ok: false, text: `Choose the cells of ${link.name} to plot: one range plots against the row number; with more, the first is X.` };
  const pairs = selectionPairs(table, cells, link.id, doc.roleOf);
  if (!pairs.length) return { ok: false, text: `The chosen cells of ${link.name} hold no numbers.` };
  let plot: ProjectPlot;
  const spacing = doc.project.grid.spacing;
  const place = at ? { x: doc.project.grid.snap ? snapValue(at.x, spacing) : Math.round(at.x), y: doc.project.grid.snap ? snapValue(at.y, spacing) : Math.round(at.y) } : placeNew(doc.objects(), spacing);
  try { plot = newPlot(doc.project.plots, kind, pairs, place); }
  catch (error) { return { ok: false, text: reason(error) }; }
  // The look new plots take, when one is set, then the kind chosen for the series.
  const look = settings.newPlotTemplate ? plotTemplates().find((item) => item.name === settings.newPlotTemplate) : undefined;
  if (look) { applyTemplate(plot, look); for (const series of plot.series) series.kind = kind; }
  editActive((current) => { current.project.plots.push(plot); current.lastCells = chosen; current.selection = new Set([plot.id]); current.selectedColumn = null; });
  if (!at) workspace.reveal();
  const label = (range: CellRange) => rangeLabel(doc.project.ranges, range, link.name, table);
  const first = plot.series[0];
  const what = plot.series.length === 1 ? `${label(first.y)} against ${first.x ? label(first.x) : "the row number"}` : `${plot.series.length} series`;
  return { ok: true, text: `Added ${plot.name}: ${what}.` };
}

/**
 * A plot of a kind from the toolbar, Document › New plot or `plot new`, as Excel's Insert › Chart: with cells chosen in
 * the selected worksheet, a plot of them at once; without, an empty plot in view, selected, waiting for the next cells
 * chosen in any worksheet (Esc stops waiting; Add chosen cells or a series' fields fill it later). A plot tool's click
 * gives the plot's top-left corner; otherwise it is placed by the chosen cells' rule or in the middle of the view.
 */
function insertPlot(kind: PlotKind, placed: { x: number; y: number } | null = null): { ok: boolean; text: string } {
  const doc = active;
  if (!doc) return { ok: false, text: "Open a document first." };
  const chosen = doc.selectedColumn;
  if (chosen && !selectionEmpty(chosen.cells)) return createPlot(kind, chosen.id, placed);
  const spacing = doc.project.grid.spacing;
  const [cx, cy] = workspace.centre();
  const at = placed ?? { x: cx - PLOT_SIZE.width / 2, y: cy - PLOT_SIZE.height / 2 };
  const place = doc.project.grid.snap ? { x: snapValue(at.x, spacing), y: snapValue(at.y, spacing) } : { x: Math.round(at.x), y: Math.round(at.y) };
  const plot = newPlot(doc.project.plots, kind, [], place);
  const look = settings.newPlotTemplate ? plotTemplates().find((item) => item.name === settings.newPlotTemplate) : undefined;
  if (look) { applyTemplate(plot, look); plot.series = []; plot.x = place.x; plot.y = place.y; }
  plot.legend = false;
  newKinds.set(plot.id, kind);
  doc.picking = { plotId: plot.id, seriesId: null, which: "y", kind };
  editActive((current) => { current.project.plots.push(plot); current.selection = new Set([plot.id]); current.selectedColumn = null; });
  return { ok: true, text: `Added an empty ${PLOT_KIND_NAMES[kind].toLowerCase()} plot, ${plot.name}. Choose cells in any worksheet to plot them; Esc cancels.` };
}

// =====================================================================================================================
// PLOT TEMPLATES AND BATCH PLOTTING                                               @anchor main.plot-templates-and-batch
// =====================================================================================================================

/** The saved plot templates, in the order saved. */
function plotTemplates(): PlotTemplate[] {
  return settings.plotTemplates.map(parseTemplate).filter((item): item is PlotTemplate => item !== null);
}

/** Save a plot's look as a template under its name (or `name`), replacing one of that name; an app preference. */
function saveTemplate(plotId: string, name?: string): { ok: boolean; text: string } {
  const plot = active?.plot(plotId);
  if (!plot) return { ok: false, text: "Select a plot first." };
  const template = plotTemplate(plot, name?.trim() || plot.name);
  const replaced = plotTemplates().some((item) => item.name.toLowerCase() === template.name.toLowerCase());
  store.updateSettings({ plotTemplates: [...plotTemplates().filter((item) => item.name.toLowerCase() !== template.name.toLowerCase()).map(templateRecord), templateRecord(template)] });
  refresh();
  return { ok: true, text: `${replaced ? "Replaced" : "Saved"} the template ${template.name}: ${plot.name}'s size, axes, legend, export and series styles, for any document.` };
}

function applyTemplateTo(plotId: string, name: string): { ok: boolean; text: string } {
  const template = plotTemplates().find((item) => item.name.toLowerCase() === name.toLowerCase());
  const plot = active?.plot(plotId);
  if (!template || !plot) return { ok: false, text: template ? "Select a plot first." : `There is no template ${name}. Type plot template list.` };
  editPlot(plotId, (target) => applyTemplate(target, template));
  return { ok: true, text: `${plot.name} takes the look of ${template.name}.` };
}

function removeTemplate(name: string): { ok: boolean; text: string } {
  const found = plotTemplates().find((item) => item.name.toLowerCase() === name.toLowerCase());
  if (!found) return { ok: false, text: `There is no template ${name}.` };
  store.updateSettings({ plotTemplates: plotTemplates().filter((item) => item.name.toLowerCase() !== found.name.toLowerCase()).map(templateRecord), newPlotTemplate: settings.newPlotTemplate?.toLowerCase() === name.toLowerCase() ? null : settings.newPlotTemplate });
  refresh();
  return { ok: true, text: `Removed the template ${found.name}.` };
}

/** The template new plots take: a name, or null for the default look. */
function setNewPlotTemplate(name: string | null): void {
  store.updateSettings({ newPlotTemplate: name });
  refresh();
  report(name ? `New plots take the look of ${name}.` : "New plots take the default look.", "info");
}

/**
 * Batch plotting, as Origin's: the same plot of each of these worksheets, as one undoable edit, placed in rows of
 * three below the plot and selected.
 */
function batchPlot(plotId: string, sheetIds: readonly string[]): { ok: boolean; text: string } {
  const doc = active, plot = doc?.plot(plotId);
  if (!doc || !plot) return { ok: false, text: "Select a plot first." };
  const sheets = doc.project.data.filter((link) => sheetIds.includes(link.id) && link.id !== plotSheet(plot));
  if (!sheets.length) return { ok: false, text: "Tick the worksheets to plot alike." };
  const gap = doc.project.grid.spacing * 2;
  const made = batchPlots(plot, sheets, doc.project.plots, doc.project.ranges, (index) => ({
    x: plot.x + (index % 3) * (plot.width + gap), y: plot.y + plot.height + gap + Math.floor(index / 3) * (plot.height + gap),
  }));
  editActive((current) => { current.project.plots.push(...made); current.selection = new Set(made.map((item) => item.id)); });
  workspace.reveal();
  return { ok: true, text: `Made ${made.length} plot${made.length === 1 ? "" : "s"} like ${plot.name}: ${sheets.map((sheet) => sheet.name).join(", ")}.` };
}

/** Change a plot as one undoable edit. */
function editPlot(id: string, change: (plot: ProjectPlot) => void): void {
  editActive((doc) => { const plot = doc.plot(id); if (plot) change(plot); });
}

// =====================================================================================================================
// SAVING AND CLOSING                                                                    @anchor main.saving-and-closing
// =====================================================================================================================

/** Save a document; `quiet` (autosave, forge-shell 2.7.20) leaves out the "Saved" message and hint, though not a failure. */
async function save(doc: PlotDocument, as = false, quiet = false): Promise<boolean> {
  await relinking.get(doc);
  const saved = await saveDocument<"pfg", PlotDocument>({
    document: doc, as, extension: EXT, mimeType: config.desktop.document.mimeType, suggestedName: doc.path ? undefined : suggestedNames.get(doc),
    stripExtension: (name) => name.replace(new RegExp(`\\.${EXT}$`, "i"), ""),
    beforeSave: () => {}, prepare: () => {},
    // The shell makes the text once the destination is known (3.1.0), so image paths are relative to that folder.
    serialize: (current, path) => ({ text: serializeProject(current.project, path), format: "pfg" }), nativeFormat: "pfg",
    unsupportedMessage: `Only .${EXT} documents can be saved.`,
    report: (text, kind, current) => { if (!quiet || kind === "error") report(text, kind, current); }, afterSave: () => {},
    desktop: desktop ? { saveDialog: (name) => desktop.saveDialog(name), writeFile: (path, text) => desktop.writeFile(path, text) } : undefined,
  });
  if (saved && doc.path) { desktop?.addRecentDocument(doc.path); suggestedNames.delete(doc); onDisk.set(doc, serializeProject(doc.project, doc.path)); }
  refresh();
  return saved;
}

/** The text an untitled document starts from: an empty project, as its snapshot. */
const START_TEXT = new PlotDocument("").snapshot();
/** Unsaved work (`hasUnsavedWork`): a saved file while dirty, an untitled one only while it differs from an empty project. */
const hasWork = (doc: PlotDocument): boolean => hasUnsavedWork({ path: doc.path, dirty: doc.dirty, text: doc.snapshot(), startText: START_TEXT });

/**
 * Whether a tab may close: its unsaved work is saved or discarded first, with its tab shown while asked. The frame takes
 * the tab away afterwards; when it was the active one, the tab on its left is shown (`closeDocumentTab`).
 */
async function allowClose(doc: PlotDocument): Promise<boolean> {
  if (!active) return false;
  return closeDocumentTab({
    documents: [...documents], active, closing: doc, needsPrompt: hasWork, askToSave, save: (current) => save(current),
    activate: (current) => activate(current), dispose: (current) => { current.images.clear(); },
    emptyDocument: () => null as unknown as PlotDocument, renderTabs: () => {}, afterClose: () => {},
  });
}

async function close(doc: PlotDocument | null = active): Promise<boolean> {
  if (!doc || !await allowClose(doc)) return false;
  app.removeDocument(doc);
  return true;
}

// =====================================================================================================================
// DRAFTS AND FILES GIVEN TO THE WINDOW                                              @anchor main.drafts-and-files-given
// =====================================================================================================================

/** The text an untitled document is kept against: an empty project, as saved. */
const START_PROJECT = serializeProject(new PlotDocument("").project, null);

/** The draft createApp keeps of a document with unsaved edits; an untitled one counts only where it differs from an empty project. */
function documentDraft(doc: PlotDocument): DocumentDraft | null {
  const draft = doc.draft();
  return draft && { name: draft.name, path: draft.path, text: draft.text, startText: draft.path ? undefined : START_PROJECT };
}

/**
 * A draft chosen after a crash, reopened as a document with unsaved edits; createApp adds its tab. Its file is read
 * once on the desktop, only so that the window may write it again (Save, autosave, Save on quit) and a change made
 * outside is told apart; the draft's text stays what is shown.
 */
async function restoreDraft(draft: Draft): Promise<PlotDocument | null> {
  try {
    const doc = new PlotDocument(draft.name, draft.path, parseProject(draft.text, draft.path), draft.key);
    doc.markRestored();
    if (files && draft.path) {
      try { onDisk.set(doc, await files.readDocument(draft.path)); } catch { /* the file is gone: Save asks where */ }
    }
    void loadLinkedImages(doc);
    void loadLinkedData(doc);
    return doc;
  } catch (error) {
    report(`Couldn't restore ${draft.name}: ${reason(error)}`, "error");
    return null;
  }
}

/**
 * A file given at launch, sent by the desktop or dropped on the window (createApp's `openFile`): a .pfg opens as a
 * document; an image or data file is added to the active document, or opens as a new one. Each is added here, so
 * the hook gives createApp nothing more to add.
 */
async function openIncoming(file: IncomingFile): Promise<null> {
  if (file.name.toLowerCase().endsWith(`.${EXT}`)) {
    // A dropped document is read through the desktop, which lets this window save it again in place.
    const text = files && file.path ? await files.readDocument(file.path) : await file.text();
    openDocumentText(file.path, text, file.name);
    return null;
  }
  const incoming = { path: file.path, file: file.name, bytes: await file.bytes() };
  if (isDataPath(file.name)) { if (active) await addData(active, [incoming]); else await openDataAsDocument([incoming]); }
  else if (active) await addImages(active, [incoming]);
  else await openImagesAsDocument([incoming]);
  return null;
}

// =====================================================================================================================
// EDITS                                                                                              @anchor main.edits
// =====================================================================================================================

/** After an edit on the work surface or in the inspector: one undo step, then the views. */
function edited(doc: PlotDocument, before: string): void {
  // A calibration taken from a line follows the line, in the same undo step as the edit that moved it.
  for (const image of doc.project.images) followCalibrationLine(image);
  if (doc.record(before)) app.edited(doc);
  else refresh();
}

function editActive(change: (doc: PlotDocument) => void): void {
  if (!active) return;
  const before = active.snapshot();
  change(active);
  edited(active, before);
}

function removeImages(ids: readonly string[]): void {
  editActive((doc) => {
    doc.project.images = doc.project.images.filter((image) => !ids.includes(image.id));
    for (const id of ids) doc.selection.delete(id);
  });
}

// =====================================================================================================================
// STEPS                                                                                              @anchor main.steps
// =====================================================================================================================

/** The image steps act on: the one selected image. */
function stepImage(doc: PlotDocument | null = active): ProjectImage | null {
  const selected = doc?.selectedImages() ?? [];
  return selected.length === 1 ? selected[0] : null;
}

/** The current step of the selected image, shown in the inspector and acted on by the Document menu. */
function currentStep(doc: PlotDocument | null = active): Step | null {
  const image = stepImage(doc);
  const id = image ? doc!.currentStep.get(image.id) : undefined;
  return image?.steps.find((step) => step.id === id) ?? null;
}

/**
 * Change the selected image's steps as one undoable edit. The image's display size follows the result, so that a
 * crop or a quarter turn keeps one content pixel per pixel. Returns false when there is no image or nothing changed.
 */
function editSteps(change: (steps: Step[], image: ProjectImage) => void): boolean {
  const doc = active, image = stepImage();
  if (!doc || !image) return false;
  const before = doc.snapshot(), place = { x: image.x, y: image.y, width: image.width, height: image.height };
  const steps = structuredClone(image.steps);
  change(image.steps, image);
  keepAnnotations(doc, image, steps);
  Object.assign(image, resultSize(image));
  // A turned image keeps its top-left content where it was on the surface.
  keepTurnedPlace(image, place);
  if (before === doc.snapshot()) return false;
  edited(doc, before);
  return true;
}

/** After an image's steps changed from `before`: its annotations stay over the pixels they were put on. */
function keepAnnotations(doc: PlotDocument, image: ProjectImage, before: readonly Step[]): void {
  if (!image.annotations?.length) return;
  const source = doc.ready(image.id)?.decoded.raster ?? workingShape(image.source), pen = picturePen(traceShapes(source, before).at(-1)!, pictureMeasure(new OffscreenCanvas(1, 1).getContext("2d")!));
  image.annotations = annotationsThrough(image.annotations, source, before, image.steps, pen);
}

/** The shape the step at `index` receives, from the decoded image when it is ready. */
function shapeBefore(doc: PlotDocument, image: ProjectImage, index: number) {
  const ready = doc.ready(image.id);
  return traceShapes(ready ? ready.decoded.raster : workingShape(image.source), image.steps)[index];
}

/**
 * Add a step and make it the current one: a grey step before the Threshold step (at the end without one), a mask step
 * at the end. An image has one Threshold step, and a mask step needs it.
 */
function addStep(type: Step["type"], change: Partial<Step> = {}): string {
  const doc = active!, image = stepImage()!;
  // A new Convert to grey step starts with the image's grey method in effect (its own, or the app's).
  if (type === "grey" && !("method" in change)) change = { ...change, method: imageSettingsOf(image).greyMethod } as Partial<Step>;
  const existing = thresholdStep(image.steps);
  if (type === "threshold" && existing) { doc.currentStep.set(image.id, existing.id); refresh(); return `${image.name} already has a Threshold step; add phases to it.`; }
  if (type === "mask" && !existing) return `${image.name} has no Threshold step. Add one first: mask steps act on its masks.`;
  // A new Threshold step starts with one phase in the image's threshold method and mask colour.
  const working = doc.ready(image.id)?.working;
  if (type === "threshold" && working && !("phases" in change)) change = { ...change, phases: [newPhase([], startingThreshold(image, working), imageSettingsOf(image).maskColour)] } as Partial<Step>;
  const step = { ...newStep(type, image.steps, shapeBefore(doc, image, image.steps.length)), ...change } as Step;
  editSteps((steps, target) => {
    steps.splice(insertIndex(steps, type), 0, step);
    // Regions move with a crop or a canvas, so they stay over the same pixels.
    if (step.type === "crop") target.rois = target.rois.map((roi) => moveRoi(roi, -step.x, -step.y));
    if (step.type === "canvas") target.rois = target.rois.map((roi) => moveRoi(roi, step.x, step.y));
  });
  doc.currentStep.set(image.id, step.id);
  lastAdded = { doc, imageId: image.id, stepId: step.id, copy: JSON.parse(JSON.stringify(step)) };
  refresh();
  return `Added ${stepName(step)} to ${image.name}.`;
}

/** The step added last, in any document: Repeat last step copies it as it is now, or as it was added once it is gone. */
let lastAdded: { doc: PlotDocument; imageId: string; stepId: string; copy: Step } | null = null;

/** Add a copy of the last added step, with its current parameters, to the selected image. */
function repeatLastStep(): string | null {
  const doc = active, image = stepImage(), last = lastAdded;
  if (!last || !doc || !image || !doc.ready(image.id)) return null;
  const source = last.doc.image(last.imageId)?.steps.find((item) => item.id === last.stepId) ?? last.copy;
  const { id: _id, enabled: _enabled, ...change } = structuredClone(source) as Step & { phase?: string };
  // A mask step's phase, and the other image a calculator or paste reads, belong to where the step was added.
  if (source.type === "mask" && (last.doc !== doc || last.imageId !== image.id)) delete change.phase;
  if (source.type === "calculator" || source.type === "paste") {
    if (last.doc !== doc) return `${stepName(source)} reads an image of another document, so it cannot be repeated here.`;
    const problem = readsBackProblem(doc, image, source.imageId);
    if (problem) return problem;
  }
  return addStep(source.type, change as Partial<Step>);
}

/** Why an image cannot read another (itself, or one that reads it back through other images), or null. */
function readsBackProblem(doc: PlotDocument, image: ProjectImage, otherId: string): string | null {
  const reads = otherId === image.id || dependencyCycle(doc.project.images, image.id, [...image.steps, { type: "calculator", enabled: true, imageId: otherId } as Step]);
  return reads ? `${doc.image(otherId)?.name ?? "That image"} reads ${image.name}, directly or through other images, so ${image.name} cannot read it.` : null;
}

function removeStep(id: string): string {
  const doc = active!, image = stepImage()!;
  const index = image.steps.findIndex((step) => step.id === id);
  const step = image.steps[index];
  editSteps((steps) => { steps.splice(index, 1); });
  // The step that takes its place becomes current, or the one before it.
  const next = image.steps[Math.min(index, image.steps.length - 1)];
  if (next) doc.currentStep.set(image.id, next.id); else doc.currentStep.delete(image.id);
  refresh();
  return `Removed ${stepName(step)} from ${image.name}.`;
}

function setStepEnabled(id: string, enabled: boolean): string {
  const image = stepImage()!;
  const step = image.steps.find((item) => item.id === id)!;
  editSteps((steps) => { steps.find((item) => item.id === id)!.enabled = enabled; });
  return `${stepName(step)} is ${enabled ? "on" : "off"}.`;
}

/** Move the step at `from` to before the step at `to` (which may be the number of steps). */
function moveStep(from: number, to: number): string {
  const image = stepImage()!;
  const step = image.steps[from];
  editSteps((steps) => { steps.splice(0, steps.length, ...moveItem(steps, from, to)); });
  return `Moved ${stepName(step)} to step ${image.steps.indexOf(step) + 1}.`;
}

function changeStep(id: string, change: Partial<Step>): void {
  editSteps((steps) => { Object.assign(steps.find((item) => item.id === id)!, change); });
}

/** The Document menu's step actions; each returns its result, which a menu reports and Terminal prints. */
function stepAction(id: string): string | null {
  const image = stepImage(), step = currentStep();
  if (!active || !image) return null;
  if (id === "document.step.repeat") return repeatLastStep();
  if (id.startsWith("document.step.add.")) {
    const item = ADD_STEP_ITEMS.find((entry) => entry.id === id.slice(18));
    return item && active.ready(image.id) ? addStep(item.type, item.change) : null;
  }
  if (!step) return null;
  const index = image.steps.indexOf(step);
  if (id === "document.step.enabled") return setStepEnabled(step.id, !step.enabled);
  if (id === "document.step.up" && index > 0) return moveStep(index, index - 1);
  if (id === "document.step.down" && index < image.steps.length - 1) return moveStep(index, index + 2);
  if (id === "document.step.remove") return removeStep(step.id);
  return null;
}

/** A step that cannot run is reported once, as a warning, until it can run again. */
const reportedProblems = new WeakMap<PlotDocument, Set<string>>();
function reportStepProblems(doc: PlotDocument): void {
  const reported = reportedProblems.get(doc) ?? reportedProblems.set(doc, new Set()).get(doc)!;
  const now = new Set<string>();
  for (const image of doc.project.images) {
    for (const problem of doc.ready(image.id)?.problems ?? []) {
      const step = image.steps.find((item) => item.id === problem.id)!;
      const key = `${image.id} ${problem.id} ${problem.message}`;
      now.add(key);
      if (!reported.has(key)) report(`${stepName(step)} (step ${image.steps.indexOf(step) + 1} of ${image.name}) is passed over. ${problem.message}`, "warning", doc);
    }
  }
  reportedProblems.set(doc, now);
}

// =====================================================================================================================
// REGIONS OF INTEREST                                                                  @anchor main.regions-of-interest
// =====================================================================================================================

/** Add a drawn or typed region to an image, named and numbered, as one undoable edit; it becomes the selected region. */
function addRoi(imageId: string, drawn: DrawnRoi): string {
  const doc = active!, image = doc.image(imageId)!;
  const style = newRegionStyles.of(drawn.type);
  const roi = { ...drawn, id: newRoiId(image.rois), name: newRoiName(drawn.type, image.rois), ...(isDefaultStyle(style) ? {} : { style }) } as Roi;
  editActive((current) => { current.image(imageId)!.rois.push(roi); });
  doc.selection = new Set([imageId]);
  doc.selectedRoi = { imageId, roiId: roi.id };
  refresh();
  return `Added ${roi.name} to ${image.name}.`;
}

function removeRoi(imageId: string, roiId: string): string {
  const doc = active!, image = doc.image(imageId)!, roi = doc.roi(imageId, roiId)!;
  editActive((current) => { const target = current.image(imageId)!; target.rois = target.rois.filter((item) => item.id !== roiId); });
  doc.selectedRoi = null;
  refresh();
  return `Removed ${roi.name} from ${image.name}.`;
}

/** Store an edit of a region's nodes, and the lines a split cut off, as one undoable edit; answers why it cannot be kept. */
function changeNodes(roi: Roi, result: NodeOperationResult): string | null {
  const image = stepImage()!;
  if (isBox(roi)) return `${roi.name} has no nodes to edit.`;
  const problem = roiProblem({ id: roi.id, name: roi.name, ...pathShape(result.path, roi.type) });
  if (problem) return problem;
  editActive((doc) => { setRoiPath(doc.roi(image.id, roi.id) as PointsRoi, result.path); addPieces(doc.image(image.id)!.rois, result.pieces ?? [], roi); });
  return null;
}

/** Fit a region's path again with fewer nodes, and say how many are left. */
function simplifyRegion(roiId: string): string {
  const roi = stepImage()!.rois.find((item) => item.id === roiId)!, path = roiPath(roi)!;
  const result = applyNodeOperation(path, [], "simplify", true);
  return changeNodes(roi, result) ?? `${roi.name} went from ${path.anchors.length} to ${result.path.anchors.length} nodes.`;
}

/** Make a rectangle or an ellipse a polygon with nodes, as one undoable edit. */
function convertRegion(roiId: string): string {
  const image = stepImage()!, roi = image.rois.find((item) => item.id === roiId)!;
  if (!isBox(roi)) return `${roi.name} already has nodes.`;
  editActive((doc) => { const target = doc.image(image.id)!; target.rois = target.rois.map((item) => (item.id === roiId ? convertedRoi(roi) : item)); });
  return `${roi.name} is a polygon with 4 nodes.`;
}

/** Turn a rectangle or an ellipse about its centre to an angle in degrees clockwise. */
function turnRegion(roiId: string, degrees: number): string {
  const image = stepImage()!, roi = image.rois.find((item) => item.id === roiId)!;
  if (!isBox(roi)) return `${roi.name} is not a rectangle or an ellipse. Move its nodes instead.`;
  if (!Number.isFinite(degrees)) return "Enter the angle in degrees.";
  editActive((doc) => turnRoi(doc.roi(image.id, roiId) as BoxRoi, degrees));
  return `${roi.name} is turned ${(stepImage()!.rois.find((item) => item.id === roiId) as BoxRoi).angle ?? 0}°.`;
}

/** `roi node`: the node menu's operations on a region's nodes, by number. */
const roiNodes = nodeSubcommand<Roi>({
  noun: "roi", split: true, path: roiPath, curves: () => true,
  apply: (roi, result, operation) => changeNodes(roi, result)
    ?? `${roi.name}: ${operation.replace("-", " ")}. It has ${result.path.anchors.length} nodes${result.pieces?.length ? `, and ${stepImage()!.rois.at(-1)!.name} was cut off it` : ""}.`,
});

/** Add the convex hull of a polygon or freehand region as a new polygon on the same image. */
function regionHull(roiId: string): string {
  const image = stepImage()!, roi = image.rois.find((item) => item.id === roiId)!;
  const points = hullOf(roi);
  if (!points) return `${roi.name} is a ${ROI_LABELS[roi.type].toLowerCase()}, which is already convex or has no inside. Use a polygon or freehand region.`;
  if (points.length < 3) return `${roi.name} has no area, so it has no hull.`;
  return addRoi(image.id, { type: "polygon", points });
}

/** Crop the selected image to a region's bounding box: a Crop step, with the regions moved along. */
function cropToRegion(roiId: string, write: WriteNumber = String): string {
  const doc = active!, image = stepImage()!, roi = image.rois.find((item) => item.id === roiId)!;
  const ready = doc.ready(image.id);
  if (!ready) return `${image.name} is not shown, so it cannot be cropped.`;
  const box = cropFromRoi(roi, ready.working.widthPx, ready.working.heightPx);
  if (!box) return `${roi.name} lies outside the image.`;
  addStep("crop", box);
  return `Cropped ${image.name} to ${roi.name}: ${write(box.width)} × ${write(box.height)} px at ${write(box.x)}, ${write(box.y)}.`;
}

/**
 * Fill a region of the selected image, or clear everything outside it, as a Fill step at the end of the list with a
 * copy of the region: black (0) inside, white (the depth's maximum) outside, unless a value is given.
 */
function fillRegion(roiId: string, outside: boolean, value?: number): string {
  const doc = active!, image = stepImage()!, roi = image.rois.find((item) => item.id === roiId)!;
  const ready = doc.ready(image.id);
  if (!ready) return `${image.name} is not shown, so it cannot be filled.`;
  if (roi.type === "line") return `${roi.name} is a line, which has no inside. Use a closed region.`;
  const M = maxValue(ready.working.bitDepth);
  const fillValue = value ?? (outside ? M : 0);
  if (!(Number.isInteger(fillValue) && fillValue >= 0 && fillValue <= M)) return `The fill value is a whole number from 0 to ${M}.`;
  addStep("fill", { region: JSON.parse(JSON.stringify(roi)), value: fillValue, outside } as Partial<Step>);
  return outside ? `Cleared ${image.name} outside ${roi.name} to ${fillValue}.` : `Filled ${roi.name} of ${image.name} with ${fillValue}.`;
}

/**
 * Calibrate the selected image by a line region: the line's length becomes the known pixel length, and the scale
 * follows the line from then on. Without a length, the current real length and unit are kept (1 µm when there are none).
 */
function calibrateFromLine(roiId: string, length?: number, unit?: LengthUnit, write: WriteNumber = String): string | null {
  const doc = active, image = stepImage();
  const roi = image?.rois.find((item) => item.id === roiId);
  if (!doc || !image || !roi || roi.type !== "line") return null;
  const current = resolveCalibration(image.calibration, doc.project.calibration, settings.appCalibration).calibration;
  const next = lineCalibration(roi.id, outlinePoints(roi), image.steps, length ?? current?.realLength ?? 1, unit ?? current?.unit ?? "µm", current?.aspect ?? 1);
  const problem = calibrationProblem(next);
  if (problem) return problem;
  setCalibration("image", next);
  return `${image.name} is calibrated by ${roi.name}: ${calibrationSummary(next, write)}.${length === undefined ? " Enter its real length in the Calibration section." : ""}`;
}

function selectRoi(imageId: string, roiId: string | null): void {
  if (!active) return;
  active.selectedRoi = roiId ? { imageId, roiId } : null;
  if (roiId) { active.selection = new Set([imageId]); active.plotPart = null; }
  refresh();
}

/** Change a region of the selected image as one undoable edit; a change that would make it invalid is refused. */
function changeRoi(roiId: string, patch: Partial<Roi>): void {
  const image = stepImage();
  const roi = image?.rois.find((item) => item.id === roiId);
  if (!image || !roi) return;
  const problem = roiProblem({ ...roi, ...patch } as Roi);
  if (problem) { report(problem, "error"); return; }
  editActive((doc) => { Object.assign(doc.roi(image.id, roiId)!, patch); });
}

// =====================================================================================================================
// THRESHOLDS                                                                                    @anchor main.thresholds
// =====================================================================================================================

/** Whether threshold masks are drawn over their images: View › Show mask. Session only. */
let showMask = true;
/** View › Show calibration bar: off by default; session only. */
let showScaleBar = false;

/**
 * Set the current phase's threshold as one undoable edit: a new phase when the image has none, the current phase
 * removed with null. A range that cannot apply is refused with its reason.
 */
function setThreshold(next: Threshold | null, write: WriteNumber = String): string | null {
  const doc = active, image = stepImage();
  if (!doc || !image) return null;
  const working = doc.ready(image.id)?.working;
  const problem = next && working ? thresholdProblem(next, working) : null;
  if (problem) { report(problem, "error"); return null; }
  const phase = doc.phase(image);
  if (!next) return phase ? removePhase(phase.id) : `${image.name} has no phase.`;
  if (!phase) return addPhase(next, write);
  // The Threshold step keeps the range; the mask operations are the mask steps after it.
  editActive((current) => { thresholdStep(current.image(image.id)!.steps)!.phases.find((item) => item.id === phase.id)!.threshold = rangeOnly(next); });
  const mask = doc.mask(image.id, phase.id)?.result;
  return `${image.name}, ${phase.name}: ${thresholdSummary(next, write)}${maskReport(mask, working, write)}.`;
}

/** What a threshold found, for its report: the split a method chose, the range kept, and the share of pixels masked. */
function maskReport(mask: { t: number | null; low: number; high: number; count: number } | null | undefined, working: Raster | null | undefined, write: WriteNumber): string {
  if (!mask) return "";
  const total = working ? imagePixels(working) : 0;
  const split = mask.t !== null ? `, split at ${write(mask.t)} (keeps ${write(mask.low)} to ${write(mask.high)})` : "";
  return `${split}, ${write(mask.count)} px masked${total ? ` (${write(((mask.count / total) * 100).toFixed(1))}%)` : ""}`;
}

/** The threshold a new phase starts with: the image's threshold method in effect, or every colour on a colour image. */
function startingThreshold(image: ProjectImage, working: Raster): Threshold {
  return working.channels === 3 ? startThreshold("colour", null, null, 255)! : startThreshold(imageSettingsOf(image).thresholdMode, null, null, maxValue(working.bitDepth))!;
}

/**
 * Add a phase to the selected image's Threshold step, with a threshold (else the image's method in effect), and make it
 * current; without a Threshold step, one is added at the end of the grey steps. The Threshold step becomes current.
 */
function addPhase(threshold?: Threshold, write: WriteNumber = String): string {
  const doc = active, image = stepImage(), working = image ? doc?.ready(image.id)?.working : null;
  if (!doc || !image || !working) return "Select one image that is shown to add a phase.";
  const start = rangeOnly(threshold ?? startingThreshold(image, working));
  const problem = thresholdProblem(start, working);
  if (problem) return problem;
  const existing = thresholdStep(image.steps);
  const phase = newPhase(existing?.phases ?? [], start, imageSettingsOf(image).maskColour);
  let stepId = existing?.id ?? "";
  editSteps((steps) => {
    const target = thresholdStep(steps);
    if (target) { target.phases.push(phase); target.enabled = true; return; }
    const step = { ...newStep("threshold", steps, shapeBefore(doc, image, steps.length)), phases: [phase] } as Step;
    stepId = step.id;
    steps.splice(insertIndex(steps, "threshold"), 0, step);
  });
  doc.currentStep.set(image.id, stepId);
  doc.currentPhase.set(image.id, phase.id);
  refresh();
  const mask = doc.mask(image.id, phase.id)?.result;
  return `Added ${phase.name} to ${image.name}: ${thresholdSummary(start, write)}${maskReport(mask, working, write)}.`;
}

/**
 * Remove a phase from the Threshold step, with the mask steps that act on it alone. Removing the last phase removes the
 * Threshold step and the mask steps after it.
 */
function removePhase(id: string): string {
  const doc = active, image = stepImage(), phase = image ? thresholdStep(image.steps)?.phases.find((item) => item.id === id) : undefined;
  if (!doc || !image || !phase) return "There is no such phase.";
  const last = thresholdStep(image.steps)!.phases.length === 1;
  editSteps((steps) => {
    const target = thresholdStep(steps)!;
    target.phases = target.phases.filter((item) => item.id !== id);
    const kept = steps.filter((step) => (last ? step.type !== "threshold" && step.type !== "mask" : !(step.type === "mask" && step.phase === id)));
    steps.splice(0, steps.length, ...kept);
  });
  doc.currentPhase.delete(image.id);
  if (last) doc.currentStep.delete(image.id);
  refresh();
  return last ? `Removed ${phase.name} and the Threshold step from ${image.name}.` : `Removed ${phase.name} from ${image.name}.`;
}

function selectPhase(id: string): void {
  const image = stepImage();
  if (!active || !image) return;
  active.currentPhase.set(image.id, id);
  refresh();
}

function changePhase(id: string, patch: Partial<Pick<Phase, "name" | "colour">>): string | null {
  const image = stepImage(), phases = image ? thresholdStep(image.steps)?.phases ?? [] : [], phase = phases.find((item) => item.id === id);
  if (!image || !phase) return null;
  if (patch.name !== undefined) { const problem = phaseNameProblem(patch.name, phases.filter((item) => item.id !== id)); if (problem) { report(problem, "error"); return null; } }
  // The phase is the step's own object, which the edit changes: its name is read first.
  const before = phase.name;
  editActive((doc) => { Object.assign(thresholdStep(doc.image(image.id)!.steps)!.phases.find((item) => item.id === id)!, patch); });
  return patch.name !== undefined ? `Renamed ${before} to ${patch.name}.` : `${before} is drawn in ${patch.colour}.`;
}

function setMaskDisplay(mode: MaskDisplay): void {
  const image = stepImage();
  if (image) editActive((doc) => { const target = doc.image(image.id)!; if (mode === "colours") delete target.maskDisplay; else target.maskDisplay = mode; });
}

/** The current phase's threshold choice of the selected image for the menus, or null when no image is shown. */
function thresholdChoice(doc: PlotDocument | null): ThresholdChoice | null {
  const image = stepImage(doc), working = image ? doc!.ready(image.id)?.working : null;
  if (!image || !working) return null;
  return doc!.phase(image)?.threshold.mode ?? "none";
}

// =====================================================================================================================
// SETTINGS LAYERS                                                                          @anchor main.settings-layers
// =====================================================================================================================

/** An image's settings in effect: the built-in values, the app's, then the image's own overrides. */
const imageSettingsOf = (image: ProjectImage): ImageSettings => effective(BUILT_IN_IMAGE, settings.imageSettings, image.settings);
/** The export options in effect for a document: the app's, then the document's per-export overrides. */
const exportOptionsOf = (doc: PlotDocument | null): ExportOptions => effective(BUILT_IN_EXPORT, settings.exportOptions, doc?.exportOverride ?? {});

/** Set or reset one of the selected image's overrides (null: all), as one undoable edit; a value equal to the app's is no override. */
function setImageSetting<K extends keyof ImageSettings>(key: K | null, value?: ImageSettings[K]): void {
  const image = stepImage();
  if (!image) return;
  editActive((doc) => {
    const target = doc.image(image.id)!;
    target.settings = key === null ? {} : value === undefined ? resetOverride(target.settings, key) : setOverride(BUILT_IN_IMAGE, settings.imageSettings, target.settings, key, value);
  });
}

// =====================================================================================================================
// MEASUREMENTS AND RESULTS                                                        @anchor main.measurements-and-results
// =====================================================================================================================

/**
 * Document › Measure: the selected region of the selected image, or each of its regions, or the whole image when it has
 * none; one results row each, with a copy of what it was measured from. One undoable edit.
 */
function measureSelection(): string {
  const doc = active, image = stepImage();
  if (!doc || !image) return "Select one image to measure.";
  const ready = doc.ready(image.id);
  if (!ready) return `${image.name} is not shown, so it cannot be measured.`;
  const selectedRoi = doc.selectedRoi?.imageId === image.id ? image.rois.find((roi) => roi.id === doc.selectedRoi!.roiId) : undefined;
  const regions = selectedRoi ? [selectedRoi] : image.rois.length ? image.rois : [null];
  const calibration = resolveCalibration(image.calibration, doc.project.calibration, settings.appCalibration).calibration;
  const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
  const rows: ResultRow[] = [];
  // One row per phase and region; an image without phases has one per region, every pixel counted.
  const imagePhases = stepPhases(image.steps), phases = imagePhases.length ? imagePhases : [null];
  for (const roi of regions) for (const phase of phases) {
    const record = {
      imageId: image.id, imageName: image.name, file: image.file, crc32: image.source.crc32, steps: copy(image.steps), threshold: phase ? copy(phase.threshold) : null,
      ...(phase ? { phase: phase.name } : {}),
      roi: copy(roi), calibration: copy(calibration), measured: [...imageSettingsOf(image).measurements],
      ...(imageSettingsOf(image).limitToThreshold ? { limitToThreshold: true } : {}), ...(image.density ? { density: copy(image.density) } : {}),
    };
    rows.push({ id: "", ...record, ...measureRecord(ready.decoded.raster, record, doc.others(image.id)) });
  }
  editActive((current) => { for (const row of rows) current.project.results.push({ ...row, id: newResultId(current.project.results) }); });
  app.selectPane("results");
  const coverage = doc.coverage(image.id);
  if (coverage?.overlap) report(`${numberText(coverage.overlap)} px of ${image.name} lie in more than one phase and are counted in each, so its phase fractions add up to more than 100%.`, "warning");
  const what = `${regions.length === 1 ? regions[0]?.name ?? "the whole image" : `${regions.length} regions`}${imagePhases.length ? `, ${imagePhases.length} phase${imagePhases.length === 1 ? "" : "s"}` : ""}`;
  return `Measured ${what} of ${image.name}: ${rows.length} row${rows.length === 1 ? "" : "s"}.`;
}

/**
 * Measure every row again from its record (`results check`): the same values and the same mask (its CRC-32), or which
 * rows differ and why. Rows whose image is not shown are not checked, and say so.
 */
function checkResults(doc: PlotDocument): string[] {
  const lines: string[] = [];
  doc.project.results.forEach((row, index) => {
    const ready = doc.ready(row.imageId), image = doc.image(row.imageId);
    if (!ready || !image) { lines.push(`Row ${index + 1}: not checked; ${row.imageName} is not shown.`); return; }
    if (image.source.crc32 !== row.crc32) { lines.push(`Row ${index + 1}: not checked; the file of ${row.imageName} has changed since it was measured.`); return; }
    const again = measureRecord(ready.decoded.raster, row, doc.others(row.imageId));
    const sameMask = !row.mask || (again.mask?.crc32 === row.mask.crc32 && again.mask.count === row.mask.count);
    const sameValues = JSON.stringify(again.values) === JSON.stringify(row.values);
    lines.push(`Row ${index + 1}: ${sameValues && sameMask ? `same values${row.mask ? `, same mask (${row.mask.count} px, CRC-32 ${row.mask.crc32})` : ""}` : `${sameMask ? "same mask" : "a different mask"}, ${sameValues ? "same values" : "different values"}`}.`);
  });
  return lines.length ? lines : ["The results table is empty."];
}

function setMeasurements(next: MeasureKey[]): void {
  const image = stepImage();
  if (image) setImageSetting("measurements", next);
}

function clearResults(): string | null {
  if (!active?.project.results.length) return null;
  const n = active.project.results.length;
  editActive((doc) => { doc.project.results = []; });
  return `Cleared ${n} result${n === 1 ? "" : "s"}.`;
}

/** File › Export results…: the table as CSV, through the shell's export (a download in the browser preview). */
async function exportResults(): Promise<string | null> {
  const doc = active;
  if (!doc?.project.results.length) return "The results table is empty.";
  const csv = resultsCsv(doc.project.results);
  const result = await exportFiles(exportHost(doc, "ask"), [{ name: `${stem(doc.name)} results`, format: EXPORT_FORMATS.csv, bytes: () => new TextEncoder().encode(csv) }]);
  if (!result) return null;
  return desktop ? `Exported ${doc.project.results.length} results to ${basename(result.written[0])}.` : `Downloaded ${result.written[0]}.`;
}

/** File › Export XY coordinates…: the selected image's pixels after its steps, only the selected region's when it has one. */
async function exportCoordinates(write: WriteNumber = String): Promise<string | null> {
  const doc = active, image = stepImage(doc);
  if (!doc || !image) return "Select one image first.";
  const ready = doc.ready(image.id);
  if (!ready) return `${image.name} is not shown, so its pixels cannot be exported.`;
  const selected = doc.currentRoi(), roi = selected?.image.id === image.id ? selected.roi : null;
  if (roi?.type === "line") return `${roi.name} is a line, which has no inside. Select a closed region, or none for the whole image.`;
  const region = roi ? roiMask(roi, ready.working) : null;
  const problem = xyProblem(ready.working, region, write);
  if (problem) return problem;
  const { csv, pixels } = xyCoordinatesCsv(ready.working, region);
  const name = `${stem(image.name)}${roi ? ` ${roi.name}` : ""} XY`;
  const result = await exportFiles(exportHost(doc, "ask"), [{ name, format: EXPORT_FORMATS.csv, bytes: () => new TextEncoder().encode(csv) }]);
  if (!result) return null;
  return desktop ? `Exported ${write(pixels)} pixels to ${basename(result.written[0])}.` : `Downloaded ${result.written[0]}.`;
}

function runExportCoordinates(): void {
  void exportCoordinates(numberText).then((result) => { if (result) report(result, result.startsWith("Exported") || result.startsWith("Downloaded") ? "info" : "error"); })
    .catch((error) => report(`Couldn't export the coordinates: ${reason(error)}`, "error"));
}

function runExportResults(): void {
  void exportResults().then((result) => { if (result) report(result, result.startsWith("The results") ? "error" : "info"); })
    .catch((error) => report(`Couldn't export the results: ${reason(error)}`, "error"));
}

/** A results row selects its image and region, when they still exist. */
function selectResult(row: ResultRow): void {
  if (!active?.image(row.imageId)) { report(`${row.imageName} is no longer in the document.`, "warning"); return; }
  active.selection = new Set([row.imageId]);
  active.selectedRoi = row.roi && active.roi(row.imageId, row.roi.id) ? { imageId: row.imageId, roiId: row.roi.id } : null;
  refresh();
}

// =====================================================================================================================
// CROP HANDLES, THE EYEDROPPER, LABELS, DENSITY STANDARDS, PASTE INTO A SELECTION @anchor main.crop-handles-the-eyedropper
// =====================================================================================================================

/** The current Crop step of the one selected image, which the surface edits while the Crop tool is on. */
function cropEdit(): CropEdit | null {
  const doc = active, image = stepImage(), step = currentStep();
  if (!doc || !image || step?.type !== "crop" || !step.enabled) return null;
  const input = doc.inputOf(image.id, image.steps.indexOf(step));
  return input ? { image, step, input } : null;
}

/** A crop box dragged on the surface: the same change as typing its numbers, and the image keeps its content in place. */
function cropEdited(edit: CropEdit, before: string, start: CropBox, box: CropBox): void {
  const doc = active;
  if (!doc) return;
  const target = doc.image(edit.image.id), step = target?.steps.find((item) => item.id === edit.step.id);
  if (!target || !step) return;
  // The place before the drag: the preview kept the size in step with the box, so it is taken back from the start box.
  const kStart = target.width / Math.max(1, resultSize(target).width);
  const place = { x: target.x, y: target.y, width: start.width * kStart, height: start.height * kStart };
  Object.assign(step, start);
  const steps = structuredClone(target.steps);
  Object.assign(step, box);
  keepAnnotations(doc, target, steps);
  // The preview kept the display size in step with the result, so this is the content pixels per result pixel.
  const k = target.width / Math.max(1, resultSize(target).width);
  target.x += (box.x - start.x) * k;
  target.y += (box.y - start.y) * k;
  Object.assign(target, resultSize(target));
  // A turned image keeps the content it shows where it was on the surface.
  keepTurnedPlace(target, place);
  if (doc.snapshot() === before) return;
  edited(doc, before);
  report(`${target.name}: Crop ${numberText(box.width)} × ${numberText(box.height)} px at ${numberText(box.x)}, ${numberText(box.y)}.`, "info");
}

/** Document › Threshold › Pick colour: the eyedropper, for the selected colour image. */
function pickColour(): void {
  const image = stepImage(), working = image ? active?.ready(image.id)?.working : null;
  if (!image || !working) { report("Select one image that is shown to pick a colour.", "error"); return; }
  if (working.channels !== 3) { report("Pick colour is for colour images. A grey image takes a grey threshold.", "error"); return; }
  eyedropper.activate();
}

/** The colour picker's choice: the selected image's colour ranges around it, in its model, ± the pick tolerance. */
function pickFrom(rgb: [number, number, number], tolerance = picker.tolerance): void {
  const image = stepImage(), threshold = image && active ? active.phase(image)?.threshold : null;
  if (!image || threshold?.mode !== "colour") return;
  const pick = { rgb: rgb.map((v) => Math.round(v * 100) / 100) as [number, number, number], tolerance };
  const result = setThreshold({ ...threshold, ranges: rangesAround(threshold.model, pick.rgb, tolerance), pick }, numberText);
  if (result) report(`Chose RGB ${rgb.map((v) => Math.round(v)).join(", ")}. ${result}`, "info");
}

/** A colour picked from an image: its colour threshold's ranges around it, in its model (HSB for a new one). */
function colourPicked(image: ProjectImage, x: number, y: number): void {
  const doc = active, working = doc?.ready(image.id)?.working;
  if (!doc || !working) return;
  const colour = sampleColour(working, x, y, picker.size);
  if (!colour) { report(`${image.name} is not a colour image, so no colour can be picked from it.`, "error"); return; }
  doc.selection = new Set([image.id]);
  const phaseThreshold = doc.phase(image)?.threshold;
  const current = phaseThreshold?.mode === "colour" ? phaseThreshold : null;
  const model: ColourModel3 = current?.model ?? "hsb";
  const tolerance = current?.pick?.tolerance ?? picker.tolerance;
  const rgb = colour.map((v) => Math.round(v * 100) / 100) as [number, number, number];
  const next: Threshold = { mode: "colour", model, ranges: rangesAround(model, rgb, tolerance), pick: { rgb, tolerance }, ...(current?.operations ? { operations: current.operations } : {}) };
  const result = setThreshold(next, numberText);
  if (result) report(`Picked RGB ${colour.map((v) => Math.round(v)).join(", ")} at ${numberText(Math.floor(x))}, ${numberText(Math.floor(y))} (${picker.size} × ${picker.size} px). ${result}`, "info");
}

/** An image's calibration bar as the export options describe it, in a corner. */
function scaleBarOf(doc: PlotDocument, image: ProjectImage, widthPx: number, options: ExportOptions, place: ScaleBarDrawing["place"]): ScaleBarDrawing {
  const made = scaleBarFor(imageScale(doc, image), widthPx, 0.2, options.scaleBarLength);
  return { pixels: made.pixels, length: made.length, unit: made.unit, place, style: options.scaleBarStyle, blocks: options.scaleBarBlocks, size: options.scaleBarSize };
}

/** The calibration bar drawn over an image while View › Show calibration bar is on: the export's bar, in its corner (bottom right when exports draw none). */
function surfaceScaleBar(image: ProjectImage): ScaleBarDrawing | null {
  const doc = active, ready = doc?.ready(image.id);
  if (!showScaleBar || !doc || !ready) return null;
  const options = exportOptionsOf(doc);
  return scaleBarOf(doc, image, ready.working.widthPx, options, options.scaleBar === "none" ? "bottom-right" : options.scaleBar);
}

/** Add a text to the selected image at the centre of its selected region, or of the image, or from a baseline's start; as one edit. */
function addLabel(text?: string, start?: [number, number]): string {
  const doc = active, image = stepImage();
  if (!doc || !image) return "Select one image to put a text on.";
  const all = image.annotations ?? [], words = text ?? `Text ${all.filter((item) => item.kind === "text").length + 1}`;
  if (!words.trim()) return "Give the text some words.";
  const roi = doc.currentRoi()?.image.id === image.id ? doc.currentRoi()!.roi : null;
  const { widthPx: W, heightPx: H } = pictureSize(doc, image), bounds = roi ? roiBounds(roi) : null;
  const [x, y] = start ?? (bounds ? [bounds.x + bounds.width / 2, bounds.y + bounds.height / 2] : [W / 2, H / 2]);
  const item: PlotAnnotation = { id: nextAnnotationId(all), kind: "text", at: pixelPoint(x, y), ...(start ? { hold: "start" as const } : {}), text: words, size: null, angle: 0, colour: null };
  editActive((current) => { const target = current.image(image.id)!; target.annotations = [...(target.annotations ?? []), item]; });
  choosePart(image.id, { kind: "annotation", ids: [item.id] });
  return `Added the text "${words}" to ${image.name} at ${formatMeasure(x)}, ${formatMeasure(y)} px.`;
}

/** The size of an image's result in pixels. */
function pictureSize(doc: PlotDocument, image: ProjectImage) {
  return traceShapes(doc.ready(image.id)?.decoded.raster ?? workingShape(image.source), image.steps).at(-1)!;
}

/** Change annotations of a plot or an image as one undoable edit. */
function editAnnotations(ownerId: string, ids: readonly string[], change: (item: PlotAnnotation) => PlotAnnotation): void {
  editActive((doc) => { const owner = doc.annotated(ownerId); if (owner) owner.annotations = owner.annotations?.map((item) => (ids.includes(item.id) ? change(item) : item)); });
}

/** Set or remove the selected image's density standard, as one edit; the fit is stated. */
function setDensity(next: DensityStandard | undefined, write: WriteNumber = String): string | null {
  const image = stepImage();
  if (!image) return null;
  editActive((doc) => { const target = doc.image(image.id)!; if (next) target.density = next; else delete target.density; });
  if (!next) return `${image.name} has no density standard; optical density is uncalibrated.`;
  const problem = densityProblem(next);
  return problem ? `${image.name}: ${problem}` : `${image.name}: ${describeFit(fitDensity(next), next.points.length, (value) => write(formatMeasure(value)))}.`;
}

/** A density point with the mean grey value of the selected region (or of the image) and the OD given (0 until typed). */
function addDensityPoint(od = 0, grey?: number, write: WriteNumber = String): string | null {
  const doc = active, image = stepImage(), working = image ? doc?.ready(image.id)?.working : null;
  if (!doc || !image || !working) return "Select one image that is shown.";
  if (working.channels !== 1) return "A density standard needs a grey image. Add a Convert to grey step first.";
  let value = grey;
  if (value === undefined) {
    const roi = doc.currentRoi()?.image.id === image.id && doc.currentRoi()!.roi.type !== "line" ? doc.currentRoi()!.roi : null;
    const mean = measureRegion(working, roi ? roiMask(roi, working) : null, null, { x: 1, y: 1, unit: "px" }).mean;
    if (mean === null) return "The region has no pixels.";
    value = Math.round(mean * 100) / 100;
  }
  const standard: DensityStandard = image.density ? { ...image.density, points: [...image.density.points, { grey: value, od }] } : { fit: "linear", points: [{ grey: value, od }] };
  return setDensity(standard, write);
}

/** Edit › Paste into selection: the clipboard's image, kept in the document, pasted into the selected region as a step. */
async function pasteIntoSelection(): Promise<void> {
  const doc = active, at = doc?.currentRoi();
  if (!doc || !at || at.roi.type === "line") { report("Select a closed region to paste into.", "error"); return; }
  try {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find((kind) => /^image\/(png|jpeg|tiff)$/.test(kind));
      if (!type) continue;
      const bytes = new Uint8Array(await (await item.getType(type)).arrayBuffer());
      report(await pasteBytesInto(doc, at.image, at.roi, bytes, type), "info");
      return;
    }
    report("The clipboard holds no PNG, JPEG or TIFF image to paste.", "error");
  } catch (error) {
    report(`Couldn't read the clipboard: ${reason(error)}`, "error");
  }
}

/** The pasted bytes become an image of the document (as a plain paste makes), then a Paste step of the target reads it. */
async function pasteBytesInto(doc: PlotDocument, target: ProjectImage, roi: Roi, bytes: Uint8Array, type: string): Promise<string> {
  const extension = type === "image/jpeg" ? "jpg" : type === "image/tiff" ? "tif" : "png";
  const [pasted] = await addImages(doc, [{ path: null, file: `Pasted.${extension}`, bytes, embed: true }], false);
  if (!pasted) return "The pasted image could not be read.";
  doc.selection = new Set([target.id]);
  const region = JSON.parse(JSON.stringify(roi)) as Roi;
  addStep("paste", { imageId: pasted.id, region } as Partial<Step>);
  return `Pasted ${pasted.name} into ${roi.name} of ${target.name} as a step; ${target.name}'s original is unchanged.`;
}

// =====================================================================================================================
// TOOLS                                                                                              @anchor main.tools
// =====================================================================================================================

function setTool(tool: Tool): void {
  if (tool === "select") toolModes.neutral();
  else if (isPlotTool(tool)) toolModes.activate(tool, "Place", `a ${PLOT_KIND_NAMES[tool.slice(5) as PlotKind].toLowerCase()} plot`);
  else if (tool === "crop") toolModes.activate(tool, "Draw", CROP_MODE_OBJECT);
  else if (tool === "pick") eyedropper.activate();
  else if (tool === "arrow") toolModes.activate(toolbarId(tool), "Draw", "an arrow");
  else if (tool === "text") toolModes.activate(toolbarId(tool), "Place", "a text");
  else toolModes.activate(toolbarId(tool), "Draw", ROI_MODE_OBJECTS[tool]);
}

/** A Crop step from a drag on an image: the image becomes the only selection, then the step is added to it. */
function addCrop(imageId: string, box: CropBox): string {
  const doc = active!;
  doc.selection = new Set([imageId]);
  return addStep("crop", box);
}

// =====================================================================================================================
// EXPORT AND COPY                                                                          @anchor main.export-and-copy
// =====================================================================================================================

/** The selected images that can be shown, in document order; exports and copies are made from their results. */
function exportable(doc: PlotDocument | null = active): ProjectImage[] {
  return doc ? doc.selectedImages().filter((image) => doc.ready(image.id)) : [];
}

/** Whether File › Export… has something to write: a shown image or a plot is selected. */
const canExport = (doc: PlotDocument | null): boolean => exportable(doc).length > 0 || !!doc?.project.plots.some((plot) => doc.selection.has(plot.id));

/**
 * The shell's export host for a document: PlotForge's formats, the overwrite choice, and the document's linked images,
 * which are never written. `exportFiles` uses the desktop bridge, or downloads in the browser preview.
 */
function exportHost(doc: PlotDocument, overwrite: OverwriteChoice): ExportHost {
  return {
    bridge: desktop, formats: EXPORT_FORMAT_LIST, overwrite, folderTitle: "Export images to a folder",
    protectedPaths: () => doc.project.images.flatMap((image) => (image.path ? [image.path] : [])),
  };
}

/**
 * File › Export image…: the result of each selected image's enabled steps, as a new file in the export options' format.
 * PNG without overlays is lossless at the image's own depth; JPEG, and any picture with overlays, is 8-bit RGB. The
 * shell's `exportFiles` takes it from there: one image through the export dialog (which asks before replacing a file),
 * several into a chosen folder, where the overwrite choice decides (IMAGE-ANALYSIS.md, Export). Originals are never
 * written. `withWindow` (Export with options…) opens the shell's export window first, whose preview is the bytes that are written, its options
 * read again at each preview and once it is accepted. Returns the result sentence, or null when cancelled.
 */
async function exportSelection(imageChange: Partial<ExportOptions> = {}, plotChange: Partial<FigureOptions> = {}, withWindow = false): Promise<string | null> {
  const doc = active;
  const images = exportable(doc);
  if (doc && !images.length && doc.project.plots.some((plot) => doc.selection.has(plot.id))) return exportPlots(doc, plotChange, withWindow);
  if (!doc || !images.length) return "Select images or plots to export.";
  // The format and JPEG quality are the document's (its export window over Settings › Export); the rest PlotForge's own.
  const optionsNow = (): ExportOptions => {
    const file = imageFigure(doc).value();
    return { ...exportOptionsOf(doc), format: file.format === "jpeg" ? "jpeg" : "png", jpegQuality: file.quality, ...imageChange };
  };
  const bytesOf = (image: ProjectImage) => {
    const options = optionsNow(), ready = doc.ready(image.id)!;
    if (options.format === "png" && !options.includeOverlays && options.scaleBar === "none") return exportPng(ready.working);
    const overlays = options.includeOverlays ? { masks: doc.overlays(image.id), rois: image.rois, annotations: image.annotations ?? [], palette: chosenPalette() } : null;
    const bar = options.scaleBar === "none" ? null : scaleBarOf(doc, image, ready.working.widthPx, options, options.scaleBar);
    return exportPicture(ready.working, options.format, options.jpegQuality, overlays, bar);
  };
  const exportWindow: ExportWindow = {
    title: images.length === 1 ? "Export image" : "Export images",
    sections: () => imageExportSections({
      figure: imageFigure(doc), options: () => exportOptionsOf(doc), defaults: BUILT_IN_EXPORT, change: (key, value) => changeExportOption(doc, key, value), unit: imageScale(doc, images[0]).unit,
    }),
    subscribe: onExportChange,
    preview: (index) => { const image = images[index], { working } = doc.ready(image.id)!; return imagePreview(() => bytesOf(image), optionsNow().format, working.widthPx, working.heightPx); },
  };
  const host: ExportHost = { ...exportHost(doc, optionsNow().overwrite), ...(withWindow ? { window: exportWindow } : {}) };
  let result: Awaited<ReturnType<typeof exportFiles>>;
  try {
    result = await exportFiles(host, () => images.map((image) => ({ name: image.name, format: EXPORT_FORMATS[optionsNow().format], bytes: () => busy(async () => bytesOf(image)) })));
  } finally { previewUrls.close(); }
  if (!result) return null;
  if (optionsNow().format === "jpeg") report(`JPEG is lossy: the exported values differ from the image's, and 16 bits become 8. Use PNG for measurement.`, "warning", doc);
  if (!desktop) return images.length === 1 ? `Downloaded ${result.written[0]}.` : `Downloaded ${images.length} files.`;
  return images.length === 1 ? `Exported ${images[0].name} to ${basename(result.written[0])}.` : `Exported ${images.length} images to ${basename(dirname(result.written[0]))}.`;
}

/**
 * Edit › Copy: the selected text where there is some; chosen worksheet cells as text; otherwise the selected objects
 * (images, worksheets, plots), to paste in this document or another. Copy as image puts a picture on the clipboard.
 */
async function copy(): Promise<void> {
  const text = window.getSelection()?.toString() ?? "";
  // Chosen cells of a worksheet are copied as text, as a spreadsheet copies them.
  if (!typing() && !text && cellsChosen()) { await copyCells(); return; }
  const doc = active;
  if (typing() || text || !doc?.selection.size) { document.execCommand("copy"); return; }
  const said = await copyObjects(doc);
  if (said) report(said, "info");
}

/**
 * Export the selected plots with the document's options, `change` apart, for this export only, through the shell's
 * export template (`exportFigures`): an SVG drawing, or a PNG or JPEG drawn at the resolution, so a plot is never a
 * scaled bitmap. `withWindow` (Export with options…) opens the export window first, previewing what is written. With
 * one plot, the empty Title field shows that plot's own title; a typed title is for that export only.
 */
async function exportPlots(doc: PlotDocument, change: Partial<FigureOptions> = {}, withWindow = false): Promise<string | null> {
  const plots = doc.project.plots.filter((plot) => doc.selection.has(plot.id));
  plotExportTitle = "";
  plotExportShowTitle = change.showTitle ?? null;
  const figure = plotFigure(doc);
  // Show title starts as the plots' own (on while any shows its title); each plot then draws its own unless the
  // window's Show title is changed, which is for this export only.
  const showTitle = (plot: ProjectPlot | null) => plotExportShowTitle ?? (plot ? exportShowsTitle(plot) : plots.some(exportShowsTitle));
  const figures: FigureExport = {
    title: plots.length === 1 ? "Export plot" : "Export plots", alt: "The plot", count: plots.length,
    formats: PLOT_EXPORT_FORMATS.map((format) => EXPORT_FORMATS[format as PlotExportFormat]),
    options: {
      ...figure, key: "plot", ...(plots.length === 1 && exportTitleOf(plots[0]) ? { defaultTitle: () => exportTitleOf(plots[0]) } : {}),
      value: () => ({ ...figure.value(), ...change, title: plotExportTitle, showTitle: showTitle(null) }),
      set: ({ title, showTitle: shown, ...next }) => {
        if (title !== undefined) plotExportTitle = title;
        if (shown !== undefined) plotExportShowTitle = shown;
        if (Object.keys(next).length) figure.set(next);
      },
    },
    name: (index) => plots[index].name,
    draw: (index, options) => plotExportFigure(plots[index], doc.plotSources(), { ...options, showTitle: showTitle(plots[index]) }),
  };
  try {
    return await exportFigures(exportHost(doc, exportOptionsOf(doc).overwrite), figures, { window: withWindow });
  } finally { previewUrls.close(); }
}

/** File › Export… writes with the document's options; Export with options… and the inspector's Export… (`withWindow`) choose them first. */
function runExport(withWindow = false): void {
  void exportSelection(undefined, undefined, withWindow).then((result) => { if (result) report(result, result.startsWith("Select") ? "error" : "info"); })
    .catch((error) => report(`Couldn't export: ${reason(error)}`, "error"));
}

// =====================================================================================================================
// CALIBRATION                                                                                  @anchor main.calibration
// =====================================================================================================================

/** The scale of an image's result: its calibration in effect, with the quarter turns of its steps. */
function imageScale(doc: PlotDocument, image: ProjectImage): Scale {
  return scaleAfterSteps(scaleOf(resolveCalibration(image.calibration, doc.project.calibration, settings.appCalibration).calibration), image.steps);
}

/** Set the selected image's own calibration, or the document's default, as one undoable edit. */
function setCalibration(target: "image" | "document", next: ImageCalibration, write: WriteNumber = String): string | null {
  const image = stepImage();
  if (!active || (target === "image" && !image)) return null;
  editActive((doc) => {
    if (target === "document") doc.project.calibration = next === "pixels" ? null : next;
    else doc.image(image!.id)!.calibration = next;
  });
  if (target === "document") return active.project.calibration ? `The document's default calibration is ${calibrationSummary(active.project.calibration, write)}.` : "Images that follow the document's default are measured in pixels.";
  return next === null ? `${image!.name} follows the document's default calibration.` : next === "pixels" ? `${image!.name} is measured in pixels.` : `${image!.name} is calibrated: ${calibrationSummary(next, write)}.`;
}

/** The shell's record of text typed in a field since it gained the focus (`createTextInputState`). */
const textInput = createTextInputState();
/** A text field has the focus: the clipboard and Select all act on its text. */
const typing = () => textInput.isTextEntry(document.activeElement);

/**
 * Edit › Undo and Redo on the document. The shell routes Cmd+Z and the menu items (`routeUndo`): a focused field undoes
 * its own typing, and only the rest reaches `edit.undo` and `edit.redo` here.
 */
function undoDocument(redo: boolean): void {
  if (active && (redo ? active.redo() : active.undo())) app.edited(active);
}

function selectAll(): void {
  if (typing()) { (document.activeElement as HTMLInputElement).select(); return; }
  if ($("terminal-pane").contains(document.activeElement)) { app.terminal.selectAll(); return; }
  if (!active) return;
  // With a series or point of a plot chosen, Select All chooses every point of that series.
  if (workspace.selectAllPoints()) { refreshStatus(); return; }
  active.selection = new Set(active.objects().map((object) => object.id));
  refresh();
}

type Arrangement = "bringForward" | "sendBackward" | "bringToFront" | "sendToBack";
/**
 * Arrange (Cmd+] and Cmd+[, with Shift to the front or back): the selected objects move up or down the drawing order
 * among their own kind, as one undoable edit; images are drawn first, then worksheets, then plots.
 */
function arrange(how: Arrangement): void {
  const doc = active;
  if (!doc?.selection.size) return;
  const move = <T extends { id: string }>(list: T[]): T[] => {
    const chosen = (item: T) => doc.selection.has(item.id);
    if (how === "bringToFront") return [...list.filter((item) => !chosen(item)), ...list.filter(chosen)];
    if (how === "sendToBack") return [...list.filter(chosen), ...list.filter((item) => !chosen(item))];
    const out = [...list], up = how === "bringForward";
    const order = up ? [...out.keys()].reverse() : [...out.keys()];
    for (const i of order) {
      const j = up ? i + 1 : i - 1;
      if (j < 0 || j >= out.length || !chosen(out[i]) || chosen(out[j])) continue;
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  editActive((current) => { current.project.images = move(current.project.images); current.project.data = move(current.project.data); current.project.plots = move(current.project.plots); });
}

// =====================================================================================================================
// MESSAGES AND STATUS                                                                  @anchor main.messages-and-status
// =====================================================================================================================

/**
 * How a sentence writes its numbers. One made for both places takes it: `numberText` (the format chosen in Settings) for
 * Messages, and `String` for the Terminal, which keeps the decimal point.
 */
type WriteNumber = (value: number | string) => string;

function report(text: string, kind: "info" | "error" | "warning", doc: PlotDocument | null = active): void {
  logOf(doc).add(kind as MessageKind, text);
  if (doc === active) { if (kind === "info") hint = text; updatePointDetails(); startHintTimer(); refreshMenus(); }
}
const reason = (error: unknown) => (error instanceof Error ? error.message : String(error)).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");

/** The pixel under the pointer, in the result of its image's steps; session only. */
let pointer: { image: ProjectImage; pixel: PixelValue } | null = null;

/**
 * The readout of a pixel: its coordinates, their real position when the image is calibrated (the pixel's top-left
 * corner from the image's top-left), and its grey value or its red, green and blue.
 */
const pixelValueText = (pixel: PixelValue): string =>
  pixel.values.length === 1 ? `Grey ${pixel.values[0]}` : `R ${pixel.values[0]} G ${pixel.values[1]} B ${pixel.values[2]}`;

/** The pixel as the Terminal writes it. */
function pixelReadout(pixel: PixelValue, scale: Scale | null): string[] {
  const at = scale && scale.unit !== "px" ? positionOf(pixel.x, pixel.y, scale) : null;
  return [
    `${pixel.x}, ${pixel.y} px`, ...(at ? [`${formatMeasure(at[0])}, ${formatMeasure(at[1])} ${scale!.unit}`] : []),
    pixelValueText(pixel),
  ];
}
/** The status bar's places: the shell writes their words, order and number format. */
function statusPlaces(doc: PlotDocument): StatusPlaces {
  const scale = pointer ? imageScale(doc, pointer.image) : null;
  const pixel = pointer?.pixel;
  const at = pixel && scale && scale.unit !== "px" ? positionOf(pixel.x, pixel.y, scale) : null;
  return {
    position: pixel ? { x: pixel.x, y: pixel.y, unit: "px", ...(at ? { scaled: { x: formatMeasure(at[0]), y: formatMeasure(at[1]), unit: scale!.unit } } : {}) } : null,
    selection: doc.selection.size || null,
    value: pixel ? pixelValueText(pixel) : null,
    grid: doc.project.grid.snap ? doc.project.grid.spacing : null,
    zoom: workspace.zoomPercent(),
  };
}

let hint: string | null = null;
let hintTimer = 0;
const HINT_MS = 4000;
/** A chosen point is described in the status bar while the pointer is on no other point. */
function updatePointDetails(): void {
  if (ready && !pointHovering) pointDetails.show(chosenPointLines());
}
/** A hint leaves the status bar after a while. */
function startHintTimer(): void {
  if (!hint) return;
  clearTimeout(hintTimer);
  hintTimer = window.setTimeout(() => { hint = null; refreshStatus(); }, HINT_MS);
}
/** The status bar's own part: the readouts, the hint, and the detail that names what is selected. */
function statusState() {
  const doc = active;
  if (!ready) return {};
  const selected = doc?.selection.size ?? 0;
  const one = selected === 1 ? doc!.selectedObjects()[0] : undefined;
  const cells = one && doc!.selectedColumn?.id === one.id && !selectionEmpty(doc!.selectedColumn.cells) ? ` ${selectionText(doc!.selectedColumn.cells, columnLetters)}` : "";
  // A chosen part of the selected plot follows its name: "Plot 1 › Series 2".
  const part = doc?.selectedPart(), plot = doc?.selectedPlot(), notes = doc?.selectedAnnotations();
  const partText = part && plot && part.kind !== "plot" ? ` › ${partName(part, plot.series, plot.annotations, plot.areas)}` : notes ? ` › ${partName({ kind: "annotation", ids: notes.ids }, [], notes.owner.annotations)}` : "";
  const detail = !doc ? "" : selected === 1 ? `${one?.name ?? doc.name}${cells}${partText}` : doc.name;
  return {
    summary: "", detail, hint,
    readouts: doc ? statusPlaces(doc) : {},
  };
}
function refreshStatus(): void {
  if (!ready) return;
  updatePointDetails();
  startHintTimer();
  app.refreshStatus();
}

// =====================================================================================================================
// MENUS AND ACTIONS                                                                      @anchor main.menus-and-actions
// =====================================================================================================================

const nativeAppMenu = !!desktop && mac;
function menuState(): MenuState {
  const doc = active, image = stepImage(doc), step = currentStep(doc);
  return {
    hasDocument: !!doc, canUndo: !!doc?.canUndo, canRedo: !!doc?.canRedo, hasSelection: !!doc?.selection.size, snap: doc?.project.grid.snap ?? false,
    canAddStep: !!image && !!doc?.ready(image.id), canRepeat: !!lastAdded,
    tool: workspace.currentTool, hasRoi: !!doc?.currentRoi(), threshold: thresholdChoice(doc), showMask,
    colourThreshold: !!image && doc?.ready(image.id)?.working.channels === 3, showScaleBar,
    phases: image ? stepPhases(image.steps).length : 0, hasThresholdStep: !!image && !!thresholdStep(image.steps), maskDisplay: image?.maskDisplay ?? "colours",
    canCopyImage: doc?.selection.size === 1 && (!!doc.selectedPlot() || exportable(doc).length === 1),
    canPasteInto: !!doc?.currentRoi() && doc.currentRoi()!.roi.type !== "line" && !!doc.ready(doc.currentRoi()!.image.id),
    canMeasure: !!image && !!doc?.ready(image.id), hasResults: !!doc?.project.results.length,
    canPlot: !!doc,
    canExport: canExport(doc),
    step: image && step ? { enabled: step.enabled, first: image.steps[0] === step, last: image.steps.at(-1) === step } : null,
    showInspector: settings.showInspector, showBottomPanel: settings.showBottomPanel, appearance: settings.appearance, autosave: settings.autosave,
    nativeAppMenu, desktop: !!desktop, mac,
  };
}

/** Snap to grid is a document option: saved and marking the document dirty, outside Undo. */
function setSnap(on: boolean): void {
  if (!active?.setOption((project) => { project.grid.snap = on; })) return;
  app.edited(active);
}

/** PlotForge's own menu and toolbar actions; false leaves the id to the frame. */
function run(picked: string): boolean {
  const id = TOOL_RUNS[picked] ?? picked;
  if (id === "file.export") runExport();
  else if (id === "file.exportOptions") runExport(true);
  else if (id === "file.export-results") runExportResults();
  else if (id === "file.export-xy") runExportCoordinates();
  else if (id === "document.measure") report(measureSelection(), "info");
  else if (id.startsWith("document.plot.")) { const result = insertPlot(id.slice(14) as PlotKind); report(result.text, result.ok ? "info" : "error"); }
  else if (id === "document.results.clear") { const result = clearResults(); if (result) report(result, "info"); }
  else if (id === "edit.copy") void copy();
  else if (id.startsWith("document.tool.") && active) setTool(id.slice(14) as Tool);
  else if (id === "document.threshold.pick") pickColour();
  else if (id === "document.phase.add") report(addPhase(undefined, numberText), "info");
  else if (id === "document.phase.remove" && active && stepImage()) { const phase = active.phase(stepImage()!); if (phase) report(removePhase(phase.id), "info"); }
  else if (id.startsWith("document.show.")) setMaskDisplay(MASK_DISPLAYS.find((mode) => menuWord(mode) === id.slice(14))!);
  else if (id.startsWith("document.threshold.") && active) {
    const image = stepImage(), working = image ? active.ready(image.id)?.working : null;
    // "default" starts the image's threshold mode in effect; the others name their method.
    const choice = id.slice(19) === "default" && image ? imageSettingsOf(image).thresholdMode : (["none", "manual", ...THRESHOLD_METHODS, "colour"] as const).find((item) => menuWord(item) === id.slice(19))!;
    if (image && working) { const result = setThreshold(startThreshold(choice, active.phase(image)?.threshold ?? null, active.mask(image.id), working.bitDepth === 16 ? 65535 : 255), numberText); if (result) report(result, "info"); }
  }
  else if (id === "view.mask") { showMask = !showMask; refresh(); }
  else if (id === "view.scale-bar") { showScaleBar = !showScaleBar; refresh(); }
  else if (id === "edit.paste-into") void pasteIntoSelection();
  else if (id === "document.label.add") report(addLabel(), "info");
  else if (id === "document.roi.crop" && active?.currentRoi()) report(cropToRegion(active.currentRoi()!.roi.id, numberText), "info");
  else if (id === "document.roi.hull" && active?.currentRoi()) report(regionHull(active.currentRoi()!.roi.id), "info");
  else if ((id === "document.roi.fill" || id === "document.roi.clear") && active?.currentRoi()) report(fillRegion(active.currentRoi()!.roi.id, id === "document.roi.clear"), "info");
  else if (id === "document.roi.remove" && active?.currentRoi()) { const { image, roi } = active.currentRoi()!; report(removeRoi(image.id, roi.id), "info"); }
  else if (id === "edit.undo") undoDocument(false);
  else if (id === "edit.redo") undoDocument(true);
  else if (id === "edit.cut") void cut();
  else if (id === "edit.paste") { if (typing()) document.execCommand("paste"); else void pasteFromClipboard(); }
  else if (id === "edit.duplicate") duplicateImages();
  else if (id === "edit.copy-image") void copyAsImage();
  else if (id === "edit.deselect") { if (active?.selection.size) { active.selection = new Set(); active.plotPart = null; refresh(); } }
  else if (id.startsWith("arrange.")) arrange(id.slice(8) as Arrangement);
  else if (id === "edit.delete" && active?.selection.size) deleteChosen(active);
  else if (id === "edit.selectAll") selectAll();
  else if (id === "view.zoomIn") workspace.zoomBy(ZOOM_STEP);
  else if (id === "view.zoomOut") workspace.zoomBy(1 / ZOOM_STEP);
  else if (id === "view.fit") workspace.fit();
  else if (id === "view.actualSize") workspace.actualSize();
  else if (id === "view.snap" && active) setSnap(!active.project.grid.snap);
  else if (id.startsWith("document.step.")) { const result = stepAction(id); if (result) report(result, "info"); }
  else return false;
  return true;
}

// =====================================================================================================================
// TOOLS ON THE TOOLBAR                                                                @anchor main.tools-on-the-toolbar
// =====================================================================================================================

/** A tool button of PlotForge's own: one click runs it, or (`mode`) it becomes the tool in use. */
const ownTool = (id: string, label: string, icon: string, shortcut: string | null, use: "mode" | "action" = "action"): ToolButtonOptions =>
  ({ id, label, icon, iconWidth: null, shortcut, disabled: false, use, active: false });
const rotateItem = ADD_STEP_ITEMS.find((item) => item.id === "rotate-cw")!;
/** The toolbar's id of a work-surface tool: Select and Crop are the shell's, a region or plot tool is in its family. */
const toolbarId = (tool: Tool): string => (tool === "select" ? "pointer" : tool === "pick" ? EYEDROPPER_ID : tool === "crop" || isPlotTool(tool) ? tool : tool === "arrow" || tool === "text" ? `annotation-${tool}` : `roi-${tool}`);
/** The work-surface tool a toolbar id stands for; null for an action. */
const toolOf = (id: string | null): Tool | null =>
  (id === null || id === "pointer" ? "select" : id === EYEDROPPER_ID ? "pick" : id === "crop" || isPlotTool(id) ? id as Tool : id.startsWith("roi-") ? id.slice(4) as RoiType : id.startsWith("annotation-") ? id.slice(11) as Tool : null);
/** The shell's default tools, as the menu actions they run (its view tools send theirs, `TOOL_ACTIONS`). */
const TOOL_RUNS: Record<string, string> = { undo: "edit.undo", redo: "edit.redo", cut: "edit.cut", copy: "edit.copy", paste: "edit.paste", duplicate: "edit.duplicate", delete: "edit.delete" };
/**
 * PlotForge's own groups on the shell's toolbar (after history, clipboard, view, then Select, Crop, Duplicate and
 * Delete): the Region and Plot families (as Excel's Insert › Chart, the kind chosen places its plot where the work
 * surface is clicked), Rotate (a step on the selected image), then Import and Export. Each has a bare key (the Tool tier).
 */
const TOOLBAR: Partial<Pick<ToolbarOptions, "groups" | "search" | "onToolChange" | "workspaceTools">> = {
  workspaceTools: { crop: true, duplicate: true, delete: true }, search: null,
  onToolChange: (id) => { const tool = toolOf(id); if (tool) setTool(tool); },
  groups: [
    [
      { type: "group", id: "document.tool.region", label: "Region", tools: ROI_TOOLS.map((tool) => ownTool(`roi-${tool.type}`, ROI_LABELS[tool.type], tool.icon, tool.key, "mode")) },
      { type: "group", id: "document.tool.annotation", label: "Annotation", tools: ANNOTATION_TOOLS.map((tool) => ownTool(`annotation-${tool.type}`, tool.label, tool.icon, tool.key, "mode")) },
      { type: "group", id: "document.tool.plot", label: "Plot", tools: PLOT_KINDS.map((kind) => ownTool(`plot-${kind}`, PLOT_KIND_NAMES[kind], PLOT_KIND_ICONS[kind], PLOT_TOOL_KEYS[kind], "mode")) },
    ],
    [{ type: "tool", ...ownTool("document.step.add.rotate-cw", rotateItem.label, UI_ICONS.rotate, null) }],
    [{ type: "tool", ...ownTool("file.import", "Import…", UI_ICONS.import, IMPORT_KEY) }, { type: "tool", ...ownTool("file.export", "Export…", UI_ICONS.export, EXPORT_KEY) }],
  ],
};
/** The tool in use, one at a time (forge-shell tool-modes) with its mode label; the eyedropper has no button of its own. */
const toolModes = createToolModes({
  setActive: (id, on) => { if (id !== EYEDROPPER_ID) app.toolbar.setActive(id, on); else if (on && app.toolbar.active) app.toolbar.setActive(app.toolbar.active, false); },
  setMode: (label) => app.toolbar.setMode(label),
}, (id) => {
  workspace.setTool(toolOf(id) ?? "select");
  refreshMenus();
});
/** Whether the pointer is on a point; while it is, the status bar describes that point rather than the chosen one. */
let pointHovering = false;
/** The chosen point's lines, when one point of the selected plot is chosen; null otherwise. */
function chosenPointLines(): string[] | null {
  const doc = active, plot = doc?.selectedPlot(), part = doc?.selectedPart();
  return doc && plot && part?.kind === "point" ? pointLines(pointInfo(plot, part.series, part.index, doc.plotSources())) : null;
}
const RESULT_ACTIONS: readonly PaneAction[] = [
  { id: "export", label: "Export CSV…", tip: "Write the results table as a CSV file.", run: () => runExportResults() },
  { id: "clear", label: "Clear", tip: "Remove every row of the results table.", run: () => { const result = clearResults(); if (result) report(result, "info"); } },
];
/** The document's fits, computed from their series' cells as they are now. */
function currentFits(): FitEntry[] {
  return active ? documentFits(active.project.plots, active.plotSources()) : [];
}
/** Choose a fit's series on its plot, as a click on the series would. */
function chooseFit(entry: FitEntry): void {
  const doc = active;
  if (!doc) return;
  makeCurrentFit(entry.series.id, entry.fit.id);
  doc.selection = new Set([entry.plot.id]);
  doc.plotPart = { plotId: entry.plot.id, part: { kind: "fit", of: entry.series.id, fit: entry.fit.id } };
  refresh();
  workspace.reveal();
}
/** Change one fit of a series; null removes it. */
function editFit(plotId: string, seriesId: string, fitId: string, change: (fit: SeriesFit) => SeriesFit | null): void {
  editPlot(plotId, (plot) => {
    const series = plot.series.find((item) => item.id === seriesId);
    if (series) series.fits = series.fits.flatMap((fit) => { if (fit.id !== fitId) return [fit]; const next = change(fit); return next ? [next] : []; });
  });
}
/** A fit id no fit of the series has. */
function freeFitId(series: { id: string; fits: readonly SeriesFit[] }): string {
  for (let n = series.fits.length + 1; ; n++) { const id = `${series.id}-fit-${n}`; if (!series.fits.some((fit) => fit.id === id)) return id; }
}
/**
 * Add a fit of a model to a series, make it the series' current fit, choose the series and show its Fitting group in
 * the inspector (owner, 2026-11-19: right-click Add fit leads there). Returns the new fit's id.
 */
function addFit(plotId: string, seriesId: string, kind: FitKind): string | null {
  let id: string | null = null;
  editPlot(plotId, (plot) => {
    const series = plot.series.find((item) => item.id === seriesId);
    if (!series) return;
    id = freeFitId(series);
    series.fits = [...series.fits, newFit(kind, id)];
  });
  const doc = active;
  if (!doc || !id) return id;
  makeCurrentFit(seriesId, id);
  doc.selection = new Set([plotId]);
  // The new fit is chosen: the inspector shows its Properties.
  doc.plotPart = { plotId, part: { kind: "fit", of: seriesId, fit: id } };
  refresh();
  inspector.revealPart(doc);
  return id;
}
/** `name` and the Document section's Name: only an unsaved document is renamed; the name is the one its first Save offers. */
function renameDocument(name: string): string {
  if (!active) return "Open or create a document first.";
  if (active.path) return "A saved document keeps the name of its file.";
  const problem = validateName(name);
  if (problem) return problem;
  active.name = name;
  suggestedNames.set(active, name.toLowerCase().endsWith(`.${EXT}`) ? name : `${name}.${EXT}`);
  refresh();
  return `Renamed the document to ${name}.`;
}

/** `image move` and the Placement fields: an image's top-left corner on the work surface, in pixels, as one undoable edit. */
function moveImage(id: string, x: number, y: number): void {
  editActive((doc) => { const image = doc.image(id); if (image) { image.x = x; image.y = y; } });
}

/** `image turn` and the Angle field: how far an image is turned on the work surface, in degrees clockwise, as one undoable edit. */
function turnImage(id: string, degrees: number): void {
  editActive((doc) => { const image = doc.image(id); if (!image) return; const angle = normalAngle(degrees); if (angle) image.angle = angle; else delete image.angle; });
}

/** The Console's Measure and Charts panes show the selection: they follow it each time the frame draws. */
function renderPanes(): void {
  chartsPane.render();
  measurePane.render();
}

/** Bring every view up to date with the documents, the active one and its selection. */
function refresh(): void {
  if (ready) app.refresh();
}

/** Set while the frame draws only its own parts again, so PlotForge's views are left as they are. */
let frameOnly = false;
/** Draw the menus, toolbar, tabs, Messages and status bar again, without the work surface or the inspector. */
function refreshMenus(): void {
  if (!ready) return;
  refreshTools();
  const before = frameOnly;
  frameOnly = true;
  try { app.refresh(); } finally { frameOnly = before; }
}

/** The frame shows a document, or the welcome screen (createApp's `documents.show`, at every change of tab and refresh). */
function showDocument(doc: PlotDocument | null): void {
  if (!ready) return;
  documents.splice(0, documents.length, ...app.documents());
  if (doc !== active) { active = doc; app.selectPane("terminal"); }
  if (frameOnly) return;
  if (active) reportStepProblems(active);
  renderPanes();
  resultsPanel.render();
  if (active) void syncTables(active);
  workspace.draw();
  refreshTools();
  updatePointDetails();
  startHintTimer();
}

// =====================================================================================================================
// TERMINAL                                                                                        @anchor main.terminal
// =====================================================================================================================

const welcome = () => documents.length === 0;


function imageInfo(doc: PlotDocument, image: ProjectImage): ConsoleResult {
  const state = doc.images.get(image.id)?.kind;
  const rows: [string, string][] = [
    ["Name", image.name], ["File", image.path ?? image.file], ["Status", state === "missing" ? "Missing" : state === "unreadable" ? "Unreadable" : image.embedded ? "Inside the document" : "Linked, read-only"],
    ["Format", FORMAT_LABELS[image.source.format]], ["Pixels", `${image.source.widthPx} × ${image.source.heightPx}`], ["Bit depth", `${image.source.bitDepth} bit`],
    ["Colour", COLOUR_LABELS[image.source.colour]], ["File size", fileSize(image.source.bytes)], ["Position", `${image.x} px, ${image.y} px`],
  ];
  return { lines: rows.map(([label, comment]) => ({ type: "entry" as const, label, comment })) };
}

// =====================================================================================================================
// TERMINAL: STEPS AND PIXELS                                                     @anchor main.terminal-steps-and-pixels
// =====================================================================================================================

/** `step add` with bad values: its forms, in the layout of a usage error. */
function stepAddUsage(): ConsoleResult {
  return { lines: ["Invalid arguments. Usage:", ...STEP_ADD_FORMS.map(([label, comment]) => ({ type: "usage" as const, depth: 1 as const, label: `step add ${label}`, comment })), "Type help step add for details."] };
}

const ANGLES: Record<string, 1 | 2 | 3> = { 90: 1, 180: 2, 270: 3 };
const whole = (text: string | undefined) => (text !== undefined && /^\d+$/.test(text) ? Number(text) : NaN);
/** A whole number that may be negative, such as a canvas position. */
const signed = (text: string | undefined) => (text !== undefined && /^-?\d+$/.test(text) ? Number(text) : NaN);
const positive = (text: string | undefined) => (text !== undefined && /^\d*\.?\d+$/.test(text) && Number(text) > 0 ? Number(text) : NaN);

/** The parameters `step add <type> <values>` gives, or null when they do not fit the type. */
function addParameters(type: string, values: string[]): Partial<Step> | null {
  const n = values.length;
  if (type === "calculator") {
    const other = active?.project.images[whole(values[1]) - 1];
    return n === 2 && CALCULATOR_OPERATIONS.includes(values[0] as CalculatorOperation) && other ? { operation: values[0], imageId: other.id } as Partial<Step> : null;
  }
  if (type === "grey") return n === 0 ? {} : n === 1 && ["luminance", "red", "green", "blue", "mean"].includes(values[0]) ? { method: values[0] } as Partial<Step> : null;
  if (type === "threshold") return n === 0 ? {} : null;
  if (type === "mask") {
    const operation = values[0] as MaskOperationKind, iterations = n === 2 ? whole(values[1]) : 1;
    return (n === 1 || n === 2) && MASK_OPERATION_KINDS.includes(operation) && !maskOperationProblem({ kind: operation, iterations }) ? { operation, iterations } as Partial<Step> : null;
  }
  if (type === "8-bit") {
    if (n === 0) return {};
    const [low, high] = values.map(whole);
    return n === 2 && Number.isFinite(low) && Number.isFinite(high) ? { mapping: "range", low, high } as Partial<Step> : null;
  }
  if (type === "crop") {
    const [x, y, width, height] = values.map(whole);
    return n === 4 && [x, y, width, height].every(Number.isFinite) ? { x, y, width, height } as Partial<Step> : null;
  }
  if (type === "rotate") return n === 0 ? {} : n === 1 && ANGLES[values[0]] ? { quarterTurns: ANGLES[values[0]] } as Partial<Step> : null;
  if (type === "flip") return n === 0 ? {} : n === 1 && (values[0] === "horizontal" || values[0] === "vertical") ? { axis: values[0] } as Partial<Step> : null;
  if (type === "levels") {
    const [black, white] = values.map(whole), gamma = n === 3 ? positive(values[2]) : 1;
    return (n === 2 || n === 3) && Number.isFinite(black) && Number.isFinite(white) && Number.isFinite(gamma) ? { black, white, gamma } as Partial<Step> : null;
  }
  if (type === "invert") return n === 0 ? {} : null;
  if (type === "canvas") {
    // width height, then optionally x y, then optionally the background value.
    const read = values.map((text, i) => (i === 2 || i === 3 ? signed(text) : whole(text))), [width, height, x, y, value] = read;
    if (![2, 4, 5].includes(n) || !read.every(Number.isFinite)) return null;
    return { width, height, ...(n >= 4 ? { x, y } : {}), ...(n === 5 ? { value } : {}) } as Partial<Step>;
  }
  if (type === "translate") {
    const [x, y] = values.map(signed);
    return n === 2 && Number.isFinite(x) && Number.isFinite(y) ? { x, y } as Partial<Step> : null;
  }
  if (type === "math") {
    const [operation, text] = values;
    if (!MATH_OPERATIONS.includes(operation as MathOperation) || n > 2) return null;
    const value = text === undefined ? (operation === "log" ? 0 : NaN) : Number(text);
    return mathProblem(operation as MathOperation, value) ? null : { operation, value } as Partial<Step>;
  }
  if (type === "contrast") {
    const [method, text] = values;
    if (method === "equalize" && n === 1) return { method } as Partial<Step>;
    const saturated = text === undefined ? 0.35 : Number(text);
    return method === "normalize" && n <= 2 && saturated >= 0 && saturated < 100 ? { method, saturated } as Partial<Step> : null;
  }
  if (type === "filter") {
    const [kind, ...numbers] = values;
    if (!FILTER_KINDS.includes(kind as FilterKind)) return null;
    const filter = kind as FilterKind, read = numbers.map(Number);
    if (!read.every(Number.isFinite)) return null;
    if (filter === "convolve") return n === 1 ? { filter } as Partial<Step> : filterProblem(filter, { ...FILTER_DEFAULTS, kernel: read }) ? null : { filter, kernel: read } as Partial<Step>;
    const names = FILTER_VALUES[filter];
    if (read.length > names.length) return null;
    const change = { filter, ...Object.fromEntries(read.map((value, i) => [names[i], value])) } as Partial<Step>;
    return filterProblem(filter, { ...FILTER_DEFAULTS, ...change } as never) ? null : change;
  }
  return null;
}

/** One parameter of `step set`, or a sentence saying why it does not fit the step. */
function setParameter(step: Step, name: string, text: string): Partial<Step> | string {
  const names = STEP_PARAMETERS[step.type];
  if (!names.includes(name)) return names.length ? `${stepName(step)} has the parameters ${names.join(", ")}.` : `${stepName(step)} has no parameters.`;
  if (name === "method" && step.type === "grey") return addParameters("grey", [text]) ?? takesReply("the method", ["luminance", "red", "green", "blue", "mean"]);
  if (name === "mapping") return text === "minmax" || text === "range" ? { mapping: text } as Partial<Step> : takesReply("the mapping", ["minmax", "range"]);
  if (name === "angle") return ANGLES[text] ? { quarterTurns: ANGLES[text] } as Partial<Step> : takesReply("the angle", ["90", "180", "270"]);
  if (name === "axis") return text === "horizontal" || text === "vertical" ? { axis: text } as Partial<Step> : takesReply("the axis", ["horizontal", "vertical"]);
  if (name === "filter") return FILTER_KINDS.includes(text as FilterKind) ? { filter: text } as Partial<Step> : takesReply("the filter", FILTER_KINDS);
  if (name === "normalize") return text === "on" || text === "off" ? { normalize: text === "on" } as Partial<Step> : takesReply("normalize", ["on", "off"]);
  if (name === "operation" && step.type === "calculator") return CALCULATOR_OPERATIONS.includes(text as CalculatorOperation) ? { operation: text } as Partial<Step> : takesReply("the operation", CALCULATOR_OPERATIONS);
  if (name === "image") { const other = active?.project.images[whole(text) - 1]; return other ? { imageId: other.id } as Partial<Step> : "Give the image's number from image list."; }
  if (name === "operation" && step.type === "mask") return MASK_OPERATION_KINDS.includes(text as MaskOperationKind) ? { operation: text } as Partial<Step> : takesReply("the operation", MASK_OPERATION_KINDS);
  if (name === "operation") return MATH_OPERATIONS.includes(text as MathOperation) ? { operation: text } as Partial<Step> : takesReply("the operation", MATH_OPERATIONS);
  if (name === "count" && step.type === "mask") { const value = whole(text), problem = maskOperationProblem({ kind: step.operation, iterations: step.iterations, count: value }); return problem ?? { count: value === 1 ? undefined : value } as Partial<Step>; }
  if (name === "iterations" && step.type === "mask") { const value = whole(text), problem = maskOperationProblem({ kind: step.operation, iterations: value }); return problem ?? { iterations: value } as Partial<Step>; }
  if (name === "phase" && step.type === "mask") {
    if (text === "all") return { phase: undefined } as Partial<Step>;
    const phase = thresholdStep(stepImage()?.steps ?? [])?.phases[whole(text) - 1];
    return phase ? { phase: phase.id } as Partial<Step> : "Give a phase's number from phase list, or all.";
  }
  if (name === "method" && step.type === "contrast") return text === "normalize" || text === "equalize" ? { method: text } as Partial<Step> : takesReply("the method", ["normalize", "equalize"]);
  if (name === "value" || name === "saturated") {
    const value = Number(text);
    const problem = step.type === "math" ? mathProblem(step.operation, value)
      : step.type === "fill" ? (Number.isInteger(value) && value >= 0 ? null : "The fill value is a whole number from 0.")
      : value >= 0 && value < 100 ? null : "Saturated pixels are a percentage from 0 to below 100.";
    return text.trim() && Number.isFinite(value) && !problem ? { [name]: value } as Partial<Step> : problem ?? `The ${name} takes a number.`;
  }
  if (name === "radius" || name === "weight" || name === "threshold") {
    if (step.type === "filter" && !FILTER_VALUES[step.filter].includes(name)) return `${FILTER_LABELS[step.filter]} has no ${name}.`;
    const value = Number(text), problem = step.type === "filter" ? filterProblem(step.filter, { ...step, [name]: value }) : null;
    return text.trim() && Number.isFinite(value) && !problem ? { [name]: value } as Partial<Step> : problem ?? `The ${name} takes a number.`;
  }
  if (name === "gamma") { const value = positive(text); return Number.isFinite(value) ? { gamma: value } as Partial<Step> : "Gamma takes a number above 0."; }
  // A canvas's position may be negative, which cuts the image's left or top side off.
  const value = step.type === "canvas" && (name === "x" || name === "y") ? signed(text) : whole(text);
  return Number.isFinite(value) ? { [name]: value } as Partial<Step> : `The ${name} takes a whole number.`;
}

/** `step <subcommand>`: the image's steps listed, added or repeated, or one numbered step changed. */
function stepCommand(doc: PlotDocument, rest: string[]): ConsoleResult {
  const image = stepImage(doc);
  if (!image) return { lines: ["Select one image first."] };
  const [sub, ...values] = rest;
  if (sub === "repeat") return { lines: [repeatLastStep() ?? (lastAdded ? notShown(image) : "No step has been added yet.")] };
  if (sub === "add") return stepAdd(doc, image, values[0], values.slice(1));
  let step: Step;
  try { step = numberedItem(image.steps, values[0], "step"); } catch (error) { return { lines: [reason(error)] }; }
  return { lines: [NUMBERED_STEP_COMMANDS[sub as keyof typeof NUMBERED_STEP_COMMANDS]({ doc, image, step, sub, values: values.slice(1) })] };
}

const notShown = (image: ProjectImage) => `${image.name} is not shown, so steps cannot be added to it.`;
const summaryOf = (doc: PlotDocument, image: ProjectImage, step: Step) => stepSummary(step, (id) => doc.image(id)?.name ?? "a missing image", phaseNameIn(image.steps));


/** `step add <type> [<value>...]`; translate adds a canvas of the image's own size with the image moved. */
function stepAdd(doc: PlotDocument, image: ProjectImage, type: string, parameters: string[]): ConsoleResult {
  const change = addParameters(type, parameters);
  if (!change) return stepAddUsage();
  if (!doc.ready(image.id)) return { lines: [notShown(image)] };
  const problem = type === "calculator" ? readsBackProblem(doc, image, (change as { imageId: string }).imageId) : null;
  return { lines: [problem ?? addStep((type === "translate" ? "canvas" : type) as Step["type"], change)] };
}

/** The subcommands on one numbered step; `values` are the words after the step's number. The pattern of `step` admits no others. */
const NUMBERED_STEP_COMMANDS: Record<"on" | "off" | "move" | "set", (c: { doc: PlotDocument; image: ProjectImage; step: Step; sub: string; values: string[] }) => string> = {
  on: ({ step }) => (step.enabled ? `${stepName(step)} is already on.` : setStepEnabled(step.id, true)),
  off: ({ step }) => (!step.enabled ? `${stepName(step)} is already off.` : setStepEnabled(step.id, false)),
  move: ({ image, step, values }) => {
    const from = image.steps.indexOf(step), to = whole(values[0]) - 1;
    if (!(to >= 0 && to < image.steps.length)) return `Give a position from 1 to ${image.steps.length}.`;
    return to === from ? `${stepName(step)} is already step ${to + 1}.` : moveStep(from, to > from ? to + 1 : to);
  },
  set: ({ doc, image, step, values }) => {
    const change = setParameter(step, values[0], values[1]);
    if (typeof change === "string") return change;
    changeStep(step.id, change);
    return `${stepName(step)}: ${summaryOf(doc, image, image.steps.find((item) => item.id === step.id)!)}.`;
  },
};

/** `no enabled steps`, `1 enabled step`, `3 enabled steps`. */
function enabledSteps(image: ProjectImage): string {
  const n = image.steps.filter((step) => step.enabled).length;
  return n === 0 ? "no enabled steps" : `${n} enabled step${n === 1 ? "" : "s"}`;
}

function pixelCommand(doc: PlotDocument, x: number, y: number): ConsoleResult {
  const image = stepImage(doc);
  if (!image) return { lines: ["Select one image first."] };
  const ready = doc.ready(image.id);
  if (!ready) return { lines: [`${image.name} is not shown, so its pixels cannot be read.`] };
  const pixel = pixelAt(ready.working, x, y);
  if (!pixel) return { lines: [`The pixel ${x}, ${y} is outside ${image.name}, which is ${ready.working.widthPx} × ${ready.working.heightPx} px.`] };
  const depth = `${ready.working.bitDepth} bit, 0 to ${maxValue(ready.working.bitDepth)}`;
  return { lines: [pixelReadout(pixel, imageScale(doc, image)).join("   "), `${image.name} after ${enabledSteps(image)}; ${depth}.`] };
}

// =====================================================================================================================
// TERMINAL: RESULTS                                                                       @anchor main.terminal-results
// =====================================================================================================================

async function resultsCommand(doc: PlotDocument, rest: string[]): Promise<ConsoleResult> {
  const [sub, which] = rest;
  const rows = doc.project.results;
  if (!sub || sub === "list") {
    if (!rows.length) return { lines: ["No results. Measure an image to add rows."] };
    const columns = visibleColumns(rows);
    return { tables: [{ headers: ["", ...columns.map((column) => columnHeading(column, rows))], numbered: true, rows: rows.map((row, index) => [listNumber(index + 1), ...columns.map((column) => cellText(cellValue(row, column), effective(BUILT_IN_IMAGE, settings.imageSettings, {}).decimals))]) }] };
  }
  if (sub === "clear") return { lines: [clearResults() ?? "The results table is already empty."] };
  if (sub === "export") { try { return { lines: [await exportResults() ?? "Export cancelled."] }; } catch (error) { return { lines: [`Couldn't export the results: ${reason(error)}`] }; } }
  if (sub === "check") return { lines: checkResults(doc) };
  let row: ResultRow;
  try { row = numberedItem(rows, which, "row"); } catch (error) { return { lines: [reason(error)] }; }
  editActive((current) => { current.project.results = current.project.results.filter((item) => item.id !== row.id); });
  return { lines: [`Removed row ${which} (${row.imageName}, ${row.roi?.name ?? "whole image"}).`] };
}

// =====================================================================================================================
// TERMINAL: MEASUREMENT OPTIONS, LABELS, DENSITY STANDARDS             @anchor main.terminal-measurement-options-labels
// =====================================================================================================================

function phaseCommand(doc: PlotDocument, rest: string[]): ConsoleResult {
  const image = stepImage(doc);
  if (!image) return { lines: ["Select one image first."] };
  const [sub, ...values] = rest;
  if (sub === "add") {
    const added = addPhase();
    const name = values.join(" ").trim();
    const phase = doc.phase(image);
    if (name && phase && added.startsWith("Added")) return { lines: [changePhase(phase.id, { name }) ? `Added ${name} to ${image.name}.` : added] };
    return { lines: [added] };
  }
  if (sub === "show") { const mode = values[0] === "overunder" ? "overUnder" : values[0] as MaskDisplay; setMaskDisplay(mode); return { lines: [`${image.name} shows its phases as ${mode === "colours" ? "their colours" : mode === "bw" ? "black on white" : "Over/Under"}.`] }; }
  let phase: Phase;
  try { phase = numberedItem(stepPhases(image.steps), values[0], "phase"); } catch (error) { return { lines: [reason(error)] }; }
  return { lines: [changePhase(phase.id, { colour: values[1] as Phase["colour"] }) ?? ""] };
}

function measureOptionCommand(rest: string[]): ConsoleResult {
  const [sub, value] = rest, image = stepImage();
  if (sub === "limit") {
    if (!image) return { lines: ["Select one image first."] };
    if (!value) return { lines: [`Limit to threshold is ${imageSettingsOf(image).limitToThreshold ? "on" : "off"} for ${image.name}.`] };
    setImageSetting("limitToThreshold", value === "on");
    return { lines: [`Limit to threshold is ${value} for ${image.name}.`] };
  }
  const now = effective(BUILT_IN_IMAGE, settings.imageSettings, {}).decimals;
  if (!value) return { lines: [`The Results pane shows ${now === null ? "four significant digits" : `${now} decimal places`}. The CSV keeps every digit.`] };
  const next = value === "auto" ? null : Number(value);
  store.updateSettings({ imageSettings: setOverride(BUILT_IN_IMAGE, {}, settings.imageSettings, "decimals", next) });
  return { lines: [`The Results pane shows ${next === null ? "four significant digits" : `${next} decimal places`}.`] };
}

/** The texts on the selected image, which the Terminal's text verb numbers. */
const imageTexts = (): TextAnnotation[] => (stepImage()?.annotations ?? []).filter((item): item is TextAnnotation => item.kind === "text");

function labelCommand(doc: PlotDocument, rest: string[]): ConsoleResult {
  const image = stepImage(doc);
  if (!image) return { lines: ["Select one image first."] };
  const [sub, ...values] = rest, labels = imageTexts();
  if (sub === "add") return { lines: [addLabel(values.slice(2).join(" "), [Number(values[0]), Number(values[1])])] };
  let label: TextAnnotation;
  try { label = numberedItem(labels, values[0], "text"); } catch (error) { return { lines: [reason(error)] }; }
  const text = values.slice(1).join(" ");
  if (!text.trim()) return { lines: ["Give the text some words."] };
  editAnnotations(image.id, [label.id], (item) => ({ ...item, text }) as PlotAnnotation);
  return { lines: [`Text ${values[0]}: "${text}".`] };
}

function densityCommand(rest: string[]): ConsoleResult {
  const image = stepImage();
  if (!image) return { lines: ["Select one image first."] };
  const [sub, a, b] = rest, standard = image.density;
  if (!sub) {
    if (!standard) return { lines: [`${image.name} has no density standard; optical density is log10(M / v), uncalibrated.`] };
    const problem = densityProblem(standard);
    return { tables: [{ headers: ["", "Grey", "OD"], numbered: true, rows: standard.points.map((p, i) => [listNumber(i + 1), formatMeasure(p.grey), formatMeasure(p.od)]) }],
      lines: [problem ?? describeFit(fitDensity(standard), standard.points.length, formatMeasure)] };
  }
  if (sub === "add") return { lines: [addDensityPoint(Number(b), Number(a)) ?? ""] };
  if (sub === "point") return { lines: [addDensityPoint(Number(a)) ?? ""] };
  if (sub === "clear") return { lines: [setDensity(undefined) ?? ""] };
  if (!standard) return { lines: [`${image.name} has no density standard. Add points first.`] };
  if (sub === "fit") return { lines: [setDensity({ ...standard, fit: a as DensityStandard["fit"] }) ?? ""] };
  let point;
  try { point = numberedItem(standard.points, a, "point"); } catch (error) { return { lines: [reason(error)] }; }
  const points = standard.points.filter((item) => item !== point);
  return { lines: [setDensity(points.length ? { ...standard, points } : undefined) ?? ""] };
}

// =====================================================================================================================
// TERMINAL: FITS                                                                             @anchor main.terminal-fits
// =====================================================================================================================

/** The words `fit add` and `plot series <n> fit` take for each model: its id, and the short names. */
const FIT_ALIASES: Record<string, FitKind> = {
  sg: "savitzky-golay", poly: "polynomial", exp: "exponential", log: "logarithmic", decay: "exponential-1", decay2: "exponential-2",
  gauss: "gaussian", peaks: "gaussians", voigt: "pseudo-voigt", "4pl": "logistic-4", hill: "logistic-4", "5pl": "logistic-5", mm: "michaelis-menten",
};
// Every model, the custom formula among them (2026-11-19: it is the series' own, set in its Fitting group).
const OFFERED_FITS = FIT_KINDS;
const fitKindOf = (word: string | undefined): FitKind | undefined => (word ? FIT_ALIASES[word] ?? (OFFERED_FITS as readonly string[]).find((kind) => kind === word) as FitKind | undefined : undefined);
const fitKindReply = `A fit is none or one of ${OFFERED_FITS.join(", ")}; fit models lists them.`;

/** A fit by its number in fit list, or its name. */
function fitByReference(fits: readonly FitEntry[], reference: string | undefined): FitEntry {
  if (!reference) throw new Error("Name a fit by its number in fit list.");
  const index = Number(reference);
  const found = Number.isInteger(index) && index >= 1 ? fits[index - 1] : fits.find((entry) => fitName(entry).toLowerCase() === reference.toLowerCase());
  if (!found) throw new Error(fits.length ? `No fit ${reference}. Type fit list to list them.` : "The document has no fits. Add one with fit add <series> <model>.");
  return found;
}

/** `fit`'s own forms: add a fit to a series of the selected plot, and change how a fit is fitted. */
function fitCommand(words: string[]): ConsoleResult {
  const doc = needDoc(), [sub, ...rest] = words;
  if (sub === "models") {
    return { lines: FIT_GROUPS.map(([group, kinds]) => ({ type: "entry" as const, label: group, comment: kinds.map((kind) => `${kind} (${FIT_NAMES[kind]})`).join(", ") })) };
  }
  if (sub === "add") {
    const plot = doc.selectedPlot();
    if (!plot) return { lines: ["Select a plot first."] };
    const [which, word, size] = rest, series = plot.series[Number(which) - 1];
    if (!series) return { lines: [`${plot.name} has no series ${which}; it has ${plot.series.length}.`] };
    const kind = fitKindOf(word);
    if (!kind) return { lines: [fitKindReply] };
    const n = size === undefined ? null : Number(size);
    if (n !== null && !(isSmoothing(kind) || hasOrder(kind))) return { lines: [`${FIT_NAMES[kind]} takes no size.`] };
    if (n !== null && isSmoothing(kind) && (n < 3 || n % 2 === 0)) return { lines: ["A smoothing window is an odd number of points from 3."] };
    if (n !== null && hasOrder(kind) && !isSmoothing(kind) && (n < 2 || n > 6)) return { lines: [kind === "gaussians" ? "Gaussian peaks are 2 to 6." : "A polynomial's order is 2 to 6."] };
    const id = addFit(plot.id, series.id, kind);
    if (id && n !== null) editFit(plot.id, series.id, id, (fit) => ({ ...fit, ...(isSmoothing(kind) ? { window: n } : { order: n }) }));
    const entry = currentFits().find((item) => item.fit.id === id);
    return { lines: [entry ? `${fitName(entry)}: ${modelName(entry.fit)}, ${fitStatus(entry.result).toLowerCase()}.` : `${plot.name}, series ${which}: ${FIT_NAMES[kind].toLowerCase()}.`] };
  }
  const fits = currentFits();
  let entry: FitEntry;
  try { entry = fitByReference(fits, rest[0]); } catch (error) { return { lines: [reason(error)] }; }
  const values = rest.slice(1);
  const change = (patch: (fit: SeriesFit) => SeriesFit, said: string): ConsoleResult => {
    editFit(entry.plot.id, entry.series.id, entry.fit.id, patch);
    const now = currentFits().find((item) => item.fit.id === entry.fit.id && item.series.id === entry.series.id);
    const status = now ? fitStatus(now.result) : "";
    return { lines: [`${fitName(entry)}: ${said}${status && status !== "Fitted" ? `. ${status}` : ""}.`] };
  };
  const names = fitParameterNames(entry.fit);
  const parameter = (name: string | undefined): string | null => (name && names.includes(name) ? name : null);
  const keep = (values: Record<string, number>) => (Object.keys(values).length ? values : undefined);
  if (sub === "residuals") {
    if (typeof entry.result === "string") return { lines: [entry.result] };
    return { tables: [{ headers: ["", "x", "y", "Fit", "Residual"], numbered: true, rows: (entry.result.residuals ?? []).map((point, i) => [listNumber(i + 1), formatMeasure(point.x), formatMeasure(point.y), formatMeasure(point.y - point.residual), formatMeasure(point.residual)]) }] };
  }
  if (sub === "formula") {
    if (entry.fit.kind !== "custom") return { lines: [`${fitName(entry)} is ${modelName(entry.fit).toLowerCase()}; add a custom fit with fit add ${entry.number} custom first.`] };
    const text = values.join(" ").replace(/^"(.*)"$/, "$1").trim();
    return change((fit) => ({ ...fit, expression: text, start: undefined, fixed: undefined }), `y = ${text}`);
  }
  if (sub === "start" || sub === "fix" || sub === "free") {
    const name = parameter(values[0]);
    if (!name) return { lines: [`${fitName(entry)} has the parameters ${names.join(", ") || "none"}.`] };
    if (sub === "free") return change((fit) => { const fixed = { ...(fit.fixed ?? {}) }; delete fixed[name]; return { ...fit, fixed: keep(fixed) }; }, `${name} is fitted`);
    const word = values[1];
    if (sub === "start" && word === "auto") return change((fit) => { const start = { ...(fit.start ?? {}) }; delete start[name]; return { ...fit, start: keep(start) }; }, `${name} starts from the model's guess`);
    const current = typeof entry.result === "string" ? undefined : entry.result.parameters?.find((item) => item.name === name)?.value;
    const value = word === undefined ? current : Number(word);
    if (value === undefined || !Number.isFinite(value)) return { lines: [word === undefined ? `Give ${name} a value to hold.` : `${name} takes a number${sub === "start" ? " or auto" : ""}.`] };
    if (sub === "start") return change((fit) => ({ ...fit, start: { ...(fit.start ?? {}), [name]: value } }), `${name} starts from ${formatMeasure(value)}`);
    return change((fit) => ({ ...fit, fixed: { ...(fit.fixed ?? {}), [name]: value } }), `${name} is held at ${formatMeasure(value)}`);
  }
  if (sub === "weights") {
    const weights = values[0] as FitWeights;
    if (!FIT_WEIGHTS.includes(weights)) return { lines: [`Weights are ${FIT_WEIGHTS.join(", ")}.`] };
    return change((fit) => ({ ...fit, weights: weights === "none" ? undefined : weights }), `weights ${weights}`);
  }
  if (sub === "range") {
    const [from, to] = values;
    if (from === "all") return change((fit) => ({ ...fit, from: undefined, to: undefined }), "every point fitted");
    const read = (word: string | undefined) => (word === undefined || word === "auto" ? undefined : Number(word));
    const low = read(from), high = read(to);
    if ((low !== undefined && !Number.isFinite(low)) || (high !== undefined && !Number.isFinite(high))) return { lines: ["A fit's range takes two numbers, auto for an end of the data, or all."] };
    if (low !== undefined && high !== undefined && low >= high) return { lines: ["A fit's range runs from a smaller x to a larger one."] };
    return change((fit) => ({ ...fit, from: low, to: high }), `fitted from ${low === undefined ? "the first x" : formatMeasure(low)} to ${high === undefined ? "the last x" : formatMeasure(high)}`);
  }
  if (sub === "equation") return change((fit) => ({ ...fit, equation: values[0] === "on" }), `equation ${values[0] === "on" ? "shown on" : "left off"} the plot`);
  return { lines: [`Unknown fit form ${sub}. Type help fit.`] };
}

// =====================================================================================================================
// TERMINAL: THRESHOLDS                                                                 @anchor main.terminal-thresholds
// =====================================================================================================================

function thresholdCommand(doc: PlotDocument, rest: string[]): ConsoleResult {
  const image = stepImage(doc);
  if (!image) return { lines: ["Select one image first."] };
  const working = doc.ready(image.id)?.working;
  if (!working) return { lines: [`${image.name} is not shown, so it cannot be thresholded.`] };
  const [sub, ...values] = rest;
  // The commands act on the current phase (`phase select`); with none, setting a threshold adds one.
  const threshold = doc.phase(image)?.threshold ?? null;
  if (!sub) {
    const mask = doc.mask(image.id);
    if (!threshold) return { lines: [`${image.name} has no threshold.`] };
    if (!mask?.result) return { lines: [`${thresholdSummary(threshold)}. ${mask?.problem ?? ""}`.trim()] };
    const total = imagePixels(working);
    const rows: [string, string][] = [["Threshold", thresholdSummary(threshold)], ...(mask.result.t !== null ? [["Split", String(mask.result.t)] as [string, string]] : []),
      ...(threshold.mode === "colour" ? [] : [["Range", `${mask.result.low} to ${mask.result.high}`] as [string, string]]), ["Masked", `${mask.result.count} of ${total} px, ${((mask.result.count / total) * 100).toFixed(1)}%`]];
    return { lines: rows.map(([label, comment]) => ({ type: "entry" as const, label, comment })) };
  }
  if (sub === "colour") {
    if (working.channels !== 3) return { lines: ["A colour threshold needs a colour image. Use manual or a method such as otsu on a grey image."] };
    const model = values[0] as ColourModel3, numbers = values.slice(1).map(Number);
    if (numbers.length && numbers.length !== 6) return { lines: ["A colour threshold takes six bounds, a low and a high for each component, or none."] };
    const ranges = (numbers.length ? [0, 1, 2].map((k) => [numbers[2 * k], numbers[2 * k + 1]]) : MODEL_LIMITS[model].map((range) => [...range])) as [Range, Range, Range];
    return { lines: [setThreshold({ mode: "colour", model, ranges, ...(threshold?.operations ? { operations: threshold.operations } : {}) }) ?? ""] };
  }
  if (sub === "pick") {
    if (working.channels !== 3) return { lines: ["Pick is for colour images."] };
    const [x, y, tolerance] = values.map(Number);
    if (!(x < working.widthPx && y < working.heightPx)) return { lines: [`The pixel lies outside the result, which is ${working.widthPx} × ${working.heightPx} px.`] };
    if (tolerance !== undefined && !(tolerance >= 0 && tolerance <= 100)) return { lines: ["The tolerance is a percentage from 0 to 100."] };
    if (tolerance !== undefined) picker.tolerance = tolerance;
    colourPicked(image, x + 0.5, y + 0.5);
    return { lines: [`${image.name}: ${thresholdSummary(threshold)}.`] };
  }
  if (sub === "on" && working.channels === 3) return { lines: [setThreshold(startThreshold("colour", threshold, null, 255)) ?? ""] };
  if (sub === "on") {
    const started = startThreshold(imageSettingsOf(image).thresholdMode, threshold, doc.mask(image.id), working.bitDepth === 16 ? 65535 : 255);
    return { lines: [setThreshold(started) ?? ""] };
  }
  if (sub === "mask") {
    // The mask operations are the mask steps after the Threshold step; one added here acts on every phase.
    if (!thresholdStep(image.steps)) return { lines: [`${image.name} has no Threshold step; its masks come from one.`] };
    const masks = image.steps.filter((step): step is MaskStep => step.type === "mask");
    const [kind, count] = values;
    if (!kind) return masks.length
      ? { tables: [{ headers: [], numbered: true, rows: masks.map((step, index) => [listNumber(index + 1), stepName(step), stepSummary(step, undefined, phaseNameIn(image.steps)), step.enabled ? "On" : "Off"]) }] }
      : { lines: [`${image.name} has no mask steps.`] };
    if (kind === "clear") {
      if (!masks.length) return { lines: [`${image.name} has no mask steps.`] };
      editSteps((steps) => { steps.splice(0, steps.length, ...steps.filter((step) => step.type !== "mask")); });
      doc.currentStep.delete(image.id);
      refresh();
      return { lines: [`Removed ${masks.length} mask step${masks.length === 1 ? "" : "s"} from ${image.name}.`] };
    }
    if (kind === "remove") {
      const target = masks[Number(count) - 1];
      if (!target) return { lines: [masks.length ? `There is no mask step ${count}; ${image.name} has ${masks.length}.` : `${image.name} has no mask steps.`] };
      return { lines: [removeStep(target.id)] };
    }
    const operation = { kind: kind as MaskOperationKind, iterations: count === undefined ? 1 : Number(count) };
    const problem = maskOperationProblem(operation);
    if (problem) return { lines: [problem] };
    return { lines: [addStep("mask", { operation: operation.kind, iterations: operation.iterations } as Partial<Step>)] };
  }
  // A new range keeps the mask operations.
  const kept = threshold?.operations?.length ? { operations: threshold.operations } : {};
  const next: Threshold | null = sub === "off" ? null : sub === "manual" ? { mode: "manual", low: Number(values[0]), high: Number(values[1]), ...kept }
    : { mode: sub as ThresholdMethod, objects: (values[0] as "light" | "dark" | undefined) ?? "light", ...kept };
  const problem = next ? thresholdProblem(next, working) : null;
  if (problem) return { lines: [problem] };
  return { lines: [setThreshold(next) ?? ""] };
}

// =====================================================================================================================
// TERMINAL: DISPLAY                                                                       @anchor main.terminal-display
// =====================================================================================================================

function displayCommand(doc: PlotDocument, rest: string[]): ConsoleResult {
  const image = stepImage(doc);
  if (!image) return { lines: ["Select one image first."] };
  const working = doc.ready(image.id)?.working;
  if (!working) return { lines: [`${image.name} is not shown.`] };
  const current = image.display ?? DEFAULT_DISPLAY, M = maxValue(working.bitDepth);
  const [sub, a, b] = rest;
  const describe = (display: DisplaySettings) => `${LUT_LABELS[display.lut]}, ${display.min ?? 0} to ${display.max ?? M}`;
  if (!sub) return { lines: [`${image.name} is drawn in ${describe(current)}.`] };
  let next: DisplaySettings | undefined;
  if (sub === "reset") next = undefined;
  else if (sub === "lut") {
    if (working.channels !== 1) return { lines: ["A colour image keeps its own colours; lookup tables are for grey images."] };
    next = { ...current, lut: a === "blackwhite" ? "blackWhite" : a as LutName };
  } else if (sub === "auto") {
    const counts = new Float64Array(M + 1);
    for (const v of working.data) counts[v]++;
    const range = autoRange(counts);
    if (!range) return { lines: ["The image has one value, so it has no range to stretch."] };
    next = { ...current, ...range };
  } else next = { ...current, min: Number(a), max: Number(b) };
  if (next) { const problem = displayProblem(next, working.bitDepth); if (problem) return { lines: [problem] }; }
  editActive((target) => { const item = target.image(image.id)!; if (next) item.display = next; else delete item.display; });
  return { lines: [next ? `${image.name} is drawn in ${describe(next)}.` : `${image.name} is drawn plainly.`] };
}

// =====================================================================================================================
// TERMINAL: HISTOGRAM AND PROFILE                                           @anchor main.terminal-histogram-and-profile
// =====================================================================================================================

function histogramCommand(doc: PlotDocument, bins: number): ConsoleResult {
  const image = stepImage(doc);
  if (!image) return { lines: ["Select one image first."] };
  const working = doc.ready(image.id)?.working;
  if (!working) return { lines: [`${image.name} is not shown.`] };
  const roi = doc.currentRoi()?.roi ?? null;
  let result;
  try { result = histogramOf(working, roi && roi.type !== "line" ? roiMask(roi, working) : null, bins); } catch (error) { return { lines: [reason(error)] }; }
  const stat = (value: number | null) => (value === null ? "None" : formatMeasure(value));
  return {
    tables: bins <= 64 ? [{ headers: ["From", "Count"], rows: result.counts.map((n, k) => [formatMeasure(k * result.binWidth), String(n)]) }] : [],
    lines: [
      { type: "entry" as const, label: "Of", comment: roi && roi.type !== "line" ? roi.name : image.name },
      { type: "entry" as const, label: "Pixels", comment: String(result.count) },
      { type: "entry" as const, label: "Mean", comment: `${stat(result.mean)}, std dev ${stat(result.stdDev)}` },
      { type: "entry" as const, label: "Range", comment: result.min === null ? "None" : `${result.min} to ${result.max}, mode ${result.modal}` },
      ...(bins > 64 ? [`Bins are listed up to 64; ${bins} were counted. Copy them from the inspector's Histogram section.`] : []),
    ],
  };
}

/** The profile of the selected line or rectangle, or why there is none. */
function profileOf(doc: PlotDocument): Profile | string {
  const current = doc.currentRoi();
  if (!current || (current.roi.type !== "line" && current.roi.type !== "rectangle")) return "Select a line or a rectangle region first.";
  const { image, roi } = current;
  const working = doc.ready(image.id)?.working;
  if (!working) return `${image.name} is not shown.`;
  if (working.channels !== 1) return "Profiles are of grey values; add a Convert to grey step first.";
  const scale = imageScale(doc, image);
  return roi.type === "line" ? lineProfile(working, outlinePoints(roi), scale) : laneProfile(working, roi as Extract<Roi, { type: "rectangle" }>, scale);
}

// =====================================================================================================================
// TERMINAL: REGIONS                                                                       @anchor main.terminal-regions
// =====================================================================================================================

/** A region's measures in a few words: its area and pixels, or its length. */
function roiMeasures(doc: PlotDocument, image: ProjectImage, roi: Roi): string {
  const scale = imageScale(doc, image);
  if (roi.type === "line") return formatLength(roiPerimeter(roi, scale), scale.unit);
  const ready = doc.ready(image.id);
  const mask = ready ? roiMask(roi, ready.working) : null;
  return `${formatArea(roiArea(roi, scale), scale.unit)}, ${mask ? `${maskCount(mask)} pixels` : "not shown"}`;
}

function roiCommand(doc: PlotDocument, rest: string[]): ConsoleResult {
  const image = stepImage(doc);
  if (!image) return { lines: ["Select one image first."] };
  const [sub, ...values] = rest;
  if (sub === "add") {
    const [type, ...numbers] = values;
    const n = numbers.map(Number);
    const drawn: DrawnRoi = type === "rectangle" || type === "ellipse"
      ? { type, x: n[0], y: n[1], width: n[2], height: n[3] }
      : { type: type as "polygon" | "line", points: Array.from({ length: n.length / 2 }, (_, i) => [n[2 * i], n[2 * i + 1]] as [number, number]) };
    const problem = roiProblem({ ...drawn, id: "", name: "" } as Roi);
    if (problem) return { lines: [problem] };
    return { lines: [addRoi(image.id, drawn)] };
  }
  let roi: Roi;
  try { roi = numberedItem(image.rois, values[0], "region"); } catch (error) { return { lines: [reason(error)] }; }
  if (sub === "crop") return { lines: [cropToRegion(roi.id)] };
  if (sub === "turn") return { lines: [turnRegion(roi.id, Number(values[1]))] };
  if (sub === "convert") return { lines: [convertRegion(roi.id)] };
  if (sub === "node") return roiNodes.run(rest, () => ({ item: roi, number: image.rois.indexOf(roi) + 1 })) as ConsoleResult;
  if (sub === "hull") return { lines: [regionHull(roi.id)] };
  if (sub === "fill" || sub === "clear") return { lines: [fillRegion(roi.id, sub === "clear", values[1] === undefined ? undefined : Number(values[1]))] };
  // info
  const scale = imageScale(doc, image);
  const rows: [string, string][] = [["Name", roi.name], ["Type", ROI_LABELS[roi.type]]];
  if (isBox(roi)) rows.push(["Box", `${formatMeasure(roi.width)} × ${formatMeasure(roi.height)} px at ${formatMeasure(roi.x)}, ${formatMeasure(roi.y)}${roi.angle ? `, turned ${roi.angle}°` : ""}`]);
  if (roi.type === "line") rows.push(["Length", formatLength(roiPerimeter(roi, scale), scale.unit)]);
  else {
    const ready = doc.ready(image.id);
    const mask = ready ? roiMask(roi, ready.working) : null;
    rows.push(["Area", formatArea(roiArea(roi, scale), scale.unit)], ["Pixels", mask ? String(maskCount(mask)) : "Not shown"], ["Perimeter", formatLength(roiPerimeter(roi, scale), scale.unit)]);
  }
  return { lines: rows.map(([label, comment]) => ({ type: "entry" as const, label, comment })) };
}

// =====================================================================================================================
// TERMINAL: CALIBRATION                                                               @anchor main.terminal-calibration
// =====================================================================================================================

/** A calibration from `<pixels> <length> <unit>` or `scale <length> <unit>`, keeping an aspect ratio; or a sentence. */
function calibrationFrom(words: string[], aspect: number): Calibration | string {
  const scale = words[0] === "scale";
  const [a, b, unitText] = scale ? [1, words[1], words[2]] : words;
  const unit = parseUnit(String(unitText));
  if (!unit) return "The unit is nm, µm (or um), mm, cm, m or in.";
  const calibration = scale ? directScale(Number(b), unit, aspect) : knownLength(Number(a), Number(b), unit, aspect);
  return calibrationProblem(calibration) ?? calibration;
}

function calibrateCommand(doc: PlotDocument, arg: string): ConsoleResult {
  const words = arg.split(/\s+/).filter(Boolean);
  const forDocument = words[0] === "default";
  const rest = forDocument ? words.slice(1) : words;
  const image = stepImage(doc);
  if (!forDocument && !image && rest.length) return { lines: ["Select one image first, or use calibrate default."] };
  const show = (): ConsoleResult => {
    if (forDocument || !image) return { lines: [`Document default: ${calibrationSummary(doc.project.calibration)}.`] };
    const { calibration, from } = resolveCalibration(image.calibration, doc.project.calibration, settings.appCalibration);
    const source = from === "image" ? "its own" : from === "document" ? "the document's default" : from === "app" ? "the app's default" : "none";
    return { lines: [
      { type: "entry" as const, label: "Calibration", comment: `${calibrationSummary(calibration)} (${source})` },
      { type: "entry" as const, label: "Pixel size", comment: pixelSizeText(imageScale(doc, image)) },
    ] };
  };
  if (!rest.length) return show();
  const current = forDocument ? doc.project.calibration : image!.calibration === "pixels" ? null : image!.calibration;
  let next: ImageCalibration;
  if (rest[0] === "pixels" && !forDocument) next = "pixels";
  else if (rest[0] === "none" && forDocument) next = null;
  else if (rest[0] === "follow" && !forDocument) next = null;
  else if (rest[0] === "line" && !forDocument) {
    let roi: Roi;
    try { roi = numberedItem(image!.rois, rest[1], "region"); } catch (error) { return { lines: [reason(error)] }; }
    if (roi.type !== "line") return { lines: [`${roi.name} is not a line.`] };
    const unit = parseUnit(String(rest[3]));
    if (!unit) return { lines: ["The unit is nm, µm (or um), mm, cm, m or in."] };
    return { lines: [calibrateFromLine(roi.id, Number(rest[2]), unit) ?? ""] };
  } else if (rest[0] === "aspect") {
    if (!current) return { lines: ["Calibrate first; pixels have no aspect ratio."] };
    const aspect = Number(rest[1]);
    const problem = calibrationProblem({ ...current, aspect });
    if (problem) return { lines: [problem] };
    next = { ...current, aspect };
  } else {
    const made = calibrationFrom(rest, current?.aspect ?? 1);
    if (typeof made === "string") return { lines: [made] };
    next = made;
  }
  return { lines: [setCalibration(forDocument ? "document" : "image", next) ?? ""] };
}

/** `data`: list, show and select data files, set how one is read and its columns' roles and units, or remove one. */
function dataCommand(doc: PlotDocument, rest: string[]): ConsoleResult {
  const [sub, ...words] = rest;
  const text = words.join(" ");
  const unquote = (value: string) => value.trim().replace(/^"(.*)"$/, "$1").trim();
  let link: ProjectData | null;
  try {
    link = ["info", "columns"].includes(sub) && words[0] ? numberedItem(doc.project.data, words[0], "data file")
      : doc.selectedData() ?? (doc.project.data.length === 1 ? doc.project.data[0] : null);
  } catch (error) { return { lines: [reason(error)] }; }
  if (!link) return { lines: ["Select a worksheet, or give its number from data list."] };
  const state = doc.tables.get(link.id);
  const loaded = state?.kind === "ready" ? state.loaded : null;
  const columns = loaded ? loaded.table.columns : [];
  if (sub === "info") {
    const loaded = state?.kind === "ready" ? state.loaded : null, read = link.read;
    const rows: [string, string][] = [["Name", link.name], ["File", link.path ?? link.file], ["Status", STATUS_TEXT(state)], ["Format", DATA_FORMAT_LABELS[link.source.format]]];
    if (link.source.format === "xlsx") rows.push(["Sheet", loaded?.sheet ?? read.sheet ?? "First"], ["Range", read.range ?? "All"]);
    else rows.push(
      ["Delimiter", read.delimiter ? DELIMITER_NAMES[read.delimiter] : `Automatic${loaded?.delimiter ? ` (${DELIMITER_NAMES[loaded.delimiter]})` : ""}`],
      ["Decimal mark", read.decimal ? (read.decimal === "," ? "Comma" : "Point") : `Automatic${loaded?.decimal ? ` (${loaded.decimal === "," ? "comma" : "point"})` : ""}`]);
    rows.push(["Header", read.header === null ? "Guessed" : read.header ? "First row" : "None"], ["Skip rows", String(read.skipRows)]);
    if (loaded) rows.push(["Rows", String(loaded.table.rows)], ["Columns", String(loaded.table.columns.length)]);
    return { tables: [{ headers: [], rows }] };
  }
  if (sub === "columns") {
    if (!columns.length) return { lines: [`${link.name} has no columns to show: ${STATUS_TEXT(state).toLowerCase()}.`] };
    const number = (value: number | null, kind: string) => (value === null || kind === "date" ? "" : formatMeasure(value));
    return { tables: [{ headers: ["Column", "Count", "Min", "Max"], rows: columns.map((column) => [
      columnLetterOf(loaded?.table ?? null, column.key), String(column.stats.count || column.text.filter(Boolean).length), number(column.stats.min, column.kind), number(column.stats.max, column.kind),
    ]) }] };
  }
  if (sub === "names") {
    const own = doc.project.ranges.filter((name) => name.data === link.id);
    if (!own.length) return { lines: [`${link.name} has no named cells. Type data name B2:B40 Time to name some.`] };
    return { tables: [{ headers: ["Name", "Unit", "Cells"], rows: own.map((name) => [name.name, name.unit, cellsText(name, loaded?.table ?? null)]) }] };
  }
  if (sub === "name") {
    const [reference, ...rest] = words;
    const match = /^([A-Z]{1,3})(?:(\d+)(?::([A-Z]{1,3})?(\d+))?)?$/i.exec(reference ?? "");
    const table = loaded?.table ?? null;
    if (!table) return { lines: [`${link.name} is not read yet.`] };
    if (!match || (match[3] && match[3].toUpperCase() !== match[1].toUpperCase())) return { lines: [`${reference ?? ""} is not cells of one column. Write them as B2:B40, B7 or B.`] };
    const column = table.columns.find((item) => columnLetterOf(table, item.key) === match[1].toUpperCase());
    if (!column) return { lines: [`${link.name} has no column ${match[1].toUpperCase()}.`] };
    const first = match[2] ? Number(match[2]) - 1 : null, last = match[4] ? Number(match[4]) - 1 : first;
    const rows = first === null || last === null ? null : { first: Math.min(first, last), last: Math.max(first, last) };
    return { lines: [nameCells(link, table, { data: link.id, column: column.key, rows }, unquote(rest.join(" "))).text] };
  }
  if ((sub === "delimiter" || sub === "decimal") && link.source.format === "xlsx") return { lines: [`${link.name} is an Excel workbook; its cells need no delimiter or decimal mark.`] };
  if ((sub === "sheet" || sub === "range") && link.source.format !== "xlsx") return { lines: [`${link.name} is text; sheets and ranges are for Excel workbooks.`] };
  const delimiters: Record<string, Delimiter | null> = { auto: null, comma: ",", tab: "\t", semicolon: ";", bar: "|" };
  let patch: Partial<DataReadOptions>;
  try {
    patch = sub === "header" ? { header: text === "auto" ? null : text === "on" }
      : sub === "delimiter" ? { delimiter: delimiters[text] }
      : sub === "decimal" ? { decimal: text === "auto" ? null : text === "comma" ? "," : "." }
      : sub === "skip" ? { skipRows: Number(text) }
      : sub === "sheet" ? { sheet: unquote(text), range: null }
      : { range: parseRangeInput(text) };
  } catch (error) { return { lines: [reason(error)] }; }
  if (sub === "sheet" && state?.kind === "ready" && !state.loaded.sheets.includes(patch.sheet!)) return { lines: [`${link.name} has no sheet named ${patch.sheet}. Its sheets: ${state.loaded.sheets.join(", ")}.`] };
  return { lines: [setDataRead(link.id, patch) || "Nothing changed."] };
}

/** An axis value as the Terminal takes it, always with a decimal point: null for auto or nothing, NaN when it cannot be read. */
function parseAxisValue(text: string): number | null {
  const trimmed = text.trim();
  return !trimmed || /^auto$/i.test(trimmed) ? null : strictNumber(trimmed) ?? NaN;
}

/** `plot break <axis>`: add a break to an axis, change one, or take it off. Numbers are typed with a decimal point. */
function breakCommand(plot: ProjectPlot, words: string[]): string {
  const keys = { x: "xAxis", y: "yAxis", y2: "y2Axis", x2: "x2Axis" } as const, [which, first, ...rest] = words, key = keys[which as keyof typeof keys];
  if (!key) return "Give the axis: x, y, y2 or x2.";
  const doc = active!, scales = resolvePlot(plot, doc.plotSources()), drawn = scales[which as keyof typeof keys];
  if (!drawn || !breakable(plot[key], drawn)) return `The ${which.toUpperCase()} axis takes no breaks: only a linear axis of numbers, not linked, does.`;
  const { pieces: _, ...scale } = drawn, breaks = plot[key].breaks ?? [], name = `the ${which.toUpperCase()} axis of ${plot.name}`;
  const put = (next: AxisBreak[], said: string) => { editPlot(plot.id, (target) => { if (next.length) target[key].breaks = next; else delete target[key].breaks; }); return said; };
  if (first === "add") {
    const [from, to] = rest.map(Number), item = rest.length >= 2 ? newBreak(from, to) : nextBreak(scale, breaks);
    if (!item) return `There is no room for another break on ${name}.`;
    const why = breakProblem(item, scale, breaks);
    return why ? `The break cannot be added. ${why}` : put([...breaks, item], `Added break ${breaks.length + 1} to ${name}: ${item.from} to ${item.to}.`);
  }
  if (first === undefined || first === "list") return breaks.length ? breaks.map((item, index) => `[${index + 1}] ${item.from} to ${item.to}, ${BREAK_MARK_NAMES[item.mark].toLowerCase()}, gap ${item.gap} %, ${item.data}${item.step !== null ? `, step after ${item.step}` : ""}`).join("\n") : `${name[0].toUpperCase()}${name.slice(1)} has no breaks.`;
  const remove = first === "remove", number = remove ? rest[0] : first, index = Number(number) - 1, item = breaks[index];
  if (!item) return breaks.length ? `${name[0].toUpperCase()}${name.slice(1)} has no break ${number}. It has ${breaks.length}.` : `${name[0].toUpperCase()}${name.slice(1)} has no breaks.`;
  if (remove) return put(breaks.filter((_, at) => at !== index), `Removed break ${number} from ${name}.`);
  const [property, value = ""] = rest, set = (patch: Partial<AxisBreak>) => {
    const next = { ...item, ...patch }, why = breakProblem(next, scale, breaks.filter((_, at) => at !== index));
    return why ? `Break ${number} cannot be changed. ${why}` : put(breaks.map((each, at) => (at === index ? next : each)), `Break ${number} of ${name}: ${property} ${value}.`);
  };
  const amount = Number(value);
  switch (property) {
    case "from": case "to": return Number.isFinite(amount) && value ? set({ [property]: amount }) : "Give a number.";
    case "mark": return (BREAK_MARKS as readonly string[]).includes(value) ? set({ mark: value as AxisBreak["mark"] }) : `Give ${BREAK_MARKS.join(", ")}.`;
    case "gap": return amount >= BREAK_GAP.least && amount <= BREAK_GAP.most ? set({ gap: amount }) : `Give a gap from ${BREAK_GAP.least} to ${BREAK_GAP.most} per cent.`;
    case "data": return value === "hidden" || value === "squeezed" ? set({ data: value }) : "Give hidden or squeezed.";
    case "colour": { if (value === "grey" || value === "auto") return set({ colour: null }); const colour = dataColourFromWord(value, currentDataPalette(), 1); return colour ? set({ colour }) : `Unknown colour ${value}.`; }
    case "step": return value === "auto" || value === "same" ? set({ step: null }) : amount > 0 ? set({ step: amount }) : "Give a step above 0, or same.";
    default: return "Give from, to, mark, gap, data, colour or step.";
  }
}

/** `plot area`: shade an area between two edges, change one, or take it off. */
function areaCommand(plot: ProjectPlot, words: string[]): string {
  const [first, ...rest] = words;
  const place = (word: string | undefined) => (word === undefined ? null : parseAxisValue(word));
  if (first === "add") {
    const [upper, lower] = [rest[0], rest[1]].map((word) => edgeFromWord(word, plot)), [from, to] = [place(rest[2]), place(rest[3])];
    if (typeof upper === "string") return upper;
    if (typeof lower === "string") return lower;
    if (Number.isNaN(from) || Number.isNaN(to)) return "Give the X range as two numbers, or auto.";
    return addArea(plot.id, upper, lower, { from, to });
  }
  const remove = first === "remove", number = remove ? rest[0] : first, area = plot.areas?.[Number(number) - 1];
  if (!area) return plot.areas?.length ? `${plot.name} has no area ${number}. It has ${plot.areas.length}.` : `${plot.name} has no shaded areas.`;
  if (remove) return removeArea(plot.id, area.id);
  const [property, ...value] = rest, text = value.join(" ").trim(), set = (patch: Partial<ShadedArea>) => { editArea(plot.id, area.id, (item) => ({ ...item, ...patch })); return `Area ${number} of ${plot.name}: ${property} ${text}.`; };
  const amount = (low: number, high: number, apply: (value: number) => Partial<ShadedArea>) => { const given = text ? Number(text) : NaN; return given >= low && given <= high ? set(apply(given)) : `Give a number from ${low} to ${high}.`; };
  const colour = () => dataColourFromWord(text, currentDataPalette(), 1);
  switch (property) {
    case "upper": case "lower": { const edge = edgeFromWord(text, plot); return typeof edge === "string" ? edge : set({ [property]: edge }); }
    case "from": case "to": { const at = place(text); return Number.isNaN(at) ? "Give an X value, or auto." : set({ [property]: at }); }
    case "fill": return text === "solid" || text === "hatched" ? set({ fill: text, ...(area.opacity === AREA_OPACITY[area.fill] ? { opacity: AREA_OPACITY[text] } : {}) }) : "Give solid or hatched.";
    case "angle": return amount(-360, 360, (angle) => ({ angle }));
    case "spacing": return amount(...AREA_LIMITS.spacing, (spacing) => ({ spacing }));
    case "opacity": return amount(0, 100, (percent) => ({ opacity: percent / 100 }));
    case "colour": { const next = colour(); return next === undefined ? `Unknown colour ${text}. Use ${dataColourWords(currentDataPalette(), 1)}.` : set({ colour: next }); }
    case "crossed": { const next = text === "same" || text === "none" ? text : colour(); return next ? set({ crossed: next }) : "Give same, none or a colour."; }
    case "outline": return set({ outline: text === "on" ? { dash: "solid", width: 1, colour: null } : null });
    case "legend": return set({ legend: text === "on" });
    default: return set({ label: text === "none" ? "" : text.replace(/^"(.*)"$/, "$1"), ...(text === "none" ? { labelAt: null } : {}) });
  }
}

/** `plot`: list, make, select and place plots, and set a plot's title, axes, legend and series. */
function plotCommand(doc: PlotDocument, rest: string[]): ConsoleResult {
  const [sub, ...words] = rest;
  const text = words.join(" ").trim();
  if (sub === "new") { const result = insertPlot(text as PlotKind); return { lines: [result.text] }; }
  if (sub === "series" && !words.length) return seriesList(doc);
  if (sub === "template" && (words[0] === "list" || words[0] === "remove" || words[0] === "default")) {
    const name = words.slice(1).join(" ").trim().replace(/^"(.*)"$/, "$1");
    if (words[0] === "list") {
      const list = plotTemplates();
      return list.length ? { tables: [{ headers: [], numbered: true, rows: list.map((item, index) => [listNumber(index + 1), item.name, `${item.plot.series.length} series styles${settings.newPlotTemplate === item.name ? ", new plots take it" : ""}`]) }] } : { lines: ["No templates. Select a plot and type plot template save."] };
    }
    if (words[0] === "default") {
      if (name && name !== "none" && !plotTemplates().some((item) => item.name === name)) return { lines: [`There is no template ${name}.`] };
      setNewPlotTemplate(name && name !== "none" ? name : null);
      return { lines: [name && name !== "none" ? `New plots take the look of ${name}.` : "New plots take the default look."] };
    }
    return { lines: [removeTemplate(name).text] };
  }
  let plot: ProjectPlot | null;
  try {
    plot = sub === "info" && words[0] ? numberedItem(doc.project.plots, words[0], "plot")
      : doc.selectedPlot() ?? (doc.project.plots.length === 1 ? doc.project.plots[0] : null);
  } catch (error) { return { lines: [reason(error)] }; }
  if (!plot) return { lines: ["Select a plot, or give its number from plot list."] };
  const id = plot.id, name = plot.name;
  if (sub === "swap") {
    if ((text === "x" ? plot.x2Axis : plot.y2Axis).link) return { lines: [`The ${text === "x" ? "top X" : "right Y"} axis is linked, so there is nothing to swap. Remove its link first.`] };
    editPlot(id, (target) => swapAxes(target, text === "x" ? "x" : "y"));
    return { lines: [text === "x" ? `Swapped ${name}'s bottom and top X axes.` : `Swapped ${name}'s left and right Y axes.`] };
  }
  if (sub === "part") {
    const ids = plot.series.map((series) => series.id);
    let part: PlotPart;
    try { part = parsePart(text, plot.series, plot.annotations, plot.areas); } catch (error) { return { lines: [reason(error)] }; }
    doc.selection = new Set([id]);
    doc.plotPart = { plotId: id, part };
    refresh();
    workspace.reveal();
    inspector.revealPart(doc);
    return { lines: [`Chose ${partName(part, plot.series, plot.annotations, plot.areas).replace(/^[A-Z]/, (letter) => letter.toLowerCase())} of ${name}.`] };
  }
  if (sub === "area") return { lines: [areaCommand(plot, words)] };
  if (sub === "break") return { lines: [breakCommand(plot, words)] };
  const sources = doc.plotSources();
  const { x, y, y2, x2, columns } = resolvePlot(plot, sources);
  if (sub === "info") {
    const axis = (label: string, scale: AxisScale, title: string) => [label, `${title || "None"}; ${scaleLabel(scale, scale.min)} to ${scaleLabel(scale, scale.max)}, ${scale.linked ? "linked" : scale.log ? "log" : `step ${tickLabel(scale.step, scale.step)}`}`] as [string, string];
    const rows: [string, string][] = [["Name", name], ["Title", plot.showTitle === false ? "Hidden" : plot.title || "None"], ["Legend", plot.legend ? "On" : "Off"], ["Size", `${plot.width} × ${plot.height} px`],
      // The axes in the inspector's order: Top X, Bottom X, Left Y, Right Y.
      ...(x2 ? [axis("Top X axis", x2, axisTitle(plot.x2Axis, columns.x2))] : []), axis(x2 ? "Bottom X axis" : "X axis", x, axisTitle(plot.xAxis, columns.x)),
      axis(y2 ? "Left Y axis" : "Y axis", y, axisTitle(plot.yAxis, columns.y)), ...(y2 ? [axis("Right Y axis", y2, axisTitle(plot.y2Axis, columns.y2))] : [])];
    plot.series.forEach((series, index) => rows.push([`Series ${index + 1}`, `${rangeLabel(sources.names, series.y, sources.sheet(series.y.data), sources.table(series.y.data))} against ${series.x ? rangeLabel(sources.names, series.x, sources.sheet(series.x.data), sources.table(series.x.data)) : "the row number"}; ${series.kind !== "scatter" && series.connect !== "straight" ? `${series.connect}, ` : ""}${PLOT_KIND_NAMES[series.kind].toLowerCase()}${series.axis === "y2" ? ", right Y axis" : ""}`]));
    return { tables: [{ headers: [], rows }] };
  }
  if (sub === "template") {
    const name = words.slice(1).join(" ").trim().replace(/^"(.*)"$/, "$1");
    return { lines: [(words[0] === "save" ? saveTemplate(id, name) : applyTemplateTo(id, name)).text] };
  }
  if (sub === "batch") {
    const own = plotSheet(plot);
    return { lines: [batchPlot(id, doc.project.data.filter((link) => link.id !== own).map((link) => link.id)).text] };
  }
  if (sub === "title") { editPlot(id, (target) => { target.title = text === "none" ? "" : text.replace(/^"(.*)"$/, "$1"); }); return { lines: [text && text !== "none" ? `${name} is titled ${text}.` : `${name} has no title.`] }; }
  if (sub === "legend" && words[0] === "place") {
    const place = words[1] as LegendPlace;
    // Custom is set by dragging the legend on the plot, which gives it its place.
    if (place === "custom" && !plot.legendAt) return { lines: ["Drag the legend on the plot to place it freely."] };
    editPlot(id, (target) => { target.legendPlace = place; });
    return { lines: [`${name}'s legend stands ${place === "auto" ? "in the top corner that covers less data" : `at the ${LEGEND_PLACES[place].toLowerCase()}`}.`] };
  }
  if (sub === "legend" && words[0] === "background") {
    editPlot(id, (target) => { target.legendBack = words[1] === "none" ? "none" : "white"; });
    return { lines: [words[1] === "none" ? `${name}'s legend has no background.` : `${name}'s legend is on white.`] };
  }
  if (sub === "legend") { editPlot(id, (target) => { target.legend = text === "on"; }); return { lines: [`${name}'s legend is ${text}.`] }; }
  const which = /^(x2|x|y2|y)/.exec(sub)?.[1] ?? "x", setting = sub.slice(which.length);
  const axisKey = ({ x: "xAxis", y: "yAxis", y2: "y2Axis", x2: "x2Axis" } as const)[which as "x" | "y" | "y2" | "x2"];
  const label = which === "y2" ? "right Y" : which === "x2" ? "top X" : which.toUpperCase();
  const secondary = which === "x2" || which === "y2", linked = plot[axisKey].link !== undefined, mainName = which === "x2" ? "bottom X" : "left Y";
  if (setting === "link" || setting === "ticks") {
    if (!secondary) return { lines: [`Only the top X axis (x2${setting}) or the right Y axis (y2${setting}) can be ${setting === "link" ? "linked" : "given linked ticks"}.`] };
    if (setting === "link") {
      if (text.toLowerCase() === "none") {
        editPlot(id, (target) => { delete target[axisKey].link; delete target[axisKey].ticks; });
        return { lines: [`The ${label} axis is not linked.`] };
      }
      const link = linkFromWords(words);
      if (typeof link === "string") return { lines: [link] };
      if (plot.series.some((series) => (which === "x2" ? series.xAxis === "x2" : series.axis === "y2"))) return { lines: [`Put the series on the ${label} axis back first.`] };
      const why = linkProblem(link, which === "x2" ? x : y);
      if (why) return { lines: [why] };
      editPlot(id, (target) => { target[axisKey].link = link; });
      return { lines: [`The ${label} axis is linked to the ${mainName} axis.`] };
    }
    if (!linked) return { lines: [`The ${label} axis is not linked. Link it first with plot ${which}link.`] };
    const ticks = tickListFromText(text);
    if (typeof ticks === "string") return { lines: [ticks] };
    editPlot(id, (target) => { if (ticks) target[axisKey].ticks = ticks; else delete target[axisKey].ticks; });
    return { lines: [ticks ? `The ${label} axis has ticks at ${ticks.join(", ")}.` : `The ${label} axis picks its ticks.`] };
  }
  if (linked && ["range", "step", "scale", "format", "minor"].includes(setting)) return { lines: [`The ${label} axis is linked; it follows the main axis.`] };
  if (setting === "title") {
    const title = text === "auto" || !text ? null : text === "none" ? "" : text.replace(/^"(.*)"$/, "$1");
    editPlot(id, (target) => { target[axisKey].title = title; });
    return { lines: [title === null ? `The ${label} axis takes its column's name and unit.` : title ? `The ${label} axis is titled ${title}.` : `The ${label} axis has no title.`] };
  }
  if (setting === "range") {
    if (text === "auto") { editPlot(id, (target) => { target[axisKey].min = null; target[axisKey].max = null; }); return { lines: [`The ${label} axis fits its data.`] }; }
    const [min, max] = words.map(parseAxisValue);
    if (min === null || max === null || Number.isNaN(min) || Number.isNaN(max) || min >= max) return { lines: [`Invalid ${label} range. Give the start and then a greater end, or auto.`] };
    editPlot(id, (target) => { target[axisKey].min = min; target[axisKey].max = max; });
    return { lines: [`The ${label} axis runs from ${min} to ${max}.`] };
  }
  if (setting === "step") {
    const step = parseAxisValue(text);
    if (Number.isNaN(step) || (step !== null && step <= 0)) return { lines: [`Invalid ${label} step. Give a number above 0, or auto.`] };
    editPlot(id, (target) => { target[axisKey].step = step; });
    return { lines: [step === null ? `The ${label} axis picks a round step.` : `The ${label} axis has a major tick every ${step}.`] };
  }
  if (setting === "format") {
    const format = text as AxisFormat;
    editPlot(id, (target) => { target[axisKey].format = format === "auto" ? undefined : format; });
    return { lines: [`The ${label} axis' labels read as ${format === "auto" ? "the cells are (dates for date cells, else numbers)" : AXIS_FORMAT_NAMES[format].toLowerCase()}.`] };
  }
  if (setting === "numbers") {
    const format = numberFormatFromWords(words);
    if (!format) return { lines: [`Invalid ${label} number format. Give ${NUMBER_FORMAT_WORDS}.`] };
    const kept = axisNumbers(format);
    editPlot(id, (target) => { if (kept) target[axisKey].numbers = kept; else delete target[axisKey].numbers; });
    return { lines: [kept ? `The ${label} axis writes its numbers ${numberFormatWords(kept)}.` : `The ${label} axis writes its numbers with as many decimals as its step has.`] };
  }
  if (setting === "angle") {
    const angle = Number(text) as LabelAngle;
    if (!LABEL_ANGLES.includes(angle)) return { lines: [`Invalid ${label} label angle. Give 0, 45 or 90.`] };
    editPlot(id, (target) => { if (angle) target[axisKey].angle = angle; else delete target[axisKey].angle; });
    return { lines: [angle ? `The ${label} axis' tick labels are turned ${angle}°.` : `The ${label} axis' tick labels are level.`] };
  }
  if (setting === "majorticks" || setting === "minorticks") {
    const field = setting === "majorticks" ? "majorTicks" : "minorTicks", kind = setting === "majorticks" ? "major" : "minor";
    const mark = text.toLowerCase() as TickMark | "auto";
    if (mark !== "auto" && !TICK_MARKS.includes(mark)) return { lines: [`Invalid ${label} ${kind} ticks. Give in, out, cross, none or auto.`] };
    editPlot(id, (target) => { if (mark === "auto" || mark === tickMarks(null)[kind]) delete target[axisKey][field]; else target[axisKey][field] = mark; });
    const drawn = mark === "auto" ? tickMarks(null)[kind] : mark;
    return { lines: [drawn === "none" ? `The ${label} axis has no ${kind} ticks.` : `The ${label} axis' ${kind} ticks are drawn ${({ in: "inside the plot area", out: "outside the plot area", cross: "across the axis" } as const)[drawn]}.`] };
  }
  if (setting === "scale") { editPlot(id, (target) => { target[axisKey].log = text === "log"; }); return { lines: [`The ${label} axis is ${text === "log" ? "logarithmic" : "linear"}.`] }; }
  if (setting === "minor") {
    const step = text === "none" ? 0 : parseAxisValue(text);
    if (Number.isNaN(step) || (step !== null && step < 0)) return { lines: [`Invalid ${label} minor step. Give a number above 0, auto or none.`] };
    editPlot(id, (target) => { target[axisKey].minorStep = step; });
    return { lines: [step === null ? `The ${label} axis takes a round part of its major step for minor ticks.` : step === 0 ? `The ${label} axis has no minor ticks.` : `The ${label} axis has a minor tick every ${step}; a step that does not divide the major step evenly is drawn as auto.`] };
  }
  if (sub === "series") {
    const [number, property, ...value] = words;
    const series = plot.series[Number(number) - 1];
    if (!series) return { lines: [`${name} has no series ${number}. It has ${plot.series.length}.`] };
    const choice = value.join(" ").trim();
    if (property === "x" || property === "y" || property === "error" || property === "labels") {
      const sheets = doc.project.data.map((link) => ({ id: link.id, name: link.name, table: doc.table(link.id) }));
      const read = choice === "none" && property !== "y" ? null : parseReference(choice, sheets, doc.project.ranges, series.y.data);
      if (typeof read === "string") return { lines: [read] };
      editPlot(id, (target) => { const item = target.series[Number(number) - 1]; if (property === "y") { if (read) item.y = read; } else item[property] = read; });
      return { lines: [`Series ${number}'s ${PICK_WHAT[property]}: ${read ? rangeLabel(doc.project.ranges, read, doc.dataLink(read.data)?.name ?? "Sheet", doc.table(read.data)) : property === "x" ? "the row number" : "none"}.`] };
    }
    if (property === "callout") {
      const [what, at] = value;
      const text = what === "none" ? null : what as CalloutText, first = pointRow(plot.series, series.id, 0);
      const index = at === undefined ? null : Number(at) - first;
      if (index !== null && !(index >= 0)) return { lines: [`Give the point's worksheet row, from ${first}.`] };
      editPlot(id, (target) => setCallout(target.series[Number(number) - 1], index, text));
      const said = text ? CALLOUT_NAMES[text].toLowerCase() : "nothing";
      return { lines: [index === null ? `Every point of series ${number} shows ${said}.` : `The point at row ${index + first} of series ${number} shows ${said}.`] };
    }
    if (property === "fit") {
      const [word, size] = value;
      const kind = fitKindOf(word);
      if (word !== "none" && !kind) return { lines: [fitKindReply] };
      const n = size === undefined ? null : Number(size);
      if (n !== null && kind && isSmoothing(kind) && (n < 3 || n % 2 === 0)) return { lines: ["A smoothing window is an odd number of points from 3."] };
      if (n !== null && kind === "polynomial" && (n < 2 || n > 6)) return { lines: ["A polynomial's order is 2 to 6."] };
      if (n !== null && kind === "gaussians" && (n < 2 || n > 6)) return { lines: ["Gaussian peaks are 2 to 6."] };
      if (n !== null && kind && !isSmoothing(kind) && !hasOrder(kind)) return { lines: [`${FIT_NAMES[kind]} takes no size.`] };
      // The series' first fit takes the model (or the series gets one); none removes every fit.
      editPlot(id, (target) => {
        const item = target.series[Number(number) - 1];
        if (word === "none" || !kind) { item.fits = []; return; }
        const first = item.fits[0] ? refit(item.fits[0], kind) : newFit(kind, freeFitId(item));
        item.fits = [{ ...first, ...(n !== null ? (isSmoothing(kind) ? { window: n } : { order: n }) : {}) }, ...item.fits.slice(1)];
      });
      return { lines: [word === "none" || !kind ? `Series ${number} of ${name} has no fits.` : `Series ${number} of ${name}: ${FIT_NAMES[kind].toLowerCase()}${n !== null ? (isSmoothing(kind) ? `, ${n} points` : kind === "gaussians" ? `, ${n} peaks` : `, order ${n}`) : ""}.`] };
    }
    if (property === "equation") {
      if (!series.fits.length) return { lines: [`Series ${number} has no fit; set one with plot series ${number} fit linear.`] };
      editPlot(id, (target) => { const item = target.series[Number(number) - 1]; item.fits = item.fits.map((fit) => ({ ...fit, equation: choice === "on" })); });
      return { lines: [`Series ${number}'s equation is ${choice === "on" ? "shown on" : "left off"} the plot.`] };
    }
    if (property === "axis") {
      const horizontal = choice === "top" || choice === "bottom";
      if ((choice === "top" && plot.x2Axis.link) || (choice === "right" && plot.y2Axis.link)) return { lines: [`The ${choice === "top" ? "top X" : "right Y"} axis is linked, so no series is drawn against it.`] };
      editPlot(id, (target) => { const item = target.series[Number(number) - 1]; if (horizontal) item.xAxis = choice === "top" ? "x2" : "x"; else item.axis = choice === "right" ? "y2" : "y"; });
      return { lines: [`Series ${number} of ${name} is drawn against the ${choice} ${horizontal ? "X" : "Y"} axis.`] };
    }
    if (property === "colour") {
      // auto: the data palette's colour for the series' place, which follows Settings › General › Data colours.
      // auto, a place in the data palette chosen in Settings (1, 2, …) or #rrggbb (forge-shell data-colour).
      const count = plot.series.length, colour = dataColourFromWord(choice, currentDataPalette(), count);
      if (colour === undefined) return { lines: [`Unknown colour ${choice}. Use ${dataColourWords(currentDataPalette(), count)}.`] };
      editPlot(id, (target) => { target.series[Number(number) - 1].colour = colour; });
    } else editPlot(id, (target) => {
      const item = target.series[Number(number) - 1];
      if (property === "kind") item.kind = choice as PlotKind;
      else if (property === "symbol") item.symbol = choice as SymbolShape;
      else if (property === "line") item.dash = choice as LineDash;
      else if (property === "connect") item.connect = choice as LineConnect;
      else item.name = choice ? choice.replace(/^"(.*)"$/, "$1") : null;
    });
    return { lines: [`Series ${number} of ${name}: ${property} ${choice || "from its range's name"}.`] };
  }
  return { lines: ["Nothing changed."] };
}

// =====================================================================================================================
// TERMINAL: THE DOCUMENT'S OBJECTS                                                 @anchor main.terminal-the-document-s
// =====================================================================================================================

// The document's objects for the Edit commands (copy, cut, duplicate, delete): named, or by kind and number in list.
/** The objects of a kind word (`image`, `data`, `plot` or their plurals), as `list` numbers them; null for another word. */
function objectsOfKind(doc: PlotDocument, word: string): readonly SurfaceObject[] | null {
  const kind = word.toLowerCase();
  if (kind === "image" || kind === "images") return doc.project.images;
  if (kind === "data" || kind === "data files") return doc.project.data;
  if (kind === "plot" || kind === "plots") return doc.project.plots;
  return null;
}

/**
 * Objects named by kind and number in `list` (image 2, plot 1) or by name, separated by commas; an unknown one is
 * refused. Numbers are per kind, as the shell's `list` gives them.
 */
function objectsNamed(doc: PlotDocument, text: string): SurfaceObject[] {
  const all = doc.objects();
  const found = text.split(",").map((word) => word.trim().replace(/^"(.*)"$/, "$1")).filter(Boolean).map((word) => {
    const [, kindWord, number] = /^(.+?)\s+(\d+)$/.exec(word) ?? [];
    const kind = kindWord ? objectsOfKind(doc, kindWord) : null;
    if (kind) {
      const object = kind[Number(number) - 1];
      if (!object) throw new Error(`No ${kindWord} ${number}. Type list ${kindWord} to list them.`);
      return object;
    }
    const object = all.find((item) => item.name.toLowerCase() === word.toLowerCase());
    if (!object && /^\d+$/.test(word)) throw new Error(`A number needs its kind: image ${word}, data ${word} or plot ${word}.`);
    if (!object) throw new Error(all.length ? `No object ${word}. Type list to list them.` : "The document has no objects.");
    return object;
  });
  return [...new Set(found)];
}

/** `plot series`: every plot's series, with its kind and fits. */
function seriesList(doc: PlotDocument): ConsoleResult {
  const rows = doc.project.plots.flatMap((plot) => plot.series.map((series, index) => [plot.name, String(index + 1), seriesName(series, rangeName(doc.project.ranges, series.y), seriesReference(series, doc.plotSources())), PLOT_KIND_NAMES[series.kind], String(series.fits.length || "—")]));
  return rows.length ? { tables: [{ headers: ["Plot", "Series", "Name", "Kind", "Fits"], rows }] } : { lines: ["No plots have series."] };
}

/** Select objects for an Edit command: the named ones, or the selection as it is. */
function chooseObjects(doc: PlotDocument, text: string): void {
  if (!text.trim()) { if (!doc.selection.size) throw new Error("Select objects first, or name them: a kind and its number in list, or a name."); return; }
  doc.selection = new Set(objectsNamed(doc, text).map((object) => object.id));
  doc.plotPart = null;
  refresh();
}
const OBJECT_COMMANDS = new Set(["copy", "cut", "duplicate", "delete", "paste", "arrange"]);
const ARRANGE_WORDS: Record<string, Arrangement> = { front: "bringToFront", forward: "bringForward", backward: "sendBackward", back: "sendToBack" };

async function objectCommand(doc: PlotDocument, command: string, arg: string): Promise<ConsoleResult> {
  try {
    if (command === "paste") {
      if (arg === "into") { await pasteIntoSelection(); return { lines: [] }; }
      return { lines: [objectClip ? pasteObjects(doc) : "Nothing is copied. Copy objects first: select them and press Cmd+C, or type copy."] };
    }
    if (command === "arrange") {
      if (!doc.selection.size) return { lines: ["Select objects first."] };
      arrange(ARRANGE_WORDS[arg]);
      return { lines: [`Moved ${doc.selection.size === 1 ? doc.selectedObjects()[0].name : `${doc.selection.size} objects`} ${arg === "front" ? "to the front" : arg === "back" ? "to the back" : arg}.`] };
    }
    chooseObjects(doc, arg);
    if (command === "copy") return { lines: [await copyObjects(doc) ?? "Nothing to copy."] };
    if (command === "cut") { const said = await copyObjects(doc); if (said) removeSelection(doc); return { lines: [said ? said.replace(/^Copied/, "Cut") : "Nothing to cut."] }; }
    if (command === "duplicate") {
      if (!doc.selectedImages().length && !doc.selectedPlot() && !doc.project.plots.some((plot) => doc.selection.has(plot.id))) return { lines: ["Only images and plots are duplicated; copy and paste a worksheet instead."] };
      duplicateImages();
      return { lines: [] };
    }
    const names = doc.selectedObjects().map((object) => object.name);
    removeSelection(doc);
    return { lines: [names.length === 1 ? `Removed ${names[0]}. Undo brings it back.` : `Removed ${names.length} objects. Undo brings them back.`] };
  } catch (error) { return { lines: [reason(error)] }; }
}

// =====================================================================================================================
// TERMINAL: LIST-AND-EDIT VERBS                                                     @anchor main.terminal-list-and-edit
// =====================================================================================================================

/** A two-column table's rows as the label-and-value lines `info` shows. */
function infoLines(result: ConsoleResult): (string | ConsoleRow)[] {
  const rows = result.tables?.[0]?.rows;
  if (!rows) return result.lines ?? [];
  return rows.map(([label, comment]) => ({ type: "entry" as const, label: String(label), comment: String(comment) }));
}
/** An item's list number, as the handlers take it. */
const numberOf = <T>(items: readonly T[], item: T) => String(items.indexOf(item) + 1);
const selectOneImage = () => (stepImage() ? null : "Select one image first.");
const needDoc = () => { if (!active) throw new Error(`Open a ${config.document.noun} first.`); return active; };

bindItems<ProjectData>("data", {
  items: () => active?.project.data ?? [], name: (link) => link.name,
  detail: (link) => { const state = active?.tables.get(link.id); return `${DATA_FORMAT_LABELS[link.source.format]}, ${state?.kind === "ready" ? `${state.loaded.table.columns.length} columns, ${state.loaded.table.rows} rows` : STATUS_TEXT(state)}`; },
  selected: () => active?.selectedData() ?? null,
  info: (link) => infoLines(dataCommand(needDoc(), ["info", numberOf(needDoc().project.data, link)])),
  select: (link) => { selectData(link.id, null); workspace.reveal(); },
  move: (link, x, y) => placeData(link.id, { x, y }),
  size: (link, width, height) => {
    if (width < SHEET.minWidth || height < SHEET.minHeight) throw new Error(`A worksheet is at least ${SHEET.minWidth} × ${SHEET.minHeight} px.`);
    placeData(link.id, { width, height });
  },
  remove: (link) => { removeData([link.id]); return `Removed ${link.name}. The file ${link.file} is unchanged.`; },
  run: (words) => dataCommand(needDoc(), words),
});

bindItems<ProjectPlot>("plot", {
  items: () => active?.project.plots ?? [], name: (plot) => plot.name, detail: (plot) => `${plot.series.length} series, ${plot.title || "no title"}`,
  selected: () => active?.selectedPlot() ?? null,
  info: (plot) => infoLines(plotCommand(needDoc(), ["info", numberOf(needDoc().project.plots, plot)])),
  select: (plot) => { const doc = needDoc(); doc.selection = new Set([plot.id]); doc.plotPart = null; refresh(); workspace.reveal(); },
  move: (plot, x, y) => editPlot(plot.id, (target) => { target.x = x; target.y = y; }),
  size: (plot, width, height) => {
    if (width < PLOT_SIZE.minWidth || height < PLOT_SIZE.minHeight) throw new Error(`A plot is at least ${PLOT_SIZE.minWidth} × ${PLOT_SIZE.minHeight} px.`);
    editPlot(plot.id, (target) => { target.width = width; target.height = height; });
  },
  remove: (plot) => {
    editActive((current) => { current.project.plots = current.project.plots.filter((item) => item.id !== plot.id); current.selection.delete(plot.id); });
    return `Removed ${plot.name}. Undo brings it back.`;
  },
  run: (words) => plotCommand(needDoc(), words),
});

bindItems<ProjectImage>("image", {
  items: () => active?.project.images ?? [], name: (image) => image.name,
  detail: (image) => `${image.source.widthPx} × ${image.source.heightPx}, ${FORMAT_LABELS[image.source.format]}`,
  selected: () => active?.selectedImages()[0] ?? null,
  info: (image) => imageInfo(needDoc(), image).lines ?? [],
  select: (image) => { needDoc().selection = new Set([image.id]); refresh(); workspace.reveal(); },
  rename: (image, name) => {
    if (needDoc().project.images.some((other) => other !== image && other.name.toLowerCase() === name.toLowerCase())) throw new Error(`The name ${name} is already used.`);
    editActive((current) => { const target = current.image(image.id); if (target) target.name = name; });
  },
  move: (image, x, y) => moveImage(image.id, x, y),
  remove: (image) => { removeImages([image.id]); return `Removed ${image.name}. The file ${image.file} is unchanged.`; },
  run: ([sub, value]) => {
    if (sub !== "turn") return { lines: [] };
    const image = needDoc().selectedImages()[0], degrees = Number(String(value ?? "").replace(/°$/, ""));
    if (!image) throw new Error("Select an image to turn.");
    if (!Number.isFinite(degrees)) throw new Error("Write the angle in degrees, such as image turn 12.5.");
    turnImage(image.id, degrees);
    return { lines: [`Turned ${image.name} to ${normalAngle(degrees)}°.`] };
  },
});

bindItems<Step>("step", {
  blocked: selectOneImage, items: () => stepImage()?.steps ?? [], name: (step) => stepName(step),
  detail: (step) => { const doc = needDoc(), image = stepImage()!; return `${summaryOf(doc, image, step)}${step.enabled ? "" : " (off)"}`; },
  remove: (step) => removeStep(step.id),
  run: (words) => stepCommand(needDoc(), words),
});

bindItems<Roi>("roi", {
  blocked: selectOneImage, items: () => stepImage()?.rois ?? [], name: (roi) => roi.name,
  detail: (roi) => `${ROI_LABELS[roi.type]}, ${roiMeasures(needDoc(), stepImage()!, roi)}`,
  info: (roi) => infoLines(roiCommand(needDoc(), ["info", numberOf(stepImage()!.rois, roi)])),
  remove: (roi) => removeRoi(stepImage()!.id, roi.id),
  run: (words) => roiCommand(needDoc(), words),
});

bindItems<Phase>("phase", {
  blocked: selectOneImage, items: () => { const image = stepImage(); return image ? stepPhases(image.steps) : []; }, name: (phase) => phase.name,
  detail: (phase) => {
    const doc = needDoc(), image = stepImage()!, result = doc.mask(image.id, phase.id)?.result;
    return `${phase.colour}, ${thresholdSummary(phase.threshold)}, ${result ? `${result.count} px` : "none masked"}${phase.id === doc.phase(image)?.id ? " (current)" : ""}`;
  },
  selected: () => { const image = stepImage(); return image ? needDoc().phase(image) ?? null : null; },
  select: (phase) => selectPhase(phase.id),
  rename: (phase, name) => {
    const problem = phaseNameProblem(name, stepPhases(stepImage()!.steps).filter((item) => item.id !== phase.id));
    if (problem) throw new Error(problem);
    changePhase(phase.id, { name });
  },
  remove: (phase) => removePhase(phase.id),
  run: (words) => phaseCommand(needDoc(), words),
});

bindItems<TextAnnotation>("text", {
  blocked: selectOneImage, items: imageTexts, name: (label) => label.text.replace(/\s+/g, " "),
  detail: (label) => { const at = annotationPlace(label.at, pictureFrame(pictureSize(needDoc(), stepImage()!)))!; return `${formatMeasure(at.x)}, ${formatMeasure(at.y)} px`; },
  move: (label, x, y) => editAnnotations(stepImage()!.id, [label.id], (item) => ({ ...item, at: pixelPoint(x, y) }) as PlotAnnotation),
  remove: (label) => removeAnnotations(stepImage()!.id, [label.id]),
  run: (words) => labelCommand(needDoc(), words),
});

bindItems<FitEntry>("fit", {
  items: currentFits, name: fitName,
  detail: (entry) => `${modelName(entry.fit)}, ${typeof entry.result === "string" ? entry.result : `R² ${entry.result.statistics?.r2.toFixed(4) ?? "—"}${entry.result.converged === false ? ", did not converge" : ""}`}`,
  selected: () => { const part = active?.selectedPart(); if (!part || !("series" in part)) return null; return currentFits().find((entry) => entry.series.id === part.series && entry.fit === currentFit(entry.series)) ?? null; },
  info: fitInfoLines,
  select: chooseFit,
  remove: (entry) => { editFit(entry.plot.id, entry.series.id, entry.fit.id, () => null); return `Removed the fit of ${fitName(entry)}.`; },
  run: (words) => fitCommand(words),
});

/** PlotForge's Terminal commands (createApp's `command` hook, after the shape of the arguments); null leaves one to the shell. */
function execute(command: string, arg: string, signal?: AbortSignal): ConsoleResult | null | Promise<ConsoleResult | null> {
  const entry = COMMANDS.find((item) => item.name === command);
  if (!entry) return null;
  if (welcome() && !CATALOG.availableOnWelcome.has(command)) return { lines: [CATALOG.noDocumentMessage] };
  const valueRefused = valueProblem(entry, arg);
  if (valueRefused) return { lines: [valueRefused] };
  return appCommand(command, arg, signal);
}

async function appCommand(command: string, arg: string, signal?: AbortSignal): Promise<ConsoleResult | null> {
  const rest = arg ? arg.split(/\s+/) : [];
  // The shell's tabs and tab verbs (`consoleTabCommand`); close stays the shared File › Close command.
  if (command === "tabs" || command === "tab") {
    try { return (await consoleTabCommand<PlotDocument>(command, arg, { documents: () => documents, activeDocument: () => active!, activate, close: async (doc) => { await close(doc); }, documentNoun: config.document.noun }))!; }
    catch (error) { return { lines: [reason(error)] }; }
  }
  const doc = active;
  if (doc && command === "import") { await importImages(); return { lines: [] }; }
  if (doc && command === "export") {
    // `export png`, `export jpeg [quality]` and, for plots, `export svg` change the format for this export only; the setting stays.
    const [format, quality] = rest;
    if (format === "svg" && !doc.project.plots.some((plot) => doc.selection.has(plot.id))) return { lines: ["Only plots export as SVG. Select a plot."] };
    const change: Partial<ExportOptions> = format && format !== "svg" ? { format: format === "jpeg" ? "jpeg" : "png", ...(quality ? { jpegQuality: Number(quality) } : {}) } : {};
    if (change.jpegQuality !== undefined && !(change.jpegQuality >= 1 && change.jpegQuality <= 100)) return { lines: ["The quality is a whole number from 1 to 100."] };
    try { return { lines: [await exportSelection(change, format ? { format, ...(quality ? { quality: Number(quality) } : {}) } : {}) ?? "Export cancelled."] }; } catch (error) { return { lines: [`Couldn't export: ${reason(error)}`] }; }
  }
  if (doc && OBJECT_COMMANDS.has(command)) return objectCommand(doc, command, arg);
  if (doc && command === "snap") {
    if (!arg) return { lines: [`Snapping to the grid is ${doc.project.grid.snap ? "on" : "off"}.`] };
    const on = arg === "on";
    if (doc.project.grid.snap === on) return { lines: [`Snapping to the grid is already ${arg}.`] };
    setSnap(on);
    return { lines: [`Snapping to the grid is ${arg}.`] };
  }
  if (command === "name") return { lines: [renameDocument(arg.replace(/^"(.*)"$/, "$1").trim())] };
  if (doc && command in ITEM_VERBS) return runItemVerb(command, arg, signal);
  // The workspace verbs (list, info, select, rename, move, size, remove) over every kind of item, as <noun> <verb> runs.
  const verb = doc ? WORKSPACE.run(command, arg, signal) : null;
  if (verb) return verb;
  if (doc && command === "calibrate") return calibrateCommand(doc, arg);
  if (doc && command === "threshold") return thresholdCommand(doc, rest);
  if (command === "health") return healthCommand(arg, health);
  if (doc && command === "measure" && !rest.length) { const result = measureSelection(); return { lines: [result] }; }
  if (doc && command === "measure") return measureOptionCommand(rest);
  if (doc && command === "density") return densityCommand(rest);
  if (doc && command === "scalebar") {
    const shown = (on: boolean) => on ? "shown" : "hidden";
    if (!arg) return { lines: [stateReply("the calibration bar", shown(showScaleBar))] };
    const before = shown(showScaleBar);
    showScaleBar = arg === "on"; refresh();
    return { lines: [setReply("the calibration bar", before, shown(showScaleBar))] };
  }
  if (doc && command === "peaks") {
    const made = profileOf(doc), roi = doc.currentRoi()?.roi;
    if (typeof made === "string") return { lines: [made] };
    if (roi?.type !== "rectangle") return { lines: ["Peaks are labelled on a lane profile. Select a rectangle region."] };
    const minProminence = rest[0] ? Number(rest[0]) : Math.round((Math.max(...made.values) - Math.min(...made.values)) * 10) / 100;
    const peaks = labelledPeaks(made, minProminence);
    if (!peaks.length) return { lines: [`No peak stands ${formatMeasure(minProminence)} above its valleys.`] };
    return { tables: [{ headers: ["Peak", `At (${made.unit})`, "Top", "Prominence", "Samples", `Area (grey × ${made.unit})`], rows: peaks.map((peak) => [
      String(peak.label), formatMeasure(peak.distance), formatMeasure(peak.value), formatMeasure(peak.prominence), `${peak.from + 1} to ${peak.to + 1}`, formatMeasure(peak.area),
    ]) }], lines: [`Peaks of at least ${formatMeasure(minProminence)} prominence, valley to valley.`] };
  }
  if (doc && command === "results") return await resultsCommand(doc, rest);
  if (doc && command === "display") return displayCommand(doc, rest);
  if (doc && command === "histogram") return histogramCommand(doc, rest[0] ? Number(rest[0]) : DEFAULT_BINS);
  if (doc && command === "profile") { const made = profileOf(doc); return typeof made === "string" ? { lines: [made] } : { tables: [{ headers: [], numbered: true, rows: made.values.map((v, i) => [listNumber(i + 1), `${formatMeasure(made.distances[i])} ${made.unit}`, formatMeasure(v)]) }] }; }
  if (doc && command === "peak") {
    const made = profileOf(doc);
    if (typeof made === "string") return { lines: [made] };
    try { const area = peakArea(made, Number(rest[0]) - 1, Number(rest[1]) - 1); return { lines: [`Peak area from sample ${rest[0]} to ${rest[1]}: ${formatMeasure(area)} (grey value × ${made.unit}).`] }; }
    catch (error) { return { lines: [reason(error)] }; }
  }
  if (doc && command === "xy") { try { return { lines: [await exportCoordinates() ?? "Export cancelled."] }; } catch (error) { return { lines: [`Couldn't export the coordinates: ${reason(error)}`] }; } }
  if (doc && command === "pixel") return pixelCommand(doc, Number(rest[0]), Number(rest[1]));
  // Terminal's undo and redo are the document's, not the prompt's own text; the shell runs the other shared commands.
  if (command === "undo" || command === "redo") {
    return runSharedCommand(command, arg, { run: () => undoDocument(command === "redo"), actions: ACTIONS, hasDocument: !!doc, noun: config.document.noun, productName: config.identity.name, version: app.info.version });
  }
  return null;
}

// =====================================================================================================================
// MENUS ON SCREEN, AND KEYS                                                            @anchor main.menus-on-screen-and
// =====================================================================================================================

const drawn = drawsMenubar(platform, !!desktop);
/** The tool strip's buttons follow the menus: each is enabled when its menu item would be. */
function refreshTools(): void {
  const doc = active, image = stepImage(doc);
  const enabled: Record<string, boolean> = {
    undo: !!doc?.canUndo, redo: !!doc?.canRedo, cut: !!doc?.selection.size, copy: !!doc?.selection.size || cellsChosen(), paste: true,
    duplicate: !!doc?.selection.size, "document.step.add.rotate-cw": !!image && !!doc?.ready(image.id), delete: !!doc?.selection.size || !!doc?.selectedData(),
    fit: !!doc, zoomIn: !!doc, zoomOut: !!doc, "file.import": !!doc, "file.export": canExport(doc),
  };
  for (const [id, on] of Object.entries(enabled)) app.toolbar.setEnabled(id, on);
}

/**
 * Draw plots with the app's text settings: once their fonts have loaded (a canvas draws in a fallback face until then,
 * and is not told when the face arrives), the work surface and inspector are drawn again.
 */
/** Draw every plot's series in the data palette now chosen: a series without a colour of its own follows it at once. */
function applyDataPalette(): void {
  if (currentDataPalette() === chosenPalette()) return;
  setDataPalette(chosenPalette());
  workspace.draw();
}

let plotTextShown = "";
function applyPlotText(): void {
  // The document's plot export text sizes are the sizes its plots are drawn with on the work surface too.
  const look = plotFigure(active).value();
  const text = { ...settings.plotText, titlePt: look.titleSize, textPt: look.textSize };
  const next = JSON.stringify(text);
  if (next === plotTextShown) return;
  plotTextShown = next;
  setPlotText(text);
  const { font, mathFont } = plotText();
  void Promise.all([`10px "${font}"`, `10px "${mathFont}"`].map((face) => document.fonts.load(face).catch(() => [])))
    .then(() => { workspace.draw(); refresh(); });
  workspace.draw();
}

/** Draw the work surface again when Object shadows changes. */
let shadowsShown: boolean | null = null;
function applyObjectShadows(): void {
  if (settings.objectShadows === shadowsShown) return;
  shadowsShown = settings.objectShadows;
  setObjectShadows(settings.objectShadows);
  workspace.draw();
}

/** Backspace or Delete on the work surface: removes the selected region, else the annotations chosen on a plot or an image, else the selected objects. True when used. */
function deleteKey(doc: PlotDocument, event: KeyboardEvent): boolean {
  if (event.key !== "Backspace" && event.key !== "Delete" || event.metaKey || event.ctrlKey) return false;
  const current = event.altKey ? null : doc.currentRoi();
  if (current) { report(removeRoi(current.image.id, current.roi.id), "info"); return true; }
  if (!doc.selection.size) return false;
  deleteChosen(doc);
  return true;
}

/**
 * Esc on a chosen part of a plot goes a level up: a point to its series, a part to the plot; on the plot itself, the
 * shell's Esc clears the selection. With a tool in use Esc leaves the tool first; an annotation just drawn stays chosen,
 * ready to be changed.
 */
function partUp(): boolean {
  if (workspace.currentTool !== "select") {
    if (!active?.selectedAnnotations()) return false;
    setTool("select");
    return true;
  }
  const plot = active?.selectedPlot(), part = active?.selectedPart();
  const up = part ? parentPart(part) : null, notes = plot ? null : active?.selectedAnnotations();
  if (notes) { choosePart(notes.owner.id, { kind: "plot" }); return true; }
  if (!active || !plot || !up) return false;
  choosePart(plot.id, up);
  return true;
}

// Esc while a polygon is being drawn drops only that polygon and keeps the tool, as in Illustrator and Affinity; the
// next Esc leaves the tool (the shell's tool-mode rule). Taken in the capture phase, before the shell's own Esc.
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || event.target instanceof HTMLElement && event.target.closest("input, textarea, select")) return;
  if (workspace.cancelDraft() || workspace.stopEditing() || cancelPick() || partUp()) { event.preventDefault(); event.stopImmediatePropagation(); }
}, true);
installWorkspaceKeys({
  desktop: !!desktop && !drawn, hasDocuments: () => documents.length > 0,
  // createApp runs the menus' own keys; here are the canvas's.
  shortcuts: () => [], run,
  escape: () => { if (active?.selection.size) { active.selection = new Set(); refresh(); } },
  domainKeyDown: (event) => {
    if (!active || event.target instanceof HTMLElement && event.target.closest("#terminal-pane")) return false;
    // A polygon being drawn takes Return, Backspace and Delete before the region and image keys.
    if (workspace.drawingKeyDown(event) || deleteKey(active, event)) return true;
    // The shell's canvas tool keys: V selects, C crops, R, E, P, F and L draw regions (L a line on a plot), A and T put an arrow or a text on a plot; S, N, M and B place plots.
    const tool = canvasToolForKey(event, PLOT_CANVAS_TOOLS);
    if (tool) { setTool(tool); return true; }
    const kind = plotKindForKey(event);
    if (kind) { setTool(`plot-${kind}`); return true; }
    return workspace.keyDown(event);
  },
  domainKeyUp: (event) => workspace.keyUp(event),
});


// =====================================================================================================================
// SETTINGS                                                                                    @anchor app-main.settings
// =====================================================================================================================

// The defaults of new work and of export (the app layer): Settings › Images, Plots and Export show them, each row keyed
// by its word, so that the shell's `settings <key> <value>` sets it and `settings list` lists it.
interface DefaultSetting { word: string; section: string; label: string; tip: string; choices(): readonly (readonly [string, string])[]; value(): string; set(value: string): void; fallback: string; accepts?(value: string): boolean; acceptsText?: string }

const imageDefaults = () => effective(BUILT_IN_IMAGE, settings.imageSettings, {});
const setImageDefault = <K extends keyof ImageSettings>(key: K, next: ImageSettings[K]) => store.updateSettings({ imageSettings: setOverride(BUILT_IN_IMAGE, {}, settings.imageSettings, key, next) });
const exportDefaults = () => effective(BUILT_IN_EXPORT, settings.exportOptions, {});
const setExportDefault = (change: Partial<ExportOptions>) => store.updateSettings({ exportOptions: cleanExportSettings({ ...settings.exportOptions, ...change }) });
const labelled = <T extends string>(labels: Record<T, string>) => Object.entries(labels) as [T, string][];
const setPlotTextDefault = (change: Partial<PlotText>) => store.updateSettings({ plotText: cleanPlotText({ ...settings.plotText, ...change }) });

const DEFAULT_SETTINGS: DefaultSetting[] = [
  { word: "grey", section: "Images › New work", label: "Grey conversion", tip: "The method a new Convert to grey step starts with.", choices: () => labelled(GREY_METHOD_LABELS),
    value: () => imageDefaults().greyMethod, set: (next) => setImageDefault("greyMethod", next as ImageSettings["greyMethod"]), fallback: BUILT_IN_IMAGE.greyMethod },
  { word: "threshold", section: "Images › New work", label: "Threshold method", tip: "The method a new phase starts with.", choices: () => labelled(THRESHOLD_MODE_LABELS),
    value: () => imageDefaults().thresholdMode, set: (next) => setImageDefault("thresholdMode", next as ImageSettings["thresholdMode"]), fallback: BUILT_IN_IMAGE.thresholdMode },
  { word: "phase-colour", section: "Images › New work", label: "First phase colour", tip: "The colour of the first phase of an image. Later phases take free colours.", choices: () => labelled(MASK_COLOUR_LABELS),
    value: () => imageDefaults().maskColour, set: (next) => setImageDefault("maskColour", next as ImageSettings["maskColour"]), fallback: BUILT_IN_IMAGE.maskColour },
  { word: "plot-scale", section: "Plots › Size", label: "Scale with plot size", tip: "Whether a plot is scaled as a whole when resized, text and lines included.",
    choices: () => [["on", "On"], ["off", "Off"]], value: () => (plotText().sizing === "scaled" ? "on" : "off"), set: (next) => setPlotTextDefault({ sizing: next === "on" ? "scaled" : "fixed" }), fallback: BUILT_IN_PLOT_TEXT.sizing === "scaled" ? "on" : "off" },
  { word: "shadows", section: "General › Work surface", label: "Object shadows", tip: "A soft shadow under images, worksheets and plots, left out of exports.", choices: () => [["on", "On"], ["off", "Off"]],
    value: () => (settings.objectShadows ? "on" : "off"), set: (next) => store.updateSettings({ objectShadows: next === "on" }), fallback: APP_SETTINGS.defaults.objectShadows ? "on" : "off" },
];

const defaultSetting = (word: string) => DEFAULT_SETTINGS.find((item) => item.word === word)!;

/**
 * A Settings item for a default, keyed by its word, so that the shell's `settings <key> [value]` shows and sets it: a
 * toggle, a choice, or, for a value beyond a list (10.5 pt), a number or a text field.
 */
function defaultItem(word: string): SettingItemDefinition {
  const item = defaultSetting(word);
  if (word === "shadows") return { type: "toggle", id: word, name: item.label, tip: item.tip, default: item.fallback === "on", command: null, value: () => item.value() === "on", set: (on) => item.set(on ? "on" : "off") };
  const accepts = item.accepts;
  if (accepts && item.acceptsText) {
    return { type: "text", id: word, name: item.label, tip: item.tip, default: item.fallback, placeholder: item.fallback, command: null, value: () => item.value(),
      set: (next) => { if (accepts(next.trim())) item.set(next.trim()); else report(`The ${item.label.toLowerCase()} is ${item.acceptsText}.`, "error"); } };
  }
  return { type: "choice", id: word, name: item.label, tip: item.tip, default: item.fallback, options: item.choices().map(([id, name]) => ({ id, name })), shape: { kind: "fixed" }, command: null, value: () => item.value(), set: (next) => item.set(next) };
}

/** Images: the defaults new work starts from in every document (the app layer of the image settings), and the default calibration. */
function imagesSections(): SettingsSectionDefinition[] {
  return [
    { name: "New work", items: ["grey", "threshold", "phase-colour"].map(defaultItem) },
    { name: "Results", items: [
      { type: "choice", id: "decimals", name: "Decimal places", tip: "The decimals of the Results pane numbers. Automatic shows four digits.", options: DECIMALS, shape: { kind: "natural" },
        value: () => { const places = imageDefaults().decimals; return places === null ? "auto" : String(places); }, set: (next) => setImageDefault("decimals", next === "auto" ? null : Number(next)),
        command: (next) => `measure decimals ${next}`, default: BUILT_IN_IMAGE.decimals === null ? "auto" : String(BUILT_IN_IMAGE.decimals) },
    ] },
    // The rows follow the choice (Pixels: none; Known length: two lengths; Scale: one), read at each draw.
    { name: "Calibration", items: calibrationItems },
  ];
}

// =====================================================================================================================
// THE APP'S DEFAULT CALIBRATION                                                          @anchor main.the-app-s-default
// =====================================================================================================================

/** Set the app's default calibration, the one beneath every document's; a sentence for the Terminal or the status bar. */
function setAppCalibration(next: Calibration | null): string {
  const problem = next && calibrationProblem(next);
  if (problem) return problem;
  store.updateSettings({ appCalibration: next && { ...next, line: undefined } });
  return next ? `The app's default calibration is ${calibrationSummary(next)}.` : "Images with no calibration of their own or their document's are measured in pixels.";
}

/** Settings › Images › Calibration (`calibrationSettings`), on the app's default. */
const calibrationItems = (): SettingItemDefinition[] => calibrationSettings({
  calibration: () => settings.appCalibration,
  apply: (next) => { const message = setAppCalibration(next); if (next && calibrationProblem(next)) report(message, "error"); },
});

/** Plots: the look new plots take and their size on the work surface (their fonts are Settings › General › Figures). */
function plotsSections(): SettingsSectionDefinition[] {
  return [
    { name: "New plots", items: [newPlotStyleItem({ templates: () => plotTemplates().map((item) => item.name), chosen: () => settings.newPlotTemplate, choose: setNewPlotTemplate })] },
    { name: "Size", items: [defaultItem("plot-scale")] },
  ];
}

/** A title typed in the export window, for that export only; empty, each plot keeps its own. */
let plotExportTitle = "";
/** Show title as changed in the export window, for that export only; null, each plot follows its own Show title. */
let plotExportShowTitle: boolean | null = null;

/** Who redraws when a document's export options change: an open export window. */
const exportListeners = new Set<() => void>();
const onExportChange = (listener: () => void): (() => void) => {
  exportListeners.add(listener);
  const stop = store.onSettingsChange(listener);
  return () => { exportListeners.delete(listener); stop(); };
};

/**
 * A document's options in one export window (`plot` or `image`): Settings › Export's file defaults, with what was
 * changed in that window kept in the document (`exportOptions`), a document option outside Undo (forge-shell
 * `documentFigureOptions`). Settings' later changes reach every option the document did not change.
 */
function documentExport(doc: PlotDocument | null, window: keyof ExportWindowOptions, formats: readonly string[]) {
  return documentFigureOptions({
    defaults: () => settings.figureDefaults, stored: () => doc?.project.exportOptions[window] ?? {}, formats,
    store: (changed) => {
      if (!doc?.setOption((project) => { project.exportOptions[window] = { ...changed }; })) return;
      app.edited(doc);
      if (window === "plot" && doc === active) applyPlotText();
      for (const listener of exportListeners) listener();
    },
  });
}
/** A document's plot export options; their two text sizes are the sizes its plots are drawn with. */
const plotFigure = (doc: PlotDocument | null) => documentExport(doc, "plot", PLOT_EXPORT_FORMATS);
/** A document's image export options: a picture at its own pixels, so only its format and JPEG quality are used. */
const imageFigure = (doc: PlotDocument | null) => documentExport(doc, "image", Object.keys(EXPORT_FORMAT_LABELS));

/** Change an export option where it is in effect: a document's own value when it has one, else the app's. */
function changeExportOption<K extends keyof ExportOptions>(doc: PlotDocument | null, key: K, value: ExportOptions[K]): void {
  if (doc && doc.exportOverride[key] !== undefined) doc.exportOverride = { ...doc.exportOverride, [key]: value };
  else setExportDefault({ [key]: value });
}

/**
 * Settings (Cmd+,), defined once (forge-shell settings-block): the shell's General page with PlotForge's Work surface
 * group, PlotForge's Images and Plots pages (Figures and Export are the shell's, given as settingsHosts), then the shell's Terminal, Health and Updates.
 */
const SETTINGS = defineSettings({
  environment: ENVIRONMENT, blocks: BLOCKS,
  items: { general: [{ name: "Work surface", items: [defaultItem("shadows")] }], editor: [], terminal: [] },
  pages: [
    { id: "images", name: "Images", icon: UI_ICONS.show, sections: imagesSections() },
    { id: "plots", name: "Plots", icon: PLOT_KIND_ICONS.line, sections: plotsSections() },
  ],
  hide: [], commands: APP_DEFINED,
});

// =====================================================================================================================
// THE CONSOLE'S MENU PANES                                                              @anchor main.the-console-s-menu
// =====================================================================================================================

// Their specs are made before the frame: the shell draws each pane from its menu and sub-panes, and calls `ready` with it.
const resultsPanel = new ResultsPanel({ rows: () => active?.project.results ?? [], select: selectResult, decimals: () => effective(BUILT_IN_IMAGE, settings.imageSettings, {}).decimals,
  measurements: () => { const image = stepImage(); return image ? imageSettingsOf(image).measurements : effective(BUILT_IN_IMAGE, settings.imageSettings, {}).measurements; },
  setMeasurements: (next) => { if (stepImage()) setMeasurements(next); else { store.updateSettings({ imageSettings: setOverride(BUILT_IN_IMAGE, {}, settings.imageSettings, "measurements", next) }); resultsPanel.render(); } },
});
const chartsPane = new ChartsPane({
  doc: () => active, appCalibration: () => settings.appCalibration, dataPalette: chosenPalette,
  copyText: (text, what) => { navigator.clipboard.writeText(text).then(() => report(`Copied ${what}.`, "info"), () => report(`Could not copy ${what}.`, "error")); },
  report: (text, kind) => report(text, kind),
});
const measurePane = new MeasurePane({
  doc: () => active, appCalibration: () => settings.appCalibration, appImageSettings: () => settings.imageSettings,
  measure: () => report(measureSelection(), "info"),
  setDensity: (next) => { const result = setDensity(next, numberText); if (result) report(result, densityProblem(next ?? { fit: "linear", points: [{ grey: 0, od: 0 }, { grey: 1, od: 0 }] }) ? "warning" : "info"); },
  addDensityPoint: () => { const result = addDensityPoint(undefined, undefined, numberText); if (result) report(result, "info"); },
  setImageSetting: (key, value) => setImageSetting(key, value),
  selectRoi: (roiId) => { const image = stepImage(); if (image) selectRoi(image.id, roiId); },
  removeRoi: (roiId) => { const image = stepImage(); if (image) report(removeRoi(image.id, roiId), "info"); },
  // An emptied name, typed on the picture, hides it.
  renameRoi: (roiId, name) => changeRoi(roiId, name ? { name, showName: undefined } : { showName: false }),
  regionPlace: (imageId, index) => workspace.placeOf(active!.image(imageId)!, index),
  editRoiName: (imageId, roiId) => workspace.editName(imageId, roiId),
  roiMenuOpened: (imageId, roiId) => workspace.menuOpened(imageId, roiId),
  changeRoi,
  cropToRegion: (roiId) => report(cropToRegion(roiId, numberText), "info"),
  // A shape made into nodes shows them at once.
  convertRegion: (roiId) => { report(convertRegion(roiId), "info"); const image = stepImage(); if (image) workspace.editRegion(image.id, roiId); },
  isEditing: (roiId) => workspace.isEditing(roiId),
  editRegion: (roiId, on) => { const image = stepImage(); if (!on) workspace.stopEditing(); else if (image) workspace.editRegion(image.id, roiId); },
  simplifyRegion: (roiId) => report(simplifyRegion(roiId), "info"),
  report: (text, kind) => report(text, kind),
});

// =====================================================================================================================
// THE FRAME                                                                                      @anchor main.the-frame
// =====================================================================================================================

app = createApp<PlotDocument, PlotSettings>(PROFILE, {
  menuBar: MENU_BAR, settings: SETTINGS, commands: FRAME_COMMANDS, logo: __APP_LOGO__.trimEnd(), version: __FORGE_VERSION__,
  appSettings: APP_SETTINGS, dataPalette: DATA_PALETTE_ROW, about: { sections: ABOUT_SECTIONS }, settingsHosts: {
    health,
    figures: {
      font: { value: () => plotText().font, set: (name) => setPlotTextDefault({ font: name }), default: BUILT_IN_PLOT_TEXT.font },
      mathFont: { value: () => plotText().mathFont, set: (name) => setPlotTextDefault({ mathFont: name }), default: BUILT_IN_PLOT_TEXT.mathFont },
    },
    export: {
      value: () => exportDefaults().overwrite, set: (next) => setExportDefault({ overwrite: next }), default: BUILT_IN_EXPORT.overwrite, note: "Originals stay.",
      figure: { value: () => settings.figureDefaults, set: (change) => store.updateSettings({ figureDefaults: { ...settings.figureDefaults, ...change } }), formats: PLOT_EXPORT_FORMATS },
    },
  },
  documents: {
    create: () => new PlotDocument(untitledName(documents)),
    open: async (path) => { await (path ? openRecent(path) : open()); return null; },
    save: async (doc, as, why) => { await save(doc, as, why === "autosave"); },
    close: allowClose,
    moved: movedDocument,
    show: showDocument,
    // createApp runs autosave, drafts and their recovery, the close guard, the edited mark and title, and the files given
    // to the window (forge-shell 2.7.19); these hooks say what PlotForge's documents are.
    hasWork,
    draft: documentDraft,
    restore: restoreDraft,
    openFile: openIncoming,
    accept: OPEN_ACCEPT.split(","),
  },
  imports: { ...IMPORTS, open: importChosen },
  // The work surface; the welcome screen covers it while no document is open.
  stage: (host) => { host.append(Object.assign(document.createElement("div"), { id: "work-surface", className: "work-surface" })); },
  // The inspector as parts (forge-shell parts): the shell draws them and draws them again when the key changes.
  // It asks for them before `documents.show` sets `active`, so they are made for the frame's own document (DEF-164).
  inspector: { parts: () => (ready ? inspector.parts(app.active()) : { key: "none", sections: [] }) },
  consolePanes: [
    // The selected image's regions and what Measure takes (forge-shell 9.0.0: they left the inspector, which holds the image's own rows).
    { name: "measure", mode: "menu", menu: measurePane.spec, ready: (pane) => measurePane.ready(pane), onSelect: () => measurePane.render(true) },
    { name: "results", mode: "menu", menu: resultsPanel.spec, ready: (pane) => resultsPanel.ready(pane), onSelect: () => resultsPanel.render(), actions: RESULT_ACTIONS },
    // The Fits tab is off for now (an open item): its pane stays hidden and is not offered.
    { name: "charts", mode: "menu", menu: chartsPane.spec, ready: (pane) => chartsPane.ready(pane), onSelect: () => chartsPane.render(true) },
  ],
  run, command: execute, toolbar: TOOLBAR,
  status: statusState,
  menuState: () => (ready ? menuHookState(menuState()) : { hasSelection: false }),
  messages: logOf,
});
({ store } = app);
settings = store.settings;

/**
 * The shell's eyedropper (4.1.0) over the work surface: it owns the mode, the crosshair and the averaging square; a
 * click on an image reads the colour of its result there, averaged over the square, for the colour threshold.
 */
const eyedropper = createEyedropper(toolModes, {
  surface: $("work-surface"), size: picker.size, onSize: (n) => { picker.size = n; refresh(); },
  scale: () => workspace.viewport().scale,
  toContent: (clientX, clientY) => {
    if (!active) return null;
    const rect = workspace.canvas.getBoundingClientRect();
    const [x, y] = workspace.viewport().toWorld(clientX - rect.left, clientY - rect.top);
    return objectAt(active.project.images, x, y) ? { x, y } : null;
  },
  onPick: (x, y) => {
    // The shell floors the content point; the pixel's centre is used to find the image and its pixel.
    const image = active ? objectAt(active.project.images, x + 0.5, y + 0.5) : null;
    const ready = image ? active!.ready(image.id) : null;
    if (!image || !ready) return;
    colourPicked(image, ((x + 0.5 - image.x) * ready.working.widthPx) / image.width, ((y + 0.5 - image.y) * ready.working.heightPx) / image.height);
  },
});
/**
 * The plot point under the pointer, or the one chosen, described once (forge-shell hover details): its series' name, then
 * X, Y, its error and label, in the status bar and, while the pointer is on it, in the shell's hover card.
 */
const pointDetails = createHoverDetails({ noun: "point", statusBar: app.status, card: () => settings.hoverCard });
const workspace = new Workspace($("work-surface"), {
  document: () => active, mac,
  cellsChosen: (id, cells) => finishPick(id, cells),
  dropCells: (plotId, at) => {
    const link = active?.selectedColumn ? active.dataLink(active.selectedColumn.id) : null;
    const result = plotId ? addChosenToPlot(plotId) : link ? createPlot("scatter", link.id, at) : { ok: false, text: "Choose cells first." };
    if (plotId && result.ok && active) { active.selection = new Set([plotId]); active.selectedColumn = null; refresh(); }
    report(result.text, result.ok ? "info" : "error");
  },
  plotPartChosen: () => { inspector.revealPart(active); refreshStatus(); },
  selectionChanged: () => { if (active?.selectedColumn && !active.selection.has(active.selectedColumn.id)) active.selectedColumn = null; refresh(); refreshStatus(); },
  selectCells: (id, cells, key) => {
    if (!active) return;
    active.selectedColumn = cells || key ? { id, column: key, cells } : null;
    // The cells stay the last chosen while a plot is selected, so that a series can take them.
    if (active.selectedColumn && !selectionEmpty(cells)) active.lastCells = active.selectedColumn;
    refresh(); refreshStatus(); workspace.draw();
  },
  chooseSheet: (id, sheet) => { const link = active?.dataLink(id); if (link && link.read.sheet !== sheet) { const result = setDataRead(id, { sheet, range: null }); if (result) report(result, "info"); } },
  reloadData: (id) => void reloadData(id),
  contextMenu: (target, x, y) => {
    const entries = target.kind === "cells" ? cellsMenu(target.dataId, target.column, x, y)
      : target.kind === "region" ? (active && stepImage() ? measurePane.menuOf(active, stepImage()!, target.roiId) : [])
      : target.kind === "annotation" ? annotationMenuOf(target.imageId, target.ids)
      : target.kind === "workspace" ? surfaceMenu() : target.kind === "object" ? objectMenu(target.id)
      : plotPartMenu(target.plotId, active?.selectedPart() ?? { kind: "plot" });
    // What the right-click chose is drawn in the inspector first: its scroll would close a menu opened before it.
    if (entries.length) requestAnimationFrame(() => showContextMenu(x, y, entries));
  },
  edited: (before) => { if (active) edited(active, before); },
  viewChanged: refreshStatus,
  roiDrawn: (imageId, roi) => report(addRoi(imageId, roi), "info"),
  dataPalette: chosenPalette,
  report: (message) => report(message, "error"),
  renameRoi: (imageId, roiId, name) => { selectRoi(imageId, roiId); changeRoi(roiId, name ? { name, showName: undefined } : { showName: false }); },
  cropDrawn: (imageId, box) => report(addCrop(imageId, box), "info"),
  cropEdit,
  previewCrop: (edit, box) => { Object.assign(edit.step, box); Object.assign(edit.image, resultSize(edit.image)); refreshStatus(); },
  cropEdited,
  scaleBar: surfaceScaleBar,
  roiSelected: (imageId, roiId) => selectRoi(imageId, roiId),
  nodeMenu: (entries, x, y) => showContextMenu(x, y, partMenu({ actions: entries })),
  leaveTool: () => setTool("select"),
  placePlot: (kind, x, y) => { const result = insertPlot(kind, { x, y }); report(result.text, result.ok ? "info" : "error"); setTool("select"); },
  annotate: (plotId, item) => {
    editActive((doc) => { const owner = doc.annotated(plotId); if (owner) owner.annotations = [...(owner.annotations ?? []), item]; });
    choosePart(plotId, { kind: "annotation", ids: [item.id] });
    report(`Added ${item.kind === "arrow" ? "an arrow" : item.kind === "line" ? "a line" : "a text"} to ${active?.annotated(plotId)?.name ?? "the plot"}.`, "info");
  },
  retypeAnnotation: (plotId, id, text) => {
    if (!text.trim()) { report(removeAnnotations(plotId, [id]), "info"); return; }
    editAnnotations(plotId, [id], (item) => (item.kind === "text" ? { ...item, text } : item));
  },
  hint: (text) => { hint = text; refreshStatus(); },
  showMask: () => showMask,
  pointHovered: (lines, pointer) => { pointHovering = !!lines; pointDetails.show(lines ?? chosenPointLines(), lines ? pointer : undefined); },

  pointerMoved: (image, pixel) => {
    const next = image && pixel ? { image, pixel } : null;
    if (JSON.stringify(next?.pixel) === JSON.stringify(pointer?.pixel)) return;
    pointer = next;
    refreshStatus();
  },
});
const inspector = new Inspector($("inspector"), {
  renameDocument: (name) => { const result = renameDocument(name); if (!result.startsWith("Renamed")) report(result, "error"); },
  renameImage: (id, name) => editActive((doc) => { const image = doc.image(id); if (image) image.name = name; }),
  setSnap,
  moveImage: (id, x, y) => moveImage(id, x, y),
  turnImage: (id, degrees) => turnImage(id, degrees),
  addStep: (item) => { const result = stepAction(`document.step.add.${item}`); if (result) report(result, "info"); },
  removeStep: (id) => report(removeStep(id), "info"),
  setStepEnabled: (id, enabled) => { setStepEnabled(id, enabled); },
  moveStep: (from, to) => { moveStep(from, to); },
  selectStep: (id) => { const image = stepImage(); if (active && image) { active.currentStep.set(image.id, id); refresh(); } },
  changeStep,
  beginPreview: () => active?.snapshot() ?? "",
  // While a slider moves, the result is drawn without a new undo step; its release records one.
  previewStep: (id, change) => { const step = stepImage()?.steps.find((item) => item.id === id); if (step) { Object.assign(step, change); workspace.draw(); refreshStatus(); } },
  endPreview: (before) => { if (active) edited(active, before); },
  importImages: () => void importImages(),
  setDataRead: (id, patch) => { const result = setDataRead(id, patch); if (result) report(result, "info"); },
  selectName,
  nameChosen: (text) => { const result = nameChosen(text); if (result.text) report(result.text, result.ok ? "info" : "error"); },
  setNameUnit: (id, text) => { const result = setNameUnit(id, text); report(result.text, result.ok ? "info" : "error"); },
  removeName,
  nameFromFirstRow: () => { const result = nameFromFirstRow(); report(result.text, result.ok ? "info" : "error"); },
  pick: startPick,
  templates: () => plotTemplates().map((item) => item.name),
  dataPalette: chosenPalette,
  saveTemplate: (id) => { const result = saveTemplate(id); report(result.text, result.ok ? "info" : "error"); },
  applyTemplate: (id, name) => { const result = applyTemplateTo(id, name); report(result.text, result.ok ? "info" : "error"); },
  batchPlot: (id, sheets) => { const result = batchPlot(id, sheets); report(result.text, result.ok ? "info" : "error"); },
  setCellRole: (cells, role) => { active?.cellRoles.set(cellsKey(cells), role); refresh(); },
  addChosenToPlot: (id) => { const result = addChosenToPlot(id); report(result.text, result.ok ? "info" : "error"); },
  renameData,
  relinkData: (id) => void relinkData(id),
  placeData,
  editPlot,
  // The inspector's Export… always opens the export window (forge-shell DEC-068); File › Export writes at once.
  exportSelection: () => runExport(true),
  appCalibration: () => settings.appCalibration,
  setThreshold: (next) => { const result = setThreshold(next, numberText); if (result) report(result, "info"); },
  // While a slider moves, the mask is drawn without a new undo step; its release records one.
  setDisplay: (next) => { const image = stepImage(); if (image) editActive((doc) => { const target = doc.image(image.id)!; if (next) target.display = next; else delete target.display; }); },
  previewDisplay: (next) => { const image = stepImage(); if (image) { image.display = next; workspace.draw(); } },
  // Drawn live from the Threshold step's own phase (the phases `doc.phase` gives are copies with the mask steps folded in).
  previewThreshold: (next) => {
    const image = stepImage(), phase = image && active ? active.phase(image) : null;
    const target = phase ? thresholdStep(image!.steps)?.phases.find((item) => item.id === phase.id) : undefined;
    if (target) { target.threshold = rangeOnly(next); workspace.draw(); }
  },
  addPhase: () => report(addPhase(undefined, numberText), "info"),
  removePhase: (id) => report(removePhase(id), "info"),
  selectPhase,
  changePhase: (id, patch) => { const result = changePhase(id, patch); if (result) report(result, "info"); },
  setMaskDisplay,
  addFit: (plotId, seriesId, kind) => { addFit(plotId, seriesId, kind); },
  addArea: (plotId) => { addArea(plotId); },
  removeAreas: (plotId, ids) => report(removeAreas(plotId, ids), "info"),
  choosePart, markPart: (plotId, part) => workspace.markPart(plotId, part), partMenu: plotPartMenu,
  copyText: (text, what) => { navigator.clipboard.writeText(text).then(() => report(`Copied ${what}.`, "info"), () => report(`Could not copy ${what}.`, "error")); },
  editCrop: () => setTool("crop"),
  calibrateFromLine: (roiId) => { const result = calibrateFromLine(roiId, undefined, undefined, numberText); if (result) report(result, "info"); },
  setCalibration: (target, next) => { const result = setCalibration(target, next, numberText); if (result) report(result, "info"); },
  report: (text, kind) => report(text, kind),
  pickColour, pickFrom,
  setPickSize: (size) => eyedropper.setSize(size),
  changeRoi,
  measure: () => plotMeasure(new OffscreenCanvas(1, 1).getContext("2d")!),
  reveal: (section) => app.revealInspector(section),
  part: (id) => app.inspectorPart(id),
  addLabel: () => report(addLabel(), "info"),
  editAnnotations,
  removeAnnotations: (ownerId, ids) => report(removeAnnotations(ownerId, ids), "info"),
});
ready = true;

// The work surface is a canvas: it is drawn again when the theme changes (System follows the system's) or a panel moves.
new MutationObserver(() => requestAnimationFrame(() => workspace.draw())).observe(document.body, { attributes: true, attributeFilter: ["data-theme", "data-inspector-side"] });
store.onSettingsChange(() => {
  applyPlotText(); applyDataPalette(); applyObjectShadows(); requestAnimationFrame(() => workspace.draw()); app.redrawInspector(); measurePane.render();
});
applyDataPalette();
applyPlotText();
applyObjectShadows();
app.refresh();
