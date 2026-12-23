// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Shaded areas (OPEN-156): a part of a plot highlighted between two edges, solid or hatched, under its series. An edge is
// a series as its line joins it, a fit's curve, a value of an axis, a formula in x, or an edge of the frame; an X range may
// cut the area. It is worked out in content pixels, as the curves are drawn, so it meets them on a log axis too, and its
// hatching is made of lines, spaced in millimetres of the page, so it is the same at any zoom and in an SVG.
import { capOf, dashArray, DASH_KINDS, type LineStyle } from "forge-shell/app/line-style";
import { parseFormula } from "./fit-expression";
import { parseFreePlace, type FreePlace } from "./fits";
import { axisFraction, axisValue, plotFraction, inkCentre, inkHeight, PLOT_STYLE, PT, seriesColour, type AxisScale, type MeasureText, type ProjectPlot } from "./plot";
import type { PartBox, PlotPart, PlotTarget } from "./plot-parts";
import { connectOps, type DrawnSeries, type PathOp, type SceneItem } from "./plot-scene";

export type AreaEdge =
  | { kind: "series"; series: string }
  | { kind: "fit"; of: string; fit: string }
  /** A value of the X or Y axis: an axis' own line is 0. On a log axis a value at or below 0 is the axis' start. */
  | { kind: "value"; axis: "x" | "y"; value: number }
  /** y as a formula in x (fit-expression.ts). */
  | { kind: "formula"; formula: string }
  | { kind: "frame"; side: FrameSide };
export type FrameSide = "top" | "bottom" | "left" | "right";
export const FRAME_SIDES: readonly FrameSide[] = ["top", "bottom", "left", "right"];
export const FRAME_SIDE_NAMES: Record<FrameSide, string> = { top: "Frame top", bottom: "Frame bottom", left: "Frame left", right: "Frame right" };

export interface ShadedArea {
  id: string;
  upper: AreaEdge;
  lower: AreaEdge;
  /** The X range it is cut to; null is as far as the edges go. */
  from: number | null;
  to: number | null;
  fill: "solid" | "hatched";
  /** The hatching's lines: their turn in degrees counter-clockwise, their distance in millimetres and their width in points. */
  angle: number;
  spacing: number;
  lineWidth: number;
  /** `#rrggbb`, or null for the colour of its first series, else the plot's ink. */
  colour: string | null;
  /** Over 0 to 1. */
  opacity: number;
  /** Where the lower edge lies above the upper one: filled alike, not at all, or in a colour of its own. */
  crossed: "same" | "none" | string;
  /** The line about it, its colour null that of the area; null is none. */
  outline: LineStyle | null;
  legend: boolean;
  /** Its name in the legend; null is its label, else "Area 1". */
  name: string | null;
  /** A text in it, which clears the hatching behind it; empty is none. */
  label: string;
  /** The label's middle, as parts of the plot area from its top left; null is the middle of the area. */
  labelAt: FreePlace | null;
}

/** The opacity an area starts with, and takes when its fill changes while it still has the other's. */
export const AREA_OPACITY = { solid: 0.3, hatched: 1 } as const;
export const AREA_LIMITS = { spacing: [0.3, 50], lineWidth: [0.1, 10] } as const;

/** A new area between two edges. */
export const newArea = (id: string, upper: AreaEdge, lower: AreaEdge): ShadedArea => ({
  id, upper, lower, from: null, to: null, fill: "solid", angle: 45, spacing: 2, lineWidth: 0.5, colour: null, opacity: AREA_OPACITY.solid,
  crossed: "same", outline: null, legend: false, name: null, label: "", labelAt: null,
});

/** An id none of these areas has, apart from the series' ids ("s1"), so that a document never reads as one part for another. */
export function nextAreaId(existing: readonly ShadedArea[]): string {
  let n = existing.length + 1;
  while (existing.some((item) => item.id === `area${n}`)) n++;
  return `area${n}`;
}

/** An area by its number: "Area 1". */
export const areaName = (id: string, all: readonly ShadedArea[]): string => `Area ${all.findIndex((item) => item.id === id) + 1}`;

// =====================================================================================================================
// EDGES IN PIXELS                                                                         @anchor areas.edges-in-pixels
// =====================================================================================================================

