// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The inspector's rows as the shell's parts (`forge-shell/app/parts`): spec helpers that fill the keys that are the same
// throughout the inspector and return a `RowPart` for a section's `rows`. They draw nothing; the shell draws each row
// with its controls.ts builder.
//
// The specs of the shell's controls carry no tooltip except a value row's. A row's tip, and a class the app adds to a
// row (a button waiting for cells), are therefore kept here by the row's part id and set on the drawn row after the
// shell has drawn it (`applyDecorations`, through `app.inspectorPart`).
import type { RowPart } from "forge-shell/app/parts";
import type { RenameOptions } from "forge-shell/app/rename";
import { setTip } from "forge-shell/app/tips";

// MARK: what the app adds to drawn rows

interface Decoration {
  /** The row's tip (a value row's is in its spec); for a buttons part, one per button. */
  tip?: string;
  buttonTips?: readonly (string | undefined)[];
  /** A class on the drawn row, or on its buttons by index. */
  buttonClasses?: Readonly<Record<number, string>>;
}

/** What one `Inspector.parts()` call prepared: decorations by part id, and what its own parts show (for the key). */
export interface Prepared { decorations: Map<string, Decoration>; owned: string[] }

let current: Prepared = { decorations: new Map(), owned: [] };
let serial = 0;
let partOf: (id: string) => unknown = () => null;

/** Start a new parts list: its rows are numbered from 1 and their decorations collected. */
export function beginParts(): Prepared {
  serial = 0;
  current = { decorations: new Map(), owned: [] };
  return current;
}

/** Where drawn parts are found by id (`app.inspectorPart`). Set once by the Inspector. */
export function findPartsWith(find: (id: string) => unknown): void {
  partOf = find;
}

const elementOf = (built: unknown): HTMLElement | null => {
  const item = built as { element?: HTMLElement } | HTMLElement | null;
  return item === null ? null : item instanceof HTMLElement ? item : item.element ?? null;
};

/** Set the tips and classes of `prepared` on the rows the shell drew. */
// app-owned: OPEN-096
export function applyDecorations(prepared: Prepared): void {
  for (const [id, item] of prepared.decorations) {
    const element = elementOf(partOf(id));
    if (!element) continue;
    if (item.tip) setTip(element, item.tip);
    const buttons = [...element.querySelectorAll("button")];
    item.buttonTips?.forEach((tip, index) => { if (tip && buttons[index]) setTip(buttons[index], tip); });
    for (const [index, name] of Object.entries(item.buttonClasses ?? {})) buttons[Number(index)]?.classList.add(name);
  }
}

/** What the shell drew for the part with this `id` (`{ element, set }` of a field, say); null before it is drawn. */
export function drawnPart<T = unknown>(id: string): T | null {
  return partOf(id) as T | null;
}

/** The row's drawn button `index`, for a menu to open under; null before the row is drawn. */
export function buttonOf(id: string, index: number): HTMLElement | null {
  return [...(elementOf(partOf(id))?.querySelectorAll("button") ?? [])][index] ?? null;
}

function decorated(row: RowPart, decoration: Decoration | null): RowPart {
  if (!decoration) return row;
  const id = row.id ?? `p${++serial}`;
  current.decorations.set(id, decoration);
  return { ...row, id };
}

/** An id for a row the app updates in place (`app.inspectorPart(id)`). */
export function named(row: RowPart, id: string): RowPart {
  return { ...row, id };
}

// MARK: rows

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
export function textValueRow(label: string, value: string, check: (text: string) => string | null, apply: (text: string) => void, report: (message: string) => void, options: { tip?: string | null; editText?: string } = {}): RowPart {
  return {
    part: "value",
    spec: {
      label, type: "text", value, unit: null, editable: "rename", step: null, width: "fill", disabled: false, tip: options.tip ?? null,
      allowEmpty: true, editText: options.editText === undefined ? undefined : () => options.editText!,
      onCommit: (text) => {
        const next = String(text).trim(), why = check(next);
        if (why) { report(why); return false; }
        apply(next);
        return true;
      },
    },
  };
}

/** A number field with its unit inside the value; text `parse` cannot read turns its border red and is not applied. */
export function unitRow(label: string, value: number, unit: string, format: (value: number, unit: string) => string, parse: (text: string, unit: string) => number, apply: (value: number) => void, tip: string | null = null): RowPart {
  return decorated({ part: "unit", spec: { label, value, unit, width: "fill", disabled: false, format, parse, onCommit: apply } }, tip ? { tip } : null);
}

