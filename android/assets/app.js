// Naija Weather UI v2.6 — every LGA, live Open-Meteo fetch + MET Norway
// second-source check, air quality, favourites, offline cache, opt-in alerts.
(function () {
  'use strict';
  var W = window.WeatherCore;
  var $ = function (id) { return document.getElementById(id); };
  var unit = localStorage.getItem('nw-unit') || 'C';
  var place = null;
  try { place = JSON.parse(localStorage.getItem('nw-place') || 'null'); } catch (e) { place = null; }
  var hadSavedPlace = !!(place && place.name);
  if (!place || !place.name) place = W.lgasOf('Lagos').filter(function (l) { return l.name === 'Ikeja'; })[0] || W.allLgas()[0];
  var openState = place.state;
  var forecast = null;
  // Second source (MET Norway) + air quality load independently: if either
  // fails, the app keeps working on Open-Meteo alone.
  var second = { status: 'loading', data: null };
  var air = { status: 'loading', data: null };
  var loadSeq = 0;
  var favourites = [];
  try { favourites = JSON.parse(localStorage.getItem('nw-favourites') || '[]'); } catch (e) { favourites = []; }
  if (!Array.isArray(favourites)) favourites = [];
  var settings = { morning: false, night: false, extreme: false, quake: false, storm: false };
  try { settings = Object.assign(settings, JSON.parse(localStorage.getItem('nw-settings') || '{}')); } catch (e) { /* keep defaults */ }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // ---- Landmark imagery (Wikipedia/Wikimedia, cached, signboard fallback) ----
  var LM = window.Landmarks;
  var lmCache = {};
  try { lmCache = JSON.parse(localStorage.getItem('nw-landmark-cache') || '{}'); } catch (e) { lmCache = {}; }
  function lmSave() { try { localStorage.setItem('nw-landmark-cache', JSON.stringify(lmCache)); } catch (e) {} }
  function fetchImages(titles, size) {
    var missing = titles.filter(function (t) { return !(t in lmCache); });
    if (!missing.length) return Promise.resolve(lmCache);
    var chunks = [];
    for (var i = 0; i < missing.length; i += 20) chunks.push(missing.slice(i, i + 20));
    return Promise.all(chunks.map(function (chunk) {
      return fetch(LM.buildWikiUrl(chunk, size)).then(function (r) { return r.json(); })
        .then(function (data) {
          var imgs = LM.parseWikiImages(data);
          chunk.forEach(function (t) { lmCache[t] = imgs[t] || null; });
        }).catch(function () { /* offline: leave uncached, retry next time */ });
    })).then(function () { lmSave(); return lmCache; });
  }
  function bannerHtml(img, placeForSign) {
    if (img) {
      return '<figure class="landmark"><img src="' + esc(img.url) + '" alt="' + esc(img.label) +
        '" loading="lazy" onerror="this.parentNode.classList.add(\'imgfail\')">' +
        '<figcaption><a href="' + esc(LM.articleUrl(img.title)) + '" target="_blank" rel="noopener">' +
        esc(LM.attribution(img)) + '</a></figcaption></figure>';
    }
    var s = LM.signboard(placeForSign);
    return '<div class="signboard" role="img" aria-label="Welcome to ' + esc(s.main) + '">' +
      '<div class="sign-sky"><div class="sign-board"><div class="sign-top">' + esc(s.top) + '</div>' +
      '<div class="sign-main">' + esc(s.main) + '</div><div class="sign-sub">' + esc(s.sub) + '</div></div>' +
      '<div class="sign-posts"><i></i><i></i></div><div class="sign-road"></div></div>' +
      '<p class="sign-note">' + esc(s.note) + '</p></div>';
  }
  function showBanner(elId, candidates, placeForSign) {
    var el = $(elId); if (!el) return;
    el.innerHTML = '<div class="landmark loading">📸 Finding a beautiful picture…</div>';
    fetchImages(candidates.map(function (c) { return c.title; }), 800).then(function (imgs) {
      el.innerHTML = bannerHtml(LM.pickImage(candidates, imgs), placeForSign);
    });
  }
  // Thumbnails inside picker lists (lazy, one batched request per list).
  function addThumbs(container, items) {
    // items: [{el, candidates}]
    if (!items.length) return;
    var titles = [];
    items.forEach(function (it) { it.candidates.slice(0, 2).forEach(function (c) { titles.push(c.title); }); });
    fetchImages(titles, 200).then(function (imgs) {
      items.forEach(function (it) {
        var img = LM.pickImage(it.candidates.slice(0, 2), imgs);
        if (!img || !it.el.isConnected) return;
        var im = document.createElement('img');
        im.className = 'thumb'; im.loading = 'lazy'; im.alt = '';
        im.src = img.url;
        im.onerror = function () { im.remove(); };
        it.el.insertBefore(im, it.el.firstChild);
        it.el.classList.add('has-thumb');
      });
    });
  }
  function cacheKey(c) { return 'nw-cache-' + c.state + '-' + c.name; }
  function timeOf(iso) { return iso ? iso.slice(11, 16) : '—'; }
  function dayName(dateIso, idx) {
    if (idx === 0) return 'Today';
    if (idx === 1) return 'Tomorrow';
    return new Date(dateIso + 'T12:00:00').toLocaleDateString('en-NG', { weekday: 'long' });
  }
  function dateLabel(dateIso) {
    return new Date(dateIso + 'T12:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
  }
  // MET Norway times are UTC ISO; show them in WAT (UTC+1) like the rest.
  function watTime(isoZ) {
    if (!isoZ) return '—';
    var d = new Date(isoZ);
    if (isNaN(d)) return '—';
    return ('0' + ((d.getUTCHours() + 1) % 24)).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2);
  }

  function renderFavourites() {
    var bar = $('favBar');
    bar.hidden = !favourites.length;
    $('favChips').innerHTML = favourites.map(function (p) {
      var active = place.name === p.name && place.state === p.state;
      return '<button class="lga' + (active ? ' active' : '') + '" data-name="' + esc(p.name) +
        '" data-state="' + esc(p.state) + '">⭐ ' + esc(p.name) + ' <small>' + esc(p.state) + '</small></button>';
    }).join('');
    Array.prototype.forEach.call($('favChips').querySelectorAll('.lga'), function (el) {
      el.addEventListener('click', function () {
        var p = W.lgasOf(el.getAttribute('data-state')).filter(function (l) {
          return l.name === el.getAttribute('data-name');
        })[0];
        if (p) selectPlace(p);
      });
    });
    var btn = $('favBtn');
    if (btn) btn.textContent = W.isFavourite(favourites, place) ? '★ Saved favourite' : '☆ Save favourite';
  }

  // Two-source panel: Open-Meteo vs MET Norway, difference + average.
  function renderSourceCheck(f) {
    var el = $('sourceCheck'); if (!el) return;
    var openCell = '<div class="src"><div class="k">Open-Meteo</div><div class="v">' +
      W.fmtTemp1(f.current.temp, unit) + '</div><div class="s">' + timeOf(f.current.time) + ' WAT</div></div>';
    if (second.status === 'loading') {
      el.innerHTML = '<h4>🌡️ Two-source temperature check</h4><div class="srcrow">' + openCell +
        '<div class="src"><div class="k">MET Norway</div><div class="v">…</div><div class="s">checking second source</div></div></div>';
      return;
    }
    if (second.status !== 'ok' || !second.data) {
      el.innerHTML = '<h4>🌡️ Two-source temperature check</h4><div class="srcrow">' + openCell +
        '<div class="src"><div class="k">MET Norway</div><div class="v">—</div>' +
        '<div class="s">second source unavailable — showing Open-Meteo only</div></div></div>';
      return;
    }
    var cmp = W.compareTemps(f.current.temp, second.data.temp);
    var verdict = cmp.absDiff <= 1 ? '✅ Sources agree closely'
      : cmp.absDiff <= 2.5 ? 'ℹ️ Small difference between sources — normal for forecast models'
      : '⚠️ Sources differ a lot — treat the average as a guide';
    el.innerHTML = '<h4>🌡️ Two-source temperature check</h4><div class="srcrow">' + openCell +
      '<div class="src"><div class="k">MET Norway</div><div class="v">' + W.fmtTemp1(second.data.temp, unit) +
      '</div><div class="s">' + watTime(second.data.time) + ' WAT · model updated ' + watTime(second.data.updatedAt) + ' WAT</div></div>' +
      '<div class="src"><div class="k">Difference</div><div class="v">' + W.fmtTempDiff(cmp.diff, unit) +
      '</div><div class="s">MET Norway minus Open-Meteo</div></div>' +
      '<div class="src avg"><div class="k">Average</div><div class="v">' + W.fmtTemp1(cmp.average, unit) +
      '</div><div class="s">of both sources</div></div></div>' +
      '<p class="srcnote">' + verdict + '. Different models, slightly different numbers — neither is a live thermometer.</p>';
  }

  function selectPlace(p) {
    place = p; openState = p.state;
    localStorage.setItem('nw-place', JSON.stringify(p));
    renderPicker(); syncNative(); load();
  }

  function renderPicker() {
    $('states').innerHTML = W.placesData().map(function (s) {
      return '<button class="chip' + (s.state === openState ? ' active' : '') + '" data-state="' + esc(s.state) + '">' +
        esc(s.state) + '<small>' + s.lgas.length + ' LGAs</small></button>';
    }).join('');
    Array.prototype.forEach.call($('states').querySelectorAll('.chip'), function (el) {
      el.addEventListener('click', function () { openState = el.getAttribute('data-state'); renderPicker(); });
    });
    showBanner('regionBanner', LM.stateCandidates(openState), { name: openState, state: openState });
    var lgas = W.lgasOf(openState);
    $('lgaBox').hidden = false;
    $('lgaTitle').textContent = openState + ' — ' + lgas.length + ' LGAs, tap yours:';
    $('lgas').innerHTML = lgas.map(function (l) {
      var active = place.name === l.name && place.state === l.state;
      return '<button class="lga' + (active ? ' active' : '') + '" data-name="' + esc(l.name) + '">' + esc(l.name) + '</button>';
    }).join('');
    var thumbItems = [];
    Array.prototype.forEach.call($('lgas').querySelectorAll('.lga'), function (el) {
      var lp = lgas.filter(function (l) { return l.name === el.getAttribute('data-name'); })[0];
      if (lp) thumbItems.push({ el: el, candidates: LM.candidatesFor(lp) });
      el.addEventListener('click', function () { if (lp) selectPlace(lp); });
    });
    addThumbs($('lgas'), thumbItems);
    renderFavourites();
    renderSearch();
  }

  function renderSearch() {
    var q = $('search').value;
    var box = $('searchResults');
    if (!q.trim()) { box.innerHTML = ''; return; }
    var hits = W.searchPlaces(q, 40);
    box.innerHTML = hits.length ? hits.map(function (l) {
      return '<button class="lga" data-name="' + esc(l.name) + '" data-state="' + esc(l.state) + '">' +
        esc(l.name) + ' <small>' + esc(l.state) + '</small></button>';
    }).join('') : '<span class="muted">No LGA matches — try “Ikeja” or “Makurdi”.</span>';
    Array.prototype.forEach.call(box.querySelectorAll('.lga'), function (el) {
      el.addEventListener('click', function () {
        var p = W.lgasOf(el.getAttribute('data-state')).filter(function (l) {
          return l.name === el.getAttribute('data-name');
        })[0];
        if (p) { $('search').value = ''; selectPlace(p); }
      });
    });
  }

  function render(f, note, warn) {
    forecast = f;
    var c = f.current, d = W.describe(c.code, c.isDay), today = f.daily[0];
    document.body.classList.toggle('night', c.isDay === 0);
    $('hero').hidden = $('hourlyCard').hidden = $('dailyCard').hidden = false;
    $('empty').hidden = true;
    $('cityName').textContent = f.city.name + ' LGA, ' + f.city.state + ' 🇳🇬';
    $('updated').textContent = 'Updated ' + timeOf(c.time) + ' WAT · ' + dateLabel(c.time.slice(0, 10));
    $('temp').textContent = W.fmtTemp(c.temp, unit);
    $('condIcon').textContent = d.icon;
    $('cond').textContent = d.label + ' · feels like ' + W.fmtTemp(c.feelsLike, unit);
    $('hilo').textContent = 'H ' + W.fmtTemp(today.max, unit) + ' · L ' + W.fmtTemp(today.min, unit) +
      ' · Rain chance ' + (today.rainChance == null ? '—' : today.rainChance + '%');
    $('advice').innerHTML = W.advice(f).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('');
    renderSourceCheck(f);
    renderFavourites();
    var moon = W.moonPhase(new Date());
    var daylight = W.daylightLabel(today.sunrise, today.sunset);
    var airVal = air.status === 'ok' && air.data && air.data.usAqi != null
      ? air.data.usAqi + ' · ' + W.aqiLabel(air.data.usAqi)
      : (air.status === 'loading' ? '…' : '—');
    var airSub = air.status === 'ok' && air.data
      ? 'US AQI' + (air.data.pm25 != null ? ' · PM2.5 ' + Math.round(air.data.pm25) + ' µg/m³' : '') +
        (air.data.dust != null && air.data.dust >= 50 ? ' · dust ' + Math.round(air.data.dust) + ' µg/m³' : '')
      : (air.status === 'loading' ? 'checking…' : 'air quality unavailable');
    var details = [
      ['🤒 Feels like', W.fmtTemp(c.feelsLike, unit), 'apparent temperature'],
      ['💧 Humidity', c.humidity == null ? '—' : Math.round(c.humidity) + '%',
        c.dewPoint == null ? '' : 'dew point ' + W.fmtTemp(c.dewPoint, unit)],
      ['💨 Wind', Math.round(c.windKph) + ' km/h ' + W.compass(c.windDir),
        c.gustKph == null ? '' : 'gusts ' + Math.round(c.gustKph) + ' km/h'],
      ['🌡️ Pressure', c.pressure == null ? '—' : Math.round(c.pressure) + ' hPa', ''],
      ['👁️ Visibility', c.visibilityM == null ? '—' : (c.visibilityM / 1000).toFixed(1) + ' km', ''],
      ['☀️ UV index', c.uv == null ? '—' : c.uv.toFixed(1) + ' ' + W.uvLabel(c.uv),
        today.uvMax == null ? '' : 'max today ' + today.uvMax.toFixed(1)],
      ['😷 Air quality', airVal, airSub],
      ['🌅 Sunrise', timeOf(today.sunrise), daylight ? 'daylight ' + daylight : ''],
      ['🌇 Sunset', timeOf(today.sunset), ''],
      [moon.icon + ' Moon', moon.name, moon.illumination + '% lit (estimate)']
    ];
    $('details').innerHTML = details.map(function (x) {
      return '<div class="detail"><div class="k">' + x[0] + '</div><div class="v">' + x[1] + '</div>' +
        (x[2] ? '<div class="s">' + x[2] + '</div>' : '') + '</div>';
    }).join('');
    // Hourly temperature graph (SVG) + rain outlook line.
    var graph = W.tempGraphPoints(f.hourly, 720, 120, 14);
    $('tempGraph').innerHTML = graph
      ? '<svg viewBox="0 0 720 120" preserveAspectRatio="none" role="img" aria-label="Temperature next 24 hours, ' +
        W.fmtTemp(graph.min, unit) + ' to ' + W.fmtTemp(graph.max, unit) + '">' +
        '<polyline points="' + graph.points + '" fill="none" stroke="#f5a623" stroke-width="3" stroke-linejoin="round"/></svg>' +
        '<div class="graphlabels"><span>Now ' + W.fmtTemp(f.hourly[0].temp, unit) + '</span><span>High ' +
        W.fmtTemp(graph.max, unit) + ' · Low ' + W.fmtTemp(graph.min, unit) + '</span><span>+24h ' +
        W.fmtTemp(f.hourly[f.hourly.length - 1].temp, unit) + '</span></div>'
      : '';
    var outlook = W.rainOutlook(f.hourly, 12);
    $('rainOutlook').textContent = '🌧️ Rain outlook (next 12h): ' +
      (outlook.totalMm == null ? 'amount unavailable' : outlook.totalMm.toFixed(1) + ' mm expected') +
      (outlook.maxChance == null ? '' : ' · max rain chance ' + outlook.maxChance + '%') +
      (outlook.firstWetTime ? ' · first likely rain around ' + timeOf(outlook.firstWetTime) + ' WAT'
        : ' · no rain likely');
    $('hourly').innerHTML = f.hourly.map(function (h, i) {
      var hd = W.describe(h.code, h.isDay);
      return '<div class="hour"><div class="t">' + (i === 0 ? 'Now' : timeOf(h.time)) +
        '</div><div class="i" title="' + hd.label + '">' + hd.icon + '</div><div class="temp">' +
        W.fmtTemp(h.temp, unit) + '</div><div class="rain">💧 ' +
        (h.rainChance == null ? '—' : h.rainChance + '%') +
        (h.precipMm != null && h.precipMm >= 0.1 ? '<br>' + h.precipMm.toFixed(1) + ' mm' : '') +
        '</div></div>';
    }).join('');
    var lo = Math.min.apply(null, f.daily.map(function (x) { return x.min; }));
    var hi = Math.max.apply(null, f.daily.map(function (x) { return x.max; }));
    var span = Math.max(hi - lo, 1);
    $('daily').innerHTML = f.daily.map(function (x, i) {
      var xd = W.describe(x.code, 1);
      var left = ((x.min - lo) / span * 100).toFixed(1);
      var width = Math.max((x.max - x.min) / span * 100, 6).toFixed(1);
      return '<div class="day"><div class="d">' + dayName(x.date, i) + '<small>' + dateLabel(x.date) +
        ' · ' + xd.label + '</small></div><div class="i">' + xd.icon + '</div>' +
        '<div class="range"><span>' + W.fmtTemp(x.min, unit) + '</span><div class="bar"><i style="left:' +
        left + '%;width:' + width + '%"></i></div><span>' + W.fmtTemp(x.max, unit) + '</span></div>' +
        '<div class="rain">💧 ' + (x.rainChance == null ? '—' : x.rainChance + '%') +
        (x.precipMm != null && x.precipMm >= 0.1 ? '<small>' + x.precipMm.toFixed(1) + ' mm</small>' : '') +
        (x.gustMaxKph != null ? '<small>gusts ' + Math.round(x.gustMaxKph) + ' km/h</small>' : '') +
        '</div></div>';
    }).join('');
    setStatus(note || '', warn);
    if (window.NaijaNative && window.NaijaNative.setWidget) {
      try { window.NaijaNative.setWidget(JSON.stringify(W.widgetSummary(f, unit))); } catch (e) {}
    }
  }

  function setStatus(msg, warn) {
    $('status').textContent = msg;
    $('status').className = 'status' + (warn ? ' warn' : '');
  }

  function load() {
    var c = place;
    var seq = ++loadSeq;
    second = { status: 'loading', data: null };
    air = { status: 'loading', data: null };
    $('hero').hidden = false;
    showBanner('heroBanner', LM.candidatesFor(c), c);
    setStatus('Fetching live weather for ' + c.name + ' LGA, ' + c.state + '…');
    // Second source + air quality: independent, never block the forecast.
    fetch(W.buildMetUrl(c)).then(function (r) {
      if (!r.ok) throw new Error('MET Norway HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      if (seq !== loadSeq) return;
      second = { status: 'ok', data: W.parseMetForecast(data) };
      if (forecast && forecast.city.name === c.name && forecast.city.state === c.state) renderSourceCheck(forecast);
    }).catch(function () {
      if (seq !== loadSeq) return;
      second = { status: 'unavailable', data: null };
      if (forecast && forecast.city.name === c.name && forecast.city.state === c.state) renderSourceCheck(forecast);
    });
    fetch(W.buildAirDisplayUrl(c)).then(function (r) { return r.json(); }).then(function (data) {
      if (seq !== loadSeq) return;
      var parsed = W.parseAir(data);
      air = parsed ? { status: 'ok', data: parsed } : { status: 'unavailable', data: null };
      if (forecast && forecast.city.name === c.name && forecast.city.state === c.state) {
        render(forecast, $('status').textContent, $('status').className.indexOf('warn') !== -1);
      }
    }).catch(function () {
      if (seq !== loadSeq) return;
      air = { status: 'unavailable', data: null };
      if (forecast && forecast.city.name === c.name && forecast.city.state === c.state) {
        render(forecast, $('status').textContent, $('status').className.indexOf('warn') !== -1);
      }
    });
    fetch(W.buildUrl(c)).then(function (r) { return r.json(); }).then(function (data) {
      var f = W.parseForecast(data, c);
      try { localStorage.setItem(cacheKey(c), JSON.stringify(f)); } catch (e) { /* storage full */ }
      if (seq === loadSeq) render(f, '✅ Live forecast for ' + c.name + ' LGA (Open-Meteo + MET Norway check).');
      syncNative();
    }).catch(function (err) {
      if (seq !== loadSeq) return;
      var cached = null;
      try { cached = JSON.parse(localStorage.getItem(cacheKey(c)) || 'null'); } catch (e) { cached = null; }
      if (cached) {
        render(cached, '📴 Live update unavailable (' + err.message + ') — showing your last saved ' +
          c.name + ' forecast from ' + timeOf(cached.current.time) + ' WAT.', true);
      } else {
        $('hourlyCard').hidden = $('dailyCard').hidden = true;
        $('empty').hidden = false;
        $('emptyMsg').textContent = 'We could not reach the weather service for ' + c.name +
          ' (' + err.message + '). Check your connection and tap Try again — once a forecast loads, ' +
          'it is kept on this device for offline use.';
        setStatus('⚠️ No forecast for ' + c.name + ' yet.', true);
      }
    });
  }

  // ---- Notification settings (opt-in) ----
  function syncNative() {
    var payload = JSON.stringify({ settings: settings, place: place });
    if (window.NaijaNative && window.NaijaNative.setSettings) {
      try { window.NaijaNative.setSettings(payload); } catch (e) { /* bridge absent */ }
    }
  }
  function saveSettings() {
    localStorage.setItem('nw-settings', JSON.stringify(settings));
    syncNative();
    var on = Object.keys(settings).filter(function (k) { return settings[k]; });
    $('setStatus').textContent = on.length
      ? 'On: ' + on.join(', ') + ' for ' + place.name + ' LGA. Tap “Enable notifications” once to allow permission.'
      : 'All notifications off.';
  }
  [['setMorning', 'morning'], ['setNight', 'night'], ['setExtreme', 'extreme'], ['setQuake', 'quake'], ['setStorm', 'storm']]
    .forEach(function (pair) {
      var el = $(pair[0]);
      el.checked = !!settings[pair[1]];
      el.addEventListener('change', function () { settings[pair[1]] = el.checked; saveSettings(); });
    });
  $('enableBtn').addEventListener('click', function () {
    if (window.NaijaNative && window.NaijaNative.requestPermission) {
      window.NaijaNative.requestPermission();
      $('setStatus').textContent = 'Permission requested — allow notifications so alerts can reach you.';
    } else if ('Notification' in window) {
      Notification.requestPermission().then(function (p) {
        $('setStatus').textContent = p === 'granted'
          ? '✅ Notifications allowed in this browser. In the Android app they also work in the background.'
          : 'Notifications not allowed (' + p + ') — enable them in browser/app settings to get alerts.';
        if (p === 'granted' && forecast && settings.night && !settings.morning) {
          var m = W.nightSummary(forecast);
          new Notification(m.title, { body: m.body });
        } else if (p === 'granted' && forecast && settings.morning) {
          var m = W.morningSummary(forecast);
          new Notification(m.title, { body: m.body });
        }
      });
    } else {
      $('setStatus').textContent = 'This browser does not support notifications — use the Android app for background alerts.';
    }
    saveSettings();
  });

  if (window.NaijaNative && window.NaijaNative.enterFloating) {
    var fb = $('floatBtn'); fb.hidden = false;
    fb.addEventListener('click', function () { try { window.NaijaNative.enterFloating(); } catch (e) {} });
  }
  $('favBtn').addEventListener('click', function () {
    favourites = W.toggleFavourite(favourites, place);
    try { localStorage.setItem('nw-favourites', JSON.stringify(favourites)); } catch (e) {}
    renderFavourites();
  });
  $('search').addEventListener('input', renderSearch);
  $('refreshBtn').addEventListener('click', load);
  $('retryBtn').addEventListener('click', load);
  $('unitBtn').textContent = '°' + unit;
  $('unitBtn').addEventListener('click', function () {
    unit = unit === 'C' ? 'F' : 'C';
    localStorage.setItem('nw-unit', unit);
    $('unitBtn').textContent = '°' + unit;
    if (forecast) render(forecast, $('status').textContent, $('status').className.indexOf('warn') !== -1);
  });


  // ---- Location: first-open prompt + "Use my location" (GPS / device location) ----
  function locationStatus(msg) { var el = $('status'); if (el) el.textContent = msg; }
  function useMyLocation(done) {
    if (!navigator.geolocation) { locationStatus('Location is not available on this device — please choose your location below.'); if (done) done(false); return; }
    locationStatus('📍 Finding your location… allow location access if asked.');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var near = W.nearestPlace(pos.coords.latitude, pos.coords.longitude);
      try { localStorage.setItem('nw-location-asked', 'granted'); } catch (e) {}
      if (near && near.place) {
        selectPlace(near.place);
        locationStatus('📍 Showing weather for your nearest location: ' + near.place.name + (near.place.state ? ', ' + near.place.state : (near.place.country ? ', ' + near.place.country : '')) + ' (' + Math.round(near.distanceKm) + ' km away).');
        if (done) done(true);
      } else { locationStatus('Could not match your location — please choose below.'); if (done) done(false); }
    }, function () {
      try { localStorage.setItem('nw-location-asked', 'denied'); } catch (e) {}
      locationStatus('Location access was not allowed — please select your location below. Search your LGA or tap your state.');
      var search = $('search'); if (search) { search.scrollIntoView({behavior:'smooth', block:'center'}); search.focus(); }
      if (done) done(false);
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
  }

  function showWelcomeBanner() {
    if ($('welcomeBanner')) return;
    var h = new Date().getHours();
    var greet = h < 12 ? 'Good morning' : (h < 17 ? 'Good afternoon' : 'Good evening');
    var lines = [
      'Always check your weather before you step out — a prepared day is a beautiful day.',
      'Rain or sunshine, we have got you covered. Enjoy your day!',
      'Plan smart, dress right, and let the sky never surprise you.',
      'Thank you for starting your day with us. Stay safe and stay shining!'
    ];
    var line = lines[new Date().getDate() % lines.length];
    var card = document.createElement('div');
    card.id = 'welcomeBanner';
    card.style.cssText = 'margin:14px 0;padding:18px 20px;border-radius:20px;background:linear-gradient(135deg,#f5a623,#ff7a59);color:#111827;box-shadow:0 12px 30px rgba(245,166,35,.35)';
    card.innerHTML = '<div style="font-size:20px;font-weight:900">👋 ' + greet + ', welcome to Naija Weather!</div>' +
      '<div style="margin-top:6px;line-height:1.55">We are glad you are here. This is your trusted Nigerian weather companion. ' + line + '</div>' +
      '<div style="margin-top:8px;font-size:13px;font-weight:700">With love, Isaac Ochagwu Ijachi 💛</div>';
    var search = $('search');
    if (search && search.parentNode) search.parentNode.insertBefore(card, search);
    else document.body.insertBefore(card, document.body.firstChild);
  }
  function showLocationPrompt() {
    var asked = null; try { asked = localStorage.getItem('nw-location-asked'); } catch (e) {}
    // "Use my location" button beside search, always available.
    var search = $('search');
    if (search && !$('locBtn')) {
      var btn = document.createElement('button');
      btn.id = 'locBtn'; btn.type = 'button'; btn.textContent = '📍 Use my location';
      btn.style.cssText = 'margin:10px 0;padding:12px 18px;border:0;border-radius:999px;background:#f5a623;color:#111827;font-weight:800;cursor:pointer;font-size:15px';
      btn.addEventListener('click', function () { useMyLocation(); });
      search.parentNode.insertBefore(btn, search.nextSibling);
    }
    if (hadSavedPlace || asked) return; // only prompt on first opening
    var overlay = document.createElement('div');
    overlay.id = 'locPrompt';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(5,10,25,.72);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px';
    overlay.innerHTML = '<div style="background:#fff;color:#111827;max-width:420px;width:100%;border-radius:22px;padding:28px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.4)">' +
      '<div style="font-size:44px">📍</div><h2 style="margin:10px 0">Welcome to Naija Weather!</h2>' +
      '<p style="line-height:1.55">We are so glad you are here — enjoy your day, and always check your weather before you step out! Allow location access and we will automatically show the weather where you are, no need to search. Your location is only used to find your nearest forecast place.</p>' +
      '<button id="locAllow" style="width:100%;padding:15px;border:0;border-radius:14px;background:#f5a623;font-weight:900;font-size:16px;cursor:pointer">Allow location access</button>' +
      '<button id="locManual" style="width:100%;padding:13px;margin-top:10px;border:1px solid #d1d5db;border-radius:14px;background:#fff;font-weight:700;cursor:pointer">Choose my location myself</button>' +
      '<p style="color:#6b7280;font-size:13px">Developed by Isaac Ochagwu Ijachi</p></div>';
    document.body.appendChild(overlay);
    $('locAllow').addEventListener('click', function () { overlay.remove(); useMyLocation(); });
    $('locManual').addEventListener('click', function () {
      try { localStorage.setItem('nw-location-asked', 'manual'); } catch (e) {}
      overlay.remove();
      locationStatus('Please select your location below. Search your LGA or tap your state.');
      var s2 = $('search'); if (s2) { s2.scrollIntoView({behavior:'smooth', block:'center'}); s2.focus(); }
    });
  }

  // ---- Christmas seasonal theme: Dec 1-27 only, auto-off Dec 28 ----
  // Decoration only (banner + falling snow + festive colours via
  // body.christmas); forecast data, alerts and settings are untouched.
  // Re-checked hourly so an app left open switches itself off on 28 Dec.
  function applyChristmasTheme() {
    var theme = W.christmasTheme(new Date());
    var banner = $('christmasBanner');
    var snow = $('christmasSnow');
    if (!theme.active) {
      document.body.classList.remove('christmas');
      if (banner) banner.remove();
      if (snow) snow.remove();
      return;
    }
    document.body.classList.add('christmas');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'christmasBanner';
      banner.className = 'christmas-banner';
      banner.setAttribute('role', 'status');
      var header = document.querySelector('header');
      if (header && header.parentNode) header.parentNode.insertBefore(banner, header.nextSibling);
      else document.body.appendChild(banner);
    }
    banner.textContent = theme.message;
    var reduced = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!snow && !reduced) {
      snow = document.createElement('div');
      snow.id = 'christmasSnow';
      snow.className = 'christmas-snow';
      snow.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 60; i++) {
        var flake = document.createElement('span');
        flake.textContent = '❄';
        flake.style.left = (Math.random() * 100) + '%';
        flake.style.fontSize = (10 + Math.random() * 14) + 'px';
        flake.style.animationDuration = (7 + Math.random() * 9) + 's';
        flake.style.animationDelay = (-Math.random() * 12) + 's';
        flake.style.opacity = String(0.45 + Math.random() * 0.55);
        snow.appendChild(flake);
      }
      document.body.appendChild(snow);
    }
  }
  applyChristmasTheme();
  setInterval(applyChristmasTheme, 60 * 60 * 1000);

  renderPicker();
  showWelcomeBanner();
  showLocationPrompt();
  saveSettings();
  load();

  // Web good-night: while this page stays open, fire once at 21:00 browser-local
  // time (Android app does this in the background in the place's timezone).
  setInterval(function () {
    if (!settings.night || !forecast || !('Notification' in window) ||
        Notification.permission !== 'granted') return;
    var now = new Date();
    if (now.getHours() !== 21 || now.getMinutes() > 4) return;
    var key = 'nw-night-sent-' + now.toISOString().slice(0, 10);
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    var m = W.nightSummary(forecast);
    new Notification(m.title, { body: m.body });
  }, 60000);
})();
