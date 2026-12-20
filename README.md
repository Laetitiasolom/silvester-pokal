# SILVESTER-POKAL · DAS FINALE 2026

A zero-dependency, static German-language "stadium app" for a private New Year's Eve party, paired with a big-screen scoreboard (`anzeigetafel.html`) for a laptop connected to a TV.

---

## 1. What This Is

- **Phone App (`index.html`)**: Guests open one link on their phone, walk through the stadium tunnel intro, pick their name, check the live countdowns, swipe/tap their digital stadium ticket (with gold-foil shimmer, rotating QR ring, referee whistle, confetti, and *"EINLASS GEWÄHRT"* stamp), enter their secret costume sport on their private *Spielerkarte* (with a *Rote Karte* easter egg for Golf/Fußball), view the *Startelf* lineup, check the *Spielplan*, and read the *Stadionverpflegung* menu & directions.
- **Big-Screen Scoreboard (`anzeigetafel.html`)**: Runs on a laptop plugged into the TV. Lets anyone enter game results in 2–3 taps, undo mistakes, toggle between the *Teams-Tabelle* and *Einzel-Tabelle*, and trigger the *Pokalsieger* finale. All scores stay in the laptop's `localStorage`.

---

## 2. How to Edit `data/config.js`

**`data/config.js` is the only file you need to edit** to customize the party. Look for `TODO:` comments inside it:

- **`event`**:
  - `title`, `subtitle`, `dateLabel`, `anpfiffLabel`: Displayed in headers, intro, and ticket.
  - `anpfiff` / `abpfiff`: ISO-8601 timestamps with explicit timezone offset (`+01:00` for winter time in `Europe/Berlin`). *Note: If you ever reuse this for a summer event, change `+01:00` to `+02:00`.*
  - `address` & `mapsQuery`: Shown on the ticket back and Info tab; `mapsQuery` powers the **"Route öffnen"** link.
  - `hosts`, `welcomeText`, `dressCode`, `infoText`: Copy shown in Lobby, Ticket back, and Info.
- **`guests`**: Array of 8 guests (`{ id, name, jerseyNumber, block, reihe, platz }`). Keep `id` values (`"g1"`, `"g2"`, …) stable once scores are entered.
- **`teams`**: Array of doubles teams (`{ id, name, memberIds: ["g1", "g2"] }`).
- **`games`**: Array of games (`{ id, name, icon, time, description, mode, status }`).
  - `mode`: `"doppel"` (uses `teams`) or `"einzel"` (uses `guests`).
  - `status`: `"anstehend"`, `"laeuft"`, or `"abgepfiffen"`.
- **`spielplanIntro`**: Short intro line above the schedule.
- **`menu`**: Array of `{ group, items: [...] }` courses for *Stadionverpflegung*.
- **`points` & `teamTableIncludesEinzel`**: Default `{ win: 3, draw: 1, loss: 0 }`. Set `teamTableIncludesEinzel: false` if solo games should not count toward the couple's team standings.
- **`bannedSports`**: Lowercase/umlaut-normalized terms that trigger the *Rote Karte* on `Spielerkarte`.
- **`auswechselspieler`**: Set to `null` to hide, or `{ name: "...", note: "..." }` to show a bonus bench slot on the *Aufstellung* page.

---

## 3. Run Locally & Test on Your Phone

Start a local web server from the `silvester-pokal` folder:

```bash
cd ~/Desktop/silvester-pokal
python3 -m http.server 8000
```

- **On your computer:** Open `http://localhost:8000` (phone app) or `http://localhost:8000/anzeigetafel.html` (scoreboard).
- **Scoring unit tests:** Open `http://localhost:8000/tests/scoring.test.html` in any browser to verify all scoring rules pass.
- **On your iPhone (same Wi-Fi):**
  1. Find your Mac's local IP (`ipconfig getifaddr en0` in Terminal).
  2. Open `http://<YOUR-MAC-IP>:8000` in Safari on your iPhone.

---

## 4. Deploy for Free

All paths are relative (`./...`), so the site works on both root domains and sub-paths (like `username.github.io/silvester-pokal/`).

