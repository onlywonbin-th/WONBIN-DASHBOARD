"use strict";

const API_URL =
  "https://script.google.com/macros/s/AKfycbxDtC13hJaa3KxAUZBXuwawXrcz-Fwbfvm_sM_ouaGjk8Vb4aDtRDBjFWKR1uCSJ4Ex/exec";
const CHART_JS_URL = "https://cdn.jsdelivr.net/npm/chart.js";
const CACHE_KEY = "wonbin_dashboard_cache_v2";
const FETCH_TIMEOUT_MS = 25000;
const DEFAULT_REFRESH_SECONDS = 300;

let dashboardData = null;
let lastRaw = "";
let lastFetchAt = 0;
let isFetching = false;

let currentTab = "home";
let priorityFilter = "all";

const HOME_POST_LIMIT = 5;
const PAGE_SIZE = 10;

// สื่อที่อยากให้ดันก่อน เทียบกับต้นชื่อบัญชี (ตัดจุด/ขีด และคำว่า korea ข้างหน้าออก)
// เรียงจากสำคัญสุด เพิ่ม ลบ หรือสลับชื่อได้ที่นี่
const FOCUS_ACCOUNTS = [
  "riize",
  "dispatch",
  "elle",
  "marieclaire",
  "vogue",
  "dazed",
  "dip",
  "cosmopolitan",
  "harpersbazaar",
  "esquire",
];
let postsLimit = PAGE_SIZE;
let twitterLimit = PAGE_SIZE;

let currentCommentCategory = "";
let currentRandomComment = "";
let currentCommentPost = null;
let currentTwitterComment = "";

let trendChart = null;
let chartJsPromise = null;
let chartDirty = true;

let autoRefreshTimer = null;
let toastTimer = null;

/* =========================================================
   Boot — แสดงข้อมูลจากแคชทันที แล้วค่อยดึงข้อมูลใหม่เบื้องหลัง
   ========================================================= */
document.addEventListener("DOMContentLoaded", function () {
  initEmbeds();
  renderTitleBeads("WONBIN × CHANEL");

  const cached = readCache();

  if (cached) {
    applyData(cached.raw, cached.savedAt);
  }

  loadDashboard();

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    const seconds = getRefreshSeconds();
    if (Date.now() - lastFetchAt > seconds * 1000) {
      loadDashboard();
    }
  });

  document.getElementById("commentOpenPost").addEventListener("click", copyAndOpenPost);
});

function readCache() {
  try {
    const stored = localStorage.getItem(CACHE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed.raw !== "string") return null;
    return parsed;
  } catch (error) {
    return null;
  }
}

function writeCache(raw) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), raw: raw }));
  } catch (error) {
    // พื้นที่เต็มหรือถูกปิดใช้งาน — ข้ามไป
  }
}

