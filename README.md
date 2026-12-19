# Naija Weather 🌦️🇳🇬

Live weather for **16 Nigerian cities** — Lagos, Abuja, Bauchi, Kano, Port
Harcourt, Ibadan, Enugu, Jos, Kaduna, Benin City, Maiduguri, Calabar, Ilorin,
Abeokuta, Warri and Sokoto — with plain-language rain, heat and UV advice
before you head out.

![Naija Weather UI preview](screenshot.png)

## Features

- **Current conditions** — temperature, feels-like, humidity, wind (speed +
  compass direction), pressure, UV index, sunrise/sunset
- **Next 24 hours** — hourly temperature, condition icon and rain chance
- **7-day forecast** — daily high/low with temperature range bars and rain chance
- **Advice engine** — umbrella, heat, UV, wind and thunderstorm tips in plain
  language (e.g. “High chance of rain today (70%) — pack an umbrella”)
- **Search** by city or state; **°C / °F** toggle, remembered on device
- **Day/night theme** follows the city's actual day/night state
- **Offline cache** — the last forecast for each city is kept on the device and
  shown (clearly labelled) when the network or API is unavailable

## Data

[Open-Meteo](https://open-meteo.com) — free, **no API key**, times in
Africa/Lagos (WAT). WMO weather codes are mapped to labels/icons in
`weather-core.js`, shared by the web UI, the Android app and the tests.

## Run it

Open `index.html` in any browser (needs internet for the first live fetch).

An Android build (WebView wrapper, same app, INTERNET permission) lives in
`android/`; build it with `android/build-apk.sh` (needs JDK 17 + Android SDK
build-tools 34). A ready APK is in `builds/naija-weather-v1.0.apk`.

## Tests

```bash
node tests/test_core.js   # 10 tests: cities, WMO codes, units, parsing, advice, search
```

## Roadmap

- Geocoding search for any Nigerian town (Open-Meteo geocoding API)
- Favourite cities + home-screen widget
- Rain alerts / notifications in the Android build
- Harmattan dust (air quality) indicator for northern cities

Built by **Isaac Ochagwu Ijachi** 🇳🇬 — part of the daily GitHub app builds
(Dec 2026): vanilla JS, shared core logic, Node tests, Android APK.
