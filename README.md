# ReeMovies

A website for watching the movies in the public **ReeMovies** Google Drive folder.
Each movie folder in Drive (e.g. `Blue Streak (1999)`) holds the video, a `movie.nfo`
with its details, and usually a Hebrew `.he.srt` subtitle file.

The site is static (plain HTML/CSS/JS in `site/`), so it can be hosted anywhere for free.

## What it does
- Home page with a featured movie, search (title, actor, director, genre) and genre filters
- A page per movie: plot, tagline, cast, director, studio, runtime, rating, IMDb link
- Watching inside the site:
  - **Drive player** (default): Google Drive's own player, embedded. Needs nothing.
  - **ReeMovies player** (optional): streams the file directly and shows the **Hebrew subtitles**
    on screen, and remembers where you stopped ("Continue watching"). Turn it on by putting a
    Google API key with the Drive API enabled in `site/config.js` (`driveApiKey`).
    If a file can't play in the browser (some MKV audio formats), it falls back to the Drive player.

## Run it locally
```bash
cd site && python3 -m http.server 8000
```
Then open http://localhost:8000.

## Put it online (GitHub Pages)
`.github/workflows/pages.yml` publishes `site/` on every push to `main`.
In the repository: **Settings → Pages → Source: GitHub Actions**.

## Adding movies (no computer needed)
1. Upload a new folder into the ReeMovies Drive folder, named like the others: `Movie Name (Year)`.
   Put the video in it, and optionally `movie.nfo`, a `.he.srt` subtitle file and a poster image.
2. On GitHub: **Actions → Update movies and publish site → Run workflow**.
   (It also runs by itself once a day.)

One-time setup: add a repository secret **`DRIVE_API_KEY`**
(**Settings → Secrets and variables → Actions → New repository secret**) holding a Google API key
with the Google Drive API enabled. Optionally add **`TMDB_API_KEY`** for real posters.

Without `DRIVE_API_KEY`, the movie list comes from `scripts/library.json`, which you can still edit by hand
and rebuild with `python3 scripts/build_catalog.py`.