### Option A: GitHub Pages (Recommended)
1. Create a new repository on GitHub (e.g. `silvester-pokal`).
2. Push this folder from Terminal:
   ```bash
   cd ~/Desktop/silvester-pokal
   git init
   git add .
   git commit -m "Initial Silvester-Pokal 2026"
   git branch -M main
   git remote add origin https://github.com/<YOUR-USER>/silvester-pokal.git
   git push -u origin main
   ```
3. On GitHub, go to **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
5. After ~1 minute, your site is live at `https://<YOUR-USER>.github.io/silvester-pokal/`.

### Option B: Netlify
1. Go to [app.netlify.com](https://app.netlify.com) and sign in (free).
2. Drag and drop the `silvester-pokal` folder onto the Netlify deploy area (or connect your GitHub repo for automatic deploys on push).
3. Under **Site configuration → Change site name**, pick a free `*.netlify.app` subdomain (e.g. `silvester-pokal-2026.netlify.app`).

---

## 5. Update Workflow (Before or On Party Day)

1. Edit `data/config.js` in VS Code and save.
2. Push the change:
   ```bash
   git add .
   git commit -m "Update menu and games"
   git push
   ```
3. Wait ~1 minute for GitHub Pages / Netlify to redeploy.
4. *Note on caching:* This project intentionally skips a Service Worker (`sw.js`) so guests cannot get trapped on an old `config.js`. If a guest still sees old text, ask them to pull down to refresh in Safari (or append `?v=2` to the link you send).

---

## 6. Using the Anzeigetafel on the Night

1. Open `anzeigetafel.html` on the laptop connected to the TV (use Chrome, Safari, or Edge) and click **Vollbild**.
2. **Enter scores:** Click **+ Ergebnis** next to any game → pick **Seite A** and **Seite B** → tap **`+` / `-`** (or **Sieg A / Unentschieden / Sieg B**) → click **Abpfiff & Speichern**.
3. **Mistake?** Click **Rückgängig** (keeps up to 20 undo steps).
4. **Switch tables:** Use **Teams-Tabelle** / **Einzel-Tabelle** at the top left.
5. **Finale:** Before midnight, click **🏆 Pokalsieger küren** → **Jetzt küren!** for the drum roll, trophy reveal, crowd roar, and confetti.
6. **Important:** Scores live **only in this browser's `localStorage`** (`silvesterpokal2026:scores`). **Do not clear browser data or switch browsers/profiles mid-party.** Redeploying code will *not* wipe scores. At the end of the night, click **Export** to save a JSON backup file.

---

## 7. Sending the Link to Guests (WhatsApp Template)

> 🏆 **SILVESTER-POKAL · DAS FINALE 2026**
>
> Euer digitales Stadion-Ticket für Silvester ist da!
> 👉 **https://\<DEIN-LINK\>**
>
> Kurz antippen, Namen auswählen und direkt eure Sportart für die geheime Spielerkarte eintragen (aber pssst: Golf & Fußball gibt's nicht – sonst droht die Rote Karte! 🟥).
>
> 💡 **Tipp fürs iPhone:** In Safari unten auf **Teilen → Zum Home-Bildschirm** tippen, dann habt ihr euer Ticket wie eine echte App direkt griffbereit.

---

## 8. Troubleshooting

- **No sound on iPhone:** Check the physical silent/mute switch on the side of the iPhone, make sure the app's top-right speaker icon isn't muted, and ensure you tapped **"Tippen zum Betreten"** or **"Einlass"** directly (iOS blocks audio until a user tap).
- **Ticket shimmer doesn't react to tilt:** On iPhone, tap **"Glanz aktivieren"** below the ticket and allow Motion & Orientation access. On desktop or if denied, a smooth automatic shimmer plays instead.
- **Scores disappeared on the TV laptop:** Make sure you are using the exact same browser, non-private window, and URL (`http://...` vs `https://...`) where you entered them. Use **Import** if you saved a JSON backup.
- **Guest sees an older version of `config.js`:** Pull down to refresh in Safari, or close and reopen the tab.
