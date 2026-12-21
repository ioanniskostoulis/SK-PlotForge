// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Shaded areas between two edges (OPEN-156): each kind of edge, crossings, gaps, log axes, hatching, and their place in a document.
import assert from "node:assert/strict";
import test from "node:test";
import {
  areaShape, buildTable, emptyProject, hatchOps, newArea, newFit, newPlot, parsePart, parseProject, partAt, plotScene, plotSvg, resolvePlot, serializeProject, tablesOnly,
  type AreaEdge, type CellRange, type ProjectPlot, type SceneItem, type ShadedArea,
} from "../../source/engine";

const measure = (text: string, pt: number) => ({ width: text.length * pt * 0.8, ascent: pt * 0.93, descent: pt * 0.27 });
const at = (letter: string, rows = 5): CellRange => ({ data: "data-1", column: `Column ${letter}`, rows: { first: 0, last: rows - 1 } });
// A: x; B: a tent with its top at (2, 4); C: 2 everywhere; D: the tent with its middle missing.
const table = buildTable({ rows: [[0, 0, 2, 0], [1, 2, 2, 2], [2, 4, 2, ""], [3, 2, 2, 2], [4, 0, 2, 0]] });
const sources = tablesOnly(() => table);
const series = (plot: ProjectPlot, index: number): AreaEdge => ({ kind: "series", series: plot.series[index].id });
const level = (value: number): AreaEdge => ({ kind: "value", axis: "y", value }), upright = (value: number): AreaEdge => ({ kind: "value", axis: "x", value }), formula = (text: string): AreaEdge => ({ kind: "formula", formula: text });

function plotOf(letters = "BC"): ProjectPlot {
  const plot = newPlot([], "line", [...letters].map((letter) => ({ x: at("A"), y: at(letter) })), { x: 0, y: 0 });
  Object.assign(plot.xAxis, { min: 0, max: 4 });
  Object.assign(plot.yAxis, { min: 0, max: 8 });
  plot.legend = false;
  return plot;
}
const shaded = (plot: ProjectPlot, upper: AreaEdge, lower: AreaEdge, more: Partial<ShadedArea> = {}): ShadedArea => { const item = { ...newArea("s1", upper, lower), ...more }; plot.areas = [item]; return item; };

/** An area's sizes above and below in units of the axes (linear ones), or why it is not drawn. */
function sizes(plot: ProjectPlot, item: ShadedArea): { above: number; below: number } | string {
  const scene = plotScene(plot, sources, measure), { area } = scene.layout, scales = resolvePlot(plot, sources);
  const shape = areaShape(item, plot, { area, drawn: scales.drawn, x: scales.x, y: scales.y, x2: scales.x2, y2: scales.y2, k: 1 });
  if (typeof shape === "string") return shape;
  const unit = (area.width / (scales.x.max - scales.x.min)) * (area.height / (scales.y.max - scales.y.min));
  const size = (bands: { x: number; y: number }[][]) => bands.reduce((sum, points) => sum + Math.abs(points.reduce((total, p, i) => { const q = points[(i + 1) % points.length]; return total + p.x * q.y - q.x * p.y; }, 0)) / 2, 0) / unit;
  return { above: size(shape.above), below: size(shape.below) };
}
const near = (found: ReturnType<typeof sizes>, above: number, below: number, message: string) => {
  assert.ok(typeof found !== "string", `${message}: ${String(found)}`);
  assert.ok(Math.abs(found.above - above) < 0.003 && Math.abs(found.below - below) < 0.003, `${message}: ${JSON.stringify(found)}`);
};
const flat = (items: readonly SceneItem[]): SceneItem[] => items.flatMap((item) => (item.kind === "clip" ? flat(item.items) : [item]));

test("a series is shaded against an axis, a value, another series, a formula and the frame", () => {
  const plot = plotOf(), tent = series(plot, 0);
  near(sizes(plot, shaded(plot, tent, level(0))), 8, 0, "against the X axis");
  near(sizes(plot, shaded(plot, tent, level(1))), 4.5, 0.5, "against y = 1, both sides of the crossings");
  near(sizes(plot, shaded(plot, tent, series(plot, 1))), 2, 2, "against another series");
  near(sizes(plot, shaded(plot, { kind: "frame", side: "top" }, tent)), 24, 0, "up to the frame's top");
  near(sizes(plot, shaded(plot, formula("x^2 / 2"), level(0))), 64 / 6, 0, "a formula against the X axis");
  // e^x passes 8 at ln 8, where the frame cuts it.
  const top = Math.log(8);
  near(sizes(plot, shaded(plot, formula("e^x"), level(1))), 7 - top + 7 * (4 - top), 0, "e^x against y = 1, cut at the frame");
  near(sizes(plot, shaded(plot, tent, level(0), { from: 1, to: 3 })), 6, 0, "cut to an X range");
  near(sizes(plot, shaded(plot, tent, level(0), { from: 3, to: 1 })), 6, 0, "a range given backwards");
  near(sizes(plot, shaded(plot, level(6), level(5))), 4, 0, "a band between two values");
});

