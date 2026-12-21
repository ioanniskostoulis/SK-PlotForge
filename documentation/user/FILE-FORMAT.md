# Document format

A PlotForge document has the extension `.pfg` and the type `application/vnd.plotforge.document`. It is a UTF-8 JSON text file that holds the work surface and how each item is shown, not the files you work on.

## Contents

| Key | Content |
|---|---|
| `format` | `"plotforge"` |
| `version` | `2` |
| `grid` | Snap to grid and the grid spacing |
| `calibration` | The default calibration of the document's images, or `null` for pixels |
| `images` | Each image: name, path, position and size, facts of the original (format, pixels, bit depth, colour, bytes, CRC-32), steps, calibration, regions (with a `style` or `showName: false` only where they differ from the default), `annotations` when it has some (texts and arrows, each point a `data` value in pixels of the result; `hold: "start"` places a text by the left end of its baseline), display and density settings. The `labels` of older documents are read as texts |
| `data` | Each data file: name, path, position and size, format, bytes, CRC-32 and read options. Written only when there are data files |
| `ranges` | Named ranges of worksheet cells. Written only when there are some |
| `plots` | Each plot with its axes, series, fits, look and, when it has some, `annotations`: texts, arrows and lines, each point held per axis to a `data` value or a `frame` position. an axis' `majorTicks` and `minorTicks` (`in`, `out`, `cross` or `none`) when not the default, major `cross` and minor `in`; an axis' `breaks`, when it has some (each `from`, `to`, `mark`, and `gap`, `data`, `colour` and `step` when not the default); `areas`, when it has some: each an `upper` and a `lower` edge (`series`, `fit`, `value`, `formula` or `frame`), a range `from` and `to` (`null` for as far as the edges go), fill, outline and label. Written only when there are some |
| `results` | The results table |

## Linked and embedded files

| Subject | Rule |
|---|---|
| Linked images and data files | Stored as paths relative to the document's folder, with forward slashes. Move the folder as a whole to keep the links |
| Read-only | PlotForge never writes to a linked file. Image edits are steps in the document |
| Pasted images | Have no file of their own, so their bytes are kept inside the document as base64. A copy whose checksum does not match is refused |
| Missing or changed originals | Reported when the document opens; a changed file's new version is shown |
| Masks | Not stored; they are computed again from the steps |

## Compatibility

| Document | Behaviour |
|---|---|
| Version 1 | Opens with no steps and no calibration, and is written as version 2 when saved |
| Version 2 with phases from before the Threshold step | Opens with an equivalent Threshold step and mask steps |
| A newer version | Not opened; the message asks you to update PlotForge |
| An empty file | Opens as a new, blank document |
| A damaged file | Not opened; the message says what is invalid |
