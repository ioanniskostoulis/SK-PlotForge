// Licensed under the GNU General Public License v2 or later. See LICENSE.
// A region's look and menu (OPEN-227): the shell's shape style and shape menu, with PlotForge's actions before Delete.
import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_SHAPE_STYLE } from "forge-shell/app/shape-style";
import { convertedRoi, parseRoi, roiRecord, type Roi } from "../../source/engine";
import { regionMenu, type RoiViewOptions } from "../../source/app/roi-view";

const box: Roi = { id: "roi-1", name: "Rectangle 1", type: "rectangle", x: 1, y: 2, width: 30, height: 20 };

test("a region without a look of its own is written as before, and a chosen one survives save and open", () => {
  assert.deepEqual(roiRecord(parseRoi(box)), { ...box });
  assert.deepEqual(roiRecord({ ...box, style: { ...DEFAULT_SHAPE_STYLE } }), { ...box });
  const styled: Roi = { ...box, style: { ...DEFAULT_SHAPE_STYLE, colour: { palette: 2 }, fill: "tint", dash: "dashed", width: 2 }, showName: false };
  assert.deepEqual(parseRoi(JSON.parse(JSON.stringify(roiRecord(styled)))), styled);
  assert.deepEqual(convertedRoi(styled as Extract<Roi, { type: "rectangle" }>).style, styled.style);
  assert.throws(() => parseRoi({ ...box, style: { fill: "stripes" } }), /style that is not valid/);
});

test("a region's menu is the shell's shape menu, PlotForge's actions before Delete", () => {
  const changed: Partial<Roi>[] = [];
  const options = { image: { rois: [box] }, result: {}, editing: () => false, edit: () => {}, menuOpened: () => {}, editName: () => {}, remove: () => {}, cropTo: () => {}, convert: () => {}, simplify: () => {},
    place: () => ({ index: 0, surface: "dark", palette: "standard" }), change: (_: string, patch: Partial<Roi>) => changed.push(patch) } as unknown as RoiViewOptions;
  const entries = regionMenu("roi-1", options), labels = entries.filter((entry) => !entry.separator).map((entry) => entry.label);
  assert.deepEqual(labels.slice(-3), ["Crop to region", "Convert to nodes", "Delete"], labels.join());
  for (const label of ["Resize", "Rename", "Colour", "Fill", "Line style", "Line width"]) assert.ok(labels.some((item) => item.startsWith(label)), `${label} in ${labels.join()}`);
  assert.ok(entries.at(-2)!.separator, "PlotForge's actions are a group of their own");
});
