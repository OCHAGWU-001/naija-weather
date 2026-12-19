// Naija Weather for Windows — native Win32 app, single .exe, no install.
// Built by Isaac Ochagwu Ijachi. Weather: Open-Meteo (free, no key).
// Features: all 774 Nigerian LGAs, current + 7-day forecast, desktop
// widget mode (small always-on-top window), system-tray minimise,
// auto-refresh every 30 minutes, remembers your LGA.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <wininet.h>
#include <shellapi.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include "lgas.h"

#define ID_COMBO 101
#define ID_REFRESH 102
#define ID_WIDGET 103
#define ID_TRAYBTN 104
#define WM_TRAY (WM_APP + 1)

static HWND hMain, hCombo, hText, hBig, hSub, hBtnR, hBtnW, hBtnT;
static int sel = 0, widgetMode = 0;
static char curTemp[32] = "--", curPlace[160] = "Naija Weather", curCond[80] = "Loading...";
static NOTIFYICONDATAW nid;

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
        RegQueryValueExA(k, "LgaIndex", NULL, &type, (BYTE *)&v, &sz);
        RegCloseKey(k);
    }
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
        "wind_speed_10m,wind_direction_10m,surface_pressure"
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,"
        "precipitation_probability_max,sunrise,sunset,uv_index_max"
        "&timezone=Africa%%2FLagos&forecast_days=7",
        LGAS[sel].lat, LGAS[sel].lon);
    char *buf = malloc(1 << 18); size_t len = 0;
    HINTERNET net = InternetOpenA("NaijaWeather/2.3 (Windows)", INTERNET_OPEN_TYPE_PRECONFIG, NULL, NULL, 0);
    HINTERNET req = net ? InternetOpenUrlA(net, url, NULL, 0,
                        INTERNET_FLAG_RELOAD | INTERNET_FLAG_NO_CACHE_WRITE, 0) : NULL;
    if (req) {
        DWORD got;
        while (len < (1 << 18) - 4096 && InternetReadFile(req, buf + len, 4096, &got) && got)
            len += got;
        InternetCloseHandle(req);
    }
    if (net) InternetCloseHandle(net);
    buf[len] = 0;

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
        double pres = numAfter(cur, "\"surface_pressure\"", 0);
        int code = (int)numAfter(cur, "\"weather_code\"", 0);
        double mx[7], mn[7], rain[7], dc[7], uv[7];
        arrAfter(buf, "\"temperature_2m_max\"", mx, 7);
        arrAfter(buf, "\"temperature_2m_min\"", mn, 7);
        arrAfter(buf, "\"precipitation_probability_max\"", rain, 7);
        arrAfter(buf, "\"weather_code\":[", dc, 7);
        arrAfter(buf, "\"uv_index_max\"", uv, 7);
        snprintf(curTemp, sizeof(curTemp), "%.0f\xC2\xB0""C", temp);
        snprintf(curPlace, sizeof(curPlace), "%s LGA", LGAS[sel].name);
        snprintf(curCond, sizeof(curCond), "%s - H %.0f\xC2\xB0  L %.0f\xC2\xB0  Rain %.0f%%",
                 labelFor(code), mx[0], mn[0], rain[0] < -100 ? 0 : rain[0]);
        int o = snprintf(out, sizeof(out),
            "%s LGA\r\n\r\n%.0f\xC2\xB0""C  %s (feels like %.0f\xC2\xB0""C)\r\n"
            "Today: H %.0f\xC2\xB0  L %.0f\xC2\xB0  Rain chance %.0f%%  UV max %.1f\r\n"
            "Humidity %.0f%%   Wind %.0f km/h   Pressure %.0f hPa\r\n\r\n7-day forecast:\r\n",
            LGAS[sel].name, temp, labelFor(code), feels, mx[0], mn[0],
            rain[0] < -100 ? 0 : rain[0], uv[0], hum, wind, pres);
        static const char *days[] = {"Today   ", "Tomorrow", "Day 3   ", "Day 4   ",
                                     "Day 5   ", "Day 6   ", "Day 7   "};
        for (int i = 0; i < 7; i++)
            o += snprintf(out + o, sizeof(out) - o, "  %s  H %.0f\xC2\xB0  L %.0f\xC2\xB0  %-15s Rain %.0f%%\r\n",
                          days[i], mx[i], mn[i], labelFor((int)dc[i]),
                          rain[i] < -100 ? 0 : rain[i]);
        snprintf(out + o, sizeof(out) - o,
            "\r\nData: Open-Meteo (free) - times in Africa/Lagos (WAT)\r\n"
            "Widget button = small always-on-top desktop widget. Tray button hides to system tray.\r\n"
            "Built by Isaac Ochagwu Ijachi");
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
    free(buf);
    return 0;
}
static void refresh(void) { CreateThread(NULL, 0, fetchThread, NULL, 0, NULL); }

