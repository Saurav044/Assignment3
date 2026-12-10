// The chapter, year, and display mode are shared by the map and the timeline.
const width = 780;
const height = 435;
const number = new Intl.NumberFormat('en-US');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const byId = id => document.getElementById(id);
const detailPrompt = 'Choose a featured report or tap a dot to inspect a record.';

const featureNames = {
  261964: 'Off Dania, Florida',
  251819: 'Tarpon wreck, North Carolina',
  250326: 'John Smith’s Bay, Bermuda',
  244380: 'Andros Island wreck, Bahamas',
  262472: 'Pollito Reef, Costa Rica',
  265590: 'Jan Thiel, Curaçao',
  1529791: 'Vaca Cut, Florida Keys'
};
const sourceNames = {
  'https://nas.er.usgs.gov/queries/factsheet.aspx?SpeciesID=963': 'USGS species profile',
  'https://www.usgs.gov/news/genetics-helps-unravel-invasive-lionfish-introduction-scenarios': 'USGS introduction research',
  'https://pubs.usgs.gov/publication/70003597': 'Spread chronology',
  'https://pubs.usgs.gov/publication/70003594': 'Spread update',
  'https://doi.org/10.3354/meps07620': 'Bahamas reef experiment'
};
const places = [
  { text: 'Gulf of Mexico', coords: [-91, 25] },
  { text: 'Caribbean Sea', coords: [-77.6, 15.2] },
  { text: 'Atlantic Ocean', coords: [-67.8, 37.1] },
  { text: 'Florida', coords: [-82.25, 29.15], land: true },
  { text: 'Dania', coords: [-80.1, 26.04], dx: -25, dy: -10, minZoom: 2 },
  { text: 'North Carolina', coords: [-79.5, 35.7], land: true, minZoom: 1.15 },
  { text: 'Bermuda', coords: [-64.75, 32.3], dy: 18 },
  { text: 'Bahamas', coords: [-77.65, 24.2], dx: 25, dy: -9 },
  { text: 'Cuba', coords: [-79.5, 22.2], dy: -7 },
  { text: 'Yucatán', coords: [-89.85, 20.1], land: true },
  { text: 'Costa Rica', coords: [-84.3, 9.7], dx: -21, dy: 13 },
  { text: 'Curaçao', coords: [-68.94, 12.17], dy: -10 }
];

