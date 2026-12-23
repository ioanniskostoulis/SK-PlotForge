// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Annotations (OPEN-155): text, arrows and lines a person puts on a plot, each drawn over it. They share one model: a
// point whose X and Y are each held to a data value, so that it follows its axis, or to a place in the frame, so that it
// stays where it is when the axis changes. A line from the frame's one edge to the other at one data value is a reference
// line. Lines take the shell's line style and line ends (`forge-shell/app/line-style`); text is set as the plot's other
// text is, with mathematics between dollar signs.
import { dashArray, capOf, DASH_KINDS, LINE_END_KINDS, lineEndShape, type LineStyle } from "forge-shell/app/line-style";
import { axisFraction, axisValue, inkCentre, PLOT_STYLE, PT, type AxisScale } from "./plot";
import type { MeasureText } from "./plot";
import type { PlotTarget } from "./plot-parts";
import type { PathOp, SceneItem } from "./plot-scene";
import { textScale } from "./plot-text";

/** Where a point is on one axis: at a value of the bottom X or left Y axis, or at a part of the frame from its left or bottom edge (0 to 1; beyond it is outside the frame). */
export type Anchor = { data: number } | { frame: number };
export interface AnnotationPoint { x: Anchor; y: Anchor }

export interface TextAnnotation {
  id: string;
  kind: "text";
  /** The text's centre; with `hold: "start"` the left end of its first baseline, about which it turns too. */
  at: AnnotationPoint;
  /** Held by its start, as the labels of documents before OPEN-210 are, so that they open exactly where they were. */
  hold?: "start";
  /** One or more lines; what is between dollar signs is mathematics. */
  text: string;
  /** Its size in points, on an image in its pixels; null is the size of the plot's other text, or the image's own (`PictureLook`). */
  size: number | null;
  /** Its turn in degrees counter-clockwise, over -180 to 180. */
  angle: number;
  /** `#rrggbb`, or null for the plot's ink, on an image white edged in black. */
  colour: string | null;
}
export interface LineAnnotation {
  id: string;
  /** An arrow is a line that starts with a head at its end; both may have any line ends. */
  kind: "arrow" | "line";
  from: AnnotationPoint;
  to: AnnotationPoint;
  /** The shell's line style: its width in content pixels, so that Thin is the frame's own line; its colour null is the plot's ink. */
  style: LineStyle;
}
export type PlotAnnotation = TextAnnotation | LineAnnotation;
export type AnnotationKind = PlotAnnotation["kind"];
export const ANNOTATION_NAMES: Record<AnnotationKind, string> = { text: "Text", arrow: "Arrow", line: "Line" };

/** An annotation by its kind and its number among those of its kind: "Arrow 1". */
export function annotationName(id: string, all: readonly PlotAnnotation[]): string {
  const item = all.find((each) => each.id === id);
  return item ? `${ANNOTATION_NAMES[item.kind]} ${all.filter((each) => each.kind === item.kind).indexOf(item) + 1}` : "Annotation";
}

/** The style a new arrow or line starts with: thin, solid and in the plot's ink, an arrow with a filled head. */
export const annotationStyle = (kind: LineAnnotation["kind"]): LineStyle => ({ dash: "solid", width: 1, colour: null, ...(kind === "arrow" ? { end: "filled" as const } : {}) });

/** An id none of these annotations has. */
export function nextAnnotationId(existing: readonly PlotAnnotation[]): string {
  const ids = new Set(existing.map((item) => item.id));
  let n = existing.length + 1;
  while (ids.has(`a${n}`)) n++;
  return `a${n}`;
}

// =====================================================================================================================
// PLACES                                                                                     @anchor annotations.places
// =====================================================================================================================

/** Where an anchor falls along its axis, from 0 at its start to 1 at its end; NaN for a value a log axis does not have. */
export const anchorFraction = (anchor: Anchor, scale: AxisScale): number => ("data" in anchor ? axisFraction(scale, anchor.data) : anchor.frame);

