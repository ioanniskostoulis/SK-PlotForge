# Document format

A PlotForge document has the extension `.pfg` and the type `application/vnd.plotforge.document`. It is a UTF-8 JSON text file that holds the work surface and how each item is shown, not the files you work on.

## Contents

| Key | Content |
|---|---|
| `format` | `"plotforge"` |
| `version` | `2` |
| `grid` | Snap to grid and the grid spacing |
| `calibration` | The default calibration of the document's images, or `null` for pixels |
| `images` | Each image: name, path, position and size, facts of the original (format, pixels, bit depth, colour, bytes, CRC-32), steps, calibration, regions, labels, display and density settings |
| `data` | Each data file: name, path, position and size, format, bytes, CRC-32 and read options. Written only when there are data files |
| `ranges` | Named ranges of worksheet cells. Written only when there are some |
| `plots` | Each plot with its axes, series, fits and look. Written only when there are some |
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
