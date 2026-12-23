// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Regions of interest (roadmap I4): rectangles, ellipses, polygons, freehand outlines and lines, drawn on an image and
// stored with it. Coordinates are pixels of the result of the image's steps, from its top-left corner, and may be
// fractional. A region has an exact geometric area, and a mask: the pixels whose centres lie inside it, which is what
// measurements (I6) count. Calibration changes reported areas and lengths, never the mask. An outline or a line may be
// curved (OPEN-204): its points are then the nodes of a Bezier path, with their control handles in `handles`, edited as
// the shell's `BezierPath` (`roiPath`, `setRoiPath`).
import { flattenPath, type BezierPath } from "forge-shell/app/bezier-path";
import { DASH_KINDS, LINE_END_KINDS } from "forge-shell/app/line-style";
import { LINE } from "forge-shell/app/line-widths";
import { DEFAULT_SHAPE_STYLE, SHAPE_FILLS, type ShapeStyle } from "forge-shell/app/shape-style";
import { areaOf, lengthOf, type Scale } from "./calibration";
import { normalAngle, radians, turnedBounds, turnPoint, unturn } from "./layout";
import type { Shape } from "./steps";

// =====================================================================================================================
// GIVEN VALUES                                                                                 @anchor roi.given-values
// =====================================================================================================================

export type RoiType = "rectangle" | "ellipse" | "polygon" | "freehand" | "line";
export const ROI_TYPES: readonly RoiType[] = ["rectangle", "ellipse", "polygon", "freehand", "line"];
export type Point = [x: number, y: number];

/** `style` is the region's own look, left out while it is the shell's default; `showName: false` hides its name on the picture. */
interface RoiBase { id: string; name: string; style?: ShapeStyle; showName?: false }
/** A rectangle, or the ellipse inscribed in it: the upright box's top-left corner and size, and how far it is turned about its centre (degrees clockwise; left out when it is upright). */
export type BoxRoi = RoiBase & { type: "rectangle" | "ellipse"; x: number; y: number; width: number; height: number; angle?: number };
/** A node's control handles, in image pixels (null: none, a straight side), and whether they stay in line. */
export interface NodeHandles { in: Point | null; out: Point | null; smooth: boolean }
/** A closed outline (polygon, freehand) or an open line of two or more points; `handles`, one for each point, only when it is curved. */
export type PointsRoi = RoiBase & { type: "polygon" | "freehand" | "line"; points: Point[]; handles?: NodeHandles[] };
export type Roi = BoxRoi | PointsRoi;

/** A rectangle or an ellipse, given by its box. */
export const isBox = (roi: Roi): roi is BoxRoi => roi.type === "rectangle" || roi.type === "ellipse";

/** Freehand points closer than this to the previous one, in image pixels, are left out while drawing. */
export const FREEHAND_STEP_PX = 1;
/** A freehand stroke is kept as a curve no farther than this from it, in image pixels. */
export const FREEHAND_FIT_PX = 1;
/** Curves are measured and masked as points no farther than this from them, in image pixels. */
const CURVE_TOLERANCE_PX = 0.01;

// =====================================================================================================================
// THE LOOK                                                                                         @anchor roi.the-look
// =====================================================================================================================

/** A region's look: its own, or the shell's default. */
export const roiStyle = (roi: Roi): ShapeStyle => roi.style ?? { ...DEFAULT_SHAPE_STYLE };

const STYLE_KEYS = ["colour", "fill", "dash", "width", "start", "end", "size"] as const;
/** Whether a look is the shell's default, which is not written. */
export const isDefaultStyle = (style: ShapeStyle): boolean => STYLE_KEYS.every((key) => style[key] === DEFAULT_SHAPE_STYLE[key]);

/** What a region carries beyond its shape, for a copy of it in another shape. */
export const roiLook = (roi: Roi): Pick<Roi, "style" | "showName"> => ({ ...(roi.style ? { style: { ...roi.style } } : {}), ...(roi.showName === false ? { showName: false as const } : {}) });