interface Vec { x: number; y: number }
/** A point along (u) and across (v) the way an area is filled: u runs over x and v up, or, between upright edges, u runs down and v to the right. */
type Point = readonly [u: number, v: number];

/** What an area is worked out with: the plot area in content pixels, the plot's series as drawn, its scales and its drawing scale. */
export interface AreaPen { area: PartBox; drawn: readonly DrawnSeries[]; x: AxisScale; y: AxisScale; x2: AxisScale | null; y2: AxisScale | null; k: number }

/** An area's parts in content pixels: where its upper edge is above, and where the lower one is; the ends of its X range as drawn. */
export interface AreaShape { above: Vec[][]; below: Vec[][]; from: Vec; to: Vec; centre: Vec }

const FLAT = 1e-6;
const upright = (edge: AreaEdge) => (edge.kind === "value" && edge.axis === "x") || (edge.kind === "frame" && (edge.side === "left" || edge.side === "right"));
const level = (edge: AreaEdge) => (edge.kind === "value" && edge.axis === "y") || (edge.kind === "frame" && (edge.side === "top" || edge.side === "bottom"));

/** The axes an area's values and formulas are read on: those of its first series, else the bottom and the left one. */
export function areaAxes(area: Pick<ShadedArea, "upper" | "lower">, plot: Pick<ProjectPlot, "series">): { x: "x" | "x2"; y: "y" | "y2" } {
  for (const edge of [area.upper, area.lower]) {
    const id = edge.kind === "series" ? edge.series : edge.kind === "fit" ? edge.of : null, series = plot.series.find((item) => item.id === id);
    if (series) return { x: series.xAxis, y: series.axis };
  }
  return { x: "x", y: "y" };
}

/** A path's curves as short lines, none further from the curve than a fiftieth of a pixel. */
function flatten(ops: readonly PathOp[]): Vec[] {
  const out: Vec[] = [];
  for (const op of ops) {
    if (op.op === "M" || op.op === "L") out.push({ x: op.x, y: op.y });
    if (op.op !== "C") continue;
    const a = out.at(-1)!, bend = Math.max(Math.hypot(a.x - 2 * op.x1 + op.x2, a.y - 2 * op.y1 + op.y2), Math.hypot(op.x1 - 2 * op.x2 + op.x, op.y1 - 2 * op.y2 + op.y));
    const parts = Math.min(200, Math.max(1, Math.ceil(Math.sqrt((0.75 * bend) / 0.02))));
    for (let i = 1; i <= parts; i++) {
      const t = i / parts, s = 1 - t, [p, q, r, w] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
      out.push({ x: p * a.x + q * op.x1 + r * op.x2 + w * op.x, y: p * a.y + q * op.y1 + r * op.y2 + w * op.y });
    }
  }
  return out;
}

/** Points in their runs: a value that is missing, or that its axis does not have, parts them. */
function runsOf(xs: ArrayLike<number>, ys: ArrayLike<number>, X: (value: number) => number, Y: (value: number) => number): Vec[][] {
  const runs: Vec[][] = [];
  let run: Vec[] = [];
  for (let i = 0; i < xs.length; i++) {
    const x = X(xs[i]), y = Y(ys[i]);
    if (Number.isFinite(x) && Number.isFinite(y)) { if (!run.length) runs.push(run); run.push({ x, y }); } else run = [];
  }
  return runs.filter((each) => each.length > 1);
}

/** A formula's curve over the plot area, in runs; where it starts or stops being defined is found between two samples. */
function formulaRuns(evaluate: (x: number) => number, box: PartBox, xs: AxisScale, Y: (value: number) => number): Vec[][] {
  const valueAt = (px: number) => axisValue(xs, (px - box.x) / box.width);
  const far = 1e6, at = (px: number) => { const y = Y(evaluate(valueAt(px))); return Number.isNaN(y) ? NaN : Math.max(-far, Math.min(far, y)); };
  const runs: Vec[][] = [], steps = Math.max(2, Math.ceil(box.width * 2));
  /** The defined point nearest to the undefined one beside it. */
  const border = (inside: number, outside: number): Vec => { for (let i = 0; i < 24; i++) { const middle = (inside + outside) / 2; if (Number.isNaN(at(middle))) outside = middle; else inside = middle; } return { x: inside, y: at(inside) }; };
  let last: Vec | null = null, gap: number | null = null;
  for (let i = 0; i <= steps; i++) {
    const x = box.x + (box.width * i) / steps, y = at(x);
    if (Number.isNaN(y)) { if (last) { runs.at(-1)!.push(border(last.x, x)); last = null; } gap = x; continue; }
    if (!last) runs.push(gap === null ? [] : [border(x, gap)]);
    last = { x, y };
    gap = null;
    runs.at(-1)!.push(last);
  }
  return runs.filter((run) => run.length > 1);
}

