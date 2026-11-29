// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Fitting (2026-11-19), in the inspector under each series, as an image's steps are: a list of the series' fits, each
// drawn or not, with Add fit and Remove, and the current fit's Model (its kind, order or window, a custom formula,
// weights, x range and starting values), Line (colour, width and dash), Label (its equation as mathematics or plain
// text, R², corner and backing) and Results (each parameter with its standard error and 95% interval, R², adjusted R²,
// SSE, RMSE and the points, with Copy and the residual plot). A fit belongs to its series and is computed from the
// series' cells on every change, so what is shown is always the fit as it is now. It replaces the Fits pane of
// 2026-11-18, which stood beside Results.
import { createFieldRow } from "forge-shell/app/controls";
import { createPartLine, createPartList } from "forge-shell/app/properties";
import { createDataColourControl } from "forge-shell/app/data-colour";
import { showContextMenu, type MenuEntry } from "forge-shell/app/context-menu";
import type { RowPart, SectionPart } from "forge-shell/app/parts";
import { setTip } from "forge-shell/app/tips";
import type { ConsoleRow } from "forge-shell/app/terminal";
import {
  DASH_NAMES, FIT_FORMATS, FIT_GROUPS, FIT_LABEL_BACKS, FIT_LABEL_PLACES, FIT_NAMES, FIT_WEIGHT_NAMES, FIT_WEIGHTS, FIT_WINDOWS, LINE_DASHES,
  DEFAULT_EXPRESSION, fitNumber, fitParameterNames, hasOrder, isSmoothing, refit, resolvePlot,
  seriesColour, type DrawnSeries, type FitFormat, type FitKind, type FitLabelBack, type FitLabelPlace, type FitResult, type FitWeights, type LineDash, type PlotSeries, type PlotSources, type ProjectPlot, type SeriesFit,
} from "../engine";
import { buttonRow, checkRow, emptyNote, ownRow, readRow, selectRow, textValueRow } from "./fields";

// MARK: wording

/** One fit of the document: its plot, its series (and the series' number on the plot), the fit, its number among the series' fits, and the fit as computed now. */
export interface FitEntry { plot: ProjectPlot; series: PlotSeries; number: number; fit: SeriesFit; fitNumber: number; result: FitResult | string }

/** Every fit of the plots, in plot, series and list order: regressions only, as a smoothing has no parameters or statistics. */
export function documentFits(plots: readonly ProjectPlot[], sources: PlotSources): FitEntry[] {
  const out: FitEntry[] = [];
  for (const plot of plots) {
    if (!plot.series.some((series) => series.fits.some((fit) => !isSmoothing(fit.kind)))) continue;
    const resolved = resolvePlot(plot, sources);
    plot.series.forEach((series, index) => {
      const drawn = resolved.drawn.find((item) => item.series === series);
      const problem = resolved.problems.find((item) => item.series === series)?.reason ?? "The series cannot be drawn.";
      series.fits.forEach((fit, at) => {
        if (isSmoothing(fit.kind)) return;
        out.push({ plot, series, number: index + 1, fit, fitNumber: at + 1, result: drawn?.fits.find((item) => item.fit === fit)?.result ?? problem });
      });
    });
  }
  return out;
}

/** A fit's name: its plot and series, and its number when the series has more than one. */
export const fitName = (entry: FitEntry): string => `${entry.plot.name}, series ${entry.number}${entry.series.fits.length > 1 ? `, fit ${entry.fitNumber}` : ""}`;
/** A fit's model, with its order, peaks or window. */
export function modelName(fit: SeriesFit): string {
  if (fit.kind === "polynomial") return `Polynomial, order ${fit.order}`;
  if (fit.kind === "gaussians") return `${fit.order} Gaussian peaks`;
  if (isSmoothing(fit.kind)) return `${FIT_NAMES[fit.kind]}, ${fit.window} points`;
  return FIT_NAMES[fit.kind];
}
/** Whether a fit stands: Fitted, Did not converge, or why it cannot be made. */
export function fitStatus(result: FitResult | string): string {
  if (typeof result === "string") return result;
  return result.converged === false ? "Did not converge" : "Fitted";
}
const number = (value: number | null | undefined) => (value === null || value === undefined || !Number.isFinite(value) ? "—" : fitNumber(value));
const r2Text = (value: number | null | undefined) => (value === null || value === undefined ? "—" : value.toFixed(4));
const rangeText = (fit: SeriesFit) => (fit.from == null && fit.to == null ? "All points" : `${fit.from == null ? "the first x" : fitNumber(fit.from)} to ${fit.to == null ? "the last x" : fitNumber(fit.to)}`);

