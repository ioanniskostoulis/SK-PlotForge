// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The link of a secondary axis to the main axis: the five kinds, the map over a main axis, what is refused, and the document.
import assert from "node:assert/strict";
import test from "node:test";
import {
  axisFraction, axisLinkRecord, buildTable, categoryScale, emptyProject, linkedScale, linkFromWords, linkMap, newPlot, parseAxisLink, parseExpression, parseProject, plotScene, plotSvg, resolvePlot, scaleLabel, scaleTicks,
  serializeProject, swapAxes, tablesOnly, tickListFromText, type AxisLink, type AxisScale, type CellRange, type LinkMap, type PlotAxis, type ProjectPlot,
} from "../../source/engine";

const near = (actual: number, expected: number, tolerance: number) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
const mapOf = (link: AxisLink, min: number, max: number, log = false) => { const map = linkMap(link, { min, max, log }); assert.equal(typeof map, "object", String(map)); return map as LinkMap; };
const spacing: AxisLink = { kind: "power", factor: 1000, exponent: -2 };

test("a power link d = 1000 / x^2 maps both ways and may be infinite at 0; the same as a formula agrees", () => {
  for (const link of [spacing, { kind: "formula", text: "1000/x^2" } as AxisLink]) {
    const map = mapOf(link, 0, 40);
    assert.equal(map.low, Infinity);
    near(map.high, 0.625, 1e-9);
    [[10, 10], [14.142, 5], [31.623, 1]].forEach(([x, d]) => { near(map.forward(x), d, 1e-3); near(map.inverse(d), x, 1e-3); });
    assert.equal(map.inverse(Infinity), 0);
    assert.ok(Number.isNaN(map.inverse(0.1)), "below the far end");
    assert.ok(Number.isNaN(map.inverse(NaN)));
  }
});

test("a composition link turns weight percent into atomic percent and back", () => {
  const at = mapOf({ kind: "composition", masses: [63.546, 26.982], to: "at" }, 0, 100);
  near(at.forward(4), 1.74, 0.01);
  near(at.forward(50), 29.8, 0.05);
  near(at.inverse(at.forward(50)), 50, 1e-6);
  const wt = mapOf({ kind: "composition", masses: [63.546, 26.982], to: "wt" }, 0, 100);
  near(wt.forward(1.74), 4, 0.01);
  near(wt.inverse(4), 1.74, 0.01);
});

test("factor and offset, and reciprocal links round trip; a reciprocal on -1 to 0 ends at minus infinity", () => {
  const line = mapOf({ kind: "factor-offset", factor: -2, offset: 7 }, 0, 10);
  assert.deepEqual([line.low, line.high], [7, -13]);
  near(line.inverse(line.forward(3.3)), 3.3, 1e-9);
  const reciprocal = mapOf({ kind: "reciprocal", factor: 2 }, 1, 5);
  near(reciprocal.inverse(reciprocal.forward(2.5)), 2.5, 1e-9);
  const negative = mapOf({ kind: "reciprocal", factor: 1 }, -1, 0);
  assert.equal(negative.low, -1);
  assert.equal(negative.high, -Infinity);
  assert.equal(negative.inverse(-Infinity), 0);
});

test("a link that is not one-to-one over the main axis is refused, with the reason", () => {
  const only = /only rise or only fall/, finite = /no finite value/;
  const formula = (text: string) => ({ kind: "formula", text }) as AxisLink;
  assert.match(String(linkMap(formula("x^2"), { min: -1, max: 1 })), only);
  assert.match(String(linkMap(formula("sin(x)"), { min: 0, max: 10 })), only);
  assert.match(String(linkMap({ kind: "reciprocal", factor: 1 }, { min: -1, max: 2 })), only);
  assert.match(String(linkMap(formula("ln(x)"), { min: -1, max: 1 })), finite);
  assert.match(String(linkMap(formula("5"), { min: 0, max: 1 })), only);
  assert.match(String(linkMap(formula("a*x"), { min: 0, max: 1 })), /uses a;/);
});

test("on a log main axis the inverse still finds the place", () => {
  const map = mapOf({ kind: "factor-offset", factor: 3, offset: 1 }, 0.01, 1000, true);
  [0.02, 1, 37, 900].forEach((x) => near(map.inverse(map.forward(x)) / x, 1, 1e-9));
  assert.equal(map.inverse(map.low), 0.01);
  assert.equal(map.inverse(map.high), 1000);
});

