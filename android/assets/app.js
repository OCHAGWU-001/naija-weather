// Naija Weather UI v2 — every LGA, live Open-Meteo fetch, offline cache, opt-in alerts.
(function () {
  'use strict';
  var W = window.WeatherCore;
  var $ = function (id) { return document.getElementById(id); };
  var unit = localStorage.getItem('nw-unit') || 'C';
  var place = null;
  try { place = JSON.parse(localStorage.getItem('nw-place') || 'null'); } catch (e) { place = null; }
  if (!place || !place.name) place = W.lgasOf('Lagos').filter(function (l) { return l.name === 'Ikeja'; })[0] || W.allLgas()[0];
  var openState = place.state;
  var forecast = null;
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
    var details = [
      ['💧 Humidity', c.humidity == null ? '—' : Math.round(c.humidity) + '%'],
      ['💨 Wind', Math.round(c.windKph) + ' km/h ' + W.compass(c.windDir)],
      ['🌡️ Pressure', c.pressure == null ? '—' : Math.round(c.pressure) + ' hPa'],
      ['☀️ UV max', today.uvMax == null ? '—' : today.uvMax.toFixed(1) + ' ' + W.uvLabel(today.uvMax)],
      ['🌅 Sunrise', timeOf(today.sunrise)],
      ['🌇 Sunset', timeOf(today.sunset)]
    ];
    $('details').innerHTML = details.map(function (x) {
      return '<div class="detail"><div class="k">' + x[0] + '</div><div class="v">' + x[1] + '</div></div>';
    }).join('');
    $('hourly').innerHTML = f.hourly.map(function (h, i) {
      var hd = W.describe(h.code, h.isDay);
      return '<div class="hour"><div class="t">' + (i === 0 ? 'Now' : timeOf(h.time)) +
        '</div><div class="i" title="' + hd.label + '">' + hd.icon + '</div><div class="temp">' +
        W.fmtTemp(h.temp, unit) + '</div><div class="rain">💧 ' +
        (h.rainChance == null ? '—' : h.rainChance + '%') + '</div></div>';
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
        '<div class="rain">💧 ' + (x.rainChance == null ? '—' : x.rainChance + '%') + '</div></div>';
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
    $('hero').hidden = false;
    showBanner('heroBanner', LM.candidatesFor(c), c);
    setStatus('Fetching live weather for ' + c.name + ' LGA, ' + c.state + '…');
    fetch(W.buildUrl(c)).then(function (r) { return r.json(); }).then(function (data) {
      var f = W.parseForecast(data, c);
      try { localStorage.setItem(cacheKey(c), JSON.stringify(f)); } catch (e) { /* storage full */ }
      render(f, '✅ Live forecast for ' + c.name + ' LGA (Open-Meteo).');
      syncNative();
    }).catch(function (err) {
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

  renderPicker();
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
