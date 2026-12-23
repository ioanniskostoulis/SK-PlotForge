// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The inspector's Calibration rows, for the selected image or for the document's default: how the scale is
// given (a known length, units per pixel, the document's default, or pixels), its fields, and what it gives (the size
// of one pixel and of the image after its steps). Fields come from the shell's kit.
import { numberText } from "forge-shell/app/formats";
import type { RowPart } from "forge-shell/app/parts";
import { convertQuantity } from "forge-shell/app/quantity";
import {
  calibrationProblem, directScale, formatLength, formatMeasure, knownLength, LENGTH_UNITS, type Calibration, type ImageCalibration, type LengthUnit, type Scale,
} from "../engine";
import { buttonRow, readRow, selectRow, unitRow } from "./fields";

// =====================================================================================================================
// WORDING                                                                              @anchor calibration-view.wording
// =====================================================================================================================

export type CalibrationChoice = "document" | "known" | "scale" | "pixels";
export const CHOICE_LABELS: Record<CalibrationChoice, string> = { document: "Document", known: "Known length", scale: "Scale", pixels: "Pixels" };

/** A calibration in a few words: `200 px = 50 µm`, `0.25 µm per pixel`, with the aspect ratio when it is not 1. */
export function calibrationSummary(calibration: Calibration | null, write: (text: string) => string = String): string {
  if (!calibration) return "Pixels";
  const base = calibration.mode === "known"
    ? `${write(formatMeasure(calibration.pixelLength))} px = ${write(formatLength(calibration.realLength, calibration.unit))}`
    : `${write(formatLength(calibration.realLength, calibration.unit))} per pixel`;
  return calibration.aspect === 1 ? base : `${base}, aspect ${write(formatMeasure(calibration.aspect))}`;
}

/** The size of one pixel: `0.25 µm`, or `0.1 × 0.2 mm` when it is not square. */
export function pixelSizeText(scale: Scale, write: (text: string) => string = String): string {
  return scale.x === scale.y ? write(formatLength(scale.x, scale.unit)) : `${write(formatMeasure(scale.x))} × ${write(formatLength(scale.y, scale.unit))}`;
}

/**
 * A real length as a calibration holds it: `value` is in `unit`, and the unit it was typed in becomes the calibration's
 * (5000 µm typed as `5 mm` is 5 in mm); null keeps the unit.
 */
export function typedLength(value: number, unit: LengthUnit, typed: string | null): Pick<Calibration, "realLength" | "unit"> {
  const next = (typed && parseUnit(typed)) || unit;
  return { realLength: next === unit ? value : convertQuantity(value, unit, next), unit: next };
}

/** A unit as typed: the six units, with `um` for µm. */
export function parseUnit(text: string): LengthUnit | null {
  const unit = text === "um" ? "µm" : text;
  return (LENGTH_UNITS as readonly string[]).includes(unit) ? unit as LengthUnit : null;
}

/** The calibration a choice starts from: the current scale kept where there is one, else 1 µm per pixel. */
export function startCalibration(choice: "known" | "scale", from: Calibration | null): Calibration {
  if (!from) return choice === "known" ? knownLength(1, 1, "µm") : directScale(1, "µm");
  return choice === "known" ? { ...from, mode: "known" } : directScale(from.realLength / from.pixelLength, from.unit, from.aspect);
}

// =====================================================================================================================
// THE SECTION                                                                      @anchor calibration-view.the-section
// =====================================================================================================================

export interface CalibrationViewOptions {
  /** "image": the choice includes the document's default; "document": the default itself. */
  target: "image" | "document";
  own: ImageCalibration;
  documentDefault: Calibration | null;
  /** The scale of the image's result after its steps, and its size in pixels; image only. */
  result?: { scale: Scale; widthPx: number; heightPx: number };
  /** The image's size as read; image only. */
  source?: { widthPx: number; heightPx: number };
  apply(next: ImageCalibration): void;
  report(message: string): void;
  /** Image only: the selected region when it is a line, and the name of the line the calibration follows. */
  selectedLine?: { id: string; name: string } | null;
  followedLine?: string | null;
  useLine?(roiId: string): void;
}

