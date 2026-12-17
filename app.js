
const API_URL =
  "https://script.google.com/macros/s/AKfycbxDtC13hJaa3KxAUZBXuwawXrcz-Fwbfvm_sM_ouaGjk8Vb4aDtRDBjFWKR1uCSJ4Ex/exec";
let dashboardData = null;

let currentTab = "home";

let priorityFilter = "all";

let currentCommentCategory = "";

let currentRandomComment = "";

let currentCommentPost = null;

let trendChart = null;

let autoRefreshTimer = null;

let toastTimer = null;


document.addEventListener("DOMContentLoaded", function () {
  switchTab("home", false);
  loadDashboard();
});


async function fetchDashboard() {
  const response = await fetch(`${API_URL}?action=dashboard`);

  if (!response.ok) {
    throw new Error(`Unable to load dashboard (${response.status})`);
  }

  return await response.json();
}

const DASHBOARD_LOCAL_CACHE_KEY = "wonbin_dashboard_cache";

async function loadDashboard() {
  setLoading(true);

  try {
    const data = await fetchDashboard();

    dashboardData = data || {};

    renderDashboard();

    setupAutoRefresh(
      dashboardData.autoRefreshSeconds
    );
  } catch (error) {
    console.error("Dashboard error:", error);

    alert(
      error?.message ||
      "Unable to load dashboard"
    );
  } finally {
    setLoading(false);
  }
}


function renderDashboard() {
  const data = dashboardData || {};

  setText("campaignTitle", data.campaign || "WONBIN × CHANEL");
  setText("lastUpdated", data.updatedAt || "—");
  setText("navUpdated", data.updatedAt || "—");
  setText(
    "refreshText",
    data.autoRefreshSeconds ? data.autoRefreshSeconds + " sec" : "—",
  );

  renderMetrics(data.metrics || {});
  renderHealth(data.health || {});

  setupPostFilters();
  setupHomeCampaignFilter();
  renderHomePriority();
  renderPostsPage();
  renderInsightPosts();

  if (currentTab === "insights") {
    setTimeout(function () {
      renderTrend(data.history || []);
    }, 80);
  }
}


function switchTab(tab, scrollTop = true) {
  currentTab = tab;

  document.querySelectorAll("[data-tab-page]").forEach(function (page) {
    page.classList.toggle("active", page.dataset.tabPage === tab);
  });

  document.querySelectorAll("[data-tab-button]").forEach(function (button) {
    button.classList.toggle("active", button.dataset.tabButton === tab);
  });

  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (tab === "insights" && dashboardData) {
    setTimeout(function () {
      renderTrend(dashboardData.history || []);
    }, 80);
  }
}


function renderMetrics(metrics) {
  renderMetric("comments", metrics.comments);
  renderMetric("likes", metrics.likes);
  renderMetric("views", metrics.views);
  renderMetric("shares", metrics.shares);
  renderMetric("saves", metrics.saves);
}

function renderMetric(name, metric) {
  const value = document.getElementById(name);
  const target = document.getElementById(name + "Target");
  const percent = document.getElementById(name + "Percent");
  const progress = document.getElementById(name + "Progress");

  if (!value || !target || !percent || !progress) {
    return;
  }

  if (!metric || metric.available === false) {
    value.textContent = "—";
    target.textContent = "Data unavailable";
    percent.textContent = "";
    progress.style.width = "0%";
    return;
  }

  value.textContent = formatCompactNumber(metric.actual);

  if (Number(metric.target || 0) > 0) {
    target.textContent = "Target " + formatCompactNumber(metric.target);
    percent.textContent = formatPercent(metric.progress);
  } else {
    target.textContent = "No target";
    percent.textContent = "";
  }

  progress.style.width = clampPercent(metric.progress) + "%";
}

function renderHealth(health) {
  const progress = hasMetricValue(health.progress)
    ? Number(health.progress)
    : null;
  const progressText = progress === null ? "—" : formatPercent(progress);

  setText("heroProgress", progressText);
  setText("healthProgress", progressText);
  setText("healthRingValue", progressText);

  setText(
    "healthRemaining",
    hasMetricValue(health.remaining)
      ? formatCompactNumber(health.remaining)
      : "—",
  );

  setText(
    "healthNearTarget",
    Number(health.nearTarget || 0) + "/" + Number(health.totalTracked || 0),
  );

  setRingProgress("heroRing", progress, "#4e8e51");
  setRingProgress("healthRing", progress, "#789bd0");
}

