// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The inspector's Display rows: the lookup table of a grey image, Custom's colours, and the display range
// (brightness and contrast) as two sliders with a live preview, Auto (0.35% saturated) and Reset. Display only:
// values, measurements and data exports never change.
import type { RowPart } from "forge-shell/app/parts";
import { autoRange, DEFAULT_DISPLAY, displayProblem, histogram, maxValue, type DisplaySettings, type LutName, type Raster } from "../engine";
import { buttonRow, readRow, selectRow, sliderRow } from "./fields";

export const LUT_LABELS: Record<LutName, string> = {
  grays: "Grays", inverted: "Inverted", blackWhite: "Black and white", fire: "Fire", ice: "Ice", spectrum: "Spectrum", custom: "Custom",
};

/** Custom colours from text: two to five `#rrggbb` separated by spaces or commas; null otherwise. */
export function parseStops(text: string): string[] | null {
  const stops = text.trim().split(/[\s,]+/).filter(Boolean).map((stop) => (stop.startsWith("#") ? stop : `#${stop}`).toLowerCase());
  return stops.length >= 2 && stops.length <= 5 && stops.every((stop) => /^#[0-9a-f]{6}$/.test(stop)) ? stops : null;
}

/** The display range of every pixel's counted values, over all channels. */
function allCounts(raster: Raster): Float64Array {
  if (raster.channels === 1) return histogram(raster);
  const counts = new Float64Array(maxValue(raster.bitDepth) + 1);
  for (const v of raster.data) counts[v]++;
  return counts;
}

export interface DisplayViewOptions {
  display: DisplaySettings | undefined;
  working: Raster | null;
  set(next: DisplaySettings | undefined): void;
  beginPreview(): string;
  preview(next: DisplaySettings): void;
  endPreview(before: string): void;
  report(message: string): void;
  /** What the drawn slider with this id gave (`app.inspectorPart`), to show a value the preview kept from crossing the other end. */
  slider(id: string): { set(value: number): void } | null;
}

/** The Display group's rows: Auto and Reset first, then the lookup table, Custom's colours and the display range. */
export function displayRows(options: DisplayViewOptions): RowPart[] {
  const { working } = options;
  const display = options.display ?? DEFAULT_DISPLAY;
  if (!working) return [readRow("Display", "Not shown")];
  const M = maxValue(working.bitDepth);
  const apply = (next: DisplaySettings) => {
    const problem = displayProblem(next, working.bitDepth);
    if (problem) { options.report(problem); return; }
    const plain = next.lut === "grays" && next.min === null && next.max === null;
    options.set(plain ? undefined : next);
  };
  const rows: RowPart[] = [buttonRow([
    { label: "Auto", tip: "Stretch the display over the values, leaving 0.35% of the pixels saturated.", onClick: () => {
      const range = autoRange(allCounts(working));
      if (!range) { options.report("The image has one value, so it has no range to stretch."); return; }
      apply({ ...display, ...range });
    } },
    { label: "Reset", disabled: !options.display, tip: "Draw the image plainly: Grays over its whole depth.", onClick: () => options.set(undefined) },
  ], "group")];
  if (working.channels === 1) {
    rows.push(selectRow("Lookup table", Object.entries(LUT_LABELS) as [LutName, string][], display.lut, (lut) => apply({ ...display, lut }), { tip: "The colours grey values are drawn in; display only." }));
    if (display.lut === "custom") {
      // The field's border is red while the text is not two to five colours; only valid text is applied.
      rows.push({
        part: "text",
        spec: {
          label: "Colours", type: "text", value: display.stops.join(" "), width: "fill", disabled: false,
          validate: (text) => !!parseStops(text), onCommit: (text) => apply({ ...display, stops: parseStops(String(text))! }),
        },
      });
    }
  } else {
    rows.push(readRow("Lookup table", "Own colours", "A colour image keeps its colours; the display range applies to each channel."));
  }
  const min = display.min ?? 0, max = display.max ?? M;
  for (const key of ["min", "max"] as const) {
    let before = "";
    const label = key === "min" ? "Minimum" : "Maximum";
    const id = `display-${key}`;
    rows.push(sliderRow({
      id, label, value: key === "min" ? min : max, min: 0, max: M, step: 1, reset: key === "min" ? 0 : M, format: (value) => String(Math.round(value)),
      undo: { begin: () => { before = options.beginPreview(); }, end: () => options.endPreview(before) },
      onChange: (value) => {
        const next = { ...display, min, max, [key]: Math.round(value) };
        if (next.min >= next.max) { if (key === "min") next.min = next.max - 1; else next.max = next.min + 1; options.slider(id)?.set(next[key]); }
        options.preview(next);
      },
      tip: key === "min" ? "Values at or below this are drawn as the table's first colour." : "Values at or above this are drawn as the table's last colour.",
    }));
  }
  return rows;
}
