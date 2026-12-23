// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The parameters of the Threshold step and of the mask steps after it, in the inspector's step section (GUIDELINES-SHELL
// section 4: grouped by subject, actions first, readouts above settings, the detail of a value in its tooltip). The
// Threshold step's thresholds are phases (phases.ts), each named and drawn in its own colour, so that a primary and a
// secondary phase can be measured side by side.
// - Threshold step: Add (a phase) and Remove (and Pick, on a colour image). A grey image shows its histogram with each phase's
//   range as a band in the phase's colour. Then the phases as a list, how many pixels lie in no phase and in more than
//   one, and Show as (each phase in its colour, B&W or Over/Under, as ImageJ's threshold dialog). The current phase
//   follows under its own heading: its masked pixels, name, colour and method; on a grey image the range slider, which
//   shows the range an automatic method found and takes over as Manual when dragged, and Dark background for the
//   automatic methods; on a colour image the shell's colour picker, the tolerance and the ranges that follow.
// - Mask step: its operation, its iterations when it repeats, and the phases it acts on: every phase's mask separately,
//   or one phase's.
import { numberText } from "forge-shell/app/formats";
import { hsbToRgb, labToRgb, rgbToHex } from "forge-shell/app/colour-models";
import { EYEDROPPER_SIZES, eyedropperSizeLabel } from "forge-shell/app/eyedropper";
import type { GraphBand, GraphData } from "forge-shell/app/graph";
import type { GroupPart, RowPart } from "forge-shell/app/parts";
import {
  COMPONENT_NAMES, MASK_COLOURS, COLOUR_MODELS, THRESHOLD_METHODS, MODEL_LIMITS, formatMeasure, histogram, imagePixels, maxValue, phaseNameProblem, rangesAround, MASK_OPERATION_KINDS, MAX_ITERATIONS, MAX_COUNT, REPEATED_OPERATIONS, type ColourModel3, type MaskColour, type MaskDisplay, type MaskOperation, type MaskOperationKind, type MaskStep, type ObjectKind, type Phase, type Range, type Raster, type Threshold, type ThresholdMethod,
} from "../engine";
import type { MaskState } from "./plot-document";
import { OPERATION_LABELS, OPERATION_TIPS, THRESHOLD_METHOD_LABELS } from "./step-wording";
import { MASK_COLOUR_LABELS } from "./settings-view";
import { buttonRow, checkRow, numberValueRow, rangeRow, readRow, renameRow, selectRow, type Action } from "./fields";

// =====================================================================================================================
// WORDING                                                                                @anchor threshold-view.wording
// =====================================================================================================================