test("a link is read with its own keys only, and bad kinds and numbers are refused", () => {
  assert.deepEqual(parseAxisLink({ kind: "power", factor: 2, exponent: 3, extra: 1 }), { kind: "power", factor: 2, exponent: 3 });
  for (const bad of [null, 5, {}, { kind: "log" }, { kind: "power", factor: 0, exponent: 1 }, { kind: "power", factor: 1, exponent: 0 }, { kind: "power", factor: Infinity, exponent: 1 },
    { kind: "reciprocal", factor: "2" }, { kind: "factor-offset", factor: 1, offset: NaN }, { kind: "factor-offset", factor: 0, offset: 1 },
    { kind: "composition", masses: [1], to: "at" }, { kind: "composition", masses: [1, 0], to: "at" }, { kind: "composition", masses: [1, 2], to: "mol" },
    { kind: "formula", text: 5 }, { kind: "formula", text: "a*x" }, { kind: "formula", text: "x +" }]) assert.equal(typeof parseAxisLink(bad), "string", JSON.stringify(bad));
});

test("a saved document keeps every link kind on the secondary axes, and a plot without links is unchanged", () => {
  const links: AxisLink[] = [spacing, { kind: "reciprocal", factor: 2 }, { kind: "factor-offset", factor: 1.5, offset: -3 }, { kind: "composition", masses: [63.546, 26.982], to: "wt" }, { kind: "formula", text: "1000/x^2" }];
  for (const link of links) {
    const project = emptyProject();
    const plot = newPlot([], "line", [], { x: 0, y: 0 });
    plot.x2Axis.link = link;
    plot.y2Axis.link = link;
    project.plots.push(plot);
    const text = serializeProject(project, "/lab/a.pfg");
    assert.deepEqual(JSON.parse(text).plots[0].x2Axis, { link: axisLinkRecord(link) });
    const back = parseProject(text, "/lab/a.pfg").plots[0];
    assert.deepEqual([back.x2Axis.link, back.y2Axis.link], [link, link]);
    assert.equal(serializeProject(parseProject(text, "/lab/a.pfg"), "/lab/a.pfg"), text);
  }
  const plain = emptyProject();
  plain.plots.push(newPlot([], "line", [], { x: 0, y: 0 }));
  const text = serializeProject(plain, "/lab/a.pfg");
  assert.ok(!text.includes("link"));
  assert.ok(!("link" in parseProject(text, "/lab/a.pfg").plots[0].xAxis));
  const main = emptyProject();
  const plot = newPlot([], "line", [], { x: 0, y: 0 });
  plot.xAxis.link = spacing;
  main.plots.push(plot);
  assert.throws(() => parseProject(serializeProject(main, "/lab/a.pfg"), "/lab/a.pfg"), /invalid X axis link/);
});

test("parseExpression still wants a parameter to fit", () => {
  assert.match(String(parseExpression("2*x")), /no parameter/);
  assert.equal(typeof parseExpression("a*x"), "object");
});

// =====================================================================================================================
// TICKS, SCALES AND SCENES                                               @anchor axis-link-test.ticks-scales-and-scenes
// =====================================================================================================================

const measure = (text: string, pt: number) => ({ width: text.length * pt * 0.8, ascent: pt * 0.93, descent: pt * 0.27 });
const table = buildTable({ rows: [["X", "Y"], [0, 1], [10, 5], [20, 2], [40, 9]] });
const cells = (letter: string): CellRange => ({ data: "data-1", column: `Column ${letter}`, rows: { first: 1, last: 4 } });
const sources = tablesOnly(() => table, []);
const plotOf = () => { const plot = newPlot([], "scatter", [{ x: cells("A"), y: cells("B") }], { x: 0, y: 0 }); plot.xAxis.min = 0; plot.xAxis.max = 40; return plot; };
const axis = (link: AxisLink, ticks?: number[]): PlotAxis => ({ title: null, min: null, max: null, step: null, minorStep: null, log: false, link, ...(ticks ? { ticks } : {}) });
const mainScale: AxisScale = { min: 0, max: 40, step: 5 };
const positions = (scale: AxisScale) => scaleTicks(scale, null).major.map((value) => axisFraction(scale, value));

test("a spacing against a wavenumber ticks at 10, 5 and 1, apart and in order of position, and never at infinity", () => {
  const scale = linkedScale(axis(spacing), mainScale);
  assert.equal(scale.linked?.problem, null);
  assert.equal(scale.step, 0);
  const ticks = scaleTicks(scale, null).major, at = positions(scale);
  assert.ok(ticks.every(Number.isFinite));
  for (const [value, fraction] of [[10, 0.25], [5, 0.3535], [1, 0.7906]]) { const i = ticks.indexOf(value); assert.ok(i >= 0, `tick ${value}`); near(at[i], fraction, 1e-3); }
  assert.deepEqual(ticks.slice().sort((a, b) => axisFraction(scale, a) - axisFraction(scale, b)), ticks, "the first is at the start of the axis");
  at.forEach((fraction, i) => { if (i) assert.ok(fraction - at[i - 1] >= 0.07 - 1e-9, "at least 0.07 apart"); });
  assert.ok(at.every((fraction) => fraction >= 0 && fraction <= 1));
  assert.equal(scaleLabel(scale, 10), "10");
  assert.equal(scaleLabel(scale, 0.5), "0.5");
});

