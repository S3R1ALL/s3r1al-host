 S3R1AL Host

A small PlayStation 4 firmware compatibility checker and toolkit host that runs right in the PS4 browser. Made for fun out of love for the game and the PS4 scene. Plain HTML, CSS and JS — no libraries, no APIs, no paid anything.

It reads the PS4 firmware from the browser's User-Agent when possible (manual selector too), checks a local database from 4.00 to 14.05, and links to the real upstream projects. It doesn't run exploits or claim an exploit succeeded on your console.

 Files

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



Not affiliated with or endorsed by Sony Interactive Entertainment. PlayStation 4 is a trademark of Sony Interactive Entertainment. Kernel exploits can fail, hang or crash a console; only use hardware you own and follow upstream safety notes. Keep backups of important data.