export type ThresholdChoice = "none" | "manual" | ThresholdMethod | "colour";
export const THRESHOLD_LABELS: Record<ThresholdChoice, string> = { none: "None", manual: "Manual", ...THRESHOLD_METHOD_LABELS, colour: "Colour" };
export const MODEL_LABELS: Record<ColourModel3, string> = { rgb: "RGB", hsb: "HSB", lab: "CIELAB" };
const MODEL_TIPS: Record<ColourModel3, string> = {
  rgb: "Red, green and blue, 0 to 255 each.",
  hsb: "Hue 0 to 360°, saturation and brightness 0 to 100%. A hue range with its low end above its high end wraps through red (0°).",
  lab: "CIELAB with the D65 white: lightness L* 0 to 100, a* green to red and b* blue to yellow, about −128 to 127.",
};
/** The eyedropper's tolerance, ± percent of each component's span, and the side of the square it averages. Session only. */
export const picker = { tolerance: 10, size: 3 };
export const OBJECT_LABELS: Record<ObjectKind, string> = { light: "Light objects", dark: "Dark objects" };
const METHOD_TIPS: Record<ThresholdMethod, string> = {
  otsu: "Otsu: the split with the largest variance between background and objects.",
  mean: "Mean: the split at the mean grey value of the image.",
  li: "Li: the split of minimum cross-entropy, found by iteration.",
  isodata: "IsoData: the split halfway between the means of the two sides, found by iteration.",
  percentile: "Percentile: the split with half of the pixels on each side.",
  triangle: "Triangle: the value farthest below a line from the histogram's peak to the end of its longer tail. Suits one peak and a faint tail.",
  intermodes: "Intermodes: the histogram smoothed until it has two peaks; the split halfway between them.",
  minimum: "Minimum: the histogram smoothed until it has two peaks; the split at the valley between them.",
  moments: "Moments: the split that keeps the image's first three moments in a two-level image.",
  maxentropy: "MaxEntropy: the split with the largest total entropy of the two sides.",
  yen: "Yen: the split with the largest correlation criterion of the two sides.",
  ijisodata: "IJ IsoData: ImageJ's Default method, IsoData without the values 0 and the maximum.",
  huang: "Huang: the split of least fuzzy entropy, each value belonging to its side by its distance from the side's mean.",
  minerror: "MinError: the crossing of two normal curves fitted to the two sides, found by iteration. Suits two peaks of different widths.",
  renyientropy: "RenyiEntropy: the splits of greatest Rényi entropy at three orders, weighted together.",
  shanbhag: "Shanbhag: the split where the fuzzy information of the two sides is most nearly equal.",
};

/** A mask operation in a few words: `Erode`, `Open × 2`, `Fill holes`. */
export const operationText = (operation: MaskOperation): string => `${OPERATION_LABELS[operation.kind]}${operation.iterations > 1 ? ` × ${operation.iterations}` : ""}${(operation.count ?? 1) > 1 ? `, count ${operation.count}` : ""}`;

/** A threshold in a few words: `Otsu, light objects`, `Manual 40 to 200`, `None`, with its mask operations after a semicolon; `write` writes each number (plain in the Terminal). */
export function thresholdSummary(threshold: Threshold | null, write: (value: number) => string = String): string {
  if (!threshold) return "None";
  const base = threshold.mode === "manual" ? `Manual ${write(threshold.low)} to ${write(threshold.high)}`
    : threshold.mode === "colour" ? `${MODEL_LABELS[threshold.model]} ${threshold.ranges.map((range) => `${write(range[0])}–${write(range[1])}`).join(", ")}`
    : `${THRESHOLD_LABELS[threshold.mode]}, ${OBJECT_LABELS[threshold.objects].toLowerCase()}`;
  return threshold.operations?.length ? `${base}; ${threshold.operations.map(operationText).join(", ").toLowerCase()}` : base;
}

/** The threshold a choice starts from: an automatic method keeps the object kind, a manual range starts from the current one. */
export function startThreshold(choice: ThresholdChoice, current: Threshold | null, mask: MaskState | null, M: number): Threshold | null {
  if (choice === "none") return null;
  // The mask operations stay when the range changes how it is set.
  const operations = current?.operations?.length ? { operations: current.operations.map((operation) => ({ ...operation })) } : {};
  if (choice === "manual") return { ...(mask?.result ? { mode: "manual", low: mask.result.low, high: Math.min(M, mask.result.high) } : { mode: "manual", low: Math.round(M / 2), high: M }), ...operations } as Threshold;
  if (choice === "colour") return { mode: "colour", model: current?.mode === "colour" ? current.model : "hsb", ranges: (current?.mode === "colour" ? current.ranges : MODEL_LIMITS.hsb).map((range) => [...range]) as [Range, Range, Range], ...operations };
  return { mode: choice, objects: current && "objects" in current ? current.objects : "light", ...operations };
}

// =====================================================================================================================
// THE THRESHOLD SECTION                                                    @anchor threshold-view.the-threshold-section
// =====================================================================================================================

