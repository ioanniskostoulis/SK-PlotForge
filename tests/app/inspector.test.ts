// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The inspector as parts: for each selection mode the list of sections `Inspector.parts` makes breaks none of the shell's
// rules (`partsProblems`: row counts, places, ids, spec keys), and its own parts are the ones filed as missing in the shell.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateRawSync, inflateSync } from "node:zlib";
import test from "node:test";
import { ownParts, partsProblems, type InspectorParts } from "forge-shell/app/parts";
import {
  columnSettings, DEFAULT_READ, decodeImage, describeData, describeImage, newPhase, FIT_KINDS, newFit, newPlot, newProjectData, newProjectImage, newStep, readData, STEP_TYPES, workingShape,
  type AxisLink, type CellRange, type FitKind, type ProjectData, type StepType,
} from "../../source/engine";
import { Inspector, type InspectorHost } from "../../source/app/inspector";
import { PlotDocument, type DataState } from "../../source/app/plot-document";

const source = describeImage(new Uint8Array(readFileSync("tests/fixtures/rgb-6x4.png"))).source;
const inflate = async (data: Uint8Array) => new Uint8Array(inflateSync(data));
const inflateRaw = async (data: Uint8Array) => new Uint8Array(inflateRawSync(data));

/** The host of an inspector that edits nothing: every call does nothing, and the few that answer give plain answers. */
const host = new Proxy({}, {
  get: (_target, name) => {
    if (name === "templates") return () => ["Template"];
    if (name === "dataPalette") return () => "okabe-ito";
    if (name === "appCalibration" || name === "part") return () => null;
    if (name === "beginPreview") return () => "";
    if (name === "measure") return () => (text: string, pt: number) => ({ width: text.length * pt * 0.5, ascent: pt * 0.7, descent: pt * 0.2 });
    return () => undefined;
  },
}) as unknown as InspectorHost;

/** An inspector over a stand-in for its element: the parts need no page. */
const inspector = new Inspector({ setAttribute() {}, addEventListener() {}, scrollTop: 0, querySelector: () => null } as unknown as HTMLElement, host);

/** The list for a document, with what the shell would check of it. */
function parts(doc: PlotDocument | null): InspectorParts {
  return inspector.parts(doc);
}

function imageDocument(types: readonly StepType[] = []): { doc: PlotDocument; id: string } {
  const doc = new PlotDocument("Untitled 1");
  doc.edit((project) => {
    project.images.push(newProjectImage(project, "/a/b.png", "b.png", source, 0, 0));
    for (const type of types) project.images[0].steps.push(newStep(type, project.images[0].steps, workingShape(source)));
  });
  const id = doc.project.images[0].id;
  doc.selection = new Set([id]);
  return { doc, id };
}

const rows = (list: InspectorParts, key: string) => list.sections.find((section) => section.key === key)?.rows ?? [];

test("with nothing selected and with no document the inspector has the shell's places and no problems", () => {
  assert.deepEqual(partsProblems(parts(null)), []);
  const none = parts(new PlotDocument("Untitled 1"));
  assert.deepEqual(partsProblems(none), []);
  assert.deepEqual(none.sections.map((section) => section.key), ["document", "subject", "calibration"]);
  assert.equal(rows(none, "subject")[0].part, "note");
});

test("one image shows its sections, and each kind of step as the current step has no problem", () => {
  const { doc, id } = imageDocument();
  assert.deepEqual(partsProblems(parts(doc)), []);
  for (const type of STEP_TYPES) {
    const image = doc.project.images[0];
    image.steps = [newStep(type, [], workingShape(source))];
    doc.currentStep.set(id, image.steps[0].id);
    const list = parts(doc);
    assert.deepEqual(partsProblems(list), [], type);
    assert.ok(list.sections.some((section) => section.key === "step"), type);
  }
});

