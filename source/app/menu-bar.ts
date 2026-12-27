// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The menus of PlotForge as one `defineMenuBar` definition, which createApp draws as the native menu bar, the drawn menu
// bar and Keyboard shortcuts…, and the shortcut registry that the tests check against the shell's tiers. Every standard
// item comes from the shell; PlotForge writes only its own items, and says in `itemEnabled` when each can be used.
import { defineMenuBar, menuBarMenus, type DefinedMenuBar, type MenuItemDefinition } from "forge-shell/app/menu-bar";
import type { MenuNode } from "forge-shell/app/menus";
import type { Appearance } from "forge-shell/app/shell-preferences";
import type { AutosaveChoice } from "forge-shell/app/saving";
import type { ShortcutEntry } from "forge-shell/app/shortcuts";
import { standardItem } from "forge-shell/app/standard-items";
import config from "../../forge.config.json";
import { STEP_GROUPS, stepGroupItems } from "./step-wording";
import { ANNOTATION_TOOLS, CROP_LABEL, ROI_LABELS, ROI_TOOLS } from "./roi-view";
import { THRESHOLD_LABELS, type ThresholdChoice } from "./threshold-view";
import { MEASURE_KEY } from "./results-view";
import { PLOT_KIND_NAMES, PLOT_KINDS, THRESHOLD_METHODS } from "../engine";
import { APP_DEFINED, BLOCKS, ENVIRONMENT } from "./commands";

/** The state the menus depend on: the active document, the preferences and the platform. */
export interface MenuState {
  hasDocument: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  /** Shown images or plots are selected, so they can be exported. */
  canExport: boolean;
  /** One plot or one shown image is selected, for Copy as image. */
  canCopyImage: boolean;
  /** Exactly one image is selected and it can be shown, so steps can be added to it. */
  canAddStep: boolean;
  /** A step has been added, so Repeat last step can copy it. */
  canRepeat: boolean;
  /** The selected image's current step: whether it is enabled, and whether it can move up or down. Null without one. */
  step: { enabled: boolean; first: boolean; last: boolean } | null;
  snap: boolean;
  /** The pointer's tool, and whether a region is selected. */
  tool: string;
  hasRoi: boolean;
  /** The selected image's threshold choice, or null when no grey image is selected; and whether masks are drawn. */
  threshold: ThresholdChoice | null;
  /** The selected image is colour, so its threshold is a colour one. */
  colourThreshold: boolean;
  /** The selected image's phase count and how its masks are shown. */
  phases: number;
  /** Whether the selected image has a Threshold step: it has one at most, and mask steps need it. */
  hasThresholdStep: boolean;
  maskDisplay: "colours" | "bw" | "overUnder";
  showMask: boolean;
  /** View › Show calibration bar; and whether a closed region is selected, to paste into. */
  showScaleBar: boolean;
  canPasteInto: boolean;
  /** One image is selected and shown, so it can be measured; and whether the results table has rows. */
  canMeasure: boolean;
  hasResults: boolean;
  /** A worksheet is selected (or is the only one) with a Y column after an X column, so it can be plotted. */
  canPlot?: boolean;
  showInspector: boolean;
  showBottomPanel: boolean;
  appearance: Appearance;
  autosave: AutosaveChoice;
  /** Open recent, for `plotMenus`; in the application the frame keeps the list itself. */
  recent?: readonly string[];
  /** macOS desktop: About sits in the native application menu, not in Help. */
  nativeAppMenu: boolean;
  desktop: boolean;
  /** The platform the keys are written for; the page's own by default. */
  mac?: boolean;
}

// =====================================================================================================================
// GIVEN VALUES                                                                            @anchor menu-bar.given-values
// =====================================================================================================================

/** Import… (images and data files) and Export… are the shell's standard actions; their keys come from the shell. */
export const IMPORT_KEY = standardItem("file.import").key!;
export const IMPORT_LABEL = standardItem("file.import").label!;
export const EXPORT_KEY = standardItem("file.export").key!;
/** Copy the selected plot or image as a picture, for another application. */
export const COPY_IMAGE_KEY = "CmdOrCtrl+Shift+C";
export const DESELECT_KEY = "CmdOrCtrl+Shift+A";

// =====================================================================================================================
// MENUS                                                                                          @anchor menu-bar.menus
// =====================================================================================================================

/** A menu id is lowercase words joined by dots or dashes, so `maxEntropy` is `max-entropy` in one. */
export const menuWord = (word: string): string => word.replace(/[A-Z]+/g, (capitals) => `-${capitals.toLowerCase()}`);