/** An edge's curve in content pixels, in its runs; or why it has none. */
function edgeRuns(edge: AreaEdge, pen: AreaPen, xs: AxisScale, ys: AxisScale): Vec[][] | string {
  // Up the Y axis placed as data is (plotFraction), so that an edge rising into a hidden break runs on to it and the clip cuts the gap.
  const { area: box } = pen, X = (value: number) => box.x + axisFraction(xs, value) * box.width, Y = (value: number) => box.y + box.height - plotFraction(ys, value) * box.height;
  const across = (y: number): Vec[][] => [[{ x: box.x, y }, { x: box.x + box.width, y }]], down = (x: number): Vec[][] => [[{ x, y: box.y }, { x, y: box.y + box.height }]];
  switch (edge.kind) {
    case "frame": return edge.side === "top" ? across(box.y) : edge.side === "bottom" ? across(box.y + box.height) : down(edge.side === "left" ? box.x : box.x + box.width);
    case "value": {
      const own = edge.axis === "x" ? xs : ys, value = own.log && edge.value <= 0 ? own.min : edge.value;
      return edge.axis === "x" ? down(X(value)) : across(Y(value));
    }
    case "formula": {
      const read = parseFormula(edge.formula);
      if (typeof read === "string") return read;
      const runs = formulaRuns(read.evaluate, box, xs, Y);
      return runs.length ? runs : "The formula has no value on this X axis.";
    }
    default: {
      const id = edge.kind === "series" ? edge.series : edge.of, found = pen.drawn.find((item) => item.series.id === id);
      if (!found) return "An edge's series is not drawn.";
      // Drawn on its own axes, whichever the area's values are read on.
      const ownX = (found.series.xAxis === "x2" ? pen.x2 : pen.x) ?? pen.x, ownY = (found.series.axis === "y2" ? pen.y2 : pen.y) ?? pen.y;
      const SX = (value: number) => box.x + axisFraction(ownX, value) * box.width, SY = (value: number) => box.y + box.height - plotFraction(ownY, value) * box.height;
      if (edge.kind === "series") return runsOf(found.data.xs, found.data.ys, SX, SY).map((run) => flatten(connectOps(run.map((p) => [p.x, p.y] as const), found.series.connect)));
      const fit = found.fits.find((item) => item.fit.id === edge.fit);
      if (!fit) return "An edge's fit is not there.";
      return typeof fit.result === "string" ? fit.result : runsOf(fit.result.xs, fit.result.ys, SX, SY);
    }
  }
}

// =====================================================================================================================
// THE AREA BETWEEN THEM                                                             @anchor areas.the-area-between-them
// =====================================================================================================================

/** A curve parted where it turns back along u, each part running forward. */
function forward(points: readonly Point[]): Point[][] {
  const out: Point[][] = [];
  let part: Point[] = [points[0]], way = 0;
  for (let i = 1; i < points.length; i++) {
    const step = Math.sign(points[i][0] - points[i - 1][0]);
    if (step && way && step !== way) { out.push(way < 0 ? part.reverse() : part); part = [points[i - 1]]; }
    if (step) way = step;
    part.push(points[i]);
  }
  out.push(way < 0 ? part.reverse() : part);
  return out.filter((each) => each.at(-1)![0] - each[0][0] > FLAT);
}

const between = (a: Point, b: Point, t: number): Point => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];

