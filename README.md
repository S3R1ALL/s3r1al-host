# S3R1AL Host

A small PlayStation 4 firmware compatibility checker and toolkit host that runs right in the PS4 browser. Made for fun out of love for the game and the PS4 scene. Plain HTML, CSS and JS — no libraries, no APIs, no paid anything.

It reads the PS4 firmware from the browser's User-Agent when possible (manual selector too), checks a local database from 4.00 to 14.05, and links to the real upstream projects. It doesn't run exploits or claim an exploit succeeded on your console.

## Files

```
S3R1AL-HOST/
- index.html            Interface and all six sections
- style.css             Lain-inspired theme
- script.js             Detection, checker, database, toolkit, sounds
- service-worker.js     Offline cache for interface files + firmware.json
- s3r1al.manifest       AppCache for older PS4 browsers
- serve.py              Local HTTP server (sends text/cache-manifest)
- .nojekyll             For GitHub Pages
- FREE-HOSTING.md       Free hosting + PC-off guide
- assets/
  - s3r1al-logo.jpg      Header / boot logo
  - s3r1al-bg.jpg        Background photo
- icons/
  - icon-192.jpg
  - icon-512.jpg
- data/
  - firmware.json       69 documented versions + 11 credited sources
```

## Run it locally (free)

Python 3 is free and already on Windows. In this folder:

```powershell
python serve.py
```

Open `http://127.0.0.1:8000` on your PC, or `http://<YOUR-PC-IP>:8000` in the PS4 browser (same home network, allow inbound TCP 8000 in Windows Firewall). D-pad to move, X to select.

Don't double-click `index.html` — browsers block `XMLHttpRequest` and service workers on `file://`. Use the server.

## What it does

- Auto-detects both PS4 User-Agent formats (`PlayStation 4 X.XX` and `PlayStation 4/X.XX`), with a manual override.
- SEARCH shows the version and one of `SUPPORTED`, `NOT DOCUMENTED AS SUPPORTED`, `UNKNOWN / UNVERIFIED`, plus the documented chain, notes and source links.
- Database with status/version filters and a CHECK button per row.
- Toolkit: firmware-matched official links, payload loader URL builder (for a separate upstream listener), GoldHEN local status probe, cache status/re-cache, browser diagnostics, and a `SOUND: ON/OFF` toggle for the oscillator-generated UI tones.
- Six sections: HOME, FIRMWARE CHECKER, COMPATIBILITY DATABASE, TOOLKIT, DOCUMENTATION, ABOUT S3R1AL.
- Boot screen with the S3R1AL logo, shown for ~4 seconds on load.
- Service worker + AppCache store the interface and `firmware.json` for offline use; ONLINE / OFFLINE reflects `navigator.onLine` (network adapter state, not whether the local server is still up).

## External stuff

No exploit code, kernel exploits or payload binaries are bundled. When an upstream exploit is needed, use the official host or follow its own setup instructions. Offline caching covers S3R1AL Host only and doesn't guarantee exploit functionality. A SUPPORTED result means at least one cited source documents that exact version, not a guarantee on your specific console.

The GoldHEN probe hits `http://127.0.0.1:9090/status`; if that endpoint doesn't send CORS headers, the browser console will show a CORS error and the toolkit reports it as a blocked diagnostic, not proof GoldHEN is absent.

## Where the data comes from

`data/firmware.json` lists all sources, licences and credits. Main ones:

- **WebKitty** (ArabPixel) — AGPL-3.0-or-later — [supported firmware table](https://github.com/ArabPixel/WebKitty#supported-by-this-repository)
- **PSFree** (anonymous / kmeps4) — AGPL-3.0-or-later — [repository](https://github.com/kmeps4/PSFree)
- **afterglow-web** (well0nez / m0zz) — [hardware-confirmed list](https://github.com/well0nez/afterglow-web)
- **GoldHEN** (SiSTR0) — closed-source — [v2.4b18 release](https://github.com/GoldHEN/GoldHEN/releases/tag/2.4b18)
- **PSDevWiki** — [Vulnerabilities](https://www.psdevwiki.com/ps4/Vulnerabilities), [Homebrew Enabler](https://www.psdevwiki.com/ps4/Homebrew_Enabler), [Internet Browser (User Agent)](https://www.psdevwiki.com/ps4/Internet_Browser)
- **ps4boot.github.io** — [repository](https://github.com/ps4boot/ps4boot.github.io); credits: Leeful, Kameleon, PRB, MrDude, viggen
- **ps4-exploit-host** (Al-Azif) — [repository](https://github.com/Al-Azif/ps4-exploit-host)
- **vue-after-free** (Vuemony) — [repository](https://github.com/vuemony/vue-after-free)
- **ConsoleMods Wiki** — [PS4 Exploit Chart](https://consolemods.org/wiki/PS4:Exploit_Chart)

WebKitty and PSFree are AGPL-3.0-or-later; S3R1AL links to them instead of embedding their code, so their licences and credits stay with those repos.

## Updating the database

Edit `data/firmware.json` (valid JSON). Each entry has `version`, `status`, `chain`, `notes` and `sources` (IDs from the top-level `sources` object). Bump `CACHE_NAME` in `service-worker.js` and the version comment in `s3r1al.manifest` when you change cached files.

## With your PC off

Two free options, explained in `FREE-HOSTING.md`: put the files on GitHub Pages (HTTPS URL, works whenever your PS4 has internet), or load `http://<PC-IP>:8000` once with `python serve.py`, wait for the cache to show ready in TOOLKIT, then turn the PC off and re-open the same URL. External links still need internet, and offline caching doesn't guarantee exploit functionality.

## Legal

Not affiliated with or endorsed by Sony Interactive Entertainment. PlayStation 4 is a trademark of Sony Interactive Entertainment. Kernel exploits can fail, hang or crash a console; only use hardware you own and follow upstream safety notes. Keep backups of important data.