/** The Calibration section's rows, for the selected image or for the document's default. */
export function calibrationRows(options: CalibrationViewOptions): RowPart[] {
  const { own, target } = options;
  const rows: RowPart[] = [];
  const choice: CalibrationChoice = own === "pixels" ? "pixels" : own ? own.mode : target === "image" ? "document" : "pixels";
  const choices: CalibrationChoice[] = target === "image" ? ["document", "known", "scale", "pixels"] : ["pixels", "known", "scale"];
  // Use selected line is the section's action only while a line is selected; drawing one is the Line tool's.
  if (target === "image" && options.useLine && options.selectedLine) {
    const line = options.selectedLine;
    rows.push(buttonRow([{ label: "Use selected line", tip: `Take the pixel length from ${line.name}, then enter its real length; the scale follows the line.`, onClick: () => options.useLine!(line.id) }]));
  }
  rows.push(selectRow("Calibration", choices.map((value): [CalibrationChoice, string] => [value, CHOICE_LABELS[value]]), choice, (next) => {
    const current = own && own !== "pixels" ? own : options.documentDefault;
    options.apply(next === "document" ? null : next === "pixels" ? (target === "image" ? "pixels" : null) : startCalibration(next, current));
  }, { tip: target === "image" ? "Lengths and areas of this image are reported in these units; pixels never change. Document default follows the calibration set with nothing selected." : "The calibration of images that follow the document's default." }));
  if (own && own !== "pixels") rows.push(...fieldRows(own, options));
  if (options.result) {
    const { scale, widthPx, heightPx } = options.result;
    rows.push(readRow("Pixel size", pixelSizeText(scale, numberText)));
    // Uncalibrated and uncut, the size is the Image section's Pixels.
    if (scale.unit !== "px" || widthPx !== options.source?.widthPx || heightPx !== options.source.heightPx) rows.push(readRow("Size", `${numberText(formatMeasure(widthPx * scale.x))} × ${numberText(formatLength(heightPx * scale.y, scale.unit))}`));
  }
  return rows;
}

/** The fields of a known length or a scale, then the aspect ratio; the real length carries the unit. */
function fieldRows(calibration: Calibration, options: CalibrationViewOptions): RowPart[] {
  const rows: RowPart[] = [];
  const change = (patch: Partial<Calibration>, label: string) => {
    const next = { ...calibration, ...patch };
    const problem = calibrationProblem(next);
    if (problem) { options.report(`Invalid ${label}. ${problem}`); return; }
    options.apply(next);
  };
  const write = (value: number, unit: string) => (unit ? formatLength(value, unit) : formatMeasure(value));
  const pixels = () => rows.push(unitRow("Pixel length", calibration.pixelLength, "px", write, { above: 0, units: ["px"] }, (pixelLength) => change({ pixelLength }, "pixel length"),
    "A distance on the original image, in pixels along x, such as a scale bar."));
  const length = (label: string, tip: string) => rows.push(unitRow(label, calibration.realLength, calibration.unit, write, { above: 0, units: LENGTH_UNITS },
    (value, typed) => change(typedLength(value, calibration.unit, typed), label.toLowerCase()), `${tip} Type a unit to change it: nm, µm, mm, cm, m or in.`, true));
  if (calibration.mode === "known" && calibration.line !== undefined) {
    rows.push(readRow("Pixel length", numberText(`${formatMeasure(calibration.pixelLength)} px`), "The length of the line, in pixels along x of the original image; it follows the line."), readRow("From line", options.followedLine ?? "Removed"));
    length("Real length", "The real length of the line, such as the length printed on a scale bar.");
  } else if (calibration.mode === "known") {
    pixels();
    length("Real length", "The real length of that distance.");
  } else {
    length("Per pixel", "The real width of one pixel.");
  }
  rows.push(unitRow("Aspect ratio", calibration.aspect, "", write, { above: 0 }, (aspect) => change({ aspect }, "aspect ratio"), "The height of a pixel over its width; 1 for square pixels."));
  return rows;
}
