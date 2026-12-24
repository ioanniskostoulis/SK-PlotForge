// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The inspector's rows as the shell's parts (`forge-shell/app/parts`): spec helpers that fill the keys that are the same
// throughout the inspector and return a `RowPart` for a section's `rows`. They draw nothing; the shell draws each row
// with its controls.ts builder, each with its `tip`.
import { dateText, numberText, plainNumber, readDate, readNumber } from "forge-shell/app/formats";
import type { GroupPart, RowPart, SectionPart } from "forge-shell/app/parts";
import { parseQuantity } from "forge-shell/app/quantity";
import type { RenameOptions } from "forge-shell/app/rename";

// =====================================================================================================================
// DRAWN ROWS                                                                                  @anchor fields.drawn-rows
// =====================================================================================================================

let serial = 0;
let partOf: (id: string) => unknown = () => null;

/** Start a new parts list: its rows are numbered from 1. */
export function beginParts(): void {
  serial = 0;
}

/** Where drawn parts are found by id (`app.inspectorPart`). Set once by the Inspector. */
export function findPartsWith(find: (id: string) => unknown): void {
  partOf = find;
}

const elementOf = (built: unknown): HTMLElement | null => {
  const item = built as { element?: HTMLElement } | HTMLElement | null;
  return item === null ? null : item instanceof HTMLElement ? item : item.element ?? null;
};

/** What the shell drew for the part with this `id` (`{ element, set }` of a field, say); null before it is drawn. */
export function drawnPart<T = unknown>(id: string): T | null {
  return partOf(id) as T | null;
}

/** The row's drawn button `index`, for a menu to open under; null before the row is drawn. */
export function buttonOf(id: string, index: number): HTMLElement | null {
  return [...(elementOf(partOf(id))?.querySelectorAll("button") ?? [])][index] ?? null;
}

// =====================================================================================================================
// TWO NUMBERS IN ONE FIELD                                                            @anchor fields.two-numbers-in-one
// =====================================================================================================================

/** A number with the decimal mark chosen in Settings and no grouping: a space may part it from the next one. */
export const ungrouped = (value: number): string => String(value).replace(".", numberText(1.5).charAt(1));

/** Numbers as typed, parted by spaces, or by commas when the decimal mark is a point and nothing else parts them; NaN for one that cannot be read. */
export function readNumbers(text: string): number[] {
  const trimmed = text.trim(), spaced = trimmed.split(/,?[\s;]+,?/);
  return (spaced.length > 1 || ungrouped(1.5).includes(",") ? spaced : trimmed.split(",")).map(readNumber);
}

// =====================================================================================================================
// DATES                                                                                            @anchor fields.dates
// =====================================================================================================================

/** A worksheet's or axis' date (milliseconds in UTC, as cells are read) in the format chosen in Settings, with its time when it is not midnight. */
export function utcDateText(value: number): string {
  const date = new Date(value), time = date.toISOString().slice(11, 19).replace(/:00$/, "");
  return `${dateText(new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))}${time === "00:00" ? "" : ` ${time}`}`;
}

/** A date typed in the chosen format, or year first, with a time if there is one, as milliseconds in UTC; NaN when it cannot be read. */
export function readUtcDate(text: string): number {
  const date = readDate(text);
  return date ? Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()) : NaN;
}

// =====================================================================================================================
// ROWS                                                                                              @anchor fields.rows
// =====================================================================================================================

/** A read-only value row. */
export function readRow(label: string, value: string, tip: string | null = null): RowPart {
  return { part: "value", spec: { label, type: "text", value, unit: null, editable: "no", step: null, width: null, disabled: false, tip, onCommit: null } };
}

/** A value renamed in place; a refused name is reported and the last one stays. */
export function renameRow(label: string, rename: RenameOptions, tip: string | null = null, value: string = rename.current()): RowPart {
  return {
    part: "value",
    spec: {
      label, type: "text", value, unit: null, editable: "rename", step: null, width: "fill", disabled: false, tip,
      onCommit: (text) => {
        const next = String(text), problem = rename.validate?.(next);
        if (problem) { rename.onError?.(problem); return false; }
        rename.apply(next);
        return true;
      },
    },
  };
}

/** A number typed in place on a click, stepped by Up and Down; `problem` says why a number is refused. */
export function numberValueRow(label: string, value: number, unit: string | null, problem: (next: number) => string | null, apply: (next: number) => void, report: (message: string) => void, tip: string | null = null): RowPart {
  return {
    part: "value",
    spec: {
      label, type: unit === null ? "number" : "number+unit", value, unit, editable: "step", step: 1, width: "fill", disabled: false, tip,
      onCommit: (next) => {
        const why = problem(Number(next));
        if (why) { report(why); return false; }
        apply(Number(next));
        return true;
      },
    },
  };
}

