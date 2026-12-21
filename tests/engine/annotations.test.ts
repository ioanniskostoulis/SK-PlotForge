// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Annotations of a plot (OPEN-155): where their anchors fall, how they are drawn, and how the document keeps them.
import assert from "node:assert/strict";
import test from "node:test";
import { drawLine } from "forge-shell/app/line-style";
import {
  anchorAt, anchorFraction, annotationName, annotationPlace, holdPoint, moveAnnotation, placePoint, annotationStyle, chooseAnnotation, nextPart, parentPart, parsePart, partAt, partName, partOutline, applyTemplate, axisFraction, buildTable, emptyProject, newPlot, nextAnnotationId, parseProject, pointAt, plotScene, plotSvg, plotTemplate, resolvePlot, serializeProject, tablesOnly,
  type Anchor, type CellRange, type LineAnnotation, type PlotAnnotation, type ProjectPlot, type SceneItem, type TextAnnotation,
} from "../../source/engine";

const measure = (text: string, pt: number) => ({ width: text.length * pt * 0.8, ascent: pt * 0.93, descent: pt * 0.27 });
const table = buildTable({ rows: [["x", "y"], [1, 10], [5, 70], [10, 100]] });
const cells = (letter: string): CellRange => ({ data: "data-1", column: `Column ${letter}`, rows: { first: 1, last: 3 } });
const sources = tablesOnly(() => table);
const data = (value: number): Anchor => ({ data: value }), frame = (value: number): Anchor => ({ frame: value });
const text = (patch: Partial<TextAnnotation> = {}): TextAnnotation => ({ id: "a1", kind: "text", at: { x: data(5), y: frame(0.5) }, text: "NO2", size: null, angle: 0, colour: null, ...patch });
const line = (patch: Partial<LineAnnotation> = {}): LineAnnotation => ({ id: "a2", kind: "line", from: { x: data(5), y: frame(0) }, to: { x: data(5), y: frame(1) }, style: annotationStyle("line"), ...patch });
function plotWith(...annotations: PlotAnnotation[]): ProjectPlot {
  const plot = newPlot([], "scatter", [{ x: cells("A"), y: cells("B") }], { x: 0, y: 0 });
  return annotations.length ? { ...plot, annotations } : plot;
}
/** What the annotations add to a plot's scene, after everything else. */
function added(plot: ProjectPlot) {
  const scene = plotScene(plot, sources, measure), bare = plotScene({ ...plot, annotations: undefined }, sources, measure);
  assert.deepEqual(scene.items.slice(0, bare.items.length), bare.items, "the plot itself is drawn as without them");
  return { scene, items: scene.items.slice(bare.items.length), area: scene.layout.area };
}
const near = (a: number, b: number, what?: string) => assert.ok(Math.abs(a - b) < 1e-6, `${what ?? ""} ${a} is not ${b}`);
const ends = (item: SceneItem) => (item.kind === "path" ? item.ops.flatMap((op) => ("x" in op ? [[op.x, op.y]] : [])) : []);

test("an anchor held to data follows a change of the axis range, one held to the frame does not", () => {
  const plot = plotWith(text({ at: { x: data(5), y: data(70) } }), text({ id: "a3", at: { x: frame(0.25), y: frame(0.75) } }));
  const before = added(plot);
  plot.xAxis.max = 20;
  plot.yAxis.max = 200;
  const after = added(plot), at = (items: SceneItem[]) => items.map((item) => (item.kind === "text" ? [item.x, item.y] : []));
  const { x, y } = resolvePlot(plot, sources);
  near(at(after.items)[0][0], after.area.x + axisFraction(x, 5) * after.area.width);
  near(at(after.items)[0][1], after.area.y + (1 - axisFraction(y, 70)) * after.area.height);
  assert.ok(at(after.items)[0][0] < at(before.items)[0][0] && at(after.items)[0][1] > at(before.items)[0][1], "the data anchor moved with the ranges");
  for (const { items, area } of [before, after]) { near(at(items)[1][0], area.x + area.width / 4); near(at(items)[1][1], area.y + area.height / 4); }
});

