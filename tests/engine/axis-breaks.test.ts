// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Axis breaks (OPEN-157): a value's place along a broken axis and back, across hidden and squeezed breaks.
import assert from "node:assert/strict";
import test from "node:test";
import {
  anchorAt, BREAK_MARK_PT, inHiddenBreak, newArea, plotFraction, PT, axisFraction, axisScale, axisValue, breakProblem, buildTable, defaultAxis, newBreak, newPlot, parsePlots, plotRecord, plotScene, plotSvg, scaleTicks, tablesOnly,
  type AxisBreak, type PlotAxis, type PlotScene, type ProjectPlot, type SceneItem,
} from "../../source/engine";

const axis = (breaks: AxisBreak[], extra: Partial<PlotAxis> = {}): PlotAxis => ({ ...defaultAxis(), min: 0, max: 2000, step: 100, breaks, ...extra });
const near = (a: number, b: number, what = "") => assert.ok(Math.abs(a - b) < 1e-9, `${what} ${a} is not ${b}`);

test("an axis without breaks is laid out exactly as before", () => {
  const plain = axisScale({ ...defaultAxis(), min: 0, max: 2000, step: 100 }, null);
  assert.equal(plain.pieces, undefined);
  assert.deepEqual(axisScale(axis([]), null), plain);
  for (const value of [0, 250, 1999]) assert.equal(axisFraction(plain, value), value / 2000);
});

test("a hidden break gives its gap no values, and the stretches either side share the rest by their spans", () => {
  const scale = axisScale(axis([{ ...newBreak(500, 1600), gap: 4 }]), null);
  const room = 0.96, shown = 2000 - 1100;
  near(axisFraction(scale, 500), (500 / shown) * room, "start of the break");
  near(axisFraction(scale, 1600), (500 / shown) * room + 0.04, "end of the break");
  near(axisFraction(scale, 2000), 1, "end of the axis");
  assert.ok(Number.isNaN(axisFraction(scale, 1000)), "a value inside a hidden break has no place");
  assert.ok(Number.isNaN(axisFraction(scale, NaN)), "nor a missing one");
  for (const value of [0, 123.4, 500, 1600, 1777, 2000]) near(axisValue(scale, axisFraction(scale, value)), value, `back at ${value}`);
  assert.ok(Number.isNaN(axisValue(scale, axisFraction(scale, 500) + 0.02)), "a place in the gap has no value");
});

test("a squeezed break draws its values in its short stretch, and they are read back", () => {
  const scale = axisScale(axis([{ ...newBreak(500, 1600), data: "squeezed" }]), null);
  const start = axisFraction(scale, 500), end = axisFraction(scale, 1600);
  near(end - start, 0.03);
  near(axisFraction(scale, 1050), (start + end) / 2, "the middle of the break");
  for (const value of [700, 1050, 1599]) near(axisValue(scale, axisFraction(scale, value)), value, `back at ${value}`);
});

test("two breaks on one axis, each side ticked in its own step", () => {
  const scale = axisScale(axis([{ ...newBreak(1200, 1500), step: 250 }, { ...newBreak(300, 600), step: 50 }]), null);
  assert.equal(scale.pieces?.length, 5);
  assert.deepEqual(scale.pieces!.map((piece) => piece.kind), ["shown", "hidden", "shown", "hidden", "shown"]);
  const { major } = scaleTicks(scale, 0);
  assert.deepEqual(major, [0, 100, 200, 300, 600, 650, 700, 750, 800, 850, 900, 950, 1000, 1050, 1100, 1150, 1200, 1500, 1750, 2000]);
  let last = -1;
  for (const value of [0, 299, 300, 600, 900, 1200, 1500, 2000]) { const at = axisFraction(scale, value); assert.ok(at > last || (value === 0 && at === 0), `${value} rises`); last = at; }
  for (const fraction of [0, 0.1, 0.33, 0.5, 0.71, 0.99, 1]) { const value = axisValue(scale, fraction); if (!Number.isNaN(value)) near(axisFraction(scale, value), fraction, `place ${fraction}`); }
});

test("a break outside the range, overlapping, or on a log or date axis is left out and says why", () => {
  const scale = axisScale({ ...defaultAxis(), min: 0, max: 100, step: 10 }, null);
  assert.match(breakProblem(newBreak(50, 150), scale)!, /inside/);
  assert.match(breakProblem(newBreak(40, 60), scale, [newBreak(30, 50)])!, /overlaps/);
  assert.equal(breakProblem(newBreak(40, 60), scale), null);
  assert.equal(axisScale({ ...defaultAxis(), min: 1, max: 1000, log: true, breaks: [newBreak(10, 100)] }, null).pieces, undefined);
  assert.equal(axisScale(axis([newBreak(100, 300), newBreak(200, 400)]), null).pieces?.length, 3, "the second, overlapping one is left out");
});

