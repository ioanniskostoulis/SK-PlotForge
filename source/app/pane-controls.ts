// Licensed under the GNU General Public License v2 or later. See LICENSE.
// What the Results pane needs: a layer that holds clickable content in a preview sub-pane.
import type { PreviewSubpane } from "forge-shell/app/menu-pane";

/**
 * Content of the app's in a preview sub-pane that takes clicks. The preview pans on every primary press, so an element
 * shown in it (or put in its body) never gets a click; this layer sits in the sub-pane's tile beside the preview, which
 * is shown with an empty element while the layer has content so that the shell hides its note.
 */
// app-owned: domain: holds the Results table, whose columns change with the rows; the shell's table sub-pane has fixed columns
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
