(function () {
  const qInput = document.getElementById("ab-search");
  const btn = document.getElementById("ab-search-btn");
  const prov = document.getElementById("ab-provider");
  const status = document.getElementById("ab-status");
  const resultsEl = document.getElementById("ab-results");
  const iframe = document.getElementById("ab-iframe");
  const audioWrap = document.getElementById("ab-audio-wrap");
  const audiosEl = document.getElementById("ab-audios");
  const serverWrap = document.getElementById("ab-server-wrap");
  const serversEl = document.getElementById("ab-servers");
  const seasonWrap = document.getElementById("ab-season-wrap");
  const seasonsEl = document.getElementById("ab-seasons");
  const epWrap = document.getElementById("ab-ep-wrap");
  const epsEl = document.getElementById("ab-episodes");

  if (!qInput || !btn || !prov || !status) return;

  function isRealImg(u) {
    return u && !u.startsWith("data:image/svg+xml");
  }

  function decodeAudioData(url) {
    try {
      const u = new URL(url);
      const raw = u.searchParams.get("data");
      if (!raw) return null;
      const decoded = JSON.parse(atob(decodeURIComponent(raw)));
      return Array.isArray(decoded) && decoded.length ? decoded : null;
    } catch {
      return null;
    }
  }

  function chipStyle(active) {
    return active
      ? "padding:6px 12px;border-radius:999px;border:1px solid #a78bfa;background:#7c3aed;color:#fff;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;flex-shrink:0;"
      : "padding:6px 12px;border-radius:999px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#ddd;font-size:12px;font-weight:500;cursor:pointer;white-space:nowrap;flex-shrink:0;";
  }

  function renderAudios(tracks, label) {
    audiosEl.innerHTML = "";
    if (!tracks || !tracks.length) {
      audioWrap.style.display = "none";
      return;
    }
    audioWrap.style.display = "block";
    tracks.forEach(function (t, idx) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = t.language || "Audio " + (idx + 1);
      b.style.cssText = chipStyle(idx === 0);
      b.onclick = function () {
        Array.from(audiosEl.children).forEach(function (c) {
          c.style.cssText = chipStyle(false);
        });
        b.style.cssText = chipStyle(true);
        if (t.link) {
          iframe.src = t.link;
          status.textContent = "Playing: " + label + " · " + b.textContent;
        }
      };
      audiosEl.appendChild(b);
    });
  }

  async function playEmbed(epId, label) {
    status.textContent = "Loading stream for " + label + "...";
    serversEl.innerHTML = "";
    audiosEl.innerHTML = "";
    audioWrap.style.display = "none";
    try {
      const res = await fetch(
        "/api/embed/" + encodeURIComponent(epId) + "?provider=" + encodeURIComponent(prov.value)
      );
      const json = await res.json();
      const servers = (json.data && (json.data.servers || json.data.embeds)) || [];
      if (!Array.isArray(servers) || !servers.length) {
        status.textContent = "No servers found for " + label;
        serverWrap.style.display = "none";
        return;
      }
      serverWrap.style.display = "block";

      let defaultIdx = servers.findIndex(function (s) {
        return decodeAudioData(s.url || "");
      });
      if (defaultIdx < 0) defaultIdx = 0;

      function selectServer(idx) {
        Array.from(serversEl.children).forEach(function (c, i) {
          c.style.cssText = chipStyle(i === idx);
        });
        const s = servers[idx];
        const sUrl = s.url || s.link || s.embed || s.src || "";
        const tracks = decodeAudioData(sUrl);
        if (tracks) {
          renderAudios(tracks, label);
          iframe.src = tracks[0].link || sUrl;
          status.textContent = "Playing: " + label + " · " + (tracks[0].language || s.name);
        } else {
          audioWrap.style.display = "none";
          iframe.src = sUrl;
          status.textContent = "Playing: " + label + " · " + (s.name || "Server " + idx);
        }
      }

      servers.forEach(function (s, idx) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = s.name || "Server " + (idx + 1);
        b.style.cssText = chipStyle(idx === defaultIdx);
        b.onclick = function () {
          selectServer(idx);
        };
        serversEl.appendChild(b);
      });
      selectServer(defaultIdx);
    } catch (e) {
      status.textContent = "Error loading stream: " + e.message;
    }
  }

  async function loadSeasonEpisodes(id, title, seasonNum) {
    status.textContent = "Loading " + title + " · Season " + seasonNum + "...";
    epsEl.innerHTML = "";
    try {
      const res = await fetch(
        "/api/episodes/" +
          encodeURIComponent(id) +
          "/" +
          seasonNum +
          "?provider=" +
          encodeURIComponent(prov.value)
      );
      const json = await res.json();
      const eps = (json.data && json.data.episodes) || [];
      if (!Array.isArray(eps) || !eps.length) {
        epWrap.style.display = "none";
        playEmbed(id, title);
        return;
      }
      epWrap.style.display = "block";
      eps.forEach(function (ep, idx) {
        const num = ep.episode || idx + 1;
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = String(num);
        b.title = ep.title || "Episode " + num;
        b.style.cssText =
          "height:36px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#fff;font-size:12.5px;font-weight:600;cursor:pointer;";
        b.onclick = function () {
          Array.from(epsEl.children).forEach(function (c) {
            c.style.background = "rgba(255,255,255,0.06)";
            c.style.borderColor = "rgba(255,255,255,0.16)";
          });
          b.style.background = "#7c3aed";
          b.style.borderColor = "#a78bfa";
          playEmbed(ep.id || id, title + " S" + seasonNum + " E" + num);
        };
        epsEl.appendChild(b);
      });
      if (epsEl.firstChild) epsEl.firstChild.click();
    } catch (e) {
      status.textContent = "Failed to load episodes: " + e.message;
    }
  }

  async function loadAnime(id, title) {
    seasonsEl.innerHTML = "";
    seasonWrap.style.display = "block";
    [1].forEach(function (sNum) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Season " + sNum;
      b.style.cssText = chipStyle(true);
      b.onclick = function () {
        loadSeasonEpisodes(id, title, sNum);
      };
      seasonsEl.appendChild(b);
    });
    loadSeasonEpisodes(id, title, 1);
  }

  async function doSearch() {
    const q = qInput.value.trim();
    if (!q) return;
    status.textContent = 'Searching "' + q + '"...';
    resultsEl.innerHTML = "";
    try {
      const res = await fetch(
        "/api/search?q=" + encodeURIComponent(q) + "&provider=" + encodeURIComponent(prov.value)
      );
      const json = await res.json();
      const items = (json.data && (json.data.items || json.data.results)) || [];
      if (!Array.isArray(items) || !items.length) {
        status.textContent = 'No results found for "' + q + '"';
        return;
      }
      status.textContent = "Select an anime (" + items.length + " results):";
      items.slice(0, 12).forEach(function (item) {
        const card = document.createElement("button");
        card.type = "button";
        card.style.cssText =
          "display:flex;align-items:center;gap:8px;padding:6px 10px 6px 6px;border-radius:12px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#fff;font-size:12px;cursor:pointer;flex-shrink:0;text-align:left;max-width:220px;";
        if (isRealImg(item.image)) {
          const img = document.createElement("img");
          img.src = item.image;
          img.alt = item.title || "";
          img.style.cssText =
            "width:34px;height:44px;object-fit:cover;border-radius:7px;flex-shrink:0;background:#111;";
          card.appendChild(img);
        } else {
          const ph = document.createElement("div");
          ph.textContent = (item.title || "A").slice(0, 1).toUpperCase();
          ph.style.cssText =
            "width:34px;height:44px;border-radius:7px;background:rgba(124,58,237,0.35);display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;";
          card.appendChild(ph);
        }
        const span = document.createElement("span");
        span.textContent = item.title || item.id;
        span.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;";
        card.appendChild(span);
        card.onclick = function () {
          loadAnime(item.id, item.title || item.id);
        };
        resultsEl.appendChild(card);
      });
    } catch (e) {
      status.textContent = "Search error: " + e.message;
    }
  }

  btn.addEventListener("click", doSearch);
  qInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") doSearch();
  });
})();
