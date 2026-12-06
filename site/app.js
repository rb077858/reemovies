(() => {
  "use strict";

  const CFG = window.REEMOVIES_CONFIG || {};
  const MOVIES = (window.REEMOVIES || []).slice();
  const BY_ID = Object.fromEntries(MOVIES.map((m) => [m.id, m]));
  const app = document.getElementById("app");
  const searchInput = document.getElementById("search");
  const PROGRESS_KEY = "reemovies.progress";
  const PLAYER_KEY = "reemovies.player"; // "native" | "drive"

  let activeGenre = "All";

  // ---------- helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const runtime = (min) => (min ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}m` : "");
  const loadProgress = () => { try { return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {}; } catch { return {}; } };
  const saveProgress = (p) => localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  const hasNative = () => Boolean(CFG.driveApiKey);
  const preferredPlayer = () => (hasNative() ? localStorage.getItem(PLAYER_KEY) || "native" : "drive");

  function palette(m) {
    const h = hash(m.id) % 360;
    return { h, a: `hsl(${h} 55% 32%)`, b: `hsl(${(h + 40) % 360} 60% 12%)` };
  }

  // A poster: the real image when we have one, otherwise a typeset card.
  function posterHTML(m, cls = "") {
    if (m.poster) return `<div class="poster ${cls}"><img src="${esc(m.poster)}" alt="${esc(m.title)} poster" loading="lazy"></div>`;
    const p = palette(m);
    const parts = m.title.split(/:\s| - /);
    const main = parts[0];
    const sub = parts.slice(1).join(" · ");
    return `<div class="poster poster-gen ${cls}" style="--pa:${p.a};--pb:${p.b};--ph:${p.h}">
      <span class="pg-year">${esc(m.year || "")}</span>
      <span class="pg-title">${esc(main)}</span>
      ${sub ? `<span class="pg-sub">${esc(sub)}</span>` : ""}
      <span class="pg-genre">${esc((m.genres || []).slice(0, 2).join(" · "))}</span>
    </div>`;
  }

  function backdropStyle(m) {
    if (m.backdrop) return `background-image:linear-gradient(90deg,var(--bg) 18%,transparent 75%),linear-gradient(0deg,var(--bg),transparent 45%),url('${esc(m.backdrop)}')`;
    const p = palette(m);
    return `background-image:radial-gradient(120% 90% at 85% 10%, ${p.a}, transparent 60%),radial-gradient(80% 80% at 10% 100%, ${p.b}, transparent 70%)`;
  }

  function metaLine(m) {
    return [m.year, runtime(m.runtime), m.mpaa].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("");
  }

  function matches(m, q) {
    if (!q) return true;
    const hay = [m.title, m.year, m.plot, m.tagline, ...(m.genres || []), ...(m.directors || []), ...(m.cast || []).map((c) => c.name)].join(" ").toLowerCase();
    return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
  }

  // ---------- views ----------
  function card(m, progress) {
    const pct = progress && progress.duration ? Math.min(100, (progress.time / progress.duration) * 100) : 0;
    return `<a class="card" href="#/movie/${esc(m.id)}" title="${esc(m.title)}">
      ${posterHTML(m)}
      ${pct ? `<div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div>` : ""}
      <div class="card-info"><b>${esc(m.title)}</b><span>${esc(m.year || "")}${m.subtitleHe ? ' · <em>עב</em>' : ""}</span></div>
    </a>`;
  }

  function renderHome() {
    const q = searchInput.value.trim();
    const genres = ["All", ...[...new Set(MOVIES.flatMap((m) => m.genres || []))].sort()];
    if (!genres.includes(activeGenre)) activeGenre = "All";
    const list = MOVIES.filter((m) => (activeGenre === "All" || (m.genres || []).includes(activeGenre)) && matches(m, q));
    const progress = loadProgress();
    const cont = Object.entries(progress)
      .filter(([id, p]) => BY_ID[id] && p.time > 60 && p.time < p.duration - 120)
      .sort((a, b) => b[1].at - a[1].at)
      .map(([id]) => BY_ID[id]);

    // Featured: the newest movie, a different one each day.
    const recent = MOVIES.slice().sort((a, b) => (b.year || 0) - (a.year || 0)).slice(0, 5);
    const feat = recent[Math.floor(Date.now() / 864e5) % recent.length];

    app.innerHTML = `
      ${!q && feat ? `<section class="hero" style="${backdropStyle(feat)}">
        <div class="hero-inner">
          <p class="eyebrow">Featured</p>
          <h1>${esc(feat.title)}</h1>
          <div class="meta">${metaLine(feat)}</div>
          ${feat.tagline ? `<p class="tagline">${esc(feat.tagline)}</p>` : ""}
          <p class="plot clamp">${esc(feat.plot)}</p>
          <div class="actions">
            <a class="btn primary" href="#/watch/${esc(feat.id)}">${icon("play")} Play</a>
            <a class="btn" href="#/movie/${esc(feat.id)}">${icon("info")} Details</a>
          </div>
        </div>
      </section>` : ""}

      ${!q && cont.length ? `<section class="row"><h2>Continue watching</h2>
        <div class="grid">${cont.map((m) => card(m, progress[m.id])).join("")}</div></section>` : ""}

      <section class="row">
        <div class="row-head">
          <h2>${q ? `Results for “${esc(q)}”` : "All movies"} <small>${list.length}</small></h2>
          <div class="chips" role="tablist">${genres.map((g) => `<button class="chip${g === activeGenre ? " on" : ""}" data-genre="${esc(g)}">${esc(g)}</button>`).join("")}</div>
        </div>
        ${list.length ? `<div class="grid">${list.map((m) => card(m, progress[m.id])).join("")}</div>`
          : `<p class="empty">No movies match. Try another search.</p>`}
      </section>`;

    app.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => { activeGenre = b.dataset.genre; renderHome(); }));
  }

  function renderMovie(m) {
    const p = loadProgress()[m.id];
    const resume = p && p.time > 60 && p.time < p.duration - 120;
    app.innerHTML = `
      <section class="detail" style="${backdropStyle(m)}">
        <div class="detail-inner">
          ${posterHTML(m, "big")}
          <div class="detail-body">
            <a href="#/" class="back">${icon("back")} All movies</a>
            <h1>${esc(m.title)}</h1>
            <div class="meta">${metaLine(m)}${(m.genres || []).map((g) => `<span class="tag">${esc(g)}</span>`).join("")}</div>
            ${m.tagline ? `<p class="tagline">${esc(m.tagline)}</p>` : ""}
            <p class="plot">${esc(m.plot)}</p>
            <div class="actions">
              <a class="btn primary" href="#/watch/${esc(m.id)}">${icon("play")} ${resume ? "Resume" : "Play"}</a>
              ${m.subtitleHe ? `<a class="btn" href="${esc(m.subtitleHe)}" download>${icon("cc")} Hebrew subtitles</a>` : ""}
              ${m.imdb ? `<a class="btn ghost" href="https://www.imdb.com/title/${esc(m.imdb)}/" target="_blank" rel="noopener">IMDb</a>` : ""}
            </div>
            <dl class="facts">
              ${m.directors?.length ? `<dt>Director</dt><dd>${esc(m.directors.join(", "))}</dd>` : ""}
              ${m.studios?.length ? `<dt>Studio</dt><dd>${esc(m.studios.join(", "))}</dd>` : ""}
              ${m.premiered ? `<dt>Released</dt><dd>${esc(new Date(m.premiered).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }))}</dd>` : ""}
              <dt>File</dt><dd>${esc(m.sizeGB)} GB · ${m.subtitleHe ? "Hebrew subtitles" : "no subtitles"}</dd>
            </dl>
            ${m.cast?.length ? `<h3>Cast</h3><ul class="cast">${m.cast.map((c) => `<li><b>${esc(c.name)}</b><span>${esc(c.role)}</span></li>`).join("")}</ul>` : ""}
          </div>
        </div>
      </section>`;
  }

  function renderWatch(m) {
    const mode = preferredPlayer();
    app.innerHTML = `
      <section class="watch">
        <div class="watch-bar">
          <a href="#/movie/${esc(m.id)}" class="back">${icon("back")} ${esc(m.title)} <small>${esc(m.year || "")}</small></a>
          <div class="watch-tools">
            ${hasNative() ? `<button class="btn small" id="switch">${mode === "native" ? "Use Drive player" : "Use ReeMovies player"}</button>` : ""}
            <a class="btn small ghost" href="https://drive.google.com/file/d/${esc(m.videoId)}/view" target="_blank" rel="noopener">Open in Drive</a>
          </div>
        </div>
        <div class="screen" id="screen"></div>
        <p class="hint" id="hint"></p>
      </section>`;

    const screen = document.getElementById("screen");
    const hint = document.getElementById("hint");
    const sw = document.getElementById("switch");
    if (sw) sw.addEventListener("click", () => { localStorage.setItem(PLAYER_KEY, mode === "native" ? "drive" : "native"); renderWatch(m); });

    if (mode === "native") mountNative(m, screen, hint);
    else mountDrive(m, screen, hint);
  }

  function mountDrive(m, screen, hint) {
    screen.innerHTML = `<iframe src="https://drive.google.com/file/d/${esc(m.videoId)}/preview" allow="autoplay; fullscreen" allowfullscreen title="${esc(m.title)}"></iframe>`;
    hint.innerHTML = m.subtitleHe
      ? (hasNative()
        ? `The Drive player can't show the Hebrew subtitles. Switch to the ReeMovies player to watch with them.`
        : `Playing through Google Drive. Hebrew subtitles: <a href="${esc(m.subtitleHe)}" download>download</a>. To show them on screen, add a Drive API key in <code>config.js</code>.`)
      : `Playing through Google Drive.`;
  }

  function mountNative(m, screen, hint) {
    const src = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(m.videoId)}?alt=media&key=${encodeURIComponent(CFG.driveApiKey)}`;
    screen.innerHTML = `<video id="video" controls autoplay playsinline preload="metadata" crossorigin="anonymous">
      <source src="${esc(src)}">
      ${m.subtitleHe ? `<track kind="subtitles" srclang="he" label="עברית" src="${esc(m.subtitleHe)}" default>` : ""}
    </video>`;
    const v = document.getElementById("video");
    hint.textContent = m.subtitleHe ? "Hebrew subtitles are on. Turn them off from the player's CC menu." : "";

    const progress = loadProgress();
    const saved = progress[m.id];
    v.addEventListener("loadedmetadata", () => {
      if (saved && saved.time > 60 && saved.time < v.duration - 120) v.currentTime = saved.time;
      if (v.textTracks[0]) v.textTracks[0].mode = "showing";
    }, { once: true });

    let last = 0;
    v.addEventListener("timeupdate", () => {
      if (Math.abs(v.currentTime - last) < 10) return;
      last = v.currentTime;
      const p = loadProgress();
      p[m.id] = { time: Math.floor(v.currentTime), duration: Math.floor(v.duration || 0), at: Date.now() };
      saveProgress(p);
    });
    v.addEventListener("ended", () => { const p = loadProgress(); delete p[m.id]; saveProgress(p); });

    let failed = false;
    const fallback = () => {
      if (failed) return;
      failed = true;
      hint.innerHTML = `This file couldn't play in the ReeMovies player, so it's playing in the Drive player instead.`;
      mountDrive(m, screen, { set innerHTML(_) {} });
    };
    v.addEventListener("error", fallback, true);
    v.querySelector("source").addEventListener("error", fallback);
  }

  function icon(name) {
    const paths = {
      play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
      back: '<path d="M15 5l-7 7 7 7"/>',
      cc: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.5 2.5 0 1 0 0 3.6M17.5 10.2a2.5 2.5 0 1 0 0 3.6"/>',
    };
    return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
  }

  // ---------- router ----------
  function route() {
    const [, view, id] = (location.hash || "#/").split("/");
    const m = BY_ID[decodeURIComponent(id || "")];
    document.body.dataset.view = view || "home";
    if (view === "movie" && m) { renderMovie(m); document.title = `${m.title} · ReeMovies`; }
    else if (view === "watch" && m) { renderWatch(m); document.title = `▶ ${m.title} · ReeMovies`; }
    else { renderHome(); document.title = CFG.siteName || "ReeMovies"; }
    window.scrollTo(0, 0);
  }

  searchInput.addEventListener("input", () => {
    if (location.hash && location.hash !== "#/") location.hash = "#/";
    else renderHome();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== searchInput) { e.preventDefault(); searchInput.focus(); }
  });
  window.addEventListener("hashchange", route);

  document.getElementById("count").textContent = `${MOVIES.length} movies`;
  const dl = document.getElementById("drive-link");
  if (CFG.driveFolderUrl) dl.href = CFG.driveFolderUrl; else dl.remove();
  route();
})();
