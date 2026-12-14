// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The Measure pane, drawn by the shell in its menu mode: the Measurements (Measure, the OD standard, what Measure takes and
// Limit to threshold) and the Density standard in its menu, the selected image's regions in its one sub-pane. The menu is
// made once; a row that does not apply to the selection is greyed, and `render` updates the controls in place.
import { numberText } from "forge-shell/app/formats";
import { readNumbers, ungrouped } from "./fields";
import { createButton, createButtonRow, createCheckbox, createDropDown, createTextField, createValueRow, setButtonState, setDropDownValue } from "forge-shell/app/controls";
import type { MenuEntry } from "forge-shell/app/context-menu";
import type { MenuPane, MenuPaneSpec, MenuRow } from "forge-shell/app/menu-pane";
import { shortcutText } from "forge-shell/app/menus";
import { setTip } from "forge-shell/app/tips";
import {
  BUILT_IN_IMAGE, DENSITY_FITS, describeFit, densityProblem, effective, fitDensity, formatMeasure, resolveCalibration, scaleAfterSteps, scaleOf, stepPhases,
  type Calibration, type DensityStandard, type ImageSettings, type ProjectImage, type Roi,
} from "../engine";
import type { PlotDocument } from "./plot-document";
import { MEASURE_KEY, MEASURE_LABELS } from "./results-view";
import { regionItems, regionMenu, type RoiViewOptions } from "./roi-view";

export interface MeasureHost {
  doc(): PlotDocument | null;
  appCalibration(): Calibration | null;
  /** The app's image settings, read-only here: they are set in Settings. */
  appImageSettings(): Partial<ImageSettings>;
  measure(): void;
  /** The selected image's density standard: set it (undefined removes it), or add a point from the selected region. */
  setDensity(next: DensityStandard | undefined): void;
  addDensityPoint(): void;
  setImageSetting<K extends keyof ImageSettings>(key: K, value: ImageSettings[K]): void;
  selectRoi(roiId: string): void;
  removeRoi(roiId: string): void;
  renameRoi(roiId: string, name: string): void;
  changeRoi(roiId: string, patch: Partial<Roi>): void;
  cropToRegion(roiId: string): void;
  simplifyRegion(roiId: string): void;
  convertRegion(roiId: string): void;
  isEditing(roiId: string): boolean;
  editRegion(roiId: string, on: boolean): void;
  report(text: string, kind: "info" | "error"): void;
}

/** A read-only value with its own label (a control that has one spans the menu's row). */
const readValue = (label: string) => createValueRow({ label, type: "text", value: "None", unit: null, editable: "no", step: null, width: null, disabled: false, tip: null, onCommit: null });

/** One of a button row's buttons, made once; its state and tip are set as the selection changes. */
const button = (label: string, kind: "button" | "primary", position: readonly [1 | 2, 1 | 2], onClick: () => void) =>
  createButton({ label, icon: null, kind, disabled: true, busy: null, row: position, width: "full", onClick });

/** Buttons across the menu's whole width: the menu gives a control that is a `row` both columns, and any other the second. */
const fillRow = (buttons: readonly HTMLButtonElement[]): HTMLElement => {
  const line = createButtonRow(buttons);
  line.classList.add("row");
  return line;
};

/** The Density standard section's title: `setRows` replaces its rows as the standard's points change. */
const DENSITY = "Density standard";
const NO_IMAGE = "Select one image to measure it and to list its regions.";

export class MeasurePane {
  private pane: MenuPane | null = null;
  /** What the regions' menus act on: the selected image, as the last `render` saw it. */
  private regions: RoiViewOptions | null = null;
  private readonly count = document.createElement("span");
  private image: ProjectImage | null = null;
  private current: Roi | null = null;
  private pointsShown = "";
  /** The standard's points as rows of the menu, one each. */
  private pointRows: MenuRow[] = [];