/**
 * A text value typed in place on a click, as written (`value`), with the text its field opens with (`editText`) when that
 * differs; `check` says why typed text is refused, or null.
 */
export function textValueRow(label: string, value: string, check: (text: string) => string | null, apply: (text: string) => void, report: (message: string) => void, options: { tip?: string | null; editText?: string; disabled?: boolean; math?: true } = {}): RowPart {
  return {
    part: "value",
    spec: {
      label, type: "text", value, unit: null, editable: "rename", step: null, width: "fill", disabled: options.disabled ?? false, tip: options.tip ?? null,
      allowEmpty: true, math: options.math, editText: options.editText === undefined ? undefined : () => options.editText!,
      onCommit: (text) => {
        const next = String(text).trim(), why = check(next);
        if (why) { report(why); return false; }
        apply(next);
        return true;
      },
    },
  };
}

/** What a number with a unit may be, beyond a number its unit converts to. */
export interface QuantityLimits {
  /** Rounded to a whole number. */
  whole?: boolean;
  /** The least value taken, in the field's unit. */
  least?: number;
  /** The value must be greater than this, in the field's unit. */
  above?: number;
  /** The only units taken; every unit that converts to the field's when left out. */
  units?: readonly string[];
}

/** Typed text in plain form as a number in `unit`, within `limits`; NaN for one that cannot be read or is refused. */
export function readQuantity(text: string, unit: string, limits: QuantityLimits = {}): number {
  const read = parseQuantity(text, unit, limits.units ? { units: limits.units } : {});
  const value = limits.whole ? Math.round(read) : read;
  return value < (limits.least ?? -Infinity) || value <= (limits.above ?? -Infinity) ? NaN : value;
}

/** Why a number that reads is refused by its limits; null when the limits are not the reason (the shell then says why). */
export function limitReason(text: string, unit: string, limits: QuantityLimits): string | null {
  const plain = plainNumber(text) ?? "";
  if (!Number.isFinite(parseQuantity(plain, unit, limits.units ? { units: limits.units } : {})) || !Number.isNaN(readQuantity(plain, unit, limits))) return null;
  const bound = limits.above !== undefined ? `above ${numberText(limits.above)}` : `of ${numberText(limits.least!)} or more`;
  return `Enter a number ${bound}${unit ? `, in ${unit}` : ""}.`;
}

/**
 * A number field with its unit inside the value, read by the shell (`parseQuantity`): a bare number is in the unit shown,
 * and a unit that converts is taken (`5 mm` in a field in µm). `limits` says what else is refused, with the reason in
 * Messages. `convert` (a calibration) makes the unit typed the value's own: `apply` then gets it as its second argument,
 * with the value in the field's unit.
 */
export function unitRow(label: string, value: number, unit: string, format: (value: number, unit: string) => string, limits: QuantityLimits, apply: (value: number, typed: string | null) => void, tip: string | null = null, convert = false): RowPart {
  return {
    part: "unit",
    spec: {
      label, value, unit, width: "fill", disabled: false, tip, format, ...(limits.units ? { units: limits.units } : {}), ...(convert ? { shownIn: null } : {}),
      parse: (text, own) => readQuantity(text, own, limits), reason: (text, own) => limitReason(text, own, limits), onCommit: (next, typed) => apply(next, typed ?? null),
    },
  };
}

/** The limits of a length in whole pixels. */
export const WHOLE_PX: QuantityLimits = { whole: true, units: ["px"] };

/** A drop-down of `[value, label]` choices; a held value that is not among them is listed as itself. */
export function selectRow<T extends string>(label: string, choices: readonly (readonly [T, string])[], value: T, onChoose: (value: T) => void, options: { disabled?: boolean; tip?: string | null } = {}): RowPart {
  const disabled = options.disabled ?? false;
  const listed: readonly (readonly [string, string])[] = choices.some(([key]) => key === value) ? choices : [...choices, [value, value]];
  return {
    part: "dropdown", row: { label, width: "fill", disabled, tip: options.tip ?? null },
    spec: {
      label, value, disabled, choices: listed.map(([key, text]) => ({ type: "choice", value: key, label: text, colours: [] })),
      onChange: (chosen) => { if (chosen !== value) onChoose(chosen as T); },
    },
  };
}

