# Changelog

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
