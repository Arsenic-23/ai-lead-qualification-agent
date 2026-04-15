/**
 * LeadEngineAI — Dashboard Logic
 * Fetches analytics and lead feed, renders charts and table.
 */

const API_BASE = window.location.origin;
let allFeedData = [];

// ─── Init ──────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  loadDashboard();
  updateTime();
  setInterval(updateTime, 1000);
  // Auto-refresh every 30s
  setInterval(loadDashboard, 30000);

  // Filter buttons
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderFeed(btn.dataset.filter);
    });
  });
});

async function loadDashboard() {
  try {
    const [analyticsRes, feedRes] = await Promise.all([
      fetch(`${API_BASE}/api/dashboard/analytics`),
      fetch(`${API_BASE}/api/dashboard/feed?limit=50`),
    ]);

    const analyticsData = await analyticsRes.json();
    const feedData = await feedRes.json();

    if (analyticsData.success) renderAnalytics(analyticsData.analytics);
    if (feedData.success) {
      allFeedData = feedData.feed;
      const activeFilter = document.querySelector(".filter-btn.active")?.dataset.filter || "all";
      renderFeed(activeFilter);
    }
  } catch (err) {
    console.error("Dashboard load error:", err);
  }
}

// ─── Render Analytics ──────────────────────────────────────────
function renderAnalytics(a) {
  // KPI values
  document.getElementById("kpi-total-val").textContent = a.total_leads;
  document.getElementById("kpi-hot-val").textContent = a.categories.HOT;
  document.getElementById("kpi-warm-val").textContent = a.categories.WARM;
  document.getElementById("kpi-cold-val").textContent = a.categories.COLD;
  document.getElementById("kpi-score-val").textContent = a.avg_score;
  document.getElementById("kpi-conv-val").textContent = a.conversion_rate;

  // Donut chart
  renderDonut(a.categories, a.total_leads);

  // Bar chart
  renderBars(a.score_distribution, a.total_leads);

  // Sources
  renderSources(a.top_sources);
}

// ─── Donut Chart ───────────────────────────────────────────────
function renderDonut(categories, total) {
  const circumference = 2 * Math.PI * 80;
  const hot = categories.HOT || 0;
  const warm = categories.WARM || 0;
  const cold = categories.COLD || 0;

  document.getElementById("donut-center").textContent = total;
  document.getElementById("legend-hot").textContent = hot;
  document.getElementById("legend-warm").textContent = warm;
  document.getElementById("legend-cold").textContent = cold;

  if (total === 0) {
    ["donut-hot", "donut-warm", "donut-cold"].forEach((id) => {
      const el = document.getElementById(id);
      el.style.strokeDasharray = `0 ${circumference}`;
      el.style.strokeDashoffset = "0";
    });
    return;
  }

  const hotLen = (hot / total) * circumference;
  const warmLen = (warm / total) * circumference;
  const coldLen = (cold / total) * circumference;

  const hotEl = document.getElementById("donut-hot");
  const warmEl = document.getElementById("donut-warm");
  const coldEl = document.getElementById("donut-cold");

  hotEl.style.strokeDasharray = `${hotLen} ${circumference - hotLen}`;
  hotEl.style.strokeDashoffset = "0";

  warmEl.style.strokeDasharray = `${warmLen} ${circumference - warmLen}`;
  warmEl.style.strokeDashoffset = `${-hotLen}`;

  coldEl.style.strokeDasharray = `${coldLen} ${circumference - coldLen}`;
  coldEl.style.strokeDashoffset = `${-(hotLen + warmLen)}`;
}

// ─── Bar Chart ─────────────────────────────────────────────────
function renderBars(dist, total) {
  const max = Math.max(dist.high, dist.medium, dist.low, 1);

  document.getElementById("bar-high").style.width = `${(dist.high / max) * 100}%`;
  document.getElementById("bar-medium").style.width = `${(dist.medium / max) * 100}%`;
  document.getElementById("bar-low").style.width = `${(dist.low / max) * 100}%`;

  document.getElementById("bar-high-val").textContent = dist.high;
  document.getElementById("bar-med-val").textContent = dist.medium;
  document.getElementById("bar-low-val").textContent = dist.low;
}

// ─── Sources ───────────────────────────────────────────────────
function renderSources(sources) {
  const container = document.getElementById("sources-list");
  if (!sources || sources.length === 0) {
    container.innerHTML = '<div class="source-empty">No data yet</div>';
    return;
  }

  container.innerHTML = sources
    .map(
      (s) => `
    <div class="source-item">
      <span class="source-item__name">${s.source}</span>
      <span class="source-item__count">${s.count}</span>
    </div>`
    )
    .join("");
}

// ─── Feed Table ────────────────────────────────────────────────
function renderFeed(filter) {
  const tbody = document.getElementById("feed-tbody");
  let data = allFeedData;

  if (filter && filter !== "all") {
    data = data.filter((lead) => lead.category === filter);
  }

  if (data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7" class="feed-empty">No leads found. <a href="/#demo">Submit a test lead →</a></td></tr>';
    return;
  }

  tbody.innerHTML = data
    .map((lead) => {
      const cat = (lead.category || "COLD").toLowerCase();
      const score = lead.score || 0;
      const time = new Date(lead.timestamp).toLocaleString("en-US", {
        month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
      });

      return `
      <tr>
        <td>
          <span class="lead-name">${escHtml(lead.name || "—")}</span>
          <span class="lead-email">${escHtml(lead.email || "")}</span>
        </td>
        <td>${escHtml(lead.company || "—")}</td>
        <td><span class="score-badge ${cat}">${score}</span></td>
        <td><span class="cat-pill ${cat}">${(lead.category || "COLD").toUpperCase()}</span></td>
        <td><span class="summary-text" title="${escHtml(lead.summary || "")}">${escHtml(lead.summary || "—")}</span></td>
        <td><span class="source-tag">${escHtml(lead.source || "—")}</span></td>
        <td><span class="time-text">${time}</span></td>
      </tr>`;
    })
    .join("");
}

// ─── Helpers ───────────────────────────────────────────────────
function escHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function updateTime() {
  const el = document.getElementById("dash-time");
  if (el) {
    el.textContent = new Date().toLocaleString("en-US", {
      weekday: "short", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
  }
}

// Make loadDashboard global for the refresh button
window.loadDashboard = loadDashboard;
