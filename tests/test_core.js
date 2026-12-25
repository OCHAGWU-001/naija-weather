// Node tests for weather-core.js — run: node tests/test_core.js
const assert = require('assert');
const W = require('../weather-core.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('16 Nigerian cities incl. Lagos, Abuja, Bauchi', () => {
  assert.strictEqual(W.CITIES.length, 16);
  assert.ok(W.CITIES.some(c => c.name === 'Lagos'));
  assert.ok(W.CITIES.some(c => c.name === 'Bauchi'));
  W.CITIES.forEach(c => { assert.ok(c.lat > 4 && c.lat < 14); assert.ok(c.lon > 2 && c.lon < 15); });
});
t('WMO codes describe day/night', () => {
  assert.strictEqual(W.describe(0, 1).label, 'Clear sky');
  assert.strictEqual(W.describe(0, 0).icon, '🌙');
  assert.strictEqual(W.describe(95, 1).label, 'Thunderstorm');
  assert.strictEqual(W.describe(999, 1).label, 'Unknown');
});
t('temperature units', () => {
  assert.strictEqual(W.fmtTemp(30, 'C'), '30°C');
  assert.strictEqual(W.fmtTemp(30, 'F'), '86°F');
  assert.strictEqual(W.fmtTemp(null, 'C'), '—');
});
t('buildUrl targets Open-Meteo Lagos time, no key', () => {
  const u = W.buildUrl(W.CITIES[0]);
  assert.ok(u.startsWith('https://api.open-meteo.com/v1/forecast?'));
  assert.ok(u.includes('timezone=Africa%2FLagos'));
  assert.ok(!/apikey|api_key/i.test(u));
});
const fixture = {
  current: { time: '2026-12-19T11:00', temperature_2m: 31.4, apparent_temperature: 36.1,
    relative_humidity_2m: 68, is_day: 1, weather_code: 2, wind_speed_10m: 14,
    wind_direction_10m: 225, surface_pressure: 1012 },
  hourly: { time: ['2026-12-19T10:00','2026-12-19T11:00','2026-12-19T12:00'],
    temperature_2m: [30,31.4,32], weather_code: [1,2,61],
    precipitation_probability: [10,20,70], is_day: [1,1,1] },
  daily: { time: ['2026-12-19','2026-12-20'], weather_code: [61,0],
    temperature_2m_max: [33,34], temperature_2m_min: [24,25],
    precipitation_probability_max: [70,10],
    sunrise: ['2026-12-19T06:35','2026-12-20T06:36'],
    sunset: ['2026-12-19T18:12','2026-12-20T18:12'], uv_index_max: [9.5,10] }
};
t('parseForecast normalises and starts hourly at now', () => {
  const f = W.parseForecast(fixture, W.CITIES[0]);
  assert.strictEqual(f.current.temp, 31.4);
  assert.strictEqual(f.hourly.length, 2);
  assert.strictEqual(f.hourly[0].time, '2026-12-19T11:00');
  assert.strictEqual(f.daily[0].rainChance, 70);
});
t('parseForecast throws on API error payload (429 etc.)', () => {
  assert.throws(() => W.parseForecast({ error: true, reason: 'Daily API request limit exceeded' }, W.CITIES[0]), /limit/);
  assert.throws(() => W.parseForecast({}, W.CITIES[0]), /Incomplete/);
});
t('compass + UV labels', () => {
  assert.strictEqual(W.compass(0), 'N'); assert.strictEqual(W.compass(225), 'SW');
  assert.strictEqual(W.compass(360), 'N'); assert.strictEqual(W.uvLabel(9.5), 'Very high');
  assert.strictEqual(W.uvLabel(1), 'Low');
});
t('advice warns on rain chance, heat and UV', () => {
  const tips = W.advice(W.parseForecast(fixture, W.CITIES[0])).join(' ');
  assert.ok(/umbrella/i.test(tips)); assert.ok(/UV/i.test(tips));
});
t('advice for thunderstorm', () => {
  const f = W.parseForecast(JSON.parse(JSON.stringify(fixture)), W.CITIES[0]);
  f.current.code = 95;
  assert.ok(/Thunderstorm/.test(W.advice(f).join(' ')));
});
t('city search by name and state', () => {
  assert.strictEqual(W.searchCities('bau').length, 1);
  assert.ok(W.searchCities('rivers').some(c => c.name === 'Port Harcourt'));
  assert.strictEqual(W.searchCities('').length, 16);
  assert.strictEqual(W.searchCities('zzzz').length, 0);
});

