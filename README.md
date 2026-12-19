# Naija Weather 🌦️🇳🇬

Live weather for **every one of Nigeria's 774 local government areas (LGAs)** —
tap your state, then tap your LGA — with plain-language rain, heat and UV
advice before you head out. Different LGAs in the same state can have
different weather, so the forecast follows your exact LGA, not just the
state capital.

![Naija Weather UI preview](screenshot.png)

## Features

- **All 774 LGAs** — 36 states + FCT, grouped by state (Lagos 20, Kano 44,
  FCT 6…), plus search across every LGA/state. The LGA list is bundled, so
  picking your area works offline.
- **Current conditions** — temperature, feels-like, humidity, wind (speed +
  compass direction), pressure, UV index, sunrise/sunset
- **Next 24 hours** — hourly temperature, condition icon and rain chance
- **7-day forecast** — daily high/low with temperature range bars and rain chance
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
  API key**, times in Africa/Lagos (WAT)
- Earthquakes: [USGS](https://earthquake.usgs.gov/earthquakes/feed/) GeoJSON feed
- Storms/volcanoes: [GDACS](https://www.gdacs.org) RSS feed
- LGA names/coordinates: [temikeezy/nigeria-geojson-data](https://github.com/temikeezy/nigeria-geojson-data)
  (MIT). Each LGA's forecast point is the median of its ward coordinates in
  that dataset — close to the LGA centre, not a surveyed HQ point.

## Run it

Open `index.html` in any browser (needs internet for the first live fetch).

An Android build (WebView + native alert engine, INTERNET + notification
permissions) lives in `android/`; build it with `android/build-apk.sh`
(needs JDK 17 + Android SDK build-tools 34). A ready APK is in
`builds/naija-weather-v2.3.apk` (v2.3).

## Tests

```bash
node tests/test_core.js   # 27 tests: 774 LGAs, per-state counts, search,
                          # parsing, advice, alert thresholds, night summary, USGS/GDACS relevance
```

## Roadmap

- Favourite LGAs + home-screen widget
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

## 🪟 Windows version (v2.3)

A real native Windows app — single `NaijaWeather.exe`, no install, just
double-click (Windows 10/11, 64-bit). All 774 LGAs in a dropdown, current
conditions + 7-day forecast, remembers your LGA, auto-refreshes every
30 minutes. **Widget** button shrinks it to a small always-on-top desktop
widget; **Hide to tray** minimises it to the system tray (click the tray
icon to bring it back). Source in `windows/` (`main.c`, Win32 + WinINet);
rebuild with `windows/build-windows.sh` (zig cc cross-build from Linux)
or MinGW/MSVC on Windows. Note: the EXE is unsigned, so Windows SmartScreen
may ask once — choose "More info → Run anyway".

Built by **Isaac Ochagwu Ijachi** 🇳🇬
