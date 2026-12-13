// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The Placement group, the same in every mode (an image, a worksheet, a plot, several objects): X, Y, Width and
// Height in that order, whole pixels with "px" after them, each a field when it can be changed and a plain row when it
// cannot (an image's size is its pixels; a selection's box is read from its objects). An image adds its Angle, the turn
// its lever gives it.
import { numberText } from "forge-shell/app/formats";
import type { RowPart } from "forge-shell/app/parts";
import { readRow, unitRow } from "./fields";

export type PlacementKey = "x" | "y" | "width" | "height";
export type PlacementBox = Record<PlacementKey, number>;

export interface PlacementOptions {
  /** What is placed, for the tips: "the image", "the worksheet", "the plot", "the selection". */
  noun: string;
  box: PlacementBox;
  /** Set one value; left out, every row is read-only. */
  apply?: (key: PlacementKey, value: number) => void;
  /** Which of the four can be changed when `apply` is given; all by default. */
  editable?: readonly PlacementKey[];
  /** The least width and height, when they can be changed. */
  min?: { width: number; height: number };
  /** A tip to use in place of the standard one, by key. */
  tips?: Partial<Record<PlacementKey, string>>;
  /** What turns (an image): its angle in degrees clockwise, set in the Angle field after Height. */
  angle?: { value: number; apply: (degrees: number) => void };
}

const LABELS: Record<PlacementKey, string> = { x: "X", y: "Y", width: "Width", height: "Height" };
const KEYS: readonly PlacementKey[] = ["x", "y", "width", "height"];
const px = (value: number) => `${Math.round(value)} px`;

/** The Placement group's rows: X, Y, Width and Height as `unit` parts (read-only values where they cannot change), then Angle. */
export function placementRows(options: PlacementOptions): RowPart[] {
  const rows: RowPart[] = [];
  const { noun, box, apply } = options;
  const editable = new Set(apply ? options.editable ?? KEYS : []);
  const standard: Record<PlacementKey, string> = {
    x: `The left edge of ${noun} on the work surface, in pixels.`,
    y: `The top edge of ${noun} on the work surface, in pixels.`,
    width: `The width of ${noun} in pixels${editable.has("width") ? "; drag its bottom-right corner to resize it" : ""}.`,
    height: `The height of ${noun} in pixels${editable.has("height") ? "; drag its bottom-right corner to resize it" : ""}.`,
  };
  for (const key of KEYS) {
    const label = LABELS[key], tip = options.tips?.[key] ?? standard[key];
    if (!editable.has(key)) { rows.push(readRow(label, numberText(px(box[key])), tip)); continue; }
    const min = key === "width" ? options.min?.width ?? 1 : key === "height" ? options.min?.height ?? 1 : -Infinity;
    rows.push(unitRow(label, box[key], "px", px,
      (text) => { const match = /^\s*(-?\d+(?:\.\d+)?)\s*(px)?\s*$/i.exec(text); const value = match ? Math.round(Number(match[1])) : NaN; return value >= min ? value : NaN; },
      (value) => apply!(key, value), tip));
  }
  if (options.angle) {
    const turn = options.angle;
    rows.push(unitRow("Angle", turn.value, "°", (value) => `${Math.round(value * 100) / 100}°`,
      (text) => { const match = /^\s*(-?\d+(?:\.\d+)?)\s*°?\s*$/.exec(text); return match ? Number(match[1]) : NaN; },
      (value) => turn.apply(value),
      `How far ${noun} is turned on the work surface, in degrees clockwise; drag the lever above it to turn it, with Shift for 15° steps. Its pixels, regions and measurements are unchanged.`));
  }
  return rows;
}
