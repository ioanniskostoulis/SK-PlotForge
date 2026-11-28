// Licensed under the GNU General Public License v2 or later. See LICENSE.
import type { MenuNode } from "forge-shell/app/menus";

/** Copy also acts on the work surface's objects, which a native role never reaches. */
const OWN = new Set(["edit.copy"]);

/**
 * The menus without the native role on Copy, so that picking it sends its id to the page; the shell's `menuBarMenus`
 * gives it a role, and forge-shell 2.7.10 has no way for an application to keep it its own.
 */
export function withOwnEditItems(nodes: readonly MenuNode[]): MenuNode[] {
  return nodes.map((node) => {
    const { role, ...own } = node;
    const kept: MenuNode = node.id && OWN.has(node.id) ? own : node;
    return node.submenu ? { ...kept, submenu: withOwnEditItems(node.submenu) } : kept;
  });
}