export const DISPLAY_LABELS: Record<MaskDisplay, string> = { colours: "Colours", bw: "B&W", overUnder: "Over/Under" };
const DISPLAY_TIPS: Record<MaskDisplay, string> = {
  colours: "Each phase drawn over the image in its colour.",
  bw: "The current phase black on white, the rest hidden.",
  overUnder: "The current phase's range shows the image; values below it blue, above it green.",
};

export interface ThresholdViewOptions {
  phases: readonly Phase[];
  current: Phase | null;
  /** The result of the steps; null while the image cannot be shown. */
  working: Raster | null;
  /** The current phase's mask, every phase's mask (for the masked pixels and the histogram bands), and the coverage. */
  mask: MaskState | null;
  maskOf(phase: Phase): MaskState | null;
  coverage: { overlap: number; unassigned: number; pixels: number } | null;
  display: MaskDisplay;
  /** The data colour the histogram's bars take (the first of the data palette). */
  colour: string;
  addPhase(): void;
  removePhase(id: string): void;
  selectPhase(id: string): void;
  renamePhase(id: string, name: string): void;
  setColour(id: string, colour: MaskColour): void;
  setDisplay(mode: MaskDisplay): void;
  /** The current phase's threshold: set (one undo step), or drawn live while a slider moves and recorded on release. */
  set(next: Threshold): void;
  beginPreview(): string;
  preview(next: Threshold): void;
  endPreview(before: string): void;
  /** The eyedropper, a colour chosen in the picker ± a tolerance, and the side of the square it averages. */
  pickColour(): void;
  pickFrom(rgb: [number, number, number], tolerance: number): void;
  setPickSize(size: number): void;
  report(message: string): void;
}

const percent = (count: number, total: number) => numberText(`${total ? (Math.round((count / total) * 1000) / 10).toFixed(1) : "0.0"}%`);

/** The Threshold step's rows, and its current phase as a group under the phase's name. */
export function thresholdRows(options: ThresholdViewOptions): { rows: RowPart[]; groups: GroupPart[] } {
  const { phases, current, working, coverage } = options;
  const colourImage = !!working && working.channels === 3;
  const add: Action = { label: "Add", disabled: !working, tip: "Add a threshold as a new phase, in its own colour, starting from the image's threshold method.", onClick: () => options.addPhase() };
  const remove: Action = { label: "Remove", disabled: !current, tip: "Remove the current phase and its mask.", onClick: () => { if (current) options.removePhase(current.id); } };
  const pick: Action = { label: "Pick", disabled: !working, tip: "Click the image to keep the colours near the one under the pointer, in the current phase (or a new one).", onClick: () => options.pickColour() };
  const rows: RowPart[] = [buttonRow(colourImage ? [add, pick, remove] : [add, remove])];
  if (working && !colourImage) {
    rows.push({ id: "histogram", part: "graph", data: histogramGraph(working, options.colour), bands: bands(options) });
  }
  if (!phases.length) {
    rows.push(readRow("Phases", "None", colourImage ? "Add a phase, or pick a colour on the image." : "Add a phase to keep the pixels in a range of grey values."));
    return { rows, groups: [] };
  }
  rows.push({
    id: "phases", part: "list",
    spec: {
      label: "Phases", noun: "phases",
      items: phases.map((phase) => ({ id: phase.id, name: phase.name, selected: phase.id === current?.id, select: () => options.selectPhase(phase.id) })),
    },
  });
  if (coverage) {
    rows.push(readRow("In no phase", percent(coverage.unassigned, coverage.pixels), `${numberText(coverage.unassigned)} of ${numberText(coverage.pixels)} px lie in no phase.`));
    if (coverage.overlap) rows.push(readRow("In two or more", percent(coverage.overlap, coverage.pixels), `${numberText(coverage.overlap)} px lie in more than one phase and are counted in each, so the phases' fractions add up to more than 100%.`));
  }
  rows.push(selectRow<MaskDisplay>("Show as", (["colours", "bw", "overUnder"] as const).map((mode) => [mode, DISPLAY_LABELS[mode]]), options.display, options.setDisplay, { tip: `${DISPLAY_TIPS[options.display]} Display only.` }));
  return { rows, groups: current ? [{ key: "phase", title: current.name, rows: phaseRows(current, options) }] : [] };
}