  private readonly measure = button("Measure", "primary", [1, 1], () => this.host.measure());
  private readonly odStandard = button("OD standard", "button", [1, 1], () => this.host.addDensityPoint());
  private readonly takes = readValue("Takes");
  private readonly phases = readValue("Rows");
  private readonly limit = createCheckbox({ label: "Limit to threshold", checked: false, disabled: false,
    tip: "Take the grey statistics over the phase's pixels of the region only, not all of its pixels.", onChange: (on) => this.host.setImageSetting("limitToThreshold", on) });
  private readonly addPoint = button("Add point", "button", [2, 1], () => this.host.addDensityPoint());
  private readonly removePoint = button("Remove last", "button", [2, 2], () => {
    const standard = this.image?.density;
    if (standard) this.host.setDensity(standard.points.length > 1 ? { ...standard, points: standard.points.slice(0, -1) } : undefined);
  });
  private readonly equation = readValue("OD");
  private readonly rSquared = readValue("R²");
  private readonly greyRange = readValue("Grey range");
  private readonly fit = createDropDown({
    label: "Fit", value: "linear", disabled: false,
    choices: DENSITY_FITS.map((item) => ({ type: "choice" as const, value: item, label: item === "linear" ? "Linear" : "Quadratic", colours: [] })),
    onChange: (item) => { const standard = this.image?.density; if (standard && item !== standard.fit) this.host.setDensity({ ...standard, fit: item as DensityStandard["fit"] }); },
  });
  private readonly rows = {
    measure: { label: "", control: fillRow([this.measure]), disabled: true } satisfies MenuRow,
    odStandard: { label: "", control: fillRow([this.odStandard]), disabled: true } satisfies MenuRow,
    takes: { label: "Takes", control: this.takes.element, disabled: true } satisfies MenuRow,
    phases: { label: "Rows", control: this.phases.element, disabled: true } satisfies MenuRow,
    limit: { label: "", control: this.limit.element, disabled: true } satisfies MenuRow,
    actions: { label: "", control: fillRow([this.addPoint, this.removePoint]), disabled: true } satisfies MenuRow,
    equation: { label: "OD", control: this.equation.element, disabled: true } satisfies MenuRow,
    rSquared: { label: "R²", control: this.rSquared.element, disabled: true } satisfies MenuRow,
    greyRange: { label: "Grey range", control: this.greyRange.element, disabled: true } satisfies MenuRow,
    fit: { label: "Fit", control: this.fit, disabled: true } satisfies MenuRow,
  };

  /** The pane's spec for createApp. */
  readonly spec: MenuPaneSpec;

  constructor(private readonly host: MeasureHost) {
    const r = this.rows;
    this.spec = {
      menu: [
        { title: "Measurements", rows: [r.measure, r.odStandard, r.takes, r.phases, r.limit] },
        { title: DENSITY, rows: [r.actions, r.equation, r.rSquared, r.greyRange, r.fit] },
      ],
      subpanes: [{
        kind: "list", title: "Regions", note: NO_IMAGE, readout: this.count, items: [],
        menu: (id) => (this.regions ? regionMenu(id, this.regions, () => this.lineBox(id)) : []), onSelect: (id) => this.host.selectRoi(id),
        actions: [
          { id: "remove", label: "Remove", tip: "Remove the selected region; the image is unchanged.", run: () => { if (this.current) this.host.removeRoi(this.current.id); } },
          { id: "crop", label: "Crop to region", tip: "Add a Crop step to the region's bounding box; the regions move with it.", run: () => { if (this.current) this.host.cropToRegion(this.current.id); } },
        ],
      }],
    };
  }

  /** Called once by the shell with the drawn pane. */
  ready(pane: MenuPane): void {
    this.pane = pane;
  }

