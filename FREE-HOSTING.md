# Free always-on hosting for S3R1AL Host (no PC required)

If you want your PS4 to open S3R1AL Host **even when your Windows PC is off**, upload these static files to a free static host.

## Option A — GitHub Pages (recommended, free forever for public repos)

No command-line tools needed — you can do this in a web browser with a free GitHub account.

1. Create a free account at https://github.com (if you don't have one).
2. Click **+ → New repository**:
   - Repository name: `s3r1al-host`
   - Public
   - Leave **Add a README file** unchecked (this project already has one)
   - Click **Create repository**
3. Upload the files:
   - Click **uploading an existing file** (or **Add file → Upload files**).
   - Select **all files and folders** inside `S3R1AL-HOST` (`index.html`, `style.css`, `script.js`, `service-worker.js`, `serve.py`, `s3r1al.manifest`, `README.md`, `FREE-HOSTING.md`, `.nojekyll`, `assets/`, `icons/`, `data/`).
   - Drag them into the upload box, scroll down, click **Commit changes**.
   - (If you later use GitHub Desktop, drag the folder into the repo and commit instead.)
4. Enable Pages:
   - Repo **Settings → Pages** (left sidebar).
   - **Build and deployment → Source:** `Deploy from a branch`
   - **Branch:** `main`, folder `/ (root)` → **Save**.
5. Wait ~1 minute. Your site is now live at:

   ```
   https://<your-github-username>.github.io/s3r1al-host/
   ```

6. On your PS4 browser, enter that exact HTTPS URL. It works **24/7 without your PC on**, as long as your PS4 has internet access.

### Important notes about GitHub Pages

- GitHub Pages serves HTTPS, which allows service-worker caching on browsers that support it.
- AppCache (`s3r1al.manifest`) requires the `text/cache-manifest` MIME type. If your host serves it as plain text, AppCache will not activate, but the service worker still provides offline caching on browsers that support service workers. `python serve.py` on your PC sends the correct MIME type.
- Updating the site: edit the file on GitHub (or re-upload), then reload on the PS4. If you change cached files, bump `CACHE_NAME` in `service-worker.js` and the version comment in `s3r1al.manifest` so the PS4 refreshes its cache.
- Keep the repository public for free Pages. Don't put personal credentials or private data in it.

## Option B — Other free static hosts

- **Cloudflare Pages** (https://pages.cloudflare.com) — drag-and-drop folder upload, HTTPS, free.
- **Netlify Drop** (https://app.netlify.com/drop) — drag the `S3R1AL-HOST` folder onto the page, HTTPS, free.
- **GitLab Pages** — free for public projects.

## Option C — Keep it local, PC off (offline cache on PS4)

You don't need any hosting at all if you only want offline use:

1. Run `python serve.py` on your PC and open `http://<YOUR-PC-IP>:8000` in the PS4 browser **once**.
2. Wait until the TOOLKIT → OFFLINE CACHE CONTROLS shows an active cache (Service Worker `ACTIVE` and/or `APP CACHE READY`).
3. Turn your PC off. Re-open the **same URL** in the PS4 browser. The cached interface and firmware database load locally.
4. External documentation/project links need internet access; offline caching does not guarantee exploit functionality.

AppCache support is common on older PS4 browsers and service-worker support varies by firmware, so please test Option C on your own console to confirm which cache your browser uses. Option A works regardless of browser cache support while your PS4 has internet.