/** The anchor at a part of an axis (`anchorFraction` back), held to the data or to the frame. Not for a linked axis. */
export function anchorAt(fraction: number, scale: AxisScale, hold: "data" | "frame"): Anchor {
  if (hold === "frame") return { frame: fraction };
  const value = axisValue(scale, fraction);
  if (!Number.isNaN(value) || scale.log) return { data: value };
  // In a hidden axis break, the nearer of its ends: a point is never held to a value that has no place.
  const gap = scale.pieces!.find((item) => fraction > item.start && fraction < item.end)!;
  return { data: fraction - gap.start < gap.end - fraction ? gap.from : gap.to };
}

/**
 * The point at (x, y) in content pixels, for a point put there by hand. Within `reach` of an edge of the plot area it is
 * held to that edge, so that a line drawn from edge to edge stays one when the axis changes; elsewhere inside, to the
 * data; outside, to the frame. Data keeps six significant digits, finer than any screen shows.
 */
export function pointAt(at: { x: number; y: number }, pen: AnnotationFrame, reach: number): AnnotationPoint {
  const { area } = pen;
  const inside = at.x >= area.x - reach && at.x <= area.x + area.width + reach && at.y >= area.y - reach && at.y <= area.y + area.height + reach;
  const hold = (fraction: number, scale: AxisScale, length: number): Anchor => {
    const edge = [0, 1].find((end) => Math.abs(fraction - end) * length <= reach);
    if (inside && edge !== undefined) return { frame: edge };
    return anchored(fraction, scale, inside ? "data" : "frame");
  };
  return { x: hold((at.x - area.x) / area.width, pen.x, area.width), y: hold(1 - (at.y - area.y) / area.height, pen.y, area.height) };
}

/** What places are worked out with: the plot area and the bottom X and left Y scales; on an image, its pixels (`pictureFrame`). */
export type AnnotationFrame = Pick<AnnotationPen, "area" | "x" | "y">;

/** Where a point is, in content pixels from the plot's corner; null for a value its axis does not have. */
export function annotationPlace(point: AnnotationPoint, pen: AnnotationFrame): { x: number; y: number } | null {
  const at = placeOf(point, pen);
  return at && { x: at.x, y: at.y };
}

/** An anchor held as it is now or as `hold` says, at a part of its axis; rounded finer than a screen shows. */
function anchored(fraction: number, scale: AxisScale, hold: "data" | "frame"): Anchor {
  const made = anchorAt(fraction, scale, hold);
  return "data" in made ? { data: Number(made.data.toPrecision(6)) } : { frame: Number(made.frame.toFixed(4)) };
}
const holdOf = (anchor: Anchor) => ("data" in anchor ? "data" as const : "frame" as const);

/** A point put at (x, y) in content pixels, each axis held as it was; one held to the frame within `reach` of an edge is put on it. */
export function placePoint(point: AnnotationPoint, at: { x: number; y: number }, pen: AnnotationFrame, reach = 0): AnnotationPoint {
  const { area } = pen;
  const put = (anchor: Anchor, fraction: number, scale: AxisScale, length: number): Anchor => {
    const hold = holdOf(anchor), edge = hold === "frame" ? [0, 1].find((end) => Math.abs(fraction - end) * length <= reach) : undefined;
    return edge !== undefined ? { frame: edge } : anchored(fraction, scale, hold);
  };
  return { x: put(point.x, (at.x - area.x) / area.width, pen.x, area.width), y: put(point.y, 1 - (at.y - area.y) / area.height, pen.y, area.height) };
}