test("breaks are kept in the document, with only what is not the default", () => {
  const plots = parsePlots([{ id: "plot-1", name: "Plot 1", x: 0, y: 0, width: 480, height: 320, xAxis: { breaks: [{ from: 500, to: 1600, mark: "zigzag" }, { from: 1700, to: 1800, mark: "gap", gap: 5, data: "squeezed", colour: "#888888", step: 20 }] }, yAxis: {}, legend: true, series: [] }]);
  const [first, second] = plots[0].xAxis.breaks!;
  assert.deepEqual(first, { from: 500, to: 1600, mark: "zigzag", gap: 3, data: "hidden", colour: null, step: null });
  assert.equal(second.step, 20);
  assert.deepEqual((plotRecord(plots[0]).xAxis as { breaks: unknown[] }).breaks[0], { from: 500, to: 1600, mark: "zigzag" });
  assert.throws(() => parsePlots([{ id: "plot-1", name: "Plot 1", x: 0, y: 0, width: 480, height: 320, xAxis: { breaks: [{ from: 5, to: 1, mark: "slash" }] }, yAxis: {}, legend: true, series: [] }]), /break/);
});

// A plot of x against x over 0 to 2000, its X axis broken from 500 to 1600.
const measure = (text: string, pt: number) => ({ width: text.length * pt * 0.8, ascent: pt * 0.93, descent: pt * 0.27 });
const rows = Array.from({ length: 21 }, (_, i) => [i * 100, i * 100]);
const sources = tablesOnly(() => buildTable({ rows }));
const cells = (column: string) => ({ data: "data-1", column, rows: { first: 0, last: rows.length - 1 } });
function brokenPlot(item: AxisBreak | null): ProjectPlot {
  const plot = newPlot([], "line", [{ x: cells("Column A"), y: cells("Column B") }], { x: 0, y: 0 });
  Object.assign(plot.xAxis, { min: 0, max: 2000, step: 100, ...(item ? { breaks: [item] } : {}) });
  plot.legend = false;
  return plot;
}
const lines = (items: readonly SceneItem[]): SceneItem[] => items.flatMap((item) => (item.kind === "clip" ? lines(item.items) : [item])).filter((item) => item.kind === "path" && item.series);

test("a hidden break stops the line at its ends, leaves the gap out of the data's clip and opens the frame there", () => {
  const plain = plotScene(brokenPlot(null), sources, measure), scene = plotScene(brokenPlot(newBreak(500, 1600)), sources, measure);
  const moves = (found: PlotScene) => lines(found.items).flatMap((item) => (item.kind === "path" ? item.ops.filter((op) => op.op === "M") : [])).length;
  assert.equal(moves(plain), 1);
  assert.equal(moves(scene), 2, "the line is in two runs, either side of the break");
  const clip = scene.items.find((item) => item.kind === "clip" && item.parts);
  assert.ok(clip && clip.kind === "clip" && clip.parts!.length === 2, "the data is drawn in the two spans either side");
  const svg = plotSvg(scene);
  assert.equal((svg.match(/<clipPath/g) ?? []).length, (plotSvg(plain).match(/<clipPath/g) ?? []).length);
  assert.ok(/<clipPath id="clip\d+"><rect[^>]+\/><rect/.test(svg), "the SVG clips to both spans");
  const frame = (found: PlotScene) => found.items.find((item) => item.kind === "path" && item.crisp && !item.part);
  const ops = (frame(scene) as Extract<SceneItem, { kind: "path" }>).ops;
  assert.ok(ops.filter((op) => op.op === "M").length >= 8, "the frame is in pieces with two slashes on each X side");
});

test("a squeezed break draws its data again in grey; a mark of none keeps the frame whole", () => {
  const scene = plotScene(brokenPlot({ ...newBreak(500, 1600), data: "squeezed", mark: "none" }), sources, measure);
  const plain = plotScene(brokenPlot(null), sources, measure);
  const frame = (found: PlotScene) => JSON.stringify(found.items.find((item) => item.kind === "path" && item.crisp && !item.part));
  assert.equal(frame(scene), frame(plain));
  const grey = scene.items.filter((item) => item.kind === "clip" && lines(item.items).some((each) => each.kind === "path" && each.stroke?.colour === "#9a9a9a"));
  assert.equal(grey.length, 1);
  assert.equal(scene.items.filter((item) => item.kind === "clip" && item.parts).length, 0, "nothing is hidden");
});

