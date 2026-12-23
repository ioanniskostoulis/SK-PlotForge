// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Regions of interest in the Measure pane and the toolbar: the image's regions as the list sub-pane's lines, the selected region's name, box, exact area, pixel count and perimeter or length, and the region
// tools with their icons and keys. Fields come from the shell's kit.
import { numberText } from "forge-shell/app/formats";
import { CANVAS_TOOLS, type CanvasTool } from "forge-shell/app/canvas-tools";
import type { RowPart } from "forge-shell/app/parts";
import type { MenuEntry } from "forge-shell/app/context-menu";
import type { RegionShape } from "forge-shell/app/canvas-overlay";
import { createShapeStyles, shapeContextMenu, type ShapePlace } from "forge-shell/app/shape-style";
import { nodeOperationProblem } from "forge-shell/app/node-menu";
import type { PaneListItem } from "forge-shell/app/menu-pane";
import { validateName } from "forge-shell/app/rename";
import { CANVAS_TOOL_ICONS } from "forge-shell/app/tool-icons";
import { readRow, renameRow, unitRow } from "./fields";
import {
  formatArea, formatLength, formatMeasure, isBox, isDefaultStyle, roiStyle, normalAngle, maskCount, roiArea, roiMask, roiPath, roiPerimeter, type ProjectImage, type Roi, type RoiType, type Scale, type Shape,
} from "../engine";

// =====================================================================================================================
// WORDING AND TOOLS                                                                  @anchor roi-view.wording-and-tools
// =====================================================================================================================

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
/** The tools that put an annotation on a plot (OPEN-155) or an image (OPEN-210), besides Line, which draws a line on a plot and a measuring region on an image. */
export type AnnotationTool = "arrow" | "text";
export const ANNOTATION_TOOLS: readonly { type: AnnotationTool; label: string; key: string; icon: string }[] = (["arrow", "text"] as const)
  .map((type) => ({ type, label: CANVAS_TOOLS[type].label, key: CANVAS_TOOLS[type].key, icon: CANVAS_TOOL_ICONS[type] }));
/** The shell's canvas tools PlotForge has, all nine: their letters go to nothing else (`toolKeyProblems`). */
export const PLOT_CANVAS_TOOLS = ["select", "crop", "rectangle", "ellipse", "polygon", "freehand", "line", "arrow", "text"] as const satisfies readonly CanvasTool[];
export const CROP_ICON = CANVAS_TOOL_ICONS.crop;
export const SELECT_ICON = CANVAS_TOOL_ICONS.select;
export const CROP_LABEL = "Crop";
export const CROP_MODE_OBJECT = "crop area";

/** The mode label's object for each tool: `Draw rectangle. Press Esc to finish`. */
export const ROI_MODE_OBJECTS: Record<RoiType, string> = { rectangle: "rectangle", ellipse: "ellipse", polygon: "polygon", freehand: "freehand region", line: "line" };

// =====================================================================================================================
// THE SECTIONS                                                                            @anchor roi-view.the-sections
// =====================================================================================================================

export interface RoiViewOptions {
  image: ProjectImage;
  /** The shape of the image's result, for the region's pixels; null while the image cannot be shown. */
  result: Pick<Shape, "widthPx" | "heightPx"> | null;
  scale: Scale;
  current: Roi | null;
  /** What the region at a place in the image's list takes its colour from. */
  place(index: number): ShapePlace;
  /** Type the region's name where it is drawn. */
  editName(roiId: string): void;
  /** The region's menu opened: it is drawn in its own colours until the next press. */
  menuOpened(roiId: string): void;
  select(roiId: string): void;
  remove(roiId: string): void;
  rename(roiId: string, name: string): void;
  change(roiId: string, patch: Partial<Roi>): void;
  cropTo(roiId: string): void;
  /** Fit the region's path again with fewer nodes. */
  simplify(roiId: string): void;
  /** Whether the region's handles or nodes show, and show them or put them away. */
  editing(roiId: string): boolean;
  edit(roiId: string, on: boolean): void;
  /** Make a rectangle or an ellipse a polygon with nodes. */
  convert(roiId: string): void;
  report(message: string): void;
}

/** The image's regions as the lines of the Measure pane's Regions sub-pane (`kind: "list"`): a name and its kind. */
export function regionItems(image: ProjectImage): PaneListItem[] {
  return image.rois.map((roi) => ({ id: roi.id, name: roi.name, detail: ROI_LABELS[roi.type] }));
}