/** An annotation moved by (dx, dy) content pixels. A line from one edge of the frame to the opposite one stays across it: it moves only the other way. */
export function moveAnnotation<T extends PlotAnnotation>(item: T, dx: number, dy: number, pen: AnnotationFrame): T {
  const moved = (point: AnnotationPoint, mx: number, my: number): AnnotationPoint => {
    const at = annotationPlace(point, pen);
    if (!at) return point;
    const next = placePoint(point, { x: at.x + mx, y: at.y + my }, pen);
    // An axis it does not move along keeps its anchor to the digit.
    return { x: mx ? next.x : point.x, y: my ? next.y : point.y };
  };
  if (item.kind === "text") return { ...item, at: moved(item.at, dx, dy) };
  const across = (axis: "x" | "y") => { const a = item.from[axis], b = item.to[axis]; return "frame" in a && "frame" in b && Math.min(a.frame, b.frame) === 0 && Math.max(a.frame, b.frame) === 1; };
  const mx = across("x") ? 0 : dx, my = across("y") ? 0 : dy;
  return { ...item, from: moved(item.from, mx, my), to: moved(item.to, mx, my) };
}

/** A point with one axis held to the data or to the frame instead, in the same place; unchanged when its axis does not have it. */
export function holdPoint(point: AnnotationPoint, axis: "x" | "y", hold: "data" | "frame", pen: AnnotationFrame): AnnotationPoint {
  const fraction = anchorFraction(point[axis], pen[axis]);
  return holdOf(point[axis]) === hold || !Number.isFinite(fraction) ? point : { ...point, [axis]: anchored(fraction, pen[axis], hold) };
}

// =====================================================================================================================
// DRAWING                                                                                   @anchor annotations.drawing
// =====================================================================================================================

/** What annotations are drawn with: the plot area, the bottom X and left Y scales, the plot's drawing scale and its text. */
export interface AnnotationPen {
  area: { x: number; y: number; width: number; height: number };
  x: AxisScale; y: AxisScale; k: number; measure: MeasureText;
  text(value: string, x: number, y: number, size: number, anchor: "start" | "middle", rotate: number): SceneItem;
  /** On an image instead of a plot: places and sizes are in its pixels, and nothing is cut at an axis. */
  picture?: PictureLook;
}

/** How annotations look on an image: the size of a text and the width of a thin line, in its pixels. */
export interface PictureLook { size: number; unit: number }
/** The automatic colour on an image, which reads on any picture. */
export const PICTURE_INK = { fill: "#ffffff", edge: "#000000" } as const;

/** A value's place can be a rounding beyond an axis' end, where it still counts as on it. */
const EDGE = 1e-6;

/** A point in content pixels, whether it exists (a log axis has no 0), and whether a data value of it is beyond its axis. */
function placeOf(point: AnnotationPoint, { area, x, y, picture }: AnnotationFrame & Pick<AnnotationPen, "picture">): { x: number; y: number; beyond: boolean } | null {
  const fx = anchorFraction(point.x, x), fy = anchorFraction(point.y, y);
  if (!Number.isFinite(fx) || !Number.isFinite(fy)) return null;
  const off = (anchor: Anchor, f: number) => "data" in anchor && (f < -EDGE || f > 1 + EDGE);
  return { x: area.x + fx * area.width, y: area.y + (1 - fy) * area.height, beyond: !picture && (off(point.x, fx) || off(point.y, fy)) };
}

/** A text's lines measured: its size in pixels, the pitch of its lines, and one ink for all of them, so that they are evenly spaced whatever letters each has. */
function textLayout(item: TextAnnotation, pen: AnnotationPen) {
  const size = pen.picture ? item.size ?? pen.picture.size : (item.size ?? PLOT_STYLE.textPt) * PT * textScale(pen.k), lines = item.text.split("\n"), inks = lines.map((line) => pen.measure(line, size / PT));
  return { size, lines, pitch: size * 1.25, ink: { width: Math.max(...inks.map((ink) => ink.width)), ascent: Math.max(...inks.map((ink) => ink.ascent)), descent: Math.max(...inks.map((ink) => ink.descent)) } };
}