t('all 774 LGAs, 37 states incl FCT', () => {
  assert.strictEqual(W.placesData().length, 37);
  assert.strictEqual(W.allLgas().length, 774);
  W.allLgas().forEach(l => {
    assert.ok(l.lat > 4 && l.lat < 14, l.name + ' lat');
    assert.ok(l.lon > 2 && l.lon < 15, l.name + ' lon');
  });
});
t('per-state LGA counts: Lagos 20, Kano 44, FCT 6, Benue 23', () => {
  assert.strictEqual(W.lgasOf('Lagos').length, 20);
  assert.strictEqual(W.lgasOf('Kano').length, 44);
  assert.strictEqual(W.lgasOf('Federal Capital Territory').length, 6);
  assert.strictEqual(W.lgasOf('Benue').length, 23);
  assert.ok(W.lgasOf('Benue').some(l => l.name === 'Makurdi'));
});
t('LGA search by name and state', () => {
  assert.ok(W.searchPlaces('ikeja').some(l => l.state === 'Lagos'));
  assert.ok(W.searchPlaces('makurdi').some(l => l.state === 'Benue'));
  assert.strictEqual(W.searchPlaces('').length, 0);
  assert.strictEqual(W.searchPlaces('zzzz').length, 0);
});
t('extreme alerts only when thresholds crossed', () => {
  const calm = W.parseForecast(JSON.parse(JSON.stringify(fixture)), W.CITIES[0]);
  calm.current.code = 0; calm.current.temp = 28; calm.current.feelsLike = 30;
  calm.current.humidity = 60; calm.current.windKph = 10; calm.daily[0].uvMax = 5;
  assert.strictEqual(W.extremeAlerts(calm, { dust: 10, pm10: 20 }).length, 0);
  const wild = W.parseForecast(JSON.parse(JSON.stringify(fixture)), W.CITIES[0]);
  wild.current.code = 95; wild.current.temp = 39; wild.current.feelsLike = 44;
  wild.current.humidity = 95; wild.current.windKph = 60; wild.daily[0].uvMax = 12;
  const types = W.extremeAlerts(wild, { dust: 300 }).map(a => a.type);
  ['thunderstorm','heat','humidity','wind','uv','dust'].forEach(x => assert.ok(types.includes(x), x));
});
t('morning summary has greeting, range, sunrise, prep', () => {
  const m = W.morningSummary(W.parseForecast(fixture, W.CITIES[0]));
  assert.ok(/Good morning/.test(m.title));
  assert.ok(/06:35/.test(m.body)); assert.ok(/umbrella/i.test(m.body));
});
t('earthquake relevance: near or M7+ only', () => {
  const lagos = { name: 'Ikeja', lat: 6.61, lon: 3.34 };
  const near = { id: 'x1', properties: { mag: 5.0, place: 'near' }, geometry: { coordinates: [3.5, 6.8] } };
  const farSmall = { id: 'x2', properties: { mag: 5.0, place: 'far' }, geometry: { coordinates: [140, 35] } };
  const farBig = { id: 'x3', properties: { mag: 7.2, place: 'far' }, geometry: { coordinates: [140, 35] } };
  assert.ok(W.quakeAlert(near, lagos));
  assert.strictEqual(W.quakeAlert(farSmall, lagos), null);
  assert.ok(W.quakeAlert(farBig, lagos));
});
t('GDACS storm/volcano relevance: near or Orange/Red only', () => {
  const lagos = { name: 'Ikeja', lat: 6.61, lon: 3.34 };
  assert.ok(W.gdacsAlert({ type: 'TC', title: 'storm', country: 'X', lat: 7, lon: 4, alertLevel: 'Green' }, lagos));
  assert.strictEqual(W.gdacsAlert({ type: 'TC', title: 'storm', country: 'X', lat: 20, lon: -60, alertLevel: 'Green' }, lagos), null);
  assert.ok(W.gdacsAlert({ type: 'VO', title: 'volcano', country: 'Y', lat: 0, lon: 110, alertLevel: 'Red' }, lagos));
  assert.strictEqual(W.gdacsAlert({ type: 'FL', title: 'flood', country: 'Z', lat: 7, lon: 4, alertLevel: 'Red' }, lagos), null);
});

