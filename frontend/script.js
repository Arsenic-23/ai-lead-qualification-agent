/**
 * LeadEngineAI — Frontend Logic
 * Handles form submission, API calls, and result rendering.
 */

const API_BASE = window.location.origin;

// ─── DOM References ────────────────────────────────────────────
const form = document.getElementById("lead-form");
const submitBtn = document.getElementById("submit-lead-btn");
const btnText = submitBtn.querySelector(".btn__text");
const btnLoader = submitBtn.querySelector(".btn__loader");
const placeholder = document.getElementById("results-placeholder");
const resultsContent = document.getElementById("results-content");
const toggleJsonBtn = document.getElementById("toggle-json-btn");
const jsonPre = document.getElementById("result-json");

// ─── Form Submit ───────────────────────────────────────────────
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  // Collect data
  const formData = {
    name: document.getElementById("lead-name").value.trim(),
    email: document.getElementById("lead-email").value.trim(),
    company: document.getElementById("lead-company").value.trim(),
    phone: document.getElementById("lead-phone").value.trim(),
    job_title: document.getElementById("lead-title").value.trim(),
    message: document.getElementById("lead-message").value.trim(),
    source: document.getElementById("lead-source").value,
  };

  // Validate
  if (!formData.name || !formData.email || !formData.message) {
    shakeElement(submitBtn);
    return;
  }

  // Loading state
  setLoading(true);

  try {
    const response = await fetch(`${API_BASE}/api/leads/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const data = await response.json();
    renderResults(data);
  } catch (error) {
    console.error("Analysis failed:", error);
    showError(error.message);
  } finally {
    setLoading(false);
  }
});

// ─── Render Results ────────────────────────────────────────────
function renderResults(data) {
  const analysis = data.analysis;
  if (!analysis) {
    showError("No analysis returned");
    return;
  }

  // Hide placeholder, show results
  placeholder.style.display = "none";
  resultsContent.style.display = "block";
  resultsContent.classList.add("fade-in-up");

  // Score ring
  const score = analysis.score || 0;
  const circle = document.getElementById("score-circle");
  const circumference = 2 * Math.PI * 54; // r=54
  const offset = circumference - (score / 100) * circumference;

  // Category colors
  const category = analysis.category || "COLD";
  const categoryColors = {
    HOT: "#ff6b6b",
    WARM: "#ffa502",
    COLD: "#54a0ff",
  };

  circle.style.stroke = categoryColors[category] || categoryColors.COLD;

  // Animate score
  setTimeout(() => {
    circle.style.strokeDashoffset = offset;
  }, 100);

  animateNumber("score-value", 0, score, 1200);

  // Category label
  const catEl = document.getElementById("score-category");
  catEl.textContent = category;
  catEl.className = `result-score__category ${category.toLowerCase()}`;

  // Metrics
  setMetric("metric-intent-val", analysis.intent);
  setMetric("metric-budget-val", analysis.budget);
  setMetric("metric-urgency-val", analysis.urgency);
  setMetric("metric-icp-val", analysis.icp_match);

  // Summary & Action
  document.getElementById("summary-text").textContent = analysis.summary || "—";
  document.getElementById("action-text").textContent = analysis.recommended_action || "—";

  // Key Signals
  const signalsList = document.getElementById("signals-list");
  signalsList.innerHTML = "";
  (analysis.key_signals || []).forEach((signal) => {
    const li = document.createElement("li");
    li.textContent = signal;
    signalsList.appendChild(li);
  });
  if (!analysis.key_signals?.length) {
    signalsList.innerHTML = "<li>No signals detected</li>";
  }

  // Risk Factors
  const risksList = document.getElementById("risks-list");
  risksList.innerHTML = "";
  (analysis.risk_factors || []).forEach((risk) => {
    const li = document.createElement("li");
    li.textContent = risk;
    risksList.appendChild(li);
  });
  if (!analysis.risk_factors?.length) {
    risksList.innerHTML = "<li>No risks identified</li>";
  }

  // Deal Info
  document.getElementById("deal-size").textContent = analysis.estimated_deal_size || "Unknown";
  document.getElementById("deal-assignment").textContent = (analysis.sales_rep_assignment || "smb").toUpperCase() + " Team";

  // JSON
  jsonPre.textContent = JSON.stringify(data, null, 2);

  // Scroll to results on mobile
  if (window.innerWidth < 1024) {
    resultsContent.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

// ─── Helpers ───────────────────────────────────────────────────
function setMetric(id, value) {
  const el = document.getElementById(id);
  el.textContent = value || "—";
  el.className = "result-metric__value";
  const v = (value || "").toLowerCase().replace("-", "");
  if (["high", "excellent"].includes(v)) el.classList.add("high");
  else if (["medium", "mediumhigh", "good", "fair"].includes(v)) el.classList.add("medium");
  else if (["low", "poor", "unknown"].includes(v)) el.classList.add("low");
}

function animateNumber(elementId, start, end, duration) {
  const el = document.getElementById(elementId);
  const range = end - start;
  const startTime = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easedProgress = 1 - Math.pow(1 - progress, 3); // ease-out cubic
    const current = Math.round(start + range * easedProgress);
    el.textContent = current;
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  btnText.style.display = isLoading ? "none" : "inline";
  btnLoader.style.display = isLoading ? "inline-flex" : "none";
}

function shakeElement(el) {
  el.style.animation = "none";
  el.offsetHeight; // reflow
  el.style.animation = "shake 0.4s ease";
  setTimeout(() => (el.style.animation = ""), 400);
}

function showError(message) {
  placeholder.style.display = "none";
  resultsContent.style.display = "block";
  resultsContent.innerHTML = `
    <div class="results-placeholder" style="min-height:200px;">
      <div class="results-placeholder__icon">⚠️</div>
      <h3 class="results-placeholder__title">Analysis Failed</h3>
      <p class="results-placeholder__desc">${message}. Check your backend is running and try again.</p>
    </div>
  `;
}

// ─── JSON Toggle ───────────────────────────────────────────────
toggleJsonBtn.addEventListener("click", () => {
  const isVisible = jsonPre.style.display !== "none";
  jsonPre.style.display = isVisible ? "none" : "block";
  toggleJsonBtn.textContent = isVisible ? "View Raw JSON" : "Hide JSON";
});

// ─── Nav Scroll Effect ─────────────────────────────────────────
const nav = document.getElementById("nav");
window.addEventListener("scroll", () => {
  if (window.scrollY > 50) {
    nav.style.background = "rgba(6, 6, 14, 0.92)";
    nav.style.boxShadow = "0 4px 30px rgba(0,0,0,0.3)";
  } else {
    nav.style.background = "rgba(6, 6, 14, 0.7)";
    nav.style.boxShadow = "none";
  }
});

// ─── Intersection Observer for animations ──────────────────────
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.style.animation = "fadeInUp 0.6s ease forwards";
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1 }
);

document.querySelectorAll(".feature-card, .step").forEach((el) => {
  el.style.opacity = "0";
  observer.observe(el);
});

// ─── Add shake keyframe ────────────────────────────────────────
const styleSheet = document.createElement("style");
styleSheet.textContent = `
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    25% { transform: translateX(-6px); }
    75% { transform: translateX(6px); }
  }
`;
document.head.appendChild(styleSheet);