/** The current phase's rows: readouts, then name, colour, method, and its range or colour. */
function phaseRows(phase: Phase, options: ThresholdViewOptions): RowPart[] {
  const { working, mask } = options;
  const threshold = phase.threshold;
  const rows: RowPart[] = [];
  const total = working ? imagePixels(working) : 0;
  if (mask?.result) {
    rows.push(readRow("Masked", `${percent(mask.result.count, total)}`, `${numberText(mask.result.count)} of ${numberText(total)} px; region measurements come with the results table.`));
    if (mask.result.t !== null) rows.push(readRow("Split", numberText(mask.result.t), "The grey value the method found; the range keeps one side of it."));
  } else if (mask?.problem) {
    rows.push(readRow("Masked", "None", mask.problem));
  }
  rows.push(renameRow("Name", {
    current: () => phase.name, label: "Phase name",
    validate: (text) => phaseNameProblem(text, options.phases.filter((other) => other.id !== phase.id)),
    apply: (text) => options.renamePhase(phase.id, text.trim()), onError: options.report,
  }, "The phase's name, as results rows show it. Click to change it."));
  // B&W and Over/Under draw the image in fixed colours, so a phase's colour shows only with Show as Colours.
  const shown = options.display === "colours";
  rows.push(selectRow("Colour", Object.entries(MASK_COLOUR_LABELS) as [MaskColour, string][], phase.colour, (colour) => options.setColour(phase.id, colour), {
    disabled: !shown, tip: shown ? "The colour this phase is drawn in; display only." : `Not used while Show as is ${DISPLAY_LABELS[options.display]}; set Show as to Colours to draw each phase in its colour.`,
  }));
  if (threshold.mode === "colour") return [...rows, ...colourPhaseRows(threshold, options)];
  if (!working || working.channels !== 1) return rows;

  const M = maxValue(working.bitDepth);
  const methods = (["manual", ...THRESHOLD_METHODS] as const).map((value): [ThresholdChoice, string] => [value, THRESHOLD_LABELS[value]]);
  rows.push(selectRow("Method", methods, threshold.mode as ThresholdChoice, (choice) => options.set(startThreshold(choice, threshold, mask, M)!), {
    tip: threshold.mode === "manual" ? "Manual: the range set by the slider. Or let a method find the split." : METHOD_TIPS[threshold.mode],
  }));
  // The range in effect: the manual one, or the one the method found. Dragging it makes the range manual.
  const range: [number, number] = threshold.mode === "manual" ? [threshold.low, threshold.high] : mask?.result ? [mask.result.low, mask.result.high] : [0, M];
  let before = "";
  const operations = threshold.operations?.length ? { operations: threshold.operations } : {};
  rows.push(rangeRow({
    label: "Range", value: range, min: 0, max: M, step: 1, format: (v) => String(Math.round(v)), reset: [0, M],
    undo: { begin: () => { before = options.beginPreview(); }, end: () => options.endPreview(before) },
    onChange: ([low, high]) => options.preview({ mode: "manual", low: Math.round(low), high: Math.round(high), ...operations }),
    tip: "The grey values kept, both ends included. Drag an end, or focus it and use the arrow keys or the wheel; the method becomes Manual.",
  }));
  if (threshold.mode !== "manual") {
    rows.push(checkRow("Dark background", threshold.objects === "light", (on) => options.set({ ...threshold, objects: on ? "light" : "dark" }),
      { tip: "On: the objects are lighter than the background, so the values above the split are kept. Off: the split and the values below it." }));
  }
  return rows;
}