/** A fit's parameters and statistics as the Terminal lists them (`fit info`). */
export function fitInfoLines(entry: FitEntry): (string | ConsoleRow)[] {
  const row = (label: string, comment: string): ConsoleRow => ({ type: "entry" as const, label, comment });
  const lines: (string | ConsoleRow)[] = [row("Model", modelName(entry.fit))];
  if (typeof entry.result === "string") return [...lines, row("Fit", entry.result)];
  const { parameters = [], statistics } = entry.result;
  if (entry.result.equation) lines.push(row("Equation", entry.result.equation));
  for (const parameter of parameters) {
    lines.push(row(parameter.name, parameter.fixed ? `${number(parameter.value)} (fixed)`
      : `${number(parameter.value)} ± ${number(parameter.se)}, 95% from ${number(parameter.low)} to ${number(parameter.high)}`));
  }
  if (statistics) {
    lines.push(row("R²", r2Text(statistics.r2)), row("Adjusted R²", r2Text(statistics.adjR2)), row("SSE", number(statistics.sse)), row("RMSE", number(statistics.rmse)),
      row("Points", `${statistics.n}, ${statistics.dof} degrees of freedom`));
  }
  lines.push(row("Weights", FIT_WEIGHT_NAMES[entry.fit.weights ?? "none"]), row("X range", rangeText(entry.fit)));
  if (entry.result.note) lines.push(row("Note", entry.result.note));
  return lines;
}

/** A fit's table as tab-separated text, for Copy: its parameters, then its statistics. */
export function fitTableText(name: string, fit: SeriesFit, result: FitResult | string): string {
  const lines = [`${name}\t${modelName(fit)}`];
  if (typeof result === "string") return [...lines, result].join("\n");
  if (result.equation) lines.push(result.equation);
  if (result.parameters?.length) {
    lines.push(["Parameter", "Value", "Standard error", "95% low", "95% high"].join("\t"));
    for (const p of result.parameters) lines.push([p.name, p.value, p.se ?? "", p.low ?? "", p.high ?? ""].join("\t"));
  }
  const s = result.statistics;
  if (s) lines.push(`R²\t${s.r2}`, `Adjusted R²\t${s.adjR2}`, `SSE\t${s.sse}`, `RMSE\t${s.rmse}`, `Points\t${s.n}`, `Degrees of freedom\t${s.dof}`);
  return lines.join("\n");
}

/** The Add fit menu: a submenu per group of models (Smoothing, Basic, … Custom), as Add step's. */
export function addFitMenu(add: (kind: FitKind) => void): MenuEntry[] {
  return FIT_GROUPS.map(([group, kinds]) => ({ label: group, items: kinds.map((kind) => ({ label: FIT_NAMES[kind], action: () => add(kind) })) }));
}

// MARK: the current fit

// The fit each series shows in full, by series id, for the session: the one last chosen, added, or else the first.
const current = new Map<string, string>();
export function chooseFit(seriesId: string, fitId: string): void { current.set(seriesId, fitId); }
export function currentFit(series: PlotSeries): SeriesFit | null {
  return series.fits.find((fit) => fit.id === current.get(series.id)) ?? series.fits[0] ?? null;
}

// MARK: the inspector

export interface FittingHost {
  /** Change the plot as one undoable edit. */
  editPlot(change: (plot: ProjectPlot) => void): void;
  /** Change the shown series as one undoable edit (set by renderFitting). */
  editSeries(change: (series: PlotSeries) => void): void;
  /** Add a fit of a kind to a series and make it current. */
  addFit(seriesId: string, kind: FitKind): void;
  report(text: string, kind: "info" | "error"): void;
  copy(text: string, what: string): void;
  /** The colour the shown series is drawn in now, and its plot and number, for names (set by renderFitting). */
  seriesColour: string;
  name: string;
  /** The data palette chosen in Settings, and the colours the plot already uses (set by renderFitting). */
  dataPalette: string;
  usedColours: readonly string[];
}

/** Whole-point line widths a fit offers, besides following its series. */
const FIT_WIDTHS: readonly number[] = [0.5, 0.75, 1, 1.5, 2, 2.5, 3];
const SERIES = "series";

/** What a fit's line in its series' list does: choose the fit, mark it on the plot, open its menu. */
export interface FitLine { select(): void; hover(on: boolean): void; menu(): MenuEntry[] }

