// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The Properties of a shaded area of a plot (OPEN-156): its two edges and X range first, then its fill, its outline, and
// its label and legend row. An edge is picked from the plot's series and fits, a value of an axis, a formula in x, and the
// frame's sides; a value or a formula is typed in the row under it.
import { numberText, dateReason, readNumber } from "forge-shell/app/formats";
import { DASH_KINDS, DASH_LABELS, LINE_WIDTH_LABELS, type DashKind, type LineStyle } from "forge-shell/app/line-style";
import type { GroupPart, RowPart } from "forge-shell/app/parts";
import type { MenuEntry } from "forge-shell/app/context-menu";
import {
  AREA_LIMITS, AREA_OPACITY, areaAxes, areaColour, areaName, FRAME_SIDE_NAMES, FRAME_SIDES, parseFormula, type AreaEdge, type AxisScale, type PlotSeries, type ProjectPlot, type ShadedArea,
} from "../engine";
import { numberRow } from "./annotation-view";
import { buttonRow, checkRow, readRow, readUtcDate, selectRow, textValueRow, ungrouped, utcDateText } from "./fields";
import { dataColourRow, modelName } from "./fitting-view";

export interface AreaRowsHost {
  plot: ProjectPlot;
  area: ShadedArea;
  /** Why it is not drawn; undefined when it is. */
  problem: string | undefined;
  /** The X and Y axes its values are read on, as drawn. */
  scales: { x: AxisScale; y: AxisScale };
  seriesLabel(series: PlotSeries): string;
  edit(change: (area: ShadedArea) => ShadedArea): void;
  remove(): void;
  report(message: string): void;
  palette: string;
  used: readonly string[];
}

/** A formula as it is typed here: with the decimal mark chosen in Settings. */
const mark = () => ungrouped(1.5).charAt(1);
export const shownFormula = (formula: string): string => (mark() === "." ? formula : formula.replace(/(\d)\.(\d)/g, `$1${mark()}$2`));
/** A typed formula as it is kept: without `y =`, its decimals with a point. */
export const readFormulaText = (text: string): string => { const own = text.replace(/^\s*y\s*=\s*/i, "").trim(); return mark() === "." ? own : own.replace(/(\d),(\d)/g, "$1.$2"); };

const keyOf = (edge: AreaEdge): string => (edge.kind === "series" ? `series ${edge.series}` : edge.kind === "fit" ? `fit ${edge.of} ${edge.fit}` : edge.kind === "value" ? edge.axis : edge.kind === "frame" ? edge.side : "formula");

/** The edges an area can be given, by the key of each. */
export function edgeChoices(plot: ProjectPlot, label: (series: PlotSeries) => string): { key: string; name: string; edge: AreaEdge }[] {
  return [
    ...plot.series.flatMap((series, index) => [
      { key: `series ${series.id}`, name: `${index + 1}. ${label(series)}`, edge: { kind: "series", series: series.id } as AreaEdge },
      ...series.fits.map((fit, at) => ({ key: `fit ${series.id} ${fit.id}`, name: `${index + 1}. Fit ${at + 1}: ${modelName(fit)}`, edge: { kind: "fit", of: series.id, fit: fit.id } as AreaEdge })),
    ]),
    { key: "y", name: "Y value", edge: { kind: "value", axis: "y", value: 0 } }, { key: "x", name: "X value", edge: { kind: "value", axis: "x", value: 0 } },
    { key: "formula", name: "Formula", edge: { kind: "formula", formula: "x" } },
    ...FRAME_SIDES.map((side) => ({ key: side, name: FRAME_SIDE_NAMES[side], edge: { kind: "frame", side } as AreaEdge })),
  ];
}

/** A place on an axis typed in its units, as a date on a date axis; with `automatic`, empty gives null. */
function placeRow(host: AreaRowsHost, label: string, value: number | null, scale: AxisScale, tip: string, apply: (next: number | null) => void, automatic?: string): RowPart {
  if (scale.format !== "date") return numberRow(label, value, null, tip, apply, automatic === undefined ? {} : { automatic });
  const text = value === null ? "" : utcDateText(value);
  return textValueRow(label, text || (automatic ?? ""), (next) => (next && Number.isNaN(readUtcDate(next)) ? `Invalid ${label.toLowerCase()}. ${dateReason(next)}` : null),
    (next) => { if (next) apply(readUtcDate(next)); else if (automatic !== undefined) apply(null); }, host.report, { tip, editText: text });
}

