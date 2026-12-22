// Naija Weather for Windows v2.6 — native Win32 app, single .exe, no install.
// Built by Isaac Ochagwu Ijachi. Weather: Open-Meteo (free, no key,
// CC BY 4.0) + MET Norway api.met.no second-source check (free, no key,
// CC BY 4.0) + Open-Meteo air quality.
// Features: all 774 Nigerian LGAs, current + 7-day forecast, two-source
// temperature check, desktop widget mode (small always-on-top window),
// system-tray minimise, auto-refresh every 30 minutes, remembers your LGA.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <wininet.h>
#include <shellapi.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <time.h>
#include "lgas.h"

#define ID_COMBO 101
#define ID_REFRESH 102
#define ID_WIDGET 103
#define ID_TRAYBTN 104
#define ID_LOCATION 105
#define WM_TRAY (WM_APP + 1)

static HWND hMain, hCombo, hText, hBig, hSub, hBtnR, hBtnW, hBtnT, hBtnL, hXmas;
static int xmasOn = 0; static HBRUSH xmasBannerBrush = NULL;
static int firstRun = 0;
static int sel = 0, widgetMode = 0;
static char curTemp[32] = "--", curPlace[160] = "Naija Weather", curCond[80] = "Loading...";
static NOTIFYICONDATAW nid;


// Christmas seasonal theme: Dec 1-27 only, auto-off Dec 28 (same date gate
// as christmasTheme in weather-core.js for web/Android). Decoration only --
// forecast fetching/display below is untouched. NULL = theme off.
static const WCHAR *christmasMessage(void) {
    time_t t = time(NULL);
    struct tm *lt = localtime(&t);
    if (!lt || lt->tm_mon != 11 || lt->tm_mday > 27) return NULL;
    static WCHAR msg[160];
    int day = lt->tm_mday;
    if (day < 24)
        swprintf(msg, 160, L"* %d days to Christmas - season's greetings from Isaac Ochagwu Ijachi! *", 25 - day);
    else if (day == 24)
        wcscpy(msg, L"* Christmas Eve - 1 day to Christmas! Season's greetings! *");
    else if (day == 25)
        wcscpy(msg, L"* Merry Christmas! Wishing you joy, peace and good weather today. *");
    else if (day == 26)
        wcscpy(msg, L"* Happy Boxing Day! Season's greetings to you and your family. *");
    else
        wcscpy(msg, L"* Season's greetings! Enjoy the festive season. *");
    return msg;
}

