<picture>
  <source media="(prefers-color-scheme: dark)" srcset="documentation/images/wordmark-dark.svg">
  <img src="documentation/images/wordmark-light.svg" alt="SK PlotForge">
</picture>

# SK PlotForge

From raw data to publishable figures in one workspace.

## What it does

- **Worksheets as they are:** open CSV, text and Excel files read-only and see their cells as a spreadsheet shows them, ready to plot.
- **Report-ready plots:** turn chosen cells into scatter, line and column plots with two X and two Y axes, linear or log scales, error bars, labels and reusable templates.
- **Curve fitting:** fit regressions, smoothing and nonlinear models, including your own formula, and read each parameter with its standard error and 95% interval.
- **Image analysis without losing the original:** crop, filter and threshold PNG, JPEG and TIFF images as a list of steps you can reorder, turn off or remove.
- **Measurements:** calibrate an image, draw regions, and collect areas, area fractions, grey values and shapes in one results table.
- **Figures and data out:** export plots as PNG, JPEG or SVG, images as PNG or JPEG, and results as CSV.

## Get it

Download the installer from the [latest release](https://github.com/ioanniskostoulis/SK-PlotForge/releases/latest). No other program is needed.

| Platform | Requirements | File | First launch |
|---|---|---|---|
| macOS | macOS 13 or later, Apple silicon | `SK-PlotForge-v<version>.dmg` | The application is not signed: right click it and choose **Open**. |
| Windows | Windows 10 or later, 64-bit | `SK-PlotForge-v<version>.exe` | The setup is not signed: SmartScreen may ask for **More info**, then **Run anyway**. It installs for all users and asks for administrator rights. |

## First five minutes

1. Start PlotForge and drop a CSV or Excel file on the window.
2. Drag across the cells to plot: the first column chosen is X, the next is Y.
3. Pick a plot kind in the toolbar, then click an empty place on the work surface.
4. Click a point of the plot, and under **Fitting** in the inspector choose **Add fit**.
5. Select the plot and choose **File › Export…** to save the figure.

## Learn more

- [User guide](documentation/user/USER-GUIDE.md)
- [Document format (.pfg)](documentation/user/FILE-FORMAT.md)
- [Keyboard shortcuts](documentation/user/SHORTCUTS.md)
- [Changelog](CHANGELOG.md)

## Credits and licence

PlotForge is designed and directed by Ioannis Kostoulis and builds on these works, detailed in [NOTICE.md](NOTICE.md):

- [forge-shell](https://github.com/ioanniskostoulis/SK-forge-shell) provides the frame: menus, tabs, panels, Terminal, dialogs and Settings.
- [Electron](https://www.electronjs.org/) and [Chromium](https://www.chromium.org/) run the desktop application.
- The [Libertinus fonts](https://github.com/alerque/libertinus) set the text and mathematics of plots.
- The shell draws the icons from [GFS Artemisia](https://ctan.org/pkg/gfsartemisia) and Libertinus Sans.
- The Roman font of [FIGlet](https://github.com/ankushbhagats/figlet-fonts) letters the Terminal's wordmark.

PlotForge is licensed under the GNU General Public License, version 2 or later ([LICENSE](LICENSE)). The PlotForge and SK PlotForge names, logo and icon are not granted by it.

## Building from source

See [Development](documentation/DEVELOPMENT.md) to run, test and package PlotForge.