test("upright edges shade sideways, and a level with an upright one says why it cannot", () => {
  const plot = plotOf("B"), tent = series(plot, 0);
  near(sizes(plot, shaded(plot, upright(3), upright(1))), 16, 0, "a band between two X values");
  // The tent's two sides, each against x = 0: to the left of 2 a triangle of 4, and all of the way to the right side.
  const item = shaded(plot, tent, upright(0), { to: 2 }), found = sizes(plot, item);
  assert.ok(typeof found !== "string" && found.above > 4, JSON.stringify(found));
  assert.match(String(sizes(plot, shaded(plot, level(2), upright(1)))), /enclose nothing/);
});

test("curves, steps and fits are followed as they are drawn", () => {
  const plot = plotOf("B"), tent = series(plot, 0);
  plot.series[0].connect = "step";
  near(sizes(plot, shaded(plot, tent, level(0))), 0 + 2 + 4 + 2, 0, "steps: each value held to the next x");
  plot.series[0].connect = "spline";
  const curved = sizes(plot, shaded(plot, tent, level(0)));
  // Its integral follows from its second derivatives: the trapezia less (m0 + m1) / 24 for each step.
  const tops = [0, 2, 4, 2, 0], bends = secondDerivatives(tops);
  const exact = tops.slice(1).reduce((sum, y, i) => sum + (y + tops[i]) / 2 - (bends[i] + bends[i + 1]) / 24, 0);
  near(curved, exact, 0, "a spline");
  plot.series[0].connect = "straight";
  const fit = { ...newFit("linear", "f1") };
  plot.series[0].fits = [fit];
  near(sizes(plot, shaded(plot, { kind: "fit", of: plot.series[0].id, fit: "f1" }, level(0))), 6.4, 0, "the mean line, y = 1.6");
});

/** Second derivatives of the natural spline through values one apart. */
function secondDerivatives(y: readonly number[]): number[] {
  const n = y.length, m = new Array<number>(n).fill(0);
  for (let turn = 0; turn < 200; turn++) for (let i = 1; i < n - 1; i++) m[i] = (6 * (y[i + 1] - 2 * y[i] + y[i - 1]) - m[i - 1] - m[i + 1]) / 4;
  return m;
}

test("a gap in the data, and a formula without a value, leave the area out there", () => {
  const plot = plotOf("D");
  near(sizes(plot, shaded(plot, series(plot, 0), level(0))), 2, 0, "a missing point");
  near(sizes(plot, shaded(plot, formula("sqrt(x - 1)"), level(0))), (2 / 3) * 3 ** 1.5, 0, "from where the root starts");
  assert.match(String(sizes(plot, shaded(plot, formula("sqrt(-1 - x)"), level(0)))), /no value/);
  assert.match(String(sizes(plot, shaded(plot, { kind: "series", series: "gone" }, level(0)))), /not drawn/);
});

test("on log axes the area follows the curve as drawn, and 0 is the axis' start", () => {
  const plot = plotOf("B");
  Object.assign(plot.yAxis, { min: 1, max: 100, log: true });
  const scene = (item: ShadedArea) => { plot.areas = [item]; return plotScene(plot, sources, measure); };
  // 10^(x/2) is a straight line from corner to corner here: half the plot area.
  const { layout, targets } = scene(shaded(plot, formula("10^(x / 2)"), level(0))), target = targets.find((each) => "bands" in each);
  assert.ok(target && "bands" in target);
  const size = target.bands.reduce((sum, points) => sum + Math.abs(points.reduce((total, p, i) => { const q = points[(i + 1) % points.length]; return total + p.x * q.y - q.x * p.y; }, 0)) / 2, 0);
  assert.ok(Math.abs(size / (layout.area.width * layout.area.height) - 0.5) < 1e-4);
});

