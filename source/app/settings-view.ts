// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The wording of the app's settings and export options, which Settings and the export window (main.ts) show as
// the shell's rows, and the items of the default calibration and of a new plot's style.
import type { SettingItemDefinition } from "forge-shell/app/settings-block";
import type { SettingRow, SettingsSection } from "forge-shell/app/settings-dialog";
import { figureOptionSections, type FigureOptionsSource } from "forge-shell/app/export-settings";
import { convertQuantity } from "forge-shell/app/quantity";
import type { ChoiceShape } from "forge-shell/app/select-control";
import { CORNERS } from "forge-shell/app/standard-fields";
import { LENGTH_UNITS, MASK_COLOURS, MAX_SCALE_BAR_BLOCKS, PLOT_TEXT_SIZES, isScaleBarLength, type Calibration, type ExportOptions, type ImageSettings, type LengthUnit } from "../engine";
import { startCalibration, typedLength } from "./calibration-view";
import { GREY_METHOD_LABELS, THRESHOLD_METHOD_LABELS } from "./step-wording";

// =====================================================================================================================
// WORDING                                                                                 @anchor settings-view.wording
// =====================================================================================================================

export const THRESHOLD_MODE_LABELS: Record<ImageSettings["thresholdMode"], string> = { manual: "Manual", ...THRESHOLD_METHOD_LABELS };
export const MASK_COLOUR_LABELS: Record<keyof typeof MASK_COLOURS, string> = { magenta: "Magenta", orange: "Orange", blue: "Blue", cyan: "Cyan", green: "Green", yellow: "Yellow", red: "Red" };
export const FORMAT_LABELS: Record<ExportOptions["format"], string> = { png: "PNG", jpeg: "JPEG" };
export const SCALE_BAR_LABELS: Record<ExportOptions["scaleBar"], string> = { none: "None", ...Object.fromEntries(CORNERS.map(({ id, name }) => [id, name])) } as Record<ExportOptions["scaleBar"], string>;
export const SCALE_BAR_STYLE_LABELS: Record<ExportOptions["scaleBarStyle"], string> = { checkered: "Checkered", simple: "Simple" };
export const SCALE_BAR_SIZE_LABELS: Record<ExportOptions["scaleBarSize"], string> = { small: "Small", medium: "Medium", large: "Large" };
export const SCALE_BAR_TIPS = {
  style: "Checkered: two rows of black and white blocks, numbered below, as a map scale. Simple: a white bar with its length above.",
  length: "The bar's length in the image's unit (pixels when not calibrated); Auto is a round length near a fifth of the width. A fixed length keeps the bars of one figure alike.",
  blocks: "How many blocks a checkered bar has: the right half is one block and the rest is halved again, so 4 blocks of a 20 nm bar read 0, 2.5, 5, 10, 20.",
  size: "The bar's thickness and text, relative to the picture's shorter side, so pictures of one size get the same bar.",
};
export const scaleBarBlockChoices = (): [string, string][] => Array.from({ length: MAX_SCALE_BAR_BLOCKS }, (_, i) => [String(i + 1), String(i + 1)]);

/** Decimal places of the Results pane: smallest first; Automatic is placed after them by the shell. */
export const DECIMALS: { id: string; name: string }[] = [{ id: "auto", name: "Automatic" }, ...Array.from({ length: 10 }, (_, n) => ({ id: String(n), name: String(n) }))];
/** Point sizes to choose from, with the one set when it is not among them. */
export const sizeChoices = (current: number) => [...new Set([...PLOT_TEXT_SIZES, current])].sort((a, b) => a - b).map((size) => [String(size), `${size} pt`] as const);

// =====================================================================================================================
// THE IMAGE EXPORT WINDOW                                                 @anchor settings-view.the-image-export-window
// =====================================================================================================================

export interface ImageExportHost {
  /** The document's file options (format, JPEG quality) over Settings › Export (forge-shell `documentFigureOptions`). */
  figure: Pick<FigureOptionsSource, "value" | "set" | "formats" | "defaults">;
  /** The export options in effect now. */
  options(): ExportOptions;
  /** The values Restore defaults gives back. */
  defaults: ExportOptions;
  /** Change one option where it is in effect (the document's own value or the app's). */
  change<K extends keyof ExportOptions>(key: K, value: ExportOptions[K]): void;
  /** The image's length unit, px when not calibrated. */
  unit: string;
}

