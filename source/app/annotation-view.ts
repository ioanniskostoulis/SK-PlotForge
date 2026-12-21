// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The Properties of annotations chosen on a plot (OPEN-209) or an image (OPEN-210), and their menu: what they are and say first, then where each point is and
// what it is held to, then the shell's line style. With several chosen, the rows they share set them all; one whose
// values differ says Mixed.
import { DEFAULT_LINE_STYLE, type LineEnd, type LineStyle } from "forge-shell/app/line-style";
import { dateReason } from "forge-shell/app/formats";
import type { GroupPart, RowPart } from "forge-shell/app/parts";
import { INK_PLACE, shapeColour, shapeContextMenu, type ShapeStyle } from "forge-shell/app/shape-style";
import type { MenuEntry } from "forge-shell/app/context-menu";
import { partMenu } from "forge-shell/app/properties";
import { PICTURE_INK, PICTURE_TEXT_MAX } from "../engine";
import { ANNOTATION_NAMES, annotationStyle, holdPoint, normalAngle, PLOT_STYLE, type Anchor, type AnnotationFrame, type AnnotationPoint, type LineAnnotation, type PlotAnnotation, type TextAnnotation } from "../engine";
import { readRow, readUtcDate, selectRow, textValueRow, utcDateText } from "./fields";
import { dataColourRow } from "./fitting-view";

export interface AnnotationRowsHost {
  /** The annotations chosen, at least one. */
  items: readonly PlotAnnotation[];
  /** What their places are worked out with, as the plot is drawn. */
  frame: AnnotationFrame;
  /** Change each annotation chosen, as one undoable edit. */
  edit(change: (item: PlotAnnotation) => PlotAnnotation): void;
  report(message: string): void;
  /** On an image: the size a text has by itself, in its pixels, which places and sizes are in too. */
  picture?: { size: number };
  /** The app's data palette, and the colours the plot or image already uses. */
  palette: string;
  used: readonly string[];
}

const MIXED = "Mixed";
type PointKey = "at" | "from" | "to";

/** The value all of them have; undefined when they differ. */
function shared<T>(values: readonly T[]): T | undefined {
  return values.every((value) => JSON.stringify(value) === JSON.stringify(values[0])) ? values[0] : undefined;
}

/** A number typed in place; `value` undefined shows Mixed, null what `automatic` says. Left empty it is automatic, or unchanged without one. */
export function numberRow(label: string, value: number | null | undefined, unit: string | null, tip: string, apply: (next: number | null) => void, options: { automatic?: string; problem?: (next: number) => string | null; report?: (message: string) => void } = {}): RowPart {
  return {
    part: "value",
    spec: {
      label, type: unit === null ? "number" : "number+unit", value: value ?? "", unit, editable: "step", step: 1, width: "fill", disabled: false, tip,
      allowEmpty: true, shownText: (shown) => (shown !== "" ? `${shown}${unit ? ` ${unit}` : ""}` : value === undefined ? MIXED : options.automatic ?? ""), editText: (shown) => String(shown),
      onCommit: (next) => {
        if (next === "") { if (options.automatic !== undefined) apply(null); return true; }
        const why = options.problem?.(Number(next));
        if (why) { options.report?.(why); return false; }
        apply(Number(next));
        return true;
      },
    },
  };
}

const pointOf = (item: PlotAnnotation, key: PointKey): AnnotationPoint => (item as unknown as Record<PointKey, AnnotationPoint>)[key];

/** One point's rows: for X and for Y, what it is held to and its value there. */
function pointRows(host: AnnotationRowsHost, key: PointKey): RowPart[] {
  const points = host.items.map((item) => pointOf(item, key));
  const change = (to: (point: AnnotationPoint) => AnnotationPoint) => host.edit((item) => ({ ...item, [key]: to(pointOf(item, key)) }));
  if (host.picture) return (["x", "y"] as const).map((axis) => numberRow(axis.toUpperCase(), shared(points.map((point) => (point[axis] as { data: number }).data)), "px",
    `In pixels of the result of the steps, from its ${axis === "x" ? "left edge" : "top edge down"}.`, (next) => { if (next !== null) change((point) => ({ ...point, [axis]: { data: next } })); }));
  return (["x", "y"] as const).flatMap((axis): RowPart[] => {
    const name = axis.toUpperCase(), holds = points.map((point) => ("data" in point[axis] ? "data" : "frame")), hold = shared<string>(holds);
    const rows: RowPart[] = [selectRow<string>(`${name} held to`, [["data", "Data"], ["frame", "Frame"]], hold ?? MIXED, (next) => { if (next !== MIXED) change((point) => holdPoint(point, axis, next as "data" | "frame", host.frame)); },
      { tip: `Data follows the ${axis === "x" ? "X" : "Y"} axis when its range changes; Frame keeps the place in the plot. Switching leaves it where it is.` })];
    if (!hold) return rows;
    const set = (anchor: Anchor) => change((point) => ({ ...point, [axis]: anchor }));
    if (hold === "frame") {
      const value = shared(points.map((point) => (point[axis] as { frame: number }).frame));
      return [...rows, numberRow(name, value === undefined ? undefined : Number((value * 100).toFixed(2)), "%", `From the ${axis === "x" ? "left" : "bottom"} edge of the axes (0 %) to the ${axis === "x" ? "right" : "top"} one (100 %); beyond them is outside.`, (next) => { if (next !== null) set({ frame: Number((next / 100).toFixed(4)) }); })];
    }
    const value = shared(points.map((point) => (point[axis] as { data: number }).data)), tip = `The place on the ${axis === "x" ? "X" : "Y"} axis, in its units.`;
    // On a date axis the place is a date, as the axis' own ends are.
    if (host.frame[axis].format === "date") {
      const text = value === undefined ? "" : utcDateText(value);
      return [...rows, textValueRow(name, text || MIXED, (next) => (next && Number.isNaN(readUtcDate(next)) ? `Invalid ${name}. ${dateReason(next)}` : null), (next) => { if (next) set({ data: readUtcDate(next) }); }, host.report, { tip, editText: text })];
    }
    return [...rows, numberRow(name, value, null, tip, (next) => { if (next !== null) set({ data: next }); })];
  });
}