/** The size of a text's ink before it is turned, in content pixels. */
function textSize(item: TextAnnotation, pen: AnnotationPen): { width: number; height: number } {
  const { ink, lines, pitch } = textLayout(item, pen);
  return { width: ink.width, height: ink.ascent + ink.descent + (lines.length - 1) * pitch };
}

/** The middle of a text's ink, where its box is turned about; null when it has no place. */
function textCentre(item: TextAnnotation, pen: AnnotationPen): { x: number; y: number } | null {
  const at = annotationPlace(item.at, pen);
  if (!at || item.hold !== "start") return at;
  const { ink, lines, pitch } = textLayout(item, pen), turn = (-item.angle * Math.PI) / 180;
  const dx = ink.width / 2, dy = (ink.descent - ink.ascent + (lines.length - 1) * pitch) / 2;
  return { x: at.x + dx * Math.cos(turn) - dy * Math.sin(turn), y: at.y + dx * Math.sin(turn) + dy * Math.cos(turn) };
}

/** A text held by its middle instead of its start, where it is. */
export function centredText(item: TextAnnotation, pen: AnnotationPen): TextAnnotation {
  const centre = item.hold ? textCentre(item, pen) : null;
  if (!centre) return item;
  const { hold: _hold, ...rest } = item;
  return { ...rest, at: placePoint(item.at, centre, pen) };
}

/** A text turned to an angle about its middle, however it is held. */
export function turnText(item: TextAnnotation, angle: number, pen: AnnotationPen): TextAnnotation {
  const turned = { ...item, angle };
  if (!item.hold) return turned;
  const from = textCentre(item, pen), to = textCentre(turned, pen), at = annotationPlace(item.at, pen);
  return from && to && at ? { ...turned, at: placePoint(item.at, { x: at.x + from.x - to.x, y: at.y + from.y - to.y }, pen) } : turned;
}

/** A text, centred on its point and turned about it. One held to a value beyond its axis is not drawn, as a marker there is not. */
function textItems(item: TextAnnotation, pen: AnnotationPen): SceneItem[] {
  const at = placeOf(item.at, pen);
  if (!at || at.beyond || !item.text.trim()) return [];
  const { size, lines, pitch, ink } = textLayout(item, pen), dy = inkCentre(ink);
  return lines.flatMap((line, index): SceneItem[] => {
    if (!line.trim()) return [];
    const made = pen.text(line, at.x, at.y, size, item.hold ?? "middle", item.angle ? -item.angle : 0);
    if (made.kind !== "text") return [];
    const edge = pen.picture && !item.colour ? { edge: { colour: PICTURE_INK.edge, width: Math.max(2, size / 6) } } : {};
    return [{ ...made, dy: item.hold ? index * pitch : dy + (index - (lines.length - 1) / 2) * pitch, colour: item.colour ?? (pen.picture ? PICTURE_INK.fill : PLOT_STYLE.ink), ...edge }];
  });
}

/**
 * An arrow or a line with its ends, as the shell's `drawLine` draws it. One held to a value beyond its axis is cut at the
 * frame, as a series' line is; others are drawn whole, so that an arrow may start outside the frame.
 */
