#!/usr/bin/env python3
"""Build the ReeMovies catalog from the public Google Drive folder.

When DRIVE_API_KEY is set, first scans the Drive folder and rewrites
scripts/library.json (one entry per movie folder). Otherwise uses
scripts/library.json as it is. Then, for each movie:
  * downloads each movie.nfo and parses title/plot/genres/cast/etc.
  * poster: an image in the Drive folder ("posterId" in library.json), or, when
    TMDB_API_KEY is set, the official TMDB API (via the tmdb id in the nfo)
  * downloads the Hebrew .srt subtitles and converts them to WebVTT
and writes site/data/movies.js + site/posters/* + site/subs/*.

Usage:  python3 scripts/build_catalog.py
"""
import json
import os
import pathlib
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
UA = {"User-Agent": "ReeMovies-catalog-builder"}
TMDB_KEY = os.environ.get("TMDB_API_KEY", "")
DRIVE_KEY = os.environ.get("DRIVE_API_KEY", "")
ROOT_FOLDER_ID = "1G5-2_mgt6qcHJK2B3BDJHWSAdtHdalPP"  # the public "ReeMovies" folder
FOLDER_MIME = "application/vnd.google-apps.folder"


def drive_list(parent_id: str) -> list:
    """All files directly inside a public Drive folder (Drive API v3, API key)."""
    files, token = [], ""
    while True:
        q = urllib.parse.urlencode({
            "q": f"'{parent_id}' in parents and trashed = false",
            "fields": "nextPageToken, files(id, name, mimeType, size)",
            "pageSize": 1000, "key": DRIVE_KEY, **({"pageToken": token} if token else {}),
        })
        data = json.loads(fetch(f"https://www.googleapis.com/drive/v3/files?{q}"))
        files += data.get("files", [])
        token = data.get("nextPageToken")
        if not token:
            return files


def scan_drive() -> list:
    """Build the library from the Drive folder: one entry per movie folder."""
    library = []
    for folder in sorted(drive_list(ROOT_FOLDER_ID), key=lambda f: f["name"].lower()):
        if folder["mimeType"] != FOLDER_MIME:
            continue
        files = drive_list(folder["id"])
        videos = sorted((f for f in files if f["mimeType"].startswith("video/")),
                        key=lambda f: int(f.get("size", 0)), reverse=True)
        if not videos:
            print(f"  ! skipping {folder['name']}: no video file", file=sys.stderr)
            continue
        named = lambda pred: next((f["id"] for f in files if pred(f["name"].lower())), None)
        library.append({
            "folder": folder["name"],
            "folderId": folder["id"],
            "video": videos[0]["id"],
            "videoSize": int(videos[0].get("size", 0)),
            "subHe": named(lambda n: n.endswith(".he.srt")) or named(lambda n: n.endswith(".srt")),
            "nfo": named(lambda n: n.endswith(".nfo")),
            "posterId": next((f["id"] for f in files if f["mimeType"].startswith("image/")), None),
        })
    return library


def meta_from_folder_name(name: str) -> dict:
    """Fallback when a folder has no movie.nfo: "Title (Year)"."""
    m = re.match(r"^(.*?)\s*\((\d{4})\)\s*$", name)
    title, year = (m.group(1), int(m.group(2))) if m else (name, None)
    return {"title": title.replace(" - ", ": "), "year": year, "premiered": "", "mpaa": "",
            "runtime": None, "tagline": "", "plot": "", "genres": [], "studios": [],
            "directors": [], "cast": [], "tmdb": None, "imdb": None}


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def drive_download(file_id: str) -> bytes:
    return fetch(f"https://drive.google.com/uc?export=download&id={file_id}")