/** A text's own rows: its words, a row per line, its size, its turn. */
function textRows(host: AnnotationRowsHost, texts: readonly TextAnnotation[]): RowPart[] {
  const edit = (change: (item: TextAnnotation) => TextAnnotation) => host.edit((item) => (item.kind === "text" ? change(item) : item));
  const words = shared(texts.map((item) => item.text)), lines = words?.split("\n") ?? [];
  const tip = `Text between $ signs is set as mathematics. Double-click the text on the ${host.picture ? "image" : "plot"} to type in it there, over several lines.`;
  const unit = host.picture ? "px" : "pt", most = host.picture ? PICTURE_TEXT_MAX : 144;
  return [
    ...(words === undefined ? [readRow("Text", MIXED, "The texts chosen differ; choose one to change its words.")]
      : lines.map((line, index) => textValueRow(lines.length === 1 ? "Text" : `Line ${index + 1}`, line || "None", (next) => (next || lines.length > 1 ? null : "Enter some text, or delete the annotation."),
        (next) => edit((item) => ({ ...item, text: item.text.split("\n").map((each, at) => (at === index ? next : each)).join("\n") })), host.report, { tip, editText: line }))),
    numberRow("Size", shared(texts.map((item) => item.size)), unit, host.picture ? "The text's size in pixels of the image; empty follows the size of the image." : "The text's size in points; empty takes the size of the plot's other text.", (next) => edit((item) => ({ ...item, size: next })),
      { automatic: `Auto (${host.picture?.size ?? PLOT_STYLE.textPt} ${unit})`, problem: (next) => (next > 0 && next <= most ? null : `Invalid size. Enter a number of ${host.picture ? "pixels" : "points"} above 0, at most ${most}.`), report: host.report }),
    numberRow("Angle", shared(texts.map((item) => item.angle)), "°", "The text's turn, counter-clockwise; drag its lever, with Shift in steps of 15°.", (next) => { if (next !== null) edit((item) => ({ ...item, angle: normalAngle(next) || 0 })); }),
  ];
}

/** The style a line has as the other kind: an arrow has a head, a line none. */
function asKind(item: LineAnnotation, kind: LineAnnotation["kind"]): LineAnnotation {
  const { start, end, ...style } = item.style, has = (mark: LineEnd | undefined) => !!mark && mark !== "none";
  if (kind === "line") return { ...item, kind, style };
  return { ...item, kind, style: has(start) || has(end) ? item.style : { ...style, end: "filled" } };
}