/** A forward curve cut to a span of u and held within a span of v, with a point wherever it meets one of them. */
function bounded(points: readonly Point[], [u0, u1]: Point, [v0, v1]: Point): Point[] {
  const out: Point[] = [], put = (p: Point) => out.push([p[0], Math.min(v1, Math.max(v0, p[1]))]);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], du = b[0] - a[0], dv = b[1] - a[1];
    if (b[0] < u0 || a[0] > u1) continue;
    const from = du && a[0] < u0 ? (u0 - a[0]) / du : 0, to = du && b[0] > u1 ? (u1 - a[0]) / du : 1;
    if (!out.length) put(between(a, b, from));
    for (const t of dv ? [(v0 - a[1]) / dv, (v1 - a[1]) / dv].sort((p, q) => p - q) : []) if (t > from && t < to) put(between(a, b, t));
    put(between(a, b, to));
  }
  return out;
}

/** The areas between two forward curves where both are, each on one side: `sign` 1 where `a` is the greater. Their points go forward along the greater edge and back along the other. */
function bands(a: readonly Point[], b: readonly Point[], add: (sign: 1 | -1, points: Point[]) => void): void {
  const start = Math.max(a[0][0], b[0][0]), end = Math.min(a.at(-1)![0], b.at(-1)![0]);
  if (!(end - start > FLAT)) return;
  let sign = 0, high: Point[] = [], low: Point[] = [];
  const close = () => { if (sign && high.length > 1) add(sign as 1 | -1, [...high, ...low.reverse()]); sign = 0; high = []; low = []; };
  const put = (side: Point[], p: Point) => {
    const last = side.at(-1), before = side.at(-2);
    if (last && Math.abs(last[0] - p[0]) < 1e-9 && Math.abs(last[1] - p[1]) < 1e-9) return;
    // A level stretch keeps its two ends only.
    if (last && before && last[1] === p[1] && before[1] === p[1]) side.pop();
    side.push(p);
  };
  const piece = (u0: number, u1: number, a0: number, a1: number, b0: number, b1: number) => {
    const middle = a0 + a1 - b0 - b1, next = Math.abs(middle) < FLAT ? 0 : Math.sign(middle);
    if (next !== sign) close();
    if (!next) return;
    sign = next;
    const [h0, h1, l0, l1] = next > 0 ? [a0, a1, b0, b1] : [b0, b1, a0, a1];
    put(high, [u0, h0]); put(high, [u1, h1]); put(low, [u0, l0]); put(low, [u1, l1]);
  };
  let i = 0, j = 0, u = start;
  const at = (p: Point, q: Point, w: number) => p[1] + ((w - p[0]) / (q[0] - p[0])) * (q[1] - p[1]);
  while (u < end) {
    while (i < a.length - 2 && a[i + 1][0] <= u) i++;
    while (j < b.length - 2 && b[j + 1][0] <= u) j++;
    const next = Math.min(end, a[i + 1][0], b[j + 1][0]);
    if (!(next > u)) break;
    const a0 = at(a[i], a[i + 1], u), a1 = at(a[i], a[i + 1], next), b0 = at(b[j], b[j + 1], u), b1 = at(b[j], b[j + 1], next), d0 = a0 - b0, d1 = a1 - b1;
    if (d0 * d1 < 0) {
      const t = d0 / (d0 - d1), w = u + t * (next - u), v = a0 + t * (a1 - a0);
      piece(u, w, a0, v, b0, v);
      piece(w, next, v, a1, v, b1);
    } else piece(u, next, a0, a1, b0, b1);
    u = next;
  }
  close();
}

const sizeOf = (points: readonly Vec[]) => Math.abs(points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p.x * q.y - q.x * p.y; }, 0)) / 2;