async function fetchDashboardRaw() {
  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(API_URL + "?action=dashboard", {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("โหลดข้อมูลไม่สำเร็จ (" + response.status + ")");
    }
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

async function loadDashboard(options) {
  const manual = Boolean(options && options.manual);
  if (isFetching) return;
  isFetching = true;
  setSyncState("loading", dashboardData ? "กำลังอัปเดต…" : "กำลังโหลด…");

  try {
    const raw = await fetchDashboardRaw();
    JSON.parse(raw); // ตรวจว่าเป็น JSON ถูกต้องก่อนเก็บแคช
    lastFetchAt = Date.now();
    writeCache(raw);
    applyData(raw, lastFetchAt);
    setSyncState("ok", "ล่าสุดแล้ว");
    if (manual) showToast("อัปเดตแล้ว ✓");
  } catch (error) {
    console.error("Dashboard error:", error);
    const message = error && error.name === "AbortError" ? "เซิร์ฟเวอร์ตอบช้า" : "โหลดไม่สำเร็จ";

    if (dashboardData) {
      setSyncState("error", message + " · ข้อมูลเดิม");
    } else {
      setSyncState("error", message);
      showLoadError();
    }
    if (manual) showToast(message + " ลองใหม่นะ");
  } finally {
    isFetching = false;
    setupAutoRefresh();
  }
}

function manualRefresh() {
  loadDashboard({ manual: true });
}

function applyData(raw, savedAt) {
  if (raw === lastRaw) return; // ข้อมูลเหมือนเดิม ไม่ต้องวาดใหม่

  let data;
  try {
    data = JSON.parse(raw) || {};
  } catch (error) {
    return;
  }

  lastRaw = raw;
  dashboardData = data;
  if (!lastFetchAt && savedAt) lastFetchAt = savedAt;
  chartDirty = true;
  renderDashboard();
}

function getRefreshSeconds() {
  const value = Number(dashboardData && dashboardData.autoRefreshSeconds);
  return value >= 10 ? value : DEFAULT_REFRESH_SECONDS;
}

function setupAutoRefresh() {
  if (autoRefreshTimer) clearTimeout(autoRefreshTimer);

  autoRefreshTimer = setTimeout(function () {
    // ไม่ดึงข้อมูลตอนผู้ใช้สลับไปแอปอื่น หรือกำลังเปิดหน้าต่างคอมเมนต์อยู่
    if (document.visibilityState !== "visible" || isAnyModalOpen()) {
      setupAutoRefresh();
      return;
    }
    loadDashboard();
  }, getRefreshSeconds() * 1000);
}

function setSyncState(state, text) {
  const dot = document.getElementById("syncDot");
  const button = document.getElementById("refreshButton");
  if (dot) dot.className = "sync-dot " + state;
  if (button) button.classList.toggle("spinning", state === "loading");
  setText("syncState", text);
}

function showLoadError() {
  const html =
    '<div class="empty">โหลดไม่สำเร็จ<br><button class="btn btn-dark" style="margin-top:12px" type="button" onclick="manualRefresh()">ลองใหม่</button></div>';
  ["homePriorityList", "postsGrid", "insightPosts"].forEach(function (id) {
    const element = document.getElementById(id);
    if (element) {
      element.innerHTML = html;
      delete element.dataset.listKey;
    }
  });
}

/* =========================================================
   Render
   ========================================================= */
function renderDashboard() {
  const data = dashboardData || {};

  renderTitleBeads(data.campaign || "WONBIN × CHANEL");
  setText("lastUpdated", data.updatedAt || "—");

  setupPostFilters();
  setupHomeCampaignFilter();
  renderHomePriority();
  renderPostsPage();
  renderTwitterPosts();
  renderInsightPosts();

  if (currentTab === "insights") {
    renderTrendIfNeeded();
  }
}

// ชื่อแคมเปญเป็นลูกปัดทีละตัวอักษร (โปรแกรมอ่านหน้าจอยังอ่านเป็นชื่อเต็ม)
function renderTitleBeads(title) {
  const heading = document.getElementById("campaignTitle");
  const text = String(title).trim();
  if (heading.getAttribute("aria-label") === text) return;

  heading.setAttribute("aria-label", text);
  heading.replaceChildren(
    ...text.split(/\s+/).map(function (word) {
      const group = document.createElement("span");
      group.className = "bead-word";
      group.setAttribute("aria-hidden", "true");
      Array.from(word).forEach(function (letter) {
        const bead = document.createElement("span");
        bead.className = "bead";
        bead.textContent = letter;
        group.appendChild(bead);
      });
      return group;
    }),
  );
}

function switchTab(tab, scrollTop) {
  currentTab = tab;

  document.querySelectorAll("[data-tab-page]").forEach(function (page) {
    page.classList.toggle("active", page.dataset.tabPage === tab);
  });

  document.querySelectorAll("[data-tab-button]").forEach(function (button) {
    const active = button.dataset.tabButton === tab;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  if (scrollTop !== false) {
    window.scrollTo({ top: 0 });
  }

  if (tab === "insights") {
    renderTrendIfNeeded();
  }
}

function setupPostFilters() {
  const posts = getPosts();
  fillSelect("brandFilter", unique(posts.map((post) => post.brand)), "ทุกบัญชี");
  fillSelect("contentFilter", unique(posts.map((post) => post.contentType)), "ทุกประเภท");
}

function setupHomeCampaignFilter() {
  fillSelect("homeCampaignFilter", unique(getPosts().map((post) => post.brand)), "ทุกบัญชี");
}

function setPriorityFilter(value) {
  priorityFilter = value;
  document.querySelectorAll("[data-priority]").forEach(function (button) {
    button.classList.toggle("active", button.dataset.priority === value);
  });
  resetPostsPage();
}

// เปลี่ยนตัวกรองแล้วเริ่มนับใหม่จาก 10 โพสต์แรก
function resetPostsPage() {
  postsLimit = PAGE_SIZE;
  renderPostsPage();
}

function showMorePosts() {
  postsLimit += PAGE_SIZE;
  renderPostsPage();
}

function showMoreTwitterPosts() {
  twitterLimit += PAGE_SIZE;
  renderTwitterPosts();
}

function updateMoreButton(id, total, limit) {
  const button = document.getElementById(id);
  const left = total - limit;
  button.hidden = left <= 0;
  button.textContent = "ดูเพิ่ม (เหลือ " + left + ")";
}

// ไปหน้าโพสต์ โดยใช้บัญชีที่เลือกไว้ในหน้าแรกต่อ
function openAllPosts() {
  document.getElementById("brandFilter").value = getSelectValue("homeCampaignFilter", "ALL");
  document.getElementById("contentFilter").value = "ALL";
  setPriorityFilter("all");
  switchTab("posts");
}

function getFilteredPosts() {
  const brand = getSelectValue("brandFilter", "ALL");
  const content = getSelectValue("contentFilter", "ALL");

  return getPosts().filter(function (post) {
    if (priorityFilter !== "all" && normalizePriority(post) !== priorityFilter) return false;
    if (brand !== "ALL" && post.brand !== brand) return false;
    if (content !== "ALL" && post.contentType !== content) return false;
    return true;
  });
}

function getHomeFilteredPosts() {
  const brand = getSelectValue("homeCampaignFilter", "ALL");
  return getPosts().filter((post) => brand === "ALL" || post.brand === brand);
}

function renderHomePriority() {
  const posts = sortPostsByPriority(getHomeFilteredPosts());
  // โชว์สื่อที่เน้นให้ครบทุกโพสต์ แม้จะเกินจำนวนปกติ
  const limit = Math.max(HOME_POST_LIMIT, posts.filter(needsFocus).length);
  renderCardList("homePriorityList", posts.slice(0, limit), "ยังไม่มีโพสต์");
  setText("homePostCount", posts.length);

  const button = document.getElementById("homeSeeAll");
  button.hidden = posts.length <= limit;
  button.textContent = "ดูทั้งหมด (" + posts.length + ") →";
}

function renderPostsPage() {
  const posts = sortPostsByPriority(getFilteredPosts());
  renderCardList("postsGrid", posts.slice(0, postsLimit), "ไม่พบโพสต์");
  updateMoreButton("postsMore", posts.length, postsLimit);
  updatePostSummary(posts);
}

function renderCardList(id, posts, emptyText) {
  const container = document.getElementById(id);
  if (!container) return;

  renderEmbedCards(container, posts, createPostCard, emptyText);
}

// ถ้าโพสต์เดิมยังเรียงเหมือนเดิม จะเปลี่ยนเฉพาะตัวเลขแล้วต่อโพสต์ใหม่ไว้ท้าย
// ไม่สร้าง embed เดิมใหม่ (iframe จะได้ไม่โหลดซ้ำ)
function renderEmbedCards(container, posts, createCard, emptyText) {
  if (!posts.length) {
    container.innerHTML = createEmptyState(emptyText);
    delete container.dataset.listKey;
    return;
  }

  const cards = posts.map(createCard);
  const keys = posts.map((post) => post.postId + "|" + post.postUrl);
  const oldKeys = JSON.parse(container.dataset.listKey || "[]");
  const canKeep =
    oldKeys.length > 0 &&
    oldKeys.length <= keys.length &&
    oldKeys.every((key, index) => key === keys[index]);
  const kept = canKeep ? oldKeys.length : 0;

  cards.slice(0, kept).forEach(function (card, index) {
    const current = container.children[index];
    current.className = card.className;
    current.querySelector(".card-body").replaceWith(card.querySelector(".card-body"));
  });

  const added = cards.slice(kept);
  if (kept) container.append(...added);
  else container.replaceChildren(...added);

  container.dataset.listKey = JSON.stringify(keys);
  added.forEach(function (card) {
    const embed = card.querySelector(".embed");
    if (embed) embedObserver.observe(embed);
  });
}

function updatePostSummary(posts) {
  setText("postCount", posts.length);

  const available = posts.filter((post) => hasMetricValue(getPostProgress(post)));
  if (!available.length) {
    setText("postTotalLeft", "—");
    setText("postAverageProgress", "—");
    return;
  }

  const totalLeft = available.reduce(function (sum, post) {
    const left = getPostLeft(post);
    return sum + (hasMetricValue(left) ? Number(left) : 0);
  }, 0);
  const average =
    available.reduce((sum, post) => sum + Number(getPostProgress(post)), 0) / available.length;

  setText("postTotalLeft", formatCompactNumber(totalLeft));
  setText("postAverageProgress", formatPercent(average));
}

function createPostCard(post) {
  const card = document.createElement("article");
  const priority = normalizePriority(post);
  const progress = getPostProgress(post);
  const target = getPostTarget(post);
  const left = getPostLeft(post);
  const progressValue = hasMetricValue(progress) ? clampPercent(progress) : 0;

  const title = post.title || post.postId || "Untitled Post";
  const brand = post.brand || "Campaign";
  const imageUrl = post.imageUrl || post.thumbnailUrl || post.thumbnail || post.image || "";

  const embed = createEmbedHtml(post.postUrl);

  // มี embed แล้วไม่ต้องใช้รูปในชีต ถ้าไม่มีรูปก็ไม่ต้องโชว์กรอบว่าง
  const thumb = imageUrl
    ? `<div class="post-thumb"><img src="${escapeHtml(imageUrl)}" alt="" width="60" height="60" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>`
    : embed
      ? ""
      : `<div class="post-thumb">📷</div>`;

  card.className = "post-card priority-" + priority + (embed ? " has-embed" : "");
  card.innerHTML = `
    <div class="card-body">
    <div class="post-top">
      ${thumb}
      <div class="post-head">
        <div class="post-title">${escapeHtml(brand)} <span>· ${escapeHtml(title)}</span></div>
        <div class="post-meta">
          ${needsFocus(post) ? '<span class="badge badge-focus">★ เน้น</span>' : ""}
          <span class="badge badge-${priority}">${getPriorityLabel(priority)}</span>
          <span>❤︎ ${formatCompactMetric(post.likes)}</span>
        </div>
      </div>
    </div>

    <div>
      <div class="post-numbers">
        <div>
          <small>คอมเมนต์</small>
          <div class="post-count">${formatMetric(post.comments)}${
            target > 0 ? ` <span>/ ${formatNumber(target)}</span>` : ""
          }</div>
        </div>
        <div class="post-left">
          <small>ขาดอีก</small>
          <strong>${hasMetricValue(left) ? formatNumber(left) : "—"}</strong>
        </div>
      </div>
      <div class="progress" style="margin-top:8px"><div style="width:${progressValue}%"></div></div>
      <div class="progress-label">${hasMetricValue(progress) ? formatPercent(progress) + " ของเป้า" : target > 0 ? "รอข้อมูล" : "ไม่มีเป้า"}</div>
    </div>

    <div class="btn-row">
      <button type="button" class="btn btn-dark" data-comment-post>✎ เมนต์</button>
      ${
        post.postUrl
          ? `<a class="btn btn-outline" href="${escapeHtml(post.postUrl)}" target="_blank" rel="noopener noreferrer">เปิด IG ↗</a>`
          : `<button type="button" class="btn btn-outline" disabled>ไม่มีลิงก์</button>`
      }
    </div>
    </div>
    ${embed}
  `;

  card.querySelector("[data-comment-post]").addEventListener("click", function () {
    openCommentModal(post);
  });

  return card;
}

/* =========================================================
   Twitter / X
   ========================================================= */
function switchPriorityTab(platform) {
  const isInstagram = platform === "instagram";
  document.getElementById("priorityTabInstagram").classList.toggle("active", isInstagram);
  document.getElementById("priorityTabTwitter").classList.toggle("active", !isInstagram);
  document.getElementById("priorityInstagramPanel").classList.toggle("active", isInstagram);
  document.getElementById("priorityTwitterPanel").classList.toggle("active", !isInstagram);

  if (!isInstagram && !currentTwitterComment) {
    randomTwitterComment();
  }
}

function getTwitterPosts() {
  const posts = dashboardData && Array.isArray(dashboardData.twitterPosts) ? dashboardData.twitterPosts : [];
  return [...posts].sort((a, b) => Number(isFocusPost(b)) - Number(isFocusPost(a)));
}

function renderTwitterPosts() {
  const container = document.getElementById("twitterPostList");
  if (!container) return;

  const posts = getTwitterPosts();
  renderEmbedCards(container, posts.slice(0, twitterLimit), createTwitterCard, "ยังไม่มีโพสต์ 𝕏");
  updateMoreButton("twitterMore", posts.length, twitterLimit);
}

function createTwitterCard(post) {
  const card = document.createElement("article");
  const title = post.title || post.brand || post.postId || "Twitter / X Post";
  const meta = [post.title ? post.brand : "", post.postId].filter(Boolean).join(" · ");
  const link = post.postUrl
    ? `<a class="btn btn-dark" href="${escapeHtml(post.postUrl)}" target="_blank" rel="noopener noreferrer">เปิด ↗</a>`
    : "";

  card.className = "x-card";
  card.innerHTML = `
    <div class="card-body">
      <div class="x-icon">𝕏</div>
      <div class="x-info">
        <strong>${escapeHtml(title)}</strong>
        <small>${escapeHtml(meta)}</small>
      </div>
      ${link}
    </div>
    ${createEmbedHtml(post.postUrl)}
  `;
  return card;
}

/* =========================================================
   Embed — แสดงโพสต์จริงจาก postUrl
   โหลดเฉพาะโพสต์ที่เลื่อนมาใกล้จอ และเก็บไว้พร้อมกันไม่เกิน MAX_LIVE_EMBEDS อัน
   ========================================================= */
const MAX_LIVE_EMBEDS = 8;
const EMBED_PREF_KEY = "wonbin_show_embeds";
const liveEmbeds = new Set();

function getEmbedUrl(postUrl) {
  const url = String(postUrl || "").trim();

  const instagram = url.match(
    /^https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]+)/i,
  );
  if (instagram) return "https://www.instagram.com/p/" + instagram[1] + "/embed/";

  const tweet = url.match(
    /^https?:\/\/(?:www\.|mobile\.|m\.)?(?:x|twitter)\.com\/(?:i\/web|\w+)\/status(?:es)?\/(\d+)/i,
  );
  if (tweet) return "https://platform.twitter.com/embed/Tweet.html?dnt=true&id=" + tweet[1];

  return "";
}

function createEmbedHtml(postUrl) {
  const src = getEmbedUrl(postUrl);
  return src
    ? `<div class="embed" data-src="${escapeHtml(src)}"><span class="embed-loading">กำลังโหลด…</span></div>`
    : "";
}

const embedObserver = new IntersectionObserver(
  function (entries) {
    entries.forEach(function (entry) {
      const element = entry.target;
      clearTimeout(element.loadTimer);
      element.isNear = entry.isIntersecting;
      // รอแป๊บหนึ่ง เพื่อไม่โหลดโพสต์ที่แค่เลื่อนผ่านเร็ว ๆ
      if (element.isNear) element.loadTimer = setTimeout(() => loadEmbed(element), 200);
    });
  },
  { rootMargin: "300px 0px" },
);

function loadEmbed(element) {
  if (!element.isConnected || element.querySelector("iframe")) return;

  const frame = document.createElement("iframe");
  frame.src = element.dataset.src;
  frame.title = "โพสต์ต้นฉบับ";
  frame.allow = "encrypted-media; fullscreen; picture-in-picture";
  frame.setAttribute("scrolling", "no");
  element.appendChild(frame);
  liveEmbeds.add(element);

  // เอาอันเก่าที่อยู่ไกลจอออก (ความสูงยังเท่าเดิม หน้าไม่กระโดด)
  liveEmbeds.forEach(function (old) {
    if (!old.isConnected) {
      liveEmbeds.delete(old);
    } else if (liveEmbeds.size > MAX_LIVE_EMBEDS && !old.isNear) {
      old.querySelector("iframe").remove();
      liveEmbeds.delete(old);
    }
  });
}

// Instagram และ X ส่งความสูงจริงของโพสต์กลับมาให้
window.addEventListener("message", function (event) {
  let height = 0;
  try {
    if (event.origin === "https://www.instagram.com") {
      const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      if (data.type === "MEASURE") height = Number(data.details.height);
    } else if (event.origin === "https://platform.twitter.com") {
      const data = (typeof event.data === "string" ? JSON.parse(event.data) : event.data)["twttr.embed"];
      if (data.method === "twttr.private.resize") height = Number(data.params[0].height);
    }
  } catch (error) {
    return; // ข้อความอื่นที่ไม่เกี่ยวกับความสูง
  }
  if (!(height > 50 && height < 5000)) return;

  liveEmbeds.forEach(function (element) {
    const frame = element.querySelector("iframe");
    if (frame && frame.contentWindow === event.source) {
      element.style.setProperty("--embed-h", Math.ceil(height) + "px");
    }
  });
});

function setEmbedsVisible(visible) {
  document.body.classList.toggle("embeds-off", !visible);
  document.querySelectorAll(".embed-toggle").forEach(function (button) {
    button.textContent = visible ? "ซ่อนโพสต์" : "แสดงโพสต์";
  });
}

function toggleEmbeds() {
  const visible = document.body.classList.contains("embeds-off");
  setEmbedsVisible(visible);
  try {
    localStorage.setItem(EMBED_PREF_KEY, visible ? "1" : "0");
  } catch (error) {
    // จำค่าไม่ได้ก็ยังใช้งานได้ตามปกติ
  }
}

function initEmbeds() {
  let visible = true;
  try {
    visible = localStorage.getItem(EMBED_PREF_KEY) !== "0";
  } catch (error) {
    // ใช้ค่าเริ่มต้น
  }
  setEmbedsVisible(visible);
}

function getTwitterComments() {
  return getComments().filter(
    (item) => String(item.category || "").trim().toUpperCase() === "TWITTER",
  );
}

function randomTwitterComment() {
  const comments = getTwitterComments();
  if (!comments.length) {
    currentTwitterComment = "";
    setText("twitterRandomComment", dashboardData ? "ยังไม่มีคอมเมนต์" : "กำลังโหลด…");
    return;
  }
  currentTwitterComment = pickDifferent(comments, currentTwitterComment);
  setText("twitterRandomComment", currentTwitterComment);
}

function copyTwitterComment() {
  copyText(currentTwitterComment);
}

/* =========================================================
   Comment modal
   ========================================================= */
function openCommentModal(post) {
  currentCommentPost = post || null;
  currentRandomComment = "";

  setText(
    "commentModalPost",
    [post.brand, post.title || post.postId, post.contentType].filter(Boolean).join(" · "),
  );

  const categories = getCommentCategories();
  const preferred = String(post.commentCategory || "").trim();

  if (preferred && categories.includes(preferred)) {
    currentCommentCategory = preferred;
  } else if (!categories.includes(currentCommentCategory)) {
    currentCommentCategory = categories[0] || "";
  }

  renderCommentCategories();
  renderCommentLanguages();
  randomizeComment();

  const openButton = document.getElementById("commentOpenPost");
  openButton.hidden = !post.postUrl;

  openModal("commentModal");
}

function closeCommentModal() {
  closeModal("commentModal");
  currentCommentPost = null;
}

function handleCommentOverlay(event) {
  if (event.target && event.target.id === "commentModal") closeCommentModal();
}

function getComments() {
  if (!dashboardData || !Array.isArray(dashboardData.comments)) return [];
  return dashboardData.comments.filter(
    (item) => item && String(item.text || "").trim() && item.enabled !== false,
  );
}

function getCommentCategories() {
  return unique(getComments().map((item) => String(item.category || "").trim()));
}

function renderCommentCategories() {
  const container = document.getElementById("commentCategoryChips");
  if (!container) return;

  const categories = getCommentCategories();
  if (!categories.length) {
    container.innerHTML = '<span class="muted">ยังไม่มีหัวข้อ</span>';
    return;
  }

  container.innerHTML = "";
  categories.forEach(function (category) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip" + (category === currentCommentCategory ? " active" : "");
    button.textContent = category;
    button.addEventListener("click", function () {
      currentCommentCategory = category;
      currentRandomComment = "";
      container.querySelectorAll(".chip").forEach((chip) => chip.classList.toggle("active", chip === button));
      renderCommentLanguages();
      randomizeComment();
    });
    container.appendChild(button);
  });
}

function renderCommentLanguages() {
  const languages = unique(
    getComments()
      .filter(
        (item) =>
          !currentCommentCategory || String(item.category || "").trim() === currentCommentCategory,
      )
      .map((item) => String(item.language || "").trim()),
  );
  fillSelect("commentLanguage", languages, null);
}

function randomizeComment() {
  const language = getSelectValue("commentLanguage", "");
  const comments = getComments().filter(function (item) {
    const categoryMatch =
      !currentCommentCategory || String(item.category || "").trim() === currentCommentCategory;
    const languageMatch = !language || String(item.language || "").trim() === language;
    return categoryMatch && languageMatch;
  });

  setText("commentAvailability", comments.length ? comments.length + " แบบ" : "ไม่มีข้อความ");

  if (!comments.length) {
    currentRandomComment = "";
    setText("randomCommentText", "ยังไม่มี ลองเปลี่ยนหัวข้อหรือภาษา");
    return;
  }

  currentRandomComment = pickDifferent(comments, currentRandomComment);
  setText("randomCommentText", currentRandomComment || "—");
}

function copyCurrentComment() {
  copyText(currentRandomComment);
}

function copyAndOpenPost() {
  if (!currentCommentPost || !currentCommentPost.postUrl) return;
  if (currentRandomComment) copyText(currentRandomComment, "คัดลอกแล้ว วางได้เลย ✓");
  window.open(currentCommentPost.postUrl, "_blank", "noopener,noreferrer");
}

function pickDifferent(items, current) {
  let pool = items;
  if (items.length > 1 && current) {
    const different = items.filter((item) => String(item.text || "").trim() !== current);
    if (different.length) pool = different;
  }
  const selected = pool[Math.floor(Math.random() * pool.length)];
  return selected ? String(selected.text || "").trim() : "";
}

function copyText(text, successMessage) {
  const message = successMessage || "คัดลอกแล้ว ✓";
  if (!text) {
    showToast("ยังไม่มีคอมเมนต์");
    return;
  }

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(
      () => showToast(message),
      () => fallbackCopy(text, message),
    );
  } else {
    fallbackCopy(text, message);
  }
}

