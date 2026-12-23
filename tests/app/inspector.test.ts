// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The inspector as parts: for each selection mode the list of sections `Inspector.parts` makes breaks none of the shell's
// rules (`partsProblems`: row counts, places, ids, spec keys), and its own parts are the ones filed as missing in the shell.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateRawSync, inflateSync } from "node:zlib";
import test from "node:test";
import { ownParts, partsProblems, type InspectorParts, type RowPart } from "forge-shell/app/parts";
import {
  columnSettings, DEFAULT_READ, newArea, decodeImage, hasOrder, isSmoothing, newBreak, describeData, describeImage, newPhase, FIT_KINDS, newFit, newPlot, newProjectData, newProjectImage, newStep, readData, STEP_TYPES, workingShape,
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

test("an axis' Properties keep its title, scale and range in view; how its labels read and its ticks are folded", async () => {
  const { doc, plotId } = await plotDocument(null);
  doc.plotPart = { plotId, part: { kind: "axis", axis: "x" } };
  const list = parts(doc), properties = list.sections.find((section) => section.properties)!;
  const labelOf = (row: (typeof properties.rows)[number]) => (row.part === "value" || row.part === "dropdown" || row.part === "text" ? row.spec.label : row.part);
  assert.deepEqual(properties.rows.map(labelOf).filter((label) => typeof label === "string" && /^[A-Z]/.test(label)), ["Title", "Scale", "Min", "Max", "Step"]);
  const groups = properties.groups ?? [];
  assert.deepEqual(groups.map((group) => [group.title, group.folded]), [["Labels", true], ["Ticks", true]], "with no break, Add break is a row of its own");
  assert.deepEqual(groups[1].rows.map(labelOf), ["Minor step", "Major ticks", "Minor ticks"]);
  assert.ok(groups[0].rows.some((row) => labelOf(row) === "Format") && groups[0].rows.some((row) => labelOf(row) === "Label angle"));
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

test("every kind of fit chosen opens two sections, Properties and Fit, with Start values and Look folded, however many parameters it has", async () => {
  for (const kind of FIT_KINDS) {
    for (const order of hasOrder(kind) && kind !== "savitzky-golay" ? [2, 6] : [null]) {
      const { doc, plotId } = await plotDocument(kind);
      if (order) doc.edit((project) => { project.plots[0].series[0].fits[0].order = order; });
      doc.plotPart = { plotId, part: { kind: "fit", of: "s1", fit: "f1" } };
      const list = parts(doc), name = `${kind} ${order ?? ""}`;
      assert.deepEqual(partsProblems(list), [], name);
      const shown = list.sections.filter((section) => section.place === "properties" && !section.folded);
      assert.deepEqual(shown.map((section) => section.title), ["Properties", "Fit"], name);
      const fit = shown[1], groups = (fit.groups ?? []).map((group) => [group.title, group.folded ?? false]);
      // A sum of six Gaussians has 19 parameters: their start values are a folded section after Fit.
      const apart = list.sections.find((section) => section.key === "fit-starts");
      assert.equal(!!apart?.folded, kind === "gaussians" && order === 6, name);
      assert.deepEqual(groups, isSmoothing(kind) || apart ? [["Look", true]] : [["Start values", true], ["Look", true]], name);
      const look = fit.groups!.find((group) => group.title === "Look")!, labels = look.rows.map((row) => (row.part === "dropdown" || row.part === "check" ? row.spec.label : row.part === "dataColour" ? row.row.label : row.part));
      for (const wanted of ["Colour", "Width", "Dash", "Show in legend", ...(isSmoothing(kind) ? [] : ["Show on plot", "Format", "Show R²", "Place", "Back"])]) assert.ok(labels.includes(wanted), `${name}: ${wanted} in Look`);
    }
  }
});

test("a fit's parameters and statistics are one list, and each parameter's start and hold are in Start values", async () => {
  const { doc, plotId } = await plotDocument("linear");
  doc.plotPart = { plotId, part: { kind: "fit", of: "s1", fit: "f1" } };
  const fit = parts(doc).sections.find((section) => section.key === "fit")!;
  const results = fit.rows.filter((row) => row.part === "list");
  assert.equal(results.length, 1, "one list");
  const names = results[0].part === "list" ? results[0].spec.items.map((item) => item.name) : [];
  assert.deepEqual(names.slice(-5), ["R²", "Adjusted R²", "SSE", "RMSE", "Points"]);
  assert.equal(names.length, 7, "two parameters, then the statistics");
  const starts = fit.groups!.find((group) => group.key === "fit-starts")!.rows.map((row) => (row.part === "check" ? row.spec.label : row.part === "value" || row.part === "text" ? row.spec.label : row.part));
  assert.equal(starts.filter((label) => typeof label === "string" && label.startsWith("Hold ")).length, 2);
});

test("an axis' Add break is a row until there is a break, then a folded Breaks group with each break's settings", async () => {
  const { doc, plotId } = await plotDocument(null);
  doc.plotPart = { plotId, part: { kind: "axis", axis: "y" } };
  const breaks = () => {
    const list = parts(doc);
    assert.deepEqual(partsProblems(list), []);
    const properties = list.sections.find((section) => section.properties)!;
    return { properties, group: properties.groups!.find((group) => group.key === "axis-breaks") };
  };
  const labelsOf = (rows: readonly RowPart[]) => rows.map((row) => (row.part === "buttons" ? row.buttons.map((button) => button.label).join(" ") : row.part === "dropdown" || row.part === "text" || row.part === "value" ? row.spec.label : row.part));
  const none = breaks();
  assert.equal(none.group, undefined);
  assert.ok(labelsOf(none.properties.rows).includes("Add break"));
  doc.edit((project) => { project.plots[0].yAxis.breaks = [newBreak(3, 4)]; });
  const first = breaks().group!;
  assert.deepEqual([first.title, first.folded], ["Breaks", true]);
  const one = labelsOf(first.rows);
  for (const wanted of ["Add break", "From", "To", "Mark", "Gap", "Data inside", "Step after", "Up Down Remove"]) assert.ok(one.includes(wanted), wanted);
  doc.edit((project) => { project.plots[0].yAxis.breaks = [newBreak(3, 4), newBreak(5, 6), newBreak(6.5, 7)]; });
  const three = breaks().group!;
  assert.equal(labelsOf(three.rows).filter((label) => label === "Up Down Remove").length, 3, "every break has its rows");
  const add = three.rows[0];
  assert.ok(add.part === "buttons" && add.buttons[0].disabled, "three breaks are the most offered");
});

test("rarely changed rows are popover groups: the image's file details and the plot's template and batch", async () => {
  const { doc } = await shownDocument("grey-5x3.png");
  const image = parts(doc).sections.find((section) => section.key === "subject")!;
  const file = image.groups!.find((group) => group.key === "file")!;
  assert.ok(file.popover?.summary.includes("PNG"), file.popover?.summary);
  const plotted = await plotDocument(null);
  const plot = parts(plotted.doc).sections.find((section) => section.properties)!;
  const batch = plot.groups!.find((group) => group.key === "batch")!;
  assert.equal(batch.popover?.summary, "1 template");
  assert.deepEqual(plot.groups!.filter((group) => !group.popover).map((group) => [group.title, group.folded]), [["Placement", true]]);
});

test("a plot's groups are folded but a series' Look, and a group of one row is a row of its section", async () => {
  const { doc, plotId } = await plotDocument("linear");
  const open = (part: NonNullable<typeof doc.plotPart>["part"]) => {
    doc.plotPart = { plotId, part };
    const groups = parts(doc).sections.flatMap((section) => section.groups ?? []).filter((group) => !group.popover);
    assert.ok(groups.every((group) => group.rows.length > 1), part.kind);
    return groups.filter((group) => !group.folded).map((group) => group.title);
  };
  assert.deepEqual(open({ kind: "plot" }), []);
  assert.deepEqual(open({ kind: "axis", axis: "x" }), []);
  assert.deepEqual(open({ kind: "series", series: "s1" }), ["Look"]);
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
    assert.deepEqual(list.sections.find((section) => section.key === "subject")?.groups?.map((group) => group.title), ["File details", "Display", "Placement"]);
    const image = list.sections.find((section) => section.key === "subject")!;
    assert.deepEqual(image.rows.map((row) => (row.part === "info" || row.part === "value" || row.part === "text" ? row.spec.label : row.part)).slice(-1), ["Pixels"], "the image's own rows end with its pixels");
    assert.ok(image.groups?.[0].popover, "what was read from its file is a popover group");
    assert.deepEqual(image.groups?.slice(1).map((group) => group.folded), [true, true], "Display and Placement folded");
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

test("annotations chosen show their settings, alone and together, and what is changed goes to all of them", async () => {
  const { doc, plotId } = await plotDocument(null), at = { x: { data: 2 }, y: { frame: 0.5 } };
  const style = { dash: "solid", width: 1, colour: null } as const;
  doc.project.plots[0].annotations = [
    { id: "a1", kind: "text", at, text: "one\ntwo", size: null, angle: 0, colour: null }, { id: "a2", kind: "text", at: { x: { data: 3 }, y: { frame: 0.5 } }, text: "three", size: 12, angle: 90, colour: "#3366CC" },
    { id: "a3", kind: "arrow", from: at, to: { x: { data: 3 }, y: { data: 4 } }, style: { ...style, end: "filled" } }, { id: "a4", kind: "line", from: at, to: at, style: { ...style, dash: "dashed" } },
  ];
  const edits = new Inspector({ setAttribute() {}, addEventListener() {}, scrollTop: 0, querySelector: () => null } as unknown as HTMLElement,
    new Proxy(host, { get: (target, name) => (name === "editPlot" ? (_id: string, change: (plot: unknown) => void) => change(doc.plot(plotId)) : Reflect.get(target, name)) }));
  const shown = (...ids: string[]) => {
    doc.plotPart = { plotId, part: { kind: "annotation", ids } };
    const list = edits.parts(doc);
    assert.deepEqual(partsProblems(list), [], ids.join());
    assert.deepEqual(ownParts(list), []);
    const section = list.sections.find((item) => item.properties)!;
    return { section, rows: [...section.rows, ...(section.groups ?? []).flatMap((group) => group.rows)] };
  };
  const labels = (list: ReturnType<typeof shown>["rows"]) => list.map((row) => (row.part === "value" || row.part === "dropdown" ? row.spec.label : row.part));
  assert.deepEqual(labels(shown("a1").rows), ["Kind", "Line 1", "Line 2", "Size", "Angle", "dataColour", "X held to", "X", "Y held to", "Y"]);
  assert.deepEqual(shown("a3").section.groups?.map((group) => group.title), ["Start point", "End point"]);
  assert.deepEqual(labels(shown("a1", "a3").rows), ["Kind", "dataColour"], "a text and an arrow share their colour");
  const note = (id: string) => doc.project.plots[0].annotations!.find((item) => item.id === id)!;

  const row = (ids: string[], label: string) => { const found = shown(...ids).rows.find((item) => (item.part === "value" || item.part === "dropdown") && item.spec.label === label)!; return found as any; };
  const size = row(["a1", "a2"], "Size").spec;
  assert.equal(size.shownText(size.value), "Mixed");
  assert.equal(size.onCommit(14), true);
  assert.equal(size.onCommit(500), false);
  assert.deepEqual([(note("a1") as any).size, (note("a2") as any).size, (note("a2") as any).angle], [14, 14, 90]);
  row(["a1"], "Line 2").spec.onCommit("zwei");
  assert.equal((note("a1") as any).text, "one\nzwei");
  row(["a1"], "X held to").spec.onChange("frame");
  assert.ok("frame" in (note("a1") as any).at.x);
  row(["a1"], "Y").spec.onCommit(25);
  assert.deepEqual((note("a1") as any).at.y, { frame: 0.25 });

  const line = shown("a3", "a4").rows.find((item) => item.part === "lineStyle")!;
  assert.ok(line.part === "lineStyle");
  line.spec.onChange({ ...line.spec.style, width: 3 });
  assert.deepEqual([(note("a3") as any).style, (note("a4") as any).style], [{ ...style, width: 3, end: "filled" }, { ...style, width: 3, dash: "dashed" }]);
  row(["a3", "a4"], "Kind").spec.onChange("arrow");
  assert.deepEqual([note("a4").kind, (note("a4") as any).style.end], ["arrow", "filled"]);
});

test("a plot's areas are selected together in its parts list and removed in one call (OPEN-334)", async () => {
  const { doc, plotId } = await plotDocument(null);
  const edge = { kind: "value", axis: "y", value: 0 } as const;
  doc.project.plots[0].areas = ["r1", "r2", "r3"].map((id, index) => newArea(id, { kind: "value", axis: "y", value: index + 1 }, edge));
  const chosen: unknown[] = [], removed: unknown[] = [];
  const watched = new Inspector({ setAttribute() {}, addEventListener() {}, scrollTop: 0, querySelector: () => null } as unknown as HTMLElement,
    new Proxy(host, { get: (target, name) => (name === "choosePart" ? (_id: string, part: unknown) => chosen.push(part)
      : name === "removeAreas" ? (_id: string, ids: string[]) => removed.push(ids) : Reflect.get(target, name)) }));
  const list = () => {
    const row = watched.parts(doc).sections.flatMap((section) => section.rows).find((item) => item.id === "parts");
    assert.ok(row && row.part === "list" && row.spec.selection);
    return row.spec.selection;
  };
  doc.plotPart = { plotId, part: { kind: "shade", area: "r1" } };
  assert.deepEqual(list().ids, ["Area 1"]);
  list().select(["Area 1", "Area 2", "Area 3"], "Area 3");
  assert.deepEqual(chosen.pop(), { kind: "shade", area: "r3", areas: ["r1", "r2", "r3"] });
  doc.plotPart = { plotId, part: { kind: "shade", area: "r3", areas: ["r1", "r2", "r3"] } };
  assert.deepEqual(partsProblems(watched.parts(doc)), []);
  assert.deepEqual([list().ids, list().current], [["Area 1", "Area 2", "Area 3"], "Area 3"]);
  list().remove!(list().ids);
  assert.deepEqual(removed, [["r1", "r2", "r3"]], "every selected area goes in one call");
  list().select(["Legend", "Area 1"], "Legend");
  assert.deepEqual(chosen.pop(), { kind: "legend" }, "a selection of mixed parts chooses the line clicked alone");
});