static const char *labelFor(int code) {
    if (code == 0) return "Clear sky";
    if (code <= 2) return "Partly cloudy";
    if (code == 3) return "Overcast";
    if (code == 45 || code == 48) return "Fog";
    if (code >= 51 && code <= 57) return "Drizzle";
    if (code >= 61 && code <= 67) return "Rain";
    if (code >= 71 && code <= 77) return "Snow";
    if (code >= 80 && code <= 82) return "Rain showers";
    if (code >= 95) return "Thunderstorm";
    return "Weather";
}
static double numAfter(const char *json, const char *key, double dflt) {
    const char *p = strstr(json, key);
    if (!p) return dflt;
    p = strchr(p, ':');
    return p ? atof(p + 1) : dflt;
}
// Parse up to n numbers from the JSON array following "key":[...]
static int arrAfter(const char *json, const char *key, double *out, int n) {
    const char *p = strstr(json, key);
    if (!p) return 0;
    p = strchr(p, '[');
    if (!p) return 0;
    p++;
    int i = 0;
    while (i < n && *p && *p != ']') {
        while (*p == ' ' || *p == ',') p++;
        if (*p == ']' || !*p) break;
        if (strncmp(p, "null", 4) == 0) { out[i++] = -999; p += 4; continue; }
        char *end; out[i++] = strtod(p, &end);
        if (end == p) break;
        p = end;
    }
    return i;
}
// Fetch a URL into buf (NUL-terminated). Returns byte length, 0 on failure.
// The User-Agent identifies the app, as MET Norway's terms require.
static size_t fetchUrl(const char *url, char *buf, size_t cap) {
    HINTERNET net = InternetOpenA(
        "NaijaWeather/2.6 (Windows; github.com/OCHAGWU-001/naija-weather)",
        INTERNET_OPEN_TYPE_PRECONFIG, NULL, NULL, 0);
    HINTERNET req = net ? InternetOpenUrlA(net, url, NULL, 0,
                        INTERNET_FLAG_RELOAD | INTERNET_FLAG_NO_CACHE_WRITE, 0) : NULL;
    size_t len = 0;
    if (req) {
        DWORD got;
        while (len < cap - 4096 && InternetReadFile(req, buf + len, 4096, &got) && got)
            len += got;
        InternetCloseHandle(req);
    }
    if (net) InternetCloseHandle(net);
    buf[len] = 0;
    return len;
}
// Moon phase estimate (synodic cycle from the 6 Jan 2000 new moon).
static const char *moonName(int *illumPct) {
    static const char *names[] = {"New moon", "Waxing crescent", "First quarter",
        "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter",
        "Waning crescent"};
    double age = fmod(((double)time(NULL) - 947182440.0) / 86400.0, 29.53058867);
    if (age < 0) age += 29.53058867;
    *illumPct = (int)((1 - cos(2 * 3.14159265358979 * age / 29.53058867)) / 2 * 100 + 0.5);
    return names[((int)(age / 29.53058867 * 8 + 0.5)) % 8];
}
static const char *aqiLabel(double aqi) {
    if (aqi <= 50) return "Good"; if (aqi <= 100) return "Moderate";
    if (aqi <= 150) return "Unhealthy for sensitive groups";
    if (aqi <= 200) return "Unhealthy"; if (aqi <= 300) return "Very unhealthy";
    return "Hazardous";
}
static void saveSel(void) {
    HKEY k;
    if (RegCreateKeyExA(HKEY_CURRENT_USER, "Software\\NaijaWeather", 0, NULL, 0,
                        KEY_SET_VALUE, NULL, &k, NULL) == ERROR_SUCCESS) {
        RegSetValueExA(k, "LgaIndex", 0, REG_DWORD, (BYTE *)&sel, sizeof(sel));
        RegCloseKey(k);
    }
}
static int loadSel(void) {
    HKEY k; DWORD v = 0, sz = sizeof(v), type = 0;
    if (RegOpenKeyExA(HKEY_CURRENT_USER, "Software\\NaijaWeather", 0,
                      KEY_QUERY_VALUE, &k) == ERROR_SUCCESS) {
        if (RegQueryValueExA(k, "LgaIndex", NULL, &type, (BYTE *)&v, &sz) == ERROR_SUCCESS)
            firstRun = 0; else firstRun = 1;
        RegCloseKey(k);
    } else firstRun = 1;
    // Default: Ikeja, Lagos
    if ((int)v >= LGA_COUNT) v = 0;
    if (v == 0) for (int i = 0; i < LGA_COUNT; i++)
        if (strcmp(LGAS[i].name, "Ikeja, Lagos") == 0) return i;
    return (int)v;
}