/** The host for one series' fits: its name, colour and edits filled in from the plot. */
function seriesHost(given: FittingHost, plot: ProjectPlot, series: PlotSeries): FittingHost {
  return {
    ...given, name: `${plot.name}, series ${plot.series.indexOf(series) + 1}`, seriesColour: seriesColour(plot, series), usedColours: plotColours(plot),
    editSeries: (change) => given.editPlot((target) => { const found = target.series.find((item) => item.id === series.id); if (found) change(found); }),
  };
}

/**
 * A series' Fitting group rows: Add fit, then its fits as part lines; a line, or the fit's curve on the plot, chooses
 * the fit, whose Properties hold its model, line, label and results. Show and Hide are in the line's menu.
 */
export function seriesFitRows(given: FittingHost, plot: ProjectPlot, series: PlotSeries, lineOf: (fit: SeriesFit) => FitLine, drawn: readonly DrawnSeries[]): RowPart[] {
  const host = seriesHost(given, plot, series);
  const fits = drawn.find((item) => item.series === series)?.fits ?? null;
  const rows: RowPart[] = [buttonRow([{ label: "Add fit", tip: "Fit a model to the series' points, or smooth them; a series may have several fits.", onClick: (button) => {
    const rect = button()?.getBoundingClientRect();
    if (rect) showContextMenu(rect.left, rect.bottom + 2, addFitMenu((kind) => host.addFit(series.id, kind)), rect.top);
  } }], "full")];
  if (!series.fits.length) return [...rows, emptyNote("No fits")];
  const lines = series.fits.map((fit, index) => {
    const result = fits?.find((item) => item.fit === fit)?.result ?? null;
    return `${index + 1}. ${modelName(fit)}|${result === null ? "" : typeof result === "string" ? "Not drawn" : result.r2 !== null ? `R² ${result.r2.toFixed(4)}` : ""}|${fit.enabled}`;
  });
  // app-owned: OPEN-098
  rows.push(ownRow("No list part (OPEN-098).", `fits ${lines.join(",")}`, () => createPartList("Fits", series.fits.map((fit, index) => {
    const result = fits?.find((item) => item.fit === fit)?.result ?? null;
    const actions = lineOf(fit);
    return createPartLine({
      name: `${index + 1}. ${modelName(fit)}`,
      detail: result === null ? "" : typeof result === "string" ? "Not drawn" : result.r2 !== null ? `R² ${result.r2.toFixed(4)}` : "",
      select: actions.select, hover: actions.hover,
      menu: () => [{ label: fit.enabled ? "Hide" : "Show", action: () => host.editSeries((target) => { const found = target.fits.find((item) => item.id === fit.id); if (found) found.enabled = !fit.enabled; }) }, ...actions.menu()],
    });
  }))));
  return rows;
}

/**
 * A fit's Properties rows: Remove, then Draw fit; and its Model, Line, Label and Results sections. `removed` chooses its
 * series after Remove.
 */
export function fitSections(given: FittingHost, plot: ProjectPlot, series: PlotSeries, chosen: SeriesFit, drawn: readonly DrawnSeries[], removed: () => void): { rows: RowPart[]; sections: SectionPart[] } {
  const host = seriesHost(given, plot, series);
  chooseFit(series.id, chosen.id);
  const rows: RowPart[] = [
    buttonRow([{ label: "Remove", tip: "Remove this fit; the data are unchanged.", onClick: () => { host.editSeries((target) => { target.fits = target.fits.filter((fit) => fit.id !== chosen.id); }); removed(); } }]),
    checkRow("Draw fit", chosen.enabled, (on) => host.editSeries((target) => { const found = target.fits.find((item) => item.id === chosen.id); if (found) found.enabled = on; }),
      { tip: "Draw this fit on the plot; clear it to hide the fit and its label." }),
  ];
  const result = drawn.find((item) => item.series === series)?.fits.find((item) => item.fit === chosen)?.result ?? "The series cannot be drawn.";
  const edit = (change: (fit: SeriesFit) => SeriesFit) => host.editSeries((target) => { target.fits = target.fits.map((fit) => (fit.id === chosen.id ? change(fit) : fit)); });
  const set = (patch: Partial<SeriesFit>) => edit((fit) => ({ ...fit, ...patch }));
  const sections: SectionPart[] = [...modelSections(host, chosen, result, set, edit)];
  sections.push({ key: "line", title: "Line", place: "properties", rows: lineRows(host, chosen, set) });
  if (!isSmoothing(chosen.kind)) sections.push({ key: "label", title: "Label", place: "properties", rows: labelRows(chosen, set) });
  // A section holds 24 rows at most: a long list of parameters (a sum of Gaussians) is a section of its own.
  const parameters = typeof result === "string" || isSmoothing(chosen.kind) ? [] : parameterRows(result);
  const apart = parameters.length > 12;
  sections.push({ key: "results", title: "Results", place: "properties", rows: resultsRows(host, chosen, result, set, apart ? [] : parameters) });
  if (apart) sections.push({ key: "parameters", title: "Parameters", place: "properties", rows: parameters });
  return { rows, sections };
}