test("a plot without breaks makes the same scene as before", () => {
  const scene = plotScene(brokenPlot(null), sources, measure);
  assert.ok(!scene.items.some((item) => item.kind === "clip" && item.parts));
});

test("a click, drag or hover in a hidden break is held to its nearer end, and either side reads back its own value", () => {
  const scale = axisScale(axis([newBreak(500, 1600)]), null), start = axisFraction(scale, 500), end = axisFraction(scale, 1600);
  assert.deepEqual(anchorAt(start + 0.005, scale, "data"), { data: 500 });
  assert.deepEqual(anchorAt(end - 0.005, scale, "data"), { data: 1600 });
  const read = (value: number) => (anchorAt(axisFraction(scale, value), scale, "data") as { data: number }).data;
  for (const value of [250, 499, 1601, 1900]) near(read(value), value, `back at ${value}`);
  const squeezed = axisScale(axis([{ ...newBreak(500, 1600), data: "squeezed" }]), null);
  near((anchorAt(axisFraction(squeezed, 1200), squeezed, "data") as { data: number }).data, 1200, "inside a squeezed break");
});

test("without a typed step, each side of a break counts in a round step of its own", () => {
  const scale = axisScale({ ...defaultAxis(), min: 400, max: 2000, breaks: [newBreak(520, 1560)] }, null);
  const { major } = scaleTicks(scale, 0), before = major.filter((value) => value <= 520), after = major.filter((value) => value >= 1560);
  assert.ok(before.length >= 2 && after.length >= 3, `ticks on both sides: ${major.join(", ")}`);
  for (const side of [before, after]) { const steps = new Set(side.slice(1).map((value, index) => Number((value - side[index]).toPrecision(6)))); assert.equal(steps.size, 1, `one step per side: ${side.join(", ")}`); }
});

test("break marks are slashes at one steep angle, close together and centred on the break, the same on X and Y", () => {
  const plot = brokenPlot(newBreak(500, 1600));
  Object.assign(plot.yAxis, { min: 0, max: 2000, step: 500, breaks: [newBreak(810, 890)] });
  const scene = plotScene(plot, sources, measure), k = scene.layout.scale, area = scene.layout.area;
  const frame = scene.items.find((item) => item.kind === "path" && item.crisp && !item.part) as Extract<SceneItem, { kind: "path" }>;
  const strokes: { dx: number; dy: number; x: number; y: number }[] = [];
  frame.ops.forEach((op, i) => { const next = frame.ops[i + 1]; if (op.op === "M" && next?.op === "L") strokes.push({ dx: next.x - op.x, dy: next.y - op.y, x: (op.x + next.x) / 2, y: (op.y + next.y) / 2 }); });
  const slashes = strokes.filter((item) => Math.abs(item.dx) > 1e-6 && Math.abs(item.dy) > 1e-6);
  assert.equal(slashes.length, 8, "two slashes on each of the four sides");
  for (const item of slashes) { const along = Math.abs(item.y - (area.y + area.height)) < 1e-6 || Math.abs(item.y - area.y) < 1e-6 ? Math.abs(item.dx) : Math.abs(item.dy);
    near(Math.atan2(2 * BREAK_MARK_PT.half * PT * k, along) * 180 / Math.PI, BREAK_MARK_PT.angle, "the angle from the frame"); assert.ok(item.dx * item.dy < 0, "every slash leans the same way, /"); near(Math.max(Math.abs(item.dx), Math.abs(item.dy)), 2 * BREAK_MARK_PT.half * PT * k, "size"); }
  const bottom = slashes.filter((item) => Math.abs(item.y - (area.y + area.height)) < 1e-6).map((item) => item.x).sort((a, b) => a - b);
  near(bottom[1] - bottom[0], BREAK_MARK_PT.apart * PT * k, "the slashes' distance apart");
  const x = plotScene({ ...plot, yAxis: { ...plot.yAxis, breaks: [] } }, sources, measure);
  near((bottom[0] + bottom[1]) / 2, area.x + ((axisFraction(scaleOf(x, "x"), 500) + axisFraction(scaleOf(x, "x"), 1600)) / 2) * area.width, "centred on the break");
  const left = slashes.filter((item) => Math.abs(item.x - area.x) < 1e-6).map((item) => item.y).sort((a, b) => a - b);
  near(left[1] - left[0], bottom[1] - bottom[0], "Y's marks are as far apart as X's");
});
const scaleOf = (_scene: PlotScene, _axis: "x") => axisScale({ ...defaultAxis(), min: 0, max: 2000, step: 100, breaks: [newBreak(500, 1600)] }, null);

