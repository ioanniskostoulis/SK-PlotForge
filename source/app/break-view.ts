// Licensed under the GNU General Public License v2 or later. See LICENSE.
// An axis' breaks in its Properties (OPEN-157): one Breaks group, folded, with Add break and each break in the order they were added, with its
// range, mark, gap and what happens to the data inside. Numbers are written and typed in the chosen format.
import { formatReason, numberText, readNumber } from "forge-shell/app/formats";
import type { GroupPart, RowPart } from "forge-shell/app/parts";
import { BREAK_GAP, BREAK_MARK_NAMES, BREAK_MARKS, breakProblem, newBreak, type AxisBreak, type AxisScale, type BreakMark, type PlotAxis } from "../engine";
import { buttonRow, readRow, selectRow, textValueRow } from "./fields";
import { dataColourRow } from "./fitting-view";

export interface BreakRowsHost {
  axis: PlotAxis;
  /** The axis as drawn without its breaks, which they must lie inside. */
  scale: AxisScale;
  edit(change: (breaks: AxisBreak[]) => AxisBreak[]): void;
  report(message: string): void;
  palette: string;
  used: readonly string[];
}

/** Whether an axis takes breaks: a linear axis of numbers, not linked. */
export const breakable = (axis: PlotAxis, scale: AxisScale): boolean => !axis.log && !axis.link && !scale.categories && scale.format !== "date";

/** A break for Add break: across the middle fifth of the widest stretch without one, on whole steps where they fit. */
export function nextBreak(scale: AxisScale, breaks: readonly AxisBreak[]): AxisBreak | null {
  const edges = [scale.min, ...[...breaks].sort((a, b) => a.from - b.from).flatMap((item) => [item.from, item.to]), scale.max];
  let best: [number, number] | null = null;
  for (let i = 0; i < edges.length; i += 2) if (!best || edges[i + 1] - edges[i] > best[1] - best[0]) best = [edges[i], edges[i + 1]];
  if (!best || !(best[1] > best[0])) return null;
  const [a, b] = best, span = b - a, step = scale.step > 0 && span / scale.step >= 5 ? scale.step : span / 10;
  const round = (value: number) => Number((Math.round(value / step) * step).toPrecision(12));
  let from = round(a + span * 0.4), to = round(a + span * 0.6);
  if (!(from > a && to < b && to > from)) { from = a + span * 0.4; to = a + span * 0.6; }
  return newBreak(from, to);
}

/** Breaks the Breaks group offers to add: each takes up to nine rows, and the axis' Properties hold 40 with their groups. */
export const BREAKS_SHOWN = 3;

/**
 * An axis' Breaks group: Add break, then each break's rows in the order they were added, each after a line naming it
 * (Break 2, 40 to 60) once there are several, and ending with Up, Down and Remove.
 */
export function breakSettings(host: BreakRowsHost): GroupPart {
  const breaks = host.axis.breaks ?? [], { scale, report } = host;
  const set = (index: number, patch: Partial<AxisBreak>) => host.edit((list) => list.map((item, at) => (at === index ? { ...item, ...patch } : item)));
  const add = nextBreak(scale, breaks), full = breaks.length >= BREAKS_SHOWN;
  const each = breaks.map((item, index): RowPart[] => {
    const others = breaks.filter((_, at) => at !== index), problem = breakProblem(item, scale, others);
    const value = (label: string, field: "from" | "to", tip: string): RowPart => textValueRow(label, numberText(item[field]), (text) => {
      const read = readNumber(text);
      if (!Number.isFinite(read)) return formatReason(text) ?? `Enter a number for ${label.toLowerCase()}.`;
      const next = { ...item, [field]: read };
      return breakProblem(next, scale, others);
    }, (text) => set(index, { [field]: readNumber(text) }), report, { tip, editText: numberText(item[field]) });
    const squeezed = item.data === "squeezed";
    return [
      ...(breaks.length > 1 ? [readRow(`Break ${index + 1}`, `${numberText(item.from)} to ${numberText(item.to)}`, "The rows below, to Remove, are this break's.")] : []),
      ...(problem ? [readRow("Status", "Not drawn", problem)] : []),
      value("From", "from", "Where the break starts, in the axis' values."),
      value("To", "to", "Where the break ends; the axis goes on from here."),
      selectRow<BreakMark>("Mark", BREAK_MARKS.map((mark) => [mark, BREAK_MARK_NAMES[mark]] as const), item.mark, (mark) => set(index, { mark }),
        { tip: "How the break is marked on both sides of the frame." }),
      textValueRow("Gap", `${numberText(item.gap)} %`, (text) => {
        const read = readNumber(text.replace(/%\s*$/, "").trim());
        return Number.isFinite(read) && read >= BREAK_GAP.least && read <= BREAK_GAP.most ? null : `Invalid gap. Enter a number from ${numberText(BREAK_GAP.least)} to ${numberText(BREAK_GAP.most)} per cent of the axis.`;
      }, (text) => set(index, { gap: readNumber(text.replace(/%\s*$/, "").trim()) }), report, { tip: "The length the break takes on the axis, in per cent of the axis.", editText: numberText(item.gap) }),
      selectRow<AxisBreak["data"]>("Data inside", [["hidden", "Hidden"], ["squeezed", "Squeezed"]], item.data, (data) => set(index, { data }),
        { tip: "Hidden leaves the data out, and lines stop at the break; Squeezed draws it in the gap, in grey or a colour." }),
      ...(squeezed ? [dataColourRow("The colour the squeezed data is drawn in; Automatic is grey.", {
        label: "Colour", palette: host.palette, index: 0, count: 1, colour: item.colour, used: host.used, custom: true, automatic: { label: "Grey", colour: "#9a9a9a" },
        onChange: (colour) => set(index, { colour }),
      })] : []),
      textValueRow("Step after", item.step === null ? "Auto" : numberText(item.step), (text) => {
        if (!text.trim()) return null;
        const read = readNumber(text);
        return Number.isFinite(read) && read > 0 ? null : formatReason(text) ?? "Invalid step. Enter a number above 0, or leave it empty for a round one.";
      }, (text) => set(index, { step: text.trim() ? readNumber(text) : null }), report,
      { tip: "The distance between major ticks after the break; empty picks a round step for that side, or the axis' Step when it is typed.", editText: item.step === null ? "" : numberText(item.step) }),
      buttonRow([
        { label: "Up", disabled: index === 0, tip: "Move the break up the list.", onClick: () => host.edit((list) => { const next = [...list]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next; }) },
        { label: "Down", disabled: index === breaks.length - 1, tip: "Move the break down the list.", onClick: () => host.edit((list) => { const next = [...list]; [next[index], next[index + 1]] = [next[index + 1], next[index]]; return next; }) },
        { label: "Remove", tip: "Take the break off the axis.", onClick: () => host.edit((list) => list.filter((_, at) => at !== index)) },
      ], "group"),
    ];
  });
  const adding = buttonRow([{ label: "Add break", disabled: !add || full,
    tip: full ? `The axis has ${BREAKS_SHOWN} breaks, the most offered here.` : add ? "Leave a stretch of the axis out, or squeeze it, with a mark on the frame." : "The axis has no room for another break.",
    onClick: () => { if (add) host.edit((list) => [...list, add]); } }]);
  return { key: "axis-breaks", title: "Breaks", folded: true, rows: [adding, ...each.flat()] };
}
