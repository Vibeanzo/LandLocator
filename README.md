# LandLocator

Type a western Canadian land description and get a pin you can navigate to.

- **LSD:** `01-30-050-01W4`
- **Quarter section:** `NE-14-047-22W3`
- **Section:** `14-047-22W3`
- Also accepts well identifiers like `100/01-30-050-01W4/00` and looser typing, such as `lsd 1 sec 30 twp 50 rge 1 w4`.

The app shows where the location sits in its township and section, draws its boundary on a satellite map, and hands off to Google Maps, Waze or any other maps app. You can save favourites with names and notes, look back at your history, and share a location as text with a Google Maps link. There are four themes: Plat, Night cab, Hi-vis and Prairie.

Every lookup works offline, because the survey data ships inside the app. Only the map imagery needs a signal.

## Use it in a browser

**https://vibeanzo.github.io/LandLocator/** works on any phone or computer. On a phone, use your browser's *Install app* or *Add to Home Screen* option (in the app, go to the palette button for steps). It then opens full-screen like an app, and after the first visit every lookup works without signal. Map tiles you've already viewed stay available offline for 30 days.

## Install on Android

Each push to `main` builds the Android app and publishes the website on GitHub. On your phone, open the repository's **Releases → Latest build** page, download `LandLocator.apk`, open it, and allow installing from your browser when Android asks.

## How accurate it is

| Area | Where the location comes from | Typical accuracy |
|---|---|---|
| Alberta (W4, W5, W6) | Alberta Township System v4.1 section boundaries (Government of Alberta) | Median 4 m from the official LSD centre; worst case in testing 21 m |
| Saskatchewan near oil and gas activity | Calculated survey grid, corrected township by township with public well locations | Median about 75 m; 90% within about 200 m |
| Saskatchewan, a few townships from wells | The same grid, using corrections interpolated from nearby townships | About 85 m median in leave-one-out tests |
| Remote areas with no wells nearby (far north, Manitoba side) | Calculated grid only | Shown as *approximate*. It can be off by 500 m or more |

An LSD is about 400 m on a side, so even the Saskatchewan figures land you inside the right LSD in most cases. The pin is the centre of the LSD, quarter or section. Always confirm access and ownership on site.

## Data sources

- **Alberta:** ATS v4.1 polygons, published by AltaLIS for the Government of Alberta under the Open Government Licence – Alberta.
- **Saskatchewan:** ISC's official SaskGrid isn't openly licensed, so it isn't used. Instead, the theoretical Dominion Land Survey grid is corrected with well surface locations from the Government of Saskatchewan Ministry of Energy and Resources public GIS service.
- **Credits required by the data licences:** Contains information licensed under the Open Government Licence – Alberta. Contains information licensed under the Government of Saskatchewan Standard Unrestricted Use Data Licence (Version 2.0). LandLocator isn't affiliated with or endorsed by either government.
- **Map imagery:** Esri World Imagery with roads and places (attribution shown on the map), and OpenStreetMap for the street view. For a public Play Store release, register for a free ArcGIS Location Platform key and add it to the tile requests (see `app/src/map.ts`).

## Project layout

```
app/                 the app (TypeScript, Vite, Leaflet, Capacitor)
  src/core/          parsing, grid maths, Alberta lookup, Saskatchewan calibration, map links
  src/               screens, storage, phone features
  public/data/       ab-grid.llg (2.4 MB) and sk-calibration.json, built by tools/
  android/           native Android project (Capacitor)
  test/              unit tests (run with `npm test`)
tools/               Python scripts that download the source data and build public/data
```

## Develop

```
cd app
npm install
npm run dev          # open in a browser
npm test             # unit tests
npm run android:sync # build and copy into the Android project (Capacitor needs Node 24+)
```

To build an APK on your own machine, install Android Studio, then run `./gradlew assembleDebug` in `app/android`.

**iOS later:** run `npx cap add ios` on a Mac with Xcode. The app's code already uses Apple Maps for "Other app" on iPhone.

## Rebuild the survey data

```
cd tools
python3 fetch_ab_sections.py /tmp/ab                       # ~252k Alberta sections
python3 fetch_ab_irregular.py /tmp/ab /tmp/irregular.jsonl  # LSDs of partial sections
python3 fetch_sk_wells.py /tmp/sk_wells.jsonl               # Saskatchewan well locations
python3 build_data.py /tmp/ab /tmp/irregular.jsonl /tmp/sk_wells.jsonl ../app/public/data
python3 validate_ab_bilinear.py /tmp/ab 30                  # spot-check against official LSDs
```
