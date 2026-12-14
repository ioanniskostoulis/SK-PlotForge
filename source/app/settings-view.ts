// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The wording of the app's settings and export options, which Settings (Images and Export pages, main.ts) shows as
// the shell's rows, and the items of the default calibration and of a new plot's style.
import { interfaceTextProblems } from "forge-shell/app/command-help";
import type { SettingItemDefinition } from "forge-shell/app/settings-block";
import { convertQuantity } from "forge-shell/app/quantity";
import { LENGTH_UNITS, MASK_COLOURS, MAX_SCALE_BAR_BLOCKS, scaleBarNumber, type Calibration, type ExportOptions, type ImageSettings, type LengthUnit } from "../engine";
import { startCalibration, typedLength } from "./calibration-view";
import { GREY_METHOD_LABELS, THRESHOLD_METHOD_LABELS } from "./step-wording";

// MARK: wording

export const THRESHOLD_MODE_LABELS: Record<ImageSettings["thresholdMode"], string> = { manual: "Manual", ...THRESHOLD_METHOD_LABELS };
export const MASK_COLOUR_LABELS: Record<keyof typeof MASK_COLOURS, string> = { magenta: "Magenta", orange: "Orange", blue: "Blue", cyan: "Cyan", green: "Green", yellow: "Yellow", red: "Red" };
export const FORMAT_LABELS: Record<ExportOptions["format"], string> = { png: "PNG", jpeg: "JPEG" };
export const SCALE_BAR_LABELS: Record<ExportOptions["scaleBar"], string> = { none: "None", "lower-right": "Lower right", "lower-left": "Lower left", "upper-right": "Upper right", "upper-left": "Upper left" };
export const SCALE_BAR_STYLE_LABELS: Record<ExportOptions["scaleBarStyle"], string> = { checkered: "Checkered", simple: "Simple" };
export const SCALE_BAR_SIZE_LABELS: Record<ExportOptions["scaleBarSize"], string> = { small: "Small", medium: "Medium", large: "Large" };
export const SCALE_BAR_TIPS = {
  style: "Checkered: two rows of black and white blocks, numbered below, as a map scale. Simple: a white bar with its length above.",
  length: "The bar's length in the image's unit (pixels when not calibrated); Automatic is a round length near a fifth of the width. A fixed length keeps the bars of one figure alike.",
  blocks: "How many blocks a checkered bar has: the right half is one block and the rest is halved again, so 4 blocks of a 20 nm bar read 0, 2.5, 5, 10, 20.",
  size: "The bar's thickness and text, relative to the picture's shorter side, so pictures of one size get the same bar.",
};
/** Bar lengths offered in a list, Automatic first; a typed length that is not among them is added. */
export function scaleBarLengthChoices(current: number | null): [string, string][] {
  const values = [...new Set([1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, ...(current === null ? [] : [current])])].sort((a, b) => a - b);
  return [["auto", "Automatic"], ...values.map((value): [string, string] => [scaleBarNumber(value), scaleBarNumber(value)])];
}
export const scaleBarBlockChoices = (): [string, string][] => Array.from({ length: MAX_SCALE_BAR_BLOCKS }, (_, i) => [String(i + 1), String(i + 1)]);

// MARK: the default calibration

export interface CalibrationSettingsHost {
  /** The app's default calibration now; null for pixels. */
  calibration(): Calibration | null;
  apply(next: Calibration | null): void;
}

/** A calibration number as a person writes it: six significant digits (1 / 168 mm is 0.00595238), the value itself unchanged. */
const shortNumber = (value: number): number => Number(value.toPrecision(6));

/**
 * The rows of the calibration chosen now, read at each draw (defineSettings, a group's `items` as a function): the
 * choice, then Pixel length and Real length for a known length, or Per pixel for a scale, then Aspect ratio. The real
 * length takes its unit as the Inspector's does (`typedLength`). Each is keyed for `settings <key> <value>`; Real length
 * and Per pixel are never shown together, so they share a key.
 */
