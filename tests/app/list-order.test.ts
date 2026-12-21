// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The order of every list of choices PlotForge defines (GUIDELINES-CORE.md, Order of a list; OPEN-222): each has its kind
// here, and a natural one is checked in the order it is shown. PlotForge has no list of names of its own: templates,
// worksheets, images, phases and Excel sheets are the person's own or the file's, and fonts are the shell's.
import assert from "node:assert/strict";
import test from "node:test";
import { arrangedChoices, listOrderProblems, type ListOrderKind, type SelectChoice } from "forge-shell/app/select-control";
import {
  AXIS_FORMATS, CALLOUT_TEXTS, DELIMITERS, FIT_GROUPS, FIT_LABEL_BACKS, FIT_LABEL_PLACES, FIT_FORMATS, FIT_WEIGHTS, FIT_WINDOWS, LABEL_ANGLES, LEGEND_BACKS, LEGEND_PLACES,
  LINE_CONNECTS, LINE_DASHES, MASK_OPERATION_KINDS, PLOT_KINDS, RANGE_ROLES, SERIES_AXES, SERIES_X_AXES, SYMBOL_SHAPES, TEXT_ROLES, CALCULATOR_OPERATIONS, COLOUR_MODELS,
} from "../../source/engine";
import { CHOICE_LABELS } from "../../source/app/calibration-view";
import { FIT_ORDERS, FIT_WIDTH_CHOICES, WINDOW_ORDERS } from "../../source/app/fitting-view";
import { DECIMALS, MASK_COLOUR_LABELS, newPlotStyleItem, SCALE_BAR_LABELS, SCALE_BAR_SIZE_LABELS, SCALE_BAR_STYLE_LABELS, scaleBarBlockChoices, sizeChoices, THRESHOLD_MODE_LABELS } from "../../source/app/settings-view";
import { AXIS_LABELS, CONTRAST_LABELS, FILTER_LABELS, GREY_METHOD_LABELS, MAPPING_LABELS, MATH_LABELS, STEP_GROUPS, TURN_LABELS } from "../../source/app/step-wording";
import { LUT_LABELS } from "../../source/app/display-view";
import { DISPLAY_LABELS } from "../../source/app/threshold-view";

const words = (list: readonly (string | number)[]): SelectChoice[] => list.map((value) => ({ value: String(value), label: String(value) }));
const pairs = (list: readonly (readonly [string, string])[]): SelectChoice[] => list.map(([value, label]) => ({ value, label }));
const labels = (record: object) => pairs(Object.entries(record) as [string, string][]);
/** A choice that follows something else has no size; it comes after the sizes. */
const size = (value: string): number => (value === "series" ? Number.MAX_VALUE : Number(value));
const style = newPlotStyleItem({ templates: () => ["Journal", "Talk"], chosen: () => null, choose: () => {} });

const LISTS: Readonly<Record<string, readonly [ListOrderKind, readonly SelectChoice[]]>> = {
  "decimal places": ["natural", DECIMALS.map((item) => ({ value: item.id, label: item.name }))],
  "plot text size": ["natural", pairs(sizeChoices(10.5))],
  "calibration bar blocks": ["natural", pairs(scaleBarBlockChoices())],
  "fit window": ["natural", words(FIT_WINDOWS)],
  "fit order, Savitzky-Golay": ["natural", words(WINDOW_ORDERS)],
  "fit order": ["natural", words(FIT_ORDERS)],
  "fit line width": ["natural", pairs(FIT_WIDTH_CHOICES)],
  "tick label angle": ["natural", words(LABEL_ANGLES)],
  "quarter turns": ["natural", labels(TURN_LABELS)],
  "new plot style": ["own", words(style.type === "choice" && typeof style.options === "function" ? style.options().map((item) => item.name) : [])],
  "threshold method": ["fixed", labels(THRESHOLD_MODE_LABELS)],
  "phase colour": ["fixed", labels(MASK_COLOUR_LABELS)],
  "calibration bar place": ["fixed", labels(SCALE_BAR_LABELS)],
  "calibration bar style": ["fixed", labels(SCALE_BAR_STYLE_LABELS)],
  "calibration bar size": ["fixed", labels(SCALE_BAR_SIZE_LABELS)],
  "calibration": ["fixed", labels(CHOICE_LABELS)],
  "lookup table": ["fixed", labels(LUT_LABELS)],
  "show as": ["fixed", labels(DISPLAY_LABELS)],
  "colour model": ["fixed", words(COLOUR_MODELS)],
  "mask operation": ["fixed", words(MASK_OPERATION_KINDS)],
  "grey method": ["fixed", labels(GREY_METHOD_LABELS)],
  "depth mapping": ["fixed", labels(MAPPING_LABELS)],
  "flip axis": ["fixed", labels(AXIS_LABELS)],
  "math operation": ["fixed", labels(MATH_LABELS)],
  "contrast method": ["fixed", labels(CONTRAST_LABELS)],
  "calculator operation": ["fixed", words(CALCULATOR_OPERATIONS)],
  "filter": ["fixed", labels(FILTER_LABELS)],
  "step groups": ["fixed", words(STEP_GROUPS)],
  "fit models": ["fixed", words(FIT_GROUPS.flatMap(([, kinds]) => kinds))],
  "fit weights": ["fixed", words(FIT_WEIGHTS)],
  "fit equation format": ["fixed", labels(FIT_FORMATS)],
  "fit label place": ["fixed", labels(FIT_LABEL_PLACES)],
  "fit label back": ["fixed", labels(FIT_LABEL_BACKS)],
  "plot kind": ["fixed", words(PLOT_KINDS)],
  "symbol": ["fixed", words(SYMBOL_SHAPES)],
  "line dash": ["fixed", words(LINE_DASHES)],
  "line connect": ["fixed", words(LINE_CONNECTS)],
  "callout": ["fixed", words(CALLOUT_TEXTS)],
  "series y axis": ["fixed", words(SERIES_AXES)],
  "series x axis": ["fixed", words(SERIES_X_AXES)],
  "axis format": ["fixed", words(AXIS_FORMATS)],
  "legend place": ["fixed", labels(LEGEND_PLACES)],
  "legend back": ["fixed", labels(LEGEND_BACKS)],
  "range role": ["fixed", words(RANGE_ROLES)],
  "text range role": ["fixed", words(TEXT_ROLES)],
  "delimiter": ["fixed", words(DELIMITERS)],
};

test("every list of choices of PlotForge is in the order of its kind", () => {
  for (const [name, [kind, choices]] of Object.entries(LISTS)) {
    assert.ok(choices.length > 1, `${name} has choices`);
    assert.deepEqual(listOrderProblems(kind, arrangedChoices(choices), { numeric: size }), [], name);
  }
});

test("a choice that follows something else comes after the others", () => {
  assert.equal(FIT_WIDTH_CHOICES.at(-1)![1], "Series width");
  assert.equal(LISTS["new plot style"]![1].at(-1)!.label, "Default");
});
