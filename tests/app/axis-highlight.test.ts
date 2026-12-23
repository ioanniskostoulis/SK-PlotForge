// Licensed under the GNU General Public License v2 or later. See LICENSE.
// An axis chosen or under the pointer is drawn again in the pick colour whole: its line, ticks, numbers and title.
import assert from "node:assert/strict";
import test from "node:test";
import { buildTable, newPlot, plotScene, tablesOnly, type SceneItem } from "../../source/engine";
import { chosenItems } from "../../source/app/plot-view";

const measure = (text: string, pt: number) => ({ width: text.length * pt * 0.8, ascent: pt * 0.93, descent: pt * 0.27 });
const sources = tablesOnly(() => buildTable({ rows: [["X", "Y"], [0, 1], [1, 2], [2, 4]] }));
const cells = (column: string) => ({ data: "data-1", column, rows: { first: 1, last: 3 } });
type Path = Extract<SceneItem, { kind: "path" }>;
type Text = Extract<SceneItem, { kind: "text" }>;

test("an axis lit is its line, ticks, numbers and title, all in the pick colour", () => {
  const plot = newPlot([], "line", [{ x: cells("Column A"), y: cells("Column B") }], { x: 0, y: 0 });
  plot.yAxis.title = "Hardness";
  const scene = plotScene(plot, sources, measure), cyan = "#00b2e3";
  const lit = chosenItems(scene, plot, { kind: "axis", axis: "y" }, cyan);
  const texts = lit.filter((item): item is Text => item.kind === "text");
  assert.ok(texts.some((item) => item.text === "Hardness"), "the title");
  assert.ok(texts.length > 1, "the numbers");
  assert.ok(texts.every((item) => item.colour === cyan));
  const paths = lit.filter((item): item is Path => item.kind === "path");
  assert.equal(paths.length, 2, "the line and the ticks");
  assert.ok(paths.every((item) => item.stroke?.colour === cyan));
  assert.deepEqual(paths[0].ops, (scene.axisLines.y as Path).ops, "the line first, under the ticks");
  assert.ok(!chosenItems(scene, plot, { kind: "axis", axis: "x" }, cyan).some((item) => item.kind === "text" && item.text === "Hardness"), "not another axis' title");
});