function fallbackCopy(text, message) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.cssText = "position:fixed;opacity:0;top:0;left:0";
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (error) {
    ok = false;
  }
  textarea.remove();
  showToast(ok ? message : "คัดลอกไม่ได้ กดค้างที่ข้อความแทน");
}

/* =========================================================
   Insights
   ========================================================= */
function renderInsightPosts() {
  const container = document.getElementById("insightPosts");
  if (!container) return;

  const posts = getPosts();
  if (!posts.length) {
    container.innerHTML = createEmptyState("ยังไม่มีข้อมูล");
    return;
  }

  container.innerHTML = posts
    .map(function (post) {
      return `
        <article class="card insight-row">
          <h3>${escapeHtml(post.title || post.postId || "Untitled Post")}</h3>
          <small>${escapeHtml(post.contentType || "Post")} · ${escapeHtml(post.brand || "—")}</small>
          <div class="insight-values">
            <div><span>COMMENTS</span><strong>${formatCompactMetric(post.comments)}</strong></div>
            <div><span>LIKES</span><strong>${formatCompactMetric(post.likes)}</strong></div>
            <div><span>VIEWS</span><strong>${formatCompactMetric(post.views)}</strong></div>
            <div><span>REPOSTS</span><strong>${formatCompactMetric(post.saves)}</strong></div>
            <div><span>SHARES</span><strong>${formatCompactMetric(post.shares)}</strong></div>
          </div>
        </article>`;
    })
    .join("");
}