function setRingProgress(id, value, color) {
  const element = document.getElementById(id);

  if (!element) {
    return;
  }

  const progress = hasMetricValue(value) ? clampPercent(value) : 0;

  element.style.background =
    "conic-gradient(" +
    color +
    " 0%," +
    color +
    " " +
    progress +
    "%," +
    "rgba(255,255,255,.65) " +
    progress +
    "%," +
    "rgba(255,255,255,.65) 100%)";
}

function setupPostFilters() {
  const posts = getPosts();

  fillSelect(
    "brandFilter",
    unique(
      posts.map(function (post) {
        return post.brand;
      }),
    ),
    "All brands",
  );
  fillSelect(
    "contentFilter",
    unique(
      posts.map(function (post) {
        return post.contentType;
      }),
    ),
    "All content",
  );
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
    if (
      priorityFilter !== "all" &&
      normalizePriority(post) !== priorityFilter
    ) {
      return false;
    }

    if (brand !== "ALL" && post.brand !== brand) {
      return false;
    }

    if (content !== "ALL" && post.contentType !== content) {
      return false;
    }

    return true;
  });
}

function setupHomeCampaignFilter() {
  const posts = getPosts();
  fillSelect(
    "homeCampaignFilter",
    unique(
      posts.map(function (post) {
        return post.brand;
      }),
    ),
    "All Campaigns",
  );
}

function getHomeFilteredPosts() {
  const brand = getSelectValue("homeCampaignFilter", "ALL");
  return getPosts().filter(function (post) {
    return brand === "ALL" || post.brand === brand;
  });
}

function renderPriorityCounts() {
  const counts = { high: 0, medium: 0, complete: 0 };

  getPosts().forEach(function (post) {
    const priority = normalizePriority(post);
    if (counts[priority] !== undefined) {
      counts[priority]++;
    }
  });

  setText("countHigh", counts.high);
  setText("countMedium", counts.medium);
  setText("countComplete", counts.complete);
}

function updateHomeSummary(posts) {
  setText("homePostCount", posts.length);

  const available = posts.filter(function (post) {
    return hasMetricValue(getPostProgress(post));
  });

  if (!available.length) {
    setText("homeTotalLeft", "—");
    setText("homeAverageProgress", "—");
    return;
  }

  const totalLeft = available.reduce(function (sum, post) {
    const left = getPostLeft(post);
    return sum + (hasMetricValue(left) ? Number(left) : 0);
  }, 0);

  const average =
    available.reduce(function (sum, post) {
      return sum + Number(getPostProgress(post));
    }, 0) / available.length;

  setText("homeTotalLeft", formatCompactNumber(totalLeft));
  setText("homeAverageProgress", formatPercent(average));
}

function renderHomePriority() {
  const container = document.getElementById("homePriorityList");

  if (!container) {
    return;
  }

  renderPriorityCounts();

  const posts = sortPostsByPriority(getHomeFilteredPosts());

  container.innerHTML = "";

  if (!posts.length) {
    container.innerHTML = createEmptyState("ยังไม่มี Post ที่กำลังติดตาม");
  } else {
    posts.forEach(function (post) {
      container.appendChild(createPostCard(post));
    });
  }

  updateHomeSummary(posts);
}

function switchPriorityTab(platform) {
  const instagramTab = document.getElementById("priorityTabInstagram");
  const twitterTab = document.getElementById("priorityTabTwitter");
  const instagramPanel = document.getElementById("priorityInstagramPanel");
  const twitterPanel = document.getElementById("priorityTwitterPanel");

  const isInstagram = platform === "instagram";

  if (instagramTab) {
    instagramTab.classList.toggle("active", isInstagram);
  }

  if (twitterTab) {
    twitterTab.classList.toggle("active", !isInstagram);
  }

  if (instagramPanel) {
    instagramPanel.classList.toggle("active", isInstagram);
  }

  if (twitterPanel) {
    twitterPanel.classList.toggle("active", !isInstagram);
  }

  if (!isInstagram) {
    renderTwitterPosts();
  }
}