test("one image with steps lists them as a list part that reorders, and Import and Export are command buttons", () => {
  const { doc } = imageDocument(["grey", "levels"]);
  const list = parts(doc);
  assert.deepEqual(partsProblems(list), []);
  const steps = rows(list, "steps").find((row) => row.part === "list");
  assert.ok(steps?.part === "list" && steps.spec.items.length === 2 && steps.spec.reorder, "the steps are a list part with drag to reorder");
  assert.deepEqual(ownParts(list), [], "no own part is left");
  const buttons = rows(list, "document")[0];
  assert.equal(buttons.part, "buttons");
  assert.deepEqual(buttons.part === "buttons" ? buttons.buttons.map((button) => [button.label, button.command]) : [], [[null, "file.import"], [null, "file.export"]]);
});

test("several objects show their count and box, read-only", () => {
  const { doc } = imageDocument();
  doc.edit((project) => { project.images.push(newProjectImage(project, "/a/c.png", "c.png", source, 100, 0)); });
  doc.selection = new Set(doc.project.images.map((image) => image.id));
  const list = parts(doc);
  assert.deepEqual(partsProblems(list), []);
  assert.deepEqual(list.sections.at(-1)?.groups?.map((group) => group.title), ["Placement"]);
});

async function sheetDocument(): Promise<{ doc: PlotDocument; link: ProjectData; columns: string[] }> {
  const doc = new PlotDocument("Untitled 1");
  const bytes = new TextEncoder().encode("x,y\n1,2\n2,4\n3,6\n4,8\n");
  const loaded = await readData(bytes, { ...DEFAULT_READ, delimiter: "," }, [], inflateRaw);
  const link = newProjectData(doc.project.data, "/a/data.csv", "data.csv", describeData(bytes), { ...DEFAULT_READ, delimiter: "," }, columnSettings(loaded.table), { x: 0, y: 0, width: 320, height: 240 });
  doc.edit((project) => { project.data.push(link); });
  doc.tables.set(link.id, { kind: "ready", bytes, key: "k", loaded } as DataState);
  return { doc, link, columns: loaded.table.columns.map((column) => column.key) };
}

test("a worksheet shows its rows, reading, and the chosen column", async () => {
  const { doc, link, columns } = await sheetDocument();
  doc.selection = new Set([link.id]);
  let list = parts(doc);
  assert.deepEqual(partsProblems(list), []);
  assert.deepEqual(list.sections.map((section) => section.key), ["document", "subject", "reading"]);
  doc.selectedColumn = { id: link.id, column: columns[0], cells: { ranges: [{ c0: 0, c1: 0, rows: null }], anchor: { column: 0, row: null } } };
  doc.edit((project) => { project.ranges.push({ id: "n1", data: link.id, column: columns[0], rows: null, name: "Time", unit: "s" }); });
  list = parts(doc);
  assert.deepEqual(partsProblems(list), []);
  assert.ok(list.sections.some((section) => section.key === "column"));
  assert.ok(list.sections.some((section) => section.key === "columns"), "the Names list is a list part");
});

/** A plot of the worksheet's second column against its first, with one fit of `kind` when given. */
async function plotDocument(kind: FitKind | null): Promise<{ doc: PlotDocument; plotId: string }> {
  const { doc, columns, link } = await sheetDocument();
  const cells = (column: string): CellRange => ({ data: link.id, column, rows: null });
  const plot = newPlot(doc.project.plots, "scatter", [{ x: cells(columns[0]), y: cells(columns[1]) }], { x: 400, y: 0 });
  if (kind) plot.series[0].fits = [newFit(kind, "f1")];
  doc.edit((project) => { project.plots.push(plot); });
  doc.selection = new Set([plot.id]);
  return { doc, plotId: plot.id };
}

