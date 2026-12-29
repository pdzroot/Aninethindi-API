(function () {
  const qInput = document.getElementById("ab-search");
  const btn = document.getElementById("ab-search-btn");
  const prov = document.getElementById("ab-provider");
  const status = document.getElementById("ab-status");
  const resultsEl = document.getElementById("ab-results");
  const selectedBox = document.getElementById("ab-selected");
  const selectedImg = document.getElementById("ab-selected-img");
  const selectedTitle = document.getElementById("ab-selected-title");
  const selectedMeta = document.getElementById("ab-selected-meta");
  const controls = document.getElementById("ab-controls");
  const seasonSelect = document.getElementById("ab-season-select");
  const epPrev = document.getElementById("ab-ep-prev");
  const epNext = document.getElementById("ab-ep-next");
  const epLabel = document.getElementById("ab-ep-label");
  const audioRow = document.getElementById("ab-audio-row");
  const audioSelect = document.getElementById("ab-audio-select");
  const serverRow = document.getElementById("ab-server-row");
  const serverSelect = document.getElementById("ab-server-select");
  const iframe = document.getElementById("ab-iframe");
  const openWrap = document.getElementById("ab-open-wrap");
  const openLink = document.getElementById("ab-open-link");
  const seasonWrap = document.getElementById("ab-season-wrap");
  const seasonsEl = document.getElementById("ab-seasons");
  const epWrap = document.getElementById("ab-ep-wrap");
  const epsEl = document.getElementById("ab-episodes");

  if (!qInput || !btn || !prov || !status) return;

  let currentId = "";
  let currentTitle = "";
  let currentSeason = 1;
  let currentEpisodes = [];
  let currentEpIdx = 0;
  let currentServers = [];
  let currentAudioTracks = [];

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
      ? "padding:6px 13px;border-radius:999px;border:1px solid #a78bfa;background:#7c3aed;color:#fff;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;flex-shrink:0;"
      : "padding:6px 13px;border-radius:999px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#ddd;font-size:12px;font-weight:500;cursor:pointer;white-space:nowrap;flex-shrink:0;";
  }

  function highlightEpisode(idx) {
    currentEpIdx = idx;
    const total = currentEpisodes.length || 1;
    epLabel.textContent = idx + 1 + "/" + total;
    Array.from(epsEl.children).forEach(function (c, i) {
      c.style.background = i === idx ? "#7c3aed" : "rgba(255,255,255,0.06)";
      c.style.borderColor = i === idx ? "#a78bfa" : "rgba(255,255,255,0.16)";
    });
  }

  function setStreamUrl(url) {
    if (!url) { iframe.removeAttribute("src"); return; }
    // Keep provider playback inside the player box; do not navigate the top page.
    iframe.src = url;
  }

  function applyServer(idx, label) {
    const s = currentServers[idx];
    if (!s) return;
    const sUrl = s.url || s.link || s.embed || s.src || "";
    const tracks = decodeAudioData(sUrl);
    currentAudioTracks = tracks || [];
    audioSelect.innerHTML = "";
    if (tracks && tracks.length) {
      audioRow.style.display = "flex";
      tracks.forEach(function (t, i) {
        const opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = t.language || "Audio " + (i + 1);
        opt.style.background = "#111";
        audioSelect.appendChild(opt);
      });
      setStreamUrl(tracks[0].link || sUrl);
      status.textContent = "Playing: " + label + " · " + (tracks[0].language || s.name);
      audioSelect.onchange = function () {
        const ti = Number(audioSelect.value) || 0;
        const tr = currentAudioTracks[ti];
        if (tr && tr.link) {
          setStreamUrl(tr.link);
          status.textContent = "Playing: " + label + " · " + (tr.language || "Audio");
        }
      };
    } else {
      audioRow.style.display = "none";
      setStreamUrl(sUrl);
      status.textContent = "Playing: " + label + " · " + (s.name || "Server " + idx);
    }
  }

  async function playEpisode(idx) {
    const ep = currentEpisodes[idx];
    const epId = ep ? ep.id || currentId : currentId;
    const label = currentTitle + " S" + currentSeason + " E" + (idx + 1);
    highlightEpisode(idx);
    status.textContent = "Loading stream for " + label + "...";
    serverSelect.innerHTML = "";
    audioSelect.innerHTML = "";
    audioRow.style.display = "none";
    try {
      const res = await fetch(
        "/api/embed/" + encodeURIComponent(epId) + "?provider=" + encodeURIComponent(prov.value)
      );
      const json = await res.json();
      const servers = (json.data && (json.data.servers || json.data.embeds)) || [];
      currentServers = Array.isArray(servers) ? servers : [];
      if (!currentServers.length) {
        serverRow.style.display = "none";
        status.textContent = "No servers found for " + label;
        return;
      }
      serverRow.style.display = "flex";
      let defaultIdx = currentServers.findIndex(function (s) {
        return decodeAudioData(s.url || "");
      });
      if (defaultIdx < 0) defaultIdx = 0;

      currentServers.forEach(function (s, i) {
        const opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = s.name || "Server " + (i + 1);
        opt.style.background = "#111";
        serverSelect.appendChild(opt);
      });
      serverSelect.value = String(defaultIdx);
      serverSelect.onchange = function () {
        applyServer(Number(serverSelect.value) || 0, label);
      };
      applyServer(defaultIdx, label);
    } catch (e) {
      status.textContent = "Error loading stream: " + e.message;
    }
  }

  async function loadSeason(seasonNum) {
    currentSeason = seasonNum;
    seasonSelect.value = String(seasonNum);
    Array.from(seasonsEl.children).forEach(function (c) {
      c.style.cssText = chipStyle(c.dataset.s === String(seasonNum));
    });
    status.textContent = "Loading " + currentTitle + " · Season " + seasonNum + "...";
    epsEl.innerHTML = "";
    try {
      const res = await fetch(
        "/api/episodes/" +
          encodeURIComponent(currentId) +
          "/" +
          seasonNum +
          "?provider=" +
          encodeURIComponent(prov.value)
      );
      const json = await res.json();
      const eps = (json.data && json.data.episodes) || [];
      currentEpisodes = Array.isArray(eps) ? eps : [];
      if (!currentEpisodes.length) {
        epWrap.style.display = "none";
        currentEpisodes = [{ id: currentId, episode: 1 }];
        playEpisode(0);
        return;
      }
      epWrap.style.display = "block";
      // Use the first real episode thumbnail for the selected anime banner if needed
      const firstReal = currentEpisodes.find(function (e) { return isRealImg(e.image); });
      if (firstReal && selectedImg && (!selectedImg.src || selectedImg.src.endsWith("/aninetbox-logo.svg"))) {
        selectedImg.onerror = function () { selectedImg.src = "/aninetbox-logo.svg"; };
        selectedImg.src = firstReal.image;
      }
      if (selectedMeta) {
        selectedMeta.textContent = "Season " + seasonNum + " · " + currentEpisodes.length + " episodes";
      }
      currentEpisodes.forEach(function (ep, idx) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = String(ep.episode || idx + 1);
        b.title = ep.title || "Episode " + (idx + 1);
        b.style.cssText =
          "height:36px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#fff;font-size:12.5px;font-weight:600;cursor:pointer;";
        b.onclick = function () {
          playEpisode(idx);
        };
        epsEl.appendChild(b);
      });
      playEpisode(0);
    } catch (e) {
      status.textContent = "Failed to load episodes: " + e.message;
    }
  }

  async function loadAnime(id, title, imgUrl) {
    currentId = id;
    currentTitle = title;
    // Hide search results after selection and show clean selected anime banner
    resultsEl.innerHTML = "";
    if (selectedBox) {
      selectedBox.style.display = "flex";
      selectedTitle.textContent = title;
      selectedMeta.textContent = "Loading seasons & episodes...";
      if (selectedImg) {
        selectedImg.onerror = function () {
          selectedImg.src = "/aninetbox-logo.svg";
        };
        selectedImg.src = isRealImg(imgUrl) ? imgUrl : "/aninetbox-logo.svg";
        selectedImg.loading = "lazy";
        selectedImg.referrerPolicy = "no-referrer";
      }
    }
    controls.style.display = "flex";
    seasonWrap.style.display = "block";
    seasonSelect.innerHTML = "";
    seasonsEl.innerHTML = "";

    // Discover available seasons from /api/info and /api/episodes probes
    let seasonNums = [1];
    try {
      const infoRes = await fetch("/api/info/" + encodeURIComponent(id) + "?provider=" + encodeURIComponent(prov.value));
      const infoJson = await infoRes.json();
      const sList = (infoJson.data && (infoJson.data.seasonsList || infoJson.data.seasons)) || [];
      if (Array.isArray(sList) && sList.length > 0) {
        const parsed = sList
          .map(function (s, idx) {
            if (typeof s === "number") return s;
            const n = parseInt(s.season || s.number || s.id || String(idx + 1), 10);
            return isNaN(n) ? idx + 1 : n;
          })
          .filter(function (n, i, arr) { return n > 0 && arr.indexOf(n) === i; })
          .sort(function (a, b) { return a - b; });
        if (parsed.length) seasonNums = parsed;
      }
    } catch {}

    // If provider metadata only exposes Season 1, probe a wider range.
    // Only seasons with actual episode data are added to the UI.
    if (seasonNums.length === 1 && seasonNums[0] === 1) {
      const checks = await Promise.all(
        Array.from({ length: 12 }, function (_, i) { return i + 2; }).map(function (sn) {
          return fetch(
            "/api/episodes/" + encodeURIComponent(id) + "/" + sn + "?provider=" + encodeURIComponent(prov.value)
          )
            .then(function (r) { return r.json(); })
            .then(function (j) {
              const eps = (j.data && j.data.episodes) || [];
              return Array.isArray(eps) && eps.length > 0 ? sn : null;
            })
            .catch(function () { return null; });
        })
      );
      checks.forEach(function (sn) {
        if (sn) seasonNums.push(sn);
      });
    }

    seasonNums.forEach(function (sNum, idx) {
      const opt = document.createElement("option");
      opt.value = String(sNum);
      opt.textContent = "Season " + sNum;
      opt.style.background = "#111";
      seasonSelect.appendChild(opt);

      const b = document.createElement("button");
      b.type = "button";
      b.dataset.s = String(sNum);
      b.textContent = "Season " + sNum;
      b.style.cssText = chipStyle(idx === 0);
      b.onclick = function () {
        loadSeason(sNum);
      };
      seasonsEl.appendChild(b);
    });
    seasonSelect.onchange = function () {
      loadSeason(Number(seasonSelect.value) || 1);
    };
    loadSeason(seasonNums[0]);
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
          loadAnime(item.id, item.title || item.id, item.image || "");
        };
        resultsEl.appendChild(card);
      });
    } catch (e) {
      status.textContent = "Search error: " + e.message;
    }
  }

  epPrev.addEventListener("click", function () {
    if (currentEpIdx > 0) playEpisode(currentEpIdx - 1);
  });
  epNext.addEventListener("click", function () {
    if (currentEpIdx + 1 < currentEpisodes.length) playEpisode(currentEpIdx + 1);
  });
  btn.addEventListener("click", doSearch);
  qInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") doSearch();
  });
})();
