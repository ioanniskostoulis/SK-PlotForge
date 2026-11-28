// Increment the patch version in the commit being created, and give CHANGELOG.md its section.
import { bumpPatchVersion } from "forge-shell/scripts/version-hook";

bumpPatchVersion({ requiredHookFiles: ["scripts/bump-version.mjs", "scripts/install-hooks.mjs"] });
