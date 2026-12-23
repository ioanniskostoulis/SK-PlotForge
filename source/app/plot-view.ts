// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Plots in the interface: each is drawn on the work surface as a figure on paper, white with black ink in every
// appearance, at print size at 100% (plot.ts lays it out in points), and the inspector's Plot mode edits its title,
// legend, axes, series and placement. The numbers come from the worksheets each time the plot is drawn.
import { dateReason, formatReason, numberText, readNumber } from "forge-shell/app/formats";
import type { GroupPart, ListItem, ListSelection, RowPart, SectionPart } from "forge-shell/app/parts";

import { roleFont } from "forge-shell/app/fonts";
import { drawTextRuns } from "forge-shell/app/text-math";
import { canvasBytes, rasterSize } from "forge-shell/app/raster-export";
import { effectiveBackground, figureTitle, type FigureOptions } from "forge-shell/app/export-settings";
import type { DrawnFigure } from "forge-shell/app/export-figures";
import { setWaiting } from "forge-shell/app/controls";
import { showContextMenu, type MenuEntry } from "forge-shell/app/context-menu";
import { type PartStep } from "forge-shell/app/properties";
import { DEFAULT_NUMBER_FORMAT } from "forge-shell/app/number-format";
import {
  axisTitle, CONNECT_NAMES, DASH_NAMES, LINE_CONNECTS, rangeLabel, rangeName, parseReference, type ReferenceSheet, seriesName, seriesReference, setSeriesRows, LINE_DASHES, PLOT_KIND_NAMES, PLOT_KINDS, PLOT_SIZE, PLOT_STYLE, plotScene, plotSvg,
  PT, resolvePlot, AXIS_FORMATS, AXIS_FORMAT_NAMES, type AxisFormat, LABEL_ANGLES, type LabelAngle, TICK_MARKS, TICK_MARK_NAMES, tickMarks, type TickMark, axisNumbers, SERIES_AXES, SERIES_AXIS_NAMES, SERIES_X_AXES, SERIES_X_AXIS_NAMES, type SeriesXAxis, rowsText, parseRowsInput, SYMBOL_NAMES, SYMBOL_SHAPES, scaleLabel, SHEET, type AxisScale, minorParts, minorStepFits, tickLabel,
  type CellRange, type LineConnect, type PlotSources, type DrawnSeries, type SeriesData, type FitKind, type FitResult, type SeriesFit,
  pointMarker, chosenPoints, LEGEND_PLACES, LEGEND_BACKS, type LegendPlace, type LegendBack, swapAxes, textFamily, type PlotPart, DEFAULT_FIT, FIT_KINDS, FIT_NAMES, FIT_WINDOWS, hasOrder, isSmoothing, plotSheet, type LineDash, type MeasureText, type PlotAxis, type PlotKind, type PlotScene, type PlotSeries, type ProjectData, type ProjectPlot, type SceneItem,
  type SeriesAxis, type SymbolShape, samePart, partName, annotationName, areaAxes, areaName, type PlotAxisKey, type AxisLink, linkDefault, linkMap, linkProblem, 
} from "../engine";
import { placementRows } from "./placement-view";
import { buttonRow, checkRow, drawnPart, emptyNote, readNumbers, readRow, readUtcDate, renameRow, selectRow, textValueRow, ungrouped, utcDateText } from "./fields";
import { annotationColours, annotationSettings } from "./annotation-view";
import { areaColours, areaSettings } from "./area-view";
import { breakable, breakSettings } from "./break-view";
import { crisp } from "./crisp";
import { dataColourRow, fitSections, plotColours, seriesFitRows } from "./fitting-view";

const font = (px: number, family: string = PLOT_STYLE.font) => `${px}px ${family}`;

/** A text's ink in content pixels in the plot's font, from a context: its advance width and its letters' reach. */
export function plotMeasure(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): MeasureText {
  return (text, pt, family) => {
    ctx.font = font(pt * PT, family ?? textFamily(text));
    const metrics = ctx.measureText(text);
    return { width: metrics.width, ascent: metrics.actualBoundingBoxAscent, descent: metrics.actualBoundingBoxDescent };
  };
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/**
 * Draw a scene on a canvas, its origin at (x, y) in the context's space. Crisp lines are put on whole device pixels
 * under the context's transform, so the frame and ticks stay sharp at any zoom and in a print-resolution export;
 * everything else is drawn as vectors, so nothing is a scaled bitmap.
 */
export function drawScene(ctx: Context, scene: PlotScene, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  drawItems(ctx, scene.items);
  ctx.restore();
}

/** Draw scene items at the context's origin. */
export function drawItems(ctx: Context, items: readonly SceneItem[]): void {
  for (const item of items) {
    if (item.kind === "clip") {
      ctx.save();
      ctx.beginPath();
      for (const box of item.parts ?? [item]) ctx.rect(box.x, box.y, box.width, box.height);
      ctx.clip();
      drawItems(ctx, item.items);
      ctx.restore();
      continue;
    }
    if (item.kind === "text") {
      ctx.save();
      ctx.translate(item.x, item.y);
      if (item.rotate) ctx.rotate((item.rotate * Math.PI) / 180);
      ctx.font = `${item.weight ?? 400} ${font(item.size, item.family)}`;
      ctx.fillStyle = item.colour;
      ctx.textAlign = item.anchor === "start" ? "left" : item.anchor === "end" ? "right" : "center";
      ctx.textBaseline = "alphabetic";
      // On an image, the dark edge first, under the letters.
      if (item.edge) {
        ctx.strokeStyle = item.edge.colour;
        ctx.lineWidth = item.edge.width;
        ctx.lineJoin = "round";
        if (item.runs) for (const run of item.runs) { ctx.save(); ctx.font = `${item.weight ?? 400} ${font(run.size, run.family)}`; ctx.textAlign = "left"; ctx.strokeText(run.text, run.dx, item.dy + run.dy); ctx.restore(); }
        else ctx.strokeText(item.text, 0, item.dy);
      }
      if (item.runs) drawTextRuns(ctx, item.runs, 0, item.dy, item.weight);
      else ctx.fillText(item.text, 0, item.dy);
      ctx.restore();
      continue;
    }
    // Crisp lines: a width of whole device pixels, and positions on them.
    const pen = item.crisp && item.stroke ? crisp(ctx as CanvasRenderingContext2D, item.stroke.width) : null;
    const px = (value: number) => (pen ? pen.x(value) : value), py = (value: number) => (pen ? pen.y(value) : value);
    ctx.beginPath();
    if (item.kind === "rect") ctx.rect(px(item.x), py(item.y), px(item.x + item.width) - px(item.x), py(item.y + item.height) - py(item.y));
    else for (const op of item.ops) {
      if (op.op === "Z") ctx.closePath();
      else if (op.op === "circle") { ctx.moveTo(op.x + op.r, op.y); ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2); }
      else if (op.op === "M") ctx.moveTo(px(op.x), py(op.y));
      else if (op.op === "C") ctx.bezierCurveTo(px(op.x1), py(op.y1), px(op.x2), py(op.y2), px(op.x), py(op.y));
      else ctx.lineTo(px(op.x), py(op.y));
    }
    const faint = item.kind === "path" && item.opacity !== undefined;
    if (faint) { ctx.save(); ctx.globalAlpha *= item.opacity!; }
    if (item.fill) { ctx.fillStyle = item.fill; ctx.fill(); }
    if (item.stroke) {
      ctx.strokeStyle = item.stroke.colour;
      ctx.lineWidth = pen ? pen.width : item.stroke.width;
      ctx.setLineDash(item.stroke.dash as number[]);
      ctx.lineCap = item.kind === "path" ? item.cap : "butt";
      ctx.lineJoin = item.kind === "path" ? item.join : "miter";
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (faint) ctx.restore();
  }
}

/**
 * A chosen series or point drawn again in the selection colour, over the plot, as it is drawn (so it keeps its size
 * and place at any zoom): a series' line, error bars, columns and markers; a point's marker or column.
 */
export function chosenItems(scene: PlotScene, plot: ProjectPlot, part: PlotPart, colour: string): SceneItem[] {
  if (part.kind === "series") {
    const recolour = (item: SceneItem): SceneItem | null => {
      if (item.kind === "clip") { const inner = item.items.map(recolour).filter((each): each is SceneItem => !!each); return inner.length ? { ...item, items: inner } : null; }
      if ((item.kind !== "rect" && item.kind !== "path") || item.series !== part.series) return null;
      return { ...item, ...(item.fill ? { fill: colour } : {}), ...(item.stroke ? { stroke: { ...item.stroke, colour } } : {}) };
    };
    return scene.items.map(recolour).filter((each): each is SceneItem => !!each);
  }
  // A fit (its curve and its label), an axis (its line, ticks, labels and title), an axis title, the title or the legend: its own
  // lines and text drawn again in the selection colour, as a series is; never a box about it.
  if (part.kind === "fit" || part.kind === "axis" || part.kind === "axis-title" || part.kind === "legend" || part.kind === "title" || part.kind === "annotation" || part.kind === "shade") {
    const recolour = (item: SceneItem): SceneItem | null => {
      if (item.kind === "clip") { const inner = item.items.map(recolour).filter((each): each is SceneItem => !!each); return inner.length ? { ...item, items: inner } : null; }
      const own = samePart(item.part ?? null, part) || (part.kind === "axis" && item.part?.kind === "axis-title" && item.part.axis === part.axis) || (part.kind === "annotation" && item.part?.kind === "annotation" && part.ids.includes(item.part.ids[0])) || (part.kind === "fit" && item.kind === "path" && item.fit === part.fit);
      if (!own) return null;
      if (item.kind === "text") return { ...item, colour };
      return { ...item, ...(item.fill ? { fill: colour } : {}), ...(item.stroke ? { stroke: { ...item.stroke, colour } } : {}) };
    };
    const own = scene.items.map(recolour).filter((each): each is SceneItem => !!each);
    return part.kind === "axis" ? [recolour(scene.axisLines[part.axis])!, ...own] : own;
  }
  const indices = chosenPoints(part);
  const series = "series" in part ? plot.series.find((item) => item.id === part.series) : undefined;
  const target = series ? scene.targets.find((item) => "points" in item && item.part.series === series.id) : undefined;
  if (!series || !target || !("points" in target)) return [];
  return target.points.filter((point) => indices.includes(point.index))
    .map((point): SceneItem => (point.bar ? { kind: "rect", ...point.bar, fill: colour } : pointMarker(series, point.x, point.y, scene, colour)));
}

/** The resize grip's reach from the bottom-right corner, in view pixels. */
const GRIP_PX = 14;

/** Whether a point (content pixels) is on a plot's resize grip, at the view's scale. */
export function onPlotGrip(plot: ProjectPlot, x: number, y: number, scale: number): boolean {
  const reach = GRIP_PX / scale;
  return x <= plot.x + plot.width && y <= plot.y + plot.height && x >= plot.x + plot.width - reach && y >= plot.y + plot.height - reach;
}

/**
 * Draw a plot on the work surface in content pixels (the context carries the view's zoom), from its scene (plotScene),
 * so that it is what an export gives. A plot none of whose series can be drawn says why, as a worksheet's missing note does; an export
 * leaves the plot area empty. The grip shows while it is
 * selected.
 */
export function drawPlot(ctx: CanvasRenderingContext2D, plot: ProjectPlot, sources: PlotSources, selected: boolean, scale: number, quiet: string, chosen: { part: PlotPart; colour: string } | null = null,
  hovered: { part: PlotPart; colour: string } | null = null): PlotScene {
  const box = plot, scene = plotScene(plot, sources, plotMeasure(ctx));
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.width, box.height);
  ctx.clip();
  drawScene(ctx, scene, box.x, box.y);
  if (chosen) drawScene(ctx, { ...scene, items: chosenItems(scene, plot, chosen.part, chosen.colour) }, box.x, box.y);
  // The point under the pointer, drawn again in the selection colour as a chosen point is.
  if (hovered) drawScene(ctx, { ...scene, items: chosenItems(scene, plot, hovered.part, hovered.colour) }, box.x, box.y);
  if (scene.message) {
    // A note to the user, not part of the figure: as a worksheet's "is missing" note, in the interface face at its size
    // and weight and the quiet colour; never exported.
    ctx.font = roleFont("ui", SHEET.font);
    ctx.fillStyle = quiet;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(scene.message.text, box.x + scene.message.x, box.y + scene.message.y);
  }
  if (selected) {
    ctx.strokeStyle = quiet;
    ctx.lineWidth = 1 / scale;
    ctx.beginPath();
    for (const inset of [5, 10]) { ctx.moveTo(box.x + box.width - inset / scale, box.y + box.height - 3 / scale); ctx.lineTo(box.x + box.width - 3 / scale, box.y + box.height - inset / scale); }
    ctx.stroke();
  }
  ctx.restore();
  return scene;
}

