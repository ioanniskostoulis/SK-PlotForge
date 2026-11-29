// Licensed under the GNU General Public License v2 or later. See LICENSE.
// What the three menu panes (Measure, Results, Charts) share: a checkbox that a menu row keeps while its state changes,
// and a layer that holds clickable content in a preview sub-pane.
import { createCheckbox } from "forge-shell/app/controls";
import type { PreviewSubpane } from "forge-shell/app/menu-pane";
import { setTip } from "forge-shell/app/tips";

/**
 * The control of a menu row that holds one shell checkbox. A menu is made once, so the row keeps this element and
 * `set` draws the checkbox again only when its state is not the one it shows (a click is already shown).
 */
// app-owned: OPEN-100
export class CheckControl {
  readonly element = document.createElement("div");
  private shown: boolean | null = null;

  constructor(private readonly text: string, private readonly tip: string | undefined, private readonly onChange: (on: boolean) => void) {
    this.set(false);
  }

  set(on: boolean): void {
    if (this.shown === on) return;
    this.shown = on;
    const box = createCheckbox({ label: this.text, checked: on, disabled: false, onChange: (next) => { this.shown = next; this.onChange(next); } });
    if (this.tip) setTip(box, this.tip);
    this.element.replaceChildren(box);
  }
}

/**
 * Content of the app's in a preview sub-pane that takes clicks. The preview pans on every primary press, so an element
 * shown in it (or put in its body) never gets a click; this layer sits in the sub-pane's tile beside the preview, which
 * is shown with an empty element while the layer has content so that the shell hides its note.
 */
// app-owned: OPEN-099
export class PaneLayer {
  private readonly layer = Object.assign(document.createElement("div"), { className: "pane-layer", hidden: true });
  private readonly placeholder = document.createElement("div");

  constructor(private readonly view: PreviewSubpane) {
    view.body.parentElement?.append(this.layer);
  }

  /** Show `content` in the layer, or with null the sub-pane's note. */
  show(content: HTMLElement | null): void {
    this.layer.hidden = !content;
    if (content) {
      this.layer.replaceChildren(content);
      void this.view.show({ kind: "element", element: this.placeholder, width: 1, height: 1 });
    } else {
      this.layer.replaceChildren();
      void this.view.show(null);
    }
  }
}
