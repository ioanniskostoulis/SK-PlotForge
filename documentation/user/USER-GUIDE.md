# User guide

PlotForge puts worksheets, plots and images side by side on one work surface and saves their arrangement in a [document](FILE-FORMAT.md). Keys written with Cmd use Ctrl on Windows; see [Keyboard shortcuts](SHORTCUTS.md).

## The window

| Part | Use |
|---|---|
| Toolbar | Undo, zoom, **Select**, **Crop**, the region tools, **Arrow** and **Text**, the plot kinds, **Import** and **Export** |
| Work surface | The dot grid where worksheets, plots and images are placed. Drag an object to move it; it snaps to the grid |
| Inspector (right) | The properties of the document and of whatever is selected |
| Bottom panel | **Terminal**, **Measure**, **Results**, **Charts** and **Messages** |
| Status bar | What is selected, and the position and value of the pixel or point under the pointer |

Scroll with a trackpad to move around, and pinch or use a mouse wheel to zoom. **View › Fit** frames the selection, or everything when nothing is selected.

## Start a document

- **File › New document** makes an empty one.
- **File › Open…** takes a `.pfg` document, an image or a data file. An image or data file opens in a new document that links to it.
- Dropping files on the window does the same, and adds them to the open document when there is one.
- **File › Import…** adds images and data files to the open document.

Your files are only read, never written. **File › Save** writes the document; **File › Autosave** chooses when it saves by itself. After a crash, the next launch offers the unsaved work back.

## Worksheets

CSV, TSV, TXT, DAT and Excel `.xlsx` files appear as read-only worksheets, with number formats, dates, merged cells, column widths and hidden rows and columns as in Excel. The old `.xls` format is not read.

- Drag across cells to choose them, as in a spreadsheet.
- Right click chosen cells to copy them, plot them, add them to a plot, set their role (X, Y, error or labels) or name them with a unit. Names label legends and axes.
- Under **Reading** in the inspector, set the delimiter, the decimal mark and the rows to skip when a text file is read wrongly.
- When a file has moved, **Relink…** points the worksheet at it again.

## Plots

1. Choose cells. The first column chosen is X, the next ones are Y.
2. Pick **Scatter**, **Line**, **Line + symbol** or **Column** in the toolbar and click an empty place on the work surface. **New plot** in a cell's right-click menu makes the plot at once.
3. Without chosen cells the plot is empty and takes the next cells you choose.

Click a part of a plot (series, point, axis, title or legend) to edit it in the inspector, or right click it for its options. A plot has left and right Y axes and bottom and top X axes, linear or log scales, major and minor ticks drawn inside, outside, across the axis or not at all (major across and minor inside by default), error bars, data labels, callouts, a legend, and category axes for text values. The top or right axis can instead show the main axis' values through a rule, such as a reciprocal. Text between `$` signs is set as mathematics.

A plot reads its worksheets each time it is drawn.

### Text, arrows and lines

With **Arrow** (A) or **Line** (L), drag over a plot; Shift keeps the line level, upright or at 45°. With **Text** (T), click the plot and type; text between `$` signs is set as mathematics. Esc or a click elsewhere ends the typing.

What you add inside the axes is held to the data, so it moves when an axis range changes, and is left out or cut where it falls outside the range. An end on the frame's edge stays on that edge: a line drawn from edge to edge is a reference line across the plot. What you add outside the axes keeps its place in the plot.

With **Select**, click one on the selected plot to choose it, and Cmd-click for several. A right-click opens its menu.

**Arrow** and **Text** also work on images; **Line** there draws a measuring line. Texts and arrows on an image never change its pixels. They stay on the same feature when you crop, rotate or flip the image, and an export has them when **Include overlays** is on. Without a colour of their own they are white with a dark edge.

| To | Do |
|---|---|
| Move | Drag it, or press an arrow key (Shift for larger steps). A reference line stays across the plot |
| Move one end | Drag the end of an arrow or line |
| Turn a text | Drag the lever above it; Shift turns in steps of 15° |
| Change the words | Double-click the text |
| Delete | Press Delete |

Its Properties set the size, angle, colour, dash, width and line ends. **Held to** switches each point between **Data** and **Frame** without moving it. With several chosen, a change goes to all of them.

