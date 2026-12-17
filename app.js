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
    if (manual) showToast("อัปเดตข้อมูลแล้ว ✓");
  } catch (error) {
    console.error("Dashboard error:", error);
    const message = error && error.name === "AbortError" ? "เซิร์ฟเวอร์ตอบช้า" : "โหลดไม่สำเร็จ";

    if (dashboardData) {
      setSyncState("error", message + " · แสดงข้อมูลเดิม");
    } else {
      setSyncState("error", message);
      showLoadError();
    }
    if (manual) showToast(message + " ลองใหม่อีกครั้ง");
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
    '<div class="empty">โหลดข้อมูลไม่สำเร็จ<br><button class="btn btn-dark" style="margin-top:12px" type="button" onclick="manualRefresh()">ลองใหม่</button></div>';
  ["homePriorityList", "postsGrid", "insightPosts"].forEach(function (id) {
    const element = document.getElementById(id);
    if (element) element.innerHTML = html;
  });
}

/* =========================================================
   Render
   ========================================================= */
function renderDashboard() {
  const data = dashboardData || {};

  setText("campaignTitle", data.campaign || "WONBIN × CHANEL");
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
  fillSelect("brandFilter", unique(posts.map((post) => post.brand)), "ทุกแบรนด์");
  fillSelect("contentFilter", unique(posts.map((post) => post.contentType)), "ทุกประเภท");
}

function setupHomeCampaignFilter() {
  fillSelect("homeCampaignFilter", unique(getPosts().map((post) => post.brand)), "ทุกแคมเปญ");
}

function setPriorityFilter(value) {
  priorityFilter = value;
  document.querySelectorAll("[data-priority]").forEach(function (button) {
    button.classList.toggle("active", button.dataset.priority === value);
  });
  renderPostsPage();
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
  renderCardList("homePriorityList", posts, "ยังไม่มีโพสต์ที่กำลังติดตาม");
  setText("homePostCount", posts.length);
}

function renderPostsPage() {
  const posts = sortPostsByPriority(getFilteredPosts());
  renderCardList("postsGrid", posts, "ไม่พบโพสต์ที่ตรงกับตัวกรอง");
  updatePostSummary(posts);
}

