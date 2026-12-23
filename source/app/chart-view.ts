// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The Charts pane, drawn by the shell in its menu mode: the Options in its menu, the Histogram and the Profile as two graph
// sub-panes. The histogram is of the working image or of the selected region; the profile is along the selected line, or
// across the selected rectangle as a gel lane. The pane's graphs say what to select while they are empty.
import { dataColour } from "forge-shell/app/colour-palettes";
import { createCheckbox, createValueRow } from "forge-shell/app/controls";
import type { GraphData } from "forge-shell/app/graph";
import type { MenuPane, MenuPaneSpec, MenuRow } from "forge-shell/app/menu-pane";
import { numberText } from "forge-shell/app/formats";
import {
  formatMeasure, histogramOf, isBox, labelledPeaks, laneProfile, lineProfile, outlinePoints, resolveCalibration, roiMask, scaleAfterSteps, scaleOf,
  type Calibration, type HistogramResult, type LabelledPeak, type Profile, type ProjectImage, type Roi,
} from "../engine";
import type { PlotDocument } from "./plot-document";

// =====================================================================================================================
// THE GRAPHS' DATA                                                                   @anchor chart-view.the-graphs-data
// =====================================================================================================================

/** A measured number in the number format chosen in Settings. */
const written = (value: number) => numberText(formatMeasure(value));

/** What the menu lists beside a graph, a label and its value each: the plots hold no text of their own but the axes'. */
export type Figures = readonly (readonly [label: string, value: string])[];

/**
 * The histogram as bars (x = a bin's start, `xEnd` its end, y its count). With `log` the counts stay as they are on a
 * logarithmic side (`ranges`, from 1 to the decade above the highest count).
 */
export function histogramGraph(result: HistogramResult, log: boolean, colour: string): GraphData {
  const { counts, binWidth } = result;
  return {
    x: { lo: 0, hi: counts.length * binWidth, unit: "", name: "grey value" },
    traces: [{ name: "Histogram", unit: "", colour, x: counts.map((_, k) => k * binWidth), xEnd: counts.map((_, k) => (k + 1) * binWidth), y: counts }],
    ...(log ? { ranges: new Map([["", { lo: 1, hi: 10 ** Math.ceil(Math.log10(counts.reduce((most, n) => Math.max(most, n), 10))), log: true }]]) } : {}),
  };
}

/** The histogram's statistics; None for each while there is none. */
export function histogramFigures(result: HistogramResult | null): Figures {
  const stat = (value: number | null | undefined) => (value == null ? "None" : written(value));
  return [
    ["Pixels", result ? numberText(result.count) : "None"], ["Mean", stat(result?.mean)], ["Std dev", stat(result?.stdDev)],
    ["Min and max", result?.min == null ? "None" : `${numberText(result.min)} to ${numberText(result.max!)}`], ["Mode", stat(result?.modal)],
  ];
}

/** The profile as one trace (distance against grey value), its labelled peaks as marks. */
export function profileGraph(profile: Profile, kind: string, peaks: readonly LabelledPeak[] | undefined, colour: string): GraphData {
  return {
    x: { lo: 0, hi: profile.distances.at(-1) || 1, unit: profile.unit, name: "distance" },
    traces: [{ name: kind, unit: "", colour, x: profile.distances, y: profile.values }],
    marks: (peaks ?? []).map((peak) => ({ x: peak.distance, trace: kind, kind: "peak" as const, label: String(peak.label) })),
  };
}

/** The profile's type, size and range, then where each labelled peak is and its area; None for each while there is none. */
export function profileFigures(profile: Profile | null, kind: string, peaks: readonly LabelledPeak[] | undefined): Figures {
  if (!profile?.values.length) return [["Type", "None"], ["Samples", "None"], ["Length", "None"], ["Range", "None"]];
  return [
    ["Type", kind], ["Samples", numberText(profile.values.length)], ["Length", `${written(profile.distances.at(-1) || 1)} ${profile.unit}`],
    ["Range", `${written(Math.min(...profile.values))} to ${written(Math.max(...profile.values))}`],
    ...(peaks ?? []).map((peak): [string, string] => [`Peak ${peak.label}`, `${written(peak.distance)} ${profile.unit}, area ${written(peak.area)}`]),
  ];
}

/** Tab-separated text with a header line, for the clipboard. */
export function tableText(headers: readonly string[], rows: readonly (readonly (number | string)[])[]): string {
  return [headers.join("\t"), ...rows.map((row) => row.join("\t"))].join("\n") + "\n";
}