const isPlace = (value: unknown, key: "shape" | "palette") => !!value && typeof value === "object" && Number.isInteger((value as Record<string, unknown>)[key]) && (value as Record<string, number>)[key] >= 0;

/** A look from a document, checked; what a document leaves out is the default. */
function parseStyle(raw: unknown, name: string): ShapeStyle {
  const style = { ...DEFAULT_SHAPE_STYLE, ...(raw as Partial<ShapeStyle>) };
  const colour = style.colour;
  const colourOk = colour === null || (typeof colour === "string" ? /^#[0-9a-f]{6}$/i.test(colour) : isPlace(colour, "shape") || isPlace(colour, "palette"));
  if (!raw || typeof raw !== "object" || !colourOk || !SHAPE_FILLS.includes(style.fill) || !DASH_KINDS.includes(style.dash) || !(style.width === null || Object.values(LINE).includes(style.width))
    || !LINE_END_KINDS.includes(style.start) || !LINE_END_KINDS.includes(style.end) || !(Number.isFinite(style.size) && style.size > 0)) throw new RoiError(`The region ${name} has a style that is not valid.`);
  return { colour: style.colour, fill: style.fill, dash: style.dash, width: style.width, start: style.start, end: style.end, size: style.size };
}

// =====================================================================================================================
// NODES AND CURVES                                                                         @anchor roi.nodes-and-curves
// =====================================================================================================================

/** The region's outline or line as the shell's path, to draw and to edit; null for a box, which has no nodes. */
export function roiPath(roi: Roi): BezierPath | null {
  if (isBox(roi)) return null;
  const at = (p: Point | null | undefined) => (p ? { x: p[0], y: p[1] } : null);
  return {
    closed: roi.type !== "line",
    anchors: roi.points.map(([x, y], i) => ({ x, y, in: at(roi.handles?.[i].in), out: at(roi.handles?.[i].out), smooth: roi.handles?.[i].smooth ?? false })),
  };
}

/**
 * A path as a region's shape, to hundredths of a pixel: closed, it keeps the type of outline it had (a line becomes a
 * polygon); open, it is a line. A path without handles is plain points.
 */
export function pathShape(path: BezierPath, type: PointsRoi["type"]): Pick<PointsRoi, "type" | "points" | "handles"> {
  const at = (p: { x: number; y: number }): Point => [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100];
  const curved = path.anchors.some((a) => a.in || a.out);
  return {
    type: !path.closed ? "line" : type === "line" ? "polygon" : type, points: path.anchors.map(at),
    ...(curved ? { handles: path.anchors.map((a) => ({ in: a.in && at(a.in), out: a.out && at(a.out), smooth: a.smooth })) } : {}),
  };
}

/** How long a quarter ellipse's handles are, as a share of its semi-axes: the curve is then within 0.03 % of the ellipse. */
const QUARTER = 0.5522847498;

/** A rectangle's or an ellipse's outline as a path, turned as it is: four corners, or four smooth nodes at the ends of its axes. */
export function boxPath(roi: BoxRoi): BezierPath {
  const a = roi.width / 2, b = roi.height / 2, cx = roi.x + a, cy = roi.y + b;
  const at = (dx: number, dy: number) => { const [x, y] = turnPoint(cx + dx, cy + dy, cx, cy, roi.angle ?? 0); return { x, y }; };
  if (roi.type === "rectangle") return { closed: true, anchors: [at(-a, -b), at(a, -b), at(a, b), at(-a, b)].map((p) => ({ ...p, in: null, out: null, smooth: false })) };
  const p = a * QUARTER, q = b * QUARTER;
  return { closed: true, anchors: [
    { ...at(0, -b), in: at(-p, -b), out: at(p, -b), smooth: true }, { ...at(a, 0), in: at(a, -q), out: at(a, q), smooth: true },
    { ...at(0, b), in: at(p, b), out: at(-p, b), smooth: true }, { ...at(-a, 0), in: at(-a, q), out: at(-a, -q), smooth: true },
  ] };
}

/** Turn a rectangle or an ellipse to an angle in degrees clockwise, in place. */
export function turnRoi(roi: BoxRoi, degrees: number): void {
  const angle = Math.round(normalAngle(degrees) * 100) / 100;
  if (angle) roi.angle = angle; else delete roi.angle;
}

/** A rectangle or an ellipse as a polygon with nodes, under the same id and name. */
export const convertedRoi = (roi: BoxRoi): PointsRoi => ({ id: roi.id, name: roi.name, ...roiLook(roi), ...pathShape(boxPath(roi), "polygon") });

/** Give a region an edited path, in place. */
export function setRoiPath(roi: PointsRoi, path: BezierPath): void {
  delete roi.handles;
  Object.assign(roi, pathShape(path, roi.type));
}

/** The pieces a split cut off a line, added to an image's regions as lines of their own, with the look of the split one. */
export function addPieces(rois: Roi[], pieces: readonly BezierPath[], from?: Roi): void {
  for (const piece of pieces) rois.push({ id: newRoiId(rois), name: newRoiName("line", rois), ...(from ? roiLook(from) : {}), ...pathShape(piece, "line") });
}

/** The outline or line as points: its own when it is straight, else along its curves, within a hundredth of a pixel. */
export function outlinePoints(roi: PointsRoi, tolerance = CURVE_TOLERANCE_PX): Point[] {
  return roi.handles ? flattenPath(roiPath(roi)!, tolerance).map(({ x, y }): Point => [x, y]) : roi.points;
}

// =====================================================================================================================
// NEW REGIONS                                                                                   @anchor roi.new-regions
// =====================================================================================================================

/** A name for a new region of a type: `Rectangle 1`, the smallest number not yet used for that type. */
export function newRoiName(type: RoiType, rois: readonly Roi[]): string {
  const base = type[0].toUpperCase() + type.slice(1);
  const used = new Set(rois.map((roi) => roi.name));
  let n = 1;
  while (used.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/** A new id unique within `rois`. */
export function newRoiId(rois: readonly Roi[]): string {
  const used = new Set(rois.map((roi) => roi.id));
  let n = rois.length + 1;
  while (used.has(`roi-${n}`)) n++;
  return `roi-${n}`;
}

/** The box from two corners dragged in any direction. */
export function boxFrom(a: Point, b: Point): { x: number; y: number; width: number; height: number } {
  return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), width: Math.abs(b[0] - a[0]), height: Math.abs(b[1] - a[1]) };
}

/**
 * The convex hull of points (Andrew's monotone chain), counter-clockwise on screen from the leftmost point, without
 * repeated or collinear points; fewer than three distinct points give those points.
 */
export function convexHull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) return sorted.map((p) => [p[0], p[1]]);
  const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const chain: Point[] = [];
    for (const p of list) { while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], p) <= 0) chain.pop(); chain.push(p); }
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half([...sorted].reverse())].map((p) => [p[0], p[1]]);
}