/** The Model section, and with many parameters (a sum of Gaussians) a section each for their starting values and holds. */
function modelSections(host: FittingHost, fit: SeriesFit, result: FitResult | string, set: (patch: Partial<SeriesFit>) => void, edit: (change: (fit: SeriesFit) => SeriesFit) => void): SectionPart[] {
  const kinds = FIT_GROUPS.flatMap(([, items]) => items).map((kind) => [kind, FIT_NAMES[kind]] as const);
  const rows: RowPart[] = [selectRow<FitKind>("Model", kinds, fit.kind, (kind) => edit((current) => refit(current, kind)), { tip: "A smoothing follows the data; the other models are fitted to the points by least squares." })];
  const model = (): SectionPart[] => [{ key: "model", title: "Model", place: "properties", rows }];
  if (isSmoothing(fit.kind)) {
    rows.push(selectRow("Window", FIT_WINDOWS.map((value) => [String(value), `${value} points`] as const), String(fit.window), (next) => set({ window: Number(next) }), { tip: "How many points each smoothed point is taken from, centred on it; more smooths more." }));
  }
  if (hasOrder(fit.kind)) {
    const orders = fit.kind === "savitzky-golay" ? [1, 2, 3, 4] : [2, 3, 4, 5, 6];
    rows.push(selectRow(fit.kind === "gaussians" ? "Peaks" : "Order", orders.map((value) => [String(value), String(value)] as const), String(fit.order), (next) => set({ order: Number(next), start: undefined, fixed: undefined }),
      { tip: fit.kind === "polynomial" ? "The polynomial's highest power: 2 is a parabola." : fit.kind === "gaussians" ? "How many Gaussian peaks are fitted together, on one baseline." : "The power of the polynomial fitted in each window; 2 or 3 keeps peaks better than a moving average." }));
  }
  if (fit.kind === "custom") {
    const text = fit.expression ?? DEFAULT_EXPRESSION;
    rows.push(textRow(host, "Formula", `y = ${text}`, text, (next) => (next ? null : "Write a formula in x, such as a * exp(-b * x) + c."),
      (next) => set({ expression: next, start: undefined, fixed: undefined }),
      "A formula in x, this series' own: + − * / ^, brackets, pi, e and exp, ln, log, sqrt, abs, sin, cos, tan, asin, acos, atan, sinh, cosh, tanh. Every other name is a parameter to fit."));
  }
  if (isSmoothing(fit.kind)) return model();
  rows.push(selectRow<FitWeights>("Weights", FIT_WEIGHTS.map((value) => [value, FIT_WEIGHT_NAMES[value]] as const), fit.weights ?? "none", (next) => set({ weights: next === "none" ? undefined : next }),
    { tip: "How much each point counts: all alike, by 1/y as counts are (Poisson), or by 1/y² for an error that grows with y." }));
  const end = (label: "From x" | "To x", value: number | null | undefined, which: "from" | "to") => textRow(host, label, value == null ? (which === "from" ? "First point" : "Last point") : fitNumber(value), value == null ? "" : String(value),
    (text) => (!text || Number.isFinite(Number(text.replace("−", "-"))) ? null : `${label} takes a number, or nothing for the ${which === "from" ? "first" : "last"} point.`),
    (text) => set({ [which]: text ? Number(text.replace("−", "-")) : undefined }), "Fit only the points with x in this range; empty takes the data's end.");
  rows.push(end("From x", fit.from, "from"), end("To x", fit.to, "to"));
  // Each parameter's starting value (empty: the model's own guess from the data) and whether it is held there.
  const names = fitParameterNames(fit);
  const fitted = typeof result === "string" ? [] : result.parameters ?? [];
  const keep = (values: Record<string, number>) => { const kept = Object.fromEntries(Object.entries(values).filter(([name]) => names.includes(name))); return Object.keys(kept).length ? kept : undefined; };
  const starts: RowPart[] = [], holds: RowPart[] = [];
  for (const name of names) {
    const given = fit.fixed?.[name] ?? fit.start?.[name];
    starts.push(textRow(host, `Start ${name}`, given === undefined ? "Auto" : fitNumber(given), given === undefined ? "" : String(given),
      (text) => (!text || /^auto$/i.test(text) || Number.isFinite(Number(text.replace("−", "-"))) ? null : `The start of ${name} is a number, or empty for the model's guess.`),
      (text) => edit((current) => {
        const value = !text || /^auto$/i.test(text) ? null : Number(text.replace("−", "-"));
        const begun = { ...(current.start ?? {}) }, fixed = { ...(current.fixed ?? {}) };
        if (value === null) delete begun[name]; else begun[name] = value;
        if (name in fixed) { if (value === null) delete fixed[name]; else fixed[name] = value; }
        return { ...current, start: keep(begun), fixed: keep(fixed) };
      }), `Where the fit starts ${name} from; Auto takes the model's guess from the data. Type a value near the answer when a fit does not converge.`));
    holds.push(checkRow(`Hold ${name}`, typeof fit.fixed?.[name] === "number", (on) => edit((current) => {
      const fixed = { ...(current.fixed ?? {}) };
      if (on) fixed[name] = current.start?.[name] ?? fitted.find((item) => item.name === name)?.value ?? 1; else delete fixed[name];
      return { ...current, fixed: keep(fixed) };
    }), { tip: `Keep ${name} at its start value instead of fitting it.` }));
  }
  // A section holds 24 rows at most: with many parameters their starts and holds are sections of their own.
  if (names.length > 8) return [...model(), { key: "starts", title: "Start values", place: "properties", rows: starts }, { key: "holds", title: "Held parameters", place: "properties", rows: holds }];
  starts.forEach((start, index) => rows.push(start, holds[index]));
  return model();
}

