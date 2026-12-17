# Calorie Tracker (Phase 1)

A simple personal calorie tracker you can install on your phone. Plain HTML/CSS/JS, no build step, no accounts, no server. Everything is saved on your device.

## Run it locally

1. Open a terminal in this folder.
2. Start a tiny web server:
   ```
   python3 -m http.server 8000
   ```
3. Open <http://localhost:8000> in Chrome.
4. Tap ⚙️ → paste your USDA API key → set your goal → Save.

(Opening `index.html` by double-clicking won't work: browsers only allow service workers and modules over `http://`.)

Get a free key at <https://fdc.nal.usda.gov/api-key-signup>.

## Put it online for free (GitHub Pages)

1. Create a free account at github.com and make a **new public repository** (e.g. `calorie-tracker`). Public is fine: your API key is never in the code.
2. Upload every file in this folder to it (keep the folders), or with git:
   ```
   git init && git add . && git commit -m "Calorie tracker"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/calorie-tracker.git
   git push -u origin main
   ```
3. In the repo: **Settings → Pages → Build and deployment → Source: "Deploy from a branch"**, branch `main`, folder `/ (root)`, Save.
4. After about a minute your app is live at `https://YOUR-NAME.github.io/calorie-tracker/`.

## Install on your phone

- **Android (Chrome):** open your URL → ⋮ menu → **Install app** / **Add to Home screen**.
- **iPhone (Safari):** open your URL → Share button → **Add to Home Screen**.
- **Computer (Chrome):** click the install icon at the right end of the address bar.

Enter your API key again in Settings on each device (the key and the log are stored per device).

## Updating the app later

If you change any file, bump `CACHE = 'calorie-tracker-v1'` in `sw.js` (to `v2`, `v3`…). Otherwise phones keep showing the old saved copy.

## Files

| File | What it does |
|---|---|
| `index.html` | The four screens: Today, Search, Serving, Settings |
| `css/styles.css` | Look and feel |
| `js/app.js` | Buttons and screens |
| `js/api.js` | USDA search |
| `js/nutrition.js` | Calorie math (USDA gives kcal per 100 g) |
| `js/storage.js` | Saving to the device (localStorage) |
| `sw.js` | Offline support |
| `manifest.webmanifest` | Makes it installable |