### Shaded areas

Use **Shade area** in the inspector, or right-click a series and choose **Shade to**. An area lies between an upper and a lower edge:

| Edge | Follows |
|---|---|
| A series or a fit | Its line as drawn, straight, smooth or stepped. A gap in the data is a gap in the area |
| Y value or X value | A level or upright line; Y value 0 is the X axis |
| Formula | A formula in x, such as `e^x` |
| Frame top, bottom, left or right | The edge of the plot |

Click an area to choose it. Drag the handles at its ends to limit it to a range of x, or type **From x** and **To x**; an empty one goes as far as the edges do. Its Properties set a solid or hatched fill, the colour and opacity, an outline, a label and a row in the legend. The label clears the hatching behind it and can be dragged. **Where crossed** gives the parts where the lower edge lies above the upper one the same colour, their own, or none. An area that cannot be drawn says why in its Properties.

### Axis breaks

To leave out a stretch of an axis, as 500 to 1600 on a wavenumber axis, choose the axis and use **Add break** in its Properties. Each break is its own group:

| Setting | Does |
|---|---|
| From, To | The values the break takes out |
| Mark | Slashes, a zigzag, a gap or none, on both sides of the frame. Marks are the same size on every axis, at the same steep angle, centred on the break |
| Gap | The length the break takes, in per cent of the axis |
| Data inside | **Hidden** leaves it out: lines stop at an X break, and a line rising through a Y break, such as a tall peak, has a gap there. Only the series on that axis are affected; **Squeezed** draws it in the gap, in grey or its own colour |
| Step after | The tick step after the break; empty picks a round one for that side |

An axis can have several breaks. **Up** and **Down** reorder them and **Remove** takes one off. Breaks work on linear axes of numbers, not on log, date, category or linked axes.

### Templates and batches

Under **Template and batch** in the inspector, save a plot's look as a template, apply it to other plots or set it for new ones. A batch makes the same plot from the same cells of every other worksheet.

## Fits

Choose a series and use **Fitting › Add fit**.

| Group | Models |
|---|---|
| Smoothing | Moving average, Savitzky–Golay |
| Basic | Linear, polynomial, exponential, power, logarithmic |
| Growth and decay | Exponential decay, two-phase decay |
| Peaks | Gaussian, Lorentzian, pseudo-Voigt, several Gaussian peaks |
| Sigmoids | Boltzmann, logistic (4PL and 5PL) |
| Kinetics | Michaelis–Menten |
| Custom | Your own formula in x |

A regression or nonlinear fit reports its parameters with standard errors and 95% intervals, R², adjusted R², SSE and RMSE. Parameters can be given a starting value or held fixed, points can be weighted, and the fit can be limited to a range of x. The equation and R² can be shown on the plot. A fit is computed again when its cells change.

## Images

PNG, JPEG and TIFF images are read: 8 or 16 bits, grey, RGB or a palette; TIFF may be uncompressed or compressed with PackBits, LZW or Deflate. A JPEG is turned upright by its camera orientation. An image pasted from the clipboard is kept inside the document.

### Steps

Every change to an image is a step, applied to a copy. Add steps from **Document › Add step** or the inspector: conversion to grey or 8-bit, crop, rotate, flip, canvas size and translate, levels, invert, filters, maths, contrast, threshold and mask operations. Select a step to change its settings, move it, turn it off or remove it.

**Display** in the inspector changes only how an image is drawn (lookup table and range); its values stay the same.

### Calibration

Under **Calibration**, give a known length in pixels and units, or a scale per pixel, or draw a line over a scale bar and use it. Set a default calibration for the document when many images share one. Calibration changes the units of results, never the pixels.

### Regions

Draw a rectangle, ellipse, polygon, freehand outline or line with the toolbar or its key. A click places each point of a polygon; Return closes it. With **Select**, click a region's outline to select it, and drag it to move it. To edit its shape, click the selected region again, or right-click it and choose **Resize** or **Edit nodes**; **Done** or Esc puts the handles away.