test("a plot lists its parts, and each part chosen has no problem", async () => {
  const { doc, plotId } = await plotDocument(null);
  let list = parts(doc);
  assert.deepEqual(partsProblems(list), []);
  assert.equal(list.sections.find((section) => section.properties)?.properties?.path[0].label, doc.project.plots[0].name);
  for (const part of [{ kind: "title" }, { kind: "legend" }, { kind: "axis", axis: "x" }, { kind: "axis", axis: "y" }, { kind: "series", series: "s1" }] as const) {
    doc.plotPart = { plotId, part };
    list = parts(doc);
    assert.deepEqual(partsProblems(list), [], JSON.stringify(part));
  }
  const cells = list.sections.flatMap((section) => [...section.rows, ...(section.groups?.flatMap((group) => group.rows) ?? [])]).filter((row) => row.id?.startsWith("reference-"));
  assert.deepEqual(cells.map((row) => row.part === "text" && row.spec.placeholder), ["Row number", "", "None", "None"], "the series' cells fields are text parts that say what empty means");
  assert.ok(cells.every((row) => row.part === "text" && row.spec.onFocus && row.spec.onBlur), "and report the focus they take and give up");
});

test("a linked secondary axis of every kind, and one whose link does not hold, has parts without problems", async () => {
  const links: AxisLink[] = [{ kind: "power", factor: 1000, exponent: -2 }, { kind: "reciprocal", factor: 2 }, { kind: "factor-offset", factor: 2, offset: 1 },
    { kind: "composition", masses: [63.546, 26.982], to: "at" }, { kind: "formula", text: "1000/x^2" }, { kind: "formula", text: "x^2" }];
  const labelsOf = (list: InspectorParts) => list.sections.flatMap((section) => [...section.rows, ...(section.groups?.flatMap((group) => group.rows) ?? [])]).flatMap((row) => (row.part === "value" || row.part === "dropdown" ? [row.spec.label] : []));
  for (const link of links) {
    const { doc, plotId } = await plotDocument(null);
    doc.edit((project) => { const bad = link.kind === "formula" && link.text === "x^2"; project.plots[0].xAxis.min = bad ? -1 : 1; project.plots[0].xAxis.max = bad ? 1 : 10; project.plots[0].x2Axis.link = link; project.plots[0].y2Axis.link = link; project.plots[0].y2Axis.ticks = [1, 2]; });
    for (const part of [{ kind: "plot" }, { kind: "axis", axis: "x2" }, { kind: "axis", axis: "y2" }, { kind: "axis", axis: "x" }] as const) {
      doc.plotPart = { plotId, part };
      const list = parts(doc);
      assert.deepEqual(partsProblems(list), [], `${link.kind} ${link.kind === "formula" ? link.text : ""} ${part.kind}`);
      if (part.kind === "axis" && part.axis === "x2") {
        const labels = labelsOf(list);
        for (const wanted of ["Relation", "Title", "Ticks", "Range"]) assert.ok(labels.includes(wanted), `${wanted} in ${labels.join(", ")}`);
        for (const absent of ["Min", "Max", "Step", "Scale", "Format"]) assert.ok(!labels.includes(absent), absent);
        assert.equal(labels.includes("Status"), link.kind === "formula" && link.text === "x^2", "Status says why a link cannot be drawn");
      }
    }
  }
});

test("every kind of fit chosen has no problem, however many parameters it has", async () => {
  for (const kind of FIT_KINDS) {
    const { doc, plotId } = await plotDocument(kind);
    doc.plotPart = { plotId, part: { kind: "fit", of: "s1", fit: "f1" } };
    const list = parts(doc);
    assert.deepEqual(partsProblems(list), [], kind);
    assert.ok(list.sections.some((section) => section.key === "model"), kind);
  }
});

