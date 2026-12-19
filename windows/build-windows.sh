#!/bin/bash
# Cross-build the Windows .exe from Linux with zig cc (mingw target).
# On Windows, MSVC/MinGW: gcc main.c -o NaijaWeather.exe -mwindows -lwininet -lshell32 -lgdi32 -luser32 -ladvapi32
set -euo pipefail
ZIG="${ZIG:-$HOME/workspace/tools/zigdl/zig-linux-x86_64-0.13.0/zig}"
cd "$(dirname "$0")"
"$ZIG" cc -target x86_64-windows-gnu -O2 -Wl,--subsystem,windows -o NaijaWeather.exe main.c -lwininet -lshell32 -lgdi32 -luser32 -ladvapi32
ls -lh NaijaWeather.exe
