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
console.log(`\n${n} tests passed`);