/** An area as it is drawn; or why there is none. */
export function areaShape(item: ShadedArea, plot: Pick<ProjectPlot, "series">, pen: AreaPen, edges: AreaEdges | string = areaEdges(item, plot, pen)): AreaShape | string {
  if (typeof edges === "string") return edges;
  const { area: box } = pen, { xs, sideways, upper, lower } = edges;
  const X = (value: number) => box.x + plotFraction(xs, value) * box.width;
  const ends = [item.from === null ? NaN : X(item.from), item.to === null ? NaN : X(item.to)], bottom = box.y + box.height;
  let [x0, x1] = [Number.isNaN(ends[0]) ? box.x : ends[0], Number.isNaN(ends[1]) ? box.x + box.width : ends[1]];
  if (x1 < x0) [x0, x1] = [x1, x0];
  x0 = Math.max(box.x, x0);
  x1 = Math.min(box.x + box.width, x1);
  if (!(x1 - x0 > FLAT)) return "The X range lies outside the axis.";
  const to = (p: Vec): Point => (sideways ? [p.y, p.x] : [p.x, -p.y]), back = ([u, v]: Point): Vec => (sideways ? { x: v, y: u } : { x: u, y: -v });
  const along: Point = sideways ? [box.y, bottom] : [x0, x1], across: Point = sideways ? [x0, x1] : [-bottom, -box.y];
  const curves = (runs: Vec[][]) => runs.flatMap((run) => forward(run.map(to))).map((run) => bounded(run, along, across)).filter((run) => run.length > 1).sort((a, b) => a[0][0] - b[0][0]);
  const uppers = curves(upper), lowers = curves(lower), above: Vec[][] = [], below: Vec[][] = [];
  for (const a of uppers) for (const b of lowers) {
    if (b[0][0] >= a.at(-1)![0]) break;
    bands(a, b, (sign, points) => (sign > 0 ? above : below).push(points.map(back)));
  }
  const all = item.crossed === "none" ? above : [...above, ...below];
  if (!all.length) return "The edges enclose nothing here.";
  let least = Infinity, most = -Infinity;
  for (const points of all) for (const p of points) { least = Math.min(least, p.x); most = Math.max(most, p.x); }
  const end = (x: number): Vec => { const ys = all.flat().filter((p) => Math.abs(p.x - x) < 0.5).map((p) => p.y); return { x, y: (Math.min(...ys) + Math.max(...ys)) / 2 }; };
  return { above, below, from: end(least), to: end(most), centre: middleOf(all.reduce((a, b) => (sizeOf(b) > sizeOf(a) ? b : a)), sideways) };
}

/** An area's two edges in pixels on its axes, which do not depend on its X range; or why it has none. */
interface AreaEdges { xs: AxisScale; sideways: boolean; upper: Vec[][]; lower: Vec[][] }
function areaEdges(item: ShadedArea, plot: Pick<ProjectPlot, "series">, pen: AreaPen): AreaEdges | string {
  const axes = areaAxes(item, plot), xs = pen[axes.x] ?? pen.x, ys = pen[axes.y] ?? pen.y, sideways = upright(item.upper) || upright(item.lower);
  if (sideways && (level(item.upper) || level(item.lower))) return "A level and an upright edge enclose nothing; choose another edge.";
  const upper = edgeRuns(item.upper, pen, xs, ys), lower = edgeRuns(item.lower, pen, xs, ys);
  if (typeof upper === "string") return upper;
  if (typeof lower === "string") return lower;
  return { xs, sideways, upper, lower };
}

/** A point well inside a band: half way across it, where half of it lies on each side. */
function middleOf(points: readonly Vec[], sideways: boolean): Vec {
  const along = (p: Vec) => (sideways ? p.y : p.x), across = (p: Vec) => (sideways ? p.x : p.y);
  const [low, high] = points.reduce(([least, most], p) => [Math.min(least, along(p)), Math.max(most, along(p))], [Infinity, -Infinity]), steps = 64, widths: { u: number; v: number; width: number }[] = [];
  for (let i = 0; i < steps; i++) {
    const u = low + ((i + 0.5) / steps) * (high - low), vs: number[] = [];
    points.forEach((p, at) => {
      const q = points[(at + 1) % points.length], a = along(p), b = along(q);
      if (a <= u !== b <= u) vs.push(across(p) + ((u - a) / (b - a)) * (across(q) - across(p)));
    });
    if (vs.length) { const a = Math.min(...vs), b = Math.max(...vs); widths.push({ u, v: (a + b) / 2, width: b - a }); }
  }
  let left = widths.reduce((sum, item) => sum + item.width, 0) / 2;
  const at = widths.find((item) => (left -= item.width) <= 0) ?? { u: (low + high) / 2, v: 0 };
  return sideways ? { x: at.v, y: at.u } : { x: at.u, y: at.v };
}

// =====================================================================================================================
// HATCHING                                                                                       @anchor areas.hatching
// =====================================================================================================================

/**
 * Hatching inside some bands: lines turned `angle` degrees counter-clockwise, `spacing` apart, cut at the bands' edges and
 * at `holes`. The lines are counted from the plot's corner, so that areas side by side with the same hatching line up.
 */