function getTwitterPosts() {
  if (
    !dashboardData ||
    !Array.isArray(dashboardData.twitterPosts)
  ) {
    return [];
  }

  return dashboardData.twitterPosts;
}


function renderTwitterPosts() {
  const container =
    document.getElementById("twitterPostList");

  if (!container) {
    return;
  }

  const posts = getTwitterPosts();

  container.innerHTML = "";

  if (!posts.length) {
    container.innerHTML =
      createEmptyState("ยังไม่มี Twitter / X Post");

    return;
  }

  posts.forEach(function (post) {
    const card =
      document.createElement("article");

    const title =
      post.title ||
      post.postId ||
      "Twitter / X Post";

    card.className =
      "twitter-post-card";

    card.innerHTML = `
      <div class="twitter-post-main">

        <div class="twitter-icon">
          𝕏
        </div>

        <div class="twitter-post-info">

          <div class="twitter-post-title">
            ${escapeHtml(title)}
          </div>

          <div class="twitter-post-id">
            ${escapeHtml(post.postId || "")}
          </div>

        </div>

      </div>

      ${
        post.postUrl
          ? `
            <a
              class="twitter-post-link"
              href="${escapeHtml(post.postUrl)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              OPEN POST ✎
            </a>
          `
          : ""
      }
    `;

    container.appendChild(card);
  });
}

function getTwitterComments() {
  return getComments().filter(function (item) {
    return (
      String(item.category || "")
        .trim()
        .toUpperCase() === "TWITTER"
    );
  });
}


function randomTwitterComment() {
  const box =
    document.getElementById(
      "twitterRandomComment"
    );

  if (!box) {
    return;
  }

  let comments =
    getTwitterComments();

  if (!comments.length) {
    box.textContent =
      "ยังไม่มี Twitter comments";

    return;
  }

  const currentText =
    box.textContent.trim();

  // ไม่สุ่มซ้ำอันเดิม ถ้ามีหลาย comment
  if (
    comments.length > 1 &&
    currentText
  ) {
    const different =
      comments.filter(function (item) {
        return (
          String(item.text || "").trim() !==
          currentText
        );
      });

    if (different.length) {
      comments = different;
    }
  }

  const randomIndex =
    Math.floor(
      Math.random() *
      comments.length
    );

  const selected =
    comments[randomIndex];

  box.textContent =
    selected?.text || "";
}


async function copyTwitterComment() {
  const box =
    document.getElementById(
      "twitterRandomComment"
    );

  if (!box) {
    return;
  }

  const text =
    box.textContent.trim();

  if (
    !text ||
    text ===
      "กด RANDOM เพื่อสุ่มคอมเมนต์" ||
    text ===
      "ยังไม่มี Twitter comments"
  ) {
    showToast(
      "ยังไม่มี Comment ให้ Copy"
    );

    return;
  }

  try {

    await navigator.clipboard.writeText(
      text
    );

    showToast(
      "Copy comment แล้ว ✓"
    );

  } catch (error) {

    const textarea =
      document.createElement(
        "textarea"
      );

    textarea.value = text;

    textarea.style.position =
      "fixed";

    textarea.style.opacity =
      "0";

    document.body.appendChild(
      textarea
    );

    textarea.focus();
    textarea.select();

    document.execCommand(
      "copy"
    );

    textarea.remove();

    showToast(
      "Copy comment แล้ว ✓"
    );
  }
}

function renderPostsPage() {
  const container = document.getElementById("postsGrid");

  if (!container) {
    return;
  }

  const posts = sortPostsByPriority(getFilteredPosts());

  container.innerHTML = "";

  if (!posts.length) {
    container.innerHTML = createEmptyState("ไม่พบ Post ที่ตรงกับ Filter");
  } else {
    posts.forEach(function (post) {
      container.appendChild(createPostCard(post));
    });
  }

  updatePostSummary(posts);
}