static DWORD WINAPI fetchThread(LPVOID arg) {
    (void)arg;
    char url[640];
    snprintf(url, sizeof(url),
        "https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f"
        "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,"
        "wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure"
        "&hourly=dew_point_2m,visibility,uv_index"
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,"
        "precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,"
        "wind_gusts_10m_max"
        "&timezone=Africa%%2FLagos&forecast_days=7",
        LGAS[sel].lat, LGAS[sel].lon);
    char *buf = malloc(1 << 18);
    size_t len = fetchUrl(url, buf, 1 << 18);
    // Second source (MET Norway) + air quality: independent, optional.
    // If either fails the app keeps working on Open-Meteo alone.
    char metUrl[256], airUrl[320];
    snprintf(metUrl, sizeof(metUrl),
        "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=%.4f&lon=%.4f",
        LGAS[sel].lat, LGAS[sel].lon);
    snprintf(airUrl, sizeof(airUrl),
        "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=%.4f"
        "&longitude=%.4f&current=pm10,pm2_5,dust,us_aqi&timezone=Africa%%2FLagos",
        LGAS[sel].lat, LGAS[sel].lon);
    char *metBuf = malloc(1 << 18), *airBuf = malloc(1 << 15);
    size_t metLen = fetchUrl(metUrl, metBuf, 1 << 18);
    size_t airLen = fetchUrl(airUrl, airBuf, 1 << 15);

    char out[8192];
    if (len < 50 || !strstr(buf, "\"current\"")) {
        snprintf(out, sizeof(out),
            "Could not reach the weather service.\r\nCheck your internet connection and tap Refresh.\r\n\r\n"
            "Naija Weather - built by Isaac Ochagwu Ijachi");
        snprintf(curCond, sizeof(curCond), "Offline - tap Refresh");
    } else {
        const char *cur = strstr(buf, "\"current\"");
        double temp = numAfter(cur, "\"temperature_2m\"", 0);
        double feels = numAfter(cur, "\"apparent_temperature\"", temp);
        double hum = numAfter(cur, "\"relative_humidity_2m\"", 0);
        double wind = numAfter(cur, "\"wind_speed_10m\"", 0);
        double gust = numAfter(cur, "\"wind_gusts_10m\"", -999);
        double pres = numAfter(cur, "\"surface_pressure\"", 0);
        int code = (int)numAfter(cur, "\"weather_code\"", 0);
        double mx[7], mn[7], rain[7], dc[7], uv[7], rainMm[7], gustMax[7];
        arrAfter(buf, "\"temperature_2m_max\"", mx, 7);
        arrAfter(buf, "\"temperature_2m_min\"", mn, 7);
        arrAfter(buf, "\"precipitation_probability_max\"", rain, 7);
        arrAfter(buf, "\"precipitation_sum\"", rainMm, 7);
        arrAfter(buf, "\"weather_code\":[", dc, 7);
        arrAfter(buf, "\"uv_index_max\"", uv, 7);
        arrAfter(buf, "\"wind_gusts_10m_max\"", gustMax, 7);
        // Dew point / visibility / UV are hourly: take the current WAT hour.
        time_t nowT = time(NULL) + 3600; // WAT = UTC+1
        int watHour = gmtime(&nowT)->tm_hour;
        double dew[24], vis[24], uvH[24];
        int nDew = arrAfter(buf, "\"dew_point_2m\"", dew, 24);
        int nVis = arrAfter(buf, "\"visibility\"", vis, 24);
        int nUv = arrAfter(buf, "\"uv_index\":[", uvH, 24);
        // MET Norway: first timeseries entry is the current hour (UTC).
        double metTemp = -999; char metTime[32] = "";
        if (metLen > 50) {
            const char *ts = strstr(metBuf, "\"timeseries\"");
            if (ts) {
                metTemp = numAfter(ts, "\"air_temperature\"", -999);
                const char *tp = strstr(ts, "\"time\":\"");
                if (tp) snprintf(metTime, sizeof(metTime), "%.16s", tp + 8);
            }
        }
        double aqi = -999, pm25 = -999;
        if (airLen > 50 && strstr(airBuf, "\"us_aqi\"")) {
            aqi = numAfter(airBuf, "\"us_aqi\"", -999);
            pm25 = numAfter(airBuf, "\"pm2_5\"", -999);
        }
        int moonIllum; const char *moon = moonName(&moonIllum);
        snprintf(curTemp, sizeof(curTemp), "%.0f\xC2\xB0""C", temp);
        snprintf(curPlace, sizeof(curPlace), "%s LGA", LGAS[sel].name);
        snprintf(curCond, sizeof(curCond), "%s - H %.0f\xC2\xB0  L %.0f\xC2\xB0  Rain %.0f%%",
                 labelFor(code), mx[0], mn[0], rain[0] < -100 ? 0 : rain[0]);
        int o = snprintf(out, sizeof(out),
            "%s LGA\r\n\r\n%.0f\xC2\xB0""C  %s (feels like %.0f\xC2\xB0""C)\r\n"
            "Today: H %.0f\xC2\xB0  L %.0f\xC2\xB0  Rain chance %.0f%% (%.1f mm)  UV max %.1f\r\n"
            "Humidity %.0f%%   Wind %.0f km/h (gusts %.0f)   Pressure %.0f hPa\r\n",
            LGAS[sel].name, temp, labelFor(code), feels, mx[0], mn[0],
            rain[0] < -100 ? 0 : rain[0], rainMm[0] < -100 ? 0 : rainMm[0],
            uv[0], hum, wind, gust < -100 ? wind : gust, pres);
        if (nDew > watHour && nVis > watHour && nUv > watHour)
            o += snprintf(out + o, sizeof(out) - o,
                "Dew point %.0f\xC2\xB0""C   Visibility %.1f km   UV now %.1f\r\n",
                dew[watHour], vis[watHour] / 1000.0, uvH[watHour]);
        if (aqi > -100)
            o += snprintf(out + o, sizeof(out) - o,
                "Air quality: US AQI %.0f (%s)\r\n", aqi, aqiLabel(aqi));
        if (pm25 > -100)
            o += snprintf(out + o, sizeof(out) - o, "PM2.5 %.0f ug/m3\r\n", pm25);
        o += snprintf(out + o, sizeof(out) - o,
            "Moon: %s, %d%% lit (estimate)\r\n\r\n"
            "Two-source temperature check:\r\n"
            "  Open-Meteo: %.1f\xC2\xB0""C\r\n",
            moon, moonIllum, temp);
        if (metTemp > -100)
            o += snprintf(out + o, sizeof(out) - o,
                "  MET Norway: %.1f\xC2\xB0""C (for %s UTC)\r\n"
                "  Difference: %+.1f\xC2\xB0""C (MET Norway minus Open-Meteo)\r\n"
                "  Average of both sources: %.1f\xC2\xB0""C\r\n",
                metTemp, metTime, metTemp - temp, (temp + metTemp) / 2);
        else
            o += snprintf(out + o, sizeof(out) - o,
                "  MET Norway: second source unavailable - showing Open-Meteo only\r\n");
        o += snprintf(out + o, sizeof(out) - o, "\r\n7-day forecast:\r\n");
        static const char *days[] = {"Today   ", "Tomorrow", "Day 3   ", "Day 4   ",
                                     "Day 5   ", "Day 6   ", "Day 7   "};
        for (int i = 0; i < 7; i++)
            o += snprintf(out + o, sizeof(out) - o,
                          "  %s  H %.0f\xC2\xB0  L %.0f\xC2\xB0  %-15s Rain %.0f%% %.1fmm Gusts %.0f\r\n",
                          days[i], mx[i], mn[i], labelFor((int)dc[i]),
                          rain[i] < -100 ? 0 : rain[i],
                          rainMm[i] < -100 ? 0 : rainMm[i],
                          gustMax[i] < -100 ? 0 : gustMax[i]);
        snprintf(out + o, sizeof(out) - o,
            "\r\nData: Open-Meteo + weather data from MET Norway (both free, CC BY 4.0)\r\n"
            "Times in Africa/Lagos (WAT) unless marked UTC.\r\n"
            "Widget button = small always-on-top desktop widget. Tray button hides to system tray.\r\n"
            "Welcome to Naija Weather - enjoy your day, and always check your weather before you step out!\r\nWith love, Isaac Ochagwu Ijachi");
    }
    // UTF-8 -> wide for the controls
    WCHAR wout[8192], wbig[256], wsub[512];
    MultiByteToWideChar(CP_UTF8, 0, out, -1, wout, 8192);
    char big[256]; snprintf(big, sizeof(big), "%s  %s", curTemp, curPlace);
    MultiByteToWideChar(CP_UTF8, 0, big, -1, wbig, 256);
    MultiByteToWideChar(CP_UTF8, 0, curCond, -1, wsub, 512);
    SetWindowTextW(hText, wout);
    SetWindowTextW(hBig, wbig);
    SetWindowTextW(hSub, wsub);
    free(buf); free(metBuf); free(airBuf);
    return 0;
}
static void refresh(void) { CreateThread(NULL, 0, fetchThread, NULL, 0, NULL); }
// Location: most laptops have no GPS chip, so with the user's permission we
// use approximate IP-based location to pick the nearest LGA automatically.
static DWORD WINAPI locateThread(LPVOID arg) {
    (void)arg;
    char *buf = malloc(1 << 15);
    size_t len = fetchUrl("https://ipwho.is/", buf, 1 << 15);
    double lat = numAfter(buf, "\"latitude\"", 999), lon = numAfter(buf, "\"longitude\"", 999);
    if (len > 20 && lat < 90 && lon < 180) {
        int best = sel; double bestD = 1e18;
        for (int i = 0; i < LGA_COUNT; i++) {
            double dlat = LGAS[i].lat - lat, dlon = LGAS[i].lon - lon;
            double d = dlat * dlat + dlon * dlon;
            if (d < bestD) { bestD = d; best = i; }
        }
        sel = best; saveSel();
        SendMessage(hCombo, CB_SETCURSEL, sel, 0);
        refresh();
    } else {
        MessageBoxW(hMain, L"Could not find your location automatically. Please select your LGA from the list at the top.",
                    L"Naija Weather - select your location", MB_OK | MB_ICONINFORMATION);
        SetFocus(hCombo);
    }
    free(buf);
    return 0;
}
static void askLocation(void) {
    int r = MessageBoxW(hMain,
        L"Welcome to Naija Weather! We are so glad you are here. Enjoy your day, and always check your weather before you step out - rain or sunshine, we have got you covered!\n\nAllow location access and we will automatically show the weather where you are - no need to search.\n\nMost laptops have no GPS, so this uses your approximate internet location only to find your nearest LGA.\n\nDeveloped by Isaac Ochagwu Ijachi.\n\nAllow location access?",
        L"Welcome to Naija Weather", MB_YESNO | MB_ICONQUESTION);
    if (r == IDYES) CreateThread(NULL, 0, locateThread, NULL, 0, NULL);
    else {
        MessageBoxW(hMain, L"No problem - please select your LGA from the list at the top.",
                    L"Naija Weather - select your location", MB_OK | MB_ICONINFORMATION);
        SetFocus(hCombo); refresh();
    }
}

