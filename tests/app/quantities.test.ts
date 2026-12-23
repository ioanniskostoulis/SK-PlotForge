// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Numbers with a unit, numbers and dates as typed and shown: the fields of the inspector and of Settings, read by the
// shell, in the format chosen in Settings (OPEN-154, OPEN-187, OPEN-188), and a template's name in Settings (DEF-148).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach } from "node:test";
import { createTerminalPreferences } from "forge-shell/app/terminal-preferences";
import { setFormats } from "forge-shell/app/formats";
import type { RowPart } from "forge-shell/app/parts";
import { settingsCommand } from "forge-shell/app/settings-command";
import { defineSettings, settingsPages, type SettingItemDefinition } from "forge-shell/app/settings-block";
import {
  buildTable, directScale, formatLength, knownLength, newNamedRange, newPlot, plotScene, plotSvg, scaleOf, tablesOnly, xyProblem, MAX_XY_PIXELS, type Calibration, type CellRange, type ImageCalibration, type Raster,
} from "../../source/engine";
import { calibrationRows } from "../../source/app/calibration-view";
import { APP_DEFINED } from "../../source/app/commands";
import { limitReason, readNumbers, readQuantity, readUtcDate, utcDateText, WHOLE_PX } from "../../source/app/fields";
import { placementRows } from "../../source/app/placement-view";
import { typedTicks } from "../../source/app/plot-view";
import { calibrationSettings, newPlotStyleItem } from "../../source/app/settings-view";
import { stepSummary } from "../../source/app/step-wording";
import { thresholdSummary } from "../../source/app/threshold-view";

const point = () => setFormats({ numbers: "point", dates: "day-first" });
const comma = () => setFormats({ numbers: "point-comma", dates: "day-first" });
point();
afterEach(point);

type UnitPart = Extract<RowPart, { part: "unit" }>;
const labelOf = (row: RowPart): string | undefined => ("spec" in row && row.spec && "label" in row.spec ? String(row.spec.label) : "row" in row && row.row && "label" in row.row ? String(row.row.label) : undefined);
const unitField = (rows: readonly RowPart[], label: string): UnitPart["spec"] => {
  const row = rows.find((item) => labelOf(item) === label);
  assert.equal(row?.part, "unit", label);
  return (row as UnitPart).spec;
};

test("a number is read with any unit that converts, within the field's limits", () => {
  assert.equal(readQuantity("5 mm", "µm"), 5000);
  assert.equal(readQuantity("0.25 um", "µm", { above: 0 }), 0.25);
  assert.equal(readQuantity("12.6 px", "px", WHOLE_PX), 13);
  assert.equal(readQuantity("-3", "px", WHOLE_PX), -3);
  assert.ok(Math.abs(readQuantity("1 rad", "°") - 180 / Math.PI) < 1e-9);
  assert.equal(readQuantity("90 deg", "°"), 90);
  for (const [text, unit, limits] of [["0", "µm", { above: 0 }], ["-1 mm", "µm", { above: 0 }], ["5 kg", "µm", {}], ["5 mm", "px", WHOLE_PX], ["9", "px", { ...WHOLE_PX, least: 10 }], ["abc", "", {}], ["", "px", WHOLE_PX]] as const) {
    assert.ok(Number.isNaN(readQuantity(text, unit, limits)), `${text} in ${unit}`);
  }
  assert.equal(limitReason("0", "µm", { above: 0 }), "Enter a number above 0, in µm.");
  assert.equal(limitReason("9 px", "px", { ...WHOLE_PX, least: 10 }), "Enter a number of 10 or more, in px.");
  assert.equal(limitReason("5 kg", "µm", { above: 0 }), null, "the shell says why a unit is refused");
});

/** The Calibration section of an image whose calibration a field changes. */
function calibrated(start: Calibration): { field: (label: string) => UnitPart["spec"]; labels: () => (string | undefined)[]; now: () => Calibration; type: (label: string, value: number, typed?: string | null) => void } {
  let own: ImageCalibration = start;
  const rows = () => calibrationRows({ target: "image", own, documentDefault: null, apply: (next) => { own = next; }, report: (message) => assert.fail(message) });
  return { field: (label) => unitField(rows(), label), labels: () => rows().map(labelOf), now: () => own as Calibration, type: (label, value, typed = null) => unitField(rows(), label).onCommit(value, typed) };
}

