# Naija Weather 🌦️🇳🇬

Live weather for **every one of Nigeria's 774 local government areas (LGAs)** —
tap your state, then tap your LGA — with plain-language rain, heat and UV
advice before you head out. Different LGAs in the same state can have
different weather, so the forecast follows your exact LGA, not just the
state capital.

![Naija Weather UI preview](screenshot.png)

## What's new in v2.11 🔄

- **Automatic server sync** — weather re-fetches from Open-Meteo on
  opening, on focus/show/tray restore, on location change, on reconnect,
  and **every 10 minutes** while running, including widget/gadget mode.
- **No old data dressed as current** — saved offline weather is labelled
  **⚠ Stale saved data** with its save time until sync finishes; the full
  app, widget and tray share the same synced forecast and status.
- **API-safe retries** — failed syncs back off (1/2/5/10 minutes,
  respecting Retry-After) instead of hammering the free weather server.

## What's new in v2.8 🪟

- **Windows is now the same app as Android** — the plain native Windows
  window is gone. The Windows build embeds the exact same interface and
  weather code as Android (cards, hourly graph, 7-day forecast, favourites,
  two-source check), so the design and the numbers always match.
- **Fixed wrong zeros on Windows** — high/low, rain chance, UV, air quality
  (AQI/PM2.5) and the 7-day forecast could show 0 on Windows while Android
  was correct. That bug is gone with the shared code.
- **Hide to tray works properly** — the new **⬇ Hide to tray** button hides
  the app to the system tray (it keeps running); click the tray icon to
  reopen, right-click for Open / Widget / Hide / Quit. The tray menu shows
  your LGA and temperature. **📌 Widget** gives the small always-on-top
  window. The X button closes the app fully.

## What's new in v2.6 🎄

- **Christmas seasonal theme** — from **1 to 27 December** the app wears
  festive green/red/gold colours with gently falling snow and a greeting
  banner (countdown to Christmas, "Merry Christmas!" on the 25th, Boxing
  Day on the 26th). It switches itself **off automatically on 28 December**
  (3 days after Christmas) and returns every December — no update needed.
  Decoration only: forecasts, alerts and settings are unchanged, and snow
  respects your reduced-motion setting. Same theme on Android and Windows
  (native Windows app shows the festive banner + colours).

## Features

- **All 774 LGAs** — 36 states + FCT, grouped by state (Lagos 20, Kano 44,
  FCT 6…), plus search across every LGA/state. The LGA list is bundled, so
  picking your area works offline.
- **🌡️ Two-source temperature check (v2.4)** — Open-Meteo and MET Norway
  side by side with the difference and the average of both, each labelled
  with its update time. If the second source is unavailable the app says
  so and keeps working on Open-Meteo alone. (Different forecast models
  legitimately differ by a degree or two; neither is a live thermometer.)