/**
 * An exported plot's own title: what is typed in its Title properties, whether it is shown or not (never its name). The
 * export window's empty Title field shows it in grey; whether it is drawn is Show title (`exportShowsTitle`).
 */
export const exportTitleOf = (plot: ProjectPlot): string => plot.title.trim();

/** Whether a plot's export draws its title: the plot's own Show title, as in the app. */
export const exportShowsTitle = (plot: ProjectPlot): boolean => plot.showTitle !== false;

/** A plot's scene as exported with the shell's figure options: its title (`figureTitle`), margin, ground and border. */
function exportScene(plot: ProjectPlot, sources: PlotSources, options: FigureOptions): { scene: PlotScene; transparent: boolean } {
  const probe = new OffscreenCanvas(1, 1).getContext("2d")!;
  const transparent = effectiveBackground(options.background, options.format) === "transparent";
  const scene = plotScene({ ...plot, title: figureTitle(options, exportTitleOf(plot)), showTitle: true }, sources, plotMeasure(probe), {}, 0, { margin: options.margin, transparent, border: options.border });
  return { scene, transparent };
}

/** A scene rasterised at the resolution (its content pixels are 96 to the inch), refused with a sentence when it is too large to draw. */
function sceneCanvas(scene: PlotScene, dpi: number, page = false): OffscreenCanvas | HTMLCanvasElement {
  const size = rasterSize(scene.width, scene.height, dpi, "the export window");
  if ("error" in size) throw new Error(size.error);
  const canvas = page ? Object.assign(document.createElement("canvas"), { width: size.width, height: size.height }) : new OffscreenCanvas(size.width, size.height);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / scene.width, canvas.height / scene.height);
  drawScene(ctx, scene, 0, 0);
  return canvas;
}

/**
 * A plot as the shell's export template draws it (`exportFigures`): the scene at the resolution, its size on paper in
 * millimetres (px ÷ 96 × 25.4), and the same scene as SVG. The canvas is the page's: the window's preview reads it
 * with `toDataURL`, which an OffscreenCanvas has not.
 */
export function plotExportFigure(plot: ProjectPlot, sources: PlotSources, options: FigureOptions): DrawnFigure {
  const { scene, transparent } = exportScene(plot, sources, options);
  const mm = (px: number) => (px / 96) * 25.4;
  return { canvas: sceneCanvas(scene, options.dpi, true), size: { width: mm(scene.width), height: mm(scene.height) }, transparent, svg: () => plotSvg(scene) };
}

/**
 * A plot as the bytes of its export with the shell's figure options (Copy as image, the Terminal): an SVG of its scene,
 * or the scene rasterised at the resolution as PNG or JPEG, with that resolution recorded, so that it is placed at print size.
 */
export async function plotExportBytes(plot: ProjectPlot, sources: PlotSources, options: FigureOptions): Promise<Uint8Array> {
  const { scene } = exportScene(plot, sources, options);
  if (options.format === "svg") return new TextEncoder().encode(plotSvg(scene));
  return canvasBytes(sceneCanvas(scene, options.dpi), options.format === "jpeg" ? "jpeg" : "png", { quality: options.quality, dpi: options.dpi });
}

// =====================================================================================================================
// THE INSPECTOR'S PLOT MODE                                                      @anchor plot-view.the-inspector-s-plot
// =====================================================================================================================

