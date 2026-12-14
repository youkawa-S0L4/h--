/* ============================================================
   Hentai Aggregator v7.0 – Pro Edition
   ============================================================ */

"use strict";

/* ---------- State ---------- */
let data = null;
let currentCategory = "all";
let currentType = "all";
let currentLang = "all";
let searchQuery = "";
let visibleCount = 24;
const PAGE_SIZE = 24;
let currentView = localStorage.getItem("hentai_view") || "grid";
let currentLang_ui = localStorage.getItem("hentai_ui_lang") || "vi";
let deferredInstallPrompt = null;
let editingNoteSite = null;

let favorites = safeParse(localStorage.getItem("hentai_favs"), []);
let history = safeParse(localStorage.getItem("hentai_history"), []);
let notes = safeParse(localStorage.getItem("hentai_notes"), {});
let viewedCount = parseInt(localStorage.getItem("hentai_viewed_count") || "0", 10);

/* ---------- i18n ---------- */
const I18N = {
  vi: {
    tagline: "Tổng hợp link hentai thế giới • Vietsub / English / Raw",
    stat_total: "Tổng trang", stat_fav: "Yêu thích", stat_viewed: "Đã xem", stat_lang: "Ngôn ngữ",
    today_title: "Hôm nay xem gì?",
    sites_title: "Các trang tổng hợp",
    curated_title: "Gợi ý theo sở thích",
    history_title: "Đã xem gần đây",
    fav_title: "Trang yêu thích",
    search_placeholder: "Tìm trang, thể loại, từ khóa... (Ctrl+K)",
    no_results: "Không tìm thấy trang nào phù hợp.",
    load_more: "trang còn lại",
    added_fav: "Đã thêm vào yêu thích",
    removed_fav: "Đã xóa khỏi yêu thích",
    note_saved: "Đã lưu ghi chú",
    data_loaded: "Đã tải dữ liệu",
    copied: "Đã sao chép link!",
    random_pick: "🎲 Trang ngẫu nhiên",
  },
  en: {
    tagline: "World hentai link aggregator • Vietsub / English / Raw",
    stat_total: "Total sites", stat_fav: "Favorites", stat_viewed: "Viewed", stat_lang: "Languages",
    today_title: "What to watch today?",
    sites_title: "Aggregator sites",
    curated_title: "Curated picks",
    history_title: "Recently viewed",
    fav_title: "Favorite sites",
    search_placeholder: "Search sites, tags, keywords... (Ctrl+K)",
    no_results: "No matching sites found.",
    load_more: "remaining sites",
    added_fav: "Added to favorites",
    removed_fav: "Removed from favorites",
    note_saved: "Note saved",
    data_loaded: "Data loaded",
    copied: "Link copied!",
    random_pick: "🎲 Random site",
  },
};

function t(key) {
  return (I18N[currentLang_ui] && I18N[currentLang_ui][key]) || I18N.vi[key] || key;
}

function setLang(lang) {
  currentLang_ui = lang;
  localStorage.setItem("hentai_ui_lang", lang);
  document.querySelectorAll(".lang-switch button").forEach((b) => b.classList.remove("active"));
  const btn = document.getElementById("lang-" + lang);
  if (btn) btn.classList.add("active");
  // Update all i18n elements
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    el.textContent = t(key);
  });
  const searchInput = document.getElementById("search-input");
  if (searchInput) searchInput.placeholder = t("search_placeholder");
  // Re-render dynamic content
  if (data) {
    renderSites();
    renderHistory();
    renderFavorites();
  }
}