test("the unit typed in a calibration's real length becomes its unit, and a bare number keeps it", () => {
  const image = calibrated(knownLength(200, 5, "µm"));
  assert.ok(!image.labels().includes("Unit"), "the Unit drop-down is gone");
  assert.deepEqual(image.field("Real length").units, ["nm", "µm", "mm", "cm", "m", "in"]);
  image.type("Real length", image.field("Real length").parse("5 mm", "µm"), "mm");
  assert.deepEqual([image.now().realLength, image.now().unit], [5, "mm"]);
  image.type("Real length", image.field("Real length").parse("7", "mm"));
  assert.deepEqual([image.now().realLength, image.now().unit], [7, "mm"]);
  const scale = calibrated(directScale(0.25, "µm"));
  scale.type("Per pixel", scale.field("Per pixel").parse("100 nm", "µm"), "nm");
  assert.deepEqual([scale.now().realLength, scale.now().unit], [100, "nm"]);
  const { x, unit } = scaleOf(scale.now());
  assert.equal(formatLength(x, unit), "100 nm");
  assert.ok(Number.isNaN(scale.field("Aspect ratio").parse("0", "")));
});

test("placement takes whole pixels above its least size, and an angle in degrees or radians", () => {
  const set: [string, number][] = [];
  const rows = placementRows({ noun: "the plot", box: { x: 0, y: 0, width: 300, height: 200 }, apply: (key, value) => { set.push([key, value]); }, min: { width: 80, height: 60 }, angle: { value: 90, apply: () => {} } });
  assert.equal(unitField(rows, "X").parse("-12.4", "px"), -12);
  assert.ok(Number.isNaN(unitField(rows, "Width").parse("79", "px")));
  assert.equal(unitField(rows, "Width").reason?.("79", "px"), "Enter a number of 80 or more, in px.");
  assert.equal(unitField(rows, "Angle").format(90, "°"), "90°");
  assert.equal(unitField(rows, "Angle").format(1, "rad"), "1 rad");
});

// =====================================================================================================================
// SETTINGS                                                                             @anchor quantities-test.settings
// =====================================================================================================================

const settingsOf = (items: SettingItemDefinition[] | (() => SettingItemDefinition[])) => defineSettings({
  environment: "canvas", blocks: [], items: { general: [], editor: [], terminal: [] },
  pages: [{ id: "images", name: "Images", icon: "<svg></svg>", sections: [{ name: "Calibration", items }] }],
  hide: [], commands: APP_DEFINED,
} as unknown as Parameters<typeof defineSettings>[0]);
const pagesOf = (defined: ReturnType<typeof defineSettings>) => settingsPages(defined, {
  subscribe: () => () => {}, general: { settings: { appearance: "dark", showInspector: true, inspectorSide: "right", showBottomPanel: true, autosave: "off", dataPalette: "okabe-ito", hoverCard: true, smoothFieldCaret: true } as never, update: () => {}, dataPalette: null },
  terminal: { fontSize: () => 12, setFontSize: () => {}, preferences: createTerminalPreferences() }, editor: null, health: null, figures: null, export: null, updates: null,
});

test("the default calibration in Settings takes its unit with the number, and has no Unit row", () => {
  let calibration: Calibration | null = knownLength(200, 5, "µm");
  const items = () => calibrationSettings({ calibration: () => calibration, apply: (next) => { calibration = next; } });
  assert.deepEqual(items().map((item) => (item.type === "shell" ? "" : item.id)), ["calibration", "calibration-pixels", "calibration-length", "calibration-aspect"]);
  const pages = pagesOf(settingsOf(items));
  settingsCommand("calibration-length 5mm", pages);
  assert.deepEqual([calibration.realLength, calibration.unit], [5, "mm"]);
  settingsCommand("calibration-length 7", pages);
  assert.deepEqual([calibration.realLength, calibration.unit], [7, "mm"]);
  settingsCommand("calibration-length 5kg", pages);
  assert.deepEqual([calibration.realLength, calibration.unit], [7, "mm"], "another kind of unit is refused");
  // A row drawn before the unit changed still shows and sets the right length.
  const held = items().find((item) => item.type === "number" && item.id === "calibration-length");
  assert.ok(held?.type === "number");
  held.set(0.5, "nm");
  assert.deepEqual([calibration.realLength, calibration.unit], [500000, "nm"]);
  assert.deepEqual([held.value(), held.shownIn?.()], [0.5, "nm"]);
  // Restore defaults sets every row drawn to its default, in order: the calibration stays at Pixels.
  for (const item of items()) if (item.type === "choice") item.set(item.default); else if (item.type === "number") item.set(item.default, null);
  assert.equal(calibration, null);
});