test("anchors on linear and log axes are found back from their place", () => {
  const linear = { min: -2, max: 6, step: 1 }, log = { min: 1, max: 1000, step: 1, log: true };
  for (const scale of [linear, log]) for (const at of [0, 0.3, 1]) for (const hold of ["data", "frame"] as const) near(anchorFraction(anchorAt(at, scale, hold), scale), at);
  assert.deepEqual(anchorAt(0.5, linear, "data"), { data: 2 });
  assert.ok(Number.isNaN(anchorFraction({ data: 0 }, log)), "a log axis has no 0");
});

test("on a log axis an annotation is at its decade; one at 0 is not drawn", () => {
  const plot = plotWith(text({ at: { x: frame(0.5), y: data(10) } }), text({ id: "a3", at: { x: frame(0.5), y: data(0) } }), line({ from: { x: frame(0), y: data(-1) }, to: { x: frame(1), y: data(10) } }));
  plot.yAxis = { ...plot.yAxis, log: true, min: 1, max: 100 };
  const { items, area } = added(plot);
  assert.equal(items.length, 1);
  near((items[0] as { y: number }).y, area.y + area.height / 2);
});

test("a point put by hand takes the edge near it, the data inside the frame and the frame outside it", () => {
  const pen = { area: { x: 50, y: 20, width: 400, height: 200 }, x: { min: 0, max: 10, step: 1 }, y: { min: 1, max: 100, step: 1, log: true } };
  assert.deepEqual(pointAt({ x: 250, y: 120 }, pen, 5), { x: { data: 5 }, y: { data: 10 } });
  assert.deepEqual(pointAt({ x: 250, y: 22 }, pen, 5), { x: { data: 5 }, y: { frame: 1 } }, "its Y on the top edge");
  assert.deepEqual(pointAt({ x: 46, y: 223 }, pen, 5), { x: { frame: 0 }, y: { frame: 0 } }, "the corner, from just outside");
  assert.deepEqual(pointAt({ x: 470, y: 120 }, pen, 5), { x: { frame: 1.05 }, y: { frame: 0.5 } });
});

test("a reference line runs from edge to edge of the frame at its value, dashed as the shell dashes", () => {
  const plot = plotWith(line({ style: { dash: "dashed", width: 2, colour: "#CC0000" } }));
  const { items, area } = added(plot), [item] = items;
  assert.equal(items.length, 1);
  const x = area.x + axisFraction(resolvePlot(plot, sources).x, 5) * area.width;
  ends(item).forEach(([px, py], i) => { near(px, x); near(py, i ? area.y : area.y + area.height); });
  assert.ok(item.kind === "path");
  assert.deepEqual(item.stroke, { colour: "#CC0000", width: 2, dash: [8, 6] });
});

test("an arrow is the line and head the shell's drawLine draws", () => {
  const arrow = line({ kind: "arrow", from: { x: frame(0.1), y: frame(0.2) }, to: { x: frame(0.8), y: frame(0.7) }, style: { ...annotationStyle("arrow"), start: "bar", width: 1.5 } });
  const { items, area } = added(plotWith(arrow));
  const drawn: number[][] = [], keep = (x: number, y: number) => { drawn.push([x, y]); };
  const ctx = { moveTo: keep, lineTo: keep, beginPath() {}, closePath() {}, stroke() {}, fill() {}, setLineDash() {}, strokeStyle: "", fillStyle: "", lineWidth: 1, lineCap: "butt", lineJoin: "miter" };
  const at = (fx: number, fy: number) => ({ x: area.x + fx * area.width, y: area.y + (1 - fy) * area.height });
  const call = [at(0.1, 0.2), at(0.8, 0.7)] as unknown as [Parameters<typeof drawLine>[1], Parameters<typeof drawLine>[2]];
  drawLine(ctx as unknown as Parameters<typeof drawLine>[0], ...call, { ...arrow.style, colour: "#000000" });
  const ours = items.flatMap(ends), sorted = (list: number[][]) => list.map((p) => p.map((v) => v.toFixed(4)).join()).sort();
  assert.deepEqual(sorted(ours), sorted(drawn));
  assert.equal(items.filter((item) => item.kind === "path" && item.fill === "#000000").length, 1, "one filled head");
});

