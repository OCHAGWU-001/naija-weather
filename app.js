// Naija Weather UI — live Open-Meteo fetch with offline cache.
(function () {
  'use strict';
  var W = window.WeatherCore;
  var $ = function (id) { return document.getElementById(id); };
  var unit = localStorage.getItem('nw-unit') || 'C';
  var cityName = localStorage.getItem('nw-city') || 'Lagos';
  var forecast = null;

  function city() {
    return W.CITIES.filter(function (c) { return c.name === cityName; })[0] || W.CITIES[0];
  }
  function cacheKey(c) { return 'nw-cache-' + c.name; }
  function timeOf(iso) { return iso ? iso.slice(11, 16) : '—'; }
  function dayName(dateIso, idx) {
    if (idx === 0) return 'Today';
    if (idx === 1) return 'Tomorrow';
    return new Date(dateIso + 'T12:00:00').toLocaleDateString('en-NG', { weekday: 'long' });
  }
  function dateLabel(dateIso) {
    return new Date(dateIso + 'T12:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
  }

  function renderCities() {
    var list = W.searchCities($('search').value);
    $('cities').innerHTML = list.map(function (c) {
      return '<button class="chip' + (c.name === cityName ? ' active' : '') +
        '" data-city="' + c.name + '">' + c.name + '<small>' + c.state + '</small></button>';
    }).join('') || '<span class="muted">No city matches — try “Lagos” or “Bauchi”.</span>';
    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (el) {
      el.addEventListener('click', function () {
        cityName = el.getAttribute('data-city');
        localStorage.setItem('nw-city', cityName);
        renderCities(); load();
      });
    });
  }

  function render(f, note, warn) {
    forecast = f;
    var c = f.current, d = W.describe(c.code, c.isDay), today = f.daily[0];
    document.body.classList.toggle('night', c.isDay === 0);
    $('hero').hidden = $('hourlyCard').hidden = $('dailyCard').hidden = false;
    $('empty').hidden = true;
    $('cityName').textContent = f.city.name + ', ' + f.city.state + ' 🇳🇬';
    $('updated').textContent = 'Updated ' + timeOf(c.time) + ' WAT · ' + dateLabel(c.time.slice(0, 10));
    $('temp').textContent = W.fmtTemp(c.temp, unit);
    $('condIcon').textContent = d.icon;
    $('cond').textContent = d.label + ' · feels like ' + W.fmtTemp(c.feelsLike, unit);
    $('hilo').textContent = 'H ' + W.fmtTemp(today.max, unit) + ' · L ' + W.fmtTemp(today.min, unit) +
      ' · Rain chance ' + (today.rainChance == null ? '—' : today.rainChance + '%');
    $('advice').innerHTML = W.advice(f).map(function (a) { return '<li>' + a + '</li>'; }).join('');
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
  }

  function setStatus(msg, warn) {
    $('status').textContent = msg;
    $('status').className = 'status' + (warn ? ' warn' : '');
  }

  function load() {
    var c = city();
    setStatus('Fetching live weather for ' + c.name + '…');
    fetch(W.buildUrl(c)).then(function (r) { return r.json(); }).then(function (data) {
      var f = W.parseForecast(data, c);
      try { localStorage.setItem(cacheKey(c), JSON.stringify(f)); } catch (e) { /* storage full */ }
      render(f, '✅ Live forecast for ' + c.name + ' (Open-Meteo).');
    }).catch(function (err) {
      var cached = null;
      try { cached = JSON.parse(localStorage.getItem(cacheKey(c)) || 'null'); } catch (e) { cached = null; }
      if (cached) {
        render(cached, '📴 Live update unavailable (' + err.message + ') — showing your last saved ' +
          c.name + ' forecast from ' + timeOf(cached.current.time) + ' WAT.', true);
      } else {
        $('hero').hidden = $('hourlyCard').hidden = $('dailyCard').hidden = true;
        $('empty').hidden = false;
        $('emptyMsg').textContent = 'We could not reach the weather service for ' + c.name +
          ' (' + err.message + '). Check your connection and tap Try again — once a forecast loads, ' +
          'it is kept on this device for offline use.';
        setStatus('⚠️ No forecast for ' + c.name + ' yet.', true);
      }
    });
  }

  $('search').addEventListener('input', renderCities);
  $('refreshBtn').addEventListener('click', load);
  $('retryBtn').addEventListener('click', load);
  $('unitBtn').textContent = '°' + unit;
  $('unitBtn').addEventListener('click', function () {
    unit = unit === 'C' ? 'F' : 'C';
    localStorage.setItem('nw-unit', unit);
    $('unitBtn').textContent = '°' + unit;
    if (forecast) render(forecast, $('status').textContent, $('status').className.indexOf('warn') !== -1);
  });

  renderCities();
  load();
})();