function lineItems(item: LineAnnotation, pen: AnnotationPen): SceneItem[] {
  const from = placeOf(item.from, pen), to = placeOf(item.to, pen);
  if (!from || !to || (from.x === to.x && from.y === to.y)) return [];
  const { style } = item, width = style.width * (pen.picture?.unit ?? pen.k), colour = style.colour ?? (pen.picture ? PICTURE_INK.fill : PLOT_STYLE.ink);
  const start = lineEndShape(style.start ?? "none", from, to, width), end = lineEndShape(style.end ?? "none", to, from, width);
  const solid = { colour, width, dash: [] };
  const items: SceneItem[] = [{
    kind: "path", ops: [{ op: "M", x: start.line.x, y: start.line.y }, { op: "L", x: end.line.x, y: end.line.y }],
    stroke: { colour, width, dash: dashArray(style.dash, width) }, cap: capOf(style.dash), join: "miter",
  }];
  for (const mark of [...start.marks, ...end.marks]) {
    const ops = mark.points.map((point, index): PathOp => ({ op: index ? "L" : "M", x: point.x, y: point.y }));
    if (mark.closed) ops.push({ op: "Z" });
    items.push({ kind: "path", ops, ...(mark.filled ? { fill: colour } : { stroke: solid }), cap: "butt", join: "miter" });
  }
  // On an image a line of no colour is edged: the same shapes, wider, under all of it.
  if (pen.picture && !style.colour) { const { unit } = pen.picture; return [...items.flatMap((each) => edged(each, unit)), ...items]; }
  return from.beyond || to.beyond ? [{ kind: "clip", ...pen.area, items }] : items;
}

/** The dark edge of a line's item, `unit` wide on each side; it carries no part, as only the line itself shows that it is chosen. */
function edged(item: SceneItem, unit: number): SceneItem[] {
  if (item.kind !== "path") return [];
  const { fill: _fill, ...rest } = item;
  return [{ ...rest, edge: true, stroke: { colour: PICTURE_INK.edge, width: (item.stroke?.width ?? 0) + 2 * unit, dash: item.stroke?.dash ?? [] } }];
}

/** An item marked as this annotation's, so that the work surface can draw it again in the selection colour. */
const marked = (id: string) => (item: SceneItem): SceneItem => (item.kind === "clip" ? { ...item, items: item.items.map(marked(id)) } : item.kind === "path" && item.edge ? item : { ...item, part: { kind: "annotation", ids: [id] } });

/** A plot's annotations as scene items, in their order, the last on top. */
export const annotationItems = (annotations: readonly PlotAnnotation[], pen: AnnotationPen): SceneItem[] =>
  annotations.flatMap((item) => (item.kind === "text" ? textItems(item, pen) : lineItems(item, pen)).map(marked(item.id)));

/** The part of a segment inside a box; null when none of it is. */
function clipSegment(a: { x: number; y: number }, b: { x: number; y: number }, box: { x: number; y: number; width: number; height: number }): { x: number; y: number }[] | null {
  let from = 0, to = 1;
  for (const [start, delta, low, high] of [[a.x, b.x - a.x, box.x, box.x + box.width], [a.y, b.y - a.y, box.y, box.y + box.height]]) {
    if (!delta) { if (start < low || start > high) return null; continue; }
    const t = [(low - start) / delta, (high - start) / delta].sort((p, q) => p - q);
    from = Math.max(from, t[0]);
    to = Math.min(to, t[1]);
  }
  const at = (t: number) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
  return from < to ? [at(from), at(to)] : null;
}

/** Where a plot's annotations can be pointed at, as they are drawn: the last, which is on top, first. One not drawn has no target. */
export function annotationTargets(annotations: readonly PlotAnnotation[], pen: AnnotationPen): PlotTarget[] {
  return annotations.flatMap((item): PlotTarget[] => {
    const part = { kind: "annotation" as const, ids: [item.id] };
    if (item.kind !== "text") {
      const from = placeOf(item.from, pen), to = placeOf(item.to, pen);
      if (!from || !to || (from.x === to.x && from.y === to.y)) return [];
      const run = from.beyond || to.beyond ? clipSegment(from, to, pen.area) : [{ x: from.x, y: from.y }, { x: to.x, y: to.y }];
      return run ? [{ part, runs: [run] }] : [];
    }
    const held = placeOf(item.at, pen), at = textCentre(item, pen);
    if (!held || !at || held.beyond || !item.text.trim()) return [];
    const { width, height } = textSize(item, pen);
    return [{ part, box: { x: at.x - width / 2, y: at.y - height / 2, width, height }, ...(item.angle ? { turn: -item.angle } : {}) }];
  }).reverse();
}