test("beyond its axis a text held to data is not drawn and a line is cut at the frame; held to the frame both may be outside it", () => {
  const plot = plotWith(text({ at: { x: data(50), y: frame(0.5) } }), line({ from: { x: data(5), y: frame(0.5) }, to: { x: data(50), y: frame(0.5) } }));
  const { items, area } = added(plot);
  assert.deepEqual(items.map((item) => item.kind), ["clip"]);
  assert.deepEqual({ ...items[0], items: [] }, { kind: "clip", ...area, items: [] });
  const outside = added(plotWith(text({ at: { x: frame(1.05), y: frame(0.5) } }), line({ from: { x: frame(1.1), y: frame(0.5) }, to: { x: frame(0.5), y: frame(0.5) } })));
  assert.deepEqual(outside.items.map((item) => item.kind), ["text", "path"]);
});

test("a text takes the plot's size and ink or its own, turns counter-clockwise, and may have lines and mathematics", () => {
  const [plain, own] = added(plotWith(text(), text({ id: "a3", angle: 90, size: 20, colour: "#3366CC" }))).items;
  assert.ok(plain.kind === "text" && own.kind === "text");
  near(plain.size, 10 * 96 / 72);
  near(own.size, 20 * 96 / 72);
  assert.deepEqual([plain.rotate, plain.colour, own.rotate, own.colour, own.anchor], [0, "#000000", -90, "#3366CC", "middle"]);
  const lines = added(plotWith(text({ text: "one\ntwo" }))).items;
  assert.deepEqual(lines.map((item) => item.kind === "text" && item.text), ["one", "two"]);
  near((lines[1] as { dy: number }).dy - (lines[0] as { dy: number }).dy, 10 * 96 / 72 * 1.25);
  const [maths] = added(plotWith(text({ text: "$NO_2$ out" }))).items;
  assert.ok(maths.kind === "text" && maths.runs && maths.runs.length > 1, "mathematics is laid out in runs");
  assert.deepEqual(added(plotWith(text({ text: "  " }))).items, []);
});

