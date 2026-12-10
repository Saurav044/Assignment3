"""Rebuild the Assignment 3 data from GCOOS/USGS NAS and Natural Earth."""
import csv
import datetime as dt
import json
import math
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from shutil import which
from subprocess import run
from tempfile import TemporaryDirectory
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DATA = Path(__file__).resolve().parents[1] / "data"
FEATURE_LAYER = (
    "https://services1.arcgis.com/qr14biwnHA6Vis6l/arcgis/rest/services/"
    "Lionfish_Observations_1985_2015_WM/FeatureServer/0"
)
LAND = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/"
    "v5.1.2/geojson/ne_50m_land.geojson"
)
FIELDS = ("id", "year", "latitude", "longitude", "locality", "accuracy")
STUDY_BOUNDS = (-99, 5, -55, 45)  # west, south, east, north
MAP_BOUNDS = (-137, -12, -18, 61)
FIRST_YEAR, LAST_YEAR = 1985, 2019
PAGE_SIZE = 2000


def download(url):
    with urlopen(Request(url, headers={"User-Agent": "CMSC471 educational data preparation"}), timeout=30) as response:
        return response.read()


def query(**params):
    result = json.loads(download(FEATURE_LAYER + "/query?" + urlencode({"f": "json", **params})))
    if "error" in result:
        raise RuntimeError(result["error"])
    return result


def get_page(offset):
    result = query(
        where="1=1", returnGeometry="false", orderByFields="objectid ASC",
        outFields="objectid,usgs_id,year,latdd,longdd,locality,lat_long_accuracy",
        resultOffset=offset, resultRecordCount=PAGE_SIZE,
    )
    return [feature["attributes"] for feature in result["features"]]


def get_sightings():
    count = query(where="1=1", returnCountOnly="true")["count"]
    with ThreadPoolExecutor(max_workers=4) as pool:
        raw = [row for page in pool.map(get_page, range(0, count, PAGE_SIZE)) for row in page]
    if len(raw) != count or len({row["objectid"] for row in raw}) != count:
        raise ValueError("Pagination did not return exactly the number of unique records reported by the source.")

    dropped = Counter()
    sightings = []
    for row in raw:
        try:
            year = dt.datetime.fromtimestamp(row["year"] / 1000, tz=dt.timezone.utc).year
        except (TypeError, ValueError, OverflowError, OSError):
            dropped["invalid_or_missing_year"] += 1
            continue
        if not FIRST_YEAR <= year <= LAST_YEAR:
            dropped["outside_year_range"] += 1
            continue
        lat, lon = row["latdd"], row["longdd"]
        if not all(isinstance(n, (int, float)) and math.isfinite(n) for n in (lat, lon)) or not (
            -90 <= lat <= 90 and -180 <= lon <= 180
        ):
            dropped["invalid_or_missing_coordinates"] += 1
            continue
        west, south, east, north = STUDY_BOUNDS
        if not (west <= lon <= east and south <= lat <= north):
            dropped["outside_study_bounds"] += 1
            continue
        sightings.append({
            "id": row["usgs_id"], "year": year, "latitude": lat, "longitude": lon,
            "locality": clean_text(row["locality"]),
            "accuracy": clean_text(row["lat_long_accuracy"]),
        })
    if len({r["id"] for r in sightings}) != len(sightings) or any(r["id"] is None for r in sightings):
        raise ValueError("The retained rows must have unique, nonmissing USGS IDs.")
    sightings.sort(key=lambda r: (r["year"], r["id"]))
    return sightings, count, dropped


def clean_text(value):
    if value is None or value.strip().upper() == "NULL":
        return ""
    return " ".join(value.split())


def write_csv(filename, fields, rows):
    with (DATA / filename).open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fields, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def write_json(filename, value):
    (DATA / filename).write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def orient_ring(ring, clockwise):
    signed_area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))
    return ring if (signed_area < 0) == clockwise else list(reversed(ring))


def get_land():
    with TemporaryDirectory() as tmp:
        source = Path(tmp) / "source.geojson"
        clipped = Path(tmp) / "clipped.geojson"
        source.write_bytes(download(LAND))
        run([
            "ogr2ogr", "-f", "GeoJSON", "-clipsrc", *map(str, MAP_BOUNDS),
            "-lco", "COORDINATE_PRECISION=5", str(clipped), str(source),
        ], check=True)
        raw = json.loads(clipped.read_text(encoding="utf-8"))
    features = []
    for feature in raw["features"]:
        geometry = feature["geometry"]
        kind = geometry["type"]
        if kind not in ("Polygon", "MultiPolygon"):
            raise ValueError(f"Unexpected basemap geometry: {kind}")
        polygons = [geometry["coordinates"]] if kind == "Polygon" else geometry["coordinates"]
        # D3's spherical polygons expect small exterior rings clockwise.
        polygons = [[orient_ring(ring, i == 0) for i, ring in enumerate(poly)] for poly in polygons]
        features.append({"type": "Feature", "properties": {}, "geometry": {
            "type": kind, "coordinates": polygons[0] if kind == "Polygon" else polygons,
        }})
    if not features:
        raise ValueError("No land features inside the basemap extent.")
    return {"type": "FeatureCollection", "features": features}


def main():
    if not which("ogr2ogr"):
        raise SystemExit("GDAL's ogr2ogr is needed to rebuild the basemap. The packaged data is ready to use without GDAL.")
    DATA.mkdir(exist_ok=True)
    rows, raw_count, dropped = get_sightings()
    land = get_land()
    write_csv("sightings.csv", FIELDS, rows)
    starter_ids = {261964, 251819, 250326, 244380, 262472, 265590, 1529791, 1529794}
    write_csv("sightings-sample.csv", FIELDS, (r for r in rows if r["id"] in starter_ids))
    annually = Counter(r["year"] for r in rows)
    cumulative = 0
    timeline = []
    for year in range(FIRST_YEAR, LAST_YEAR + 1):
        cumulative += annually[year]
        timeline.append({"year": year, "records": annually[year], "cumulative_records": cumulative})
    write_csv("annual-counts.csv", tuple(timeline[0]), timeline)
    (DATA / "land.geojson").write_text(json.dumps(land, separators=(",", ":")) + "\n", encoding="utf-8")
    write_json("metadata.json", {
        "source": "USGS Nonindigenous Aquatic Species database via GCOOS ArcGIS snapshot",
        "layer": FEATURE_LAYER,
        "downloaded_on_utc": dt.datetime.now(dt.timezone.utc).date().isoformat(),
        "year_range": [FIRST_YEAR, LAST_YEAR],
        "study_bounds_wsen": STUDY_BOUNDS,
        "basemap_bounds_wsen": MAP_BOUNDS,
        "source_records": raw_count,
        "mapped_records": len(rows),
        "excluded_records": dict(dropped),
        "mapped_records_by_coordinate_accuracy": dict(Counter(r["accuracy"] or "Not recorded" for r in rows)),
        "unit": "One source occurrence record; not a fish, population estimate, or reef health measurement.",
    })
    print(f"{raw_count:,} source rows; {len(rows):,} mapped; excluded: {dict(dropped)}.")


if __name__ == "__main__":
    main()