const labelled = <T extends string>(labels: Record<T, string>) => Object.entries(labels) as [T, string][];

/**
 * The export window's options for images: the shell's for a picture at its own pixels (the document's format and JPEG
 * quality), then PlotForge's overlays and calibration bar, whose rows are there while one is drawn. Length is a number
 * in the image's unit, Auto for a round length; a length typed in another unit is converted to it.
 */
export function imageExportSections(host: ImageExportHost): SettingsSection[] {
  const now = host.options;
  const choice = <K extends keyof ExportOptions>(option: K, key: string, label: string, tip: string, choices: readonly (readonly [string, string])[], shape: ChoiceShape = { kind: "fixed" }): SettingRow => ({
    kind: "select", key, label, tip, choices, shape, value: () => String(now()[option]), default: String(host.defaults[option]),
    set: (next) => host.change(option, (typeof host.defaults[option] === "number" ? Number(next) : next) as ExportOptions[K]),
  });
  const length: SettingRow = {
    kind: "number", key: "bar-length", label: "Length", tip: SCALE_BAR_TIPS.length, min: 0, unit: host.unit, units: host.unit === "px" ? ["px"] : LENGTH_UNITS,
    // Always shown in the image's unit: 0.05 mm typed for a µm image reads 50 µm.
    shownIn: () => host.unit, auto: { value: 0, word: "Auto" }, default: 0,
    value: () => now().scaleBarLength ?? 0,
    set: (value) => host.change("scaleBarLength", isScaleBarLength(value) ? value : null),
  };
  return [
    ...figureOptionSections({ ...host.figure, key: "image", picture: true }),
    { title: "Picture", rows: [{ kind: "check", key: "overlays", label: "Show overlays", tip: "Draw the phases, region outlines, texts and arrows into the picture; a picture with overlays is 8-bit RGB.",
      value: () => now().includeOverlays, set: (on) => host.change("includeOverlays", on), default: host.defaults.includeOverlays }] },
    { title: "Calibration bar", rows: [
      choice("scaleBar", "bar", "Position", "The corner the bar is drawn into, or None; a picture with a bar is 8-bit RGB.", labelled(SCALE_BAR_LABELS), { kind: "fixed", lead: ["none"] }),
      ...(now().scaleBar === "none" ? [] : [
        choice("scaleBarStyle", "bar-style", "Style", SCALE_BAR_TIPS.style, labelled(SCALE_BAR_STYLE_LABELS)), length,
        ...(now().scaleBarStyle === "checkered" ? [choice("scaleBarBlocks", "bar-blocks", "Blocks", SCALE_BAR_TIPS.blocks, scaleBarBlockChoices(), { kind: "natural" })] : []),
        choice("scaleBarSize", "bar-size", "Bar size", SCALE_BAR_TIPS.size, labelled(SCALE_BAR_SIZE_LABELS)),
      ]),
    ] },
  ];
}

// =====================================================================================================================
// THE DEFAULT CALIBRATION                                                 @anchor settings-view.the-default-calibration
// =====================================================================================================================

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
    default: "pixels", command: null, options: [{ id: "pixels", name: "Pixels" }, { id: "known", name: "Known length" }, { id: "scale", name: "Scale" }], shape: { kind: "fixed" },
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

// =====================================================================================================================
// A NEW PLOT'S STYLE                                                                 @anchor settings-view.a-new-plot-s
// =====================================================================================================================

export interface PlotStyleHost {
  /** The names of the saved templates. */
  templates(): string[];
  /** The template new plots take; null or a removed one for the default. */
  chosen(): string | null | undefined;
  choose(name: string | null): unknown;
}

/** Settings › Plots › New plots › Style: the look a new plot takes, the default or a saved template, read at each draw. */
export function newPlotStyleItem(host: PlotStyleHost): SettingItemDefinition {
  const quoted = (name: string) => (/\s/.test(name) ? `"${name}"` : name);
  return {
    type: "choice", id: "new-plot-style", name: "Style", tip: "The look a new plot takes: the default, or a template saved from a plot (its size, axes, legend and series styles).",
    default: "", ownNames: true, shape: { kind: "names" }, options: () => [...host.templates().map((name) => ({ id: name, name })), { id: "", name: "Default" }],
    value: () => { const name = host.chosen(); return name && host.templates().includes(name) ? name : ""; },
    set: (next) => { host.choose(next || null); }, command: (next) => `plot template default ${next ? quoted(next) : "none"}`,
  };
}