export function calibrationSettings(host: CalibrationSettingsHost): SettingItemDefinition[] {
  const current = host.calibration();
  const items: SettingItemDefinition[] = [{ type: "choice", id: "calibration", name: "Calibration", tip: "The calibration of images that neither have their own nor follow a document's default.",
    default: "pixels", command: null, options: [{ id: "pixels", name: "Pixels" }, { id: "known", name: "Known length" }, { id: "scale", name: "Scale" }],
    value: () => host.calibration()?.mode ?? "pixels", set: (choice) => host.apply(choice === "pixels" ? null : startCalibration(choice as "known" | "scale", host.calibration())) }];
  if (!current) return items;
  const live = () => host.calibration() ?? current;
  // Restore defaults sets Calibration to Pixels, then the fields drawn with it: they have no calibration left to change.
  const change = (patch: Partial<Calibration>) => { const now = host.calibration(); if (now) host.apply({ ...now, ...patch }); };
  // A field shows the short number; leaving it unchanged sets nothing, so the stored value keeps every digit.
  const number = (id: string, name: string, key: "pixelLength" | "aspect", tip: string, max: number): SettingItemDefinition => ({ type: "number", id, name, tip,
    default: 1, min: 0, max, command: null, value: () => shortNumber(live()[key]), set: (value) => change({ [key]: value }) });
  // The row keeps the unit it was drawn with; a unit typed since is converted to it, and shown as typed.
  const unit: LengthUnit = current.unit;
  const length = (name: string, tip: string): SettingItemDefinition => ({ type: "number", id: "calibration-length", name, tip: `${tip} Type a unit to change it: nm, µm, mm, cm, m or in.`,
    default: 1, min: 0, max: 1e9, command: null, unit, units: LENGTH_UNITS,
    shownIn: () => (live().unit === unit ? null : live().unit),
    value: () => { const { realLength, unit: from } = live(); return shortNumber(from === unit ? realLength : convertQuantity(realLength, from, unit)); },
    set: (value, typed) => change(typedLength(value, unit, typed ?? null)) });
  if (current.mode === "known") items.push(number("calibration-pixels", "Pixel length", "pixelLength", "A distance on the original image, in pixels along x, such as a scale bar.", 1e9), length("Real length", "The real length of that distance."));
  else items.push(length("Per pixel", "The real width of one pixel."));
  items.push(number("calibration-aspect", "Aspect ratio", "aspect", "The height of a pixel over its width; 1 for square pixels.", 100));
  return items;
}

// MARK: a new plot's style

export interface PlotStyleHost {
  /** The names of the saved templates. */
  templates(): string[];
  /** The template new plots take; null or a removed one for the default. */
  chosen(): string | null | undefined;
  choose(name: string | null): unknown;
}

/**
 * A template's name as the Style row lists it. The shell checks a choice's names as interface text and the person names a
 * template freely, so a name it refuses (`splash`) is listed in quotation marks, and one refused even so by its place in
 * the list. The setting itself always holds the template's own name.
 */
function templateLabel(name: string, index: number): string {
  return [name, `“${name}”`].find((text) => !interfaceTextProblems(text, "label", "").length) ?? `Template ${index + 1}`;
}

/** Settings › Plots › New plots › Style: the look a new plot takes, the default or a saved template, read at each draw. */
export function newPlotStyleItem(host: PlotStyleHost): SettingItemDefinition {
  const quoted = (name: string) => (/\s/.test(name) ? `"${name}"` : name);
  return {
    type: "choice", id: "new-plot-style", name: "Style", tip: "The look a new plot takes: the default, or a template saved from a plot (its size, axes, legend and series styles).",
    default: "", options: () => [{ id: "", name: "Default" }, ...host.templates().map((name, index) => ({ id: name, name: templateLabel(name, index) }))],
    value: () => { const name = host.chosen(); return name && host.templates().includes(name) ? name : ""; },
    set: (next) => { host.choose(next || null); }, command: (next) => `plot template default ${next ? quoted(next) : "none"}`,
  };
}
