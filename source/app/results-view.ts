// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The Results pane, between Terminal and Messages: the document's results table, one row per measurement. The shell's
// table sub-pane sorts by a heading (again to reverse) and selects a row, which selects its image and region; only the
// columns some row measured are shown. Numbers keep four significant digits on screen, or the decimal places set in the Measurements section;
// the CSV keeps every digit.
import { createCheckbox } from "forge-shell/app/controls";
import type { MenuPane, TableSubpane, MenuPaneSpec, MenuRow, PaneTableColumn, PaneTableRow } from "forge-shell/app/menu-pane";
import { cellValue, columnHeading, formatDecimals, formatMeasure, MEASURE_KEYS, RESULT_COLUMNS, type MeasureKey, type ResultRow } from "../engine";

/** Document › Measure is PlotForge's own command, on the App tier. */
export const MEASURE_KEY = "CmdOrCtrl+Shift+M";

// =====================================================================================================================
// WORDING                                                                                  @anchor results-view.wording
// =====================================================================================================================

export const MEASURE_LABELS: Record<MeasureKey, string> = {
  area: "Area", areaFraction: "Area fraction", mean: "Mean grey", minMax: "Min and max grey", centroid: "Centroid", perimeter: "Perimeter",
  stdDev: "Std dev grey", modal: "Modal grey", median: "Median grey", integratedDensity: "Integrated density", centreOfMass: "Centre of mass",
  opticalDensity: "Optical density", boundingRect: "Bounding rectangle", shape: "Shape",
  skewness: "Skewness", kurtosis: "Kurtosis", ellipse: "Fitted ellipse", feret: "Feret's diameter",
};

/** A cell as shown: numbers to four significant digits, nothing for a value not measured. */
export function cellText(value: number | string | null, decimals: number | null = null): string {
  return value === null ? "" : typeof value === "number" ? formatDecimals(value, decimals, formatMeasure) : value;
}

/** The columns to show: Image, Region and Unit always, the others when some row has a value in them. */
export function visibleColumns(rows: readonly ResultRow[]): (typeof RESULT_COLUMNS)[number][] {
  return RESULT_COLUMNS.filter((column) => !column.measure && column.key !== "length" && column.key !== "phase" ? true : rows.some((row) => cellValue(row, column) !== null));
}

/** The table's columns: the order number, then the visible ones with their units; the shell sorts numeric ones as numbers. */
export function tableColumns(rows: readonly ResultRow[]): PaneTableColumn[] {
  return [{ key: "#", heading: "#", numeric: true }, ...visibleColumns(rows).map((column) => ({
    key: column.key, heading: columnHeading(column, rows), numeric: Boolean(column.measure) || column.key === "length",
  }))];
}

/** The table's rows, in the document's order: each cell's text by column key, and "#" its place in that order. */
export function tableRows(rows: readonly ResultRow[], decimals: number | null): PaneTableRow[] {
  const columns = visibleColumns(rows);
  return rows.map((row, index) => ({
    id: row.id,
    cells: { "#": String(index + 1), ...Object.fromEntries(columns.map((column) => [column.key, cellText(cellValue(row, column), decimals)])) },
  }));
}

// =====================================================================================================================
// THE PANE                                                                                @anchor results-view.the-pane
// =====================================================================================================================

export interface ResultsHost {
  rows(): readonly ResultRow[];
  select(row: ResultRow): void;
  /** Decimal places of the numbers shown; null: four significant digits. */
  decimals(): number | null;
  /** What Measure takes: for the selected image, or for every image with none selected. */
  measurements(): readonly MeasureKey[];
  setMeasurements(next: MeasureKey[]): void;
}

export class ResultsPanel {
  private pane: MenuPane | null = null;
  private view: TableSubpane | null = null;
  private readonly count = document.createElement("span");
  private readonly checks = new Map<MeasureKey, ReturnType<typeof createCheckbox>>();

  /** The pane's spec for createApp: what Measure takes in its menu, the table in its sub-pane. */
  readonly spec: MenuPaneSpec;

  constructor(private readonly host: ResultsHost) {
    const rows: MenuRow[] = MEASURE_KEYS.map((key) => {
      const check = createCheckbox({ label: MEASURE_LABELS[key], checked: false, disabled: false, tip: MEASURE_TIPS[key] ?? null, onChange: (on) => {
        const takes = this.host.measurements();
        this.host.setMeasurements(MEASURE_KEYS.filter((item) => (item === key ? on : takes.includes(item))));
      } });
      this.checks.set(key, check);
      return { label: MEASURE_LABELS[key], control: check.element, disabled: false };
    });
    this.spec = { menu: [{ title: "Measurements", rows }], subpanes: [{
      kind: "table", title: "Results", note: "No results. Measure an image to add rows.", readout: this.count, columns: tableColumns([]), rows: [],
      onSelect: (id) => { const row = this.host.rows().find((item) => item.id === id); if (row) this.host.select(row); },
    }] };
  }

  /** Called once by the shell with the drawn pane. */
  ready(pane: MenuPane): void {
    const view = pane.subpanes[0];
    if (view.kind !== "table") return;
    this.pane = pane;
    this.view = view;
  }

  render(): void {
    const pane = this.pane, view = this.view;
    if (!pane || !view) return;
    pane.applyLayout();
    const takes = this.host.measurements();
    for (const [key, check] of this.checks) check.set(takes.includes(key));
    const rows = this.host.rows();
    this.count.textContent = rows.length ? `${rows.length} row${rows.length === 1 ? "" : "s"}` : "";
    // OPEN-115: a cell with no value is empty text, so the shell sorts it first when ascending; the old table put it last.
    view.set({ columns: tableColumns(rows), rows: tableRows(rows, this.host.decimals()) });
  }
}

// =====================================================================================================================
// TIPS                                                                                        @anchor results-view.tips
// =====================================================================================================================

/** What each measurement is, as a tip on its row. */
export const MEASURE_TIPS: Partial<Record<MeasureKey, string>> = {
  areaFraction: "Masked pixels of the region over all its pixels, times 100.",
  perimeter: "The length of the mask's pixel edges; a diagonal counts as a staircase.",
  stdDev: "The sample standard deviation of the region's grey values.",
  modal: "The most frequent grey value in the region.",
  median: "The middle grey value of the region.",
  integratedDensity: "The sum of the region's grey values times a pixel's area, and the raw sum.",
  centreOfMass: "The region's centre, weighted by grey value.",
  opticalDensity: "The mean of log10 of the maximum value over each value, or of the fitted OD when the image has a density standard.",
  boundingRect: "The smallest rectangle around the masked pixels.",
  shape: "Circularity, aspect ratio, roundness and solidity (area over convex hull) of the masked pixels together.",
  skewness: "The asymmetry of the region's grey values: 0 when symmetric about the mean. Blank for a region of one value.",
  kurtosis: "The excess kurtosis of the region's grey values: 0 for a normal spread. Blank for a region of one value.",
  ellipse: "The ellipse with the masked pixels' second moments and area: major and minor axis lengths, and the major axis's angle counter-clockwise from x.",
  feret: "The longest distance across the masked pixels and its angle, and the narrowest width (min Feret), as calipers measure them.",
};