function edgeRows(host: AreaRowsHost, which: "upper" | "lower"): RowPart[] {
  const { plot, area, edit } = host, edge = area[which], choices = edgeChoices(plot, host.seriesLabel), name = which === "upper" ? "Upper edge" : "Lower edge";
  const set = (next: AreaEdge) => edit((item) => ({ ...item, [which]: next })), known = choices.some((item) => item.key === keyOf(edge));
  const rows: RowPart[] = [selectRow<string>(name, choices.map((item) => [item.key, item.name] as const), known ? keyOf(edge) : "Removed",
    (key) => { const next = choices.find((item) => item.key === key); if (next && key !== keyOf(edge)) set(next.edge); },
    { tip: which === "upper" ? "What the area reaches up to; between upright edges, its right side." : "What the area reaches down to; between upright edges, its left side. Y value 0 is the X axis." })];
  // The value or formula is a boxed field under the choice, its border red while the text is not one (OPEN-156).
  if (edge.kind === "value") {
    const dated = host.scales[edge.axis].format === "date", read = (text: string) => (dated ? readUtcDate(text) : readNumber(text));
    rows.push(fieldRow(dated ? "Date" : "Value", dated ? utcDateText(edge.value) : ungrouped(edge.value), `The ${dated ? "date" : "value"} on the ${edge.axis.toUpperCase()} axis the edge lies at.`,
      (text) => Number.isFinite(read(text)), (text) => set({ ...edge, value: read(text) })));
  }
  if (edge.kind === "formula") rows.push(fieldRow("Formula", shownFormula(edge.formula), "y as a formula in x: + − * / ^, brackets, pi, e and exp, ln, log, sqrt, abs, sin, cos, tan, asin, acos, atan, sinh, cosh, tanh.",
    (text) => typeof parseFormula(readFormulaText(text)) !== "string", (text) => set({ kind: "formula", formula: readFormulaText(text) }), "sin(x)"));
  return rows;
}

/** A boxed text field; only text `valid` takes is applied. */
function fieldRow(label: string, value: string, tip: string, valid: (text: string) => boolean, apply: (text: string) => void, placeholder?: string): RowPart {
  return { part: "text", spec: { label, type: "text", value, width: "fill", disabled: false, tip, placeholder, validate: (text) => valid(text.trim()), onCommit: (text) => apply(String(text).trim()) } };
}

/** The Properties of a shaded area. */
export function areaSettings(host: AreaRowsHost): { rows: RowPart[]; groups: GroupPart[] } {
  const { area, plot, edit, report } = host, set = (patch: Partial<ShadedArea>) => edit((item) => ({ ...item, ...patch })), colour = areaColour(area, plot), hatched = area.fill === "hatched";
  const colourRow = (label: string, tip: string, value: string | null, automatic: { label: string; colour: string }, onChange: (next: string | null) => void): RowPart =>
    dataColourRow(tip, { label, palette: host.palette, index: 0, count: 1, colour: value, used: host.used, custom: true, automatic, onChange });
  const limited = (name: string, [least, most]: readonly [number, number]) => ({ report, problem: (next: number) => (next >= least && next <= most ? null : `Invalid ${name}. Enter a number from ${numberText(least)} to ${numberText(most)}.`) });
  const rows: RowPart[] = [
    ...(host.problem ? [readRow("Status", "Not drawn", host.problem)] : []),
    ...edgeRows(host, "upper"), ...edgeRows(host, "lower"),
    placeRow(host, "From x", area.from, host.scales.x, "Where the area starts; empty is as far as its edges go. Its end can be dragged on the plot.", (from) => set({ from }), "Auto"),
    placeRow(host, "To x", area.to, host.scales.x, "Where the area ends; empty is as far as its edges go. Its end can be dragged on the plot.", (to) => set({ to }), "Auto"),
    buttonRow([{ label: "Remove", tip: "Take this shaded area off the plot.", onClick: host.remove }]),
  ];
  const fill: RowPart[] = [
    // The opacity goes with the fill until it is set by hand.
    selectRow<ShadedArea["fill"]>("Fill", [["solid", "Solid"], ["hatched", "Hatched"]], area.fill, (next) => set({ fill: next, ...(area.opacity === AREA_OPACITY[area.fill] ? { opacity: AREA_OPACITY[next] } : {}) })),
    ...(hatched ? [
      numberRow("Angle", area.angle, "°", "The turn of the hatching's lines, counter-clockwise.", (next) => { if (next !== null) set({ angle: next }); }, limited("angle", [-360, 360])),
      numberRow("Spacing", area.spacing, "mm", "The distance between the hatching's lines on the page, the same at any zoom and in an export.", (next) => { if (next !== null) set({ spacing: next }); }, limited("spacing", AREA_LIMITS.spacing)),
      numberRow("Line width", area.lineWidth, "pt", "The width of the hatching's lines.", (next) => { if (next !== null) set({ lineWidth: next }); }, limited("line width", AREA_LIMITS.lineWidth)),
    ] : []),
    colourRow("Colour", "The area's colour; Automatic takes that of its first series.", area.colour, { label: "Automatic", colour: areaColour({ ...area, colour: null }, plot) }, (next) => set({ colour: next })),
    numberRow("Opacity", Number((area.opacity * 100).toFixed(1)), "%", "How much of what is under the area it hides.", (next) => { if (next !== null) set({ opacity: next / 100 }); }, limited("opacity", [0, 100])),
    selectRow<string>("Where crossed", [["same", "Same colour"], ["own", "Own colour"], ["none", "Not shaded"]], area.crossed === "same" || area.crossed === "none" ? area.crossed : "own",
      (next) => set({ crossed: next === "own" ? colour : next }), { tip: "The parts where the lower edge lies above the upper one." }),
    ...(area.crossed === "same" || area.crossed === "none" ? [] : [colourRow("Crossed colour", "The colour where the lower edge lies above the upper one; Automatic takes the area's.", area.crossed, { label: "Automatic", colour }, (next) => set({ crossed: next ?? "same" }))]),
  ];
  const { outline } = area, line = (patch: Partial<LineStyle>) => edit((item) => (item.outline ? { ...item, outline: { ...item.outline, ...patch } } : item));
  const about: RowPart[] = [
    checkRow("Draw outline", !!outline, (on) => set({ outline: on ? { dash: "solid", width: 1, colour: null } : null }), { tip: "Draw a line about the area." }),
    ...(outline ? [
      selectRow<DashKind>("Dash", DASH_KINDS.map((kind) => [kind, DASH_LABELS[kind]] as const), outline.dash, (dash) => line({ dash })),
      selectRow<string>("Width", LINE_WIDTH_LABELS.map(([name, width]) => [String(width), name] as const), String(outline.width), (next) => line({ width: Number(next) as LineStyle["width"] })),
      colourRow("Colour", "The outline's colour; Automatic takes the area's.", outline.colour, { label: "Automatic", colour }, (next) => line({ colour: next })),
    ] : []),
  ];
  const named = area.label.trim() || areaName(area.id, plot.areas ?? []);
  const words: RowPart[] = [
    textValueRow("Label", area.label || "None", () => null, (label) => set({ label, ...(label ? {} : { labelAt: null }) }), report, { tip: "A text in the area, which clears the hatching behind it; text between $ signs is set as mathematics. Drag it on the plot to place it.", editText: area.label }),
    ...(area.labelAt ? [buttonRow([{ label: "Centre label", tip: "Put the label back in the middle of the area, where it follows it.", onClick: () => set({ labelAt: null }) }], "group")] : []),
    checkRow("Show in legend", area.legend, (legend) => set({ legend }), { disabled: !plot.legend, tip: plot.legend ? "Give the area a row in the legend, with a sample of it." : "The legend is hidden; show it in the Legend's properties." }),
    ...(area.legend ? [textValueRow("Legend name", area.name ?? named, () => null, (next) => set({ name: next && next !== named ? next : null }), report, { tip: "The area's name in the legend; empty takes its label.", editText: area.name ?? "" })] : []),
  ];
  return { rows, groups: [{ key: "area-fill", title: "Look", rows: fill }, { key: "area-outline", title: "Outline", rows: about }, { key: "area-label", title: "Label", rows: words }] };
}