// =====================================================================================================================
// THE PANE                                                                                  @anchor chart-view.the-pane
// =====================================================================================================================

/** What each graph says while it is empty (`setNote` words why it is). */
const HISTOGRAM_NOTE = "Select one grey image and a region on it to see its histogram.";
const PROFILE_NOTE = "Select a line or a rectangle to see its profile.";

export interface ChartsHost {
  doc(): PlotDocument | null;
  appCalibration(): Calibration | null;
  /** The data palette's id: the graphs' traces take its first colour. */
  dataPalette(): string;
  /** Put text on the clipboard and say what was copied. */
  copyText(text: string, what: string): void;
  report(text: string, kind: "info" | "error"): void;
}

/** The region the charts are of: the selected image's selected region, with the working image it was made on. */
function chartedRegion(doc: PlotDocument | null): { image: ProjectImage; roi: Roi } | null {
  const selected = doc?.selectedImages() ?? [];
  const image = selected.length === 1 ? selected[0] : null;
  const roi = doc && image && doc.selectedRoi?.imageId === image.id ? image.rois.find((item) => item.id === doc.selectedRoi!.roiId) ?? null : null;
  return image && roi ? { image, roi } : null;
}

/** The menu's sections that list the figures; `setRows` finds a section by its title. */
const HISTOGRAM = "Histogram", PROFILE = "Profile";

/** Figures as read-only rows of the menu, greyed while there is no graph. */
const figureRows = (figures: Figures, disabled: boolean): MenuRow[] => figures.map(([label, value]) => ({
  label, disabled, control: createValueRow({ label, type: "text", value, unit: null, editable: "no", step: null, width: null, disabled: false, tip: null, onCommit: null }).element,
}));

export class ChartsPane {
  /** Histograms are drawn on a log scale while this is on; session only. */
  private histogramLog = false;
  /** The least prominence of a labelled peak; null: a tenth of the profile's range. Session only. */
  private peakProminence: number | null = null;
  /** What each graph's Copy values copies now; null while the graph has no chart. */
  private readonly copies: [(() => void) | null, (() => void) | null] = [null, null];
  private readonly names = [document.createElement("span"), document.createElement("span")] as const;
  private pane: MenuPane | null = null;
  private readonly log = createCheckbox({ label: "Log scale", checked: false, disabled: false, tip: "Draw the counts on a logarithmic axis.", onChange: (on) => { this.histogramLog = on; this.render(); } });
  private readonly prominence = createValueRow({
    label: "Prominence", type: "number", value: 0, unit: null, editable: "step", step: 1, width: "fill", disabled: false,
    tip: "A peak is labelled when its top stands at least this far above the higher of its two valleys. Click to change it.",
    onCommit: (value) => {
      const next = Number(value);
      if (!Number.isFinite(next) || next < 0) { this.host.report("Enter a number of 0 or more.", "error"); return false; }
      this.peakProminence = next;
      this.render();
      return true;
    },
  });
  private readonly rows: { log: MenuRow; prominence: MenuRow };
  /** The figures each section shows now, so that a redraw that changes none keeps its rows. */
  private readonly shown = new Map<string, string>();

  /** The pane's spec for createApp: its rows are made once, and `render` updates them in place. */
  readonly spec: MenuPaneSpec;

  constructor(private readonly host: ChartsHost) {
    this.rows = {
      log: { label: "Log scale", control: this.log.element, disabled: true },
      prominence: { label: "Prominence", control: this.prominence.element, disabled: true },
    };
    const copy = (at: 0 | 1) => ({ id: "copy", label: "Copy values", tip: "Copy the chart's numbers as tab-separated text.", run: () => this.copies[at]?.() });
    this.spec = {
      menu: [{ title: "Options", rows: [this.rows.log, this.rows.prominence] }, { title: HISTOGRAM, rows: figureRows(histogramFigures(null), true) }, { title: PROFILE, rows: figureRows(profileFigures(null, "", undefined), true) }],
      subpanes: [
        { kind: "graph", title: "Histogram", note: HISTOGRAM_NOTE, readout: this.names[0], actions: [copy(0)] },
        { kind: "graph", title: "Profile", note: PROFILE_NOTE, readout: this.names[1], actions: [copy(1)] },
      ],
    };
  }

  /** Called once by the shell with the drawn pane. */
  ready(pane: MenuPane): void {
    this.pane = pane;
  }

  /** List a graph's figures in its section of the menu; `empty` greys them. */
  private list(pane: MenuPane, section: string, figures: Figures, empty: boolean): void {
    const key = JSON.stringify([figures, empty]);
    if (this.shown.get(section) === key) return;
    this.shown.set(section, key);
    pane.setRows(section, figureRows(figures, empty));
  }