// โหลด Chart.js เฉพาะตอนเปิดหน้า Insights เท่านั้น
function loadChartJs() {
  if (window.Chart) return Promise.resolve();
  if (chartJsPromise) return chartJsPromise;

  chartJsPromise = new Promise(function (resolve, reject) {
    const script = document.createElement("script");
    script.src = CHART_JS_URL;
    script.async = true;
    script.onload = resolve;
    script.onerror = function () {
      chartJsPromise = null;
      reject(new Error("Chart.js failed to load"));
    };
    document.head.appendChild(script);
  });
  return chartJsPromise;
}

function renderTrendIfNeeded() {
  if (!dashboardData || (!chartDirty && trendChart)) return;

  const loadingEl = document.getElementById("chartLoading");
  if (loadingEl && !trendChart) {
    loadingEl.hidden = false;
    loadingEl.textContent = "กำลังโหลด…";
  }

  loadChartJs().then(
    function () {
      if (loadingEl) loadingEl.hidden = true;
      chartDirty = false;
      renderTrend(dashboardData.history || []);
    },
    function () {
      if (loadingEl) loadingEl.textContent = "โหลดกราฟไม่สำเร็จ";
    },
  );
}

const TREND_METRICS = [
  { key: "comments", label: "คอมเมนต์", color: "#1f78cc" },
  { key: "likes", label: "ไลก์", color: "#f2668b" },
  { key: "views", label: "วิว", color: "#17a58f" },
  { key: "shares", label: "แชร์", color: "#8b5cf6" },
  { key: "saves", label: "รีโพสต์", color: "#eaa300" },
];
const TREND_ROUND_GAP = 2 * 60 * 1000; // บันทึกห่างกันไม่เกิน 2 นาที = รอบเดียวกัน
const TREND_MIN_COVERAGE = 0.8; // เริ่มกราฟเมื่อมีข้อมูลอย่างน้อย 80% ของโพสต์
let trendMetric = "comments";