test("a plot template may have any name: Settings and its commands keep working", () => {
  const names = ["splash", "My Figure", "two  spaces.", "Please", "File"];
  let chosen: string | null = null, dpi = 300;
  const pages = pagesOf(settingsOf([
    newPlotStyleItem({ templates: () => names, chosen: () => chosen, choose: (name) => { chosen = name; } }),
    { type: "number", id: "plot-dpi", name: "Resolution", tip: "Dots per inch.", default: 300, min: 72, max: 1200, command: null, value: () => dpi, set: (next) => { dpi = next; } },
  ]));
  settingsCommand("plot-dpi 150", pages);
  assert.equal(dpi, 150);
  const row = pages.flatMap((page) => page.sections.flatMap((section) => section.rows)).find((item) => item.kind === "select" && item.label === "Style");
  assert.ok(row?.kind === "select");
  assert.deepEqual(row.choices.map(([value]) => value), [...names, ""]);
  assert.deepEqual(row.choices.map(([, label]) => label), [...names, "Default"]);
  row.set("splash");
  assert.equal(row.value(), "splash");
  assert.deepEqual([row.command?.("splash"), row.command?.("My Figure"), row.command?.("")], ["plot template default splash", "plot template default \"My Figure\"", "plot template default none"]);
});

// =====================================================================================================================
// THE CHOSEN FORMAT                                                           @anchor quantities-test.the-chosen-format
// =====================================================================================================================

test("numbers parted by spaces and an axis' ticks are read in the chosen format only", () => {
  assert.deepEqual(readNumbers("200, 0.5"), [200, 0.5]);
  assert.deepEqual(readNumbers("1,2"), [1, 2]);
  comma();
  assert.deepEqual(readNumbers("200 0,5"), [200, 0.5]);
  assert.deepEqual(typedTicks("60,5"), [60.5], "a decimal comma parts no numbers");
  assert.equal(typeof typedTicks("60.5"), "string");
  assert.equal(typedTicks(" auto "), null);
  assert.equal(typeof typedTicks(Array(51).fill("1").join(" ")), "string");
});

test("a date is read and shown in the chosen format, or year first, as the UTC cells hold it", () => {
  const day = Date.UTC(2026, 11, 13);
  assert.equal(readUtcDate("13/12/2026"), day);
  assert.equal(readUtcDate("2026-12-13"), day);
  assert.equal(readUtcDate("2026-12-13 14:30"), day + 14.5 * 3600000);
  assert.ok(Number.isNaN(readUtcDate("31/02/2026")));
  assert.equal(utcDateText(day), "13/12/2026");
  assert.equal(utcDateText(day + 14.5 * 3600000), "13/12/2026 14:30");
  assert.equal(readUtcDate(utcDateText(day + 3723000)), day + 3723000);
});

test("summaries write their numbers as they are told: plain in the Terminal, in the chosen format elsewhere", () => {
  const step = { id: "s", type: "crop", enabled: true, x: 10, y: 20, width: 1920, height: 1080 } as Parameters<typeof stepSummary>[0];
  const write = (value: number) => `<${value}>`;
  assert.equal(stepSummary(step), "1920 × 1080 px at 10, 20");
  assert.equal(stepSummary(step, undefined, undefined, write), "<1920> × <1080> px at <10>, <20>");
  assert.equal(thresholdSummary({ mode: "manual", low: 40, high: 2000 }, write), "Manual <40> to <2000>");
  const big = { widthPx: MAX_XY_PIXELS + 1, heightPx: 1, channels: 1, bitDepth: 8, data: new Uint16Array(0) } as Raster;
  assert.match(xyProblem(big, null)!, /^That is 5000001 pixels/);
  assert.match(xyProblem(big, null, write)!, /<5000001> pixels, more than <5000000>/);
});

test("a figure is the same in every format", () => {
  const table = buildTable({ rows: [["x", "y"], [1000.5, 0.25], [2000.5, 1234.5]] });
  const at = (letter: string): CellRange => ({ data: "d", column: `Column ${letter}`, rows: { first: 1, last: 2 } });
  const names = [newNamedRange([], at("A"), "x", "mm")];
  const svg = () => plotSvg(plotScene(newPlot([], "line", [{ x: at("A"), y: at("B") }], { x: 0, y: 0 }), tablesOnly(() => table, names), (text, pt) => ({ width: text.length * pt * 0.5, ascent: pt, descent: pt * 0.2 })));
  const plain = svg();
  comma();
  assert.equal(svg(), plain);
});

test("no interface file writes or reads a number or a date in a format of its own", () => {
  for (const name of ["calibration-view", "chart-view", "data-view", "display-view", "fields", "fitting-view", "inspector", "main", "measure-view", "placement-view", "plot-view", "results-view", "roi-view", "settings-view", "step-wording", "threshold-view", "workspace"]) {
    const source = readFileSync(`source/app/${name}.ts`, "utf8");
    assert.doesNotMatch(source, /toLocale(Date|Time)?String|\\d\{4\}\)?-/, name);
  }
  assert.doesNotMatch(readFileSync("source/engine/coordinates.ts", "utf8"), /toLocaleString/);
});