test("a line that rises through a hidden Y break is drawn, its foot and its top either side of the band", () => {
  const plot = brokenPlot(null);
  Object.assign(plot.yAxis, { min: 0, max: 2000, step: 500, breaks: [newBreak(810, 890)] });
  const scene = plotScene(plot, sources, measure);
  const moves = lines(scene.items).flatMap((item) => (item.kind === "path" ? item.ops.filter((op) => op.op === "M") : [])).length;
  assert.equal(moves, 1, "one run: the line is not cut where it passes the break");
  const clip = scene.items.find((item) => item.kind === "clip" && item.parts);
  assert.ok(clip && clip.kind === "clip" && clip.parts!.length === 2, "the band is left out by the clip");
});

test("a break of the top X or right Y axis leaves the series on the other axes whole", () => {
  const plot = brokenPlot(null);
  plot.series.push({ ...structuredClone(plot.series[0]), id: "series-2", axis: "y2", xAxis: "x2" });
  Object.assign(plot.x2Axis, { min: 0, max: 2000, step: 200, breaks: [newBreak(800, 1400)] });
  Object.assign(plot.y2Axis, { min: 0, max: 2000, step: 200, breaks: [newBreak(800, 1200)] });
  const scene = plotScene(plot, sources, measure);
  const clips = scene.items.filter((item): item is Extract<SceneItem, { kind: "clip" }> => item.kind === "clip" && lines(item.items).length > 0);
  const own = (id: string) => clips.find((clip) => lines(clip.items).some((item) => item.kind === "path" && item.series === id));
  assert.equal(own(plot.series[0].id)!.parts, undefined, "the bottom-left series is not clipped by the other axes' breaks");
  assert.equal(own("series-2")!.parts!.length, 4, "the top-right series is clipped by both of its breaks");
});

// A peak whose points fall inside a hidden Y break (an XRD reflection over 500–800): x 0–10, a peak of 600, 1000, 650
// at x 4–6 over a base of 100; C is the base alone.
const peakRows = Array.from({ length: 11 }, (_, i) => [i, ({ 4: 600, 5: 1000, 6: 650 } as Record<number, number>)[i] ?? 100, 100]);
const peakSources = tablesOnly(() => buildTable({ rows: peakRows }));
const peakCells = (column: string) => ({ data: "data-1", column, rows: { first: 0, last: peakRows.length - 1 } });
function peakPlot(kind: "line" | "line-symbol" = "line"): ProjectPlot {
  const plot = newPlot([], kind, [{ x: peakCells("Column A"), y: peakCells("Column B") }, { x: peakCells("Column A"), y: peakCells("Column C") }], { x: 0, y: 0 });
  Object.assign(plot.xAxis, { min: 0, max: 10, step: 1 });
  Object.assign(plot.yAxis, { min: 0, max: 1200, step: 200, breaks: [newBreak(500, 800)] });
  plot.legend = false;
  return plot;
}

test("a value inside a hidden break is drawn across its gap, where the clip stops it, but has no place to point at", () => {
  const scale = axisScale(peakPlot().yAxis, null);
  assert.ok(Number.isNaN(axisFraction(scale, 650)), "axisFraction keeps no place for it");
  const [gap] = scale.pieces!.filter((item) => item.kind === "hidden");
  near(plotFraction(scale, 500), gap.start, "the break's foot");
  near(plotFraction(scale, 650), (gap.start + gap.end) / 2, "half way up the break is half way across its gap");
  near(plotFraction(scale, 800), gap.end, "the break's top");
  near(plotFraction(scale, 300), axisFraction(scale, 300), "a shown value");
  assert.ok(inHiddenBreak(scale, 650) && !inHiddenBreak(scale, 500) && !inHiddenBreak(scale, 300));
});

test("a peak whose points fall inside a hidden Y break is one line, its foot and top either side of the band", () => {
  const scene = plotScene(peakPlot("line-symbol"), peakSources, measure);
  const plot = peakPlot("line-symbol"), peak = lines(scene.items).find((item) => item.kind === "path" && item.series === plot.series[0].id && !item.fill)!;
  assert.ok(peak.kind === "path");
  assert.equal(peak.ops.filter((op) => op.op === "M").length, 1, "the line is not broken at the points in the band");
  assert.equal(peak.ops.filter((op) => op.op === "L").length, 10, "every point is on it");
  const target = scene.targets.find((item) => "points" in item && item.part.kind === "series" && item.part.series === plot.series[0].id);
  assert.ok(target && "points" in target && target.points.length === 9, "the two points in the band cannot be pointed at");
});