// ยอดรวมของทุกโพสต์ในแต่ละรอบที่บันทึก
// - โพสต์ที่รอบนั้นไม่มีข้อมูล ใช้ค่าล่าสุดก่อนหน้า
// - โพสต์ที่เพิ่มเข้ามาทีหลัง ใช้ค่าแรกที่บันทึกแทนช่วงก่อนหน้า ยอดรวมจะได้ไม่กระโดด
function buildTrendPoints(history, posts, key) {
  const postIds = new Set(posts.map((post) => String(post.postId)));
  const rows = (history || [])
    .filter((row) => postIds.has(String(row.postId)) && hasMetricValue(row[key]))
    .map((row) => ({ id: String(row.postId), time: getTimeValue(row.recordedAt), value: Number(row[key]) }))
    .filter((row) => row.time)
    .sort((a, b) => a.time - b.time);
  if (!rows.length) return [];

  const latest = new Map();
  rows.forEach(function (row) {
    if (!latest.has(row.id)) latest.set(row.id, row.value);
  });
  const needed = Math.ceil(latest.size * TREND_MIN_COVERAGE);
  let total = 0;
  latest.forEach((value) => (total += value));

  const seen = new Set();
  const points = [];
  rows.forEach(function (row, index) {
    total += row.value - latest.get(row.id);
    latest.set(row.id, row.value);
    seen.add(row.id);

    const next = rows[index + 1];
    const roundEnded = !next || next.time - row.time > TREND_ROUND_GAP;
    if (roundEnded && seen.size >= needed) points.push({ time: row.time, total: total });
  });
  return points;
}

