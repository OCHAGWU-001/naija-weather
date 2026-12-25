// Naija Weather core — pure logic shared by web UI, Android app and tests.
// Data sources (both free, no API key): Open-Meteo https://open-meteo.com
// (CC BY 4.0) and MET Norway https://api.met.no (CC BY 4.0) as an
// independent second-source temperature check.
(function (root) {
  'use strict';

  var CITIES = [
    { name: 'Lagos', state: 'Lagos', lat: 6.5244, lon: 3.3792 },
    { name: 'Abuja', state: 'FCT', lat: 9.0765, lon: 7.3986 },
    { name: 'Bauchi', state: 'Bauchi', lat: 10.3103, lon: 9.8439 },
    { name: 'Kano', state: 'Kano', lat: 12.0022, lon: 8.5920 },
    { name: 'Port Harcourt', state: 'Rivers', lat: 5.0159, lon: 6.9746 },
    { name: 'Ibadan', state: 'Oyo', lat: 7.3775, lon: 3.9470 },
    { name: 'Enugu', state: 'Enugu', lat: 6.5244, lon: 7.5086 },
    { name: 'Jos', state: 'Plateau', lat: 9.9285, lon: 8.8921 },
    { name: 'Kaduna', state: 'Kaduna', lat: 10.5105, lon: 7.4165 },
    { name: 'Benin City', state: 'Edo', lat: 6.3350, lon: 5.6037 },
    { name: 'Maiduguri', state: 'Borno', lat: 11.8333, lon: 13.1500 },
    { name: 'Calabar', state: 'Cross River', lat: 4.9757, lon: 8.3417 },
    { name: 'Ilorin', state: 'Kwara', lat: 8.4799, lon: 4.5418 },
    { name: 'Abeokuta', state: 'Ogun', lat: 7.1475, lon: 3.3619 },
    { name: 'Warri', state: 'Delta', lat: 5.5167, lon: 5.7500 },
    { name: 'Sokoto', state: 'Sokoto', lat: 13.0622, lon: 5.2339 }
  ];

  // WMO weather interpretation codes (Open-Meteo `weather_code`)
  var CODES = {
    0: ['Clear sky', '☀️', '🌙'], 1: ['Mainly clear', '🌤️', '🌙'],
    2: ['Partly cloudy', '⛅', '☁️'], 3: ['Overcast', '☁️', '☁️'],
    45: ['Fog', '🌫️', '🌫️'], 48: ['Rime fog', '🌫️', '🌫️'],
    51: ['Light drizzle', '🌦️', '🌦️'], 53: ['Drizzle', '🌦️', '🌦️'],
    55: ['Dense drizzle', '🌧️', '🌧️'], 56: ['Freezing drizzle', '🌧️', '🌧️'],
    57: ['Freezing drizzle', '🌧️', '🌧️'], 61: ['Light rain', '🌦️', '🌧️'],
    63: ['Rain', '🌧️', '🌧️'], 65: ['Heavy rain', '🌧️', '🌧️'],
    66: ['Freezing rain', '🌧️', '🌧️'], 67: ['Freezing rain', '🌧️', '🌧️'],
    71: ['Light snow', '🌨️', '🌨️'], 73: ['Snow', '🌨️', '🌨️'],
    75: ['Heavy snow', '❄️', '❄️'], 77: ['Snow grains', '🌨️', '🌨️'],
    80: ['Light showers', '🌦️', '🌧️'], 81: ['Showers', '🌧️', '🌧️'],
    82: ['Violent showers', '⛈️', '⛈️'], 85: ['Snow showers', '🌨️', '🌨️'],
    86: ['Snow showers', '🌨️', '🌨️'], 95: ['Thunderstorm', '⛈️', '⛈️'],
    96: ['Thunderstorm, hail', '⛈️', '⛈️'], 99: ['Thunderstorm, hail', '⛈️', '⛈️']
  };

  function describe(code, isDay) {
    var c = CODES[code] || ['Unknown', '🌡️', '🌡️'];
    return { label: c[0], icon: isDay === 0 ? c[2] : c[1] };
  }

  // Rain/drizzle/showers/thunderstorm codes only — snow codes
  // (71-77, 85, 86) are precipitation but not rain.
  function isRainy(code) {
    return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
  }

  function toUnit(celsius, unit) {
    // Infinity is not NaN: without the finite check it rendered "Infinity°C".
    if (celsius === null || celsius === undefined || !isFinite(celsius)) return null;
    return unit === 'F' ? celsius * 9 / 5 + 32 : celsius;
  }
  function fmtTemp(celsius, unit) {
    var v = toUnit(celsius, unit);
    return v === null ? '—' : Math.round(v) + '°' + (unit === 'F' ? 'F' : 'C');
  }
  // One-decimal temperature, for the two-source comparison panel.
  function fmtTemp1(celsius, unit) {
    var v = toUnit(celsius, unit);
    return v === null ? '—' : v.toFixed(1) + '°' + (unit === 'F' ? 'F' : 'C');
  }
  // Signed temperature *difference* (a gap, so no +32 offset in °F).
  function fmtTempDiff(diffC, unit) {
    if (diffC === null || diffC === undefined || !isFinite(diffC)) return '—';
    var v = unit === 'F' ? diffC * 9 / 5 : diffC;
    return (v > 0 ? '+' : '') + v.toFixed(1) + '°' + (unit === 'F' ? 'F' : 'C');
  }

  function buildUrl(city) {
    var q = [
      'latitude=' + city.lat, 'longitude=' + city.lon,
      'current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure',
      'hourly=temperature_2m,weather_code,precipitation_probability,precipitation,dew_point_2m,visibility,wind_gusts_10m,uv_index,is_day',
      'daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_gusts_10m_max',
      'timezone=Africa%2FLagos', 'forecast_days=7'
    ];
    return 'https://api.open-meteo.com/v1/forecast?' + q.join('&');
  }

  // Normalise an Open-Meteo payload into the shape the UI renders.
  // Throws on an error payload so the UI can show its offline state.
  function parseForecast(data, city) {
    if (!data || data.error) {
      throw new Error((data && data.reason) || 'Weather service error');
    }
    if (!data.current || !data.hourly || !data.daily) throw new Error('Incomplete forecast');
    var nowIso = data.current.time; // local (Africa/Lagos) ISO, no offset
    var at = function (arr, i) { return arr ? arr[i] : null; };
    var hourly = [], nowHour = null;
    for (var i = 0; i < data.hourly.time.length && hourly.length < 24; i++) {
      if (data.hourly.time[i].slice(0, 13) === nowIso.slice(0, 13)) nowHour = i;
      if (data.hourly.time[i] >= nowIso) {
        hourly.push({
          time: data.hourly.time[i],
          temp: data.hourly.temperature_2m[i],
          code: data.hourly.weather_code[i],
          rainChance: data.hourly.precipitation_probability[i],
          precipMm: at(data.hourly.precipitation, i),
          dewPoint: at(data.hourly.dew_point_2m, i),
          visibilityM: at(data.hourly.visibility, i),
          gustKph: at(data.hourly.wind_gusts_10m, i),
          uv: at(data.hourly.uv_index, i),
          isDay: data.hourly.is_day ? data.hourly.is_day[i] : 1
        });
      }
    }
    var daily = data.daily.time.map(function (date, i) {
      return {
        date: date, code: data.daily.weather_code[i],
        max: data.daily.temperature_2m_max[i], min: data.daily.temperature_2m_min[i],
        rainChance: data.daily.precipitation_probability_max[i],
        precipMm: at(data.daily.precipitation_sum, i),
        gustMaxKph: at(data.daily.wind_gusts_10m_max, i),
        sunrise: data.daily.sunrise[i], sunset: data.daily.sunset[i],
        uvMax: data.daily.uv_index_max ? data.daily.uv_index_max[i] : null
      };
    });
    return {
      city: city, fetchedAt: new Date().toISOString(),
      current: {
        time: data.current.time, temp: data.current.temperature_2m,
        feelsLike: data.current.apparent_temperature,
        humidity: data.current.relative_humidity_2m,
        isDay: data.current.is_day, code: data.current.weather_code,
        windKph: data.current.wind_speed_10m,
        windDir: data.current.wind_direction_10m,
        gustKph: data.current.wind_gusts_10m != null ? data.current.wind_gusts_10m
          : (nowHour === null ? null : at(data.hourly.wind_gusts_10m, nowHour)),
        pressure: data.current.surface_pressure,
        // Dew point / visibility / UV are hourly fields in Open-Meteo:
        // take the current hour's values, never invented ones.
        dewPoint: nowHour === null ? null : at(data.hourly.dew_point_2m, nowHour),
        visibilityM: nowHour === null ? null : at(data.hourly.visibility, nowHour),
        uv: nowHour === null ? null : at(data.hourly.uv_index, nowHour)
      },
      hourly: hourly, daily: daily
    };
  }

  function compass(deg) {
    if (deg === null || deg === undefined || !isFinite(deg)) return '—';
    var dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
  }

  function uvLabel(uv) {
    if (uv === null || uv === undefined || !isFinite(uv) || uv < 0) return '—';
    if (uv < 3) return 'Low'; if (uv < 6) return 'Moderate';
    if (uv < 8) return 'High'; if (uv < 11) return 'Very high';
    return 'Extreme';
  }

  // Plain-language advice a Nigerian user actually needs before heading out.
  function advice(f) {
    var c = f.current, today = f.daily[0] || {}, tips = [];
    if (c.code >= 95) tips.push('⛈️ Thunderstorm about — stay indoors if you can, avoid open fields and tall trees.');
    else if (isRainy(c.code)) tips.push('☔ Rain is falling — carry an umbrella and expect slow traffic / flooded spots.');
    else if ((today.rainChance || 0) >= 60) tips.push('☔ High chance of rain today (' + today.rainChance + '%) — pack an umbrella.');
    else if ((today.rainChance || 0) >= 30) tips.push('🌦️ Some rain possible today (' + today.rainChance + '%) — an umbrella is a good idea.');
    var hasTemp = typeof c.temp === 'number' && isFinite(c.temp);
    if (hasTemp && c.temp >= 35) tips.push('🥵 Serious heat — drink water often, rest in shade, avoid midday sun.');
    else if (hasTemp && c.temp >= 32) tips.push('☀️ Hot day — stay hydrated and use shade where you can.');
    if (hasTemp && c.temp <= 18) tips.push('🧥 Cool for Nigeria — a light jacket will help, especially on a bike.');
    if ((today.uvMax || 0) >= 8) tips.push('🧴 UV is ' + uvLabel(today.uvMax).toLowerCase() + ' today — sunscreen, cap and shade between 11am–3pm.');
    if (c.windKph >= 40) tips.push('💨 Strong wind (' + Math.round(c.windKph) + ' km/h) — secure loose items outdoors.');
    if (!tips.length) tips.push('✅ Fine weather — good day to be out and about.');
    return tips;
  }

  function searchCities(query) {
    var q = (query || '').trim().toLowerCase();
    if (!q) return CITIES.slice();
    return CITIES.filter(function (c) {
      return c.name.toLowerCase().indexOf(q) !== -1 || c.state.toLowerCase().indexOf(q) !== -1;
    });
  }


  // ---- Places: every state + LGA (data in lga-data.js) ----
  function placesData() {
    if (typeof NaijaPlaces !== 'undefined') return NaijaPlaces.STATES;
    if (root.NaijaPlaces) return root.NaijaPlaces.STATES;
    try { return require('./lga-data.js').STATES; } catch (e) { return []; }
  }
  function allLgas() {
    var out = [];
    placesData().forEach(function (s) {
      s.lgas.forEach(function (l) {
        out.push({ name: l[0], state: s.state, lat: l[1], lon: l[2], lga: true });
      });
    });
    return out;
  }
  function lgasOf(state) {
    return allLgas().filter(function (l) { return l.state === state; });
  }
  function searchPlaces(query, limit) {
    var q = (query || '').trim().toLowerCase();
    if (!q) return [];
    return allLgas().filter(function (l) {
      return l.name.toLowerCase().indexOf(q) !== -1 || l.state.toLowerCase().indexOf(q) !== -1;
    }).slice(0, limit || 40);
  }

  // ---- Alerts (opt-in notifications) ----
  function buildAirUrl(place) {
    return 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + place.lat +
      '&longitude=' + place.lon + '&current=pm10,dust&timezone=Africa%2FLagos';
  }
  // Returns [{type,title,body}] only when a threshold is truly crossed.
  function extremeAlerts(f, air) {
    var c = f.current, today = f.daily[0] || {}, out = [], where = f.city.name;
    if (c.code >= 95) out.push({ type: 'thunderstorm', title: '⛈️ Thunderstorm in ' + where, body: 'Thunderstorm now. Stay indoors if you can, avoid open fields and tall trees.' });
    else if (c.code === 65 || c.code === 66 || c.code === 67 || c.code === 82) out.push({ type: 'heavy-rain', title: '🌧️ Heavy rain in ' + where, body: 'Heavy rain now — expect flooding on low roads and slow traffic.' });
    if (c.temp >= 38 || (c.feelsLike || 0) >= 42) out.push({ type: 'heat', title: '🥵 Extreme heat in ' + where, body: Math.round(c.temp) + '°C' + (c.feelsLike == null ? '' : ' (feels ' + Math.round(c.feelsLike) + '°C)') + '. Drink water often, rest in shade.' });
    if (c.humidity !== null && c.humidity >= 92 && c.temp >= 30) out.push({ type: 'humidity', title: '💦 Very humid in ' + where, body: 'Humidity ' + Math.round(c.humidity) + '% at ' + Math.round(c.temp) + '°C — take it easy outdoors, stay hydrated.' });
    if (c.windKph >= 50) out.push({ type: 'wind', title: '💨 Dangerous wind in ' + where, body: Math.round(c.windKph) + ' km/h wind — secure loose items, be careful on the road.' });
    if ((today.uvMax || 0) >= 11) out.push({ type: 'uv', title: '☀️ Extreme UV in ' + where, body: 'UV index ' + today.uvMax.toFixed(1) + ' today — sunscreen, cap and shade 11am–3pm.' });
    if (air && air.dust !== null && air.dust !== undefined && air.dust >= 150) out.push({ type: 'dust', title: '🌫️ Heavy dust in ' + where, body: 'Dust level ' + Math.round(air.dust) + ' µg/m³ (harmattan) — mask up, protect eyes, drive slowly.' });
    else if (air && air.pm10 !== null && air.pm10 !== undefined && air.pm10 >= 250) out.push({ type: 'dust', title: '🌫️ Poor air in ' + where, body: 'PM10 ' + Math.round(air.pm10) + ' µg/m³ — limit long outdoor exercise.' });
    return out;
  }
  function morningSummary(f) {
    var c = f.current, today = f.daily[0] || {}, d = describe(today.code, 1);
    var prep = advice(f).slice(0, 2).join(' ');
    return {
      title: '🌅 Good morning, ' + f.city.name + '!',
      body: d.icon + ' ' + d.label + ' today, ' + fmtTemp(today.min, 'C') + '–' + fmtTemp(today.max, 'C') +
        ', rain chance ' + (today.rainChance == null ? '—' : today.rainChance + '%') +
        '. Sunrise ' + (today.sunrise ? today.sunrise.slice(11, 16) : '—') + '. ' + prep
    };
  }
// 🌙 Good-night summary: overnight outlook + interactive preparation tips.
  // Cold -> cover up / heater; hot night -> AC or fan; rain/storm/dust/
  // humidity/wind -> practical home tips. Sent ~21:00 local (opt-in).
  function nightSummary(f, air) {
    var c = f.current || {}, today = f.daily[0] || {}, tomorrow = f.daily[1] || today;
    var night = (f.hourly || []).filter(function (h) {
      var hr = +String(h.time).slice(11, 13); return hr >= 21 || hr < 6;
    }).slice(0, 12);
    var temps = night.map(function (h) { return h.temp; })
      .filter(function (v) { return v !== null && v !== undefined && !isNaN(v); });
    var low = temps.length ? Math.min.apply(null, temps) : tomorrow.min;
    var chances = night.map(function (h) { return h.rainChance; })
      .filter(function (v) { return v !== null && v !== undefined && !isNaN(v); });
    var rain = chances.length ? Math.max.apply(null, chances) : tomorrow.rainChance;
    var codes = night.map(function (h) { return h.code; });
    var storm = codes.some(function (x) { return x >= 95; }) || c.code >= 95 || tomorrow.code >= 95;
    var snowy = codes.some(function (x) { return (x >= 71 && x <= 77) || x === 85 || x === 86; });
    var rainy = codes.some(isRainy) || isRainy(tomorrow.code || 0);
    var tips = [];
    if (storm) tips.push('⛈️ Thunderstorm tonight — stay indoors, unplug sensitive electronics, keep away from windows.');
    if (snowy || (low !== null && low !== undefined && low <= 5))
      tips.push('🥶 Very cold night (' + fmtTemp(low, 'C') + ') — cover up properly with warm clothing and a thick blanket, and use a heater if you have one. Keep windows shut against the cold.');
    else if (low !== null && low !== undefined && low <= 12)
      tips.push('🧥 Cold night (' + fmtTemp(low, 'C') + ') — cover up properly, warm clothing and blanket; a heater will help if you have one.');
    else if (low !== null && low !== undefined && low <= 18)
      tips.push('🧣 Cool night (' + fmtTemp(low, 'C') + ') — a blanket and light jacket for early morning will keep you comfortable.');
    if ((low !== null && low !== undefined && low >= 27) || c.temp >= 32)
      tips.push('🥵 Hot night ahead — switch on the AC or a fan to cool off, wear light clothing and keep drinking water before bed.');
    if (!storm && (rainy || (rain || 0) >= 60))
      tips.push('🌧️ Rain tonight (' + (rain == null ? '—' : rain + '%') + ' chance) — close windows, bring in or secure items outside, and keep an umbrella ready for the morning.');
    else if (!storm && (rain || 0) >= 30)
      tips.push('🌦️ Some rain possible overnight (' + rain + '%) — close windows just in case and keep an umbrella handy for morning.');
    if (air && ((air.dust != null && air.dust >= 150) || (air.pm10 != null && air.pm10 >= 250)))
      tips.push('🌫️ Dusty air tonight — keep windows closed, and mask up if you must go out early tomorrow.');
    if (c.humidity !== null && c.humidity !== undefined && c.humidity >= 85 && (c.temp >= 27 || (low || 0) >= 24))
      tips.push('💦 Humid night (' + Math.round(c.humidity) + '%) — a fan or AC on dry mode will help you sleep; light bedding is best.');
    if (c.windKph >= 40)
      tips.push('💨 Strong wind tonight (' + Math.round(c.windKph) + ' km/h) — secure loose items outside and shut windows firmly.');
    if (!tips.length)
      tips.push('😴 A calm, comfortable night ahead — open a window for fresh air if you like, and rest well.');
    return {
      title: '🌙 Good night, ' + f.city.name + '!',
      body: 'Overnight low ' + fmtTemp(low, 'C') + ', tomorrow up to ' + fmtTemp(tomorrow.max, 'C') +
        ', rain chance ' + (rain == null ? '—' : rain + '%') + '. ' +
        tips.slice(0, 3).join(' ') + ' Sleep well! 🌙'
    };
  }
  function nearestPlace(lat, lon) {
    var best = null, bestKm = Infinity;
    allLgas().forEach(function (p) {
      if (typeof p.lat !== 'number' || typeof p.lon !== 'number') return;
      var d = haversineKm(lat, lon, p.lat, p.lon);
      if (d < bestKm) { bestKm = d; best = p; }
    });
    return best ? { place: best, distanceKm: bestKm } : null;
  }
  function haversineKm(lat1, lon1, lat2, lon2) {
    // Missing GPS coords must not silently become 0,0 (Gulf of Guinea):
    // nearestPlace(null, null) used to return a plausible wrong place.
    var ok = function (v, max) { return typeof v === 'number' && isFinite(v) && Math.abs(v) <= max; };
    if (!ok(lat1, 90) || !ok(lat2, 90) || !ok(lon1, 180) || !ok(lon2, 180)) return NaN;
    var R = 6371, p = Math.PI / 180;
    var a = Math.sin((lat2 - lat1) * p / 2) * Math.sin((lat2 - lat1) * p / 2) +
      Math.cos(lat1 * p) * Math.cos(lat2 * p) *
      Math.sin((lon2 - lon1) * p / 2) * Math.sin((lon2 - lon1) * p / 2);
    return 2 * R * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
  }
  // USGS GeoJSON feature -> alert or null. Near (<=1000km) or major (M7+).
  function quakeAlert(feature, place) {
    var pr = feature.properties || {}, g = (feature.geometry || {}).coordinates || [];
    if (pr.mag === null || pr.mag === undefined || g.length < 2) return null;
    var dist = haversineKm(place.lat, place.lon, g[1], g[0]);
    if (dist > 1000 && pr.mag < 7) return null;
    return { type: 'earthquake', id: feature.id || pr.code || pr.place,
      title: '🌍 Earthquake M' + pr.mag.toFixed(1) + ' — ' + pr.place,
      body: Math.round(dist) + ' km from ' + place.name + '. Source: USGS. Follow local safety guidance.' };
  }
  // GDACS event {type:'TC'|'VO',title,country,lat,lon,alertLevel} -> alert or null.
  function gdacsAlert(ev, place) {
    if (ev.type !== 'TC' && ev.type !== 'VO') return null;
    var dist = (ev.lat === null || ev.lat === undefined) ? null
      : haversineKm(place.lat, place.lon, ev.lat, ev.lon);
    var major = ev.alertLevel === 'Orange' || ev.alertLevel === 'Red';
    if (!major && (dist === null || dist > 1500)) return null;
    var icon = ev.type === 'TC' ? '🌀' : '🌋';
    var kind = ev.type === 'TC' ? 'Tropical storm / hurricane' : 'Volcano';
    return { type: ev.type === 'TC' ? 'storm' : 'volcano', id: ev.id || ev.title,
      title: icon + ' ' + kind + ' alert — ' + (ev.country || ''),
      body: ev.title + (dist === null ? '' : ' (' + Math.round(dist) + ' km from ' + place.name + ')') +
        '. Source: GDACS. Follow local safety guidance.' };
  }

  // ---- Second source: MET Norway (api.met.no), free, no API key ----
  // Terms: identify the app (User-Agent where the platform allows it —
  // native/Windows builds do; browsers send their own), attribute
  // "Weather data from MET Norway" (CC BY 4.0), coordinates to at most
  // 4 decimal places, and cache rather than polling.
  function buildMetUrl(place) {
    return 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' +
      Number(place.lat).toFixed(4) + '&lon=' + Number(place.lon).toFixed(4);
  }
  // Pick the timeseries entry closest to `now` (ms epoch / Date / ISO).
  // Throws on a malformed payload so callers show "second source
  // unavailable" and keep working on Open-Meteo alone.
  function parseMetForecast(data, now) {
    var ts = data && data.properties && data.properties.timeseries;
    if (!ts || !ts.length) throw new Error('MET Norway: no timeseries');
    var nowMs = now === undefined ? Date.now()
      : (now instanceof Date ? now.getTime() : (typeof now === 'number' ? now : Date.parse(now)));
    var best = null, bestGap = Infinity;
    ts.forEach(function (entry) {
      var det = entry && entry.data && entry.data.instant && entry.data.instant.details;
      if (!det || typeof det.air_temperature !== 'number') return;
      var gap = Math.abs(Date.parse(entry.time) - nowMs);
      if (gap < bestGap) { bestGap = gap; best = entry; }
    });
    if (!best) throw new Error('MET Norway: no temperature');
    var d = best.data.instant.details;
    var sym = best.data.next_1_hours && best.data.next_1_hours.summary;
    return {
      source: 'MET Norway', temp: d.air_temperature, time: best.time,
      updatedAt: (data.properties.meta && data.properties.meta.updated_at) || null,
      humidity: d.relative_humidity != null ? d.relative_humidity : null,
      pressure: d.air_pressure_at_sea_level != null ? d.air_pressure_at_sea_level : null,
      windKph: d.wind_speed != null ? d.wind_speed * 3.6 : null, // m/s -> km/h
      windDir: d.wind_from_direction != null ? d.wind_from_direction : null,
      symbol: sym ? sym.symbol_code : null
    };
  }
  // Compare the two sources. `second` may be null (unavailable): the app
  // then simply runs on Open-Meteo alone, average = Open-Meteo temp.
  function compareTemps(openTemp, secondTemp) {
    var hasOpen = typeof openTemp === 'number' && !isNaN(openTemp);
    var hasSecond = typeof secondTemp === 'number' && !isNaN(secondTemp);
    if (!hasOpen) return { available: false, open: null, second: hasSecond ? secondTemp : null, diff: null, absDiff: null, average: null };
    if (!hasSecond) return { available: false, open: openTemp, second: null, diff: null, absDiff: null, average: openTemp };
    var diff = secondTemp - openTemp;
    return { available: true, open: openTemp, second: secondTemp, diff: diff,
      absDiff: Math.abs(diff), average: (openTemp + secondTemp) / 2 };
  }

  // ---- Air quality display (Open-Meteo air-quality API, free/no key) ----
  function buildAirDisplayUrl(place) {
    return 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + place.lat +
      '&longitude=' + place.lon + '&current=pm10,pm2_5,dust,us_aqi,european_aqi&timezone=Africa%2FLagos';
  }
  function parseAir(data) {
    var c = data && data.current;
    if (!c || (c.us_aqi == null && c.pm2_5 == null && c.pm10 == null)) return null;
    return { time: c.time || null, usAqi: c.us_aqi != null ? c.us_aqi : null,
      euAqi: c.european_aqi != null ? c.european_aqi : null,
      pm25: c.pm2_5 != null ? c.pm2_5 : null, pm10: c.pm10 != null ? c.pm10 : null,
      dust: c.dust != null ? c.dust : null };
  }
  function aqiLabel(usAqi) {
    if (usAqi === null || usAqi === undefined || isNaN(usAqi)) return '—';
    if (usAqi <= 50) return 'Good'; if (usAqi <= 100) return 'Moderate';
    if (usAqi <= 150) return 'Unhealthy for sensitive groups';
    if (usAqi <= 200) return 'Unhealthy'; if (usAqi <= 300) return 'Very unhealthy';
    return 'Hazardous';
  }

  // ---- Rain outlook for the next hours (from Open-Meteo hourly) ----
  function rainOutlook(hourly, hours) {
    var slice = (hourly || []).slice(0, hours || 12);
    var total = 0, seen = false, maxChance = null, firstWet = null, wet = 0;
    slice.forEach(function (h) {
      if (h.precipMm != null && !isNaN(h.precipMm)) { total += h.precipMm; seen = true; }
      if (h.rainChance != null && (maxChance === null || h.rainChance > maxChance)) maxChance = h.rainChance;
      var isWet = (h.precipMm != null && h.precipMm >= 0.1) || (h.rainChance != null && h.rainChance >= 50);
      if (isWet) { wet++; if (!firstWet) firstWet = h.time; }
    });
    return { hours: slice.length, totalMm: seen ? Math.round(total * 10) / 10 : null,
      maxChance: maxChance, wetHours: wet, firstWetTime: firstWet };
  }

  // ---- Moon phase (astronomical estimate, labelled as such in UI) ----
  function moonPhase(date) {
    var SYNODIC = 29.53058867;
    var knownNew = Date.UTC(2000, 0, 6, 18, 14); // new moon 6 Jan 2000
    var t = (date instanceof Date ? date : new Date(date || Date.now())).getTime();
    var age = ((t - knownNew) / 86400000) % SYNODIC;
    if (age < 0) age += SYNODIC;
    var illum = (1 - Math.cos(2 * Math.PI * age / SYNODIC)) / 2;
    var names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous',
      'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
    var icons = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
    var idx = Math.floor(((age / SYNODIC) * 8 + 0.5)) % 8;
    return { ageDays: Math.round(age * 10) / 10, illumination: Math.round(illum * 100),
      name: names[idx], icon: icons[idx], estimate: true };
  }
  function daylightLabel(sunrise, sunset) {
    if (!sunrise || !sunset) return null;
    var mins = function (iso) { return (+iso.slice(11, 13)) * 60 + (+iso.slice(14, 16)); };
    var d = mins(sunset) - mins(sunrise);
    if (!(d > 0)) return null;
    return Math.floor(d / 60) + 'h ' + ('0' + (d % 60)).slice(-2) + 'm';
  }

  // ---- Favourite LGAs (saved on device, max 8) ----
  function favKey(p) { return p.state + '|' + p.name; }
  function isFavourite(list, place) {
    if (!place) return false;
    return (list || []).some(function (p) { return p && favKey(p) === favKey(place); });
  }
  function toggleFavourite(list, place, max) {
    if (!place || !place.name) return (list || []).slice();
    var out = (list || []).filter(function (p) { return favKey(p) !== favKey(place); });
    if (out.length === (list || []).length) { // was not saved -> add (newest first)
      out.unshift({ name: place.name, state: place.state, lat: place.lat, lon: place.lon, lga: true });
      out = out.slice(0, max || 8);
    }
    return out;
  }

  // ---- Hourly temperature graph geometry (SVG polyline points) ----
  function tempGraphPoints(hourly, width, height, pad) {
    var temps = (hourly || []).map(function (h) { return h.temp; })
      .filter(function (v) { return v !== null && v !== undefined && !isNaN(v); });
    if (temps.length < 2) return null;
    var lo = Math.min.apply(null, temps), hi = Math.max.apply(null, temps);
    var span = Math.max(hi - lo, 1);
    var pts = hourly.map(function (h, i) {
      var x = pad + (width - 2 * pad) * i / (hourly.length - 1);
      var y = pad + (height - 2 * pad) * (1 - (h.temp - lo) / span);
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    return { points: pts.join(' '), min: lo, max: hi };
  }

  // Home-screen / desktop widget one-glance summary.
  function widgetSummary(f, unit) {
    var c = f.current, d = describe(c.code, c.isDay), today = f.daily[0];
    return { place: f.city.name + ' LGA, ' + f.city.state,
      temp: fmtTemp(c.temp, unit), icon: d.icon, label: d.label,
      hilo: 'H ' + fmtTemp(today.max, unit) + ' \u00b7 L ' + fmtTemp(today.min, unit),
      rain: today.rainChance == null ? '' : 'Rain ' + today.rainChance + '%',
      lat: f.city.lat, lon: f.city.lon };
  }
  // Responsive layout mode for phones, split-screen/floating panes,
  // tablets and foldable/flip devices (width in CSS px).
  function layoutMode(width) {
    if (typeof width !== 'number' || !isFinite(width)) return 'phone';
    if (width < 420) return 'compact';      // floating window / narrow split pane
    if (width < 700) return 'phone';
    if (width < 1100) return 'tablet';      // tablet portrait / foldable open
    return 'wide';                          // tablet landscape / desktop
  }

  // ---- Christmas seasonal theme (Dec 1-27, auto-off Dec 28) ----
  // Pure + date-injected for tests. Uses the device's local calendar date:
  // active 1 Dec through 27 Dec inclusive (Christmas Day + 2 days), off from
  // 28 Dec (3 days after Christmas) and at every other time of year, every
  // year. Decoration only -- never touches forecast data, alerts or settings.
  function christmasTheme(date) {
    var d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return { active: false, phase: 'off', daysToChristmas: null, message: '' };
    var day = d.getDate();
    if (d.getMonth() !== 11 || day > 27) {
      return { active: false, phase: 'off', daysToChristmas: null, message: '' };
    }
    var days = 25 - day, phase, message;
    if (day < 24) {
      phase = 'countdown';
      message = '🎄 ' + days + ' days to Christmas — season\'s greetings from Isaac Ochagwu Ijachi!';
    } else if (day === 24) {
      phase = 'christmas-eve';
      message = '🎄 Christmas Eve — 1 day to Christmas! Season\'s greetings!';
    } else if (day === 25) {
      phase = 'christmas-day';
      message = '🎄 Merry Christmas! Wishing you joy, peace and good weather today.';
    } else if (day === 26) {
      phase = 'boxing-day';
      message = '🎁 Happy Boxing Day! Season\'s greetings to you and your family.';
    } else {
      phase = 'season';
      message = '🎄 Season\'s greetings! Enjoy the festive season.';
    }
    return { active: true, phase: phase, daysToChristmas: days, message: message };
  }

  var api = { CITIES: CITIES, describe: describe, isRainy: isRainy, toUnit: toUnit,
    fmtTemp: fmtTemp, buildUrl: buildUrl, parseForecast: parseForecast,
    compass: compass, uvLabel: uvLabel, advice: advice, searchCities: searchCities,
    placesData: placesData, allLgas: allLgas, lgasOf: lgasOf, searchPlaces: searchPlaces,
    buildAirUrl: buildAirUrl, extremeAlerts: extremeAlerts, morningSummary: morningSummary, nightSummary: nightSummary,
    haversineKm: haversineKm, nearestPlace: nearestPlace, quakeAlert: quakeAlert, gdacsAlert: gdacsAlert,
    widgetSummary: widgetSummary, layoutMode: layoutMode,
    fmtTemp1: fmtTemp1, fmtTempDiff: fmtTempDiff,
    buildMetUrl: buildMetUrl, parseMetForecast: parseMetForecast, compareTemps: compareTemps,
    buildAirDisplayUrl: buildAirDisplayUrl, parseAir: parseAir, aqiLabel: aqiLabel,
    rainOutlook: rainOutlook, moonPhase: moonPhase, daylightLabel: daylightLabel,
    isFavourite: isFavourite, toggleFavourite: toggleFavourite,
    tempGraphPoints: tempGraphPoints, christmasTheme: christmasTheme };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WeatherCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