export function hatchOps(bandsOf: readonly (readonly Vec[])[], angle: number, spacing: number, holes: readonly PartBox[] = []): PathOp[] {
  const turn = (angle * Math.PI) / 180, dx = Math.cos(turn), dy = -Math.sin(turn), s = (p: Vec) => (-p.x * dy + p.y * dx) / spacing, t = (p: Vec) => p.x * dx + p.y * dy;
  const lines = new Map<number, [number, number][]>();
  for (const points of bandsOf) {
    const cuts = new Map<number, number[]>();
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length], a = s(p), b = s(q);
      if (a === b) return;
      const [low, high] = a < b ? [a, b] : [b, a];
      for (let line = Math.ceil(low); line < high; line++) {
        const found = cuts.get(line) ?? [];
        found.push(t(p) + ((line - a) / (b - a)) * (t(q) - t(p)));
        cuts.set(line, found);
      }
    });
    for (const [line, found] of cuts) {
      found.sort((a, b) => a - b);
      const all = lines.get(line) ?? [];
      for (let i = 0; i + 1 < found.length; i += 2) all.push([found[i], found[i + 1]]);
      lines.set(line, all);
    }
  }
  const ops: PathOp[] = [];
  for (const [line, found] of [...lines].sort((a, b) => a[0] - b[0])) {
    const point = (at: number): Vec => ({ x: at * dx - line * spacing * dy, y: at * dy + line * spacing * dx });
    // Bands that overlap, of a series that turns back, are hatched once.
    const joined: [number, number][] = [];
    for (const [a, b] of found.sort((p, q) => p[0] - q[0])) { const last = joined.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else joined.push([a, b]); }
    for (const [from, to] of holes.reduce((left, box) => left.flatMap((each) => outside(each, box, point(0), dx, dy)), joined)) {
      if (to - from < 1e-3) continue;
      ops.push({ op: "M", ...point(from) }, { op: "L", ...point(to) });
    }
  }
  return ops;
}

/** The parts of a stretch of a line that a box does not cover. */
function outside([from, to]: [number, number], box: PartBox, origin: Vec, dx: number, dy: number): [number, number][] {
  let low = from, high = to;
  for (const [start, way, least, most] of [[origin.x, dx, box.x, box.x + box.width], [origin.y, dy, box.y, box.y + box.height]]) {
    if (Math.abs(way) < 1e-12) { if (start < least || start > most) return [[from, to]]; continue; }
    const [a, b] = [(least - start) / way, (most - start) / way].sort((p, q) => p - q);
    low = Math.max(low, a);
    high = Math.min(high, b);
  }
  if (low >= high) return [[from, to]];
  return ([[from, low], [high, to]] as [number, number][]).filter(([a, b]) => b > a);
}

// =====================================================================================================================
// DRAWING                                                                                         @anchor areas.drawing
// =====================================================================================================================

/** The colour an area is drawn in. */
export function areaColour(item: ShadedArea, plot: Pick<ProjectPlot, "series">): string {
  if (item.colour) return item.colour;
  for (const edge of [item.upper, item.lower]) {
    const id = edge.kind === "series" ? edge.series : edge.kind === "fit" ? edge.of : null, series = plot.series.find((each) => each.id === id);
    if (!series) continue;
    return (edge.kind === "fit" ? series.fits.find((fit) => fit.id === edge.fit)?.colour : null) ?? seriesColour(plot, series);
  }
  return PLOT_STYLE.ink;
}

const closed = (bandsOf: readonly (readonly Vec[])[]): PathOp[] => bandsOf.flatMap((points) => [...points.map((p, i): PathOp => ({ op: i ? "L" : "M", x: p.x, y: p.y })), { op: "Z" as const }]);