// ป้ายเวลา 4 จุด ห่างเท่ากันตั้งแต่ต้นจนจบ
function setTimeTicks(axis) {
  const span = axis.max - axis.min;
  axis.ticks = span > 0 ? [0, 1, 2, 3].map((step) => ({ value: axis.min + (span * step) / 3 })) : [{ value: axis.min }];
}

function setTrendMetric(key) {
  trendMetric = key;
  if (dashboardData) renderTrend(dashboardData.history || []);
}

function renderTrendChips(metrics) {
  const container = document.getElementById("trendMetrics");
  container.innerHTML = metrics
    .map(function (metric) {
      const active = metric.key === trendMetric;
      return `<button class="chip${active ? " active" : ""}" type="button" aria-pressed="${active}" onclick="setTrendMetric('${metric.key}')">${metric.label}</button>`;
    })
    .join("");
}

function renderTrend(history) {
  const canvas = document.getElementById("trendChart");
  if (!canvas || !window.Chart) return;

  const posts = getPosts();
  // แสดงเฉพาะตัวเลขที่มีข้อมูลจริง
  const available = TREND_METRICS.filter((metric) => (history || []).some((row) => hasMetricValue(row[metric.key])));
  const metric = available.find((item) => item.key === trendMetric) || available[0];
  if (metric) trendMetric = metric.key;
  renderTrendChips(available);

  const points = metric ? buildTrendPoints(history, posts, metric.key) : [];
  const emptyEl = document.getElementById("chartLoading");
  emptyEl.hidden = points.length > 0;
  if (!points.length) emptyEl.textContent = "ยังไม่มีข้อมูล";
  canvas.style.visibility = points.length ? "visible" : "hidden";

  if (points.length) {
    const first = points[0];
    const last = points[points.length - 1];
    const change = last.total - first.total;
    setText("trendTotal", formatNumber(last.total));
    setText(
      "trendChange",
      (change >= 0 ? "+" : "−") + formatNumber(Math.abs(change)) + " ตั้งแต่ " + formatChartDate(new Date(first.time).toISOString()),
    );
  } else {
    setText("trendTotal", "—");
    setText("trendChange", "");
  }

  const datasets = [
    {
      label: metric ? metric.label : "",
      data: points.map((point) => ({ x: point.time, y: point.total })),
      borderColor: metric ? metric.color : "#1f78cc",
      backgroundColor: metric ? metric.color : "#1f78cc",
      borderWidth: 2,
      pointRadius: points.length > 40 ? 0 : 3,
      pointHoverRadius: 5,
      tension: 0,
    },
  ];

  if (trendChart) {
    trendChart.data.datasets = datasets;
    trendChart.update("none");
    return;
  }

  const font = { family: "Bai Jamjuree, sans-serif", size: 11 };

  trendChart = new Chart(canvas, {
    type: "line",
    data: { datasets: datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      normalized: true,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#17324d",
          titleColor: "#ffffff",
          bodyColor: "#d6eefb",
          padding: 10,
          titleFont: font,
          bodyFont: font,
          callbacks: {
            title: (items) => (items.length ? formatChartDate(items[0].parsed.x) : ""),
            label: (ctx) => ctx.dataset.label + ": " + formatNumber(ctx.parsed.y),
          },
        },
      },
      scales: {
        x: {
          type: "linear", // เว้นระยะตามเวลาจริง
          bounds: "data",
          border: { display: false },
          grid: { display: false },
          ticks: { color: "#506579", font: font, maxTicksLimit: 4, autoSkipPadding: 12, maxRotation: 0, callback: (value) => formatChartDate(value) },
          afterBuildTicks: setTimeTicks,
        },
        y: {
          grace: "10%", // ไม่เริ่มจาก 0 จะได้เห็นการเปลี่ยนแปลง
          border: { display: false },
          grid: { color: "rgba(114,81,69,.08)" },
          ticks: { color: "#506579", font: font, precision: 0, maxTicksLimit: 6, callback: (value) => formatNumber(value) },
        },
      },
    },
  });
}