function updatePostSummary(posts) {
  setText("postCount", posts.length);

  const available = posts.filter(function (post) {
    return hasMetricValue(getPostProgress(post));
  });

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
    available.reduce(function (sum, post) {
      return sum + Number(getPostProgress(post));
    }, 0) / available.length;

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

  const imageUrl =
    post.imageUrl || post.thumbnailUrl || post.thumbnail || post.image || "";

  const thumbClass = imageUrl
    ? "tracker-thumb"
    : "tracker-thumb tracker-thumb-fallback";

  const thumbInner = imageUrl
    ? `
    <img
      src="${escapeHtml(imageUrl)}"
      alt=""
      loading="lazy"
      onload="console.log('IMAGE LOADED:', this.src)"
      onerror="console.error('IMAGE FAILED:', this.src)"
    >
  `
    : `<span>📷</span>`;

  card.className = "tracker-card priority-" + priority;

  card.innerHTML = `

    <div class="tracker-card-top">

      <div class="${thumbClass}">
        ${thumbInner}
      </div>

      <div class="tracker-card-head">

        <div class="tracker-title-line">
          ${escapeHtml(brand)} <span>· ${escapeHtml(title)}</span>
        </div>

        <div class="tracker-likes">
          ❤︎ ${formatCompactMetric(post.likes)}
        </div>

      </div>

    </div>

    <div class="tracker-numbers">

      <div class="tracker-fraction">
        <strong>${formatMetric(post.comments)}</strong>
        ${target > 0 ? `<span>/ ${formatNumber(target)}</span>` : ""}
      </div>

      <div class="tracker-left">
        <strong>${hasMetricValue(left) ? formatNumber(left) : "—"}</strong>
        <span>LEFT</span>
      </div>

    </div>

     <div class="tracker-progress">
       <div style="width:${progressValue}%;"></div>
     </div>

    <div class="tracker-actions">
<button type="button" class="tracker-comment" data-comment-post>
        COMMENT
      </button>
      <button type="button" class="tracker-open" data-open-post ${post.postUrl ? "" : "disabled"}>
        LINK IG ᯓ★
      </button>
    </div>

  `;

  const openButton = card.querySelector("[data-open-post]");
  if (openButton && post.postUrl) {
    openButton.addEventListener("click", function () {
      window.open(post.postUrl, "_blank", "noopener,noreferrer");
    });
  }

  const commentButton = card.querySelector("[data-comment-post]");
  if (commentButton) {
    commentButton.addEventListener("click", function () {
      openCommentModal(post);
    });
  }

  return card;
}


function getContentTypeIcon(contentType) {
  const type = String(contentType || "").toLowerCase();

  if (type.includes("video") || type.includes("reel")) {
    return "▶";
  }

  if (type.includes("event")) {
    return "✦";
  }

  if (type.includes("photo") || type.includes("image")) {
    return "▧";
  }

  return "✿";
}


function getPosts() {
  if (!dashboardData || !Array.isArray(dashboardData.posts)) {
    return [];
  }
  return dashboardData.posts;
}

function getPostTarget(post) {
  if (hasMetricValue(post.commentTarget) && Number(post.commentTarget) > 0) {
    return Number(post.commentTarget);
  }

  const globalMetric =
    dashboardData && dashboardData.metrics
      ? dashboardData.metrics.comments
      : null;

  if (globalMetric && hasMetricValue(globalMetric.target)) {
    return Number(globalMetric.target);
  }

  return 0;
}

function getPostProgress(post) {
  if (hasMetricValue(post.commentProgress)) {
    return Number(post.commentProgress);
  }

  if (!hasMetricValue(post.comments)) {
    return null;
  }

  const target = getPostTarget(post);

  if (target <= 0) {
    return null;
  }

  return (Number(post.comments) / target) * 100;
}

function getPostLeft(post) {
  if (hasMetricValue(post.commentLeft)) {
    return Math.max(Number(post.commentLeft), 0);
  }

  if (!hasMetricValue(post.comments)) {
    return null;
  }

  const target = getPostTarget(post);

  if (target <= 0) {
    return null;
  }

  return Math.max(target - Number(post.comments), 0);
}

