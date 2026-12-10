# Lionfish data · CMSC471 Assignment 3

Copy the `data/` and `scripts/` contents into the matching folders in your
project repo. Keep this file next to your project README. The data is local and
can be served with VS Code Live Server or GitHub Pages; the running site
does not need an API key or a live data request to USGS.

| File | Use |
| --- | --- |
| `data/sightings.csv` | Map and tooltip records: 11,642 rows, 1985–2019. |
| `data/sightings-sample.csv` | Eight real rows for parallel development or sample items in the submission PDF. Same schema as the full CSV. |
| `data/land.geojson` | Natural Earth land polygons, clipped around the study area and oriented for D3 geographic projections. |
| `data/annual-counts.csv` | Linked timeline; one row per year, including years with zero retained records. |
| `data/chapters.json` | Four editable narrative steps, with default years, map bounds, real record IDs to annotate, and sources. |
| `data/metadata.json` | Source, download date, geographic filter, retained and excluded counts, and coordinate accuracy counts. |
| `scripts/prepare_data.py` | Rebuilds the downloaded and derived files; leaves the hand-edited chapter copy unchanged. |

## Schema and use

One sighting row is one source occurrence record, not one fish or a
standardized survey observation.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | integer | Stable USGS occurrence identifier (`usgs_id`). |
| `year` | integer | Source observation year converted from a millisecond timestamp in UTC. |
| `latitude`, `longitude` | number | Source coordinates in decimal degrees. Pass **longitude first** to a D3 projection. |
| `locality` | string | Source location description; may be blank. |
| `accuracy` | string | Source coordinate accuracy, such as Accurate, Approximate or Centroid. |

Sample: record **261964**, year **1985**, latitude **26.043211**, longitude
**−80.081749**, locality *Atlantic Ocean, off Dania (on or near the 3rd reef)*,
accuracy **Approximate**. In a tooltip, keep the source's accuracy label rather
than suggesting that all points are exact.

Use `d3.csv("./data/sightings.csv", d3.autoType)` to load the rows, or change
the filename to the sample CSV when prototyping. The annual CSV columns are
`year`, `records` (rows in that exact year), and `cumulative_records` (rows
through and including that year). A year selector can use the same numeric
`selectedYear` for both views. For a cumulative map show records with
`year <= selectedYear`, and emphasize records from the active chapter up to
that year. On chapter entry use its `defaultYear` and fit to `bounds`, expressed
as `[west, south, east, north]` in geographic coordinates. Show annotation
markers only for records that are visible at the selected year.

`land.geojson` is prepared for D3's spherical winding convention. Its bounds
have extra margin beyond the sighting filter. It shows land, not reef polygons.

## Provenance and transformations

1. **Occurrences:** [GCOOS ArcGIS point layer](https://www.arcgis.com/home/item.html?id=fc6169aa4b39413fb9cca40bb81b57b3),
   derived from the [USGS Nonindigenous Aquatic Species (NAS) Database](https://nas.er.usgs.gov/queries/factsheet.aspx?SpeciesID=963).
   The feature layer is named **Lionfish Observation 1985–2019**, even though the
   service URL contains `1985_2015`. Pulled all 11,647 source rows using paginated ArcGIS queries.
   Converted timestamps to UTC years, retained the study rectangle (99°W–55°W,
   5°N–45°N), dropped four rows with missing coordinates and one outside the
   rectangle, and verified unique source IDs. Trimmed whitespace and converted
   source NULL text values to blanks. Repeated coordinates with distinct IDs are kept.
   Annual and cumulative counts use only the 11,642 retained rows. The snapshot
   ends in 2019; it is separate from the USGS animation that runs through 2020.
2. **Land:** [Natural Earth 1:50m land](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/),
   from the GeoJSON distributed in the Natural Earth vector v5.1.2 repository
   release. Clipped to 137°W–18°W, 12°S–61°N, rounded to five decimal places,
   kept only geometry, and rewound exterior and interior rings for D3.
3. **Story references:** [USGS animation, 1985–2020](https://www.usgs.gov/media/images/reported-lionfish-sightings-animated-map-1985-2020)
   (design inspiration); [Schofield, 2009](https://pubs.usgs.gov/publication/70003597)
   and [2010 update](https://pubs.usgs.gov/publication/70003594) (invasion chronology);
   [USGS genetics summary](https://www.usgs.gov/news/genetics-helps-unravel-invasive-lionfish-introduction-scenarios)
   (uncertain introduction route); [Albins & Hixon, 2008](https://doi.org/10.3354/meps07620)
   (experimental reef fish recruitment).

Suggested visible credit: **Sightings: USGS NAS via GCOOS ArcGIS. Basemap:
Natural Earth. Inspired by the USGS 1985–2020 animated sightings map.**
The feature service also lists The Nature Conservancy, NOAA, National Marine
Sanctuaries, Frontier Survey Company, and the Harte Research Institute as credits.
Link the source notes and cite the separate reef study where you present its finding.

Suggested map note: **Points are documented records. Reporting and survey
effort vary by place and year, so counts do not measure lionfish abundance.
A year or area with no mapped records is not evidence that lionfish were absent.**
The reef experiment is separate evidence; the map cannot measure changes in coral or native fish.

## Rebuild the files

Run `python3 scripts/prepare_data.py` from the project repo. This command
uses Python's standard library, internet access, and GDAL's `ogr2ogr`.
It is only needed to regenerate the data. A future source update could change
the count or location of records; recheck the chapter IDs and PDF sample rows
before replacing this snapshot.