/** A colour phase: model, the shell's colour picker (no target), the tolerance and pick size, then the ranges as readouts. */
function colourPhaseRows(colour: Extract<Threshold, { mode: "colour" }>, options: ThresholdViewOptions): RowPart[] {
  const rows: RowPart[] = [selectRow("Model", COLOUR_MODELS.map((value): [ColourModel3, string] => [value, MODEL_LABELS[value]]), colour.model, (next) => {
    options.set(colour.pick ? { ...colour, model: next, ranges: rangesAround(next, colour.pick.rgb, colour.pick.tolerance) } : { ...colour, model: next, ranges: MODEL_LIMITS[next].map((range) => [...range]) as [Range, Range, Range] });
  }, { tip: MODEL_TIPS[colour.model] })];
  const tolerance = colour.pick?.tolerance ?? picker.tolerance;
  const shown = colour.pick?.rgb ?? rangesCentre(colour.model, colour.ranges);
  rows.push({
    part: "colour",
    spec: {
      value: shown ? rgbToHex({ r: shown[0], g: shown[1], b: shown[2] }) : { h: 0, s: 0, b: 0.5 }, target: null, tolerance: null, samples: [], models: ["hex", "rgb"], disabled: false,
      label: "Phase colour range", onChange: () => undefined, onCommit: (chosen) => options.pickFrom([chosen.rgb.r, chosen.rgb.g, chosen.rgb.b], tolerance),
    },
  });
  rows.push(numberValueRow("Tolerance", tolerance, "%", (next) => (next >= 0 && next <= 100 ? null : "Enter a percentage from 0 to 100."),
    (next) => { picker.tolerance = next; if (shown) options.pickFrom(shown, next); }, options.report, "How far each component may lie from the colour, in percent of its span. Click to change it."));
  rows.push(selectRow("Pick size", EYEDROPPER_SIZES.map((size): [string, string] => [String(size), eyedropperSizeLabel(size)]), String(picker.size), (size) => options.setPickSize(Number(size)),
    { tip: "The square the eyedropper averages; the keys 1, 3 and 5 change it while picking." }));
  COMPONENT_NAMES[colour.model].forEach((name, k) => {
    const [min, max] = MODEL_LIMITS[colour.model][k];
    rows.push(readRow(name, rangeText(colour.ranges[k]),
      `The ${name.replace(/ \(.*\)/, "").toLowerCase()} values kept, both ends included, of ${min} to ${max}.${colour.model === "hsb" && k === 0 && colour.ranges[k][0] > colour.ranges[k][1] ? " The range wraps through 0°." : ""} Type exact ranges with threshold colour in Terminal.`));
  });
  return rows;
}

// =====================================================================================================================
// THE HISTOGRAM WITH THE PHASE'S BAND                                     @anchor threshold-view.the-histogram-with-the
// =====================================================================================================================

const BINS = 256;

/** The grey histogram of the result as 256 bars (x = a bar's start, `xEnd` its end), in the data colour. Counts and grey values carry no unit, so the side labels stay short and the plot wide. */
function histogramGraph(working: Raster, colour: string): GraphData {
  const M = maxValue(working.bitDepth), counts = histogram(working), width = (M + 1) / BINS;
  const bins = new Array<number>(BINS).fill(0);
  for (let v = 0; v <= M; v++) bins[Math.floor((v * BINS) / (M + 1))] += counts[v];
  return {
    title: "Histogram", plain: true, x: { lo: 0, hi: M + 1, unit: "", name: "grey value" },
    traces: [{ name: "Count", unit: "", colour, x: bins.map((_, k) => k * width), xEnd: bins.map((_, k) => (k + 1) * width), y: bins }],
  };
}