  /** Draw the charts of the selected region; only while the pane shows (`select` draws it as it is chosen). */
  render(select = false): void {
    const pane = this.pane;
    if (!pane) return;
    const [histogram, profile] = pane.subpanes;
    if (histogram.kind !== "graph" || profile.kind !== "graph") return;
    if (!select && !histogram.element.getClientRects().length) return;
    pane.applyLayout();
    const doc = this.host.doc();
    const charted = chartedRegion(doc);
    const working = doc && charted ? doc.ready(charted.image.id)?.working ?? null : null;
    const enable = (at: 0 | 1, copy: (() => void) | null) => {
      this.copies[at] = copy;
      const button = (at ? profile : histogram).action("copy");
      if (button) button.disabled = !copy;
    };
    const clear = (histogramNote: string = HISTOGRAM_NOTE, profileNote: string = PROFILE_NOTE) => {
      histogram.setNote(histogramNote); profile.setNote(profileNote);
      histogram.set(null); profile.set(null);
      this.names.forEach((name) => { name.textContent = ""; });
      this.list(pane, HISTOGRAM, histogramFigures(null), true); this.list(pane, PROFILE, profileFigures(null, "", undefined), true);
      enable(0, null); enable(1, null);
      pane.setRowDisabled(this.rows.log, true); pane.setRowDisabled(this.rows.prominence, true);
    };
    // Histograms and profiles are of grey values; the whole image's histogram is the Threshold section's.
    if (!doc || !charted) { clear(); histogram.redraw(); return; }
    if (!working) { const note = "The image must be shown before its charts can be drawn."; clear(note, note); histogram.redraw(); return; }
    if (working.channels !== 1) { const note = "Histograms and profiles are of grey values; convert the image to grey first."; clear(note, note); histogram.redraw(); return; }
    histogram.setNote(HISTOGRAM_NOTE); profile.setNote(PROFILE_NOTE);
    const { image, roi } = charted;
    const colour = dataColour(this.host.dataPalette(), 0, 1);
    const scale = scaleAfterSteps(scaleOf(resolveCalibration(image.calibration, doc.project.calibration, this.host.appCalibration()).calibration), image.steps);
    const counted = histogramOf(working, roi.type !== "line" ? roiMask(roi, working) : null);
    this.log.set(this.histogramLog);
    pane.setRowDisabled(this.rows.log, false);
    histogram.set(histogramGraph(counted, this.histogramLog, colour));
    this.list(pane, HISTOGRAM, histogramFigures(counted), false);
    this.names[0].textContent = roi.type !== "line" ? roi.name : "";
    enable(0, () => this.host.copyText(tableText(["Bin start", "Count"], counted.counts.map((n, k) => [formatMeasure(k * counted.binWidth), n])), "the histogram"));
    if (roi.type !== "line" && roi.type !== "rectangle") {
      profile.setNote("A profile needs a line or a rectangle: select one on the image."); profile.set(null); this.names[1].textContent = ""; enable(1, null);
      this.list(pane, PROFILE, profileFigures(null, "", undefined), true);
      pane.setRowDisabled(this.rows.prominence, true);
      histogram.redraw();
      return;
    }
    const lane = roi.type === "rectangle" && isBox(roi);
    const traced: Profile = roi.type === "line" ? lineProfile(working, outlinePoints(roi), scale) : lane ? laneProfile(working, roi, scale) : { distances: [], values: [], unit: scale.unit };
    const kind = roi.type === "line" ? "Line profile" : "Lane profile";
    const span = traced.values.length ? Math.max(...traced.values) - Math.min(...traced.values) : 0;
    const minProminence = this.peakProminence ?? Math.round(span * 0.1 * 100) / 100;
    const peaks = roi.type === "rectangle" && traced.values.length ? labelledPeaks(traced, minProminence) : undefined;
    this.prominence.set(minProminence);
    this.list(pane, PROFILE, profileFigures(traced, kind, peaks), !traced.values.length);
    pane.setRowDisabled(this.rows.prominence, roi.type !== "rectangle");
    this.names[1].textContent = roi.name;
    if (traced.values.length) {
      profile.set(profileGraph(traced, kind, peaks, colour));
      enable(1, () => this.host.copyText(tableText([`Distance (${traced.unit})`, "Value"], traced.values.map((v, i) => [traced.distances[i], v])), "the profile"));
    } else { profile.set(null); enable(1, null); }
    histogram.redraw(); profile.redraw();
  }
}