/** A curved region's hull follows its curves to a quarter of a pixel, to keep its nodes few. */
const HULL_TOLERANCE_PX = 0.25;

/** The convex hull of a polygon or freehand region, as a new polygon's points; null for any other region. */
export function hullOf(roi: Roi): Point[] | null {
  if (roi.type !== "polygon" && roi.type !== "freehand") return null;
  return convexHull(outlinePoints(roi, HULL_TOLERANCE_PX));
}

/** Why a region cannot be kept, or null: a box needs a size, an outline three distinct points, a line two, and a curve handles for each of its points. */
export function roiProblem(roi: Roi): string | null {
  const finite = (...values: number[]) => values.every(Number.isFinite);
  if (isBox(roi)) {
    if (!finite(roi.x, roi.y, roi.width, roi.height, roi.angle ?? 0)) return "The region has an invalid position or size.";
    if (!(roi.width > 0 && roi.height > 0)) return "The region needs a width and a height above 0.";
    return null;
  }
  if (!roi.points.every((point) => point.length === 2 && finite(point[0], point[1]))) return "The region has an invalid point.";
  if (roi.handles && (roi.handles.length !== roi.points.length || !roi.handles.every((node) => [node.in, node.out].every((p) => !p || (p.length === 2 && finite(p[0], p[1])))))) return "The region has an invalid curve.";
  const distinct = new Set(roi.points.map(([x, y]) => `${x} ${y}`)).size;
  if (roi.type === "line") return distinct >= 2 ? null : "A line needs two different points.";
  if (distinct < 3) return "An outline needs at least three different points.";
  if (roiAreaPx(roi) === 0) return "The outline encloses no area.";
  return null;
}

