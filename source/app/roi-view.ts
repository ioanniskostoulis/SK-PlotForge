// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Regions of interest in the Measure pane and the toolbar: the image's regions as the shell's part lines, the selected region's name, box, exact area, pixel count and perimeter or length, and the region
// tools with their icons and keys. Fields come from the shell's kit.
import { CANVAS_TOOLS, type CanvasTool } from "forge-shell/app/canvas-tools";
import { createNote } from "forge-shell/app/controls";
import type { RowPart } from "forge-shell/app/parts";
import { showFieldPopover } from "forge-shell/app/context-menu";
import { createPartLine, createPartList, partMenu } from "forge-shell/app/properties";
import { validateName } from "forge-shell/app/rename";
import { CANVAS_TOOL_ICONS } from "forge-shell/app/tool-icons";
import { readRow, renameRow, unitRow } from "./fields";
import {
  formatArea, formatLength, formatMeasure, isBox, maskCount, roiArea, roiMask, roiPerimeter, type ProjectImage, type Roi, type RoiType, type Scale, type Shape,
} from "../engine";

// MARK: wording and tools

export const ROI_LABELS: Record<RoiType, string> = { rectangle: "Rectangle", ellipse: "Ellipse", polygon: "Polygon", freehand: "Freehand", line: "Line" };

/**
 * The region tools: the shell's icon (`CANVAS_TOOL_ICONS`) and bare tool key, the shell's canvas tool keys (`CANVAS_TOOLS`, on the Tool tier, only while no
 * text field has the focus).
 */
export const ROI_TOOLS: readonly { type: RoiType; key: string; icon: string }[] = [
  { type: "rectangle", key: CANVAS_TOOLS.rectangle.key, icon: CANVAS_TOOL_ICONS.rectangle },
  { type: "ellipse", key: CANVAS_TOOLS.ellipse.key, icon: CANVAS_TOOL_ICONS.ellipse },
  { type: "polygon", key: CANVAS_TOOLS.polygon.key, icon: CANVAS_TOOL_ICONS.polygon },
  { type: "freehand", key: CANVAS_TOOLS.freehand.key, icon: CANVAS_TOOL_ICONS.freehand },
  { type: "line", key: CANVAS_TOOLS.line.key, icon: CANVAS_TOOL_ICONS.line },
];
export const SELECT_KEY = CANVAS_TOOLS.select.key;
/** The Crop tool: drag a rectangle on an image, which adds a Crop step with its box. */
export const CROP_KEY = CANVAS_TOOLS.crop.key;
/** The shell's canvas tools PlotForge has, all seven: their letters go to nothing else (`toolKeyProblems`). */
export const PLOT_CANVAS_TOOLS = Object.keys(CANVAS_TOOLS) as readonly CanvasTool[];
export const CROP_ICON = CANVAS_TOOL_ICONS.crop;
export const SELECT_ICON = CANVAS_TOOL_ICONS.select;
export const CROP_LABEL = "Crop";
export const CROP_MODE_OBJECT = "crop area";

/** The mode label's object for each tool: `Draw rectangle. Press Esc to finish`. */
export const ROI_MODE_OBJECTS: Record<RoiType, string> = { rectangle: "rectangle", ellipse: "ellipse", polygon: "polygon", freehand: "freehand region", line: "line" };

// MARK: the sections

export interface RoiViewOptions {
  image: ProjectImage;
  /** The shape of the image's result, for the region's pixels; null while the image cannot be shown. */
  result: Pick<Shape, "widthPx" | "heightPx"> | null;
  scale: Scale;
  current: Roi | null;
  select(roiId: string): void;
  remove(roiId: string): void;
  rename(roiId: string, name: string): void;
  change(roiId: string, patch: Partial<Roi>): void;
  cropTo(roiId: string): void;
  report(message: string): void;
}

/**
 * The image's regions as part lines (select, and a menu with Rename…, Crop to region and Remove). The Measure pane hosts
 * it in a sub-pane of its own, which the shell lacks for a list. The selected region's rows are the inspector's Region
 * section (`regionRows`).
 */
// app-owned: OPEN-099
export function renderRegions(section: HTMLElement, options: RoiViewOptions): void {
  const current = options.current;
  const taken = (roi: Roi) => options.image.rois.filter((other) => other !== roi).map((other) => other.name);
  const lines = options.image.rois.map((roi) => {
    const line: HTMLDivElement = createPartLine({
      name: roi.name, detail: ROI_LABELS[roi.type], selected: roi.id === current?.id,
      select: () => options.select(roi.id),
      menu: () => partMenu({
        actions: [
          { label: "Rename…", action: () => { const box = line.getBoundingClientRect(); renameRegion(roi, taken(roi), box.left, box.bottom, options); } },
          options.result ? { label: "Crop to region", action: () => options.cropTo(roi.id) } : { label: "Crop to region", title: "The image must be shown before it can be cropped." },
        ],
        edit: [{ label: "Remove", action: () => options.remove(roi.id) }],
      }),
    });
    return line;
  });
  const list = createPartList("Regions", lines);
  if (!lines.length) list.append(createNote({ kind: "empty", text: "No regions." }));
  section.append(list);
}

/** Rename a region in the shell's field popover under its line. */
function renameRegion(roi: Roi, taken: readonly string[], x: number, y: number, options: RoiViewOptions): void {
  showFieldPopover(x, y, "Rename region", [{ label: "Name", value: roi.name }], ([name]) => {
    const problem = validateName(name, { taken });
    if (problem) return { field: 0, error: problem };
    options.rename(roi.id, name.trim());
    return null;
  });
}

/** The selected region's rows, for the inspector's Region section: its name, box (rectangles and ellipses), area, pixels, and perimeter or length. */
export function regionRows(options: Pick<RoiViewOptions, "image" | "result" | "scale" | "rename" | "change" | "report"> & { current: Roi }): RowPart[] {
  const { current: roi, image, scale } = options;
  const rows: RowPart[] = [renameRow("Name", {
    current: () => roi.name, label: "Region name",
    validate: (name) => validateName(name, { taken: image.rois.filter((other) => other !== roi).map((other) => other.name) }),
    apply: (name) => options.rename(roi.id, name.trim()), onError: options.report,
  }), readRow("Type", ROI_LABELS[roi.type])];
  if (isBox(roi)) {
    for (const [key, label, tip] of [["x", "X", "The left edge, in pixels of the result of the steps."], ["y", "Y", "The top edge, in pixels of the result of the steps."],
      ["width", "Width", "The width, in pixels."], ["height", "Height", "The height, in pixels."]] as const) {
      const positive = key === "width" || key === "height";
      rows.push(unitRow(label, roi[key], "px", (value, unit) => `${formatMeasure(value)} ${unit}`,
        (text) => { const match = /^\s*(-?\d*\.?\d+)\s*(px)?\s*$/i.exec(text); const value = match ? Number(match[1]) : NaN; return positive && !(value > 0) ? NaN : value; },
        (value) => options.change(roi.id, { [key]: value } as Partial<Roi>), tip));
    }
  }
  if (roi.type === "line") return [...rows, readRow("Length", formatLength(roiPerimeter(roi, scale), scale.unit))];
  const mask = options.result ? roiMask(roi, options.result) : null;
  rows.push(readRow("Area", formatArea(roiArea(roi, scale), scale.unit), "The exact area of the outline."),
    readRow("Pixels", mask ? String(maskCount(mask)) : "Not shown", "Pixels whose centres lie inside the region; measurements count these."),
    readRow("Perimeter", formatLength(roiPerimeter(roi, scale), scale.unit)));
  return rows;
}