async function init() {
  const [sightings, annual, land, chapters, metadata] = await Promise.all([
    d3.csv('./data/sightings.csv', d3.autoType),
    d3.csv('./data/annual-counts.csv', d3.autoType),
    d3.json('./data/land.geojson'),
    d3.json('./data/chapters.json'),
    d3.json('./data/metadata.json')
  ]);

  const [firstYear, lastYear] = metadata.year_range;
  const studyBounds = metadata.study_bounds_wsen;
  const recordsByID = new Map(sightings.map(d => [d.id, d]));
  const recordsByYear = d3.group(sightings, d => d.year);
  const annualByYear = new Map(annual.map(d => [d.year, d]));
  const state = { chapterIndex: 0, year: firstYear, mode: 'cumulative', selected: null };
  const map = d3.select('#map');
  const tooltip = byId('tooltip');
  let transform = d3.zoomIdentity;
  let earlier = [];
  let current = [];
  let visible = d3.quadtree().x(d => d.x).y(d => d.y);

  function corners([west, south, east, north]) {
    return [[west, south], [west, north], [east, south], [east, north]];
  }

  // Keep a fixed projection. Zooming then moves the basemap and the sightings together.
  const projection = d3.geoMercator().fitExtent(
    [[36, 21], [width - 36, height - 21]],
    { type: 'MultiPoint', coordinates: corners(studyBounds) }
  );
  const geoPath = d3.geoPath(projection);
  const geography = d3.select('#geography');
  const graticule = d3.geoGraticule().extent([[-114, -14], [-41, 57]]).step([5, 5]);
  geography.append('path').datum(graticule()).attr('class', 'graticule').attr('d', geoPath);
  geography.append('path').datum(land).attr('class', 'land').attr('d', geoPath);
  const [west, south, east, north] = studyBounds;
  const [left, top] = projection([west, north]);
  const [right, bottom] = projection([east, south]);
  geography.append('rect')
    .attr('class', 'study-boundary')
    .attr('x', left).attr('y', top)
    .attr('width', right - left).attr('height', bottom - top);
  for (const record of sightings) {
    [record.x, record.y] = projection([record.longitude, record.latitude]);
  }

  const labels = d3.select('#place-labels').selectAll('text').data(places).join('text')
    .attr('class', d => 'place-label' + (d.land ? ' land-label' : ''))
    .text(d => d.text);
  const ring = d3.select('#record-ring');
  const earlierDots = d3.select('#earlier-dots');
  const currentDots = d3.select('#current-dots');

  // Draw constant-size dots in viewport coordinates so zoom keeps them legible.
  // Combine each mark group in one SVG path to avoid thousands of DOM elements.
  function dotPath(records, radius) {
    const path = d3.pathRound(1);
    const occupied = new Set();
    for (const d of records) {
      const x = transform.applyX(d.x);
      const y = transform.applyY(d.y);
      if (x < -4 || x > width + 4 || y < -4 || y > height + 4) continue;
      // Skip marks that coincide on screen. All records remain in the counts and hit index.
      const cell = Math.round(y) * (width + 12) + Math.round(x);
      if (occupied.has(cell)) continue;
      occupied.add(cell);
      path.moveTo(x + radius, y);
      path.arc(x, y, radius, 0, Math.PI * 2);
    }
    return path.toString();
  }

  function drawRing() {
    if (!state.selected) {
      ring.attr('visibility', 'hidden');
      return;
    }
    const d = state.selected;
    ring.attr('cx', transform.applyX(d.x)).attr('cy', transform.applyY(d.y))
      .attr('visibility', 'visible');
  }

  function drawMap() {
    geography.attr('transform', transform);
    earlierDots.attr('d', dotPath(earlier, transform.k > 2 ? 2.2 : 1.7));
    currentDots.attr('d', dotPath(current, transform.k > 2 ? 3 : 2.55));
    labels.each(function(d) {
      const [x, y] = transform.apply(projection(d.coords));
      const tx = x + (d.dx || 0);
      const ty = y + (d.dy || 0);
      const margin = d.text.length * 3.2 + 6;
      const fits = tx > margin && tx < width - margin && ty > 12 && ty < height - 7;
      const unobstructed = ty > 86 || tx < width * .44;
      d3.select(this).attr('x', tx).attr('y', ty)
        .attr('visibility', fits && unobstructed && transform.k >= (d.minZoom || 0) ? 'visible' : 'hidden');
    });
    drawRing();
  }

  const zoom = d3.zoom()
    .extent([[0, 0], [width, height]])
    .translateExtent([[-230, -185], [width + 230, height + 185]])
    .scaleExtent([.85, 10])
    .filter(event => event.type !== 'wheel' && event.type !== 'dblclick' && !event.button)
    .on('zoom', event => {
      transform = event.transform;
      tooltip.hidden = true;
      drawMap();
    });

  function fit(bounds) {
    const at = corners(bounds).map(projection);
    const [x0, x1] = d3.extent(at, d => d[0]);
    const [y0, y1] = d3.extent(at, d => d[1]);
    const k = Math.min(7, (width - 80) / (x1 - x0), (height - 65) / (y1 - y0));
    return d3.zoomIdentity.translate(width / 2, height / 2)
      .scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
  }

  function moveMap(method, value, animate = true) {
    map.interrupt();
    const target = animate && !reducedMotion.matches ? map.transition().duration(340) : map;
    target.call(method, value);
  }

  function resetView(animate) {
    moveMap(zoom.transform, fit(chapters[state.chapterIndex].bounds), animate);
  }

  function description(d) {
    return d.locality || 'Location description unavailable';
  }

  function recordMeta(d) {
    return d.year + ' · ' + (d.accuracy ? d.accuracy + ' coordinates' : 'Coordinate accuracy not reported') + ' · USGS record ' + d.id;
  }

  function renderRecord() {
    const d = state.selected;
    byId('record-detail').textContent = d ? description(d) + ' — ' + recordMeta(d) : detailPrompt;
    byId('highlights').querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.id) === d?.id));
    });
    drawRing();
  }

  function pickRecord(d) {
    state.selected = d;
    renderRecord();
  }

  function nearestRecord(event) {
    const point = d3.pointer(event, map.node());
    const [x, y] = transform.invert(point);
    // Scale the hit area from CSS pixels to viewBox units, for touch as well as mouse.
    const threshold = (event.pointerType === 'touch' ? 20 : 10) * width / map.node().getBoundingClientRect().width;
    const match = visible.find(x, y, threshold / transform.k);
    return match && transform.applyX(match.x) >= 0 && transform.applyX(match.x) <= width
      && transform.applyY(match.y) >= 0 && transform.applyY(match.y) <= height ? match : null;
  }

  function showTooltip(event) {
    if (event.pointerType === 'touch' || event.buttons) {
      tooltip.hidden = true;
      return;
    }
    const d = nearestRecord(event);
    if (!d) {
      tooltip.hidden = true;
      return;
    }
    const [x, y] = d3.pointer(event, byId('map-frame'));
    const label = document.createElement('strong');
    const meta = document.createElement('span');
    label.textContent = description(d);
    meta.textContent = recordMeta(d);
    tooltip.replaceChildren(label, meta);
    tooltip.hidden = false;
    const frame = byId('map-frame');
    tooltip.style.left = Math.max(6, Math.min(x + 12, frame.clientWidth - tooltip.offsetWidth - 6)) + 'px';
    tooltip.style.top = Math.max(6, Math.min(y + 13, frame.clientHeight - tooltip.offsetHeight - 6)) + 'px';
  }

  map.call(zoom).on('pointermove.inspect', showTooltip)
    .on('pointerleave.inspect', () => { tooltip.hidden = true; })
    .on('click.inspect', event => {
      const d = nearestRecord(event);
      if (d) pickRecord(d);
    });
  byId('zoom-in').addEventListener('click', () => moveMap(zoom.scaleBy, 1.5));
  byId('zoom-out').addEventListener('click', () => moveMap(zoom.scaleBy, 1 / 1.5));
  byId('reset-map').addEventListener('click', () => resetView(true));
  byId('overview-map').addEventListener('click', () => moveMap(zoom.transform, fit(studyBounds)));

  const chapterButtons = d3.select('#chapter-tabs').selectAll('button').data(chapters).join('button')
    .attr('type', 'button')
    .attr('aria-label', (d, i) => 'Chapter ' + (i + 1) + ': ' + d.title)
    .attr('title', d => d.title)
    .text((d, i) => '0' + (i + 1))
    .on('click', (event, d) => setChapter(chapters.indexOf(d)));

  function showFeature(d) {
    if (state.year < d.year || state.mode === 'year') setYear(d.year);
    pickRecord(d);
    const [x, y] = transform.apply([d.x, d.y]);
    if (x < 28 || x > width - 28 || y < 55 || y > height - 28) {
      const k = fit(chapters[state.chapterIndex].bounds).k;
      moveMap(zoom.transform, d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-d.x, -d.y));
    }
  }

  function renderChapter() {
    const chapter = chapters[state.chapterIndex];
    chapterButtons.attr('aria-current', (d, i) => i === state.chapterIndex ? 'step' : null);
    byId('chapter-period').textContent = chapter.startYear + '–' + chapter.endYear;
    byId('chapter-title').textContent = chapter.title;
    byId('chapter-annotation').textContent = chapter.annotation;
    byId('prev-chapter').disabled = state.chapterIndex === 0;
    byId('next-chapter').disabled = state.chapterIndex === chapters.length - 1;

    const highlights = byId('highlights');
    const heading = document.createElement('p');
    heading.className = 'eyebrow';
    heading.textContent = 'Featured reports';
    highlights.replaceChildren(heading);
    for (const id of chapter.highlightIds) {
      const record = recordsByID.get(id);
      if (!record) continue;
      const button = document.createElement('button');
      const year = document.createElement('strong');
      const place = document.createElement('span');
      button.type = 'button';
      button.className = 'highlight';
      button.dataset.id = id;
      year.textContent = record.year;
      place.textContent = featureNames[id] || description(record);
      button.append(year, place);
      button.addEventListener('click', () => showFeature(record));
      highlights.append(button);
    }
    byId('chapter-sources').replaceChildren(...chapter.sources.map(url => {
      const link = document.createElement('a');
      link.href = url;
      link.textContent = sourceNames[url] || 'Chapter reference';
      return link;
    }));
  }

  // One fixed linear scale lets viewers compare the height of any two years.
  const chart = d3.select('#timeline-chart').append('svg')
    .attr('viewBox', '0 0 780 106').attr('aria-hidden', 'true');
  const xTime = d3.scaleBand().domain(annual.map(d => d.year)).range([38, 778]).paddingInner(.26);
  const yTime = d3.scaleLinear().domain([0, d3.max(annual, d => d.records)]).nice(3).range([83, 9]);
  chart.selectAll('.timeline-guide').data(yTime.ticks(3)).join('line')
    .attr('class', 'timeline-guide').attr('x1', 38).attr('x2', 778)
    .attr('y1', yTime).attr('y2', yTime);
  chart.selectAll('.timeline-unit').data(yTime.ticks(3)).join('text')
    .attr('class', 'timeline-unit').attr('x', 1).attr('y', d => yTime(d) + 4)
    .text(d => d ? d / 1000 + 'k' : '0');
  const chapterBand = chart.append('rect').attr('class', 'year-band').attr('y', 7).attr('height', 77).attr('rx', 3);
  const selectedBand = chart.append('rect').attr('class', 'year-selection').attr('y', 7).attr('height', 77)
    .attr('width', xTime.step()).attr('rx', 3);
  const bars = chart.selectAll('.annual-bar').data(annual).join('rect')
    .attr('class', 'annual-bar').attr('x', d => xTime(d.year)).attr('y', d => yTime(d.records))
    .attr('width', xTime.bandwidth()).attr('height', d => yTime(0) - yTime(d.records)).attr('rx', 2);
  chart.selectAll('.year-hit').data(annual).join('rect')
    .attr('class', 'year-hit').attr('x', d => xTime(d.year) - (xTime.step() - xTime.bandwidth()) / 2)
    .attr('y', 5).attr('width', xTime.step()).attr('height', 84)
    .on('click', (event, d) => setYear(d.year))
    .append('title').text(d => d.year + ': ' + number.format(d.records) + ' records');
  chart.selectAll('.timeline-year').data([1985, 1990, 1995, 2000, 2005, 2010, 2015, 2019]).join('text')
    .attr('class', 'timeline-unit timeline-year').attr('text-anchor', 'middle')
    .attr('x', year => xTime(year) + xTime.bandwidth() / 2).attr('y', 100).text(d => d);

  const slider = byId('year-slider');
  slider.min = firstYear;
  slider.max = lastYear;
  byId('first-year').textContent = firstYear;
  byId('last-year').textContent = lastYear;

  function renderYear() {
    const d = annualByYear.get(state.year);
    const chapter = chapters[state.chapterIndex];
    slider.value = state.year;
    slider.setAttribute('aria-valuetext', state.year + ', ' + number.format(d.records) + ' records');
    byId('slider-year').value = state.year;
    byId('view-year').textContent = (state.mode === 'cumulative' ? 'through ' : 'in ') + state.year;
    byId('year-count').textContent = number.format(d.records) + (d.records === 1 ? ' record in ' : ' records in ') + state.year;
    byId('cumulative-count').textContent = number.format(d.cumulative_records) + ' through ' + state.year;
    byId('legend-current').textContent = 'Reports in ' + state.year;
    byId('legend-earlier').hidden = state.mode === 'year';
    byId('prev-year').disabled = state.year === firstYear;
    byId('next-year').disabled = state.year === lastYear;
    byId('mode-cumulative').setAttribute('aria-pressed', String(state.mode === 'cumulative'));
    byId('mode-year').setAttribute('aria-pressed', String(state.mode === 'year'));

    chapterBand.attr('x', xTime(chapter.startYear) - 2)
      .attr('width', xTime(chapter.endYear) - xTime(chapter.startYear) + xTime.bandwidth() + 4);
    selectedBand.attr('x', xTime(state.year) - (xTime.step() - xTime.bandwidth()) / 2);
    bars.classed('is-current', row => row.year === state.year);

    earlier = state.mode === 'cumulative' ? sightings.filter(d => d.year < state.year) : [];
    current = recordsByYear.get(state.year) || [];
    // Add current records last so they take priority when coordinates coincide.
    visible = d3.quadtree().x(d => d.x).y(d => d.y).addAll(earlier).addAll(current);
    if (state.selected && (state.selected.year > state.year ||
        (state.mode === 'year' && state.selected.year !== state.year))) state.selected = null;
    const message = byId('map-message');
    message.hidden = current.length !== 0;
    message.textContent = 'No records in this snapshot for ' + state.year + '.';
    tooltip.hidden = true;
    renderRecord();
    drawMap();
  }

  function setChapter(index, animate = true) {
    if (!chapters[index]) return;
    state.chapterIndex = index;
    state.year = chapters[index].defaultYear;
    state.selected = null;
    renderChapter();
    renderYear();
    resetView(animate);
  }

  function setYear(year) {
    if (!annualByYear.has(year)) return;
    const index = chapters.findIndex(d => year >= d.startYear && year <= d.endYear);
    const chapterChanged = index !== state.chapterIndex;
    state.year = year;
    state.chapterIndex = index;
    if (chapterChanged) {
      state.selected = null;
      renderChapter();
    }
    renderYear();
    if (chapterChanged) resetView(true);
  }

  slider.addEventListener('input', event => setYear(Number(event.target.value)));
  byId('prev-year').addEventListener('click', () => setYear(state.year - 1));
  byId('next-year').addEventListener('click', () => setYear(state.year + 1));
  byId('prev-chapter').addEventListener('click', () => setChapter(state.chapterIndex - 1));
  byId('next-chapter').addEventListener('click', () => setChapter(state.chapterIndex + 1));
  for (const mode of ['cumulative', 'year']) {
    byId('mode-' + mode).addEventListener('click', () => {
      state.mode = mode;
      renderYear();
    });
  }

  const excluded = metadata.source_records - metadata.mapped_records;
  byId('data-summary').textContent = number.format(metadata.mapped_records) + ' mapped records from ' +
    firstYear + '–' + lastYear + '. The timeline includes all records in the study area, even when the map is zoomed in. ' +
    excluded + ' source rows lacked usable coordinates or fell outside the study area. ' +
    'This snapshot ends one year before the USGS animation.';
  setChapter(0, false);
  byId('loading').hidden = true;
  byId('explorer').hidden = false;
}

init().catch(error => {
  console.error(error);
  byId('loading').textContent = 'The map data could not be loaded. Open the project through Live Server or GitHub Pages and check that the data and vendor folders are present.';
});
