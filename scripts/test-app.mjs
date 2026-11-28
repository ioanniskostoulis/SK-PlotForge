// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The interface tests of PlotForge (tests/app) and the shell's conformance tests that every application runs:
// `npm run test:app`.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { runShellChecks } from "forge-shell/checks";

// The shell's conformance checks, built in the package (forge-shell/checks), each run as its own process.
const shellFailed = await runShellChecks();
// The app's own interface tests (tests/app/*.test.ts), bundled the same way.
const appTests = readdirSync("tests/app").filter((name) => name.endsWith(".test.ts"));
rmSync("build/tests/app", { recursive: true, force: true });
await build({ entryPoints: appTests.map((name) => `tests/app/${name}`), bundle: true, platform: "node", format: "cjs", outdir: "build/tests/app", outExtension: { ".js": ".cjs" }, logLevel: "error" });
// Each file is named: a folder given to node --test runs only files named like *.test.js.
const files = appTests.map((name) => `build/tests/app/${name.replace(/\.ts$/, ".cjs")}`);
const result = files.length ? spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" }) : { status: 0 };
process.exit(shellFailed.length ? 1 : result.status ?? 1);