function normalizePriority(post) {
  if (
    post.priority === "high" ||
    post.priority === "medium" ||
    post.priority === "complete" ||
    post.priority === "unavailable"
  ) {
    return post.priority;
  }

  const progress = getPostProgress(post);

  if (!hasMetricValue(progress)) {
    return "unavailable";
  }

  if (Number(progress) >= 80) {
    return "complete";
  }

  if (Number(progress) >= 60) {
    return "medium";
  }

  return "high";
}

function sortPostsByPriority(posts) {
  const order = { high: 0, medium: 1, complete: 2, unavailable: 3 };

  return [...posts].sort(function (a, b) {
    const aPriority = normalizePriority(a);
    const bPriority = normalizePriority(b);

    if (order[aPriority] !== order[bPriority]) {
      return order[aPriority] - order[bPriority];
    }

    const aProgress = getPostProgress(a);
    const bProgress = getPostProgress(b);

    const aValue = hasMetricValue(aProgress) ? Number(aProgress) : 999999;
    const bValue = hasMetricValue(bProgress) ? Number(bProgress) : 999999;

    return aValue - bValue;
  });
}

function getPriorityLabel(priority) {
  switch (priority) {
    case "high":
      return "PRIORITY";
    case "medium":
      return "IN PROGRESS";
    case "complete":
      return "NEAR TARGET";
    default:
      return "DATA UNAVAILABLE";
  }
}

function openCommentModal(post) {
  currentCommentPost = post || null;
  currentRandomComment = "";

  setText("commentModalPost", post.title || post.postId || "Selected Post");

  setText(
    "commentModalPostMeta",
    [post.platform || "Instagram", post.contentType || "Post", post.brand || ""]
      .filter(Boolean)
      .join(" · "),
  );

  const categories = getCommentCategories();
  const preferred = String(post.commentCategory || "").trim();

  if (preferred && categories.includes(preferred)) {
    currentCommentCategory = preferred;
  } else if (
    !currentCommentCategory ||
    !categories.includes(currentCommentCategory)
  ) {
    currentCommentCategory = categories[0] || "";
  }

  renderCommentCategories();
  renderCommentLanguages();
  randomizeComment();

  const modal = document.getElementById("commentModal");

  if (modal) {
    modal.classList.add("active");
  }

  lockBody();
}

function closeCommentModal() {
  const modal = document.getElementById("commentModal");

  if (modal) {
    modal.classList.remove("active");
  }

  currentCommentPost = null;

  unlockBodyIfNoModal();
}

function handleCommentOverlay(event) {
  if (event.target && event.target.id === "commentModal") {
    closeCommentModal();
  }
}

function getComments() {
  if (!dashboardData || !Array.isArray(dashboardData.comments)) {
    return [];
  }

  return dashboardData.comments.filter(function (item) {
    if (!item) {
      return false;
    }
    if (!String(item.text || "").trim()) {
      return false;
    }
    if (item.enabled === false) {
      return false;
    }

    return true;
  });
}

function getCommentCategories() {
  return unique(
    getComments().map(function (item) {
      return String(item.category || "").trim();
    }),
  );
}

function renderCommentCategories() {
  const container = document.getElementById("commentCategoryChips");

  if (!container) {
    return;
  }

  const categories = getCommentCategories();

  container.innerHTML = "";

  if (!categories.length) {
    container.innerHTML =
      '<span style="font-size:8px;color:#8f7c74;">No category available</span>';
    return;
  }

  categories.forEach(function (category) {
    const button = document.createElement("button");

    button.type = "button";
    button.className =
      "comment-category" +
      (category === currentCommentCategory ? " active" : "");
    button.textContent = category;

    button.addEventListener("click", function () {
      currentCommentCategory = category;
      currentRandomComment = "";
      renderCommentCategories();
      renderCommentLanguages();
      randomizeComment();
    });

    container.appendChild(button);
  });
}

function renderCommentLanguages() {
  const comments = getComments().filter(function (item) {
    return (
      !currentCommentCategory ||
      String(item.category || "").trim() === currentCommentCategory
    );
  });

  const languages = unique(
    comments.map(function (item) {
      return String(item.language || "").trim();
    }),
  );

  fillSelect("commentLanguage", languages, null);
}

