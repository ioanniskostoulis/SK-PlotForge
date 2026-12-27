# Changelog

## 2.4.2

- On forge-shell 2.10.1. The bottom panel is now called the console (**View › Show console**).
- **Settings › Terminal** is now **Settings › Console**, with options to show times, warnings and results in Messages; errors are always listed.
- The inspector and the console slide in over the stage.
- Double-clicking the word SETTINGS in the Settings window's title puts the window back at its default size and place.
- The icons have tighter corners.

## 2.4.1

- On forge-shell 2.9.13. **Settings › Inspector** offers tree guide styles, and every inspector group now starts folded.
- Tooltips are reworded to one formal style.
- The title, name, unit, legend name and annotation text fields show maths as LaTeX.

## 2.4.0

- On forge-shell 2.9.11. **Settings › Inspector** sets the inspector's side and width, and Settings' pages are in three groups. The inspector and the bottom panel slide in and out as drawers, and the inspector keeps its place when it redraws, folds a section or shows another part. Cmd+I shows or hides the inspector from inside an editor too.
- A new plot exports as a PNG at 600 dpi (High), the shell's default; a plot that set its own resolution keeps it.
- A plot's **Title** properties have **Show title**, followed on the plot and in an export; an exported plot with no title has none, and the export window opens with the plot's own Show title and its typed title in grey.
- A shaded area's **Label** takes LaTeX mathematics between `$` signs, and its tip says so.
- Pointing at an axis lights it whole: its line, ticks, numbers and title. A plot's axes are listed Top X, Bottom X, Left Y, Right Y in the inspector and the plot info.
- Choosing a plot's part in the inspector's list (Title, Legend, an axis, a series) keeps the list where it is; the inspector no longer jumps to a scroll position it remembered from before.
- An inspector section opens and closes with the shell's fold motion again, as in the other Forge apps; saving which sections are open no longer redraws the whole inspector.
- A plot's shaded areas can be selected together in the inspector's parts list (Shift-click a range, Cmd-click one more) and removed together with Delete or **Remove parts**, in one undo step; an image's annotations are selected and removed the same way.
- The calibration bar's **Position** reads **Top left**, **Top right**, **Bottom left**, **Bottom right**, in that order; a position saved with the former words (Lower right) is read as the new one.
- The inspector's **Placement** group starts folded for a worksheet and for several selected objects too, as it already did for an image, a plot and an annotation.
- A shaded area's value or formula is typed in a boxed field labelled **Value**, **Date** or **Formula** under its edge, in place of the in-place `Y =` and `X =` readouts; the border is red while the text is not one.
- The plots' fonts are in **Settings › General › Figures**. **Settings › Export** holds the file every export starts from (**Default format**, **Resolution**, **JPEG quality**) and **If the file exists**; there is no Export page of PlotForge's own.
- Each document keeps the options set in its export windows, saved in the file, over Settings › Export: a plot's look in an export (title and text sizes, margin, background, border) is that document's, and the plots on the work surface take the document's text sizes. The export window no longer remembers the last export's options.
- An exported plot's title is, unless one is typed, the plot's own title or else its name; exporting one plot, the empty **Title** field shows it.
- In the image export window, the calibration bar's **Length** is a number in the image's unit, **Auto** by default; a length typed in another unit, such as 0.05 mm, is converted. **Size** is now **Bar size**.
- **Help › Cite and support…** shows how to cite PlotForge; **Licences…** is spelt the British way and says the complete source ships with the app.
- The splash's two pictures are SVG, so they stay sharp on every screen: the X-ray diffraction plot is drawn in vector, and the micrograph is shown at three times its size with its calibration bar in vector.

## 2.3.0

- On forge-shell 2.8.8. Text sizes in the export window follow the selected options.
- The plot and image inspector is lighter, with fewer controls shown at once.


## 2.2.10

