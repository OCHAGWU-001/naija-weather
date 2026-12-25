#!/bin/bash
# Build single-file Windows EXE (Neutralinojs, resources embedded).
# The Windows app embeds the EXACT same index.html/style.css/app.js/
# weather-core.js as Android — one UI, one data parser, no native fork.
# (v2.6 shipped a separate plain Win32 UI whose hand-rolled JSON parser
# read the *_units blocks first and showed H/L/rain/UV/AQI as 0.)
set -euo pipefail
cd "$(dirname "$0")"
ROOT=".."
mkdir -p resources/icons ../builds
cp "$ROOT/index.html" "$ROOT/style.css" "$ROOT/app.js" "$ROOT/weather-core.js" \
   "$ROOT/landmarks.js" "$ROOT/nigeria-data.js" "$ROOT/desktop.js" resources/
# NOTE: resources/neutralino.js is the real client library (fetched by
# `neu update`); the repo-root neutralino.js is a no-op placeholder for
# browsers/Android and must NOT overwrite it.
cp "$ROOT/android/res/mipmap-xxxhdpi/ic_launcher.png" resources/icons/appIcon.png
cp "$ROOT/android/res/mipmap-xxxhdpi/ic_launcher.png" resources/icons/trayIcon.png
if [ ! -d node_modules ]; then npm install --no-audit --no-fund; fi
if [ ! -f bin/neutralino-win_x64.exe ] || [ ! -s resources/neutralino.js ]; then
  ./node_modules/.bin/neu update
fi
./node_modules/.bin/neu build --release --embed-resources
cp dist/NaijaWeather/NaijaWeather-win_x64.exe ../builds/NaijaWeather.exe
ls -lh ../builds/NaijaWeather.exe