- **Current conditions** — temperature, feels-like (apparent temperature),
  humidity + dew point, wind speed/direction/**gusts**, pressure,
  **visibility**, **UV index now + today's max**, **air quality (US AQI,
  PM2.5, dust)**, sunrise/sunset + daylight length, **moon phase**
  (astronomical estimate, labelled as such)
- **Next 24 hours** — **hourly temperature graph**, hourly temperature,
  condition icon, rain chance **and rain amount (mm)**, plus a plain
  **rain outlook** for the next 12 hours (mm expected, max chance, first
  likely rain)
- **7-day forecast** — daily high/low with temperature range bars, rain
  chance, **rain amount (mm)** and **max wind gusts**
- **⭐ Favourite LGAs** — save up to 8 LGAs on the device for one-tap
  switching (no account, nothing uploaded)
- **Advice engine** — umbrella, heat, UV, wind and thunderstorm tips in plain
  language (e.g. “High chance of rain today (70%) — pack an umbrella”)
- **°C / °F** toggle, remembered on device; day/night theme follows your LGA
- **Offline cache** — the last forecast for each LGA is kept on the device and
  shown (clearly labelled) when the network or API is unavailable

## 🔔 Notifications (opt-in only)

Nothing is sent unless you turn it on in the app and allow notification
permission (Android 13+ asks at runtime). Toggles, per category:

- **🌅 Sunrise “Good morning”** — at your LGA's local sunrise: today's
  temperature range, rain chance, sunrise time and how to prepare
  (umbrella / water / shade). Rescheduled daily from the real sunrise.
- **🌙 “Good night” at 9pm** — every evening at 21:00 WAT: overnight low,
  tomorrow's high and rain chance, with interactive preparation tips —
  extreme cold: cover up properly, warm clothing/blanket, use a heater if
  you have one; hot night: switch on the AC or a fan to cool off, light
  clothing, hydrate; rain/storm: close windows, secure items, umbrella
  ready for morning; plus dust/harmattan, humidity and wind tips.
  Separate opt-in toggle, rescheduled daily.
- **⚠️ Extreme weather** — checked about every 3 hours; notified only when a
  threshold is crossed: thunderstorm, heavy rain, extreme heat (38°C+ /
  feels 42°C+), very high humidity, dangerous wind (50 km/h+), extreme UV,
  heavy dust/harmattan or poor air (Open-Meteo air quality). Deduped per
  day/type, so no spam.
- **🌍 Earthquakes** — USGS free feed; alerted when a quake is within
  1,000 km of your LGA or a major M7+ anywhere.
- **🌀🌋 Hurricanes/typhoons & volcanoes** — GDACS free feed; alerted when a
  tropical cyclone or volcano event is within 1,500 km or rated
  Orange/Red — for users living in countries with those risks.

Honest limits: alerts depend on the free Open-Meteo, USGS and GDACS feeds,
your connection and Android battery rules (checks are inexact, ~3-hourly).
They support, and never replace, official local warnings. The web version
offers the same settings with the browser Notification API where supported;
background alerts are an Android-app feature.

## Data

- Weather + air quality: [Open-Meteo](https://open-meteo.com) — free, **no
  API key** (CC BY 4.0), times in Africa/Lagos (WAT)
- Second-source check: weather data from [MET Norway](https://api.met.no)
  (`locationforecast/2.0/compact`) — free, **no API key**, CC BY 4.0;
  the app identifies itself with a proper User-Agent where the platform
  allows (native/Windows builds), uses ≤4-decimal coordinates and caches
  rather than polling, per MET Norway's terms
- Earthquakes: [USGS](https://earthquake.usgs.gov/earthquakes/feed/) GeoJSON feed
- Storms/volcanoes: [GDACS](https://www.gdacs.org) RSS feed
- LGA names/coordinates: [temikeezy/nigeria-geojson-data](https://github.com/temikeezy/nigeria-geojson-data)
  (MIT). Each LGA's forecast point is the median of its ward coordinates in
  that dataset — close to the LGA centre, not a surveyed HQ point.

## Run it

Open `index.html` in any browser (needs internet for the first live fetch).

An Android build (WebView + native alert engine, minimal permissions:
INTERNET, opt-in POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED — **no
location permission**, you pick your LGA by hand) lives in `android/`;
build it with `android/build-apk.sh` (needs JDK 17 + Android SDK
platform/build-tools 36). A ready APK is in
`builds/naija-weather-v2.8.apk` (v2.8, versionCode 9, targetSdk 36).

## Tests

```bash
node tests/test_core.js   # 46 tests: 774 LGAs, per-state counts, search,
                          # parsing, advice, alert thresholds, night summary,
                          # USGS/GDACS relevance, MET Norway parsing/averaging/
                          # failure, AQI, rain outlook, moon phase, favourites, graph,
                          # Christmas theme date gate (Dec 1-27 on, auto-off Dec 28),
                          # compass/UV/advice/heat boundary + invalid-input cases
```

## Roadmap

- Home-screen widget favourites
- Geocoding search for any Nigerian town (Open-Meteo geocoding API)
- Rain-start alerts from hourly nowcast


## Landmark photos 📸

Tap a country/state/city/LGA and see its most recognisable monument or beautiful place as a hero banner, with thumbnails in the lists. Images come from **Wikipedia / Wikimedia Commons** (free licences, no key), curated for major places (Eiffel Tower, Zuma Rock, Lekki-Ikoyi Bridge, Makurdi's River Benue bridges…). Where no free photo exists, the app shows a generated **“Welcome to …” signboard graphic** instead of a wrong or copyrighted photo. Attribution + article link appear on every photo; image URLs are cached for offline use.

Built by **Isaac Ochagwu Ijachi** 🇳🇬 — part of the daily GitHub app builds
(Dec 2026): vanilla JS, shared core logic, Node tests, Android APK.

## 📱 Widget, split-screen, floating, tablets & foldables (v2.3)

- **Android home-screen widget** — long-press your home screen → Widgets →
  Naija Weather: current temperature, condition, H/L and rain chance for
  your selected LGA, refreshed every 30 minutes from Open-Meteo (and
  instantly whenever you open the app). Resizable; tap it to open the app.
- **Split-screen / multi-window** — the app is fully resizeable, so it
  works in Android split-screen alongside another app.
- **Floating window** — tap the **⧉ Float** button in the app for a
  picture-in-picture floating window you can drag anywhere (Android 8+;
  on devices without PiP the app simply stays full-screen).
- **Tablets & foldable/flip phones** — responsive layouts: compact mode
  for narrow floating/split panes, wider multi-column layouts for tablet
  portrait/landscape and foldables opened flat, and a short-screen mode
  for flip phones half-open. Rotating or unfolding never loses your place.

## 🪟 Windows version (v2.8)

Single `NaijaWeather.exe`, no install, just double-click (Windows 10/11,
64-bit, uses the built-in WebView2). It embeds the **exact same app as
Android** — same design, same 774 LGAs, same forecast code — plus desktop
extras: **📌 Widget** (small always-on-top window) and **⬇ Hide to tray**
(keeps running in the system tray; click the tray icon to reopen,
right-click for Open / Widget / Hide / Quit; the X button closes fully).
Source in `windows/` (Neutralinojs shell, `desktop.js`); rebuild with
`windows/build-windows.sh`. Note: the EXE is unsigned, so Windows
SmartScreen may ask once — choose "More info → Run anyway".

Built by **Isaac Ochagwu Ijachi** 🇳🇬

## 🏪 Google Play Store readiness (v2.8)

Built to Play standard; **not yet published** (no developer account action
taken). Status:

- **Package** `com.isaac.naijaweather`, versionName 2.7, versionCode 9,
  minSdk 24, **targetSdk 36** (Android 16 — required for new Play
  submissions since 31 Aug 2026), edge-to-edge safe-area padding,
  adaptive + round launcher icon, resizeable/split-screen/floating.
- **Permissions minimal**: INTERNET, POST_NOTIFICATIONS (opt-in alerts,
  runtime request, off by default), RECEIVE_BOOT_COMPLETED (reschedule
  opt-in alerts). No location/contacts/camera/mic, no ads, no analytics,
  no accounts, no purchases — nothing deceptive, all values labelled by
  source, estimates (moon phase) labelled as estimates.
- **Signing**: local builds are debug-signed (direct install only, not
  Play-uploadable). `android/build-apk.sh` signs with a release keystore
  when `NAIJA_KEYSTORE`/`NAIJA_KS_PASS`/`NAIJA_KEY_ALIAS`/`NAIJA_KEY_PASS`
  env vars point at one kept **outside** this repo (keystores are
  git-ignored; passwords are never committed). With `BUNDLETOOL_JAR` set
  it also emits the **.aab** Play requires for new apps.
- **Privacy policy**: draft in [`PRIVACY.md`](PRIVACY.md) — needs a public
  URL (hosting) and a public contact email before submission.
- **Data safety draft**: no data collected by the developer; the
  user-selected LGA's coordinates are sent to Open-Meteo / MET Norway /
  Wikimedia (and USGS/GDACS if those alerts are on) for app
  functionality; no device location, no identifiers, no sharing for ads.
- **Store assets**: 512×512 icon, 1024×500 feature graphic and phone
  screenshots are generated under `store/` (binaries kept out of git).
- **Content rating**: expected Everyone (weather utility, no UGC) —
  questionnaire to complete in Play Console.
- **Remaining Isaac-only steps**: Play Console developer account
  (one-time US$25 fee — needs Isaac's approval/payment), identity
  verification, release keystore creation + safe backup (Play App
  Signing enrolment), privacy-policy hosting + contact email, closed
  testing requirements for new personal accounts, then submission.

Built by **Isaac Ochagwu Ijachi** 🇳🇬


## v2.8 (25 Dec 2026)
Rebuilt from OCHAGWU World Weather resources/UI, Nigeria-only: 37 states/FCT and all 774 LGAs, fresh GPS nearest-LGA, tray hide/reopen, loading timeout with saved-forecast fallback. Built by Isaac Ochagwu Ijachi.