static void setWidget(int on) {
    widgetMode = on;
    int show = on ? SW_HIDE : SW_SHOW;
    ShowWindow(hCombo, show); ShowWindow(hText, show);
    ShowWindow(hBtnT, show);
    ShowWindow(hBig, on ? SW_SHOW : SW_HIDE);
    ShowWindow(hSub, on ? SW_SHOW : SW_HIDE);
    SetWindowTextW(hBtnW, on ? L"Full app" : L"Widget");
    SetWindowPos(hMain, on ? HWND_TOPMOST : HWND_NOTOPMOST, 0, 0,
                 on ? 340 : 560, on ? 210 : 640, SWP_NOMOVE);
}

static LRESULT CALLBACK WndProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_COMMAND:
        if (LOWORD(wp) == ID_COMBO && HIWORD(wp) == CBN_SELCHANGE) {
            sel = (int)SendMessage(hCombo, CB_GETCURSEL, 0, 0);
            if (sel < 0) sel = 0;
            saveSel(); refresh();
        } else if (LOWORD(wp) == ID_REFRESH) refresh();
        else if (LOWORD(wp) == ID_WIDGET) setWidget(!widgetMode);
        else if (LOWORD(wp) == ID_TRAYBTN) ShowWindow(h, SW_HIDE);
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
    WNDCLASSW wc = {0};
    wc.lpfnWndProc = WndProc; wc.hInstance = inst;
    wc.hCursor = LoadCursor(NULL, IDC_ARROW);
    wc.hbrBackground = (HBRUSH)(COLOR_WINDOW + 1);
    wc.lpszClassName = L"NaijaWeatherWin";
    wc.hIcon = LoadIcon(NULL, IDI_APPLICATION);
    RegisterClassW(&wc);
    hMain = CreateWindowW(wc.lpszClassName, L"Naija Weather - all 774 LGAs",
        WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, 560, 640,
        NULL, NULL, inst, NULL);
    HFONT font = CreateFontW(-17, 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET,
        0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
    HFONT big = CreateFontW(-34, 0, 0, 0, FW_BOLD, 0, 0, 0, DEFAULT_CHARSET,
        0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
    hCombo = CreateWindowW(L"COMBOBOX", NULL, WS_CHILD | WS_VISIBLE | CBS_DROPDOWNLIST | WS_VSCROLL,
        14, 14, 320, 420, hMain, (HMENU)ID_COMBO, inst, NULL);
    hBtnR = CreateWindowW(L"BUTTON", L"Refresh", WS_CHILD | WS_VISIBLE,
        344, 14, 86, 30, hMain, (HMENU)ID_REFRESH, inst, NULL);
    hBtnW = CreateWindowW(L"BUTTON", L"Widget", WS_CHILD | WS_VISIBLE,
        438, 14, 86, 30, hMain, (HMENU)ID_WIDGET, inst, NULL);
    hBtnT = CreateWindowW(L"BUTTON", L"Hide to tray", WS_CHILD | WS_VISIBLE,
        14, 52, 120, 28, hMain, (HMENU)ID_TRAYBTN, inst, NULL);
    hText = CreateWindowW(L"EDIT", L"Loading weather...", WS_CHILD | WS_VISIBLE |
        ES_MULTILINE | ES_READONLY | WS_VSCROLL | WS_BORDER,
        14, 90, 512, 490, hMain, NULL, inst, NULL);
    hBig = CreateWindowW(L"STATIC", L"--", WS_CHILD, 16, 58, 300, 48, hMain, NULL, inst, NULL);
    hSub = CreateWindowW(L"STATIC", L"", WS_CHILD, 16, 112, 300, 40, hMain, NULL, inst, NULL);
    HWND all[] = {hCombo, hBtnR, hBtnW, hBtnT, hText, hSub};
    for (int i = 0; i < 6; i++) SendMessage(all[i], WM_SETFONT, (WPARAM)font, TRUE);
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
    refresh();
    MSG m;
    while (GetMessage(&m, NULL, 0, 0)) { TranslateMessage(&m); DispatchMessage(&m); }
    return 0;
}