t('night summary: extreme cold -> cover up + heater', () => {
  const f = W.parseForecast(JSON.parse(JSON.stringify(fixture)), W.CITIES[0]);
  f.hourly = [{ time: '2026-12-19T22:00', temp: 2, code: 0, rainChance: 0, isDay: 0 },
              { time: '2026-12-20T03:00', temp: -1, code: 0, rainChance: 0, isDay: 0 }];
  f.current.temp = 4; f.current.code = 0; f.current.humidity = 50; f.current.windKph = 5;
  f.daily[1].code = 0; f.daily[1].rainChance = 0;
  const m = W.nightSummary(f);
  assert.ok(/Good night/.test(m.title));
  assert.ok(/cover up properly/i.test(m.body)); assert.ok(/heater/i.test(m.body));
  assert.ok(/-1°C/.test(m.body));
});
t('night summary: hot night -> AC or fan', () => {
  const f = W.parseForecast(JSON.parse(JSON.stringify(fixture)), W.CITIES[0]);
  f.hourly = [{ time: '2026-12-19T22:00', temp: 30, code: 0, rainChance: 0, isDay: 0 },
              { time: '2026-12-20T03:00', temp: 28, code: 0, rainChance: 0, isDay: 0 }];
  f.current.temp = 33; f.current.code = 0; f.current.humidity = 55; f.current.windKph = 5;
  f.daily[1].code = 0; f.daily[1].rainChance = 0;
  const m = W.nightSummary(f);
  assert.ok(/Hot night/.test(m.body)); assert.ok(/AC or a fan/.test(m.body));
});
t('night summary: rain/storm overnight -> windows + umbrella', () => {
  const f = W.parseForecast(JSON.parse(JSON.stringify(fixture)), W.CITIES[0]);
  f.hourly = [{ time: '2026-12-19T22:00', temp: 24, code: 95, rainChance: 90, isDay: 0 }];
  f.current.temp = 25; f.current.code = 95; f.current.humidity = 80; f.current.windKph = 20;
  const m = W.nightSummary(f);
  assert.ok(/Thunderstorm tonight/.test(m.body));
  const g = W.parseForecast(JSON.parse(JSON.stringify(fixture)), W.CITIES[0]);
  g.hourly = [{ time: '2026-12-19T23:00', temp: 23, code: 63, rainChance: 80, isDay: 0 }];
  g.current.temp = 24; g.current.code = 63; g.current.humidity = 70; g.current.windKph = 8;
  g.daily[1].code = 63;
  const m2 = W.nightSummary(g);
  assert.ok(/close windows/i.test(m2.body)); assert.ok(/umbrella/i.test(m2.body));
});
t('night summary: calm night + dust/humidity tips', () => {
  const f = W.parseForecast(JSON.parse(JSON.stringify(fixture)), W.CITIES[0]);
  f.hourly = [{ time: '2026-12-19T22:00', temp: 22, code: 0, rainChance: 0, isDay: 0 }];
  f.current.temp = 24; f.current.code = 0; f.current.humidity = 50; f.current.windKph = 5;
  f.daily[1].code = 0; f.daily[1].rainChance = 0;
  assert.ok(/calm, comfortable/.test(W.nightSummary(f).body));
  assert.ok(/Dusty air/.test(W.nightSummary(f, { dust: 300 }).body));
  f.current.humidity = 95; f.current.temp = 29;
  assert.ok(/Humid night/.test(W.nightSummary(f).body));
});