static void setWidget(int on) {
    widgetMode = on;
    int show = on ? SW_HIDE : SW_SHOW;
    ShowWindow(hCombo, show); ShowWindow(hText, show);
    ShowWindow(hBtnT, show);
    if (hXmas) ShowWindow(hXmas, show);
    MoveWindow(hBig, 16, on ? 58 : 58 + (xmasOn ? 36 : 0), 300, 48, TRUE);
    MoveWindow(hSub, 16, on ? 112 : 112 + (xmasOn ? 36 : 0), 300, 40, TRUE);
    ShowWindow(hBig, on ? SW_SHOW : SW_HIDE);
    ShowWindow(hSub, on ? SW_SHOW : SW_HIDE);
    SetWindowTextW(hBtnW, on ? L"Full app" : L"Widget");
    SetWindowPos(hMain, on ? HWND_TOPMOST : HWND_NOTOPMOST, 0, 0,
                 on ? 340 : 560, on ? 210 : 640 + (xmasOn ? 36 : 0), SWP_NOMOVE);
}

static LRESULT CALLBACK WndProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_CTLCOLORSTATIC:
        if ((HWND)lp == hXmas && xmasBannerBrush) {
            SetTextColor((HDC)wp, RGB(255, 248, 231));
            SetBkColor((HDC)wp, RGB(185, 28, 28));
            return (LRESULT)xmasBannerBrush;
        }
        return DefWindowProcW(h, msg, wp, lp);
    case WM_COMMAND:
        if (LOWORD(wp) == ID_COMBO && HIWORD(wp) == CBN_SELCHANGE) {
            sel = (int)SendMessage(hCombo, CB_GETCURSEL, 0, 0);
            if (sel < 0) sel = 0;
            saveSel(); refresh();
        } else if (LOWORD(wp) == ID_REFRESH) refresh();
        else if (LOWORD(wp) == ID_WIDGET) setWidget(!widgetMode);
        else if (LOWORD(wp) == ID_TRAYBTN) ShowWindow(h, SW_HIDE);
        else if (LOWORD(wp) == ID_LOCATION) askLocation();
        return 0;
    case WM_TRAY:
        if (LOWORD(lp) == WM_LBUTTONUP || LOWORD(lp) == WM_LBUTTONDBLCLK) {
            ShowWindow(h, SW_SHOW); SetForegroundWindow(h);
        }
        return 0;
    case WM_TIMER: refresh(); return 0;
    case WM_DESTROY:
        Shell_NotifyIconW(NIM_DELETE, &nid);
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}