/** Bands filled as an area is: solid or hatched, then its outline. */
function filled(item: ShadedArea, bandsOf: readonly (readonly Vec[])[], colour: string, k: number, holes: readonly PartBox[] = []): SceneItem[] {
  if (!bandsOf.length) return [];
  const faint = item.opacity < 1 ? { opacity: item.opacity } : {};
  const items: SceneItem[] = item.fill === "solid" ? [{ kind: "path", ops: closed(bandsOf), fill: colour, cap: "butt", join: "miter", ...faint }]
    : [{ kind: "path", ops: hatchOps(bandsOf, item.angle, (item.spacing * 96) / 25.4, holes), stroke: { colour, width: item.lineWidth * PT, dash: [] }, cap: "butt", join: "miter", ...faint }];
  if (item.outline) {
    const { dash, width } = item.outline;
    items.push({ kind: "path", ops: closed(bandsOf), stroke: { colour: item.outline.colour ?? colour, width: width * k, dash: dashArray(dash, width * k) }, cap: capOf(dash), join: "round" });
  }
  return items.filter((each) => each.kind !== "path" || each.ops.length > 0);
}

/** An area's sample in the legend, in a box. */
export const areaSample = (item: ShadedArea, plot: Pick<ProjectPlot, "series">, box: PartBox, k: number): SceneItem[] =>
  filled(item, [[{ x: box.x, y: box.y }, { x: box.x + box.width, y: box.y }, { x: box.x + box.width, y: box.y + box.height }, { x: box.x, y: box.y + box.height }]], areaColour(item, plot), k);

/** An area's name in the legend. */
export const areaLegendName = (item: ShadedArea, all: readonly ShadedArea[]): string => item.name ?? (item.label.trim() || areaName(item.id, all));

/**
 * A plot's shaded areas: `under`, to be drawn before its frame and series and cut at the plot area; `labels`, over them; and
 * where each can be pointed at, the last one on top. `problems` says why one is not drawn.
 */
export function areaScene(plot: Pick<ProjectPlot, "series" | "areas">, pen: AreaPen, measure: MeasureText, size: number,
  text: (value: string, x: number, y: number, size: number, anchor: "middle") => SceneItem): { under: SceneItem[]; labels: SceneItem[]; targets: PlotTarget[]; problems: Map<string, string> } {
  const under: SceneItem[] = [], labels: SceneItem[] = [], targets: PlotTarget[] = [], problems = new Map<string, string>(), { area: box } = pen;
  for (const item of plot.areas ?? []) {
    // The edges are traced once; the shape without its X range (for dragging its ends) reuses them.
    const edges = areaEdges(item, plot, pen), shape = areaShape(item, plot, pen, edges), part: Extract<PlotPart, { kind: "shade" }> = { kind: "shade", area: item.id };
    if (typeof shape === "string") { problems.set(item.id, shape); continue; }
    const colour = areaColour(item, plot), holes: PartBox[] = [], mine = (each: SceneItem) => ({ ...each, part }) as SceneItem;
    if (item.label.trim()) {
      const at = item.labelAt ? { x: box.x + item.labelAt.x * box.width, y: box.y + item.labelAt.y * box.height } : shape.centre;
      const ink = measure(item.label, size / PT), gap = PLOT_STYLE.tickGapPt * PT * pen.k, height = inkHeight(ink);
      const around = { x: at.x - ink.width / 2, y: at.y - height / 2, width: ink.width, height };
      holes.push({ x: around.x - gap, y: around.y - gap, width: around.width + 2 * gap, height: around.height + 2 * gap });
      labels.push(mine({ ...text(item.label, at.x, at.y, size, "middle"), dy: inkCentre(ink) } as SceneItem));
      targets.push({ part, box: around });
    }
    const { crossed } = item, same = crossed === "same", own = same ? [...shape.above, ...shape.below] : shape.above;
    under.push(...filled(item, own, colour, pen.k, holes).map(mine));
    if (!same && crossed !== "none") under.push(...filled(item, shape.below, crossed, pen.k, holes).map(mine));
    // Where the range could end without its own ends, so that a drag there lets go of them.
    const free = item.from === null && item.to === null ? shape : areaShape({ ...item, from: null, to: null }, plot, pen, edges);
    targets.push({ part, bands: crossed === "none" ? shape.above : [...shape.above, ...shape.below], ends: { from: shape.from, to: shape.to }, reach: typeof free === "string" ? [shape.from.x, shape.to.x] : [free.from.x, free.to.x] });
  }
  return { under: under.length ? [{ kind: "clip", ...box, items: under }] : [], labels, targets: targets.reverse(), problems };
}

// =====================================================================================================================
// THE DOCUMENT                                                                               @anchor areas.the-document
// =====================================================================================================================

