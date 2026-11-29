// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The inspector's fields, all drawn by the shell's builders (forge-shell controls). Those take every key; the helpers
// here fill the ones that are the same throughout the inspector, and draw nothing of their own.
import {
  createButton, createButtonRow, createCheckbox, createDropDown, createFieldRow, createNote, createUnitField, createValueRow,
} from "forge-shell/app/controls";
import type { RenameOptions } from "forge-shell/app/rename";
import { setTip } from "forge-shell/app/tips";

/** A read-only value row. */
export function readRow(label: string, value: string): HTMLDivElement {
  return createValueRow({ label, type: "text", value, unit: null, editable: "no", step: null, width: null, disabled: false, tip: null, onCommit: null }).element;
}

/** A value renamed in place; a refused name is reported and the last one stays. */
export function renameRow(label: string, rename: RenameOptions): HTMLDivElement {
  return createValueRow({
    label, type: "text", value: rename.current(), unit: null, editable: "rename", step: null, width: "fill", disabled: false, tip: null,
    onCommit: (value) => {
      const next = String(value), problem = rename.validate?.(next);
      if (problem) { rename.onError?.(problem); return false; }
      rename.apply(next);
      return true;
    },
  }).element;
}

/** A number typed in place on a click, stepped by Up and Down; `problem` says why a number is refused. */
export function numberValueRow(label: string, value: number, unit: string | null, problem: (next: number) => string | null, apply: (next: number) => void, report: (message: string) => void): HTMLDivElement {
  return createValueRow({
    label, type: unit === null ? "number" : "number+unit", value, unit, editable: "step", step: 1, width: "fill", disabled: false, tip: null,
    onCommit: (next) => {
      const why = problem(Number(next));
      if (why) { report(why); return false; }
      apply(Number(next));
      return true;
    },
  }).element;
}

/** A number field with its unit inside the value; text `parse` cannot read turns its border red and is not applied. */
export function unitRow(label: string, value: number, unit: string, format: (value: number, unit: string) => string, parse: (text: string, unit: string) => number, apply: (value: number) => void): HTMLLabelElement {
  return createUnitField({ label, value, unit, width: "fill", disabled: false, format, parse, onCommit: apply }).element;
}

/** A drop-down of `[value, label]` choices; a held value that is not among them is listed as itself. */
export function selectRow<T extends string>(label: string, choices: readonly (readonly [T, string])[], value: T, onChoose: (value: T) => void, disabled = false): HTMLLabelElement {
  const listed: readonly (readonly [string, string])[] = choices.some(([key]) => key === value) ? choices : [...choices, [value, value]];
  const control = createDropDown({
    label, value, disabled, choices: listed.map(([key, text]) => ({ type: "choice", value: key, label: text, colours: [] })),
    onChange: (chosen) => { if (chosen !== value) onChoose(chosen as T); },
  });
  return controlRow(label, control);
}

/** A labelled row around another shell control, in the control column. */
export function controlRow(label: string, control: HTMLElement): HTMLLabelElement {
  return createFieldRow({ label, control, width: "fill", disabled: false });
}

export function checkRow(label: string, checked: boolean, onChange: (checked: boolean) => void, disabled = false): HTMLDivElement {
  return createCheckbox({ label, checked, disabled, onChange });
}

export function emptyNote(text: string): HTMLDivElement {
  return createNote({ kind: "empty", text });
}

/** One button of a row, with its tooltip; `onClick` gets the button, to place a menu under it. */
export interface Action {
  label: string;
  primary?: boolean;
  disabled?: boolean;
  tip: string;
  onClick: (button: HTMLButtonElement) => void;
}

/** A row of 1 to 3 buttons; `group` inside a section's folding group. */
export function buttonRow(actions: readonly Action[], width: "full" | "group" = "full"): HTMLDivElement {
  return createButtonRow(actions.map((action, index) => {
    const button: HTMLButtonElement = createButton({
      label: action.label, icon: null, kind: action.primary ? "primary" : "button", disabled: action.disabled ?? false, busy: null,
      row: [actions.length as 1 | 2 | 3, (index + 1) as 1 | 2 | 3], width, onClick: () => action.onClick(button),
    });
    setTip(button, action.tip);
    return button;
  }));
}