- On forge-shell 2.8.6.
- A second click on a menu's button, such as **Add step** or **Add fit**, closes the menu.
- The inspector is lighter: a fit shows Properties and one **Fit** section with its results in one list, axis breaks are in a folded **Breaks** group, and an image's **File details** and a plot's **Template and batch** open beside the inspector.
- Plots have no border, on the work surface or in exports. Their margin, title and axis titles are spaced as in the other Forge apps.
- **File › Export with options…** (Option + Cmd + E) opens the export window: a preview of the file as it will be written, with its size and options. **File › Export…** writes at once with the options last used. The options are no longer in Settings › Export, which keeps what happens when a file already exists.
- Plots can be exported without their title, with another margin and with a transparent background.
- Texts and arrows can be put on images: pick **Arrow** (A) or **Text** (T) and drag or click on the image. They are chosen, moved, turned and styled as on a plot, stay on the same feature when the image is cropped, rotated or flipped, and are exported with Include overlays. Text labels in older documents open as texts and look the same. **Line** on an image still measures.
- A right-click on a text, arrow or line changes its colour, line, arrowheads or size.
- Areas of a plot can be shaded: **Shade area** in the inspector, or right-click a series and choose **Shade to**. An area lies between any two edges (a series, a fit, a value, a formula such as `e^x`, or the frame), solid or hatched, with an outline, a label and a legend row. Where the edges cross, the other side can have its own colour or none. In the Terminal: `plot area`.
- An axis can have breaks: choose the axis and use **Add break**. Each break leaves a stretch of values out, or squeezes it into a short gap in grey or a colour, and is marked on both sides of the frame with slashes, a zigzag or a gap. The ticks after a break can count in their own step. Lines, fits and shaded areas stop at a hidden break of an X axis; a line rising through a hidden break of a Y axis, such as a tall peak, is drawn with a gap there, also when some of its points fall inside the break, and a shaded area under it is filled below and above the break. Points inside a hidden break have no marker or label. A break affects only the series on its own axis. In the Terminal: `plot break`.
- Each axis' major and minor ticks can be drawn inside, outside, across the axis or not at all (**Major ticks** and **Minor ticks** in the axis' Properties). Major ticks are across and minor ticks inside by default. In the Terminal: `plot xmajorticks` and `plot xminorticks`.
- Plots no longer freeze on a break with a very small step, keep their axis whole with many wide breaks, and draw series of hundreds of thousands of points. Labels of side-by-side columns sit on their own column. The top and right sides are marked only at their own axis' breaks, and the frame's corners are whole.
- The legend on Auto also avoids lines that pass under it between two points.
- Break marks are smaller and closer together, centred on the break, and drawn at the same steep angle on every axis, so the X and Y marks match.
- A right-click on a part of a plot that was not chosen opens its menu again, which closed at once when the inspector scrolled.
- PlotForge keeps its settings, state and drafts in the SK Forge folder, with the other Forge apps; an older folder is moved once. **Settings › General › App data** shows the folder, clears the cache and deletes the app's data, after asking.
- Lists of choices follow one order: values by size, a fixed set with the most used first, names from A to Z.
- A region has a style of its own, kept in the project, and a right-click menu with the shell's options: resize, turn, edit nodes, colour, fill, line style and width, rename and delete, with Crop to region, Convert to nodes and Simplify path among them.

## 2.2.9

- Regions can be reshaped after they are drawn. Click a region to select it, then click it again, or right-click it and choose **Edit shape** or **Edit nodes**; Esc puts the handles away.
- Rectangles and ellipses have resize handles and a rotation lever, and an Angle in the inspector. Measurements, masks, crops, exports and the lane profile follow the turned shape, so a tilted gel lane can be profiled without turning the image. **Convert to nodes** makes one a polygon.
- Polygons, freehand outlines and lines have nodes: move, add, delete, curve, split, open, close, reverse, simplify and align them. Areas, lengths, profiles and calibration lines follow the curves. A line may have more than two points.
- New freehand regions are kept as smooth curves within one pixel of the stroke, with few nodes.
- A right-click on a region opens its own menu, and a selected region can be dragged from inside.
- In the Terminal: `roi node`, `roi turn` and `roi convert`.
- The Charts pane lists the histogram's statistics and the profile's peaks in its menu, so the plots fill their space, and the small histograms have shorter axis labels.
- The Measure pane's buttons fill its menu's width.