// =====================================================================================================================
// GEOMETRY                                                                                         @anchor roi.geometry
// =====================================================================================================================

/** The shoelace formula: half the absolute sum of x_i · y_{i+1} − x_{i+1} · y_i around the closed outline. */
export function polygonArea(points: readonly Point[]): number {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i], [x1, y1] = points[(i + 1) % points.length];
    twice += x0 * y1 - x1 * y0;
  }
  return Math.abs(twice) / 2;
}

/**
 * The area inside closed curves, exactly, by Green's theorem: for a cubic P0…P3 with cij = Pi × Pj, twice its part is
 * (6 c01 + 3 c02 + c03 + 3 c12 + 3 c13 + 6 c23) / 10, which for a straight side is the shoelace formula's c03.
 */
function curvedArea(path: BezierPath): number {
  let twice = 0;
  path.anchors.forEach((a, i) => {
    const b = path.anchors[(i + 1) % path.anchors.length], p = [a, a.out ?? a, b.in ?? b, b];
    const c = (j: number, k: number) => p[j].x * p[k].y - p[k].x * p[j].y;
    twice += (6 * c(0, 1) + 3 * c(0, 2) + c(0, 3) + 3 * c(1, 2) + 3 * c(1, 3) + 6 * c(2, 3)) / 10;
  });
  return Math.abs(twice) / 2;
}

/** The exact area enclosed, in px² (a line encloses none): w · h, π · (w/2) · (h/2), the shoelace area, or the curves' own. */
export function roiAreaPx(roi: Roi): number {
  if (isBox(roi)) return roi.type === "rectangle" ? roi.width * roi.height : Math.PI * (roi.width / 2) * (roi.height / 2);
  return roi.type === "line" ? 0 : roi.handles ? curvedArea(roiPath(roi)!) : polygonArea(roi.points);
}

/** The exact area in calibrated units squared (px² without a calibration). */
export const roiArea = (roi: Roi, scale: Scale): number => areaOf(roiAreaPx(roi), scale);

/**
 * The boundary length in calibrated units, or the length of a line. An ellipse uses Ramanujan's second
 * approximation, π (a + b) (1 + 3h / (10 + √(4 − 3h))), h = ((a − b) / (a + b))², which is exact for a circle, within
 * 5 · 10⁻¹⁰ relative at an axis ratio of 2 and 1.2 · 10⁻⁵ at 10 (against the numerical integral); a and b are the semi-axes in calibrated units, so a non-square pixel is allowed for.
 */
export function roiPerimeter(roi: Roi, scale: Scale): number {
  if (isBox(roi)) {
    const { width: w, height: h0 } = roi, turn = radians(roi.angle ?? 0), cos = Math.cos(turn), sin = Math.sin(turn);
    if (roi.type === "rectangle") return roi.angle ? 2 * (lengthOf(w * cos, w * sin, scale) + lengthOf(h0 * sin, h0 * cos, scale)) : 2 * (w * scale.x + h0 * scale.y);
    let a = (w / 2) * scale.x, b = (h0 / 2) * scale.y;
    if (roi.angle) {
      // Turned, with pixels that are not square, its calibrated semi-axes are the singular values of scale · turn · axes.
      const sum = (w / 2) ** 2 * ((scale.x * cos) ** 2 + (scale.y * sin) ** 2) + (h0 / 2) ** 2 * ((scale.x * sin) ** 2 + (scale.y * cos) ** 2);
      const product = a * b, root = Math.sqrt(Math.max(0, sum * sum - 4 * product * product));
      a = Math.sqrt((sum + root) / 2);
      b = product / a;
    }
    const h = ((a - b) / (a + b)) ** 2;
    return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
  }
  const closed = roi.type !== "line", points = outlinePoints(roi);
  let total = 0;
  const n = points.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [x0, y0] = points[i], [x1, y1] = points[(i + 1) % n];
    total += lengthOf(x1 - x0, y1 - y0, scale);
  }
  return total;
}