/* =========================================================
   Knowledge
   ========================================================= */
const KNOWLEDGE = {
  emv: {
    title: "EMV",
    subtitle: "Earned Media Value",
    body: `
      <p>มูลค่าสื่อที่แบรนด์ได้จากการถูกเห็นและ engagement ไม่ได้ดูแค่ยอดไลก์หรือคอมเมนต์</p>
      <div class="knowledge-block"><strong>จำง่าย ๆ</strong>โพสต์ของ <strong>วอนบิน</strong> ยิ่งมีคนเห็นและมีส่วนร่วมมาก มูลค่ายิ่งสูง</div>
      <div class="formula">Exposure / Engagement × Assigned Value = Estimated EMV</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ</b><strong>ไลก์ คอมเมนต์ รีโพสต์บน Instagram</strong> แบบมีส่วนร่วมจริง ไม่ spam ไม่ปั๊มตัวเลข</div>`,
  },

  miv: {
    title: "MIV®",
    subtitle: "Media Impact Value®",
    body: `
      <p>มูลค่าที่โพสต์หนึ่งสร้างได้จากการถูกเห็นและพูดถึง</p>
      <div class="knowledge-block"><strong>ไม่ใช่แค่ Likes + Comments</strong>ดูทั้งปริมาณและคุณภาพ ว่าสื่อพูดถึง <strong>วอนบิน</strong> แล้วได้ผลแค่ไหน</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ</b>มีส่วนร่วมกับโพสต์ของสื่อ เริ่มจากสื่อใหญ่ไปเล็ก พูดถึงศิลปิน งาน หรือ Fashion Week ให้ตรงเรื่อง ไม่ spam</div>`,
  },

  sov: {
    title: "SOV",
    subtitle: "Share of Voice",
    body: `
      <p><strong>วอนบิน</strong> ถูกพูดถึงเป็นสัดส่วนเท่าไร เทียบกับศิลปินหรือ Ambassador คนอื่นในงานหรือช่วงเวลาเดียวกัน</p>
      <div class="knowledge-block"><strong>จำง่าย ๆ</strong>ยิ่งชื่อ <strong>Wonbin / 원빈 / วอนบิน</strong> ถูกพูดถึงคู่กับ CHANEL และ Fashion Week มาก SOV ยิ่งมีโอกาสสูง</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ</b>พูดถึง <strong>Wonbin + CHANEL + Fashion Week</strong> แชร์โพสต์จาก Official / Media คุยเรื่องลุค, Performance หรือ Airport Look แบบเป็นธรรมชาติ ไม่ spam</div>`,
  },

  aiv: {
    title: "AIV",
    subtitle: "AI Visibility",
    body: `
      <p>วัดว่า <strong>AI พูดถึงและนำเสนอแบรนด์อย่างไร</strong> ในคำตอบ</p>
      <div class="knowledge-block"><strong>สำหรับ WONBIN × CHANEL</strong>เวลา AI พูดถึง CHANEL หรือ Fashion Week มี <strong>วอนบิน</strong> อยู่ในนั้นไหม และพูดถึงอย่างไร</div>
      <div class="knowledge-block"><strong>ต่างจาก MIV® ยังไง?</strong>MIV® วัดผลจากสื่อ<br>AIV วัดจากคำตอบของ AI</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ</b>โพสต์ข้อมูลที่ <strong>ถูกต้อง ครบ และตรงกัน</strong> เช่น WONBIN + CHANEL + ชื่องาน และช่วยดันบทความจากสื่อ เพราะ AI ใช้อ้างอิง</div>`,
  },
};

function openKnowledge(type) {
  const item = KNOWLEDGE[type];
  if (!item) return;

  setText("knowledgeTitle", item.title);
  setText("knowledgeSubtitle", item.subtitle);
  document.getElementById("knowledgeBody").innerHTML = item.body;
  openModal("knowledgeModal");
}

function closeKnowledge() {
  closeModal("knowledgeModal");
}

function handleKnowledgeOverlay(event) {
  if (event.target && event.target.id === "knowledgeModal") closeKnowledge();
}

/* =========================================================
   Modal helpers
   ========================================================= */
let lastFocused = null;

function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  lastFocused = document.activeElement;
  modal.classList.add("active");
  document.body.style.overflow = "hidden";
  const closeButton = modal.querySelector(".close-btn");
  if (closeButton) closeButton.focus({ preventScroll: true });
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove("active");
  if (!isAnyModalOpen()) {
    document.body.style.overflow = "";
    if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
  }
}