test("the NO formation figure's marks are in the SVG, turned and dashed", () => {
  const dashed = { dash: "dashed", width: 1, colour: null } as const;
  const plot = plotWith(
    text({ text: "Prompt NO", angle: 90 }), line({ style: { ...dashed } }),
    line({ id: "a3", from: { x: data(1), y: data(10) }, to: { x: data(10), y: data(100) }, style: { ...dashed } }),
    line({ id: "a4", kind: "arrow", from: { x: frame(0.3), y: frame(0.9) }, to: { x: frame(0.7), y: frame(0.9) }, style: annotationStyle("arrow") }),
    text({ id: "a5", text: "Fuel lean", at: { x: frame(0.2), y: frame(0.9) } }), text({ id: "a6", text: "Fuel rich", at: { x: frame(0.8), y: frame(0.9) } }));
  const svg = plotSvg(plotScene(plot, sources, measure));
  assert.match(svg, /rotate\(-90\)"[^>]*>Prompt NO</);
  for (const word of ["Fuel lean", "Fuel rich"]) assert.ok(svg.includes(`>${word}<`), word);
  assert.equal(svg.match(/stroke-dasharray="4 3"/g)?.length, 2);
});

test("annotations are saved and opened; a plot without them is stored as before", () => {
  const plot = plotWith(text({ angle: -45, size: 12, colour: "#3366CC", text: "a\nb" }), line({ kind: "arrow", style: { ...annotationStyle("arrow"), dash: "dotted", width: 3 } }));
  const project = { ...emptyProject(), plots: [plot] }, saved = serializeProject(project);
  assert.deepEqual(parseProject(saved).plots[0].annotations, plot.annotations);
  assert.equal(serializeProject(parseProject(saved)), saved);
  const without = serializeProject({ ...emptyProject(), plots: [plotWith()] });
  assert.ok(!without.includes("annotations"));
  assert.equal(serializeProject({ ...emptyProject(), plots: [{ ...plotWith(), annotations: [] }] }), without);
  assert.ok(!("annotations" in parseProject(without).plots[0]));
});

test("an invalid annotation is refused with a sentence that names the plot", () => {
  const saved = JSON.parse(serializeProject({ ...emptyProject(), plots: [plotWith(text(), line())] }));
  const broken = (change: (list: any[]) => void) => { const copy = structuredClone(saved); change(copy.plots[0].annotations); return () => parseProject(JSON.stringify(copy)); };
  assert.throws(broken((list) => { list[0].at.x = {}; }), /Plot 1 has an annotation with an invalid position/);
  assert.throws(broken((list) => { list[0].kind = "star"; }), /invalid kind/);
  assert.throws(broken((list) => { list[1].width = 7; }), /invalid line width/);
  assert.throws(broken((list) => { list[1].id = "a1"; }), /invalid id, used twice/);
});

test("a template has no annotations, and applying one keeps the plot's own", () => {
  const plot = plotWith(text()), template = plotTemplate(plotWith(line()), "Look");
  assert.equal(template.plot.annotations, undefined);
  applyTemplate(plot, template);
  assert.deepEqual(plot.annotations, [text()]);
  assert.equal(nextAnnotationId([text(), line()]), "a3");
  assert.equal(nextAnnotationId([line()]), "a3", "an id in use is passed over");
});

test("an annotation is a part: found where it is drawn, the last on top, a turned text in its turned box, one not drawn nowhere", () => {
  const plot = plotWith(line(), line({ id: "a3", from: { x: frame(0), y: frame(0.5) }, to: { x: frame(1), y: frame(0.5) } }), text({ id: "a4", text: "Prompt NO", angle: 90, at: { x: frame(0.2), y: frame(0.2) } }), text({ id: "a5", at: { x: data(500), y: frame(0.5) } }));
  const { scene, area } = added(plot), at = (fx: number, fy: number, dx = 0, dy = 0) => partAt(scene.targets, plot, area.x + fx * area.width + dx, area.y + (1 - fy) * area.height + dy, 3);
  const cross = axisFraction(resolvePlot(plot, sources).x, 5);
  assert.deepEqual(at(cross, 0.9), { kind: "annotation", ids: ["a2"] });
  assert.deepEqual(at(cross, 0.5), { kind: "annotation", ids: ["a3"] }, "the line drawn last is found first");
  assert.deepEqual(at(0.2, 0.2, 0, 25), { kind: "annotation", ids: ["a4"] }, "along the turned text");
  assert.notEqual(at(0.2, 0.2, 25, 0)?.kind, "annotation", "beside it");
  assert.ok(!scene.targets.some((target) => target.part.kind === "annotation" && target.part.ids[0] === "a5"));
  assert.ok(scene.items.flatMap((item) => (item.kind === "clip" ? item.items : [item])).some((item) => item.part?.kind === "annotation" && item.part.ids[0] === "a4"));
  assert.deepEqual(partOutline(scene.targets, { kind: "annotation", ids: ["a2", "a4"] }, plot).boxes.length, 1);
});

test("a line cut at the frame is found on what is left of it only", () => {
  const plot = plotWith(line({ from: { x: data(5), y: frame(0.5) }, to: { x: data(50), y: frame(0.5) } })), { scene, area } = added(plot);
  const target = scene.targets.find((item) => item.part.kind === "annotation");
  assert.ok(target && "runs" in target);
  near(target.runs[0][1].x, area.x + area.width);
  assert.deepEqual(added(plotWith(line({ from: { x: data(50), y: frame(0.2) }, to: { x: data(60), y: frame(0.5) } }))).scene.targets.filter((item) => item.part.kind === "annotation"), []);
});

test("annotations are chosen one or several, go up to the plot, and are named by kind and number", () => {
  const one = { kind: "annotation" as const, ids: ["a1"] }, two = { kind: "annotation" as const, ids: ["a1", "a2"] };
  assert.deepEqual(nextPart(null, one), { kind: "plot" });
  assert.deepEqual(nextPart({ kind: "plot" }, one), one);
  assert.deepEqual(nextPart(two, one), two, "a press on one of several keeps them");
  assert.deepEqual(nextPart(one, { kind: "annotation", ids: ["a2"] }), { kind: "annotation", ids: ["a2"] });
  assert.deepEqual(chooseAnnotation(one, "a2"), two);
  assert.deepEqual(chooseAnnotation(two, "a1"), { kind: "annotation", ids: ["a2"] });
  assert.deepEqual(chooseAnnotation(one, "a1"), { kind: "plot" });
  assert.deepEqual(parentPart(two), { kind: "plot" });
  const all = [text(), line(), line({ id: "a3" })];
  assert.deepEqual([annotationName("a3", all), partName(one, [], all), partName(two, [], all)], ["Line 2", "Text 1", "2 annotations"]);
  assert.deepEqual(parsePart("line 2", [], all), { kind: "annotation", ids: ["a3"] });
  assert.throws(() => parsePart("arrow 1", [], all), /The plot has no arrow 1/);
});

const penOf = (plot: ProjectPlot) => { const scene = plotScene(plot, sources, measure), { x, y } = resolvePlot(plot, sources, scene.headroom); return { area: scene.layout.area, x, y }; };

test("an annotation moves by a drag and keeps what each axis is held to; a reference line moves only across itself", () => {
  const plot = plotWith(), pen = penOf(plot), place = (point: TextAnnotation["at"]) => annotationPlace(point, pen)!;
  for (const at of [{ x: data(5), y: data(70) }, { x: frame(0.5), y: data(70) }, { x: frame(0.5), y: frame(0.5) }]) {
    const item = text({ at }), moved = moveAnnotation(item, 30, -12, pen);
    assert.deepEqual([Object.keys(moved.at.x), Object.keys(moved.at.y)], [Object.keys(at.x), Object.keys(at.y)]);
    assert.ok(Math.abs(place(moved.at).x - place(at).x - 30) < 0.05 && Math.abs(place(moved.at).y - place(at).y + 12) < 0.05);
  }
  const reference = moveAnnotation(line(), 20, 35, pen);
  assert.deepEqual([reference.from.y, reference.to.y], [frame(0), frame(1)], "its ends stay on the frame");
  assert.ok(Math.abs(place(reference.from).x - place(line().from).x - 20) < 0.05);
  assert.deepEqual(moveAnnotation(line(), 0, 35, pen), line(), "an axis it does not move along keeps its anchor");
});

test("an end is put under the pointer, on the frame's edge when it is held to the frame and near it", () => {
  const pen = penOf(plotWith()), { area } = pen, near = { x: area.x + area.width / 2, y: area.y + 3 };
  assert.deepEqual(placePoint({ x: data(5), y: frame(0.5) }, near, pen, 5).y, frame(1));
  assert.ok("data" in placePoint({ x: data(5), y: data(70) }, near, pen, 5).y, "one held to the data stays held to it");
});

test("switching an anchor between the data and the frame keeps its place, on linear and log axes, and one without a place stays", () => {
  const plot = plotWith();
  for (const log of [false, true]) {
    plot.xAxis.log = log;
    const pen = penOf(plot), at = { x: data(5), y: data(70) }, held = holdPoint(at, "x", "frame", pen), back = holdPoint(held, "x", "data", pen);
    assert.ok("frame" in held.x && "data" in back.x && held.y === at.y);
    for (const point of [held, back]) assert.ok(Math.abs(annotationPlace(point, pen)!.x - annotationPlace(at, pen)!.x) < 0.05);
    assert.equal(holdPoint(at, "x", "data", pen), at);
  }
  const none = { x: data(0), y: data(70) };
  assert.equal(holdPoint(none, "x", "frame", penOf(plot)), none, "a log axis has no 0");
});