/** Is the point inside the region? Boxes are half-open, [x, x + w) × [y, y + h); outlines use the even-odd rule. */
export function roiContains(roi: Roi, px: number, py: number): boolean {
  if (isBox(roi)) {
    if (roi.angle) [px, py] = unturn(roi, px, py);
    if (roi.type === "rectangle") return px >= roi.x && px < roi.x + roi.width && py >= roi.y && py < roi.y + roi.height;
    const a = roi.width / 2, b = roi.height / 2;
    return ((px - roi.x - a) / a) ** 2 + ((py - roi.y - b) / b) ** 2 <= 1;
  }
  if (roi.type === "line") return false;
  return crossings(outlinePoints(roi), py).filter((x) => px < x).length % 2 === 1;
}

/** Where the closed outline crosses the level `py`, unsorted; a side takes its upper end and not its lower. */
function crossings(points: readonly Point[], py: number): number[] {
  const found: number[] = [];
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i], [xj, yj] = points[j];
    if ((yi > py) !== (yj > py)) found.push(((xj - xi) * (py - yi)) / (yj - yi) + xi);
  }
  return found;
}

/** The distance from a point to the segment a–b. */
export function segmentDistance(px: number, py: number, a: Point, b: Point): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}

/**
 * Does a click at (px, py) take the region: within `tolerance` of its outline (a line, a box's edges, an ellipse's
 * curve, an outline's closed edges)? The inside does not take it, so that the picture under a region stays reachable.
 */
export function roiHit(roi: Roi, px: number, py: number, tolerance: number): boolean {
  return roiEdgeDistance(roi, px, py) <= tolerance;
}

/** The distance from a point to the region's outline, in its pixels. */
export function roiEdgeDistance(roi: Roi, px: number, py: number): number {
  let points: Point[];
  let closed = true;
  if (isBox(roi)) {
    const { x, y, width: w, height: h } = roi;
    if (roi.angle) [px, py] = unturn(roi, px, py);
    if (roi.type === "rectangle") points = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    else {
      // The curve as a fine polygon: a segment for about every pixel of its length, at least 64.
      const a = w / 2, b = h / 2, n = Math.max(64, Math.ceil(Math.PI * (a + b)));
      points = Array.from({ length: n }, (_, i) => [x + a + a * Math.cos((2 * Math.PI * i) / n), y + b + b * Math.sin((2 * Math.PI * i) / n)] as Point);
    }
  } else {
    points = outlinePoints(roi);
    closed = roi.type !== "line";
  }
  let best = Infinity;
  for (let i = 0; i < (closed ? points.length : points.length - 1); i++) best = Math.min(best, segmentDistance(px, py, points[i], points[(i + 1) % points.length]));
  return best;
}

/** The region's bounding box. */
export function roiBounds(roi: Roi): { x: number; y: number; width: number; height: number } {
  if (isBox(roi)) {
    if (!roi.angle || roi.type === "rectangle") return turnedBounds(roi);
    const a = roi.width / 2, b = roi.height / 2, turn = radians(roi.angle), across = Math.hypot(a * Math.cos(turn), b * Math.sin(turn)), down = Math.hypot(a * Math.sin(turn), b * Math.cos(turn));
    return { x: roi.x + a - across, y: roi.y + b - down, width: 2 * across, height: 2 * down };
  }
  const points = outlinePoints(roi), xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
  return boxFrom([Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]);
}

// =====================================================================================================================
// THE MASK                                                                                         @anchor roi.the-mask
// =====================================================================================================================

/**
 * The region's pixels: 1 where the centre of pixel (x, y), at (x + 0.5, y + 0.5), lies inside, for an image of
 * `shape`. Parts outside the image are left out. A line has no mask (null).
 */