test("a composition axis over 0 to 100 has round ticks in order, and a factor and offset axis labels by its numbers", () => {
  const scale = linkedScale(axis({ kind: "composition", masses: [63.546, 26.982], to: "at" }), { min: 0, max: 100, step: 10 });
  const ticks = scaleTicks(scale, null).major, at = positions(scale);
  assert.ok(ticks.length >= 4);
  ticks.forEach((value) => assert.ok(Math.abs(value % 10) < 1e-9 || Math.abs(value % 5) < 1e-9 || Math.abs(value % 2) < 1e-9 || Number.isInteger(value), `${value} is round`));
  at.forEach((fraction, i) => { if (i) assert.ok(fraction - at[i - 1] >= 0.05 - 1e-9); });
  const line = linkedScale(axis({ kind: "factor-offset", factor: 2, offset: -1 }), mainScale);
  assert.deepEqual([line.min, line.max], [-1, 79]);
  const labels = scaleTicks(line, null).major.map((value) => scaleLabel(line, value));
  assert.ok(labels.includes("40") && labels.every((label) => /^\d+$/.test(label)), labels.join(" "));
  const half = linkedScale(axis({ kind: "factor-offset", factor: 0.5, offset: 0 }), mainScale);
  assert.ok(scaleTicks(half, null).major.every((value) => value <= 20 && value >= 0));
});

test("typed ticks are kept in their order when apart, dropped when near or beyond the axis; they are saved and read again", () => {
  const scale = linkedScale(axis(spacing, [1, 1.001, 5, 0.1, 10]), mainScale);
  assert.deepEqual(scaleTicks(scale, null).major, [10, 5, 1], "sorted by position; the near one and the one off the axis are dropped");
  const project = emptyProject();
  const plot = newPlot([], "line", [], { x: 0, y: 0 });
  plot.x2Axis = axis(spacing, [10, 5, 1]);
  project.plots.push(plot);
  const text = serializeProject(project, "/lab/a.pfg");
  assert.deepEqual(JSON.parse(text).plots[0].x2Axis, { link: axisLinkRecord(spacing), ticks: [10, 5, 1] });
  assert.deepEqual(parseProject(text, "/lab/a.pfg").plots[0].x2Axis.ticks, [10, 5, 1]);
  plot.x2Axis.ticks = [];
  assert.ok(!("ticks" in JSON.parse(serializeProject(project, "/lab/a.pfg")).plots[0].x2Axis), "an empty list is not written");
});

test("a bad tick list in a document is refused", () => {
  for (const ticks of [[], "10", [1, "2"], [NaN], Array.from({ length: 51 }, (_, i) => i + 1)]) {
    const project = emptyProject();
    const plot = newPlot([], "line", [], { x: 0, y: 0 });
    project.plots.push(plot);
    const raw = JSON.parse(serializeProject(project, "/lab/a.pfg"));
    raw.plots[0].y2Axis = { link: axisLinkRecord(spacing), ticks };
    assert.throws(() => parseProject(JSON.stringify(raw), "/lab/a.pfg"), /invalid right Y axis tick list/, JSON.stringify(ticks).slice(0, 30));
  }
});

test("a link over a category or date main axis is a problem, and so is one that does not hold", () => {
  const wanted = "A linked axis needs a main axis of numbers.";
  for (const main of [categoryScale(["a", "b"]), { min: 0, max: 1e9, step: 1e8, format: "date" } as AxisScale]) {
    const scale = linkedScale(axis(spacing), main);
    assert.equal(scale.linked?.problem, wanted);
    assert.deepEqual([scale.min, scale.max, scale.step, scaleTicks(scale, null).major], [0, 1, 0, []]);
  }
  assert.match(String(linkedScale(axis({ kind: "formula", text: "x^2" }), { min: -1, max: 1, step: 1 }).linked?.problem), /only rise or only fall/);
});

const finiteSvg = (plot: ProjectPlot) => {
  const svg = plotSvg(plotScene(plot, sources, measure));
  assert.ok(!/NaN|undefined|Infinity/.test(svg), "no NaN or undefined");
  return svg;
};