// ---- Landmark imagery ----
const LM = require('../landmarks.js');
t('curated country landmarks resolve to right monument', () => {
  assert.strictEqual(LM.countryCandidates('France')[0].title, 'Eiffel Tower');
  assert.strictEqual(LM.countryCandidates('Egypt')[0].title, 'Great Pyramid of Giza');
  assert.strictEqual(LM.countryCandidates('Nigeria')[0].title, 'Zuma Rock');
  assert.strictEqual(LM.countryCandidates('United Arab Emirates')[0].title, 'Burj Khalifa');
  assert.ok(Object.keys(LM.COUNTRY).length >= 60);
});
t('curated city/state landmarks', () => {
  assert.strictEqual(LM.candidatesFor({ name: 'Lagos', state: 'Lagos' })[0].title, 'Lekki-Ikoyi Link Bridge');
  assert.strictEqual(LM.candidatesFor({ name: 'Makurdi', state: 'Benue' })[0].title, 'Makurdi');
  assert.strictEqual(LM.stateCandidates('Benue')[0].title, 'Makurdi');
  assert.strictEqual(LM.stateCandidates('Lagos')[0].title, 'Lekki-Ikoyi Link Bridge');
});
t('wiki url building + parse + pick with fallback chain', () => {
  const u = LM.buildWikiUrl(['Eiffel Tower', 'Zuma Rock'], 800);
  assert.ok(u.includes('en.wikipedia.org/w/api.php'));
  assert.ok(u.includes('Eiffel%20Tower'));
  const data = { query: { redirects: [{ from: 'Old Name', to: 'New Name' }],
    pages: { '1': { title: 'New Name', thumbnail: { source: 'https://x/img.jpg' } },
             '2': { title: 'No Pic' } } } };
  const imgs = LM.parseWikiImages(data);
  assert.strictEqual(imgs['Old Name'], 'https://x/img.jpg');
  const cands = [{ title: 'No Pic', label: 'No Pic', kind: 'place' },
                 { title: 'Old Name', label: 'Old Name (Region)', kind: 'region' }];
  const picked = LM.pickImage(cands, imgs);
  assert.strictEqual(picked.kind, 'region');
  assert.ok(LM.attribution(picked).includes('Wikimedia Commons'));
  assert.strictEqual(LM.pickImage(cands, {}), null);
});
t('unknown LGA falls back to labelled region then signboard', () => {
  const cands = LM.candidatesFor({ name: 'Obscureville', state: 'Benue' });
  assert.ok(cands.some(c => c.kind === 'region' && /Benue/.test(c.label)));
  const s = LM.signboard({ name: 'Obscureville', state: 'Benue' });
  assert.strictEqual(s.top, 'WELCOME TO');
  assert.strictEqual(s.main, 'OBSCUREVILLE');
  assert.ok(s.sub.includes('Local Government'));
  assert.ok(s.note.includes('no free photo'));
  const w = LM.signboard({ name: 'Smalltown', country: 'France' });
  assert.strictEqual(w.main, 'SMALLTOWN');
});
t('widget summary for home-screen/desktop widget', () => {
  const f = W.parseForecast(fixture, W.allLgas().find(l => l.name === 'Ikeja'));
  const s = W.widgetSummary(f, 'C');
  assert.ok(s.place.includes('Ikeja')); assert.ok(/\u00b0C/.test(s.temp));
  assert.ok(s.icon && s.label && s.hilo.includes('H '));
  assert.strictEqual(typeof s.lat, 'number');
});
t('responsive layout modes: floating/phone/tablet/wide', () => {
  assert.strictEqual(W.layoutMode(320), 'compact');
  assert.strictEqual(W.layoutMode(412), 'compact');
  assert.strictEqual(W.layoutMode(600), 'phone');
  assert.strictEqual(W.layoutMode(800), 'tablet');   // foldable open / tablet
  assert.strictEqual(W.layoutMode(1280), 'wide');    // tablet landscape / Windows
});
// ---- v2.4: MET Norway second source + extra features ----
const metFixture = { properties: { meta: { updated_at: '2026-12-20T09:16:44Z' },
  timeseries: [
    { time: '2026-12-20T10:00:00Z', data: { instant: { details: { air_temperature: 31.0, relative_humidity: 45.6, air_pressure_at_sea_level: 1013.2, wind_speed: 0.6, wind_from_direction: 153.6 } }, next_1_hours: { summary: { symbol_code: 'clearsky_day' } } } },
    { time: '2026-12-20T11:00:00Z', data: { instant: { details: { air_temperature: 32.5, relative_humidity: 39.4, air_pressure_at_sea_level: 1012.4, wind_speed: 1.2, wind_from_direction: 158.9 } }, next_1_hours: { summary: { symbol_code: 'clearsky_day' } } } }
  ] } };