function isAnyModalOpen() {
  return Boolean(document.querySelector(".modal-overlay.active"));
}

document.addEventListener("keydown", function (event) {
  if (event.key !== "Escape") return;
  if (document.getElementById("commentModal").classList.contains("active")) {
    closeCommentModal();
  } else if (document.getElementById("knowledgeModal").classList.contains("active")) {
    closeKnowledge();
  }
});

/* =========================================================
   Data helpers
   ========================================================= */
function getPosts() {
  return dashboardData && Array.isArray(dashboardData.posts) ? dashboardData.posts : [];
}

function getPostTarget(post) {
  if (hasMetricValue(post.commentTarget) && Number(post.commentTarget) > 0) {
    return Number(post.commentTarget);
  }
  const globalMetric = dashboardData && dashboardData.metrics ? dashboardData.metrics.comments : null;
  if (globalMetric && hasMetricValue(globalMetric.target)) {
    return Number(globalMetric.target);
  }
  return 0;
}

function getPostProgress(post) {
  if (hasMetricValue(post.commentProgress)) return Number(post.commentProgress);
  if (!hasMetricValue(post.comments)) return null;
  const target = getPostTarget(post);
  if (target <= 0) return null;
  return (Number(post.comments) / target) * 100;
}

function getPostLeft(post) {
  if (hasMetricValue(post.commentLeft)) return Math.max(Number(post.commentLeft), 0);
  if (!hasMetricValue(post.comments)) return null;
  const target = getPostTarget(post);
  if (target <= 0) return null;
  return Math.max(target - Number(post.comments), 0);
}

function normalizePriority(post) {
  if (["high", "medium", "complete", "unavailable"].includes(post.priority)) {
    return post.priority;
  }
  const progress = getPostProgress(post);
  if (!hasMetricValue(progress)) return "unavailable";
  if (Number(progress) >= 80) return "complete";
  if (Number(progress) >= 60) return "medium";
  return "high";
}

// ลำดับใน FOCUS_ACCOUNTS (-1 = ไม่ได้อยู่ในรายชื่อ)
function getFocusIndex(post) {
  const account = String(post.brand || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/^korea/, "");
  return FOCUS_ACCOUNTS.findIndex((name) => account.startsWith(name));
}

function isFocusPost(post) {
  return getFocusIndex(post) >= 0;
}

function getFocusRank(post) {
  return needsFocus(post) ? getFocusIndex(post) : FOCUS_ACCOUNTS.length;
}

// ใกล้เป้าแล้วไม่ต้องดันก่อน ให้ที่กับโพสต์อื่น
function needsFocus(post) {
  return isFocusPost(post) && normalizePriority(post) !== "complete";
}

function sortPostsByPriority(posts) {
  const order = { high: 0, medium: 1, complete: 2, unavailable: 3 };
  return [...posts].sort(function (a, b) {
    const focusDiff = getFocusRank(a) - getFocusRank(b);
    if (focusDiff) return focusDiff;
    const diff = order[normalizePriority(a)] - order[normalizePriority(b)];
    if (diff) return diff;
    const aProgress = getPostProgress(a);
    const bProgress = getPostProgress(b);
    return (
      (hasMetricValue(aProgress) ? Number(aProgress) : 999999) -
      (hasMetricValue(bProgress) ? Number(bProgress) : 999999)
    );
  });
}

function getPriorityLabel(priority) {
  switch (priority) {
    case "high":
      return "ต้องดัน";
    case "medium":
      return "กำลังไป";
    case "complete":
      return "ใกล้เป้า";
    default:
      return "ไม่มีข้อมูล";
  }
}

/* =========================================================
   Generic helpers
   ========================================================= */
function fillSelect(id, values, allLabel) {
  const select = document.getElementById(id);
  if (!select) return;

  const previous = select.value;
  const options = [];
  if (allLabel) options.push(new Option(allLabel, "ALL"));
  values.forEach(function (value) {
    if (value) options.push(new Option(value, value));
  });
  select.replaceChildren(...options);

  if (previous && options.some((option) => option.value === previous)) {
    select.value = previous;
  }
}

function hasMetricValue(value) {
  return !(value === null || value === undefined || value === "" || isNaN(Number(value)));
}

function formatMetric(value) {
  return hasMetricValue(value) ? Number(value).toLocaleString("en-US") : "—";
}

const formatNumber = formatMetric;

function formatCompactMetric(value) {
  return hasMetricValue(value) ? formatCompactNumber(value) : "—";
}

function formatCompactNumber(value) {
  if (!hasMetricValue(value)) return "—";
  const number = Number(value);
  if (Math.abs(number) >= 1000000) return (number / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  if (Math.abs(number) >= 1000) return (number / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return number.toLocaleString("en-US");
}

function formatPercent(value) {
  if (!hasMetricValue(value)) return "—";
  return Math.round(Number(value) * 10) / 10 + "%";
}

function clampPercent(value) {
  return Math.min(Math.max(Number(value || 0), 0), 100);
}

function unique(values) {
  return [
    ...new Set(
      values.filter((value) => value !== null && value !== undefined && String(value).trim() !== ""),
    ),
  ];
}

function getSelectValue(id, fallback) {
  const element = document.getElementById(id);
  return element ? element.value : fallback;
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function getTimeValue(value) {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return isNaN(time) ? 0 : time;
}

const chartDateFormatter = new Intl.DateTimeFormat("th-TH", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function formatChartDate(value) {
  const date = new Date(value);
  return isNaN(date.getTime()) ? "—" : chartDateFormatter.format(date);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function createEmptyState(text) {
  return `<div class="empty">${escapeHtml(text)}</div>`;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("active");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("active"), 2000);
}