/** An area as the document stores it, keys in a fixed order, each setting left out while it is a new area's. */
export function areaRecord(item: ShadedArea): Record<string, unknown> {
  const own = newArea(item.id, item.upper, item.lower), { outline } = item;
  const kept = (["from", "to", "fill", "angle", "spacing", "lineWidth", "colour", "opacity", "crossed"] as const).filter((key) => item[key] !== own[key]).map((key) => [key, item[key]]);
  return {
    id: item.id, upper: { ...item.upper }, lower: { ...item.lower }, ...Object.fromEntries(kept),
    ...(outline ? { outline: { dash: outline.dash, width: outline.width, ...(outline.colour ? { colour: outline.colour } : {}) } } : {}),
    ...(item.legend ? { legend: true } : {}), ...(item.name !== null ? { name: item.name } : {}), ...(item.label ? { label: item.label } : {}), ...(item.labelAt ? { labelAt: { ...item.labelAt } } : {}),
  };
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isColour = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const WIDTHS: readonly number[] = [1, 1.5, 2, 3] satisfies LineStyle["width"][];

function parseEdge(raw: any, bad: (what: string) => Error): AreaEdge {
  if (raw?.kind === "series" && typeof raw.series === "string") return { kind: "series", series: raw.series };
  if (raw?.kind === "fit" && typeof raw.of === "string" && typeof raw.fit === "string") return { kind: "fit", of: raw.of, fit: raw.fit };
  if (raw?.kind === "value" && (raw.axis === "x" || raw.axis === "y") && isNumber(raw.value)) return { kind: "value", axis: raw.axis, value: raw.value };
  if (raw?.kind === "formula" && typeof raw.formula === "string" && typeof parseFormula(raw.formula) !== "string") return { kind: "formula", formula: raw.formula };
  if (raw?.kind === "frame" && FRAME_SIDES.includes(raw.side)) return { kind: "frame", side: raw.side };
  throw bad("edge");
}

/** The shaded areas of a plot from the document; one stored without them has none. `bad` makes the error for what is invalid. */
export function parseAreas(raw: unknown, bad: (what: string) => Error): ShadedArea[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw bad("list");
  const within = (value: unknown, [low, high]: readonly [number, number]) => isNumber(value) && value >= low && value <= high;
  const items = raw.map((entry: any): ShadedArea => {
    if (!entry || typeof entry !== "object" || typeof entry.id !== "string" || !entry.id) throw bad("id");
    const item = newArea(entry.id, parseEdge(entry.upper, bad), parseEdge(entry.lower, bad)), given = <T>(key: string, right: boolean, value: T, otherwise: T): T => { if (entry[key] === undefined) return otherwise; if (!right) throw bad(key); return value; };
    const { outline } = entry;
    if (outline !== undefined && !(outline && DASH_KINDS.includes(outline.dash) && WIDTHS.includes(outline.width) && (outline.colour === undefined || isColour(outline.colour)))) throw bad("outline");
    return {
      ...item, from: given("from", isNumber(entry.from), entry.from, null), to: given("to", isNumber(entry.to), entry.to, null), fill: given("fill", entry.fill === "solid" || entry.fill === "hatched", entry.fill, "solid"),
      angle: given("angle", within(entry.angle, [-360, 360]), entry.angle, item.angle), spacing: given("spacing", within(entry.spacing, AREA_LIMITS.spacing), entry.spacing, item.spacing),
      lineWidth: given("lineWidth", within(entry.lineWidth, AREA_LIMITS.lineWidth), entry.lineWidth, item.lineWidth), colour: given("colour", isColour(entry.colour), entry.colour, null),
      opacity: given("opacity", within(entry.opacity, [0, 1]), entry.opacity, item.opacity), crossed: given("crossed", entry.crossed === "same" || entry.crossed === "none" || isColour(entry.crossed), entry.crossed, "same"),
      outline: outline ? { dash: outline.dash, width: outline.width, colour: outline.colour ?? null } : null, legend: entry.legend === true, name: given("name", typeof entry.name === "string", entry.name, null),
      label: given("label", typeof entry.label === "string", entry.label, ""), labelAt: parseFreePlace(entry.labelAt) ?? null,
    };
  });
  if (new Set(items.map((item) => item.id)).size !== items.length) throw bad("id, used twice");
  return items;
}