t('MET Norway url: compact endpoint, 4dp coords, no key', () => {
  const u = W.buildMetUrl({ lat: 6.60181, lon: 3.35149 });
  assert.strictEqual(u, 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=6.6018&lon=3.3515');
  assert.ok(!/apikey|api_key/i.test(u));
});
t('parseMetForecast picks entry closest to now, converts wind m/s->km/h', () => {
  const m = W.parseMetForecast(metFixture, '2026-12-20T10:20:00Z');
  assert.strictEqual(m.temp, 31.0); assert.strictEqual(m.source, 'MET Norway');
  assert.strictEqual(m.updatedAt, '2026-12-20T09:16:44Z');
  assert.ok(Math.abs(m.windKph - 2.16) < 0.01);
  // 10:34 is closer to the 11:00 entry (26 min) than 10:00 (34 min)
  assert.strictEqual(W.parseMetForecast(metFixture, '2026-12-20T10:34:00Z').temp, 32.5);
});
t('parseMetForecast throws on malformed payload (graceful failure path)', () => {
  assert.throws(() => W.parseMetForecast({}, Date.now()), /MET Norway/);
  assert.throws(() => W.parseMetForecast({ properties: { timeseries: [{ time: '2026-12-20T10:00:00Z', data: { instant: { details: {} } } }] } }), /no temperature/);
  assert.throws(() => W.parseMetForecast(null), /MET Norway/);
});
t('compareTemps: difference, average, and unavailable second source', () => {
  const c = W.compareTemps(32.7, 31.0);
  assert.strictEqual(c.available, true);
  assert.ok(Math.abs(c.diff - (-1.7)) < 1e-9);
  assert.ok(Math.abs(c.absDiff - 1.7) < 1e-9);
  assert.ok(Math.abs(c.average - 31.85) < 1e-9);
  const down = W.compareTemps(32.7, null); // app works on Open-Meteo alone
  assert.strictEqual(down.available, false);
  assert.strictEqual(down.average, 32.7); assert.strictEqual(down.diff, null);
  assert.strictEqual(W.compareTemps(null, 31).average, null);
  assert.strictEqual(W.fmtTempDiff(-1.7, 'C'), '-1.7°C');
  assert.strictEqual(W.fmtTempDiff(2, 'F'), '+3.6°F'); // gap conversion, no +32
  assert.strictEqual(W.fmtTemp1(32.7, 'C'), '32.7°C');
});
t('extended Open-Meteo fields: gusts, dew point, visibility, UV, precip mm', () => {
  const rich = JSON.parse(JSON.stringify(fixture));
  rich.current.wind_gusts_10m = 15.1;
  rich.hourly.precipitation = [0, 0.2, 4.5];
  rich.hourly.dew_point_2m = [20, 21.5, 22];
  rich.hourly.visibility = [17000, 16540, 8000];
  rich.hourly.wind_gusts_10m = [9, 15.1, 30];
  rich.hourly.uv_index = [5, 7.2, 6];
  rich.daily.precipitation_sum = [4.7, 0];
  rich.daily.wind_gusts_10m_max = [31, 27];
  const f = W.parseForecast(rich, W.CITIES[0]);
  assert.strictEqual(f.current.gustKph, 15.1);
  assert.strictEqual(f.current.dewPoint, 21.5);      // current hour 11:00
  assert.strictEqual(f.current.visibilityM, 16540);
  assert.strictEqual(f.current.uv, 7.2);
  assert.strictEqual(f.hourly[1].precipMm, 4.5);
  assert.strictEqual(f.daily[0].precipMm, 4.7);
  assert.strictEqual(f.daily[0].gustMaxKph, 31);
  const old = W.parseForecast(fixture, W.CITIES[0]); // old cache still parses
  assert.strictEqual(old.current.dewPoint, null);
  assert.strictEqual(old.daily[0].precipMm, null);
  const u = W.buildUrl(W.CITIES[0]);
  ['wind_gusts_10m', 'dew_point_2m', 'visibility', 'uv_index', 'precipitation_sum']
    .forEach(k => assert.ok(u.includes(k), k));
});
t('air quality parse + AQI labels, null on bad payload', () => {
  const air = W.parseAir({ current: { time: '2026-12-20T11:00', us_aqi: 243, european_aqi: 106, pm2_5: 153.7, pm10: 292.4, dust: 263 } });
  assert.strictEqual(air.usAqi, 243); assert.strictEqual(air.pm25, 153.7);
  assert.strictEqual(W.aqiLabel(243), 'Very unhealthy');
  assert.strictEqual(W.aqiLabel(40), 'Good'); assert.strictEqual(W.aqiLabel(80), 'Moderate');
  assert.strictEqual(W.aqiLabel(400), 'Hazardous'); assert.strictEqual(W.aqiLabel(null), '—');
  assert.strictEqual(W.parseAir({}), null); assert.strictEqual(W.parseAir(null), null);
});
t('rain outlook totals mm, max chance, first wet hour', () => {
  const hourly = [
    { time: '2026-12-20T12:00', precipMm: 0, rainChance: 10 },
    { time: '2026-12-20T13:00', precipMm: 0.2, rainChance: 60 },
    { time: '2026-12-20T14:00', precipMm: 4.5, rainChance: 90 },
    { time: '2026-12-20T15:00', precipMm: null, rainChance: null }];
  const r = W.rainOutlook(hourly, 12);
  assert.strictEqual(r.totalMm, 4.7); assert.strictEqual(r.maxChance, 90);
  assert.strictEqual(r.wetHours, 2); assert.strictEqual(r.firstWetTime, '2026-12-20T13:00');
  assert.strictEqual(W.rainOutlook([], 12).totalMm, null);
});
t('moon phase estimate + daylight length', () => {
  const newMoon = W.moonPhase(new Date('2000-01-06T18:14:00Z'));
  assert.strictEqual(newMoon.name, 'New moon'); assert.ok(newMoon.illumination <= 2);
  const full = W.moonPhase(new Date('2000-01-21T04:40:00Z')); // ~14.4d later
  assert.ok(full.illumination >= 95); assert.strictEqual(full.estimate, true);
  assert.strictEqual(W.daylightLabel('2026-12-20T06:51', '2026-12-20T18:36'), '11h 45m');
  assert.strictEqual(W.daylightLabel(null, null), null);
});
t('favourites toggle, dedupe, cap', () => {
  const ikeja = { name: 'Ikeja', state: 'Lagos', lat: 6.6, lon: 3.35 };
  let favs = W.toggleFavourite([], ikeja);
  assert.ok(W.isFavourite(favs, ikeja));
  favs = W.toggleFavourite(favs, ikeja);
  assert.strictEqual(favs.length, 0);
  for (let i = 0; i < 12; i++) favs = W.toggleFavourite(favs, { name: 'LGA' + i, state: 'S', lat: 6, lon: 3 });
  assert.strictEqual(favs.length, 8);
  assert.strictEqual(favs[0].name, 'LGA11'); // newest first
});
t('hourly temperature graph points scale to min/max', () => {
  const g = W.tempGraphPoints([{ temp: 24 }, { temp: 30 }, { temp: 27 }], 300, 100, 10);
  assert.strictEqual(g.min, 24); assert.strictEqual(g.max, 30);
  const pts = g.points.split(' ');
  assert.strictEqual(pts.length, 3);
  assert.strictEqual(pts[0], '10.0,90.0'); assert.strictEqual(pts[1], '150.0,10.0');
  assert.strictEqual(W.tempGraphPoints([{ temp: 24 }], 300, 100, 10), null);
});
t('christmas theme: Dec 1-27 on, auto-off Dec 28, off rest of year', () => {
  const at = (m, d) => W.christmasTheme(new Date(2026, m, d, 12));
  assert.strictEqual(at(10, 30).active, false); // Nov 30
  assert.strictEqual(at(11, 1).active, true);
  assert.strictEqual(at(11, 1).daysToChristmas, 24);
  assert.strictEqual(at(11, 22).daysToChristmas, 3);
  assert.strictEqual(at(11, 24).phase, 'christmas-eve');
  assert.strictEqual(at(11, 25).phase, 'christmas-day');
  assert.ok(/Merry Christmas/.test(at(11, 25).message));
  assert.strictEqual(at(11, 26).phase, 'boxing-day');
  assert.strictEqual(at(11, 27).active, true);
  assert.strictEqual(at(11, 28).active, false); // auto-off, 3 days after Christmas
  assert.strictEqual(at(11, 31).active, false);
  assert.strictEqual(at(0, 1).active, false); // Jan 1
  assert.strictEqual(at(6, 25).active, false); // Jul 25
  assert.strictEqual(W.christmasTheme(new Date('nonsense')).active, false);
  // Same window every year, incl. leap years and day boundaries
  assert.strictEqual(W.christmasTheme(new Date(2028, 11, 1, 0, 1)).active, true);
  assert.strictEqual(W.christmasTheme(new Date(2028, 11, 27, 23, 59)).active, true);
  assert.strictEqual(W.christmasTheme(new Date(2028, 11, 28, 0, 1)).active, false);
});
// ---- Boundary / edge cases (23 Dec 2026) ----
t('compass sector boundaries, wrap-around and invalid input', () => {
  assert.strictEqual(W.compass(22.4), 'N'); assert.strictEqual(W.compass(22.5), 'NE');
  assert.strictEqual(W.compass(67.4), 'NE'); assert.strictEqual(W.compass(67.5), 'E');
  assert.strictEqual(W.compass(112.5), 'SE'); assert.strictEqual(W.compass(157.5), 'S');
  assert.strictEqual(W.compass(202.5), 'SW'); assert.strictEqual(W.compass(247.5), 'W');
  assert.strictEqual(W.compass(292.5), 'NW'); assert.strictEqual(W.compass(337.4), 'NW');
  assert.strictEqual(W.compass(337.5), 'N'); assert.strictEqual(W.compass(-22.5), 'N');
  assert.strictEqual(W.compass(-22.6), 'NW'); assert.strictEqual(W.compass(-45), 'NW');
  assert.strictEqual(W.compass(765), 'NE'); // 720 + 45
  assert.strictEqual(W.compass(null), '—'); assert.strictEqual(W.compass(NaN), '—');
  assert.strictEqual(W.compass(Infinity), '—');
});
t('UV label band boundaries and invalid input', () => {
  assert.strictEqual(W.uvLabel(0), 'Low'); assert.strictEqual(W.uvLabel(2.9), 'Low');
  assert.strictEqual(W.uvLabel(3), 'Moderate'); assert.strictEqual(W.uvLabel(5.9), 'Moderate');
  assert.strictEqual(W.uvLabel(6), 'High'); assert.strictEqual(W.uvLabel(7.9), 'High');
  assert.strictEqual(W.uvLabel(8), 'Very high'); assert.strictEqual(W.uvLabel(10.9), 'Very high');
  assert.strictEqual(W.uvLabel(11), 'Extreme');
  assert.strictEqual(W.uvLabel(null), '—'); assert.strictEqual(W.uvLabel(NaN), '—');
  assert.strictEqual(W.uvLabel(-0.1), '—'); assert.strictEqual(W.uvLabel(Infinity), '—');
});
function calmForecast(mut) {
  const f = W.parseForecast(JSON.parse(JSON.stringify(fixture)), W.CITIES[0]);
  f.current.code = 0; f.current.temp = 28; f.current.feelsLike = 30;
  f.current.humidity = 60; f.current.windKph = 10;
  f.daily[0].rainChance = 0; f.daily[0].uvMax = 5;
  if (mut) mut(f);
  return f;
}
t('advice thresholds: rain chance, heat, cool, UV and wind boundaries', () => {
  const tips = mut => W.advice(calmForecast(mut)).join(' ');
  assert.ok(!/umbrella/i.test(tips(f => { f.daily[0].rainChance = 29; })));
  assert.ok(/Some rain possible/.test(tips(f => { f.daily[0].rainChance = 30; })));
  assert.ok(/Some rain possible/.test(tips(f => { f.daily[0].rainChance = 59; })));
  assert.ok(/High chance of rain/.test(tips(f => { f.daily[0].rainChance = 60; })));
  // Falling rain / thunderstorm outrank the rain-chance tips.
  assert.ok(/Rain is falling/.test(tips(f => { f.current.code = 51; })));
  const storm = tips(f => { f.current.code = 95; f.daily[0].rainChance = 90; });
  assert.ok(/Thunderstorm/.test(storm) && !/Rain is falling/.test(storm));
  assert.ok(!/Hot day|Serious heat/.test(tips(f => { f.current.temp = 31.9; })));
  assert.ok(/Hot day/.test(tips(f => { f.current.temp = 32; })));
  assert.ok(/Hot day/.test(tips(f => { f.current.temp = 34.9; })));
  assert.ok(/Serious heat/.test(tips(f => { f.current.temp = 35; })));
  assert.ok(!/jacket/.test(tips(f => { f.current.temp = 18.1; })));
  assert.ok(/jacket/.test(tips(f => { f.current.temp = 18; })));
  // Missing temperature must not read as cold (null <= 18 in JS).
  assert.ok(/Fine weather/.test(tips(f => { f.current.temp = null; })));
  assert.ok(!/UV is/.test(tips(f => { f.daily[0].uvMax = 7.9; })));
  assert.ok(/UV is very high/.test(tips(f => { f.daily[0].uvMax = 8; })));
  assert.ok(!/Strong wind/.test(tips(f => { f.current.windKph = 39.9; })));
  assert.ok(/Strong wind \(40 km\/h\)/.test(tips(f => { f.current.windKph = 40; })));
});
t('extreme alert thresholds: heat/feels-like, humidity, wind, UV, dust', () => {
  const types = (mut, air) => W.extremeAlerts(calmForecast(mut), air).map(a => a.type);
  assert.ok(!types(f => { f.current.temp = 37.9; f.current.feelsLike = 41.9; }).includes('heat'));
  assert.ok(types(f => { f.current.temp = 30; f.current.feelsLike = 42; }).includes('heat'));
  const noFeels = W.extremeAlerts(calmForecast(f => {
    f.current.temp = 38; f.current.feelsLike = null;
  })).find(a => a.type === 'heat');
  assert.ok(noFeels && !/feels 0/.test(noFeels.body), noFeels && noFeels.body);
  assert.ok(!types(f => { f.current.humidity = 91.9; f.current.temp = 30; }).includes('humidity'));
  assert.ok(!types(f => { f.current.humidity = 92; f.current.temp = 29.9; }).includes('humidity'));
  assert.ok(types(f => { f.current.humidity = 92; f.current.temp = 30; }).includes('humidity'));
  assert.ok(!types(f => { f.current.windKph = 49.9; }).includes('wind'));
  assert.ok(types(f => { f.current.windKph = 50; }).includes('wind'));
  assert.ok(!types(f => { f.daily[0].uvMax = 10.9; }).includes('uv'));
  assert.ok(types(f => { f.daily[0].uvMax = 11; }).includes('uv'));
  assert.ok(!types(null, { dust: 149 }).includes('dust'));
  assert.ok(types(null, { dust: 150 }).includes('dust'));
  assert.ok(!types(null, { dust: null, pm10: 249 }).includes('dust'));
  assert.ok(types(null, { dust: null, pm10: 250 }).includes('dust'));
});
t('snow and light showers are not rain / heavy-rain alerts', () => {
  [50, 71, 73, 75, 77, 85, 86].forEach(c => assert.strictEqual(W.isRainy(c), false, 'code ' + c));
  [51, 61, 67, 80, 81, 82, 95].forEach(c => assert.strictEqual(W.isRainy(c), true, 'code ' + c));
  const snowTips = W.advice(calmForecast(f => { f.current.code = 73; })).join(' ');
  assert.ok(!/Rain is falling/.test(snowTips));
  const types = code => W.extremeAlerts(calmForecast(f => { f.current.code = code; })).map(a => a.type);
  [63, 73, 80, 81].forEach(c => assert.ok(!types(c).includes('heavy-rain'), 'code ' + c));
  [65, 82].forEach(c => assert.ok(types(c).includes('heavy-rain'), 'code ' + c));
});
t('christmas theme edges: 23 Dec countdown, 27 Dec last day, 28 Dec off', () => {
  const dec23 = W.christmasTheme(new Date(2026, 11, 23, 10, 48));
  assert.strictEqual(dec23.active, true);
  assert.strictEqual(dec23.phase, 'countdown');
  assert.strictEqual(dec23.daysToChristmas, 2);
  assert.ok(/2 days to Christmas/.test(dec23.message));
  assert.strictEqual(W.christmasTheme(new Date(2026, 10, 30, 23, 59)).active, false);
  assert.strictEqual(W.christmasTheme(new Date(2026, 11, 1, 0, 0)).active, true);
  const dec27 = W.christmasTheme(new Date(2026, 11, 27, 23, 59));
  assert.strictEqual(dec27.active, true); assert.strictEqual(dec27.phase, 'season');
  assert.strictEqual(W.christmasTheme(new Date(2026, 11, 28, 0, 0)).active, false);
});
t('missing/invalid GPS coords never resolve to a wrong nearest LGA', () => {
  // Regression: null coords coerced to 0,0 (Gulf of Guinea) and returned
  // a plausible-looking but wrong nearest place instead of no result.
  [null, undefined, NaN, Infinity, '6.5'].forEach(v => {
    assert.strictEqual(W.nearestPlace(v, 3.4), null, String(v));
    assert.strictEqual(W.nearestPlace(6.5, v), null, String(v));
    assert.ok(isNaN(W.haversineKm(v, 3.4, 6.5, 3.4)), String(v));
  });
  assert.strictEqual(W.nearestPlace(91, 3.4), null);   // latitude out of range
  assert.strictEqual(W.nearestPlace(6.5, 181), null);  // longitude out of range
  const lagos = W.nearestPlace(6.5244, 3.3792);
  assert.ok(lagos && lagos.place.state === 'Lagos' && lagos.distanceKm < 30);
  assert.strictEqual(W.haversineKm(9, 8, 9, 8), 0);
  assert.ok(Math.abs(W.haversineKm(0, 0, 0, 180) - 20015) < 1); // antipodal, no NaN
});
t('favourites + layout tolerate missing place / width', () => {
  const saved = [{ name: 'Ikeja', state: 'Lagos', lat: 6.6, lon: 3.35, lga: true }];
  assert.strictEqual(W.isFavourite(saved, null), false);
  assert.deepStrictEqual(W.toggleFavourite(saved, null), saved); // used to throw
  assert.deepStrictEqual(W.toggleFavourite([], undefined), []);
  assert.strictEqual(W.layoutMode(NaN), 'phone'); // used to fall through to 'wide'
  assert.strictEqual(W.layoutMode(undefined), 'phone');
});
t('non-finite temperatures render as missing, never Infinity°C', () => {
  [Infinity, -Infinity].forEach(v => {
    assert.strictEqual(W.toUnit(v, 'C'), null, String(v));
    assert.strictEqual(W.fmtTemp(v, 'C'), '—', String(v));
    assert.strictEqual(W.fmtTemp1(v, 'F'), '—', String(v));
    assert.strictEqual(W.fmtTempDiff(v, 'C'), '—', String(v));
  });
  assert.strictEqual(W.fmtTemp(30, 'C'), '30°C'); // real values unaffected
});
console.log(`\n${n} tests passed`);