function randomizeComment() {
  const language = getSelectValue("commentLanguage", "");

  let comments = getComments().filter(function (item) {
    const categoryMatch =
      !currentCommentCategory ||
      String(item.category || "").trim() === currentCommentCategory;
    const languageMatch =
      !language || String(item.language || "").trim() === language;

    return categoryMatch && languageMatch;
  });

  setText(
    "commentAvailability",
    comments.length
      ? comments.length + " comments available"
      : "No comments available",
  );

  if (!comments.length) {
    currentRandomComment = "";
    setText(
      "randomCommentText",
      "ไม่มี Comment สำหรับ Category และภาษาที่เลือก",
    );
    return;
  }

  if (comments.length > 1 && currentRandomComment) {
    const different = comments.filter(function (item) {
      return item.text !== currentRandomComment;
    });

    if (different.length) {
      comments = different;
    }
  }

  const randomIndex = Math.floor(Math.random() * comments.length);
  const selected = comments[randomIndex];

  currentRandomComment = selected ? String(selected.text || "") : "";

  setText("randomCommentText", currentRandomComment || "—");
}

async function copyCurrentComment() {
  if (!currentRandomComment) {
    showToast("ยังไม่มี Comment ให้ Copy");
    return;
  }

  try {
    await navigator.clipboard.writeText(currentRandomComment);
    showToast("Copy comment แล้ว ✓");
  } catch (error) {
    const textarea = document.createElement("textarea");

    textarea.value = currentRandomComment;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";

    document.body.appendChild(textarea);

    textarea.focus();
    textarea.select();

    document.execCommand("copy");

    textarea.remove();

    showToast("Copy comment แล้ว ✓");
  }
}

function renderInsightPosts() {
  const container = document.getElementById("insightPosts");

  if (!container) {
    return;
  }

  const posts = getPosts();

  container.innerHTML = "";

  if (!posts.length) {
    container.innerHTML = createEmptyState("ยังไม่มีข้อมูล Insight");
    return;
  }

  posts.forEach(function (post) {
    const row = document.createElement("article");

    row.className = "insight-row";

    row.innerHTML = `

      <div class="insight-title">
        <strong>${escapeHtml(post.title || post.postId || "Untitled Post")}</strong>
        <span>${escapeHtml(post.contentType || "Post")} · ${escapeHtml(post.brand || "—")}</span>
      </div>

      <div class="insight-value">
        <span>COMMENTS</span>
        <strong>${formatCompactMetric(post.comments)}</strong>
      </div>

      <div class="insight-value">
        <span>LIKES</span>
        <strong>${formatCompactMetric(post.likes)}</strong>
      </div>

      <div class="insight-value">
        <span>VIEWS</span>
        <strong>${formatCompactMetric(post.views)}</strong>
      </div>
       <div class="insight-value">
        <span>REPOST</span>
        <strong>${formatCompactMetric(post.saves)}</strong>
      </div>

       <div class="insight-value">
        <span>SHARES</span>
        <strong>${formatCompactMetric(post.shares)}</strong>
      </div>
    `;

    container.appendChild(row);
  });
}