int WINAPI WinMain(HINSTANCE inst, HINSTANCE prev, LPSTR cmd, int show) {
    (void)prev; (void)cmd;
    const WCHAR *xmsg = christmasMessage();
    xmasOn = xmsg != NULL;
    int yOff = xmasOn ? 36 : 0;
    if (xmasOn) xmasBannerBrush = CreateSolidBrush(RGB(185, 28, 28));
    WNDCLASSW wc = {0};
    wc.lpfnWndProc = WndProc; wc.hInstance = inst;
    wc.hCursor = LoadCursor(NULL, IDC_ARROW);
    wc.hbrBackground = xmasOn ? CreateSolidBrush(RGB(11, 61, 46))
                              : (HBRUSH)(COLOR_WINDOW + 1);
    wc.lpszClassName = L"NaijaWeatherWin";
    wc.hIcon = LoadIcon(NULL, IDI_APPLICATION);
    RegisterClassW(&wc);
    hMain = CreateWindowW(wc.lpszClassName, L"Naija Weather - all 774 LGAs",
        WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, 560, 640 + yOff,
        NULL, NULL, inst, NULL);
    HFONT font = CreateFontW(-17, 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET,
        0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
    HFONT big = CreateFontW(-34, 0, 0, 0, FW_BOLD, 0, 0, 0, DEFAULT_CHARSET,
        0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
    if (xmasOn)
        hXmas = CreateWindowW(L"STATIC", xmsg,
            WS_CHILD | WS_VISIBLE | SS_CENTER | SS_CENTERIMAGE,
            0, 0, 560, 36, hMain, NULL, inst, NULL);
    hCombo = CreateWindowW(L"COMBOBOX", NULL, WS_CHILD | WS_VISIBLE | CBS_DROPDOWNLIST | WS_VSCROLL,
        14, 14 + yOff, 320, 420, hMain, (HMENU)ID_COMBO, inst, NULL);
    hBtnR = CreateWindowW(L"BUTTON", L"Refresh", WS_CHILD | WS_VISIBLE,
        344, 14 + yOff, 86, 30, hMain, (HMENU)ID_REFRESH, inst, NULL);
    hBtnW = CreateWindowW(L"BUTTON", L"Widget", WS_CHILD | WS_VISIBLE,
        438, 14 + yOff, 86, 30, hMain, (HMENU)ID_WIDGET, inst, NULL);
    hBtnT = CreateWindowW(L"BUTTON", L"Hide to tray", WS_CHILD | WS_VISIBLE,
        14, 52 + yOff, 120, 28, hMain, (HMENU)ID_TRAYBTN, inst, NULL);
    hBtnL = CreateWindowW(L"BUTTON", L"My location", WS_CHILD | WS_VISIBLE,
        142, 52 + yOff, 130, 28, hMain, (HMENU)ID_LOCATION, inst, NULL);
    hText = CreateWindowW(L"EDIT", L"Loading weather...", WS_CHILD | WS_VISIBLE |
        ES_MULTILINE | ES_READONLY | WS_VSCROLL | WS_BORDER,
        14, 90 + yOff, 512, 490, hMain, NULL, inst, NULL);
    hBig = CreateWindowW(L"STATIC", L"--", WS_CHILD, 16, 58 + yOff, 300, 48, hMain, NULL, inst, NULL);
    hSub = CreateWindowW(L"STATIC", L"", WS_CHILD, 16, 112 + yOff, 300, 40, hMain, NULL, inst, NULL);
    HWND all[] = {hCombo, hBtnR, hBtnW, hBtnT, hBtnL, hText, hSub, hXmas};
    for (int i = 0; i < 8; i++) if (all[i]) SendMessage(all[i], WM_SETFONT, (WPARAM)font, TRUE);
    SendMessage(hBig, WM_SETFONT, (WPARAM)big, TRUE);
    for (int i = 0; i < LGA_COUNT; i++) {
        WCHAR w[200];
        MultiByteToWideChar(CP_UTF8, 0, LGAS[i].name, -1, w, 200);
        SendMessageW(hCombo, CB_ADDSTRING, 0, (LPARAM)w);
    }
    sel = loadSel();
    SendMessage(hCombo, CB_SETCURSEL, sel, 0);
    memset(&nid, 0, sizeof(nid));
    nid.cbSize = sizeof(nid); nid.hWnd = hMain; nid.uID = 1;
    nid.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
    nid.uCallbackMessage = WM_TRAY;
    nid.hIcon = LoadIcon(NULL, IDI_APPLICATION);
    wcscpy(nid.szTip, L"Naija Weather - click to open");
    Shell_NotifyIconW(NIM_ADD, &nid);
    SetTimer(hMain, 1, 30 * 60 * 1000, NULL); // auto-refresh 30 min
    ShowWindow(hMain, show);
    if (firstRun) askLocation(); else refresh();
    MSG m;
    while (GetMessage(&m, NULL, 0, 0)) { TranslateMessage(&m); DispatchMessage(&m); }
    return 0;
}
