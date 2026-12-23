// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Annotations on images (OPEN-210): texts and arrows over a picture, in the model of a plot's (annotations.ts) with every
// point in pixels of the result of the steps. They never change pixels; an export draws them into its picture only with
// Show overlays. When the steps change, each stays over the pixels it was put on. The text labels of older documents
// (roadmap I14) open as texts held by the left end of their baseline, so that they look as they did.
import { hasMath, layoutMath, withMath } from "forge-shell/app/text-math";
import { annotationItems, annotationTargets, centredText, type AnnotationFrame, type AnnotationPen, type AnnotationPoint, type PlotAnnotation, type TextAnnotation } from "./annotations";
import { normalAngle } from "./layout";
import { PT, type AxisScale, type MeasureText } from "./plot";
import type { PlotTarget } from "./plot-parts";
import type { SceneItem } from "./plot-scene";
import { textFamilies } from "./plot-text";
import { clampCrop, stepProblem, traceShapes, type Shape, type Step } from "./steps";

/** The weight annotations' text has on a picture, where thin letters are lost. */
export const PICTURE_TEXT_WEIGHT = 600;

type PixelSize = Pick<Shape, "widthPx" | "heightPx">;

/** What places on an image are worked out with: data is pixels of its result, y counted down from its top. */
export function pictureFrame({ widthPx: W, heightPx: H }: PixelSize): AnnotationFrame {
  const scale = (min: number, max: number): AxisScale => ({ min, max, step: 0 });
  return { area: { x: 0, y: 0, width: W, height: H }, x: scale(0, W), y: scale(H, 0) };
}

/** The point at (x, y) in pixels of an image's result. */
export const pixelPoint = (x: number, y: number): AnnotationPoint => ({ x: { data: Number(x.toFixed(2)) }, y: { data: Number(y.toFixed(2)) } });

/** The size a text on an image has by itself, in its pixels: 1/30 of the shorter side, at least 10. */
export const pictureTextSize = ({ widthPx, heightPx }: PixelSize): number => Math.max(10, Math.round(Math.min(widthPx, heightPx) / 30));

/** What an image's annotations are drawn with. `measure` measures in the weight of `PICTURE_TEXT_WEIGHT`. */
export function picturePen(size: PixelSize, measure: MeasureText): AnnotationPen {
  const families = textFamilies(), plain: MeasureText = (text, pt, family) => measure(text, pt, family ?? families.text);
  return {
    ...pictureFrame(size), k: 1, measure: withMath(plain, PT, textFamilies),
    // A thin line is as wide as a region's outline in an export: a pixel per 400 of the shorter side.
    picture: { size: pictureTextSize(size), unit: Math.max(1, Math.round(Math.min(size.widthPx, size.heightPx) / 400)) },
    text: (text, x, y, px, anchor, rotate): SceneItem => {
      const item: SceneItem = { kind: "text", text, x, y, dy: 0, size: px, anchor, rotate, colour: "", family: families.text, weight: PICTURE_TEXT_WEIGHT };
      if (!hasMath(text)) return item;
      const laid = layoutMath(text, px, PT, plain, families), start = anchor === "start" ? 0 : -laid.ink.width / 2;
      return { ...item, runs: laid.runs.map((run) => ({ ...run, dx: run.dx + start })) };
    },
  };
}

/** An image's annotations as drawn, in pixels of its result, and where each can be pointed at. */
export function pictureScene(annotations: readonly PlotAnnotation[], pen: AnnotationPen): { items: SceneItem[]; targets: PlotTarget[] } {
  return { items: annotationItems(annotations, pen), targets: annotationTargets(annotations, pen) };
}

// =====================================================================================================================
// THE STEPS                                                                                   @anchor overlay.the-steps
// =====================================================================================================================

/** Where pixels of the original are in the result: x' = a x + c y + e, y' = b x + d y + f, as a canvas' transform. */
export interface PixelMap { a: number; b: number; c: number; d: number; e: number; f: number }

