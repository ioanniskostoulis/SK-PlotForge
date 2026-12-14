// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The Charts pane's graphs: the data PlotForge gives the shell's graph sub-panes can be drawn.
import assert from "node:assert/strict";
import test from "node:test";
import { graphDataProblems } from "forge-shell/app/graph";
import { histogramOf, labelledPeaks, laneProfile, lineProfile, type Raster } from "../../source/engine";
import { histogramFigures, histogramGraph, profileFigures, profileGraph } from "../../source/app/chart-view";

const raster: Raster = { widthPx: 6, heightPx: 3, channels: 1, bitDepth: 8, data: Uint8Array.from([0, 10, 20, 200, 20, 10, 0, 12, 30, 220, 30, 12, 0, 8, 25, 210, 25, 8]) } as Raster;
const scale = { x: 1, y: 1, unit: "px" };

test("the histogram's graph data can be drawn, with and without a log scale", () => {
  const counted = histogramOf(raster, null, 16);
  for (const log of [false, true]) {
    const data = histogramGraph(counted, log, "#0072B2");
    assert.deepEqual(graphDataProblems(data), []);
    assert.equal(data.traces[0].x.length, 16);
    assert.equal(data.traces[0].unit, "", "a count has no unit, so its labels stay short");
    assert.deepEqual(Array.from(data.traces[0].y), counted.counts, "the counts are drawn as they are");
    assert.equal(data.ranges?.get("")?.log, log || undefined, "a log scale is the graph's own log axis");
  }
});

test("the profile's graph data can be drawn, with its peaks as marks", () => {
  const line = lineProfile(raster, [[0.5, 1.5], [5.5, 1.5]], scale as never);
  assert.deepEqual(graphDataProblems(profileGraph(line, "Line profile", undefined, "#0072B2")), []);
  const lane = laneProfile(raster, { x: 0, y: 0, width: 6, height: 3 }, scale as never);
  const peaks = labelledPeaks(lane, 1);
  const data = profileGraph(lane, "Lane profile", peaks, "#0072B2");
  assert.deepEqual(graphDataProblems(data), []);
  assert.equal(data.marks?.length, peaks.length);
  assert.equal(data.traces[0].note, undefined, "the plot holds no text of its own");
  const figures = profileFigures(lane, "Lane profile", peaks);
  assert.deepEqual(figures.map(([label]) => label), ["Type", "Samples", "Length", "Range", ...peaks.map((peak) => `Peak ${peak.label}`)]);
  assert.deepEqual(profileFigures(null, "", undefined).map(([, value]) => value), ["None", "None", "None", "None"]);
  const counted = histogramOf(raster, null, 16);
  assert.deepEqual(histogramFigures(counted)[0], ["Pixels", String(counted.count)]);
  assert.deepEqual(histogramFigures(counted).map(([label]) => label), histogramFigures(null).map(([label]) => label));
  assert.ok(peaks.length > 0);
});