/** A drop-down of `[value, label]` choices; a held value that is not among them is listed as itself. */
export function selectRow<T extends string>(label: string, choices: readonly (readonly [T, string])[], value: T, onChoose: (value: T) => void, options: { disabled?: boolean; tip?: string | null } = {}): RowPart {
  const disabled = options.disabled ?? false;
  const listed: readonly (readonly [string, string])[] = choices.some(([key]) => key === value) ? choices : [...choices, [value, value]];
  return decorated({
    part: "dropdown", row: { label, width: "fill", disabled },
    spec: {
      label, value, disabled, choices: listed.map(([key, text]) => ({ type: "choice", value: key, label: text, colours: [] })),
      onChange: (chosen) => { if (chosen !== value) onChoose(chosen as T); },
    },
  }, options.tip ? { tip: options.tip } : null);
}

export function checkRow(label: string, checked: boolean, onChange: (checked: boolean) => void, options: { disabled?: boolean; tip?: string | null } = {}): RowPart {
  return decorated({ part: "check", spec: { label, checked, disabled: options.disabled ?? false, onChange } }, options.tip ? { tip: options.tip } : null);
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
  /** A class for the drawn button (a button waiting for cells). */
  className?: string;
  onClick: (button: () => HTMLElement | null) => void;
}

/** A row of 1 to 3 buttons; `group` inside a section's folding group. */
export function buttonRow(actions: readonly Action[], width: "full" | "group" = "full"): RowPart {
  const id = `p${++serial}`;
  const classes: Record<number, string> = {};
  actions.forEach((action, index) => { if (action.className) classes[index] = action.className; });
  current.decorations.set(id, { buttonTips: actions.map((action) => action.tip), buttonClasses: classes });
  return {
    id, part: "buttons",
    buttons: actions.map((action, index) => ({
      label: action.label, icon: null, kind: action.primary ? "primary" : "button", disabled: action.disabled ?? false, busy: null,
      row: [actions.length as 1 | 2 | 3, (index + 1) as 1 | 2 | 3], width, onClick: () => action.onClick(() => buttonOf(id, index)),
    })),
  };
}

/** A row the app draws itself, for a part the shell lacks: `reason` names it; `shown` is what it holds, for the key. */
export function ownRow(reason: string, shown: string, draw: () => HTMLElement): RowPart {
  current.owned.push(shown);
  // app-owned: OPEN-098, OPEN-100: the one place an own part is made; each call names the missing part in its reason
  return { part: "own", reason, draw };
}

/** A slider row: its readout can be typed in, and a drag or a typed value is one undoable change (`undo`). */
export function sliderRow(options: {
  id: string; label: string; value: number; min: number; max: number; step: number; reset: number | null; format: (value: number) => string;
  undo: { begin(): void; end(): void }; onChange: (value: number) => void; openRange?: (value: number) => boolean; tip?: string;
}): RowPart {
  const { id, label, value, min, max, step, reset, format, undo, onChange, openRange } = options;
  return decorated({
    id, part: "slider",
    spec: { label, value, min, max, step, scale: "linear", ticks: [], labels: [], reset, format, disabled: false, undo, onChange, typeable: true, ...(openRange ? { openRange } : {}) },
  }, options.tip ? { tip: options.tip } : null);
}

/** A range slider row with an end each side; a drag is one undoable change. */
export function rangeRow(options: {
  label: string; value: [number, number]; min: number; max: number; step: number; reset: [number, number]; format: (value: number) => string;
  undo: { begin(): void; end(): void }; onChange: (range: [number, number]) => void; tip?: string;
}): RowPart {
  const { label, value, min, max, step, reset, format, undo, onChange } = options;
  return decorated({ part: "range", spec: { label, value, min, max, step, wrap: false, format, reset, disabled: false, undo, onChange } }, options.tip ? { tip: options.tip } : null);
}

/** Buttons that run a standard command (File › Import…, File › Export…): the command gives each label. */
export function commandRow(buttons: readonly { command: "file.import" | "file.export"; primary?: boolean; disabled: boolean; tip: string; onClick: () => void }[]): RowPart {
  const id = `p${++serial}`;
  current.decorations.set(id, { buttonTips: buttons.map((button) => button.tip) });
  return {
    id, part: "buttons",
    buttons: buttons.map((button, index) => ({
      label: null, icon: null, kind: button.primary ? "primary" : "button", disabled: button.disabled, busy: null,
      row: [buttons.length as 1 | 2 | 3, (index + 1) as 1 | 2 | 3], width: "full", onClick: button.onClick, command: button.command,
    })),
  };
}
