// Desktop (Windows/Neutralino) extras: floating widget mode + system tray.
// No-op in browsers and in the Android WebView (the root neutralino.js is a
// placeholder there; only the Windows build embeds the real client library).
// This file is identical in Naija Weather and OCHAGWU World Weather so the
// Windows app is the exact same UI/data as Android — no separate native UI.
(function () {
  'use strict';
  if (!window.Neutralino || !Neutralino.window || !Neutralino.os) return;
  var APP = (document.title || 'Weather').split('—')[0]
    .replace(/[^\x00-\x7F]/g, '').trim() || 'Weather';
  var widget = false, last = null, hidden = false;
  window.ochagwuDesktop = { setWidget: function (s) { last = s; updateTray(); } };

  function trayOptions() {
    return {
      icon: '/icons/trayIcon.png',
      menuItems: [
        { id: 'place', text: last ? (last.place + '  ' + last.temp) : APP, isDisabled: true },
        { id: 'cond', text: last ? last.condition : 'Loading weather…', isDisabled: true },
        { text: '-' },
        { id: 'show', text: 'Open ' + APP },
        { id: 'widget', text: widget ? 'Exit widget mode' : 'Widget mode (small, always on top)' },
        { id: 'hide', text: 'Hide to tray' },
        { text: '-' },
        { id: 'quit', text: 'Quit ' + APP }
      ]
    };
  }
  // Returns a promise: resolves only when the tray icon really exists, so
  // "Hide to tray" never hides the window into nowhere (the old native
  // build hid the window without checking its tray icon, so it looked
  // like the app had closed).
  function updateTray() {
    try { return Promise.resolve(Neutralino.os.setTray(trayOptions())); }
    catch (e) { return Promise.reject(e); }
  }
  function hideToTray() {
    return updateTray().then(function () {
      hidden = true;
      return Neutralino.window.hide();
    }).then(function () {
      try {
        Neutralino.os.showNotification(APP,
          APP + ' is still running in the system tray. Click its tray icon to open it again, or right-click it and choose Quit to exit.');
      } catch (e) { /* notification is a courtesy only */ }
    }).catch(function () {
      hidden = false;
      try {
        Neutralino.os.showMessageBox(APP,
          'The system tray icon could not be created, so ' + APP +
          ' has stayed open instead of hiding. You can minimise the window, or close it with the X button.',
          'OK', 'WARNING');
      } catch (e) { /* nothing else we can surface */ }
    });
  }
  function showApp() {
    hidden = false;
    try {
      Neutralino.window.show();
      if (Neutralino.window.unminimize) Neutralino.window.unminimize();
      if (Neutralino.window.focus) Neutralino.window.focus();
    } catch (e) { /* window API unavailable */ }
    updateTray().catch(function () {});
  }
  function setWidget(on) {
    widget = on;
    try {
      if (on) {
        Neutralino.window.setSize({ width: 360, height: 480 });
        Neutralino.window.setAlwaysOnTop(true);
        Neutralino.window.move(40, 40);
      } else {
        Neutralino.window.setAlwaysOnTop(false);
        Neutralino.window.setSize({ width: 1100, height: 820 });
        Neutralino.window.center();
      }
    } catch (e) { /* window API unavailable */ }
    var b = document.getElementById('widgetBtn');
    if (b) b.textContent = on ? '🪟 Full window' : '📌 Widget';
    updateTray().catch(function () {});
  }
  function init() {
    try { Neutralino.init(); } catch (e) { return; }
    var tools = document.querySelector('.tools');
    if (tools) {
      var b = document.createElement('button');
      b.id = 'widgetBtn'; b.className = 'pill';
      b.title = 'Small always-on-top floating widget window';
      b.textContent = '📌 Widget';
      b.addEventListener('click', function () { setWidget(!widget); });
      tools.appendChild(b);
      var t = document.createElement('button');
      t.id = 'trayBtn'; t.className = 'pill';
      t.title = 'Hide to the system tray (app keeps running; click the tray icon to reopen)';
      t.textContent = '⬇ Hide to tray';
      t.addEventListener('click', function () { hideToTray(); });
      tools.appendChild(t);
    }
    try {
      Neutralino.events.on('trayMenuItemClicked', function (ev) {
        var id = ev.detail && ev.detail.id;
        if (id === 'quit') Neutralino.app.exit();
        else if (id === 'hide') hideToTray();
        else if (id === 'widget') { showApp(); setWidget(!widget); }
        else if (id === 'show') showApp();
      });
      // The X button closes the app fully; hiding is the tray button above.
      Neutralino.events.on('windowClose', function () { Neutralino.app.exit(); });
    } catch (e) { /* events unavailable */ }
    updateTray().catch(function () {});
    if (/[?&]widget=1/.test(location.search)) setWidget(true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