export interface PlotSectionsHost {
  /** The part of the plot chosen (the plot itself until a part is chosen). */
  part: PlotPart;
  /** Choose a part of the plot, as a click on it on the plot does: the inspector then shows its Properties. */
  choose(part: PlotPart): void;
  /** Mark a part on the plot while the pointer is over its line in the inspector; null clears the mark. */
  mark(part: PlotPart | null): void;
  /** A part's context menu, the same on the plot and on its line (`partMenu`). */
  menu(part: PlotPart): MenuEntry[];
  /** Change the plot as one undoable edit. */
  edit(id: string, change: (plot: ProjectPlot) => void): void;
  report(text: string, kind: "info" | "error"): void;
  /** The cells last chosen in a worksheet, one range per column, and how they are written; null with none. */
  chosenCells(): { ranges: CellRange[]; text: string } | null;
  /** Add the chosen cells to the plot as series. */
  addChosen(plotId: string): void;
  /** Wait for cells chosen in a worksheet to become a series' X, Y or error; the field waiting, if any. */
  pick(plotId: string, seriesId: string | null, which: "x" | "y" | "error" | "labels" | null): void;
  /** The field waiting for cells; seriesId null: the plot waits for cells to make new series of. */
  picking: { seriesId: string | null; which: "x" | "y" | "error" | "labels" } | null;
  /** The worksheets, for typed references (Sheet!B2:B40). */
  sheets: readonly ReferenceSheet[];
  /** Saved templates by name; save this plot's look, give it one; batch plotting of the ticked sheets. */
  templates: readonly string[];
  /** The app's data palette (Settings › General › Data colours). */
  dataPalette: string;
  saveTemplate(plotId: string): void;
  applyTemplate(plotId: string, name: string): void;
  batchPlot(plotId: string, sheetIds: string[]): void;
  /** Sheets unticked for batch plotting, this session. */
  batchOff: Set<string>;
  /** Add a fit of a kind to a series and make it the series' current fit. */
  addFit(plotId: string, seriesId: string, kind: FitKind): void;
  /** Shade an area of the plot, from the series chosen or the first one to the X axis, and choose it. */
  addArea(plotId: string): void;
  /** Take several shaded areas off the plot as one undoable edit (OPEN-334). */
  removeAreas(plotId: string, ids: readonly string[]): void;
  /** Take several annotations off the plot as one undoable edit. */
  removeAnnotations(plotId: string, ids: readonly string[]): void;
  copy(text: string, what: string): void;
  /** How the plot's text is measured, for the headroom its legend takes (a canvas in the page). */
  measure(): MeasureText;
}

/** A value typed for an axis, by `read`: null for empty or "auto", NaN when it cannot be read. */
const typedAxis = (text: string, read: (text: string) => number): number | null => (/^\s*(auto)?\s*$/i.test(text) ? null : read(text));

/** A linked axis' ticks as typed: 1 to 50 numbers parted by spaces, null for empty or auto, or the message of what is wrong. */
export function typedTicks(text: string): number[] | null | string {
  if (/^\s*(auto)?\s*$/i.test(text)) return null;
  const values = readNumbers(text);
  if (!values.every(Number.isFinite)) return `Enter numbers parted by spaces, such as ${ungrouped(0.5)} ${ungrouped(1.5)}, or leave it empty for auto.`;
  return values.length > 50 ? "Enter at most 50 ticks." : values;
}

const AXIS_KEYS = { x: "xAxis", y: "yAxis", y2: "y2Axis", x2: "x2Axis" } as const;

/** Sheets the batch group lists: a group holds 40 rows at most, so a longer list is offered by its first sheets. */
const BATCH_SHEETS = 24;

/**
 * The selected plot's sections (forge-shell Properties follow the selection): the chosen part's Properties, under its
 * path (Plot › Series 2), and for a fit its Fit section. The plot itself lists its parts
 * (title, legend, axes, series) as one line each, so the inspector stays one screen tall however many series there are;
 * a line or the part on the plot chooses it.
 */
