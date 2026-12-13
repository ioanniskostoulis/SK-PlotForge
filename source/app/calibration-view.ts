// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The inspector's Calibration rows, for the selected image or for the document's default: how the scale is
// given (a known length, units per pixel, the document's default, or pixels), its fields, and what it gives (the size
// of one pixel and of the image after its steps). Fields come from the shell's kit.
import { numberText } from "forge-shell/app/formats";
import type { RowPart } from "forge-shell/app/parts";
import {
  calibrationProblem, directScale, formatLength, formatMeasure, knownLength, LENGTH_UNITS, type Calibration, type ImageCalibration, type LengthUnit, type Scale,
} from "../engine";
import { buttonRow, readRow, selectRow, unitRow } from "./fields";

// MARK: wording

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

/** A positive number, with or without the field's unit after it; NaN otherwise. */
export function parsePositive(text: string, unit: string): number {
  const match = /^\s*(\d*\.?\d+(?:e[-+]?\d+)?)\s*(\S*)\s*$/i.exec(text);
  if (!match || (match[2] && match[2] !== unit && !(unit === "µm" && match[2] === "um"))) return NaN;
  const value = Number(match[1]);
  return value > 0 ? value : NaN;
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

// MARK: the section

export interface CalibrationViewOptions {
  /** "image": the choice includes the document's default; "document": the default itself. */
  target: "image" | "document";
  own: ImageCalibration;
  documentDefault: Calibration | null;
  /** The scale of the image's result after its steps, and its size in pixels; image only. */
  result?: { scale: Scale; widthPx: number; heightPx: number };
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
  }, { tip: target === "image" ? "Lengths and areas of this image are reported in these units; pixels never change." : "The calibration of images that follow the document's default." }));
  if (own && own !== "pixels") rows.push(...fieldRows(own, options));
  else if (choice === "document") rows.push(readRow("Default", calibrationSummary(options.documentDefault, numberText), "Set the default with nothing selected."));
  if (options.result) {
    const { scale, widthPx, heightPx } = options.result;
    rows.push(readRow("Pixel size", pixelSizeText(scale, numberText)), readRow("Size", `${numberText(formatMeasure(widthPx * scale.x))} × ${numberText(formatLength(heightPx * scale.y, scale.unit))}`));
  }
  return rows;
}

/** The fields of a known length or a scale, then the unit and the aspect ratio. */
function fieldRows(calibration: Calibration, options: CalibrationViewOptions): RowPart[] {
  const rows: RowPart[] = [];
  const change = (patch: Partial<Calibration>, label: string) => {
    const next = { ...calibration, ...patch };
    const problem = calibrationProblem(next);
    if (problem) { options.report(`Invalid ${label}. ${problem}`); return; }
    options.apply(next);
  };
  const field = (label: string, key: "pixelLength" | "realLength" | "aspect", unit: string, tip: string) => {
    rows.push(unitRow(label, calibration[key], unit, (value, u) => (u ? formatLength(value, u) : formatMeasure(value)), parsePositive, (value) => change({ [key]: value }, label.toLowerCase()), tip));
  };
  if (calibration.mode === "known" && calibration.line !== undefined) {
    rows.push(readRow("Pixel length", numberText(`${formatMeasure(calibration.pixelLength)} px`), "The length of the line, in pixels along x of the original image; it follows the line."), readRow("From line", options.followedLine ?? "Removed"));
    field("Real length", "realLength", calibration.unit, "The real length of the line, such as the length printed on a scale bar.");
  } else if (calibration.mode === "known") {
    field("Pixel length", "pixelLength", "px", "A distance on the original image, in pixels along x, such as a scale bar.");
    field("Real length", "realLength", calibration.unit, "The real length of that distance.");
  } else {
    field("Per pixel", "realLength", calibration.unit, "The real width of one pixel.");
  }
  rows.push(selectRow("Unit", LENGTH_UNITS.map((value): [LengthUnit, string] => [value, value]), calibration.unit, (unit) => change({ unit }, "unit")));
  field("Aspect ratio", "aspect", "", "The height of a pixel over its width; 1 for square pixels.");
  return rows;
}
