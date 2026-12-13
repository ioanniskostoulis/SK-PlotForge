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
  formatMeasure, histogramOf, isBox, labelledPeaks, laneProfile, lineProfile, resolveCalibration, roiMask, scaleAfterSteps, scaleOf,
  type Calibration, type HistogramResult, type LabelledPeak, type Profile, type ProjectImage, type Roi,
} from "../engine";
import type { PlotDocument } from "./plot-document";

// MARK: the graphs' data

/** A measured number in the number format chosen in Settings. */
const written = (value: number) => numberText(formatMeasure(value));

/**
 * The histogram as bars (x = a bin's start, `xEnd` its end, y its count), with its statistics in the trace's note. With
 * `log` the counts stay as they are on a logarithmic side (`ranges`, from 1 to the decade above the highest count).
 */
export function histogramGraph(result: HistogramResult, log: boolean, colour: string): GraphData {
  const { counts, binWidth } = result;
  // numberText writes one number: each is given alone, not the whole note.
  const stat = (value: number | null) => (value === null ? "None" : written(value));
  const note = [
    `Pixels ${numberText(result.count)}`, `Mean ${stat(result.mean)}`, `Std dev ${stat(result.stdDev)}`,
    `Min and max ${result.min === null ? "None" : `${numberText(result.min)} to ${numberText(result.max!)}`}`, `Mode ${stat(result.modal)}`,
  ].join("  ");
  return {
    x: { lo: 0, hi: counts.length * binWidth, unit: "grey", name: "grey value" },
    traces: [{ name: "Histogram", unit: "count", colour, note, x: counts.map((_, k) => k * binWidth), xEnd: counts.map((_, k) => (k + 1) * binWidth), y: counts }],
    ...(log ? { ranges: new Map([["count", { lo: 1, hi: 10 ** Math.ceil(Math.log10(counts.reduce((most, n) => Math.max(most, n), 10))), log: true }]]) } : {}),
  };
}

/** The profile as one trace (distance against grey value), its labelled peaks as marks and their areas in the note. */
export function profileGraph(profile: Profile, kind: string, peaks: readonly LabelledPeak[] | undefined, colour: string): GraphData {
  const length = profile.distances.at(-1) || 1;
  const low = Math.min(...profile.values), high = Math.max(...profile.values);
  const note = [
    `Samples ${numberText(profile.values.length)}`, `Length ${written(length)} ${profile.unit}`, `Range ${written(low)} to ${written(high)}`,
    ...(peaks ?? []).map((peak) => `Peak ${peak.label} at ${written(peak.distance)} ${profile.unit}, area ${written(peak.area)}`),
  ].join("  ");
  return {
    x: { lo: 0, hi: length, unit: profile.unit, name: "distance" },
    traces: [{ name: kind, unit: "grey value", colour, note, x: profile.distances, y: profile.values }],
    marks: (peaks ?? []).map((peak) => ({ x: peak.distance, trace: kind, kind: "peak" as const, label: String(peak.label) })),
  };
}

/** Tab-separated text with a header line, for the clipboard. */
export function tableText(headers: readonly string[], rows: readonly (readonly (number | string)[])[]): string {
  return [headers.join("\t"), ...rows.map((row) => row.join("\t"))].join("\n") + "\n";
}

// MARK: the pane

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
  private readonly kind = createValueRow({ label: "Profile", type: "text", value: "None", unit: null, editable: "no", step: null, width: null, disabled: false, tip: null, onCommit: null });
  private readonly rows: { log: MenuRow; prominence: MenuRow; kind: MenuRow };

  /** The pane's spec for createApp: its rows are made once, and `render` updates them in place. */
  readonly spec: MenuPaneSpec;

  constructor(private readonly host: ChartsHost) {
    this.rows = {
      log: { label: "Log scale", control: this.log.element, disabled: true },
      prominence: { label: "Prominence", control: this.prominence.element, disabled: true },
      kind: { label: "Profile", control: this.kind.element, disabled: true },
    };
    const copy = (at: 0 | 1) => ({ id: "copy", label: "Copy values", tip: "Copy the chart's numbers as tab-separated text.", run: () => this.copies[at]?.() });
    this.spec = {
      menu: [{ title: "Options", rows: [this.rows.log, this.rows.prominence] }, { title: "Selection", rows: [this.rows.kind] }],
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
      this.kind.set("None");
      enable(0, null); enable(1, null);
      pane.setRowDisabled(this.rows.log, true); pane.setRowDisabled(this.rows.prominence, true); pane.setRowDisabled(this.rows.kind, true);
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
    this.names[0].textContent = roi.type !== "line" ? roi.name : "";
    enable(0, () => this.host.copyText(tableText(["Bin start", "Count"], counted.counts.map((n, k) => [formatMeasure(k * counted.binWidth), n])), "the histogram"));
    if (roi.type !== "line" && roi.type !== "rectangle") {
      profile.setNote("A profile needs a line or a rectangle: select one on the image."); profile.set(null); this.names[1].textContent = ""; this.kind.set("None"); enable(1, null);
      pane.setRowDisabled(this.rows.prominence, true); pane.setRowDisabled(this.rows.kind, true);
      histogram.redraw();
      return;
    }
    const lane = roi.type === "rectangle" && isBox(roi);
    const traced: Profile = roi.type === "line" ? lineProfile(working, roi.points, scale) : lane ? laneProfile(working, roi, scale) : { distances: [], values: [], unit: scale.unit };
    const kind = roi.type === "line" ? "Line profile" : "Lane profile";
    const span = traced.values.length ? Math.max(...traced.values) - Math.min(...traced.values) : 0;
    const minProminence = this.peakProminence ?? Math.round(span * 0.1 * 100) / 100;
    const peaks = roi.type === "rectangle" && traced.values.length ? labelledPeaks(traced, minProminence) : undefined;
    this.prominence.set(minProminence);
    this.kind.set(kind);
    pane.setRowDisabled(this.rows.prominence, roi.type !== "rectangle");
    pane.setRowDisabled(this.rows.kind, false);
    this.names[1].textContent = roi.name;
    if (traced.values.length) {
      profile.set(profileGraph(traced, kind, peaks, colour));
      enable(1, () => this.host.copyText(tableText([`Distance (${traced.unit})`, "Value"], traced.values.map((v, i) => [traced.distances[i], v])), "the profile"));
    } else { profile.set(null); enable(1, null); }
    histogram.redraw(); profile.redraw();
  }
}