export function plotSections(host: PlotSectionsHost, plot: ProjectPlot, others: readonly ProjectPlot[], sources: PlotSources): SectionPart[] {
  // The axes as drawn: with the headroom the scene left for the legend.
  const scene = plotScene(plot, sources, host.measure()), { headroom } = scene;
  const { problems, x, y, y2, x2, columns, drawn } = resolvePlot(plot, sources, headroom);
  const label = (series: PlotSeries) => seriesName(series, rangeName(sources.names, series.y), seriesReference(series, sources));
  const axisLabels: Record<PlotAxisKey, string> = { x: x2 ? "Bottom X axis" : "X axis", x2: "Top X axis", y: y2 ? "Left Y axis" : "Y axis", y2: "Right Y axis" };
  const scales = { x, y, x2, y2 }, axisColumns = { x: columns.x, y: columns.y, x2: columns.x2, y2: columns.y2 };
  let part = host.part;
  // A part no longer there (an axis removed, a fit deleted) leaves the plot chosen.
  if (part.kind === "axis" && !scales[part.axis]) part = { kind: "plot" };
  const given = part;
  const seriesId = "series" in given ? given.series : given.kind === "fit" ? given.of : null;
  const partSeries = seriesId ? plot.series.find((item) => item.id === seriesId) : undefined;
  const partFit = given.kind === "fit" ? partSeries?.fits.find((fit) => fit.id === given.fit) : undefined;
  if ((("series" in part) || part.kind === "fit") && !partSeries) part = { kind: "plot" };
  if (part.kind === "fit" && !partFit) part = partSeries ? { kind: "series", series: partSeries.id } : { kind: "plot" };
  const areas = plot.areas ?? [], partArea = part.kind === "shade" ? areas.find((item) => item.id === (part as { area: string }).area) : undefined;
  if (part.kind === "shade" && !partArea) part = { kind: "plot" };
  const chosen = part, notes = plot.annotations ?? [];
  const seriesIndex = partSeries ? plot.series.indexOf(partSeries) : -1;
  const path: PartStep[] = [{ label: plot.name, select: () => host.choose({ kind: "plot" }) }];
  if (chosen.kind === "axis") path.push({ label: axisLabels[chosen.axis] });
  else if (chosen.kind === "title" || chosen.kind === "legend") path.push({ label: chosen.kind === "title" ? "Title" : "Legend" });
  else if (chosen.kind === "annotation" || chosen.kind === "shade") path.push({ label: partName(chosen, plot.series, notes, areas) });
  else if (partSeries) {
    path.push({ label: `Series ${seriesIndex + 1}`, select: () => host.choose({ kind: "series", series: partSeries.id }) });
    if (chosen.kind === "fit" && partFit) path.push({ label: `Fit ${partSeries.fits.indexOf(partFit) + 1}` });
    else if (chosen.kind === "point" || chosen.kind === "points") path.push({ label: partName(chosen, plot.series).replace(/ of series \d+$/, "") });
  }
  // The last step is the part itself, never a link.
  delete path[path.length - 1].select;
  const properties = (rows: readonly RowPart[], groups?: readonly GroupPart[]): SectionPart => ({ key: "subject", title: "Properties", place: "properties", rows, ...(groups ? { groups } : {}), properties: { path } });
  const report = (message: string) => host.report(message, "error");
  const line = (target: PlotPart, name: string, detail: string, extra: MenuEntry[] = []): ListItem => ({
    id: name, name, detail, select: () => host.choose(target), hover: (on) => host.mark(on ? target : null), menu: () => [...extra, ...host.menu(target)],
  });
  // The Plot section, always on top: its name, Choose cells, a worksheet that is gone, and its parts one line each, the
  // chosen one marked. The chosen part's settings are the Properties under it, so neither is crowded.
  const axisDetail = (key: PlotAxisKey) => { const scale = scales[key]!; return plot[AXIS_KEYS[key]].link ? "Linked" : scale.categories ? "Categories" : plot[AXIS_KEYS[key]].log ? "Log" : scale.format === "date" ? "Date" : "Linear"; };
  const entries: { target: PlotPart; name: string; detail: string; extra?: MenuEntry[] }[] = [
    { target: { kind: "title" }, name: "Title", detail: plot.showTitle === false ? "Hidden" : plot.title || "None", extra: [{ label: plot.showTitle === false ? "Show" : "Hide", action: () => host.edit(plot.id, (target) => { if (plot.showTitle === false) delete target.showTitle; else target.showTitle = false; }) }] },
    { target: { kind: "legend" }, name: "Legend", detail: plot.legend ? LEGEND_PLACES[plot.legendPlace] : "Hidden", extra: [{ label: plot.legend ? "Hide" : "Show", action: () => host.edit(plot.id, (target) => { target.legend = !plot.legend; }) }] },
    // Top to bottom, then left to right: Top X, Bottom X, Left Y, Right Y.
    ...([...(x2 ? ["x2"] : []), "x", "y", ...(y2 ? ["y2"] : [])] as PlotAxisKey[]).map((key) => ({ target: { kind: "axis", axis: key } as PlotPart, name: axisLabels[key], detail: axisDetail(key) })),
    ...plot.series.map((series, index) => {
      const points = drawn.find((item) => item.series === series)?.data.xs.length;
      const problem = problems.find((item) => item.series === series);
      return { target: { kind: "series", series: series.id } as PlotPart, name: `${index + 1}. ${label(series)}`, detail: problem ? "Not drawn" : points !== undefined ? `${numberText(points)} point${points === 1 ? "" : "s"}` : "" };
    }),
    ...areas.map((item) => ({ target: { kind: "shade", area: item.id } as PlotPart, name: areaName(item.id, areas), detail: scene.areaProblems.has(item.id) ? "Not drawn" : item.label || (item.fill === "hatched" ? "Hatched" : "Solid") })),
    ...notes.map((item) => ({ target: { kind: "annotation", ids: [item.id] } as PlotPart, name: annotationName(item.id, notes), detail: item.kind === "text" ? item.text.replace(/\s+/g, " ") : "" })),
  ];
  // The part a line stands for is marked while it, or a fit or points of it, is chosen.
  const owner: PlotPart = partSeries ? { kind: "series", series: partSeries.id } : chosen;
  const overviewRows: RowPart[] = [chooseCellsRow(host, plot), renameRow("Name", {
    current: () => plot.name, label: "Plot name",
    validate: (next) => (others.some((other) => other !== plot && other.name.toLowerCase() === next.trim().toLowerCase()) ? `The name ${next.trim()} is already used.` : null),
    apply: (next) => host.edit(plot.id, (target) => { target.name = next.trim(); }), onError: report,
  }), ...goneSheetRows(host, plot),
  { id: "parts", part: "list", spec: { label: "Parts of the plot", noun: "parts", items: entries.map((item) => line(item.target, item.name, item.detail, item.extra)), selection: partSelection() } }];
  // Areas, or annotations, are selected together as in Finder (OPEN-334, OPEN-344): Shift-click a range, Cmd-click one
  // more; Delete or Remove parts (N) takes them off in one edit. A selection of other parts, or of mixed kinds, chooses
  // the line clicked last alone.
  function partSelection(): ListSelection {
    const shades = chosen.kind === "shade" ? chosen.areas ?? [chosen.area] : [];
    const isSelected = (target: PlotPart) => (target.kind === "shade" ? shades.includes(target.area)
      : target.kind === "annotation" ? owner.kind === "annotation" && owner.ids.includes(target.ids[0]) : samePart(target, owner));
    const ids = entries.filter((item) => isSelected(item.target)).map((item) => item.name);
    const targetsOf = (names: readonly string[]) => names.map((name) => entries.find((item) => item.name === name)?.target).filter((target): target is PlotPart => !!target);
    const areasOf = (targets: readonly PlotPart[]) => targets.flatMap((target) => (target.kind === "shade" ? [target.area] : []));
    const notesOf = (targets: readonly PlotPart[]) => targets.flatMap((target) => (target.kind === "annotation" ? target.ids : []));
    const current = chosen.kind === "shade" ? entries.find((item) => item.target.kind === "shade" && item.target.area === chosen.area)?.name ?? null : ids[0] ?? null;
    return {
      ids, current,
      select: (names, clicked) => {
        const targets = targetsOf(names), last = (clicked ? targetsOf([clicked])[0] : undefined) ?? targets[targets.length - 1];
        if (!last) host.choose({ kind: "plot" });
        else if (targets.length > 1 && areasOf(targets).length === targets.length) host.choose({ kind: "shade", area: last.kind === "shade" ? last.area : areasOf(targets)[0], areas: areasOf(targets) });
        else if (targets.length > 1 && targets.every((target) => target.kind === "annotation")) host.choose({ kind: "annotation", ids: notesOf(targets) });
        else host.choose(last);
      },
      remove: (names) => {
        const targets = targetsOf(names);
        if (targets.length && areasOf(targets).length === targets.length) host.removeAreas(plot.id, areasOf(targets));
        else if (targets.length && targets.every((target) => target.kind === "annotation")) host.removeAnnotations(plot.id, notesOf(targets));
      },
    };
  }
  const overview: SectionPart = { key: "plot", title: "Plot", place: "content", rows: overviewRows };
  const sectionsOf = (): SectionPart[] => {
    if (chosen.kind === "plot") {
      return [properties([], [batchGroup(host, plot), { key: "placement", title: "Placement", folded: true, rows: placementRows({
        noun: "the plot", box: plot, min: { width: PLOT_SIZE.minWidth, height: PLOT_SIZE.minHeight },
        tips: { width: "The plot's width in pixels, 96 to the inch; drag its bottom-right corner to resize it.", height: "The plot's height in pixels, 96 to the inch; drag its bottom-right corner to resize it." },
        apply: (key, value) => host.edit(plot.id, (target) => { target[key] = value; }),
      }) }])];
    }
    if (chosen.kind === "title") {
      const shown = plot.showTitle !== false;
      return [properties([
        checkRow("Show title", shown, (on) => host.edit(plot.id, (target) => { if (on) delete target.showTitle; else target.showTitle = false; }),
          { tip: "Draw the title above the plot, here and in an export; turned off, what is typed is kept." }),
        textValueRow("Title", plot.title || "None", () => null, (next) => host.edit(plot.id, (target) => { target.title = next; }), report,
          { disabled: !shown, tip: "The title above the plot, in the export window's Title size; empty shows none.", editText: plot.title })])];
    }
    if (chosen.kind === "legend") {
      return [properties([
        checkRow("Show legend", plot.legend, (on) => host.edit(plot.id, (target) => { target.legend = on; }), { tip: "Name each series in a corner of the plot area." }),
        // Custom is offered while the legend stands where it was dragged; choosing a corner puts it back in one.
        selectRow<LegendPlace>("Place", (Object.keys(LEGEND_PLACES) as LegendPlace[]).filter((key) => key !== "custom" || plot.legendPlace === "custom").map((key) => [key, LEGEND_PLACES[key]] as const), plot.legendPlace, (next) => host.edit(plot.id, (target) => { target.legendPlace = next; }),
          { disabled: !plot.legend, tip: "Auto takes the top corner that covers less of the data; or a corner of the plot area. Drag the legend on the plot to place it anywhere (Custom)." }),
        selectRow<LegendBack>("Background", (Object.keys(LEGEND_BACKS) as LegendBack[]).map((key) => [key, LEGEND_BACKS[key]] as const), plot.legendBack, (next) => host.edit(plot.id, (target) => { target.legendBack = next; }),
          { disabled: !plot.legend, tip: "White backs the legend with the paper, so it reads over the data; None lets the data show through." }),
      ])];
    }
    if (chosen.kind === "axis") {
      const key = AXIS_KEYS[chosen.axis], scale = scales[chosen.axis]!, { rows, groups } = axisRows(host, plot, key, axisLabels[chosen.axis], scale, axisColumns[chosen.axis], label);
      if (!breakable(plot[key], scale)) return [properties(rows, groups)];
      // The breaks lie inside the axis as it is without them.
      const { pieces: _, ...whole } = scale;
      const breaks = breakSettings({
        axis: plot[key], scale: whole, report, palette: host.dataPalette, used: plotColours(plot),
        edit: (change) => host.edit(plot.id, (target) => { const next = change(target[key].breaks ?? []); if (next.length) target[key].breaks = next; else delete target[key].breaks; }),
      });
      return [properties(rows, [...groups, breaks])];
    }
    if (chosen.kind === "annotation") {
      const { rows, groups } = annotationSettings({
        items: notes.filter((item) => chosen.ids.includes(item.id)), frame: { area: scene.layout.area, x, y }, report, palette: host.dataPalette, used: [...plotColours(plot), ...annotationColours(notes)],
        edit: (change) => host.edit(plot.id, (target) => { target.annotations = target.annotations?.map((item) => (chosen.ids.includes(item.id) ? change(item) : item)); }),
      });
      return [properties(rows, groups)];
    }
    if (partArea) {
      const axes = areaAxes(partArea, plot), edit = (change: (list: typeof areas) => typeof areas) => host.edit(plot.id, (target) => { const next = change(target.areas ?? []); if (next.length) target.areas = next; else delete target.areas; });
      const { rows, groups } = areaSettings({
        plot, area: partArea, problem: scene.areaProblems.get(partArea.id), scales: { x: scales[axes.x] ?? x, y: scales[axes.y] ?? y }, seriesLabel: label, report,
        palette: host.dataPalette, used: [...plotColours(plot), ...areaColours(areas)],
        edit: (change) => edit((list) => list.map((item) => (item.id === partArea.id ? change(item) : item))), remove: () => { edit((list) => list.filter((item) => item.id !== partArea.id)); host.choose({ kind: "plot" }); },
      });
      return [properties(rows, groups)];
    }
    if (!partSeries) return [properties([])];
    const fitHost = {
      editPlot: (change: (plot: ProjectPlot) => void) => host.edit(plot.id, change), editSeries: () => undefined,
      addFit: (seriesId: string, kind: FitKind) => host.addFit(plot.id, seriesId, kind), report: (text: string, kind: "info" | "error") => host.report(text, kind), copy: (text: string, what: string) => host.copy(text, what),
      seriesColour: "", name: "", dataPalette: host.dataPalette, usedColours: [],
    };
    if (chosen.kind === "fit" && partFit) {
      const fit = fitSections(fitHost, plot, partSeries, partFit, drawn, () => host.choose({ kind: "series", series: partSeries.id }));
      return [properties(fit.rows), ...fit.sections];
    }
    // A series' fits are a group of it, one line each.
    const fits = seriesFitRows(fitHost, plot, partSeries, (fit) => ({
      select: () => host.choose({ kind: "fit", of: partSeries.id, fit: fit.id }), hover: (on: boolean) => host.mark(on ? { kind: "fit", of: partSeries.id, fit: fit.id } : null),
      menu: () => host.menu({ kind: "fit", of: partSeries.id, fit: fit.id }),
    }), drawn);
    const own = seriesRows(host, plot, partSeries, seriesIndex, sources, problems, drawn);
    return [properties(own.rows, [...own.groups, { key: "fitting", title: "Fitting", rows: fits }])];  };
  return [overview, ...sectionsOf()];
}

