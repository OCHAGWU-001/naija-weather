# Naija Weather 🌦️🇳🇬

Live weather for **every one of Nigeria's 774 local government areas (LGAs)** —
tap your state, then tap your LGA — with plain-language rain, heat and UV
advice before you head out. Different LGAs in the same state can have
different weather, so the forecast follows your exact LGA, not just the
state capital.

![Naija Weather UI preview](screenshot.png)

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
`builds/naija-weather-v2.6.apk` (v2.6, versionCode 8, targetSdk 36).

## Tests

```bash
node tests/test_core.js   # 44 tests: 774 LGAs, per-state counts, search,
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

## 🪟 Windows version (v2.6)

A real native Windows app — single `NaijaWeather.exe`, no install, just
double-click (Windows 10/11, 64-bit). All 774 LGAs in a dropdown, current
conditions (gusts, dew point, visibility, UV, air quality, moon phase) +
**Open-Meteo vs MET Norway two-source check** + 7-day forecast with rain
mm/gusts, remembers your LGA, auto-refreshes every 30 minutes. **Widget** button shrinks it to a small always-on-top desktop
widget; **Hide to tray** minimises it to the system tray (click the tray
icon to bring it back). Source in `windows/` (`main.c`, Win32 + WinINet);
rebuild with `windows/build-windows.sh` (zig cc cross-build from Linux)
or MinGW/MSVC on Windows. Note: the EXE is unsigned, so Windows SmartScreen
may ask once — choose "More info → Run anyway".

Built by **Isaac Ochagwu Ijachi** 🇳🇬

## 🏪 Google Play Store readiness (v2.6)

Built to Play standard; **not yet published** (no developer account action
taken). Status:

- **Package** `com.isaac.naijaweather`, versionName 2.6, versionCode 8,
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
