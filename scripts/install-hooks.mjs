// Delete the local Git hook an earlier version installed, which raised the patch version on every commit.
import { removeVersionHook } from "forge-shell/scripts/version-hook";

removeVersionHook({ marker: "# PlotForge automatic patch version hook" });