/**
 * The secondary axis actions, first in an axis section: on the X or Y axis, Add top X axis or Add right Y axis puts a
 * series on a new one, or links a new one to the main axis (a menu asks which: Independent, with the series to put on it
 * while there are several, or Linked); on the top or right one, Remove puts its series back on the main axis, keeping the
 * secondary axis' settings for when one is added again. A linked axis has no series: its Remove only drops the link.
 */
function secondaryActions(host: PlotSectionsHost, plot: ProjectPlot, key: "xAxis" | "yAxis" | "y2Axis" | "x2Axis", scale: AxisScale, seriesLabel: (series: PlotSeries) => string): RowPart[] {
  const horizontal = key === "xAxis" || key === "x2Axis";
  const on = (series: PlotSeries) => (horizontal ? series.xAxis === "x2" : series.axis === "y2");
  const move = (ids: readonly string[], secondary: boolean) => host.edit(plot.id, (target) => {
    for (const series of target.series) if (ids.includes(series.id)) { if (horizontal) series.xAxis = secondary ? "x2" : "x"; else series.axis = secondary ? "y2" : "y"; }
  });
  const name = horizontal ? "top X axis" : "right Y axis";
  if ((key === "x2Axis" || key === "y2Axis") && plot[key].link) {
    return [buttonRow([{
      label: "Remove", tip: `Stop following the ${horizontal ? "bottom X" : "left Y"} axis and take the ${name} away; its title and number settings are kept.`,
      onClick: () => host.edit(plot.id, (target) => { delete target[key].link; delete target[key].ticks; }),
    }])];
  }
  if (key === "x2Axis" || key === "y2Axis") {
    return [buttonRow([
      { label: "Swap", tip: horizontal ? "Swap the bottom and top X axes: each series goes to the other one, and the axes trade their titles and ranges." : "Swap the left and right Y axes: each series goes to the other side, and the axes trade their titles and ranges.",
        onClick: () => host.edit(plot.id, (target) => swapAxes(target, horizontal ? "x" : "y")) },
      { label: "Remove", tip: `Put every series on the ${name} back on the ${horizontal ? "bottom X" : "left Y"} axis.`, onClick: () => move(plot.series.map((series) => series.id), false) },
    ])];
  }
  const second = horizontal ? "x2Axis" : "y2Axis";
  if (plot.series.some(on) || plot[second].link) return [];
  const candidates = plot.series;
  const independent: MenuEntry = !candidates.length ? { label: "Independent", title: "Add a series first." }
    : candidates.length === 1 ? { label: "Independent", action: () => move([candidates[0].id], true) }
    : { label: "Independent", items: candidates.map((series, index) => ({ label: `${index + 1}. ${seriesLabel(series)}`, action: () => move([series.id], true) })) };
  const linkable = !scale.categories && scale.format !== "date";
  // The shell's menu has no disabled entry: one without an action does nothing, and says why.
  const linked: MenuEntry = !linkable ? { label: "Linked", title: "A linked axis needs a main axis of numbers." } : { label: "Linked", action: () => {
    host.edit(plot.id, (target) => { target[second].link = linkDefault("factor-offset"); delete target[second].ticks; });
    host.choose({ kind: "axis", axis: horizontal ? "x2" : "y2" });
  } };
  return [buttonRow([{
    label: `Add ${name}`,
    tip: `Draw a series against a ${name} with its own range and title, as Excel's secondary axis, or link it to the ${horizontal ? "bottom X" : "left Y"} axis to show the same values through a rule.`,
    onClick: (button) => {
      const opener = button(), rect = opener?.getBoundingClientRect();
      if (rect) showContextMenu(rect.left, rect.bottom + 2, [independent, linked], rect.top, opener);
    },
  }])];
}

/**
 * An axis' Properties: what is set most (its actions, title, scale and range) as rows, and how its tick labels read
 * (Labels) and its ticks (Ticks) as groups, folded by the inspector's fold rule after the first, so the axis reads as one short list.
 */
function axisRows(host: PlotSectionsHost, plot: ProjectPlot, key: "xAxis" | "yAxis" | "y2Axis" | "x2Axis", label: string, scale: AxisScale, column: { name: string; unit: string } | null, seriesLabel: (series: PlotSeries) => string): { rows: RowPart[]; groups: GroupPart[] } {
  // `column` is the named range the axis is titled from (ranges.ts).
  const axis = plot[key], shown = axisTitle(axis, column);
  const target = (change: (axis: PlotAxis) => void) => host.edit(plot.id, (next) => change(next[key]));
  const report = (message: string) => host.report(message, "error");
  const title = textValueRow("Title", shown || "None", () => null,
    (next) => target((item) => { item.title = !next || (column && next === axisTitle({ ...item, title: null }, column)) ? null : next; }), report,
    { tip: column ? `Empty takes the range's name and unit: ${axisTitle({ ...axis, title: null }, column)}.` : "The axis title; empty takes the name and unit of the first series' range, once it is named.", editText: shown });
  // On a date axis the ends are dates, in the chosen format, and the step is in days, as Excel's date axis.
  const dated = scale.format === "date";
  const number = (field: "min" | "max" | "step", text: string, auto: number): RowPart => {
    const automatic = field === "step" && axis.log ? "decade" : field === "step" && dated ? `${Number((auto / 86400000).toPrecision(6))} d` : dated ? utcDateText(auto) : scaleLabel(scale, auto);
    const tip = field === "step" ? "The distance between major ticks; empty picks a round step." : `The axis' ${field === "min" ? "start" : "end"}; empty rounds the data's ${field === "min" ? "least" : "greatest"} value out to a major tick.`;
    const apply = (value: number | null) => target((item) => { item[field] = value; });
    // A date is typed as text; a number as the shell's stepped value, empty (auto) shown as Auto (the step).
    if (dated && field !== "step") {
      const held = axis[field] === null ? null : utcDateText(axis[field]!);
      return textValueRow(text, held ?? `Auto (${automatic})`, (next) => (Number.isNaN(typedAxis(next, readUtcDate)) ? `Invalid ${text.toLowerCase()}. ${dateReason(next)} Leave it empty for auto.` : null),
        (next) => apply(typedAxis(next, readUtcDate)), report, { tip, editText: held ?? "" });
    }
    return {
      part: "value",
      spec: {
        label: text, type: "number", value: axis[field] ?? "", unit: null, editable: "step", step: 1, width: "fill", disabled: false, tip,
        allowEmpty: true, shownText: (value) => (value === "" ? `Auto (${numberText(automatic)})` : String(value)), editText: (value) => (value === "" ? "" : String(value)),
        onCommit: (value) => {
          if (field === "step" && value !== "" && Number(value) <= 0) { report(`Invalid step. Enter a number${dated ? " of days" : ""} above 0, or leave it empty for auto.`); return false; }
          apply(value === "" ? null : Number(value));
          return true;
        },
      },
    };
  };
  // The tick labels' turn, for long numbers, dates or categories.
  const angle = selectRow<`${LabelAngle}`>("Label angle", LABEL_ANGLES.map((item) => [`${item}`, `${item}°`] as const), `${axis.angle ?? 0}`, (next) => target((item) => {
    const turn = Number(next) as LabelAngle;
    if (turn) item.angle = turn; else delete item.angle;
  }), { tip: "Turns the tick labels counter-clockwise, so that long numbers, dates or categories fit side by side; the axis makes room for them." });
  // Which side of the axis the major and minor ticks are drawn on; the axis' default is kept as none of its own.
  const marks = tickMarks(axis);
  const markRow = (field: "majorTicks" | "minorTicks", text: string, tip: string) => selectRow<TickMark>(text, TICK_MARKS.map((item) => [item, TICK_MARK_NAMES[item]] as const), marks[field === "majorTicks" ? "major" : "minor"],
    (next) => target((item) => { if (next === tickMarks(null)[field === "majorTicks" ? "major" : "minor"]) delete item[field]; else item[field] = next; }), { tip });
  const tickRows = [markRow("majorTicks", "Major ticks", "Where the major ticks are drawn: inside the plot area, outside it, across the axis, or not at all; the labels move out past ticks outside."),
    markRow("minorTicks", "Minor ticks", "Where the minor ticks are drawn: inside the plot area, outside it, across the axis, or not at all.")];
  // A category axis (text X) is placed by its categories: it has a title, and nothing to set of its range.
  const groups = (labels: readonly RowPart[], ticks: readonly RowPart[]): GroupPart[] => [
    { key: "axis-labels", title: "Labels", folded: true, rows: labels }, { key: "axis-ticks", title: "Ticks", folded: true, rows: ticks }];
  if (scale.categories) {
    return { rows: [...secondaryActions(host, plot, key, scale, seriesLabel), title,
      readRow("Categories", numberText(scale.categories.length), `The X cells hold text, so each is a category at its own place: ${scale.categories.slice(0, 6).join(", ")}${scale.categories.length > 6 ? "…" : ""}.`)], groups: groups([angle], [tickRows[0]]) };
  }
  const log = selectRow<"linear" | "log">("Scale", [["linear", "Linear"], ["log", "Log"]], axis.log ? "log" : "linear", (next) => target((item) => { item.log = next === "log"; }),
    { tip: "Log spaces powers of ten equally, with 2 to 9 times each between them; values at or below 0 are left out." });
  const format = selectRow<AxisFormat>("Format", AXIS_FORMATS.map((item) => [item, AXIS_FORMAT_NAMES[item]] as const), axis.format ?? "auto", (next) => target((item) => {
    // The ends and step mean other things in another format, so they turn automatic.
    if ((next === "date") !== (scale.format === "date")) { item.min = null; item.max = null; item.step = null; }
    item.format = next === "auto" ? undefined : next;
  }), { tip: "How tick labels read: Automatic shows dates for date cells, else numbers; Percentage shows 0.25 as 25%." });
  // How the numbers are written (forge-shell number-format); automatic takes the step's decimals. Dates have their own.
  const numbers: RowPart[] = dated ? [] : [{
    part: "numberFormat",
    spec: {
      value: axis.numbers ?? DEFAULT_NUMBER_FORMAT, sample: scale.max * (scale.format === "percent" ? 100 : 1), label: `${label} numbers`,
      tip: "How the axis' numbers are written: the notation and how many decimals; Automatic takes the step's decimals.",
      onChange: (next) => target((item) => { const kept = axisNumbers(next); if (kept) item.numbers = kept; else delete item.numbers; }),
    },
  }];
  if (axis.link) {
    const linked = linkedRows(axis.link, scale, secondaryActions(host, plot, key, scale, seriesLabel), title, (link) => target((item) => { item.link = link; }), (ticks) => target((item) => { if (ticks) item.ticks = ticks; else delete item.ticks; }), axis.ticks, report);
    return { rows: linked.rows, groups: groups([...numbers, angle], [linked.ticks, tickRows[0]]) };
  }
  return {
    rows: [...secondaryActions(host, plot, key, scale, seriesLabel), title, log, number("min", "Min", scale.min), number("max", "Max", scale.max), ...(axis.log ? [] : [number("step", "Step", scale.step)])],
    groups: groups([format, ...numbers, angle], [minorField(axis, scale, target, report), ...tickRows]),
  };
}