/** The Properties of the annotations chosen. */
export function annotationSettings(host: AnnotationRowsHost): { rows: RowPart[]; groups: GroupPart[] } {
  const { items } = host, texts = items.filter((item): item is TextAnnotation => item.kind === "text"), lines = items.filter((item): item is LineAnnotation => item.kind !== "text");
  const automatic = host.picture ? { label: "Edged white", colour: PICTURE_INK.fill } : { label: "Plot ink", colour: PLOT_STYLE.ink };
  const kind = shared(items.map((item) => item.kind)), several = items.length > 1;
  const rows: RowPart[] = [lines.length === items.length
    ? selectRow<string>("Kind", [["arrow", ANNOTATION_NAMES.arrow], ["line", ANNOTATION_NAMES.line]], kind ?? MIXED, (next) => { if (next !== MIXED) host.edit((item) => (item.kind === "text" ? item : asKind(item, next as LineAnnotation["kind"]))); }, { tip: "An arrow starts with a head at its end; either may have any line ends." })
    : readRow("Kind", kind ? ANNOTATION_NAMES[kind] : MIXED)];
  if (!lines.length) rows.push(...textRows(host, texts));
  // The line style has its own colour; texts, and texts with lines, take a colour row.
  if (texts.length) {
    const colours = items.map((item) => (item.kind === "text" ? item.colour : item.style.colour));
    rows.push(dataColourRow(several && shared(colours) === undefined ? "Their colours differ; choosing one sets them all." : host.picture ? "The colour; Edged white has a dark edge and reads on any picture." : "The colour; Plot ink is the axes' own.", {
      label: "Colour", palette: host.palette, index: 0, count: 1, colour: colours[0], used: host.used, custom: true, automatic,
      onChange: (colour) => host.edit((item) => (item.kind === "text" ? { ...item, colour } : { ...item, style: { ...item.style, colour } })),
    }));
    return { rows, groups: lines.length ? [] : [{ key: "annotation-place", title: "Placement", folded: true, rows: pointRows(host, "at") }] };
  }
  const shown = lines[0].style, differ = several && shared(lines.map((item) => item.style)) === undefined;
  const style: RowPart = {
    part: "lineStyle", row: { label: "Line", width: "fill", disabled: false, tip: differ ? "Their lines differ; what you change is set for all of them." : "The line's dash, width, colour and ends." },
    spec: {
      label: "Line", style: { ...DEFAULT_LINE_STYLE, ...shown }, palette: host.palette, index: 0, count: 1, used: host.used, automatic,
      // Only what was changed goes to the others, which keep the rest of their own.
      onChange: (next) => {
        const changed = (["dash", "width", "colour", "start", "end"] as const).filter((key) => (next[key] ?? "none") !== (shown[key] ?? "none"));
        host.edit((item) => (item.kind === "text" ? item : { ...item, style: changed.reduce<LineStyle>((made, key) => ({ ...made, [key]: next[key] }), item.style) }));
      },
    },
  };
  return { rows, groups: [{ key: "annotation-line", title: "Look", rows: [style] }, { key: "annotation-from", title: "Start point", folded: true, rows: pointRows(host, "from") }, { key: "annotation-to", title: "End point", folded: true, rows: pointRows(host, "to") }] };
}

export interface AnnotationMenuHost extends Pick<AnnotationRowsHost, "items" | "picture" | "palette" | "edit"> {
  /** Type in the one text chosen. */
  typeIn(id: string): void;
  remove(): void;
  properties(): void;
}

/** How an annotation looks as the shell's shape style, which its menu shows and changes. */
function shapeStyleOf(item: PlotAnnotation, size: number): ShapeStyle {
  const text = item.kind === "text", line = text ? annotationStyle("line") : item.style;
  return { colour: text ? item.colour : line.colour, fill: "none", dash: line.dash, width: line.width, start: line.start ?? "none", end: line.end ?? "none", size: text && item.size !== null ? item.size / size : 1 };
}

/**
 * The menu of the annotations chosen, the shell's for shapes (`shapeContextMenu`): Edit text, colour, line and ends, font
 * size; then Delete and Properties…. With several chosen it shows the first one's look and changes all of them.
 */
export function annotationMenu(host: AnnotationMenuHost): MenuEntry[] {
  const { items } = host, first = items[0];
  if (!first) return [];
  const size = host.picture?.size ?? PLOT_STYLE.textPt, place = { index: INK_PLACE, surface: host.picture ? "dark" as const : "light" as const, palette: host.palette };
  const same = items.every((item) => (item.kind === "text") === (first.kind === "text")), shown = shapeStyleOf(first, size);
  const onChange = (next: ShapeStyle) => {
    const changed = (key: keyof ShapeStyle) => JSON.stringify(next[key]) !== JSON.stringify(shown[key]);
    const colour = next.colour === null ? null : shapeColour(next.colour, place);
    host.edit((item) => {
      if (item.kind === "text") return { ...item, ...(changed("colour") ? { colour } : {}), ...(changed("size") ? { size: next.size === 1 ? null : Number((next.size * size).toFixed(1)) } : {}) };
      const style: LineStyle = { ...item.style, ...(changed("colour") ? { colour } : {}), ...(changed("dash") ? { dash: next.dash } : {}), ...(changed("width") ? { width: next.width ?? annotationStyle(item.kind).width } : {}), ...(changed("start") ? { start: next.start } : {}), ...(changed("end") ? { end: next.end } : {}) };
      return { ...item, style };
    });
  };
  return partMenu({
    actions: shapeContextMenu({
      shape: first.kind === "text" ? "text" : { kind: "line", points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }, style: shown, place, onChange,
      ...(same ? {} : { allow: ["colour"] }),
      ...(first.kind === "text" && items.length === 1 ? { edit: { kind: "text" as const, editing: false, edit: () => host.typeIn(first.id), finish: () => {} } } : {}),
    }),
    edit: [{ label: "Delete", key: "Backspace", action: () => host.remove() }],
    properties: () => host.properties(),
  });
}

/** The colours a plot's or an image's annotations are given, offered again by the colour menus. */
export const annotationColours = (items: readonly PlotAnnotation[]): string[] => [...new Set(items.map((item) => (item.kind === "text" ? item.colour : item.style.colour)).filter((colour): colour is string => !!colour))];