test("an area between a peak and its base fills the peak below and above a hidden Y break", () => {
  const plot = peakPlot();
  plot.areas = [newArea("area1", { kind: "series", series: plot.series[0].id }, { kind: "series", series: plot.series[1].id })];
  const scene = plotScene(plot, peakSources, measure);
  assert.equal(scene.areaProblems.size, 0);
  const clip = scene.items.find((item) => item.kind === "clip" && item.items.some((each) => each.part?.kind === "shade"));
  assert.ok(clip && clip.kind === "clip" && clip.parts?.length === 2, "the area is clipped to the spans either side of the band");
  const fill = clip.items.find((each) => each.kind === "path" && each.fill)!;
  assert.ok(fill.kind === "path");
  const top = Math.min(...fill.ops.flatMap((op) => ("y" in op ? [op.y] : [])));
  near(top, scene.layout.area.y + scene.layout.area.height * (1 - plotFraction(axisScale(plot.yAxis, null), 1000)), "the fill reaches the peak's top");
});

test("a break's tiny typed step does not freeze its ticks, and gaps over 90 % of the axis are shared out", () => {
  const started = Date.now();
  const fine = axisScale(axis([{ ...newBreak(500, 600), step: 1e-6 }]), null);
  const ticks = scaleTicks(fine, null);
  assert.ok(Date.now() - started < 1000 && ticks.minor.length < 5000, "a step giving millions of ticks is not taken");
  const wide = axisScale(axis([100, 400, 700, 1000].map((from) => ({ ...newBreak(from, from + 100), gap: 30 }))), null);
  for (const piece of wide.pieces!) assert.ok(piece.start <= piece.end && piece.end <= 1 + 1e-9, `piece ${piece.from}–${piece.to} lies on the axis`);
  near(wide.pieces!.at(-1)!.end, 1, "the last stretch ends at the axis' end");
});

test("a series of 200 000 points in one run is drawn", () => {
  const many = Array.from({ length: 200_000 }, (_, i) => [i, Math.sin(i / 1000)]);
  const big = tablesOnly(() => buildTable({ rows: many }));
  const plot = newPlot([], "line", [{ x: { data: "data-1", column: "Column A", rows: null }, y: { data: "data-1", column: "Column B", rows: null } }], { x: 0, y: 0 });
  const line = lines(plotScene(plot, big, measure).items)[0];
  assert.ok(line.kind === "path" && line.ops.length === 200_000);
});

test("columns on a log X axis are as wide at every decade", () => {
  const decades = buildTable({ rows: [[1, 5], [10, 6], [100, 7], [1000, 8]] });
  const counted = tablesOnly(() => decades);
  const plot = newPlot([], "column", [{ x: { data: "data-1", column: "Column A", rows: null }, y: { data: "data-1", column: "Column B", rows: null } }], { x: 0, y: 0 });
  plot.xAxis.log = true;
  const scene = plotScene(plot, counted, measure);
  const bars = scene.items.flatMap((item) => (item.kind === "clip" ? item.items : [])).filter((item) => item.kind === "rect" && item.series);
  assert.equal(bars.length, 4);
  for (const bar of bars) assert.ok(bar.kind === "rect" && Math.abs(bar.width - (bars[0] as { width: number }).width) < 1e-9 && bar.width > 10, "each column has room");
});

test("each axis' line is its side of the frame, break marks and all, and the frame is the four of them", () => {
  for (const item of [null, newBreak(500, 1600)]) {
    const scene = plotScene(brokenPlot(item), sources, measure), area = scene.layout.area;
    const frame = scene.items.find((each) => each.kind === "path" && each.crisp && !each.part) as Extract<SceneItem, { kind: "path" }>;
    const side = (axis: "x" | "y" | "x2" | "y2") => (scene.axisLines[axis] as Extract<SceneItem, { kind: "path" }>).ops;
    for (const op of side("x")) if (op.op === "M" || op.op === "L") assert.ok(Math.abs(op.y - (area.y + area.height)) <= BREAK_MARK_PT.half * PT * 2 + 1e-9, "the X line is the bottom side");
    for (const op of side("y")) if (op.op === "M" || op.op === "L") assert.equal(op.x, area.x, "the Y line is the left side");
    assert.deepEqual(scene.axisLines.x.part, { kind: "axis", axis: "x" });
    if (item) assert.deepEqual(frame.ops, [...side("x"), ...side("x2"), ...side("y"), ...side("y2")], "a broken frame is the four sides");
    else assert.ok(side("x").length === 2, "an unbroken side is one stroke");
  }
});