  /** Update the menu and the regions for the selected image; only while the pane shows (`select` draws it as it is chosen). */
  render(select = false): void {
    const pane = this.pane;
    const view = pane?.subpanes[0];
    if (!pane || view?.kind !== "list") return;
    if (!select && !view.element.getClientRects().length) return;
    pane.applyLayout();
    const doc = this.host.doc();
    const selected = doc?.selectedImages() ?? [];
    const image = doc && selected.length === 1 && doc.selection.size === 1 ? selected[0] : null;
    this.image = image;
    const grey = (() => { const working = doc && image ? doc.ready(image.id)?.working ?? null : null; return { shown: !!working, grey: !!working && working.channels === 1 }; })();
    const standard = image?.density;
    const roi = doc && image && doc.selectedRoi?.imageId === image.id ? image.rois.find((item) => item.id === doc.selectedRoi!.roiId) ?? null : null;
    this.current = roi;
    const on = (row: MenuRow, enabled: boolean) => pane.setRowDisabled(row, !enabled);
    const r = this.rows;

    // Measurements
    setButtonState(this.measure, { disabled: !grey.shown, busy: null });
    setTip(this.measure, grey.shown ? `Measure (${shortcutText(MEASURE_KEY)})` : image ? "The image must be shown before it can be measured." : "Select one image to measure it.");
    on(r.measure, grey.shown);
    const odOffered = grey.grey && !standard;
    setButtonState(this.odStandard, { disabled: !odOffered, busy: null });
    setTip(this.odStandard, odOffered ? "Calibrate optical density against a density standard: add its first point from the selected region's mean grey value."
      : standard ? "The image has a density standard; add its points below." : "Optical density is calibrated on a grey image.");
    on(r.odStandard, odOffered);
    const settings = image ? effective(BUILT_IN_IMAGE, this.host.appImageSettings(), image.settings) : null;
    const measurements = settings?.measurements ?? [];
    this.takes.set(image ? `${measurements.length} measurement${measurements.length === 1 ? "" : "s"}` : "None");
    setTip(r.takes.control, `${measurements.map((key) => MEASURE_LABELS[key]).join(", ") || "Nothing"}. Choose them with Measurements in the Results tab.`);
    on(r.takes, !!image);
    const phases = image ? stepPhases(image.steps).length : 0;
    this.phases.set(phases ? "One per phase and region" : "One per region");
    setTip(r.phases.control, phases ? "Each phase is measured with its own mask, in each region (or the whole image without regions)." : "Each region is measured, or the whole image without regions.");
    on(r.phases, !!image);
    this.limit.set(settings?.limitToThreshold ?? false);
    on(r.limit, !!image);

    // Density standard
    const density = grey.grey && !!standard;
    setButtonState(this.addPoint, { disabled: !density, busy: null });
    setTip(this.addPoint, roi && roi.type !== "line" ? `Add a point with the mean grey value of ${roi.name}; then type its known optical density.`
      : "Add a point with the mean grey value of the selected region (or of the image); then type its known optical density.");
    setButtonState(this.removePoint, { disabled: !density || !standard?.points.length, busy: null });
    setTip(this.removePoint, "Remove the last point; removing the only one removes the standard.");
    on(r.actions, density);
    this.drawDensity(density ? standard! : undefined);
    for (const row of [r.equation, r.rSquared, r.greyRange, r.fit, ...this.pointRows]) on(row, density);

    // The regions, in the sub-pane
    const [remove, crop] = [view.action("remove"), view.action("crop")];
    if (remove) remove.disabled = !roi;
    if (crop) crop.disabled = !roi || !grey.shown;
    this.count.textContent = image ? `${image.rois.length} region${image.rois.length === 1 ? "" : "s"}` : "";
    if (!doc || !image) { this.regions = null; view.setNote(NO_IMAGE); view.set([], null); return; }
    this.regions = this.regionOptions(doc, image, roi);
    view.setNote("No regions.");
    view.set(regionItems(image), roi?.id ?? null);
  }

  /** The menu of a region of the selected image, as its line here and the region on the work surface show it; `at` is where Rename… opens. */
  menuOf(doc: PlotDocument, image: ProjectImage, id: string, at: { x: number; y: number }): MenuEntry[] {
    return regionMenu(id, this.regionOptions(doc, image, image.rois.find((roi) => roi.id === id) ?? null), () => at);
  }

  private regionOptions(doc: PlotDocument, image: ProjectImage, roi: Roi | null): RoiViewOptions {
    const resolved = resolveCalibration(image.calibration, doc.project.calibration, this.host.appCalibration()).calibration;
    const result = doc.ready(image.id);
    return {
      image, current: roi, result: result ? result.working : null, scale: scaleAfterSteps(scaleOf(resolved), image.steps),
      select: (id) => this.host.selectRoi(id), remove: (id) => this.host.removeRoi(id), rename: (id, name) => this.host.renameRoi(id, name),
      change: (id, patch) => this.host.changeRoi(id, patch), cropTo: (id) => this.host.cropToRegion(id), simplify: (id) => this.host.simplifyRegion(id), convert: (id) => this.host.convertRegion(id), editing: (id) => this.host.isEditing(id), edit: (id, on) => this.host.editRegion(id, on), report: (message) => this.host.report(message, "error"),
    };
  }

