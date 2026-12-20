# Naija Weather — Privacy Policy (draft for Play Store listing)

Last updated: 20 December 2026 · Developer: Isaac Ochagwu Ijachi

Naija Weather is a weather utility app for Nigeria's 774 local government
areas (LGAs). It has **no accounts, no ads, and no analytics or tracking
SDKs**. This policy explains the little data the app handles.

## What the app does NOT collect

- No name, email, phone number, or account details — there is no sign-in.
- No GPS or device location: the app has **no location permission**. You
  pick your state and LGA by hand.
- No contacts, photos, files, microphone, or camera access.
- No advertising ID, and nothing is sold or shared for advertising.

## What is sent over the network, and why

To show a forecast, the app sends the **coordinates of the LGA you
selected** (a public place, chosen by you — not your device's position)
to these free weather/data services over HTTPS:

- **Open-Meteo** (open-meteo.com) — forecast and air quality
- **MET Norway** (api.met.no) — independent second-source temperature check
- **Wikipedia / Wikimedia Commons** — landmark photos for places
- **USGS** (earthquake feed) and **GDACS** (storm/volcano feed) — only if
  you switch those alerts on

These services receive the request like any website visit (including your
IP address) under their own privacy policies. No personal identifiers are
added by the app.

## What stays on your device

Your selected LGA, favourite LGAs, °C/°F choice, notification settings and
the last forecast for offline viewing are stored **only on your device**
(app storage / browser local storage). Uninstalling the app (or clearing
site data for the web version) deletes them. Nothing is uploaded to a
server run by the developer — the developer operates no backend for this
app.

## Notifications

Notifications are **off by default** and opt-in per category (sunrise
summary, 9pm summary, extreme weather, earthquakes, storms/volcanoes).
Android asks for notification permission only when you enable them. You
can turn them off any time in the app or in Android settings.

## Permissions (Android)

- `INTERNET` — fetch forecasts and photos.
- `POST_NOTIFICATIONS` — only for the opt-in alerts above.
- `RECEIVE_BOOT_COMPLETED` — reschedule opt-in alerts after a reboot.

No other permissions are requested.

## Children

The app is a general-audience weather utility with no chat, no user
content, and no purchases.

## Changes and contact

If this policy changes, the updated version will be published with the app
listing and in this repository. Questions: via the GitHub repository
<https://github.com/OCHAGWU-001/naija-weather> (a public contact email will
be added to the Play Store listing before publication).

Built by **Isaac Ochagwu Ijachi** 🇳🇬