/** An editable text row: its value shown, typed into on a click; `apply` gets the text, `check` refuses it with a reason. */
function textRow(host: FittingHost, label: string, shown: string, current: string, check: (text: string) => string | null, apply: (text: string) => void, tip: string): RowPart {
  return textValueRow(label, shown, check, apply, (message) => host.report(message, "error"), { tip, editText: current });
}

/**
 * A fit line's colour: the data colour menu (forge-shell data-colour) with Series colour as its Automatic, since a fit
 * follows its series, then the palette chosen in Settings by place, the colours the plot already uses, and Custom….
 */
function fitColourControl(host: FittingHost, current: string | null, onChange: (colour: string | null) => void): HTMLElement {
  return createDataColourControl({
    label: "Colour", palette: host.dataPalette, index: 0, count: 1, colour: current, used: host.usedColours, custom: true,
    automatic: { label: "Series colour", colour: host.seriesColour },
    onChange: (next) => { if (next !== current) onChange(next); },
  }).element;
}

/** The colours a plot's series and fits are given (not Automatic), offered again by the colour menus. */
export function plotColours(plot: ProjectPlot): string[] {
  return plot.series.flatMap((series) => [series.colour, ...series.fits.map((fit) => fit.colour)]).filter((colour): colour is string => !!colour);
}

function lineRows(host: FittingHost, fit: SeriesFit, set: (patch: Partial<SeriesFit>) => void): RowPart[] {
  return [
    dataColourRow("Colour", `The fit line's colour; Series colour follows its series (now ${host.seriesColour}).`, `${fit.colour} ${host.seriesColour} ${host.dataPalette}`, () => fitColourControl(host, fit.colour, (next) => set({ colour: next }))),
    selectRow("Width", [[SERIES, "Series width"] as const, ...FIT_WIDTHS.map((w) => [String(w), `${w} pt`] as const)], fit.lineWidth === null ? SERIES : String(fit.lineWidth), (next) => set({ lineWidth: next === SERIES ? null : Number(next) }), { tip: "The fit line's width in points; Series width follows its series." }),
    selectRow<LineDash>("Dash", LINE_DASHES.map((item) => [item, DASH_NAMES[item]] as const), fit.dash, (next) => set({ dash: next }), { tip: "Solid, or dashed so that the fit reads apart from the data's own line." }),
    checkRow("Show in legend", fit.legend, (on) => set({ legend: on }), { tip: "Give the fit a row of its own in the legend, under its series, drawn as its line." }),
  ];
}