// =====================================================================================================================
// THE DOCUMENT                                                                         @anchor annotations.the-document
// =====================================================================================================================

const anchorRecord = (anchor: Anchor) => ("data" in anchor ? { data: anchor.data } : { frame: anchor.frame });
const pointRecord = (point: AnnotationPoint) => ({ x: anchorRecord(point.x), y: anchorRecord(point.y) });

/** An annotation as the document stores it, keys in a fixed order, each setting left out while it is the default. */
export function annotationRecord(item: PlotAnnotation): Record<string, unknown> {
  if (item.kind === "text") {
    return { id: item.id, kind: item.kind, at: pointRecord(item.at), ...(item.hold ? { hold: item.hold } : {}), text: item.text, ...(item.size !== null ? { size: item.size } : {}), ...(item.angle ? { angle: item.angle } : {}), ...(item.colour ? { colour: item.colour } : {}) };
  }
  const { dash, width, colour, start = "none", end = "none" } = item.style;
  return { id: item.id, kind: item.kind, from: pointRecord(item.from), to: pointRecord(item.to), dash, width, ...(colour ? { colour } : {}), ...(start !== "none" ? { start } : {}), ...(end !== "none" ? { end } : {}) };
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
/** The largest text on an image, in its pixels. */
export const PICTURE_TEXT_MAX = 2000;
const WIDTHS: readonly number[] = [1, 1.5, 2, 3] satisfies LineStyle["width"][];

/** The annotations of a plot, or of an image (`picture`: in its pixels), from the document; one stored without them has none. `bad` makes the error for what is invalid. */
export function parseAnnotations(raw: unknown, bad: (what: string) => Error, picture = false): PlotAnnotation[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw bad("list");
  const anchor = (value: any): Anchor => {
    if (isNumber(value?.data)) return { data: value.data };
    if (!picture && isNumber(value?.frame)) return { frame: value.frame };
    throw bad("position");
  };
  const point = (value: any): AnnotationPoint => ({ x: anchor(value?.x), y: anchor(value?.y) });
  const items = raw.map((entry: any): PlotAnnotation => {
    if (!entry || typeof entry !== "object" || typeof entry.id !== "string" || !entry.id) throw bad("id");
    if (entry.colour !== undefined && !(typeof entry.colour === "string" && /^#[0-9a-f]{6}$/i.test(entry.colour))) throw bad("colour");
    const colour: string | null = entry.colour ?? null;
    if (entry.kind === "text") {
      if (typeof entry.text !== "string") throw bad("text");
      if (entry.size !== undefined && !(isNumber(entry.size) && entry.size > 0 && entry.size <= (picture ? PICTURE_TEXT_MAX : 144))) throw bad("size");
      if (entry.angle !== undefined && !(isNumber(entry.angle) && Math.abs(entry.angle) <= 360)) throw bad("angle");
      if (entry.hold !== undefined && entry.hold !== "start") throw bad("position");
      return { id: entry.id, kind: "text", at: point(entry.at), ...(entry.hold ? { hold: "start" as const } : {}), text: entry.text, size: entry.size ?? null, angle: entry.angle ?? 0, colour };
    }
    if (entry.kind !== "arrow" && entry.kind !== "line") throw bad("kind");
    if (!DASH_KINDS.includes(entry.dash)) throw bad("dash");
    if (!WIDTHS.includes(entry.width)) throw bad("line width");
    for (const key of ["start", "end"] as const) if (entry[key] !== undefined && !LINE_END_KINDS.includes(entry[key])) throw bad("line end");
    return { id: entry.id, kind: entry.kind, from: point(entry.from), to: point(entry.to), style: { dash: entry.dash, width: entry.width, colour, ...(entry.start ? { start: entry.start } : {}), ...(entry.end ? { end: entry.end } : {}) } };
  });
  if (new Set(items.map((item) => item.id)).size !== items.length) throw bad("id, used twice");
  return items;
}