def parse_nfo(raw: bytes) -> dict:
    root = ET.fromstring(raw)
    t = lambda tag: (root.findtext(tag) or "").strip()
    actors = []
    for a in root.findall("actor"):
        name = (a.findtext("name") or "").strip()
        if name:
            actors.append({"name": name, "role": (a.findtext("role") or "").strip()})
    ids = {u.get("type"): (u.text or "").strip() for u in root.findall("uniqueid")}
    return {
        "title": t("title"),
        "year": int(t("year")) if t("year").isdigit() else None,
        "premiered": t("premiered"),
        "mpaa": t("mpaa"),
        "runtime": int(t("runtime")) if t("runtime").isdigit() else None,
        "tagline": t("tagline"),
        "plot": t("plot"),
        "genres": [g.text.strip() for g in root.findall("genre") if g.text],
        "studios": [s.text.strip() for s in root.findall("studio") if s.text],
        "directors": [d.text.strip() for d in root.findall("director") if d.text],
        "cast": actors[:10],
        "tmdb": ids.get("tmdb"),
        "imdb": ids.get("imdb"),
    }


def tmdb_images(tmdb_id: str, api_key: str) -> tuple:
    """Poster/backdrop URLs from the official TMDB API (needs TMDB_API_KEY)."""
    data = json.loads(fetch(f"https://api.themoviedb.org/3/movie/{tmdb_id}?api_key={api_key}"))
    base = "https://image.tmdb.org/t/p/"
    poster = base + "w500" + data["poster_path"] if data.get("poster_path") else None
    backdrop = base + "w1280" + data["backdrop_path"] if data.get("backdrop_path") else None
    return poster, backdrop


def srt_to_vtt(raw: bytes) -> str:
    for enc in ("utf-8-sig", "cp1255", "latin-1"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"(\d\d:\d\d:\d\d),(\d\d\d)", r"\1.\2", text)
    return "WEBVTT\n\n" + text.strip() + "\n"


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main() -> int:
    lib_path = ROOT / "scripts" / "library.json"
    if DRIVE_KEY:
        library = scan_drive()
        lib_path.write_text(json.dumps(library, ensure_ascii=False, indent=1) + "\n")
        print(f"Scanned Drive: {len(library)} movie folders.", file=sys.stderr)
    else:
        library = json.loads(lib_path.read_text())
    (SITE / "posters").mkdir(parents=True, exist_ok=True)
    (SITE / "subs").mkdir(parents=True, exist_ok=True)
    (SITE / "data").mkdir(parents=True, exist_ok=True)

    movies = []
    for item in library:
        slug = slugify(item["folder"])
        print(f"- {item['folder']}", file=sys.stderr)
        meta = (parse_nfo(drive_download(item["nfo"])) if item.get("nfo")
                else meta_from_folder_name(item["folder"]))

        poster = backdrop = None
        if item.get("posterId"):  # a poster image stored in the movie's Drive folder
            (SITE / "posters" / f"{slug}.jpg").write_bytes(drive_download(item["posterId"]))
            poster = f"posters/{slug}.jpg"
        elif meta["tmdb"] and TMDB_KEY:
            try:
                p_url, b_url = tmdb_images(meta["tmdb"], TMDB_KEY)
                if p_url:
                    (SITE / "posters" / f"{slug}.jpg").write_bytes(fetch(p_url))
                    poster = f"posters/{slug}.jpg"
                if b_url:
                    (SITE / "posters" / f"{slug}-bg.jpg").write_bytes(fetch(b_url))
                    backdrop = f"posters/{slug}-bg.jpg"
            except Exception as e:  # keep going; the UI has a fallback card
                print(f"  ! TMDB images failed: {e}", file=sys.stderr)

        subs = None
        if item.get("subHe"):
            (SITE / "subs" / f"{slug}.he.vtt").write_text(
                srt_to_vtt(drive_download(item["subHe"])), encoding="utf-8")
            subs = f"subs/{slug}.he.vtt"

        movies.append({
            "id": slug,
            **meta,
            "folder": item["folder"],
            "folderId": item["folderId"],
            "videoId": item["video"],
            "sizeGB": round(item.get("videoSize", 0) / 1e9, 2),
            "subtitleHe": subs,
            "subtitleHeDriveId": item.get("subHe"),
            "poster": poster,
            "backdrop": backdrop,
        })

    movies.sort(key=lambda m: (m["title"] or "").lower())
    (SITE / "data" / "movies.js").write_text(
        "// Generated by scripts/build_catalog.py - do not edit by hand.\n"
        "window.REEMOVIES = " + json.dumps(movies, ensure_ascii=False, indent=1) + ";\n",
        encoding="utf-8")
    print(f"Wrote {len(movies)} movies.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