/** A step's name in Add step: Close is a standard item's label, which the shell refuses on an application's item. */
export const stepMenuLabel = (label: string): string => (label === "Close" ? "Close mask" : label);

/** The state the items' ticks read, set before each build of the menus. */
let current: MenuState | null = null;

type Requires = "none" | "document" | "selection";
const action = (id: string, name: string, requires: Requires = "document", shortcut: string | null = null): MenuItemDefinition =>
  ({ type: "action", id, name, command: null, shortcut, requires });
const toggle = (id: string, name: string, checked: (state: MenuState) => boolean): MenuItemDefinition =>
  ({ type: "toggle", id, name, command: null, shortcut: null, requires: "document", checked: () => !!current && checked(current) });
const submenu = (id: string, name: string, items: readonly MenuItemDefinition[]): MenuItemDefinition => ({ type: "submenu", id, name, requires: "document", items });
const separator: MenuItemDefinition = { type: "separator" };

const toolItem = (tool: string, name: string) => toggle(`document.tool.${menuWord(tool)}`, name, (state) => state.tool === tool);
const THRESHOLD_CHOICES: readonly ThresholdChoice[] = ["none", "manual", ...THRESHOLD_METHODS, "colour"];
const SHOW_AS = [["colours", "Phase colours"], ["bw", "B&W"], ["overUnder", "Over/Under"]] as const;

/** The Document menu: steps for the selected image. Added steps start with the defaults the inspector then edits. */
const documentItems = (): MenuItemDefinition[] => [
  action("document.measure", "Measure", "document", MEASURE_KEY),
  action("document.results.clear", "Clear results"),
  separator,
  submenu("document.plots", "New plot", PLOT_KINDS.map((kind) => action(`document.plot.${menuWord(kind)}`, PLOT_KIND_NAMES[kind]))),
  separator,
  submenu("document.steps", "Add step", STEP_GROUPS.map((group) =>
    submenu(`document.steps.${group.toLowerCase()}`, group, stepGroupItems(group).map((item) => action(`document.step.add.${menuWord(item.id)}`, stepMenuLabel(item.label)))))),
  action("document.step.repeat", "Repeat last step"),
  separator,
  toggle("document.step.enabled", "Step enabled", (state) => !!state.step?.enabled),
  action("document.step.up", "Move step up"),
  action("document.step.down", "Move step down"),
  separator,
  action("document.step.remove", "Remove step"),
  separator,
  // The tools' bare keys work on the work surface (the shell's Tool tier); a menu shows no bare key. In the toolbar's
  // order: the pointer, the canvas tools, then a tool per plot kind.
  submenu("document.tools", "Tool", [
    toolItem("select", "Select"),
    separator,
    toolItem("crop", CROP_LABEL),
    ...ROI_TOOLS.map((tool) => toolItem(tool.type, ROI_LABELS[tool.type])),
    separator,
    ...ANNOTATION_TOOLS.map((tool) => toolItem(tool.type, tool.label)),
    separator,
    ...PLOT_KINDS.map((kind) => toolItem(`plot-${kind}`, `${PLOT_KIND_NAMES[kind]} plot`)),
  ]),
  action("document.roi.crop", "Crop to region"),
  action("document.roi.hull", "Convex hull"),
  action("document.roi.fill", "Fill region"),
  action("document.roi.clear", "Clear outside region"),
  action("document.roi.remove", "Remove region"),
  action("document.label.add", "Add text"),
  separator,
  // A menu definition is fixed, so the grey and the colour methods are both listed; the ones the image can't take are off.
  submenu("document.thresholds", "Threshold", [
    action("document.phase.add", "Add phase"),
    action("document.phase.remove", "Remove phase"),
    separator,
    action("document.threshold.default", "Default method"),
    separator,
    ...THRESHOLD_CHOICES.map((choice) => toggle(`document.threshold.${menuWord(choice)}`, THRESHOLD_LABELS[choice], (state) => state.threshold === choice)),
    action("document.threshold.pick", "Pick colour"),
    separator,
    submenu("document.show-as", "Show as", SHOW_AS.map(([mode, name]) => toggle(`document.show.${menuWord(mode)}`, name, (state) => state.maskDisplay === mode))),
  ]),
];

const fileItems = (): MenuItemDefinition[] => [action("file.export-results", "Export results…"), action("file.export-xy", "Export XY coordinates…")];

const editItems = (): MenuItemDefinition[] => [
  action("edit.copy-image", "Copy as image", "document", COPY_IMAGE_KEY),
  action("edit.paste-into", "Paste into selection"),
  action("edit.deselect", "Deselect all", "selection", DESELECT_KEY),
];