/** A data colour menu as a row: the shell has no part for it, so the app draws the shell's menu in a row of its own. */
export function dataColourRow(label: string, tip: string, shown: string, control: () => HTMLElement): RowPart {
  // app-owned: OPEN-100
  return ownRow("No data-colour part (OPEN-100).", `colour ${shown}`, () => {
    const row = createFieldRow({ label, control: control(), width: "fill", disabled: false });
    setTip(row, tip);
    return row;
  });
}

function labelRows(fit: SeriesFit, set: (patch: Partial<SeriesFit>) => void): RowPart[] {
  const off = !fit.equation;
  return [
    checkRow("Show on plot", fit.equation, (on) => set({ equation: on }), { tip: "Write the fit's equation on the plot, in the fit line's colour." }),
    selectRow<FitFormat>("Format", (Object.keys(FIT_FORMATS) as FitFormat[]).map((item) => [item, FIT_FORMATS[item]] as const), fit.format, (next) => set({ format: next }),
      { disabled: off, tip: "Mathematics typesets the equation as LaTeX does (y = 0.5x²); Plain text writes it as a spreadsheet or program takes it (y = 0.5*x^2)." }),
    checkRow("Show R²", fit.stats, (on) => set({ stats: on }), { disabled: off, tip: "Write R² after the equation." }),
    selectRow<FitLabelPlace>("Place", (Object.keys(FIT_LABEL_PLACES) as FitLabelPlace[]).map((item) => [item, FIT_LABEL_PLACES[item]] as const), fit.place, (next) => set({ place: next }),
      { disabled: off, tip: "A corner of the plot area; Auto takes the top corner the legend leaves free. Labels in one corner stand one under another." }),
    selectRow<FitLabelBack>("Back", (Object.keys(FIT_LABEL_BACKS) as FitLabelBack[]).map((item) => [item, FIT_LABEL_BACKS[item]] as const), fit.back, (next) => set({ back: next }),
      { disabled: off, tip: "White backs the label with the paper, so it reads over the data; Transparent lets the data show through." }),
  ];
}

/** Each fitted parameter with its standard error; its 95% interval is in the tip. */
function parameterRows(result: FitResult): RowPart[] {
  return (result.parameters ?? []).map((p) => readRow(p.name, p.fixed ? `${number(p.value)} (held)` : `${number(p.value)} ± ${number(p.se)}`,
    p.fixed ? `${p.name} is held at ${number(p.value)}.` : `${p.name} = ${number(p.value)}, standard error ${number(p.se)}; 95% interval ${number(p.low)} to ${number(p.high)}.`));
}

function resultsRows(host: FittingHost, fit: SeriesFit, result: FitResult | string, set: (patch: Partial<SeriesFit>) => void, parameters: readonly RowPart[]): RowPart[] {
  const rows: RowPart[] = [buttonRow([{ label: "Copy", disabled: typeof result === "string" || isSmoothing(fit.kind), tip: "Copy the parameters and statistics as text, to paste into a spreadsheet.", onClick: () => host.copy(fitTableText(host.name, fit, result), "the fit's parameters and statistics") }])];
  if (typeof result === "string") return [...rows, readRow("Status", "Not drawn", result)];
  if (result.note) rows.push(readRow("Note", result.note, result.note));
  if (isSmoothing(fit.kind)) return [...rows, readRow("Points", String(result.count))];
  if (result.equation) rows.push(readRow("Equation", result.equation, result.equation));
  rows.push(...parameters);
  const s = result.statistics;
  if (s) {
    for (const [label, value, tip] of [
      ["R²", r2Text(s.r2), "The share of the data's variance the fit explains: 1 − SSE over the total sum of squares."],
      ["Adjusted R²", r2Text(s.adjR2), "R² allowing for the number of parameters fitted."],
      ["SSE", number(s.sse), "The sum of the squared residuals (weighted, with weights)."],
      ["RMSE", number(s.rmse), "The residuals' root mean square, over the degrees of freedom."],
      ["Points", `${s.n}, ${s.dof} free`, "The points fitted, and the degrees of freedom: points less the parameters fitted."],
    ] as const) rows.push(readRow(label, value, tip));
  }
  rows.push(checkRow("Plot residuals", fit.residuals, (on) => set({ residuals: on }), { tip: "Draw each point's residual, y less the fit, in a small plot under this one, against the same x." }));
  return rows;
}
