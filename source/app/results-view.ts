// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The Results pane, between Terminal and Messages: the document's results table, one row per measurement. A heading
// sorts by its column (again to reverse), a row selects its image and region, and only the columns some row measured
// are shown. Numbers keep four significant digits on screen, or the decimal places set in the Measurements section;
// the CSV keeps every digit.
import { makeButton } from "forge-shell/app/button";
import { createCheckbox } from "forge-shell/app/controls";
import type { MenuPane, MenuPaneSpec, MenuRow } from "forge-shell/app/menu-pane";
import { PaneLayer } from "./pane-controls";
import { cellValue, columnHeading, formatDecimals, formatMeasure, MEASURE_KEYS, RESULT_COLUMNS, type MeasureKey, type ResultRow } from "../engine";

/** Document › Measure is PlotForge's own command, on the App tier. */
export const MEASURE_KEY = "CmdOrCtrl+Shift+M";

// MARK: wording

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

/** Rows ordered by a column, numbers by value and text by its letters; rows without a value go last. */
export function sortRows(rows: readonly ResultRow[], key: string | null, descending: boolean): ResultRow[] {
  const column = RESULT_COLUMNS.find((item) => item.key === key);
  if (!column) return [...rows];
  return [...rows].sort((a, b) => {
    const x = cellValue(a, column), y = cellValue(b, column);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
    return descending ? -order : order;
  });
}

// MARK: the pane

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
  private sortKey: string | null = null;
  private descending = false;
  private pane: MenuPane | null = null;
  private layer: PaneLayer | null = null;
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
      return { label: "", control: check.element, disabled: false }; // app-owned: DEF-072
    });
    this.spec = { menu: [{ title: "Measurements", rows }], subpanes: [{ kind: "preview", title: "Results", note: "No results. Measure an image to add rows.", readout: this.count, fit: "width" }] };
  }

  /** Called once by the shell with the drawn pane. */
  ready(pane: MenuPane): void {
    this.pane = pane;
    const view = pane.subpanes[0];
    if (view.kind === "preview") this.layer = new PaneLayer(view);
  }

  render(): void {
    const pane = this.pane;
    if (!pane || !this.layer) return;
    pane.applyLayout();
    const takes = this.host.measurements();
    for (const [key, check] of this.checks) check.set(takes.includes(key));
    const rows = this.host.rows();
    this.count.textContent = rows.length ? `${rows.length} row${rows.length === 1 ? "" : "s"}` : "";
    this.layer.show(rows.length ? this.table(rows) : null);
  }

  // app-owned: domain: only the columns some row measured are shown, which the shell's table sub-pane (fixed columns) cannot do
  private table(rows: readonly ResultRow[]): HTMLTableElement {
    const columns = visibleColumns(rows), decimals = this.host.decimals();
    const table = document.createElement("table");
    table.className = "results-table";
    const head = table.createTHead().insertRow();
    const number = document.createElement("th");
    number.textContent = "#";
    head.append(number);
    for (const column of columns) {
      const th = document.createElement("th");
      const sorted = this.sortKey === column.key;
      const button = makeButton({ className: "results-sort", text: columnHeading(column, rows), icon: null, label: null, hint: `Sort by ${column.heading.toLowerCase()}.` });
      th.setAttribute("aria-sort", sorted ? (this.descending ? "descending" : "ascending") : "none");
      button.addEventListener("click", () => {
        this.descending = sorted ? !this.descending : false;
        this.sortKey = column.key;
        this.render();
      });
      th.append(button);
      if (column.measure || column.key === "length") th.classList.add("numeric");
      head.append(th);
    }
    const body = table.createTBody();
    const order = new Map(rows.map((row, index) => [row.id, index + 1]));
    for (const row of sortRows(rows, this.sortKey, this.descending)) {
      const tr = body.insertRow();
      tr.tabIndex = 0;
      tr.addEventListener("click", () => this.host.select(row));
      tr.addEventListener("keydown", (event) => { if (event.key === "Enter") this.host.select(row); });
      const index = tr.insertCell();
      index.className = "numeric marker";
      index.textContent = String(order.get(row.id));
      for (const column of columns) {
        const cell = tr.insertCell();
        cell.textContent = cellText(cellValue(row, column), decimals);
        if (column.measure || column.key === "length") cell.classList.add("numeric");
      }
    }
    return table;
  }
}

// MARK: tips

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
