// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The four Help dialogs are the frame's (createApp); PlotForge gives it its own About section (the shell
// writes the opening, trademark line and license). Licenses names only what the app is built on (the shell's
// SHARED_WORKS); the fonts are credited in NOTICE.md, with their licence shipped beside them in forge-fonts.
import type { HelpSection } from "forge-shell/app/about";

/** About's own section: what PlotForge's plots and image methods follow. */
export const ABOUT_SECTIONS: readonly HelpSection[] = [{
  heading: "Methods",
  text: "Plots follow the look of report charts made in Excel. Image steps, thresholds and measurements follow the definitions of ImageJ and of the papers each method cites, written anew for PlotForge. Original images and data files are read and never changed.",
}];