export function checkRow(label: string, checked: boolean, onChange: (checked: boolean) => void, options: { disabled?: boolean; tip?: string | null } = {}): RowPart {
  return { part: "check", spec: { label, checked, disabled: options.disabled ?? false, tip: options.tip ?? null, onChange } };
}

/** A quiet note in place of a section's rows. */
export function emptyNote(text: string): RowPart {
  return { part: "note", spec: { kind: "empty", text } };
}

/** One button of a row, with its tooltip; `onClick` gets a function that finds the drawn button, to place a menu under it. */
export interface Action {
  label: string;
  primary?: boolean;
  disabled?: boolean;
  tip?: string;
  /** The button waits for the person (cells chosen in a worksheet). */
  waiting?: boolean;
  onClick: (button: () => HTMLElement | null) => void;
}

/** A row of 1 to 3 buttons; `group` inside a section's folding group. */
export function buttonRow(actions: readonly Action[], width: "full" | "group" = "full"): RowPart {
  const id = `p${++serial}`;
  return {
    id, part: "buttons",
    buttons: actions.map((action, index) => ({
      label: action.label, icon: null, kind: action.primary ? "primary" : "button", disabled: action.disabled ?? false, busy: null, waiting: action.waiting ?? false, tip: action.tip ?? null,
      row: [actions.length as 1 | 2 | 3, (index + 1) as 1 | 2 | 3], width, onClick: () => action.onClick(() => buttonOf(id, index)),
    })),
  };
}

/** A slider row: its readout can be typed in, and a drag or a typed value is one undoable change (`undo`). */
export function sliderRow(options: {
  id: string; label: string; value: number; min: number; max: number; step: number; reset: number | null; format: (value: number) => string;
  undo: { begin(): void; end(): void }; onChange: (value: number) => void; openRange?: (value: number) => boolean; tip?: string;
}): RowPart {
  const { id, label, value, min, max, step, reset, format, undo, onChange, openRange } = options;
  return {
    id, part: "slider",
    spec: { label, value, min, max, step, scale: "linear", ticks: [], labels: [], reset, format, disabled: false, tip: options.tip ?? null, undo, onChange, typeable: true, ...(openRange ? { openRange } : {}) },
  };
}

/** A range slider row with an end each side; a drag is one undoable change. */
export function rangeRow(options: {
  label: string; value: [number, number]; min: number; max: number; step: number; reset: [number, number]; format: (value: number) => string;
  undo: { begin(): void; end(): void }; onChange: (range: [number, number]) => void; tip?: string;
}): RowPart {
  const { label, value, min, max, step, reset, format, undo, onChange } = options;
  return { part: "range", spec: { label, value, min, max, step, wrap: false, format, reset, disabled: false, tip: options.tip ?? null, undo, onChange } };
}

/** Buttons that run a standard command (File › Import…, File › Export…): the command gives each label. */
export function commandRow(buttons: readonly { command: "file.import" | "file.export"; primary?: boolean; disabled: boolean; tip: string; onClick: () => void }[]): RowPart {
  return {
    id: `p${++serial}`, part: "buttons",
    buttons: buttons.map((button, index) => ({
      label: null, icon: null, kind: button.primary ? "primary" : "button", disabled: button.disabled, busy: null, tip: button.tip,
      row: [buttons.length as 1 | 2 | 3, (index + 1) as 1 | 2 | 3], width: "full", onClick: button.onClick, command: button.command,
    })),
  };
}

// =====================================================================================================================
// FOLDS                                                                                            @anchor fields.folds
// =====================================================================================================================

/** A plot's or an image's group of one row, popover or not, is that row of its section: a fold or a popover would hide nothing else. */
export function mergeSingles(section: SectionPart): SectionPart {
  const single = section.groups?.filter((group) => group.rows.length === 1) ?? [];
  if (!single.length) return section;
  return { ...section, rows: [...section.rows, ...single.flatMap((group) => group.rows)], groups: section.groups!.filter((group) => group.rows.length !== 1) };
}

/**
 * The inspector's one fold rule, for every part: a section's own rows are open, its first group in place is open and
 * the rest are folded. A popover group is one row and takes no part in it (GUIDELINES-CORE, Inspector). A group that
 * folds itself (`folded: true`, a fit's Start values and Look) stays folded.
 */
export function foldGroups(section: SectionPart): SectionPart {
  if (!section.groups?.length) return section;
  let first = true;
  const groups = section.groups.map((group): GroupPart => {
    if (group.popover || group.folded) return group;
    const open = first;
    first = false;
    return open ? group : { ...group, folded: true };
  });
  return { ...section, groups };
}
