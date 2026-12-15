# Lionfish Across the Atlantic

**CMSC471 · Assignment 3 · Canvas Group 13  
**Team:** Saurav Pandey, John Du, Manato Nakatani 
**Live demo:** [GitHub Pages URL]  
**Source repository:** [GitHub repository URL]

## Project overview

How did the geographic footprint of reported lionfish sightings change from 1985 to 2019? This interactive story follows reports from Florida through the western Atlantic, Caribbean, and Gulf. Four chapters introduce different periods of the invasion, and a map and linked bar chart let viewers explore individual years and records at their own pace.

The map uses location to show where sightings were reported and color to distinguish the selected year's records from earlier records. The bar chart uses height to compare annual counts across the full study area, regardless of the current map zoom. The final chapter draws on a separate Bahamas reef experiment to explain why the invasion matters for native reef fish.

## Run the project

Use the **Live demo** link at the top of this README to open the visualization.

To run it locally:

1. Clone the repository and open its root folder in VS Code.
2. Right-click `index.html` and choose **Open with Live Server**.

The site loads the included data and D3 library from the repository. It needs no package installation, API key, or build step.

## Use the visualization

- Use the numbered chapter buttons or **Next chapter** to advance the story and reframe the map.
- Click a timeline bar, move the slider, or use the year arrows to choose a year. Switch between **Through year** and **This year only** to compare the cumulative footprint with a single year's records.
- Hover or tap a point, or choose a featured report, to inspect its year, locality, and coordinate accuracy. Drag to pan, use **+** and **−** to zoom, and choose **Reset view** to return to the chapter's framing.

## Code and file structure

| File | Responsibility |
| --- | --- |
| `index.html` | Page structure: introduction, chapter controls, SVG map, timeline controls, and visible source credits. |
| `styles.css` | Layout, mobile styles, color and type, map symbols, and interaction states. |
| `app.js` | Loads the data, creates the D3 map and timeline, synchronizes the chapter and year, and handles map navigation and record inspection. |
| `data/chapters.json` | Chapter titles, year ranges, map bounds, annotations, featured record IDs, and references. Edit this file to change the story text. |
| `data/sightings.csv` | The 11,642 occurrence records plotted on the map. |
| `data/annual-counts.csv` | 35 rows of annual and cumulative record counts, including years with zero records. |
| `data/land.geojson` | Natural Earth land polygons for the basemap. |
| `data/metadata.json` | Data snapshot, geographic bounds, record totals, and exclusions. |
| `data/sightings-sample.csv` | Eight example rows from the full CSV for testing and documentation. |
| `vendor/` | Bundled D3 v7 library and its license. |

In `app.js`, `init()` loads the CSV and JSON files and builds both views. When a reader chooses a chapter, `setChapter()` sets its default year and resets the map to the chapter's bounds. When the reader chooses a year, `setYear()` updates the active chapter if needed. Both call `renderYear()`, which updates the bar chart selection and counts and passes the corresponding sightings to the map. `drawMap()` renders those points with the current pan and zoom.

## Data and sources

The sightings come from the [USGS Nonindigenous Aquatic Species database](https://nas.er.usgs.gov/queries/factsheet.aspx?SpeciesID=963) via the [GCOOS ArcGIS layer](https://www.arcgis.com/home/item.html?id=fc6169aa4b39413fb9cca40bb81b57b3). The timeline groups the 11,642 records by observation year. Distinct IDs are retained even when coordinates repeat. The [USGS sightings animation](https://www.usgs.gov/media/images/reported-lionfish-sightings-animated-map-1985-2020) inspired the project. We used wanted to use a similar basemap image in our visualization, so we used GPT 6.2 to search for a clean copy where we could drop datapoints which were easy to see. The basemap is clipped from [Natural Earth 1:50m land](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/).

Each sighting has a source record `id`, observation `year`, `latitude` and `longitude` in decimal degrees, a `locality` description, and a coordinate `accuracy` label. Sample records:

| ID | Year | Latitude | Longitude | Locality (shortened) | Accuracy |
| --- | ---: | ---: | ---: | --- | --- |
| 261964 | 1985 | 26.043211 | -80.081749 | Off Dania, Florida | Approximate |
| 250326 | 2004 | 32.3182 | -64.7115 | John Smith's Bay, Bermuda | Accurate |
| 262472 | 2009 | 9.749832 | -82.817216 | Pollito Reef, Costa Rica | Accurate |