/**
 * A linked axis' rows: its buttons, why it cannot be drawn, the relation and its numbers, the title and the range it
 * follows from the main axis; and its Ticks field, for the Ticks group. Every edit builds the new link and checks it over
 * the main axis' scale first (linkProblem); one refused is reported and the old link stays.
 */
function linkedRows(link: AxisLink, scale: AxisScale, actions: RowPart[], title: RowPart, setLink: (link: AxisLink) => void, setTicks: (ticks: number[] | null) => void, ticks: readonly number[] | undefined, report: (message: string) => void): { rows: RowPart[]; ticks: RowPart } {
  const main = scale.linked!.main, problem = scale.linked!.problem;
  const refuse = (next: AxisLink) => linkProblem(next, main);
  const choose = (next: AxisLink) => { const why = refuse(next); if (why) report(why); else setLink(next); };
  const number = (label: string, value: number, build: (value: number) => AxisLink, tip: string): RowPart => textValueRow(label, numberText(value),
    (text) => { const read = readNumber(text); return !Number.isFinite(read) ? formatReason(text) ?? `Enter a number for the ${label.toLowerCase()}.` : refuse(build(read)); },
    (text) => setLink(build(readNumber(text))), report, { tip, editText: numberText(value) });
  const fields: RowPart[] = [];
  switch (link.kind) {
    case "power":
      fields.push(number("Factor", link.factor, (factor) => ({ ...link, factor }), "The number the power is multiplied by: factor × x ^ exponent."),
        number("Exponent", link.exponent, (exponent) => ({ ...link, exponent }), "The power of the main axis' value, such as -2 for a spacing against a wavenumber."));
      break;
    case "reciprocal": fields.push(number("Factor", link.factor, (factor) => ({ ...link, factor }), "The number divided by the main axis' value: factor / x.")); break;
    case "factor-offset":
      fields.push(number("Factor", link.factor, (factor) => ({ ...link, factor }), "The number the main axis' value is multiplied by: factor × x + offset."),
        number("Offset", link.offset, (offset) => ({ ...link, offset }), "The number added after the factor: factor × x + offset."));
      break;
    case "composition":
      fields.push(number("First mass", link.masses[0], (mass) => ({ ...link, masses: [mass, link.masses[1]] }), "The molar mass of the first element in g/mol; the main axis is its weight percent."),
        number("Second mass", link.masses[1], (mass) => ({ ...link, masses: [link.masses[0], mass] }), "The molar mass of the second element in g/mol."),
        selectRow<"at" | "wt">("Shows", [["at", "Atomic percent"], ["wt", "Weight percent"]], link.to, (to) => choose({ ...link, to }), { tip: "Atomic percent turns a weight percent main axis into atomic percent; weight percent turns atomic percent into weight percent." }));
      break;
    case "formula":
      fields.push(textValueRow("Formula", link.text, (text) => (text ? refuse({ kind: "formula", text }) : "Enter a formula in x, such as 1000/x^2."), (text) => setLink({ kind: "formula", text }), report,
        { tip: "A formula in x, the main axis' value, such as 1000/x^2; it must only rise or only fall over the main axis.", editText: link.text }));
      break;
  }
  const relation = selectRow<AxisLink["kind"]>("Relation", [["power", "Power"], ["reciprocal", "Reciprocal"], ["factor-offset", "Factor and offset"], ["composition", "Composition"], ["formula", "Formula"]], link.kind,
    (kind) => choose(linkDefault(kind)), { tip: "How the axis' values come from the main axis' values." });
  const list = textValueRow("Ticks", ticks?.length ? ticks.map(ungrouped).join(" ") : "Auto",
    (text) => { const read = typedTicks(text); return typeof read === "string" ? read : null; },
    (text) => setTicks(typedTicks(text) as number[] | null), report,
    { tip: "The major ticks, as values on this axis, separated by spaces; empty picks round ones that sit apart.", editText: ticks?.length ? ticks.map(ungrouped).join(" ") : "" });
  const map = problem ? null : linkMap(link, main);
  const end = (value: number) => (Number.isFinite(value) ? (scale.format === "date" ? utcDateText(value) : scaleLabel(scale, value)) : value < 0 ? "−∞" : "∞");
  const range = readRow("Range", map && typeof map !== "string" ? `${numberText(end(map.low))} to ${numberText(end(map.high))}` : "Not drawn", "The values at the main axis' two ends; it follows the main axis, so it has no ends of its own to set.");
  return { rows: [...actions, ...(problem ? [readRow("Status", problem, "The link cannot be drawn over the main axis as it is.")] : []), relation, ...fields, title, range], ticks: list };
}

/**
 * Minor ticks, as Excel's minor unit: a step that divides the major step evenly; empty is automatic (a round fifth,
 * quarter, half or third of it), None shows none. On a log axis: 2 to 9 times each power of ten, or none.
 */