function renderCardList(id, posts, emptyText) {
  const container = document.getElementById(id);
  if (!container) return;

  if (!posts.length) {
    container.innerHTML = createEmptyState(emptyText);
    return;
  }

  const fragment = document.createDocumentFragment();
  posts.forEach(function (post) {
    fragment.appendChild(createPostCard(post));
  });
  container.replaceChildren(fragment);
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

  const thumb = imageUrl
    ? `<img src="${escapeHtml(imageUrl)}" alt="" width="60" height="60" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`
    : "📷";

  card.className = "post-card priority-" + priority;
  card.innerHTML = `
    <div class="post-top">
      <div class="post-thumb">${thumb}</div>
      <div class="post-head">
        <div class="post-title">${escapeHtml(brand)} <span>· ${escapeHtml(title)}</span></div>
        <div class="post-meta">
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
      <div class="progress-label">${hasMetricValue(progress) ? formatPercent(progress) + " ของเป้า" : "ไม่มีข้อมูลเป้าหมาย"}</div>
    </div>

    <div class="btn-row">
      <button type="button" class="btn btn-dark" data-comment-post>✎ สุ่มคอมเมนต์</button>
      ${
        post.postUrl
          ? `<a class="btn btn-outline" href="${escapeHtml(post.postUrl)}" target="_blank" rel="noopener noreferrer">เปิด IG ↗</a>`
          : `<button type="button" class="btn btn-outline" disabled>ไม่มีลิงก์</button>`
      }
    </div>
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
  return dashboardData && Array.isArray(dashboardData.twitterPosts) ? dashboardData.twitterPosts : [];
}

function renderTwitterPosts() {
  const container = document.getElementById("twitterPostList");
  if (!container) return;

  const posts = getTwitterPosts();
  if (!posts.length) {
    container.innerHTML = createEmptyState("ยังไม่มีโพสต์ 𝕏 ในตอนนี้");
    return;
  }

  container.innerHTML = posts
    .map(function (post) {
      const title = post.title || post.postId || "Twitter / X Post";
      const link = post.postUrl
        ? `<a class="btn btn-dark" href="${escapeHtml(post.postUrl)}" target="_blank" rel="noopener noreferrer">เปิด ↗</a>`
        : "";
      return `
        <article class="x-card">
          <div class="x-icon">𝕏</div>
          <div class="x-info">
            <strong>${escapeHtml(title)}</strong>
            <small>${escapeHtml(post.postId || "")}</small>
          </div>
          ${link}
        </article>`;
    })
    .join("");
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
    setText("twitterRandomComment", dashboardData ? "ยังไม่มีคอมเมนต์สำหรับ 𝕏" : "กำลังโหลด…");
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
    setText("randomCommentText", "ไม่มีคอมเมนต์สำหรับหัวข้อและภาษาที่เลือก");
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
  if (currentRandomComment) copyText(currentRandomComment, "คัดลอกแล้ว — วางในช่องคอมเมนต์ได้เลย ✓");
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
  const message = successMessage || "คัดลอกคอมเมนต์แล้ว ✓";
  if (!text) {
    showToast("ยังไม่มีคอมเมนต์ให้คัดลอก");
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
  showToast(ok ? message : "คัดลอกไม่สำเร็จ กดค้างที่ข้อความเพื่อคัดลอก");
}

/* =========================================================
   Insights
   ========================================================= */
function renderInsightPosts() {
  const container = document.getElementById("insightPosts");
  if (!container) return;

  const posts = getPosts();
  if (!posts.length) {
    container.innerHTML = createEmptyState("ยังไม่มีข้อมูล Insight");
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
    loadingEl.textContent = "กำลังโหลดกราฟ…";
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

function renderTrend(history) {
  const canvas = document.getElementById("trendChart");
  if (!canvas || !window.Chart) return;

  const grouped = new Map();
  const metrics = ["likes", "comments", "views", "shares", "saves"];

  (history || []).forEach(function (row) {
    const time = getTimeValue(row.recordedAt);
    if (!time) return;

    let point = grouped.get(time);
    if (!point) {
      point = { time: time, label: formatChartDate(row.recordedAt) };
      grouped.set(time, point);
    }
    metrics.forEach(function (key) {
      if (hasMetricValue(row[key])) {
        point[key] = (point[key] || 0) + Number(row[key]);
      }
    });
  });

  const points = Array.from(grouped.values()).sort((a, b) => a.time - b.time);
  const series = [
    ["Likes", "likes", "#ff3fd2"],
    ["Comments", "comments", "#5f8f0a"],
    ["Views", "views", "#14a3b8"],
    ["Shares", "shares", "#8b5cf6"],
    ["Reposts", "saves", "#f59e0b"],
  ];

  const labels = points.map((point) => point.label);
  const datasets = series.map(function (item) {
    return {
      label: item[0],
      data: points.map((point) => (point[item[1]] === undefined ? null : point[item[1]])),
      borderColor: item[2],
      backgroundColor: item[2],
      borderWidth: 2,
      pointRadius: points.length > 40 ? 0 : 2,
      pointHoverRadius: 4,
      tension: 0.35,
      spanGaps: false,
    };
  });

  if (trendChart) {
    trendChart.data.labels = labels;
    trendChart.data.datasets = datasets;
    trendChart.update("none");
    return;
  }

  const font = { family: "Bai Jamjuree, sans-serif", size: 11 };

  trendChart = new Chart(canvas, {
    type: "line",
    data: { labels: labels, datasets: datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      normalized: true,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#d81bac",
          titleColor: "#fffaf0",
          bodyColor: "#ece1c8",
          padding: 10,
          titleFont: font,
          bodyFont: font,
          callbacks: {
            label: (ctx) => ctx.dataset.label + ": " + formatCompactNumber(ctx.parsed.y),
          },
        },
      },
      scales: {
        x: {
          border: { display: false },
          grid: { display: false },
          ticks: { color: "#7a7064", font: font, maxTicksLimit: 5, maxRotation: 0 },
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: "rgba(114,81,69,.08)" },
          ticks: { color: "#7a7064", font: font, callback: (value) => formatCompactNumber(value) },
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
    badge: "VALUE METRIC",
    title: "EMV",
    subtitle: "Earned Media Value",
    body: `
      <p>EMV หรือ Earned Media Value คือการประเมินมูลค่าทางสื่อที่เกิดจาก Exposure หรือ Engagement ที่แบรนด์ได้รับโดยไม่ได้มองเพียงยอด Interaction อย่างเดียว</p>
      <div class="knowledge-block"><strong>จำง่าย ๆ</strong>Content ของ <strong>วอนบิน</strong> สร้าง Exposure และ Engagement ได้มากแค่ไหนก็จะมีค่ามากเท่านั้น</div>
      <div class="formula">Exposure / Engagement × Assigned Value = Estimated EMV</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ:</b>เน้น quality + genuine engagement(การมีส่นร่วมจริง ๆ ไม่ใช่การ spam) <strong>likes / comments / reposts บน Instagram มากกว่าการปั๊มตัวเลข</strong></div>`,
  },

  miv: {
    badge: "INDUSTRY METRIC",
    title: "MIV®",
    subtitle: "Media Impact Value®",
    body: `
      <p>Media Impact Value® เป็นการประเมินว่าโพสต์หนึ่งสร้างมูลค่าจากการถูกเห็นและพูดถึงมากแค่ไหน</p>
      <div class="knowledge-block"><strong>ไม่ใช่แค่ Likes + Comments</strong>แต่ใช้หลายปัจจัยทั้งเชิงปริมาณและเชิงคุณภาพในการประเมินว่าสื่อพูดถึง <strong>วอนบิน</strong> แล้วสร้างผลลัพธ์มากแค่ไหน</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ:</b>ให้ engagement เกิดขึ้นจริง(ไม่ spam) กับโพสต์ของสื่อต่าง ๆจากสื่อใหญ่>เล็กและทำให้โพสต์มี context เกี่ยวกับศิลปิน / งาน/ Fashion Week จริง ๆ (เกี่ยวข้องกับงานนั้น ๆ โดยตรง)</div>
    `,
  },

  sov: {
    badge: "VISIBILITY METRIC",
    title: "SOV",
    subtitle: "Share of Voice",
    body: `
    <p>SOV หรือ Share of Voice ใช้ดูว่า <strong>วอนบิน</strong> มีสัดส่วนการถูกพูดถึงมากแค่ไหน เมื่อเทียบกับศิลปิน / Celebrity / Ambassador คนอื่น ๆ ภายในช่วงเวลา งาน หรือ Conversation เดียวกัน</p>
    <div class="knowledge-block">
      <strong>จำง่าย ๆ</strong>ยิ่งชื่อ <strong>Wonbin / 원빈 / วอนบิน</strong> ถูกพูดถึงใน Conversation ที่เกี่ยวข้องกับ CHANEL และ Fashion Week มากเท่าไร Share of Voice ก็มีโอกาสสูงขึ้น
    </div>
    <div class="knowledge-warning">
      <b>ที่ต้องทำ:</b> สร้าง Conversation ที่เกี่ยวข้องจริง เช่น พูดถึง <strong>Wonbin + CHANEL + Fashion Week</strong>, แชร์โพสต์จาก Official / Media และพูดถึงลุค, Performance, Airport Look หรือโมเมนต์ที่เกี่ยวข้องกับงานโดยเน้นการพูดคุยที่เป็นธรรมชาติและไม่ Spam
    </div>
  `,
  },

  aiv: {
    badge: "AI VISIBILITY METRIC",
    title: "AIV",
    subtitle: "AI Visibility",
    body: `
    <p>
      AIV หรือ AI Visibility เป็น Metric ใหม่ที่ใช้วัดว่า
      <strong>Brand ถูกมองเห็นและถูกนำเสนออย่างไรในคำตอบของ AI / LLM</strong></p>

    <div class="knowledge-block">
      <strong>สำหรับ WONBIN × CHANEL</strong>AIV ช่วยมองว่าเมื่อ AI พูดถึง CHANEL, Fashion Week หรือเหตุการณ์ที่เกี่ยวข้อง <strong>วอนบินถูกเชื่อมโยงและปรากฏอยู่ใน Conversation เหล่านั้นอย่างไร</strong>
    </div>

    <div class="knowledge-block">
      <strong>ต่างจาก MIV® ยังไง?</strong>MIV® → วัด Impact และ Visibility ที่เกิดจาก Media Coverage<br>
      AIV → มอง Visibility และการนำเสนอ Brand ภายในคำตอบของ AI / LLM
    </div>

    <div class="knowledge-warning">
      <b>ที่ต้องทำ:</b>เน้นข้อมูลที่ <strong>ถูกต้อง มี Context และมีความสอดคล้องกัน</strong> เช่น WONBIN + CHANEL + Event / Fashion Weekรวมถึงสนับสนุน Editorial และ Earned Media ที่มีเนื้อหาเกี่ยวข้องจริง เพราะแหล่งข้อมูลเหล่านี้มีบทบาทต่อสิ่งที่ AI นำไปอ้างอิงและใช้สร้างคำตอบ
    </div>
  `,
  },
};

function openKnowledge(type) {
  const item = KNOWLEDGE[type];
  if (!item) return;

  setText("knowledgeBadge", item.badge);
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

function sortPostsByPriority(posts) {
  const order = { high: 0, medium: 1, complete: 2, unavailable: 3 };
  return [...posts].sort(function (a, b) {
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