export function roiMask(roi: Roi, shape: Pick<Shape, "widthPx" | "heightPx">): Uint8Array | null {
  if (roi.type === "line") return null;
  const { widthPx: W, heightPx: H } = shape;
  const mask = new Uint8Array(W * H);
  const box = roiBounds(roi);
  const x0 = Math.max(0, Math.floor(box.x)), x1 = Math.min(W, Math.ceil(box.x + box.width));
  const y0 = Math.max(0, Math.floor(box.y)), y1 = Math.min(H, Math.ceil(box.y + box.height));
  if (!isBox(roi)) {
    // An outline by rows: the pixels whose centres lie between each two crossings, as `roiContains` counts them.
    const points = outlinePoints(roi);
    for (let y = y0; y < y1; y++) {
      const at = crossings(points, y + 0.5).sort((a, b) => a - b);
      for (let i = 0; i + 1 < at.length; i += 2) {
        for (let x = Math.max(x0, Math.ceil(at[i] - 0.5)); x < x1 && x + 0.5 < at[i + 1]; x++) mask[y * W + x] = 1;
      }
    }
    return mask;
  }
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (roiContains(roi, x + 0.5, y + 0.5)) mask[y * W + x] = 1;
  return mask;
}

/** The number of pixels in a mask. */
export const maskCount = (mask: Uint8Array): number => mask.reduce((sum, value) => sum + value, 0);

// =====================================================================================================================
// READING AND WRITING                                                                   @anchor roi.reading-and-writing
// =====================================================================================================================

export class RoiError extends Error {}

/** A region from a document, checked; anything else is refused with a sentence. */
export function parseRoi(raw: unknown): Roi {
  const data = raw as Record<string, unknown>;
  if (!data || typeof data !== "object") throw new RoiError("The document has an invalid region.");
  const { id, name, type } = data as { id: unknown; name: unknown; type: RoiType };
  if (typeof id !== "string" || !id) throw new RoiError("The document has a region without an id.");
  if (typeof name !== "string" || !name) throw new RoiError("The document has a region without a name.");
  if (!ROI_TYPES.includes(type)) throw new RoiError(`The document has a region of an unknown type (${String(type)}).`);
  const roi = (type === "rectangle" || type === "ellipse")
    ? { id, name, type, x: data.x, y: data.y, width: data.width, height: data.height, ...(data.angle ? { angle: data.angle } : {}) } as BoxRoi
    : { id, name, type, points: Array.isArray(data.points) ? data.points.map((point) => (Array.isArray(point) ? [point[0], point[1]] : [NaN, NaN])) : [],
      ...(Array.isArray(data.handles) ? { handles: data.handles.map((node) => ({ in: node?.in ?? null, out: node?.out ?? null, smooth: node?.smooth === true })) } : {}) } as PointsRoi;
  const problem = roiProblem(roi);
  if (problem) throw new RoiError(`The region ${name} is not valid. ${problem}`);
  if (data.style !== undefined) { const style = parseStyle(data.style, name); if (!isDefaultStyle(style)) roi.style = style; }
  if (data.showName === false) roi.showName = false;
  return roi;
}

/** A region with its fields in a fixed order, so that writing a document twice gives the same bytes. */
export function roiRecord(roi: Roi): Record<string, unknown> {
  // Only a look that is not the default is written, so a document without one keeps its bytes.
  const look = { ...(roi.style && !isDefaultStyle(roi.style) ? { style: { ...roi.style } } : {}), ...(roi.showName === false ? { showName: false } : {}) };
  if (isBox(roi)) return { id: roi.id, name: roi.name, type: roi.type, x: roi.x, y: roi.y, width: roi.width, height: roi.height, ...(roi.angle ? { angle: roi.angle } : {}), ...look };
  return { ...look, id: roi.id, name: roi.name, type: roi.type, points: roi.points.map(([x, y]) => [x, y]),
    // Only a curved region has handles, so a document without curves keeps its bytes; a node writes only what it has.
    ...(roi.handles ? { handles: roi.handles.map((node) => ({ ...(node.in ? { in: [...node.in] } : {}), ...(node.out ? { out: [...node.out] } : {}), ...(node.smooth ? { smooth: true } : {}) })) } : {}) };
}