/** The entries a series' menu shades it with: the X axis, the frame, and each other series and fit. */
export function shadeEntries(plot: ProjectPlot, series: PlotSeries, label: (series: PlotSeries) => string, add: (lower: AreaEdge) => void): MenuEntry[] {
  return edgeChoices(plot, label).filter((item) => item.key !== `series ${series.id}` && item.key !== "formula" && item.key !== "x" && item.key !== "left" && item.key !== "right")
    .map((item) => ({ label: item.key === "y" ? "X axis (Y = 0)" : item.name, action: () => add(item.edge) }));
}

/** The colours a plot's areas are given, offered again by the colour menus. */
export const areaColours = (areas: readonly ShadedArea[]): string[] => [...new Set(areas.flatMap((item) => [item.colour, item.crossed, item.outline?.colour]).filter((colour): colour is string => !!colour && colour.startsWith("#")))];

/** An edge from the Terminal's word for it: s1, f1.2, y=1, x=0, y=e^x, top, bottom, left, right; or what is wrong. */
export function edgeFromWord(word: string, plot: ProjectPlot): AreaEdge | string {
  const lower = word.toLowerCase(), side = FRAME_SIDES.find((item) => item === lower);
  if (side) return { kind: "frame", side };
  const [, kind, number, fitNumber] = /^([sf])(\d+)(?:\.(\d+))?$/.exec(lower) ?? [];
  if (kind) {
    const series = plot.series[Number(number) - 1], fit = series?.fits[Number(fitNumber ?? 1) - 1];
    if (!series) return `${plot.name} has no series ${number}.`;
    return kind === "s" ? { kind: "series", series: series.id } : fit ? { kind: "fit", of: series.id, fit: fit.id } : `Series ${number} has no fit ${fitNumber ?? 1}.`;
  }
  const [, axis, text] = /^([xy])=(.+)$/i.exec(word) ?? [];
  if (!axis) return `Give an edge as ${EDGE_WORDS}.`;
  const value = Number(text);
  if (Number.isFinite(value)) return { kind: "value", axis: axis.toLowerCase() as "x" | "y", value };
  if (axis.toLowerCase() === "x") return "An X edge takes a number.";
  const read = parseFormula(text);
  return typeof read === "string" ? read : { kind: "formula", formula: read.text };
}
export const EDGE_WORDS = "s1 (series 1), f1.2 (series 1's fit 2), y=1, x=0, y=e^x, top, bottom, left or right";