function renderTrend(history) {
  const canvas = document.getElementById("trendChart");

  if (!canvas) {
    return;
  }

  if (trendChart) {
    trendChart.destroy();
    trendChart = null;
  }

  const grouped = {};

  (history || []).forEach(function (row) {
    const time = getTimeValue(row.recordedAt);

    if (!time) {
      return;
    }

    const key = String(time);

    if (!grouped[key]) {
      grouped[key] = {
        time: time,
        label: formatChartDate(row.recordedAt),

        likes: 0,
        comments: 0,
        views: 0,
        shares: 0,
        saves: 0,

        hasLikes: false,
        hasComments: false,
        hasViews: false,
        hasShares: false,
        hasSaves: false,
      };
    }

    if (hasMetricValue(row.likes)) {
      grouped[key].likes += Number(row.likes);
      grouped[key].hasLikes = true;
    }

    if (hasMetricValue(row.comments)) {
      grouped[key].comments += Number(row.comments);
      grouped[key].hasComments = true;
    }

    if (hasMetricValue(row.views)) {
      grouped[key].views += Number(row.views);
      grouped[key].hasViews = true;
    }

    if (hasMetricValue(row.shares)) {
      grouped[key].shares += Number(row.shares);
      grouped[key].hasShares = true;
    }

    if (hasMetricValue(row.saves)) {
      grouped[key].saves += Number(row.saves);
      grouped[key].hasSaves = true;
    }
  });

  const points = Object.values(grouped).sort(function (a, b) {
    return a.time - b.time;
  });

  trendChart = new Chart(canvas, {
    type: "line",

    data: {
      labels: points.map(function (item) {
        return item.label;
      }),

      datasets: [
        {
          label: "Likes",
          data: points.map(function (item) {
            return item.hasLikes ? item.likes : null;
          }),
          borderColor: "#dd6474",
          backgroundColor: "#dd6474",
          borderWidth: 2,
          pointRadius: 2,
          pointHoverRadius: 4,
          tension: 0.35,
          spanGaps: false,
        },

        {
          label: "Comments",
          data: points.map(function (item) {
            return item.hasComments ? item.comments : null;
          }),
          borderColor: "#c94d52",
          backgroundColor: "#c94d52",
          borderWidth: 2,
          pointRadius: 2,
          pointHoverRadius: 4,
          tension: 0.35,
          spanGaps: false,
        },

        {
          label: "Views",
          data: points.map(function (item) {
            return item.hasViews ? item.views : null;
          }),
          borderColor: "#4e8e51",
          backgroundColor: "#4e8e51",
          borderWidth: 2,
          pointRadius: 2,
          pointHoverRadius: 4,
          tension: 0.35,
          spanGaps: false,
        },

        {
          label: "Shares",
          data: points.map(function (item) {
            return item.hasShares ? item.shares : null;
          }),
          borderColor: "#8b5cf6",
          backgroundColor: "#8b5cf6",
          borderWidth: 2,
          pointRadius: 2,
          pointHoverRadius: 4,
          tension: 0.35,
          spanGaps: false,
        },

        {
          label: "Reposts",
          data: points.map(function (item) {
            return item.hasSaves ? item.saves : null;
          }),
          borderColor: "#f59e0b",
          backgroundColor: "#f59e0b",
          borderWidth: 2,
          pointRadius: 2,
          pointHoverRadius: 4,
          tension: 0.35,
          spanGaps: false,
        },
      ],
    },

    options: {
      responsive: true,
      maintainAspectRatio: false,

      interaction: {
        mode: "index",
        intersect: false,
      },

      plugins: {
        legend: {
          display: false,
        },

        tooltip: {
          backgroundColor: "#3c322e",
          titleColor: "#fffaf0",
          bodyColor: "#f5ded0",
          borderColor: "#725145",
          borderWidth: 1,
          padding: 10,
        },
      },

      scales: {
        x: {
          border: {
            display: false,
          },

          grid: {
            display: false,
          },

          ticks: {
            color: "#8f7c74",
            font: {
              family: "Bai Jamjuree",
              size: 8,
            },
            maxTicksLimit: 5,
          },
        },

        y: {
          beginAtZero: true,

          border: {
            display: false,
          },

          grid: {
            color: "rgba(114,81,69,.08)",
          },

          ticks: {
            color: "#8f7c74",
            font: {
              family: "Bai Jamjuree",
              size: 8,
            },

            callback: function (value) {
              return formatCompactNumber(value);
            },
          },
        },
      },
    },
  });
}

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

  if (!item) {
    return;
  }

  setText("knowledgeBadge", item.badge);
  setText("knowledgeTitle", item.title);
  setText("knowledgeSubtitle", item.subtitle);

  const body = document.getElementById("knowledgeBody");

  if (body) {
    body.innerHTML = item.body;
  }

  const modal = document.getElementById("knowledgeModal");

  if (modal) {
    modal.classList.add("active");
  }

  lockBody();
}

function closeKnowledge() {
  const modal = document.getElementById("knowledgeModal");

  if (modal) {
    modal.classList.remove("active");
  }

  unlockBodyIfNoModal();
}

function handleKnowledgeOverlay(event) {
  if (event.target && event.target.id === "knowledgeModal") {
    closeKnowledge();
  }
}