/* ---------- Utils ---------- */
function safeParse(str, fallback) {
  try { const v = JSON.parse(str); return v ?? fallback; } catch { return fallback; }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function escapeAttr(str) { return String(str).replace(/"/g, "&quot;"); }

function highlightMatch(text, query) {
  if (!query) return escapeHtml(text);
  const escaped = escapeHtml(text);
  const regex = new RegExp("(" + query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
  return escaped.replace(regex, "<mark>$1</mark>");
}

/* ---------- Toast ---------- */
function toast(msg, type = "info", duration = 2500) {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 300);
  }, duration);
}

/* ---------- Data loading ---------- */
async function loadData() {
  showSkeleton();
  try {
    const res = await fetch("data/sites.json", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    data = await res.json();
  } catch (err) {
    if (window.__SITES_DATA__) {
      data = window.__SITES_DATA__;
      console.warn("Using inline data (file:// mode)");
    } else {
      console.error(err);
      document.getElementById("sites-container").innerHTML =
        "<p class='empty-msg'>⚠️ Không tải được dữ liệu. Chạy bằng server hoặc dùng bản build inline.</p>";
      return;
    }
  }

  if (!data || !Array.isArray(data.sites)) {
    document.getElementById("sites-container").innerHTML =
      "<p class='empty-msg'>Dữ liệu không hợp lệ.</p>";
    return;
  }

  renderAll();
  toast(t("data_loaded") + ": " + data.sites.length + " sites", "success");
}

function showSkeleton() {
  const c = document.getElementById("sites-container");
  c.innerHTML = Array(6).fill('<div class="skeleton"></div>').join("");
}

function renderAll() {
  renderStats();
  renderTagCloud();
  renderCategories();
  renderTypeFilters();
  renderLangFilters();
  renderSites();
  renderToday();
  renderCurated();
  renderFavorites();
  renderHistory();
  initTheme();
  setView(currentView, false);
  setLang(currentLang_ui);
}

/* ---------- Stats ---------- */
function renderStats() {
  const langs = new Set(data.sites.map((s) => s.lang));
  animateNumber("stat-total", data.sites.length);
  animateNumber("stat-fav", favorites.length);
  animateNumber("stat-viewed", viewedCount);
  animateNumber("stat-lang", langs.size);
}

function animateNumber(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const duration = 800;
  const start = performance.now();
  const from = 0;
  function tick(now) {
    const p = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(from + (target - from) * eased);
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ---------- Tag Cloud ---------- */
function renderTagCloud() {
  const container = document.getElementById("tag-cloud");
  if (!container) return;
  const tagCount = {};
  data.sites.forEach((s) => (s.tags || []).forEach((tag) => {
    if (tag !== "all") tagCount[tag] = (tagCount[tag] || 0) + 1;
  }));
  const sorted = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 15);
  container.innerHTML = sorted.map(([tag, count]) =>
    `<span class="tag ${currentCategory === tag ? "active" : ""}" onclick="filterByTag('${escapeAttr(tag)}')" title="${count} sites">${escapeHtml(tag)} <small>${count}</small></span>`
  ).join("");
}

function filterByTag(tag) {
  currentCategory = tag;
  visibleCount = PAGE_SIZE;
  renderCategories();
  renderTagCloud();
  renderSites();
}

/* ---------- Theme ---------- */
function initTheme() {
  const saved = localStorage.getItem("hentai_theme") || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  updateThemeBtn(saved);
}
function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("hentai_theme", next);
  updateThemeBtn(next);
}
function updateThemeBtn(theme) {
  const btn = document.getElementById("theme-btn");
  if (btn) btn.textContent = theme === "dark" ? "☀️" : "🌙";
}

/* ---------- View toggle ---------- */
function setView(view, persist = true) {
  currentView = view;
  if (persist) localStorage.setItem("hentai_view", view);
  const grid = document.getElementById("sites-container");
  grid.classList.toggle("list-view", view === "list");
  document.querySelectorAll(".view-toggle button").forEach((b) => b.classList.remove("active"));
  const btn = document.getElementById("view-" + view);
  if (btn) btn.classList.add("active");
}

/* ---------- Filters ---------- */
function renderCategories() {
  const container = document.getElementById("categories");
  container.innerHTML = "";
  (data.categories || []).forEach((cat) => {
    const btn = document.createElement("button");
    btn.className = "cat-btn" + (cat.id === currentCategory ? " active" : "");
    btn.textContent = `${cat.icon || ""} ${cat.name}`.trim();
    btn.onclick = () => {
      currentCategory = cat.id;
      visibleCount = PAGE_SIZE;
      renderCategories();
      renderTagCloud();
      renderSites();
    };
    container.appendChild(btn);
  });
}

function renderTypeFilters() {
  const container = document.getElementById("type-filters");
  container.innerHTML = "";
  (data.types || []).forEach((tp) => {
    const btn = document.createElement("button");
    btn.className = "type-btn" + (tp.id === currentType ? " active" : "");
    btn.textContent = tp.name;
    btn.onclick = () => {
      currentType = tp.id;
      visibleCount = PAGE_SIZE;
      renderTypeFilters();
      renderSites();
    };
    container.appendChild(btn);
  });
}

function renderLangFilters() {
  const container = document.getElementById("lang-filters");
  if (!container) return;
  container.innerHTML = "";
  (data.langs || []).forEach((l) => {
    const btn = document.createElement("button");
    btn.className = "type-btn" + (l.id === currentLang ? " active" : "");
    btn.textContent = l.name;
    btn.onclick = () => {
      currentLang = l.id;
      visibleCount = PAGE_SIZE;
      renderLangFilters();
      renderSites();
    };
    container.appendChild(btn);
  });
}

/* ---------- Sites ---------- */
function getFilteredSites() {
  return data.sites.filter((site) => {
    const matchCat = currentCategory === "all" || (site.tags || []).includes(currentCategory);
    const matchType = currentType === "all" || site.type === currentType;
    const matchLang = currentLang === "all" || site.lang === currentLang;
    const q = searchQuery;
    const matchSearch =
      !q ||
      (site.name || "").toLowerCase().includes(q) ||
      (site.desc || "").toLowerCase().includes(q) ||
      (site.tags || []).some((tag) => tag.includes(q));
    return matchCat && matchType && matchLang && matchSearch;
  });
}

function renderSites() {
  const container = document.getElementById("sites-container");
  container.innerHTML = "";

  const filtered = getFilteredSites().sort(
    (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0)
  );

  if (filtered.length === 0) {
    container.innerHTML = `<p class='empty-msg'>${t("no_results")}</p>`;
    updateSiteCount(0, 0);
    return;
  }

  const toShow = filtered.slice(0, visibleCount);
  toShow.forEach((site) => container.appendChild(buildSiteCard(site)));
  updateSiteCount(toShow.length, filtered.length);

  if (filtered.length > visibleCount) {
    const more = document.createElement("button");
    more.className = "btn btn-outline load-more";
    more.style.gridColumn = "1 / -1";
    more.textContent = `⬇ Hiện thêm (${filtered.length - visibleCount} ${t("load_more")})`;
    more.onclick = () => {
      visibleCount += PAGE_SIZE;
      renderSites();
    };
    container.appendChild(more);
  }
}

function updateSiteCount(shown, total) {
  const el = document.getElementById("site-count");
  if (el) el.textContent = `${shown} / ${total}`;
}

function buildSiteCard(site) {
  const isFav = favorites.includes(site.name);
  const card = document.createElement("div");
  card.className = "site-card" + (site.featured ? " featured" : "");

  const langLabel = { viet: "🇻🇳 Viet", eng: "🇬🇧 EN", raw: "🇯🇵 Raw", multi: "Multi" }[site.lang] || site.lang;
  const hasNote = notes[site.name];

  const tagsHtml = (site.tags || [])
    .filter((tag) => tag !== "all")
    .map((tag) => `<span class="tag">${highlightMatch(tag, searchQuery)}</span>`)
    .join("");

  card.innerHTML = `
    <div class="site-type">${escapeHtml(site.type || "")} · ${langLabel}</div>
    <h3>${highlightMatch(site.name, searchQuery)}</h3>
    <p>${highlightMatch(site.desc || "", searchQuery)}</p>
    <div class="site-tags">${tagsHtml}</div>
    ${hasNote ? `<div class="note-badge" title="Có ghi chú">📝 ${escapeHtml(hasNote.slice(0, 40))}${hasNote.length > 40 ? "…" : ""}</div>` : ""}
    <div class="site-actions">
      <a href="${escapeAttr(site.url)}" target="_blank" rel="noopener noreferrer nofollow">Truy cập →</a>
      <div style="display:flex; gap:6px; align-items:center;">
        <button class="note-btn" title="Ghi chú" aria-label="Ghi chú">📝</button>
        <button class="fav-btn ${isFav ? "active" : ""}" aria-label="Yêu thích">${isFav ? "❤️" : "🤍"}</button>
      </div>
    </div>
  `;

  card.querySelector("a").addEventListener("click", () => {
    addToHistory(site.name, site.url);
    viewedCount++;
    localStorage.setItem("hentai_viewed_count", String(viewedCount));
    renderStats();
  });
  card.querySelector(".fav-btn").addEventListener("click", (e) => toggleFav(site.name, e.currentTarget));
  card.querySelector(".note-btn").addEventListener("click", () => openNoteModal(site.name));
  return card;
}

/* ---------- Notes ---------- */
function openNoteModal(siteName) {
  editingNoteSite = siteName;
  document.getElementById("note-site-name").textContent = siteName;
  document.getElementById("note-text").value = notes[siteName] || "";
  document.getElementById("note-modal").classList.add("show");
  setTimeout(() => document.getElementById("note-text").focus(), 100);
}

function closeNoteModal() {
  document.getElementById("note-modal").classList.remove("show");
  editingNoteSite = null;
}

function saveNote() {
  if (!editingNoteSite) return;
  const text = document.getElementById("note-text").value.trim();
  if (text) {
    notes[editingNoteSite] = text;
  } else {
    delete notes[editingNoteSite];
  }
  localStorage.setItem("hentai_notes", JSON.stringify(notes));
  closeNoteModal();
  toast(t("note_saved"), "success");
  renderSites();
  renderFavorites();
}

/* ---------- Today ---------- */
function renderToday() {
  const suggestions = data.today_suggestions || [];
  const titleEl = document.getElementById("today-title");
  const descEl = document.getElementById("today-desc");
  const linkEl = document.getElementById("today-link");
  if (suggestions.length === 0) {
    titleEl.textContent = "—";
    descEl.textContent = "—";
    linkEl.style.display = "none";
    return;
  }
  const random = suggestions[Math.floor(Math.random() * suggestions.length)];
  titleEl.textContent = random.title;
  descEl.textContent = random.desc;
  linkEl.href = random.link;
  linkEl.style.display = "";
}
function refreshToday() { renderToday(); }

/* ---------- Curated ---------- */
function renderCurated() {
  const container = document.getElementById("curated-container");
  container.innerHTML = "";
  (data.curated || []).forEach((group) => {
    const card = document.createElement("div");
    card.className = "curated-card";
    const itemsHtml = (group.items || []).map((item) => `
      <div class="curated-item">
        <div>
          <div class="name">${escapeHtml(item.name)}</div>
          <div class="note">${escapeHtml(item.note || "")}</div>
        </div>
        <a href="${escapeAttr(item.link)}" target="_blank" rel="noopener noreferrer nofollow">Xem →</a>
      </div>`).join("");
    card.innerHTML = `<h3>${escapeHtml(group.title)}</h3>${itemsHtml}`;
    container.appendChild(card);
  });
}

/* ---------- Favorites ---------- */
function renderFavorites() {
  const container = document.getElementById("favorites-container");
  container.innerHTML = "";
  if (favorites.length === 0) {
    container.innerHTML = "<p class='empty-msg'>Chưa có trang yêu thích. Bấm 🤍 để lưu.</p>";
    return;
  }
  const favSites = data.sites.filter((s) => favorites.includes(s.name));
  favSites.forEach((site) => container.appendChild(buildSiteCard(site)));
}

function toggleFav(name, btn) {
  const idx = favorites.indexOf(name);
  if (idx > -1) {
    favorites.splice(idx, 1);
    toast(t("removed_fav"), "info");
  } else {
    favorites.push(name);
    toast(t("added_fav"), "success");
  }
  localStorage.setItem("hentai_favs", JSON.stringify(favorites));
  if (btn) {
    const isFav = favorites.includes(name);
    btn.classList.toggle("active", isFav);
    btn.textContent = isFav ? "❤️" : "🤍";
  }
  renderFavorites();
  renderSites();
  renderStats();
}

/* ---------- History ---------- */
function addToHistory(name, url) {
  history = history.filter((h) => h.name !== name);
  history.unshift({ name, url, time: Date.now() });
  if (history.length > 15) history = history.slice(0, 15);
  localStorage.setItem("hentai_history", JSON.stringify(history));
  renderHistory();
}

function formatTime(ts) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "vừa xong";
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

function renderHistory() {
  const container = document.getElementById("history-container");
  if (!container) return;
  container.innerHTML = "";
  if (history.length === 0) {
    container.innerHTML = "<p class='empty-msg' style='padding:10px 0'>Chưa có lịch sử xem.</p>";
    return;
  }
  history.forEach((h) => {
    const item = document.createElement("div");
    item.className = "history-item";
    item.innerHTML = `
      <a href="${escapeAttr(h.url)}" target="_blank" rel="noopener noreferrer nofollow">${escapeHtml(h.name)}</a>
      <span style="font-size:0.75rem; color:var(--muted)">${formatTime(h.time)}</span>
      <button class="history-clear" aria-label="Xóa">✕</button>
    `;
    item.querySelector(".history-clear").addEventListener("click", () => removeHistory(h.name));
    container.appendChild(item);
  });
}

function removeHistory(name) {
  history = history.filter((h) => h.name !== name);
  localStorage.setItem("hentai_history", JSON.stringify(history));
  renderHistory();
}

function clearHistory() {
  if (confirm("Xóa toàn bộ lịch sử xem?")) {
    history = [];
    localStorage.removeItem("hentai_history");
    renderHistory();
    toast("Đã xóa lịch sử", "success");
  }
}

/* ---------- Export / Import ---------- */
function exportData() {
  const payload = {
    favorites, history, notes,
    viewedCount,
    exportedAt: new Date().toISOString(),
    version: 3,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hentai-backup-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast("Đã export dữ liệu", "success");
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const payload = JSON.parse(e.target.result);
      if (payload.favorites && Array.isArray(payload.favorites)) {
        favorites = [...new Set(payload.favorites.filter((x) => typeof x === "string"))].slice(0, 200);
        localStorage.setItem("hentai_favs", JSON.stringify(favorites));
      }
      if (payload.history && Array.isArray(payload.history)) {
        history = payload.history
          .filter((h) => h && typeof h.name === "string" && typeof h.url === "string")
          .slice(0, 15);
        localStorage.setItem("hentai_history", JSON.stringify(history));
      }
      if (payload.notes && typeof payload.notes === "object") {
        notes = payload.notes;
        localStorage.setItem("hentai_notes", JSON.stringify(notes));
      }
      if (typeof payload.viewedCount === "number") {
        viewedCount = payload.viewedCount;
        localStorage.setItem("hentai_viewed_count", String(viewedCount));
      }
      renderFavorites(); renderHistory(); renderSites(); renderStats();
      toast("✅ Import thành công!", "success");
    } catch (err) {
      toast("❌ File không hợp lệ.", "error");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

/* ---------- Random ---------- */
function randomSite() {
  const filtered = getFilteredSites();
  if (filtered.length === 0) {
    toast(t("no_results"), "error");
    return;
  }
  const site = filtered[Math.floor(Math.random() * filtered.length)];
  toast(`${t("random_pick")}: ${site.name}`, "info");
  setTimeout(() => {
    window.open(site.url, "_blank", "noopener,noreferrer");
    addToHistory(site.name, site.url);
    viewedCount++;
    localStorage.setItem("hentai_viewed_count", String(viewedCount));
    renderStats();
  }, 600);
}

/* ---------- Search with debounce ---------- */
let searchTimer = null;
function handleSearch(e) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    searchQuery = e.target.value.toLowerCase().trim();
    visibleCount = PAGE_SIZE;
    renderSites();
  }, 200);
}

/* ---------- Keyboard shortcuts ---------- */
document.addEventListener("keydown", (e) => {
  // Ctrl+K / Cmd+K → focus search
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    document.getElementById("search-input")?.focus();
  }
  // Esc → close modal / blur search
  if (e.key === "Escape") {
    if (document.getElementById("note-modal").classList.contains("show")) {
      closeNoteModal();
    } else {
      document.getElementById("search-input")?.blur();
    }
  }
  // R → random (when not typing)
  if (e.key.toLowerCase() === "r" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    randomSite();
  }
});

/* ---------- PWA ---------- */
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  document.getElementById("install-btn")?.classList.add("show");
});

function installPWA() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  deferredInstallPrompt.userChoice.then((choice) => {
    if (choice.outcome === "accepted") toast("Đã cài đặt app!", "success");
    deferredInstallPrompt = null;
    document.getElementById("install-btn")?.classList.remove("show");
  });
}

/* ---------- Service Worker ---------- */
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

/* ---------- Modal overlay click to close ---------- */
document.getElementById("note-modal")?.addEventListener("click", (e) => {
  if (e.target === e.currentTarget) closeNoteModal();
});

/* ---------- Init ---------- */
document.addEventListener("DOMContentLoaded", () => {
  loadData();
  const searchInput = document.getElementById("search-input");
  if (searchInput) searchInput.addEventListener("input", handleSearch);
});