test("a plot with a linked top X and a linked right Y and no series on them is drawn, with their labels", () => {
  const plot = plotOf();
  plot.x2Axis = axis(spacing);
  plot.y2Axis = axis({ kind: "factor-offset", factor: 1, offset: 0 });
  const svg = finiteSvg(plot);
  for (const label of ["10", "5"]) assert.ok(svg.includes(`>${label}<`), label);
  const { x2, y2 } = resolvePlot(plot, sources);
  assert.ok(x2?.linked && y2?.linked);
  // The linked right Y axis follows the left one as drawn, headroom included.
  plot.legend = true;
  const raised = plotScene(plot, sources, measure);
  const left = resolvePlot(plot, sources, raised.headroom);
  assert.deepEqual([left.y2?.min, left.y2?.max], [left.y.min, left.y.max]);
});

test("a link with a problem is drawn without NaN, with no ticks on it", () => {
  const plot = plotOf();
  plot.x2Axis = axis({ kind: "formula", text: "x^2" });
  plot.xAxis.min = -5;
  plot.y2Axis = axis(spacing);
  plot.y2Axis.link = { kind: "formula", text: "ln(x)" };
  plot.yAxis.min = -5;
  finiteSvg(plot);
  plot.legend = false;
  finiteSvg(plot);
});

test("a series on a linked axis is a problem and is not drawn; swapAxes leaves a linked plot as it is", () => {
  const plot = plotOf();
  plot.x2Axis = axis(spacing);
  plot.series[0].xAxis = "x2";
  const first = resolvePlot(plot, sources);
  assert.equal(first.drawn.length, 0);
  assert.equal(first.problems[0].reason, "The top X axis is linked, so no series is drawn against it.");
  plot.series[0].xAxis = "x";
  plot.y2Axis = axis(spacing);
  plot.series[0].axis = "y2";
  assert.equal(resolvePlot(plot, sources).problems[0].reason, "The right Y axis is linked, so no series is drawn against it.");
  plot.series[0].axis = "y";
  const before = JSON.stringify(plot);
  swapAxes(plot, "x");
  swapAxes(plot, "y");
  assert.equal(JSON.stringify(plot), before);
  const free = plotOf();
  free.series[0].axis = "y2";
  swapAxes(free, "y");
  assert.equal(free.series[0].axis, "y", "an unlinked plot still swaps");
});

test("a plot without links resolves as before", () => {
  const plot = plotOf();
  const first = resolvePlot(plot, sources);
  assert.equal(first.x2, null);
  assert.equal(first.y2, null);
  assert.ok(!JSON.stringify(first.x).includes("linked"));
  plot.series[0].axis = "y2";
  const second = resolvePlot(plot, sources);
  assert.ok(second.y2 && !second.y2.linked);
  assert.equal(second.drawn.length, 1);
});

test("linkFromWords reads the five forms, strictly, and refuses the rest with a sentence", () => {
  assert.deepEqual(linkFromWords(["power", "1000", "−2"]), spacing);
  assert.deepEqual(linkFromWords(["reciprocal", "2"]), { kind: "reciprocal", factor: 2 });
  assert.deepEqual(linkFromWords(["factor", "2"]), { kind: "factor-offset", factor: 2, offset: 0 });
  assert.deepEqual(linkFromWords(["factor", "2", "-1.5"]), { kind: "factor-offset", factor: 2, offset: -1.5 });
  assert.deepEqual(linkFromWords(["composition", "63.546", "26.982", "wt"]), { kind: "composition", masses: [63.546, 26.982], to: "wt" });
  assert.deepEqual(linkFromWords(["formula", "1000", "/", "x^2"]), { kind: "formula", text: "1000 / x^2" });
  for (const words of [[], ["power"], ["power", "1000"], ["power", "1e3x", "2"], ["power", "0", "2"], ["power", "1", "2", "3"], ["reciprocal", "0"], ["factor", "1", "2", "3"], ["factor", "a"],
    ["composition", "1", "2"], ["composition", "1", "2", "mol"], ["formula"], ["formula", "a*x"], ["log", "2"], ["power", "Infinity", "2"]]) {
    const read = linkFromWords(words);
    assert.ok(typeof read === "string" && /\.$/.test(read), words.join(" "));
  }
  assert.equal(tickListFromText("auto"), null);
  assert.equal(tickListFromText(" "), null);
  assert.deepEqual(tickListFromText("10, 5 1"), [10, 5, 1]);
  assert.match(String(tickListFromText("10, x")), /not a number/);
  assert.match(String(tickListFromText(Array.from({ length: 51 }, (_, i) => i + 1).join(" "))), /at most 50/);
});