function setupAutoRefresh(seconds) {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
  }

  const value = Number(seconds || 0);

  if (value < 10) {
    return;
  }

  autoRefreshTimer = setInterval(function () {
    if (isAnyModalOpen()) {
      return;
    }

    refreshDashboardSilently();
  }, value * 1000);
}

async function refreshDashboardSilently() {
  try {
    const data = await fetchDashboard();

    dashboardData = data || {};

    renderDashboard();
  } catch (error) {
    console.error("Auto refresh error:", error);
  }
}

function lockBody() {
  document.body.style.overflow = "hidden";
}

function unlockBodyIfNoModal() {
  if (!isAnyModalOpen()) {
    document.body.style.overflow = "";
  }
}

function isAnyModalOpen() {
  return Boolean(document.querySelector(".modal-overlay.active"));
}


function fillSelect(id, values, allLabel) {
  const select = document.getElementById(id);

  if (!select) {
    return;
  }

  const previous = select.value;

  select.innerHTML = "";

  if (allLabel) {
    const option = document.createElement("option");

    option.value = "ALL";
    option.textContent = allLabel;

    select.appendChild(option);
  }

  values.forEach(function (value) {
    if (!value) {
      return;
    }

    const option = document.createElement("option");

    option.value = value;
    option.textContent = value;

    select.appendChild(option);
  });

  const availableValues = Array.from(select.options).map(function (option) {
    return option.value;
  });

  if (previous && availableValues.includes(previous)) {
    select.value = previous;
  }
}

function hasMetricValue(value) {
  return !(
    value === null ||
    value === undefined ||
    value === "" ||
    isNaN(Number(value))
  );
}

function formatMetric(value) {
  if (!hasMetricValue(value)) {
    return "—";
  }
  return Number(value).toLocaleString("en-US");
}

function formatCompactMetric(value) {
  if (!hasMetricValue(value)) {
    return "—";
  }
  return formatCompactNumber(value);
}

function formatNumber(value) {
  if (!hasMetricValue(value)) {
    return "—";
  }
  return Number(value).toLocaleString("en-US");
}

function formatCompactNumber(value) {
  if (!hasMetricValue(value)) {
    return "—";
  }

  const number = Number(value);

  if (Math.abs(number) >= 1000000) {
    return (number / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  }

  if (Math.abs(number) >= 1000) {
    return (number / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  }

  return number.toLocaleString("en-US");
}

function formatPercent(value) {
  if (!hasMetricValue(value)) {
    return "—";
  }
  return Math.round(Number(value) * 10) / 10 + "%";
}

function clampPercent(value) {
  return Math.min(Math.max(Number(value || 0), 0), 100);
}

function unique(values) {
  return [
    ...new Set(
      values.filter(function (value) {
        return (
          value !== null && value !== undefined && String(value).trim() !== ""
        );
      }),
    ),
  ];
}

function getSelectValue(id, fallback) {
  const element = document.getElementById(id);
  return element ? element.value : fallback;
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}

function getTimeValue(value) {
  if (!value) {
    return 0;
  }
  const time = new Date(value).getTime();
  return isNaN(time) ? 0 : time;
}

function formatChartDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("th-TH", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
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
  return `
    <div style="padding:30px;border-radius:18px;background:#fffaf0;color:#8f7c74;text-align:center;font-size:9px;">
      ${escapeHtml(text)}
    </div>
  `;
}

function setLoading(value) {
  const element = document.getElementById("loading");
  if (element) {
    element.classList.toggle("active", Boolean(value));
  }
}

function showToast(message) {
  const toast = document.getElementById("toast");

  if (!toast) {
    return;
  }

  toast.textContent = message;
  toast.classList.add("active");

  if (toastTimer) {
    clearTimeout(toastTimer);
  }

  toastTimer = setTimeout(function () {
    toast.classList.remove("active");
  }, 1800);
}


document.addEventListener("keydown", function (event) {
  if (event.key !== "Escape") {
    return;
  }

  const commentModal = document.getElementById("commentModal");

  if (commentModal && commentModal.classList.contains("active")) {
    closeCommentModal();
    return;
  }

  const knowledgeModal = document.getElementById("knowledgeModal");

  if (knowledgeModal && knowledgeModal.classList.contains("active")) {
    closeKnowledge();
  }
});
