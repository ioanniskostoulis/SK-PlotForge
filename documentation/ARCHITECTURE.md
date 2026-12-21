# Architecture

## Layers

| Path | Content | Depends on |
|---|---|---|
| `source/engine` | The domain, free of Electron and the interface | Nothing else in the repository |
| `source/app` | The interface; also runs in a browser | The engine and forge-shell |
| `source/desktop` | The Electron main process and the preload API | The engine and forge-shell |
| `public`, `assets` | Files copied unchanged, and design inputs such as the splash art | |
| `tests/engine`, `tests/app` | Engine and interface tests, with sample files in `tests/fixtures` | |
| `scripts` | Build, test, packaging and release helpers | forge-shell's scripts |

## The engine

| Subject | Modules |
|---|---|
| Readers | `image-format`, `png`, `tiff`, `orientation`, `delimited`, `xlsx`, `data`, `table`, `number-format` |
| Images | `raster`, `steps`, `filters`, `arithmetic`, `calculator`, `colour`, `threshold`, `phases`, `binary`, `crop`, `display`, `overlay` |
| Measurement | `calibration`, `roi`, `coordinates`, `measure`, `density`, `profile` |
| Plots | `plot`, `plot-parts`, `plot-text`, `plot-scene`, `plot-template`, `annotations`, `areas`, `axis-link`, `fits`, `nonlinear`, `fit-expression`, `ranges` |
| Work surface and worksheets | `layout`, `sheet-layout`, `sheet-selection` |
| Documents and export | `project`, `export`, `settings-layers`, `checksum`, `paths` |

The rules of image analysis are in [IMAGE-ANALYSIS.md](IMAGE-ANALYSIS.md); each module states its definitions at its head.

## Data flow

| Stage | What happens |
|---|---|
| Open | `project.parseProject` reads the `.pfg` into a `Project`. Linked files are read through the desktop bridge, then decoded by the engine |
| Hold | `plot-document.ts` keeps one open document: the project, the decoded bitmaps and tables, the selection and the undo history of whole project snapshots |
| Images | The step list runs on a copy of the original (`steps`). The result is what is drawn, read, measured and exported |
| Plots | A plot reads its worksheet cells when drawn. `plotScene` makes one vector scene, drawn on the canvas, written as SVG or rasterised for PNG and JPEG |
| Edit | Menus, toolbar, keys, inspector and Terminal run the same actions, each one undoable change of the project |
| Save | `project.serializeProject` writes JSON with paths relative to the document ([format](user/FILE-FORMAT.md)) |

Originals are only read. The main process writes only a `.pfg` chosen in a Save dialog, and exports through the shell's export IPC, never onto an original.

## What the shell provides

`forge-shell`, a dependency from GitHub Packages pinned in `package.json`, provides the frame: menus, tool strip, document tabs, inspector parts, bottom panel, Terminal, Messages, status bar, welcome screen, Settings, dialogs, saving and recovery, export planning, the desktop helpers, the identity (icons and wordmark) and the build and release scripts. `forge.config.json` gives it PlotForge's name, colours and document type.

PlotForge draws the work surface, worksheets and plots itself. Where it uses or departs from a shell part is recorded in [ADOPTION.md](ADOPTION.md).