function minorField(axis: PlotAxis, scale: AxisScale, target: (change: (axis: PlotAxis) => void) => void, report: (message: string) => void): RowPart {
  if (axis.log) {
    return selectRow<"auto" | "none">("Minor step", [["auto", "2 to 9 × each power"], ["none", "None"]], axis.minorStep === 0 ? "none" : "auto", (next) => target((item) => { item.minorStep = next === "none" ? 0 : null; }),
      { tip: "Minor ticks at 2 to 9 times each power of ten, or none." });
  }
  const auto = scale.step / minorParts(scale.step, null);
  const fits = axis.minorStep === null || axis.minorStep === 0 || minorStepFits(scale.step, axis.minorStep);
  const shown = axis.minorStep === null ? (minorParts(scale.step, null) > 1 ? `Auto (${numberText(tickLabel(auto, auto))})` : "Auto (none)") : axis.minorStep === 0 ? "None" : fits ? numberText(axis.minorStep) : `${numberText(axis.minorStep)}, uneven: Auto`;
  return textValueRow("Minor step", shown,
    (next) => {
      if (/^\s*none\s*$/i.test(next)) return null;
      const value = typedAxis(next, readNumber);
      if (value === null) return null;
      if (Number.isNaN(value) || value <= 0) return formatReason(next) ?? "Invalid minor step. Enter a number above 0, none, or leave it empty for auto.";
      return minorStepFits(scale.step, value) ? null : `A minor step of ${numberText(value)} does not divide the major step ${numberText(scaleLabel(scale, scale.step))} evenly. Enter a part of it, such as ${numberText(tickLabel(auto, auto))}.`;
    },
    (next) => target((item) => { item.minorStep = /^\s*none\s*$/i.test(next) ? 0 : typedAxis(next, readNumber); }), report,
    { tip: fits
      ? "The distance between minor ticks; it divides the major step evenly. Empty takes a round fifth, quarter or half of it; none shows none."
      : `${numberText(axis.minorStep!)} does not divide the major step ${numberText(scaleLabel(scale, scale.step))} evenly, so the automatic minor step is drawn.`,
    editText: axis.minorStep === null ? "" : axis.minorStep === 0 ? "none" : numberText(axis.minorStep) });
}

/**
 * Choose cells: one action for new series, always the same accented full-width button: cells already chosen in a
 * worksheet are added at once; otherwise it waits for the next cells chosen in any worksheet (an empty plot from the
 * toolbar starts waiting), and a second click or Esc stops waiting.
 */
function chooseCellsRow(host: PlotSectionsHost, plot: ProjectPlot): RowPart {
  const chosen = host.chosenCells();
  const waiting = host.picking?.seriesId === null;
  return buttonRow([{
    label: waiting ? "Choosing cells…" : "Choose cells", primary: true, waiting,
    tip: waiting ? "Choose cells in any worksheet to add them as series; one range plots against the row number. Esc stops."
      : chosen ? `Add ${chosen.text} as series: one range is a Y against the first series' X; with more, the first is X.`
      : "Then choose cells in any worksheet to add them as series: one range plots against the row number; with more, the first is X.",
    onClick: () => (waiting ? host.pick(plot.id, null, null) : chosen ? host.addChosen(plot.id) : host.pick(plot.id, null, "y")),
  }, { label: "Shade area", tip: "Shade an area between two edges: series, fits, values, formulas or the frame. It starts between the first series and the X axis.", onClick: () => host.addArea(plot.id) }]);
}

/**
 * A series' rows, as Origin's Plot Setup: its name, each Y and X cells (a named range, the cells chosen in a worksheet, or
 * for X the row number), the rows it takes, its axis, kind, how its points are joined and its look, then Remove.
 */
function seriesRows(host: PlotSectionsHost, plot: ProjectPlot, series: PlotSeries, index: number, sources: PlotSources, problems: readonly { series: PlotSeries; reason: string }[], drawn: readonly DrawnSeries[]): { rows: RowPart[]; groups: GroupPart[] } {
  const problem = problems.find((item) => item.series === series);
  const label = seriesName(series, rangeName(sources.names, series.y), seriesReference(series, sources));
  const report = (message: string) => host.report(message, "error");
  const edit = (change: (target: PlotSeries) => void) => host.edit(plot.id, (target) => { const found = target.series.find((item) => item.id === series.id); if (found) change(found); });
  // Each range has its own rows (typed in its field, or chosen in a worksheet while it has the focus); All rows sets them together, and says Mixed while they differ.
  const ranges = [series.y, series.x, series.error, series.labels].filter((item): item is CellRange => item !== null);
  const same = ranges.every((item) => rowsText(item.rows) === rowsText(series.y.rows));
  // Points paired, and when the ranges differ in length, how many each gave: the longer are cut to the shortest.
  const counts = drawn.find((item) => item.series === series)?.data.counts;
  const pickOf = (which: "x" | "y" | "error" | "labels") => ({ waiting: host.picking?.seriesId === series.id && host.picking.which === which, pick: (on: boolean) => host.pick(plot.id, series.id, on ? which : null) });
  // A series' axes are chosen only while the plot has a top or right one; Add top X axis or Add right Y axis makes it.
  const top = plot.series.some((item) => item.xAxis === "x2"), right = plot.series.some((item) => item.axis === "y2");
  // Its name and legend row first; its cells (Data) and its look (Look) are groups of their own, so the series' settings
  // read in two short lists rather than one long one.
  const rows: RowPart[] = [
    ...(problem ? [readRow("Status", "Not drawn", problem.reason)] : []),
    // The series' own name, shown in the legend; empty gives it back its cells' name.
    textValueRow("Name", label, () => null, (next) => edit((target) => { target.name = next || null; }), report,
      { tip: series.name !== null ? "The series' name in the legend; empty gives it back its cells' name." : "The series' name in the legend, now its cells' name; type another to rename it.", editText: series.name ?? "" }),
    checkRow("Show in legend", series.inLegend !== false, (on) => edit((target) => { if (on) delete target.inLegend; else target.inLegend = false; }),
      { disabled: !plot.legend, tip: plot.legend ? "Give the series a row in the legend; its fits have their own Show in legend." : "The legend is hidden; show it in the Legend's properties." }),
    buttonRow([{ label: "Remove", tip: `Take ${label} out of ${plot.name}; its cells are unchanged. A plot may be left empty.`,
      onClick: () => host.edit(plot.id, (target) => { target.series = target.series.filter((item) => item.id !== series.id); }) }]),
  ];
  const data: RowPart[] = [
    referenceRow(host, "X", series.x, "Row number", sources, series.y.data, pickOf("x"), (next) => edit((target) => { target.x = next; })),
    referenceRow(host, "Y", series.y, null, sources, series.y.data, pickOf("y"), (next) => edit((target) => { if (next) target.y = next; })),
    referenceRow(host, "Error", series.error, "None", sources, series.y.data, pickOf("error"), (next) => edit((target) => { target.error = next; })),
    referenceRow(host, "Labels", series.labels, "None", sources, series.y.data, pickOf("labels"), (next) => edit((target) => { target.labels = next; })),
    textValueRow("All rows", same ? rowsText(series.y.rows) : "Mixed",
      (next) => { try { parseRowsInput(next); return null; } catch (error) { return (error as Error).message; } },
      (next) => edit((target) => setSeriesRows(target, parseRowsInput(next))), report,
      { tip: same ? "The worksheet rows of the series' X, Y, error and labels, counted from 1, such as 2–40; empty or all takes every row. Type a range's own rows in its field (B2:B20) to set them apart." : "The series' ranges have rows of their own (see each field). Type rows here, such as 2–40, to give them all the same.",
        editText: same && series.y.rows ? rowsText(series.y.rows) : "" }),
    // Equal counts are the number on the series' line in the Plot section.
    ...(counts && new Set(Object.values(counts).filter((value) => value !== null)).size > 1 ? [pointsRow(counts)] : []),
    ...(top ? [selectRow<SeriesXAxis>("X axis", SERIES_X_AXES.map((axis) => [axis, SERIES_X_AXIS_NAMES[axis]] as const), series.xAxis, (next) => edit((target) => { target.xAxis = next; }),
      { tip: "The X axis the series is drawn against: the bottom one, or a top one with its own range, as Excel's secondary horizontal axis." })] : []),
    ...(right ? [selectRow<SeriesAxis>("Y axis", SERIES_AXES.map((axis) => [axis, SERIES_AXIS_NAMES[axis]] as const), series.axis, (next) => edit((target) => { target.axis = next; }),
      { tip: "The Y axis the series is drawn against: the left one, or a right one with its own range, as Excel's secondary axis." })] : []),
  ];
  const look: RowPart[] = [
    selectRow<PlotKind>("Kind", PLOT_KINDS.map((kind) => [kind, PLOT_KIND_NAMES[kind]] as const), series.kind, (next) => edit((target) => { target.kind = next; })),
    // The data colour menu (forge-shell data-colour): Automatic, the palette chosen in Settings by place, the colours this
    // plot already uses, and Custom…, which opens the colour picker.
    dataColourRow("The series' colour; Automatic takes the palette chosen in Settings.", {
      label: "Colour", palette: host.dataPalette, index, count: plot.series.length, colour: series.colour, used: plotColours(plot), custom: true,
      onChange: (next) => edit((target) => { target.colour = next; }),
    }),
    ...(series.kind === "line" || series.kind === "column" ? [] : [selectRow<SymbolShape>("Symbol", SYMBOL_SHAPES.map((shape) => [shape, SYMBOL_NAMES[shape]] as const), series.symbol, (next) => edit((target) => { target.symbol = next; }))]),
    ...(series.kind === "scatter" || series.kind === "column" ? [] : [
      selectRow<LineDash>("Line", LINE_DASHES.map((dash) => [dash, DASH_NAMES[dash]] as const), series.dash, (next) => edit((target) => { target.dash = next; })),
      selectRow<LineConnect>("Connect", LINE_CONNECTS.map((item) => [item, CONNECT_NAMES[item]] as const), series.connect, (next) => edit((target) => { target.connect = next; }),
        { tip: "How the line joins the points: straight; Spline, a smooth curve through every point; B-spline and Bezier, smooth curves the points steer; Step, across then up or down." })]),
  ];
  return { rows, groups: [{ key: "series-data", title: "Data", folded: true, rows: data }, { key: "series-look", title: "Look", rows: look }] };
}