A rectangle or ellipse then shows eight handles and a lever. Drag a handle to resize it (Shift keeps its proportions, Option resizes from the centre), and the lever to turn it (Shift for 15° steps). Its lane profile follows the turned box. To edit it point by point, right-click it, or its line in the **Measure** pane, and choose **Convert to nodes**.

A polygon, freehand outline or line shows its nodes. Drag a node to move it, or select several (Shift-click, or a Shift-drag around them) and move them with the arrow keys. Double-click the outline to add a node, and double-click a node to curve it; its round handles then shape the curve. Right-click a node to make it a corner, smooth or symmetric, to delete it, to split, close or open the path, or to simplify it. A closed line becomes a polygon, and an opened polygon a line. The area, pixels, length, profile and calibration follow the curve. `roi node` does the same in the Terminal.

Each region has its own look. Right-click it, or its line in the **Measure** pane, to choose its **Colour**, **Fill**, **Line style**, **Line width** and, for a line, arrowheads; to **Rename** it (typed on the picture: Esc or a click elsewhere keeps it) or hide its name; to **Crop to region** or **Simplify path**; or to **Delete** it, which the Delete key also does. A new region starts with the look last chosen for its kind. The look is saved in the document and drawn into exported pictures with overlays.

A region can be cropped to, filled, cleared around, or turned into its convex hull from the **Document** menu.

### Thresholds

A threshold splits a grey image into one or more named phases, each by a range or an automatic method; a colour image is thresholded by colour ranges. Mask steps after it (erode, dilate, open, close, outline, fill holes, skeletonize) act on each phase separately.

## Measure

Choose the measurements in the **Measure** tab, then press **Document › Measure**. Each measurement becomes a row of the **Results** tab, which records the region, steps, threshold and calibration it came from.

| Measure | Definition |
|---|---|
| Area | Masked pixels times the area of a pixel |
| Area fraction | Masked pixels divided by the region's pixels, as a percentage |
| Grey values | Mean, minimum, maximum and other statistics of the region's pixels |
| Shape | Centroid, perimeter, circularity, fitted ellipse, Feret's diameter and others |
| Optical density | From the image's density standard when one is set |

Without a region the whole image is measured, and without a threshold every pixel counts. The **Charts** tab shows the histogram of a grey image or region, and the profile along a line or the lane of a rectangle, with peak areas.

## Export

| What | How |
|---|---|
| Plot | Select it and choose **File › Export…**: PNG or JPEG at a chosen resolution, or SVG |
| Image | **File › Export…**: PNG or JPEG of the result of its steps, with or without overlays and a calibration bar |
| Results | **File › Export results…**: CSV |
| Pixel coordinates | **File › Export XY coordinates…** |
| Into another application | **Edit › Copy as image** |

**File › Export with options…** (Option + Cmd + E) opens a window with a preview of the file as it will be written, its size and its options: the format, resolution, title, margin and background of a plot, or the format, overlays and calibration bar of an image. With several chosen, step through them there. The inspector's **Export…** opens the same window. The choices are the document's: they are saved in it and used by its next export. **File › Export…** writes with the document's options at once.

**Settings › Export** sets the file every export starts from (**Default format**, **Resolution**, **JPEG quality**) and what happens when a file already exists; a document's own choices take its place. An original file is never overwritten. The plots' fonts are in **Settings › General › Figures**.

## Terminal

The Terminal does what the menus and inspector do, so that work can be typed or repeated. `help` lists the commands and `help <command>` shows a command's forms and an example.

| Commands | Purpose |
|---|---|
| `data`, `plot`, `image`, `step`, `roi`, `phase`, `text` | List, change and remove the items of the document |
| `fit` | Add and adjust fits |
| `calibrate`, `threshold`, `measure`, `density`, `results` | Image analysis |
| `histogram`, `profile`, `peaks`, `peak`, `pixel`, `xy`, `display` | Look into an image's values |
| `import`, `export`, `select`, `snap`, `scalebar`, `rename`, `tabs`, `tab` | Files, selection and the work surface |
| `settings` | Every preference |

## Settings

**Settings** (Cmd + ,) has General, Images, Plots, Export, Terminal, Health and Updates. Appearance is Dark or Light. **Updates** reads the latest release when asked; PlotForge does not check at launch.
