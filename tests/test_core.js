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
console.log(`\n${n} tests passed`);