test("where the edges cross, the other side takes the same colour, its own, or none", () => {
  const plot = plotOf(), tent = series(plot, 0), fills = () => flat(plotScene(plot, sources, measure).items).filter((item) => item.kind === "path" && item.part?.kind === "shade");
  shaded(plot, tent, level(1), { colour: "#112233" });
  assert.deepEqual(fills().map((item) => item.kind === "path" && [item.fill, item.opacity]), [["#112233", 0.3]]);
  shaded(plot, tent, level(1), { colour: "#112233", crossed: "#445566" });
  assert.deepEqual(fills().map((item) => item.kind === "path" && item.fill), ["#112233", "#445566"]);
  shaded(plot, tent, level(1), { colour: "#112233", crossed: "none" });
  assert.equal(fills().length, 1);
  shaded(plot, level(1), tent, { crossed: "none", outline: { dash: "solid", width: 1, colour: null } });
  assert.deepEqual(fills().map((item) => item.kind === "path" && !!item.stroke), [false, true], "an outline after the fill");
});

test("hatching is spaced lines inside the area, cleared about its label", () => {
  const box = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }];
  const ops = hatchOps([box], 0, 10);
  assert.equal(ops.length, 2 * 5, "at 0, 10 … 40: a line on the far edge is not drawn twice");
  assert.ok(ops.every((op) => "x" in op && (op.x === 0 || op.x === 100)));
  const slanted = hatchOps([box], 45, 10), length = (all: typeof ops) => { let sum = 0; for (let i = 0; i < all.length; i += 2) { const a = all[i], b = all[i + 1]; if ("x" in a && "x" in b) sum += Math.hypot(b.x - a.x, b.y - a.y); } return sum; };
  assert.ok(Math.abs(length(slanted) * 10 - 5000) < 250, "lines times their distance are the area");
  for (let i = 0; i < slanted.length; i += 2) { const a = slanted[i], b = slanted[i + 1]; if ("x" in a && "x" in b) assert.ok((b.y - a.y) * (b.x - a.x) < 0, "45° rises to the right"); }
  const holed = hatchOps([box], 45, 10, [{ x: 40, y: 10, width: 20, height: 30 }]);
  assert.ok(length(holed) < length(slanted) - 40);
  for (let i = 0; i < holed.length; i += 2) { const a = holed[i], b = holed[i + 1]; if ("x" in a && "x" in b) { const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; assert.ok(!(x > 40 && x < 60 && y > 10 && y < 40)); } }
  assert.equal(hatchOps([box, box], 30, 10).length, hatchOps([box], 30, 10).length, "bands over one another are hatched once");
  const plot = plotOf();
  shaded(plot, series(plot, 0), level(0), { fill: "hatched", spacing: 25.4 / 96 * 8, opacity: 1, label: "Safe", legend: true });
  plot.legend = true;
  const svg = plotSvg(plotScene(plot, sources, measure));
  assert.ok(!/pattern|image/.test(svg) && (svg.match(/>Safe</g) ?? []).length === 2, "lines in the SVG, and the label in the area and the legend");
});

test("an area is under the series, pointed at inside it, and kept with the document", () => {
  const project = emptyProject(), plot = plotOf();
  plot.id = "plot-1";
  const before = serializeProject({ ...project, plots: [plot] });
  assert.ok(!before.includes('"areas"'), "a plot without areas is stored as before");
  shaded(plot, series(plot, 0), level(1), { from: 0.5, fill: "hatched", crossed: "#AA0000", outline: { dash: "dashed", width: 2, colour: null }, legend: true, name: "Zone", label: "A", labelAt: { x: 0.5, y: 0.5 } });
  const scene = plotScene(plot, sources, measure), items = flat(scene.items), shade = items.findIndex((item) => item.kind === "path" && item.part?.kind === "shade");
  assert.ok(shade < items.findIndex((item) => "series" in item && item.series === plot.series[0].id));
  const { area } = scene.layout, part = partAt(scene.targets, scene, area.x + area.width * 0.45, area.y + area.height * (1 - 3 / 8), 2);
  assert.deepEqual(part, { kind: "shade", area: "s1" });
  assert.deepEqual(parsePart("area 1", plot.series, [], plot.areas), { kind: "shade", area: "s1" });
  const again = parseProject(serializeProject({ ...project, plots: [plot] })).plots[0];
  assert.deepEqual(again.areas, plot.areas);
  assert.throws(() => parseProject(serializeProject({ ...project, plots: [{ ...plot, areas: [{ ...plot.areas![0], upper: { kind: "formula", formula: "a * x" } }] }] })), /shaded area with an invalid edge/);
});