export const MENU_BAR: DefinedMenuBar = defineMenuBar({
  environment: ENVIRONMENT, blocks: BLOCKS, product: config.identity.name, noun: config.document.noun,
  items: {
    file: fileItems(),
    edit: editItems(),
    view: [
      toggle("view.snap", "Snap to grid", (state) => state.snap),
      toggle("view.mask", "Show mask", (state) => state.showMask),
      toggle("view.scale-bar", "Show calibration bar", (state) => state.showScaleBar),
    ],
    help: [],
  },
  menus: [{ id: "document", name: "Document", items: documentItems() }],
  import: true, exportOptions: true, hide: [], commands: APP_DEFINED,
});

/** Whether the document and selection allow an item; the shell adds each item's own need of a document or a selection. */
export function itemEnabled(state: MenuState, id: string): boolean | undefined {
  const { step, threshold } = state;
  if (id.startsWith("document.step.add.")) {
    const type = STEP_GROUPS.flatMap((group) => stepGroupItems(group)).find((item) => `document.step.add.${menuWord(item.id)}` === id)!.type;
    return state.canAddStep && (type === "threshold" ? !state.hasThresholdStep : type === "mask" ? state.hasThresholdStep : true);
  }
  if (id === "document.plots" || id.startsWith("document.plot.")) return !!state.canPlot;
  if (id === "document.steps" || id.startsWith("document.steps.")) return state.canAddStep;
  if (id === "document.show-as" || id.startsWith("document.show.") || id === "document.phase.remove") return state.phases > 0;
  if (id.startsWith("document.roi.")) return state.hasRoi;
  if (id === "document.thresholds" || id === "document.phase.add" || id === "document.threshold.default") return threshold !== null;
  if (id.startsWith("document.threshold.")) {
    const choice = id.slice("document.threshold.".length);
    return threshold !== null && (choice === "none" || (choice === "colour" || choice === "pick") === state.colourThreshold);
  }
  switch (id) {
    case "file.import": return state.hasDocument;
    case "file.export": case "file.exportOptions": return state.canExport;
    case "file.export-results": case "document.results.clear": return state.hasResults;
    case "file.export-xy": case "document.measure": case "document.label.add": return state.canMeasure;
    case "edit.undo": return state.canUndo;
    case "edit.redo": return state.canRedo;
    case "edit.delete": return state.hasSelection;
    case "edit.copy-image": return state.canCopyImage;
    case "edit.paste-into": return state.canPasteInto;
    case "document.step.repeat": return state.canAddStep && state.canRepeat;
    case "document.step.enabled": case "document.step.remove": return !!step;
    case "document.step.up": return !!step && !step.first;
    case "document.step.down": return !!step && !step.last;
    default: return undefined;
  }
}

/** Select all and Copy act on the work surface's objects, so PlotForge takes them from the native roles. */
const CLAIMED = ["edit.selectAll", "edit.copy"] as const;

/** Set the state the ticks read, and give createApp's `menuState` hook its answer. */
export function menuHookState(state: MenuState): { hasSelection: boolean; enabled(id: string): boolean | undefined; claim: typeof CLAIMED } {
  current = state;
  return { hasSelection: state.hasSelection, enabled: (id) => itemEnabled(state, id), claim: CLAIMED };
}

/** The menus in a state, as createApp builds them. */
export function plotMenus(state: MenuState): MenuNode[] {
  const own = menuHookState(state);
  return menuBarMenus(MENU_BAR, {
    hasDocument: state.hasDocument, hasSelection: own.hasSelection, enabled: own.enabled, claim: own.claim, recent: state.recent, autosave: state.autosave,
    appearance: state.appearance, showInspector: state.showInspector, showBottomPanel: state.showBottomPanel,
    desktop: state.desktop, nativeAppMenu: state.nativeAppMenu, mac: state.mac,
  });
}

// =====================================================================================================================
// SHORTCUT REGISTRY                                                                  @anchor menu-bar.shortcut-registry
// =====================================================================================================================

/** Every key the menus bind, enabled or not, role items included, as entries for the shell's `checkShortcuts`. */
export function shortcutRegistry(menus: readonly MenuNode[]): ShortcutEntry[] {
  const entries: ShortcutEntry[] = [];
  const walk = (nodes: readonly MenuNode[]) => {
    for (const node of nodes) {
      const id = node.id ?? (node.role ? `role:${node.role}` : undefined);
      if (node.key && id) entries.push({ id, key: node.key });
      if (node.submenu) walk(node.submenu);
    }
  };
  walk(menus);
  return entries;
}