test("the key follows the document's edits and stays the same while nothing changes", () => {
  const { doc, id } = imageDocument(["levels"]);
  doc.currentStep.set(id, doc.project.images[0].steps[0].id);
  const before = parts(doc).key;
  assert.equal(parts(doc).key, before);
  const revision = doc.revision;
  doc.edit((project) => { project.images[0].name = "Renamed"; });
  assert.equal(doc.revision, revision + 1);
  assert.notEqual(parts(doc).key, before);
  const edited = parts(doc).key;
  assert.ok(doc.undo());
  assert.equal(parts(doc).key.split(":")[2], String(doc.revision));
  assert.equal(parts(doc).key, before.replace(/:\d+:/, `:${doc.revision}:`));
  assert.notEqual(edited, parts(doc).key);
});

/** A canvas that draws nothing, for the masks the Threshold step counts (the page has the real one). */
class NoCanvas {
  constructor(readonly width: number, readonly height: number) {}
  getContext() {
    return new Proxy({}, { get: (_t, name) => (name === "createImageData" ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : () => undefined) });
  }
}
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= NoCanvas;
(globalThis as { ImageData?: unknown }).ImageData ??= class { constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {} };

/** An image of a fixture that is shown (its result computed, as the page does): the Display group and the Threshold step need it. */
async function shownDocument(fixture: string, display?: "custom"): Promise<{ doc: PlotDocument; id: string }> {
  const bytes = new Uint8Array(readFileSync(`tests/fixtures/${fixture}`));
  const decoded = await decodeImage(bytes, { inflate, decodeJpeg: async () => { throw new Error("no JPEG here"); } } as never);
  const shown = describeImage(bytes).source;
  const doc = new PlotDocument("Untitled 1");
  doc.edit((project) => {
    const image = newProjectImage(project, "/a/b.png", "b.png", shown, 0, 0);
    const step = newStep("threshold", [], workingShape(shown)) as Extract<ReturnType<typeof newStep>, { type: "threshold" }>;
    step.phases = [newPhase([], decoded.raster.channels === 3 ? { mode: "colour", model: "hsb", ranges: [[0, 360], [0, 100], [0, 100]] } : { mode: "otsu", objects: "light" })];
    image.steps.push(step);
    if (display) image.display = { lut: "custom", min: null, max: null, stops: ["#000000", "#ff0000"] };
    project.images.push(image);
  });
  const image = doc.project.images[0];
  doc.images.set(image.id, { kind: "ready", decoded, stepsKey: JSON.stringify(image.steps), working: decoded.raster, problems: [], displayKey: JSON.stringify(image.display ?? null), canvas: {} as never });
  doc.selection = new Set([image.id]);
  doc.currentStep.set(image.id, image.steps[0].id);
  return { doc, id: image.id };
}

test("a shown grey image has its Display group and its Threshold step with the histogram graph and phase list parts", async () => {
  for (const display of [undefined, "custom"] as const) {
    const { doc } = await shownDocument("grey-5x3.png", display);
    const list = parts(doc);
    assert.deepEqual(partsProblems(list), []);
    assert.deepEqual(list.sections.find((section) => section.key === "subject")?.groups?.map((group) => group.title), ["Display", "Placement"]);
    assert.deepEqual(ownParts(list), []);
    const threshold = list.sections.flatMap((section) => section.rows).filter((row) => row.part === "graph" || row.part === "list").map((row) => row.part);
    assert.deepEqual(threshold.filter((part) => part === "graph"), ["graph"], "the histogram is a graph part");
    assert.ok(threshold.includes("list"), "the phases are a list part");
    assert.ok(list.sections.find((section) => section.key === "step")?.groups?.some((group) => group.key === "phase"));
  }
});

test("a shown colour image has the colour phase's picker and pick size", async () => {
  const { doc } = await shownDocument("rgb-6x4.png");
  const list = parts(doc);
  assert.deepEqual(partsProblems(list), []);
  const phase = list.sections.find((section) => section.key === "step")?.groups?.find((group) => group.key === "phase");
  assert.ok(phase?.rows.some((row) => row.part === "colour"));
  assert.ok(phase?.rows.some((row) => row.part === "dropdown" && row.row.label === "Pick size"));
});
