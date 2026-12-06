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

## Adding movies
1. Add a folder to the Drive folder like the others (video, `movie.nfo`, optional `.he.srt`).
2. Add an entry for it to `scripts/library.json` with the Drive file IDs
   (`folderId`, `video`, `videoSize`, `nfo`, `subHe`, and optionally `posterId` for a poster image in the folder).
3. Rebuild the catalog:
   ```bash
   python3 scripts/build_catalog.py
   ```
   Set `TMDB_API_KEY` (a free key from themoviedb.org) to also download real posters and backdrops.
   Without one, the site draws its own poster cards.