/**
 * A worksheet the plot's series read that the document no longer has (deleted, or lost with its file): one row each to
 * point those series at another worksheet, at the same columns and rows, as Excel's Change Source.
 */
function goneSheetRows(host: PlotSectionsHost, plot: ProjectPlot): RowPart[] {
  const known = new Set(host.sheets.map((sheet) => sheet.id));
  const ranges = (series: PlotSeries) => [series.x, series.y, series.error, series.labels].filter((cells): cells is CellRange => cells !== null);
  const gone = [...new Set(plot.series.flatMap((series) => ranges(series).map((cells) => cells.data)))].filter((id) => !known.has(id));
  if (!host.sheets.length) return gone.map(() => readRow("Worksheet", "Missing", "The worksheet these series read is gone; import its file to point them at it."));
  return gone.map((id) => selectRow<string>("Worksheet", [["", "Missing"], ...host.sheets.map((sheet) => [sheet.id, sheet.name] as const)], "",
    (next) => { if (next) host.edit(plot.id, (target) => { for (const series of target.series) for (const cells of ranges(series)) if (cells.data === id) cells.data = next; }); },
    { tip: "The worksheet these series read is gone. Choose one to read them from, at the same columns and rows." }));
}

/** How many points each range gave, when they differ in length: the longer are cut to the shortest. */
function pointsRow(counts: SeriesData["counts"]): RowPart {
  const parts = [counts.x !== null ? `X ${counts.x}` : null, `Y ${counts.y}`, counts.error !== null ? `error ${counts.error}` : null, counts.labels !== null ? `labels ${counts.labels}` : null].filter(Boolean);
  return readRow("Points", `${Math.min(counts.x ?? Infinity, counts.y, counts.error ?? Infinity)} (${parts.join(", ")})`,
    "The ranges differ in length; the series pairs them in order and stops at the shortest of X, Y and error. Labels beyond the points are not shown.");
}

/** Cells as the interface calls them: their name, or "Sheet!B2:B40". */
function cellsLabel(cells: CellRange, sources: PlotSources): string {
  return rangeLabel(sources.names, cells, sources.sheet(cells.data), sources.table(cells.data));
}

/**
 * A series' X, Y, error or labels cells in a text field, as Excel's reference boxes: type a name of the document, or
 * cells of one column, B2:B40 in the series' own sheet or Sheet!B2:B40 in any; empty is the row number (X), no error
 * bars or no labels. While the field has the focus, cells chosen in any worksheet fill it instead: the shell's text part
 * reports the focus it takes and gives up (`onFocus`, `onBlur`), and its `placeholder` says what empty means.
 */
function referenceRow(host: PlotSectionsHost, label: "X" | "Y" | "Error" | "Labels", current: CellRange | null, empty: string | null, sources: PlotSources, sheet: string, picker: { waiting: boolean; pick: (on: boolean) => void }, apply: (cells: CellRange | null) => void): RowPart {
  const shown = current ? cellsLabel(current, sources) : "";
  const names = sources.names.map((name) => name.name).join(", ");
  const none = label === "Labels" ? "no labels" : label === "Error" ? "no error bars" : "the row number";
  const id = `reference-${label.toLowerCase()}`;
  const field = () => drawnPart<{ element: HTMLElement; set(value: string): void }>(id);
  const input = () => field()?.element.querySelector("input") ?? null;
  // A press on the work surface while the field has the focus is the cells being chosen: the field keeps waiting for
  // them through its blur, until the press ends (cells chosen fill it then). Any other press ends the wait.
  let surface = false;
  const down = (event: PointerEvent) => {
    surface = event.target instanceof HTMLCanvasElement;
    if (surface) window.addEventListener("pointerup", () => setTimeout(() => picker.pick(false)), { once: true });
  };
  const refuse = (message: string) => { host.report(message, "error"); field()?.set(shown); };
  return {
    id, part: "text",
    spec: {
      label, type: "text", value: shown, width: "fill", disabled: false, placeholder: empty ?? "", validate: () => true,
      tip: `Click here, then choose the cells in any worksheet; or type a name${names ? ` (${names})` : ""}, or cells such as B2:B40 or Sheet!B2:B40, each with its own rows${empty ? `; empty is ${none}` : ""}.`,
      onCommit: (value) => {
        const text = String(value).trim();
        if (!text && !empty) { refuse("A series needs its Y cells."); return; }
        const read = text ? parseReference(text, host.sheets, sources.names, sheet) : null;
        if (typeof read === "string") { refuse(read); return; }
        apply(read);
      },
      onFocus: () => {
        surface = false;
        document.addEventListener("pointerdown", down, true);
        input()?.select();
        if (field()) setWaiting(field()!.element, true);
        picker.pick(true);
      },
      onBlur: () => {
        document.removeEventListener("pointerdown", down, true);
        if (field()) setWaiting(field()!.element, false);
        if (surface) return;
        picker.pick(false);
      },
    },
  };
}

/**
 * Template and batch, a popover group of the plot (rarely changed; its summary counts the templates and worksheets): Save as template (this plot's look, under its name, for any document) and Apply
 * a saved one, as Excel's chart templates; then the other worksheets, ticked, and Plot alike, as Origin's batch plotting:
 * the same plot of each, its cells at the same columns and rows. "{sheet}" in the title becomes each sheet's name.
 */
function batchGroup(host: PlotSectionsHost, plot: ProjectPlot): GroupPart {
  const own = plotSheet(plot);
  const others = host.sheets.filter((sheet) => sheet.id !== own);
  const rows: RowPart[] = [buttonRow([{ label: "Save as template", onClick: () => host.saveTemplate(plot.id),
    tip: `Save ${plot.name}'s size, axes, legend, export and series styles as the template ${plot.name}, for plots in any document. Rename the plot to name the template.` }], "group")];
  if (host.templates.length) {
    rows.push(selectRow("Apply", [["", "Choose a template…"], ...host.templates.map((name) => [name, name] as const)], "", (name) => { if (name) host.applyTemplate(plot.id, name); },
      { tip: "Give this plot a saved template's look, keeping its cells, place and name." }));
  }
  const summary = [host.templates.length ? `${host.templates.length} template${host.templates.length === 1 ? "" : "s"}` : "No templates", ...(others.length ? [`${others.length} worksheet${others.length === 1 ? "" : "s"}`] : [])].join(", ");
  if (!others.length) return { key: "batch", title: "Template and batch", popover: { summary }, rows };
  for (const sheet of others.slice(0, BATCH_SHEETS)) {
    rows.push(checkRow(sheet.name, !host.batchOff.has(sheet.id), (on) => { if (on) host.batchOff.delete(sheet.id); else host.batchOff.add(sheet.id); }, { tip: `Plot ${sheet.name} alike: the same columns and rows of it.` }));
  }
  if (others.length > BATCH_SHEETS) rows.push(emptyNote(`${others.length - BATCH_SHEETS} more worksheets follow the ticked ones.`));
  const ticked = () => others.filter((sheet) => !host.batchOff.has(sheet.id)).map((sheet) => sheet.id);
  rows.push(buttonRow([{ label: "Plot alike", onClick: () => host.batchPlot(plot.id, ticked()),
    tip: `Make ${plot.name} of each ticked worksheet, its cells at the same columns and rows, placed below it. Write {sheet} in the title to name each plot's sheet.` }], "group"));
  return { key: "batch", title: "Template and batch", popover: { summary }, rows };
}