/** Where the steps put the original's pixels: what each Crop, Canvas, Rotate and Flip step that is on does, in order. */
export function stepsMap(source: Shape, steps: readonly Step[]): PixelMap {
  const shapes = traceShapes(source, steps);
  let map: PixelMap = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  steps.forEach((step, index) => {
    const before = shapes[index], { widthPx: W, heightPx: H } = before;
    if (!step.enabled || stepProblem(step, before)) return;
    let next: PixelMap | null = null;
    if (step.type === "crop") { const box = clampCrop(step, before)!; next = { a: 1, b: 0, c: 0, d: 1, e: -box.x, f: -box.y }; }
    if (step.type === "canvas") next = { a: 1, b: 0, c: 0, d: 1, e: step.x, f: step.y };
    if (step.type === "rotate") next = step.quarterTurns === 1 ? { a: 0, b: 1, c: -1, d: 0, e: H, f: 0 } : step.quarterTurns === 2 ? { a: -1, b: 0, c: 0, d: -1, e: W, f: H } : { a: 0, b: -1, c: 1, d: 0, e: 0, f: W };
    if (step.type === "flip") next = step.axis === "horizontal" ? { a: -1, b: 0, c: 0, d: 1, e: W, f: 0 } : { a: 1, b: 0, c: 0, d: -1, e: 0, f: H };
    if (next) map = after(next, map);
  });
  return map;
}

/** `second` after `first`. */
const after = (second: PixelMap, first: PixelMap): PixelMap => ({
  a: second.a * first.a + second.c * first.b, b: second.b * first.a + second.d * first.b,
  c: second.a * first.c + second.c * first.d, d: second.b * first.c + second.d * first.d,
  e: second.a * first.e + second.c * first.f + second.e, f: second.b * first.e + second.d * first.f + second.f,
});

/** The map back; quarter turns and mirrors have a determinant of 1 or -1. */
function back({ a, b, c, d, e, f }: PixelMap): PixelMap {
  const det = a * d - b * c;
  return { a: d / det, b: -b / det, c: -c / det, d: a / det, e: (c * f - d * e) / det, f: (b * e - a * f) / det };
}

/**
 * Annotations kept over the pixels they were put on when the steps of their image go from `before` to `now`: moved by a
 * crop or a canvas, turned by a rotation, mirrored by a flip, whose texts still read forwards. `pen` is that of the result
 * before. The same array when the steps move nothing.
 */
export function annotationsThrough(annotations: readonly PlotAnnotation[], source: Shape, before: readonly Step[], now: readonly Step[], pen: AnnotationPen): PlotAnnotation[] {
  const { a, b, c, d, e, f } = after(stepsMap(source, now), back(stepsMap(source, before)));
  if (a === 1 && d === 1 && !b && !c && !e && !f) return annotations as PlotAnnotation[];
  const mirrored = a * d - b * c < 0;
  const point = (at: AnnotationPoint): AnnotationPoint => {
    if (!("data" in at.x) || !("data" in at.y)) return at;
    const x = at.x.data, y = at.y.data, round = (value: number) => Number(value.toFixed(4)) || 0;
    return { x: { data: round(a * x + c * y + e) }, y: { data: round(b * x + d * y + f) } };
  };
  // Angles count counter-clockwise, the picture turns clockwise; a mirror across a diagonal is a quarter turn and a mirror.
  const angle = (own: number) => normalAngle(mirrored ? (a ? -own : b > 0 ? 90 - own : -90 - own) : own - Math.round((Math.atan2(b, a) * 180) / Math.PI)) || 0;
  return annotations.map((item) => {
    if (item.kind !== "text") return { ...item, from: point(item.from), to: point(item.to) };
    // A mirrored text has its start where its end was, so it is held by its middle.
    const held = mirrored ? centredText(item, pen) : item;
    return { ...held, at: point(held.at), angle: angle(held.angle) };
  });
}

// =====================================================================================================================
// THE LABELS OF OLDER DOCUMENTS                                                     @anchor overlay.the-labels-of-older
// =====================================================================================================================

export class LabelError extends Error {}

/** The text labels of a document from before OPEN-210 as texts that look the same: one line, its dollar signs written as they are. */
export function labelAnnotations(raw: unknown): TextAnnotation[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new LabelError("The document has an invalid label list.");
  return raw.map((item): TextAnnotation => {
    const { id, x, y, text } = (item ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || !id || typeof text !== "string" || !text.trim() || typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) throw new LabelError("The document has an invalid label.");
    const line = text.replace(/\s/g, " ");
    return { id, kind: "text", at: { x: { data: x }, y: { data: y } }, hold: "start", text: hasMath(line) ? line.replace(/\$/g, "\\$") : line, size: null, angle: 0, colour: null };
  });
}
