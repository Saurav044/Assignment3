# Lionfish Across the Atlantic

An interactive document for CMSC471 Assignment 3. It asks: **How did the
geographic footprint of reported lionfish sightings change from 1985 to
2019, and what can those records tell us about the invasion?**

## Run the draft

Copy the contents of this folder into the root of your assignment repository.
Keep the folders and relative paths intact. Open the folder in VS Code and
use **Open with Live Server** on `index.html`. Or start a local server in
the VS Code terminal:

```sh
python3 -m http.server 8000
```

Then visit <http://localhost:8000>. Opening `index.html` by double click can
prevent the browser from loading the CSV and JSON files. D3 and the data are
bundled locally, so no npm install, API key, or build command is needed.

When you're ready to deploy, push the files and set **Settings → Pages →
Deploy from a branch** to **main** and **/ (root)**, assuming those are the
branch and folder where you put `index.html`.

## What to try

- **Next chapter** jumps to a new time period and fits the map to that
  chapter's region. The four numbered buttons jump directly to any chapter.
- Click a bar, drag the year slider, or use the arrow buttons to inspect an
  individual year. The map and chapter stay in sync.
- **Through year** shows the reported footprint so far. **This year only**
  isolates the selected year's reports. The timeline always shows the full
  study area, even when the map is zoomed in.
- Hover over a dot or click/tap it to inspect its locality and coordinate
  accuracy. The **Featured reports** buttons expose selected examples to
  keyboard and touch users. Use **Reset view** for the chapter framing or
  **Full map** for the complete study area.

Compared with the [USGS animation](https://www.usgs.gov/media/images/reported-lionfish-sightings-animated-map-1985-2020),
the draft adds a linked bar chart to show *when* reports were concentrated
and a map toggle to distinguish that year's reports from earlier ones. It
keeps locations as points and adds no interpolated sightings. Dense areas
can have overlapping points, so use the timeline for exact counts.

## Data and limits

The site uses 11,642 real occurrence records from USGS NAS via GCOOS, the
derived annual counts, Natural Earth land geometry, and chapter and source
metadata. The eight sample records are available for development and the
write-up; they are already included in the full CSV. See [README-data.md](README-data.md)
for the schema, source links, filtering, and rebuild instructions.

Reporting effort varies. These counts are neither fish counts nor reef health
measurements. The final chapter cites a separate experiment on recruitment of
native reef fish. The snapshot ends in 2019; the original animation ends in 2020.

## Suggested parallel edits

| Owner | Files | First contribution |
| --- | --- | --- |
| Story and sources | `data/chapters.json`, `README-data.md` | Refine the chapter copy and verify references. Keep the JSON field names and chapter IDs stable. |
| Interactive map | `app.js` | Review chapter framing, report inspection, and whether a second encoding improves comparisons. |
| Page and release | `index.html`, `styles.css`, `README.md` | Polish the layout, add team details, and prepare the Pages deployment. Keep element IDs stable so the JS still connects. |

Before submitting, add team names and group details, document the team's
design choices and contributions, and have the group write new project code
as required by the [assignment](https://zcliu.github.io/teaching/CMSC471/assignments/A3.html).
This is an AI-assisted starting draft. The underlying records are real USGS data.