## 2.2.8

- A field for a number with a unit takes any unit that converts: type `5 mm` in a field in µm, or an angle in rad. One that cannot be converted is refused, and Messages says why.
- A calibration has no Unit list any more, in the inspector or in Settings: type the unit with the length (`5 mm`); a bare number keeps the unit it has. In the Terminal, `settings calibration-length 5mm` replaces `settings calibration-unit`.
- A label's position is two fields, X and Y.
- Every number and date in the inspector and Messages follows Settings › General › Formats, and is typed that way: axis ends and steps, dates on a date axis, ticks, pixel and row counts. Figures, saved documents, the CSV and the Terminal keep the decimal point.
- A plot template may have any name; one that starts with a lower-case letter no longer stops `settings` commands.
- Restore defaults in Settings › Images sets the calibration back to Pixels.

## 2.2.7

- The splash screen shows two new pictures in black and white: a micrograph of grains with a calibration bar, and a plot of X-ray diffraction patterns of iron on heating.

## 2.2.6

## 2.2.5

- On forge-shell 2.7.34. Settings opens in a window of its own on the desktop, and Settings › General › Formats chooses how numbers and dates are written: the inspector and the Measure pane follow it, and take a decimal comma. The Results table keeps the decimal point.

## 2.2.4

- On forge-shell 2.7.28. The Terminal has no Clear button; type `clear` to empty it.

## 2.2.3

## 2.2.2

- On forge-shell 2.7.26. Number fields and value edit boxes are right-aligned with fixed-width digits, and the status line separates values with commas.
- The repository page is now written for users, with a user guide, the document format and PlotForge's own keys.

## 2.2.1

- On forge-shell 2.7.20. Autosave saves quietly, without a Saved message; a failed autosave is still reported.
- Relaunching soon after a crash offers the unsaved plots at once, and problems opening, restoring or saving a plot show in Messages.

## 2.2.0

- On forge-shell 2.7.19. Autosave, recovering unsaved plots after a crash, the question when closing with unsaved changes, the window's edited mark, opening a double-clicked file and dropping a file on the window now work as in the other Forge apps.
- A plot restored after a crash or opened by a drop saves in place, without asking for a path.
- File › New window, and View › Next tab and Previous tab.
- A worksheet's file can be relinked, and a series can point at another worksheet.
- The plot inspector lists the plot's parts, with the chosen part's properties below; chosen parts are shown in cyan.
- A series can be hidden from the legend, the legend can be dragged into place, and labels fit their text.
- Choosing cells scrolls the view when the pointer passes its edge.

## 2.1.5

## 2.1.4

## 2.1.3

## 2.1.2

## 2.1.1

## 2.1.0

- Linked secondary axes: the top X or right Y axis can follow the main axis through a relation (power, reciprocal, factor and offset, composition from two elements' molar masses, or a formula in x). It needs no series, its ticks are round values or a typed list, and a relation that does not only rise or only fall over the main axis is refused with the reason. Choose it under Add top X axis or Add right Y axis, or with `plot x2link`, `plot y2link`, `plot x2ticks` and `plot y2ticks`.
- forge-shell 2.7.15: the Results table, the threshold histogram's bands and the folded groups are the shell's own parts.

## 2.0.25

## 2.0.24

## 2.0.23

## 2.0.22

## 2.0.21

## 2.0.20

## 2.0.19

## 2.0.18

## 2.0.17

## 2.0.16

## 2.0.15

## 2.0.14

## 2.0.13

## 2.0.12

## 2.0.11

## 2.0.10

## 2.0.9

## 2.0.8

## 2.0.7

## 2.0.6

## 2.0.5

## 2.0.4

## 2.0.3

## 2.0.2

## 2.0.1

## 2.0.0

- The first release under the new numbering, on forge-shell 2.7.4. Earlier history is not carried over.