  /** Where a region's line is, for the field its Rename… opens under it. */
  private lineBox(id: string): { x: number; y: number } {
    const view = this.pane?.subpanes[0];
    const at = this.regions?.image.rois.findIndex((roi) => roi.id === id) ?? -1;
    const line = view?.element.querySelectorAll<HTMLElement>(".part-line")[at] ?? view?.element;
    const box = line?.getBoundingClientRect();
    return { x: box?.left ?? 0, y: box?.bottom ?? 0 };
  }

  /** The standard's fit stated (its equation, R² and the grey values it covers), the fit's choice and a field per point. */
  private drawDensity(standard: DensityStandard | undefined): void {
    if (!standard) {
      this.equation.set("None"); this.rSquared.set("None"); this.greyRange.set("None");
      this.drawPoints([], false);
      setTip(this.rows.equation.control, "Without a standard, optical density is log10(M / v), M the depth's maximum: uncalibrated.");
      return;
    }
    const problem = densityProblem(standard);
    if (problem) {
      this.equation.set("Not enough points"); this.rSquared.set("None"); this.greyRange.set("None");
      setTip(this.rows.equation.control, `${problem} Until then, optical density stays uncalibrated.`);
    } else {
      const fitted = fitDensity(standard);
      const [a, b, c] = fitted.coefficients;
      const written = (value: number) => numberText(formatMeasure(value));
      const term = (k: number, text: string) => ` ${k < 0 ? "−" : "+"} ${written(Math.abs(k))}${text}`;
      this.equation.set(`${written(a)}${term(b, " v")}${c === undefined ? "" : term(c, " v²")}`);
      setTip(this.rows.equation.control, `${describeFit(fitted, standard.points.length, written)}. Grey values outside the standard's range are extrapolated.`);
      this.rSquared.set(written(fitted.rSquared));
      setTip(this.rows.rSquared.control, "1 − residual over total sum of squares of the standard's points.");
      this.greyRange.set(`${written(fitted.low)} to ${written(fitted.high)}`);
      setTip(this.rows.greyRange.control, "The grey values the standard covers; outside them the fit is extrapolated.");
    }
    setDropDownValue(this.fit, standard.fit);
    setTip(this.fit, "Least squares of OD against the grey value: linear needs 2 grey values, quadratic 3.");
    this.drawPoints(standard.points, true, standard);
  }
  /** The section's rows with a field for each point of the standard, drawn again only when the points change. */
  private drawPoints(points: readonly DensityStandard["points"][number][], enabled: boolean, standard?: DensityStandard): void {
    const signature = JSON.stringify([points, numberText(1.5)]);
    if (signature === this.pointsShown || !this.pane) return;
    this.pointsShown = signature;
    const r = this.rows, fixed: MenuRow[] = [r.actions, r.equation, r.rSquared, r.greyRange, r.fit];
    // `setRows` draws each row as its `disabled` says.
    for (const row of fixed) row.disabled = !enabled;
    const fields: MenuRow[] = points.map((point, index) => ({
      label: `Point ${index + 1}`, disabled: !enabled,
      control: createTextField({
        label: `Point ${index + 1}`, type: "text", value: `${ungrouped(point.grey)} ${ungrouped(point.od)}`, width: "fill", disabled: false,
        tip: "A grey value of the standard and its known optical density, separated by a space.",
        validate: (text) => { const parts = readNumbers(text); return parts.length === 2 && parts.every(Number.isFinite) && parts[0] >= 0; },
        onCommit: (text) => {
          const [grey, od] = readNumbers(String(text));
          if (standard) this.host.setDensity({ ...standard, points: standard.points.map((item, i) => (i === index ? { grey, od } : item)) });
        },
      }).element,
    }));
    this.pointRows = fields;
    this.pane.setRows(DENSITY, [...fixed, ...fields]);
  }
}