/** The look a new region starts with: the last one chosen for its type, this session. */
export const newRegionStyles = createShapeStyles<RoiType>();

/**
 * A region's context menu: the shell's shape menu (`shapeContextMenu`: Resize or Edit nodes, Rename, Show or Hide name,
 * its look and Delete), with PlotForge's own actions as a group before Delete. The selected region's rows are the
 * inspector's Region section (`regionRows`).
 */
export function regionMenu(id: string, options: RoiViewOptions): MenuEntry[] {
  const index = options.image.rois.findIndex((item) => item.id === id), roi = options.image.rois[index];
  if (!roi) return [];
  const path = roiPath(roi), simplest = path && nodeOperationProblem(path, [], "simplify", true);
  const own: MenuEntry[] = [
    options.result ? { label: "Crop to region", action: () => options.cropTo(roi.id) } : { label: "Crop to region", title: "The image must be shown before it can be cropped." },
    ...(isBox(roi) ? [{ label: "Convert to nodes", action: () => options.convert(roi.id) }] : []),
    ...(path ? [simplest ? { label: "Simplify path", title: simplest } : { label: "Simplify path", action: () => options.simplify(roi.id) }] : []),
  ];
  const shape: RegionShape = isBox(roi) ? { kind: roi.type, box: { x: roi.x, y: roi.y, width: roi.width, height: roi.height } } : { kind: roi.type === "line" ? "line" : "polygon", points: roi.points.map(([x, y]) => ({ x, y })) };
  const entries = shapeContextMenu({
    shape: path && !isBox(roi) && roi.handles ? { kind: "path", path } : shape, style: roiStyle(roi), place: options.place(index),
    edit: { kind: path ? "path" : "box", editing: options.editing(roi.id), edit: () => options.edit(roi.id, true), finish: () => options.edit(roi.id, false) },
    label: { shown: roi.showName !== false, edit: () => options.editName(roi.id), show: (shown) => options.change(roi.id, { showName: shown ? undefined : false }) },
    remove: () => options.remove(roi.id),
    onChange: (style) => { newRegionStyles.keep(roi.type, style); options.change(roi.id, { style: isDefaultStyle(style) ? undefined : style }); },
  });
  const at = entries.findIndex((entry) => entry.label === "Delete");
  entries.splice(at < 0 ? entries.length : at, 0, ...own, { label: "", separator: true });
  options.menuOpened(roi.id);
  return entries;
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
    for (const [key, label, tip] of [["x", "X", "The left edge before it is turned, in pixels of the result of the steps."], ["y", "Y", "The top edge before it is turned, in pixels of the result of the steps."],
      ["width", "Width", "The width, in pixels."], ["height", "Height", "The height, in pixels."]] as const) {
      const positive = key === "width" || key === "height";
      rows.push(unitRow(label, roi[key], "px", (value, unit) => `${formatMeasure(value)} ${unit}`, { units: ["px"], ...(positive ? { above: 0 } : {}) },
        (value) => options.change(roi.id, { [key]: value } as Partial<Roi>), tip));
    }
    rows.push(unitRow("Angle", roi.angle ?? 0, "°", (value, unit) => `${Math.round(value * 100) / 100}${unit === "°" ? "" : " "}${unit}`, {},
      (value) => options.change(roi.id, { angle: Math.round(normalAngle(value) * 100) / 100 || undefined } as Partial<Roi>),
      "How far the region is turned about its centre, in degrees clockwise; or click the selected region and drag the lever above it, with Shift for 15° steps."));
  }
  if (!isBox(roi)) rows.push(readRow("Nodes", numberText(roi.points.length), "Click the selected region to show its nodes. Drag a node to move it; double-click the line to add one, or a node to curve it. Right-click a node for more."));
  if (roi.type === "line") return [...rows, readRow("Length", numberText(formatLength(roiPerimeter(roi, scale), scale.unit)))];
  const mask = options.result ? roiMask(roi, options.result) : null;
  rows.push(readRow("Area", numberText(formatArea(roiArea(roi, scale), scale.unit)), "The exact area of the outline."),
    readRow("Pixels", mask ? numberText(maskCount(mask)) : "Not shown", "Pixels whose centres lie inside the region; measurements count these."),
    readRow("Perimeter", numberText(formatLength(roiPerimeter(roi, scale), scale.unit))));
  return rows;
}