/** The bands across the range each grey phase keeps, in its mask's colour: the one the Range slider sets or the one the method found. The current phase is last, so it draws on top. */
export function bands(options: Pick<ThresholdViewOptions, "phases" | "current" | "maskOf">): GraphBand[] {
  const found: GraphBand[] = [];
  for (const phase of options.phases) {
    const result = phase.threshold.mode === "colour" ? null : options.maskOf(phase)?.result;
    if (!result || !(result.low < result.high + 1)) continue;
    // Opaque: the shell sets the strength of a band (16 %, the current one 40 %), so the mask colour's own alpha is left off.
    found.push({ lo: result.low, hi: result.high + 1, colour: MASK_COLOURS[phase.colour].slice(0, 7), current: phase.id === options.current?.id });
  }
  return [...found.filter((item) => !item.current), ...found.filter((item) => item.current)];
}

// =====================================================================================================================
// A MASK STEP                                                                        @anchor threshold-view.a-mask-step
// =====================================================================================================================

/** A mask step's parameters: its operation, its iterations when it repeats, and the phase it acts on (or every phase). */
export function maskRows(step: MaskStep, phases: readonly Phase[], change: (patch: Partial<MaskStep>) => void, report: (message: string) => void): RowPart[] {
  const rows: RowPart[] = [selectRow<MaskOperationKind>("Operation", MASK_OPERATION_KINDS.map((kind) => [kind, OPERATION_LABELS[kind]]), step.operation, (kind) => change({ operation: kind }), { tip: OPERATION_TIPS[step.operation] })];
  if (REPEATED_OPERATIONS.includes(step.operation)) {
    const whole = (most: number) => (next: number) => (Number.isInteger(next) && next >= 1 && next <= most ? null : `Enter a whole number from 1 to ${most}.`);
    rows.push(numberValueRow("Iterations", step.iterations, null, whole(MAX_ITERATIONS), (next) => change({ iterations: next }), report, "How many times the operation repeats. Click to change it."));
    rows.push(numberValueRow("Count", step.count ?? 1, null, whole(MAX_COUNT), (next) => change({ count: next === 1 ? undefined : next }), report,
      "How many of the 8 neighbours must differ for a pixel to change: 1 (default) changes every edge pixel, higher counts only corners and specks. Click to change it."));
  }
  // A phase the step names that is gone stays listed, so the choice shows what the step holds.
  const choices: [string, string][] = [["", "Every phase"], ...phases.map((phase): [string, string] => [phase.id, phase.name])];
  if (step.phase !== undefined && !phases.some((phase) => phase.id === step.phase)) choices.push([step.phase, "A removed phase"]);
  rows.push(selectRow<string>("Acts on", choices, step.phase ?? "", (id) => change({ phase: id || undefined }), { tip: "Every phase's mask, each on its own, so phases never mix; or only one phase's mask." }));
  return rows;
}

// =====================================================================================================================
// COLOUR HELPERS                                                                  @anchor threshold-view.colour-helpers
// =====================================================================================================================

/** A range as a readout: `244 to 316`, in at most two decimals; a wrapped hue range reads through 0°. */
const rangeText = ([low, high]: Range) => `${numberText(formatMeasure(Math.round(low * 100) / 100))} to ${numberText(formatMeasure(Math.round(high * 100) / 100))}`;

/** The colour at the middle of a threshold's three ranges, 0 to 255 per component; null when it lies outside sRGB. */
export function rangesCentre(model: ColourModel3, ranges: readonly Range[]): [number, number, number] | null {
  const mid = ranges.map(([low, high], k) => (model === "hsb" && k === 0 && low > high ? ((low + high + 360) / 2) % 360 : (low + high) / 2));
  const rgb = model === "rgb" ? { r: mid[0], g: mid[1], b: mid[2] }
    : model === "hsb" ? hsbToRgb({ h: mid[0], s: mid[1] / 100, b: mid[2] / 100 })
    : labToRgb({ l: mid[0], a: mid[1], b: mid[2] });
  return rgb ? [rgb.r, rgb.g, rgb.b] : null;
}

