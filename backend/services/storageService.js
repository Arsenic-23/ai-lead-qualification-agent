/**
 * In-Memory Lead Storage Service
 * Production: swap for PostgreSQL / MongoDB / Supabase.
 * Tracks all leads with full analysis history for dashboard metrics.
 */
import { v4 as uuidv4 } from "uuid";

// ─── In-Memory Store ──────────────────────────────────────────
const leads = new Map();

/**
 * Store a processed lead
 * @param {Object} leadData - Full lead object with analysis
 * @returns {Object} Stored lead with generated ID
 */
export function storeLead(leadData) {
  const id = leadData.id || uuidv4();
  const record = {
    id,
    ...leadData,
    timestamp: leadData.timestamp || new Date().toISOString(),
    status: "new",
    interactions: [],
  };
  leads.set(id, record);
  return record;
}

/**
 * Get a lead by ID
 */
export function getLeadById(id) {
  return leads.get(id) || null;
}

/**
 * Get all leads, optionally filtered
 * @param {Object} filters - Optional filters { category, source, limit }
 */
export function getAllLeads(filters = {}) {
  let result = Array.from(leads.values());

  // Sort by timestamp descending (newest first)
  result.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  if (filters.category) {
    result = result.filter(
      (l) => l.analysis?.category === filters.category.toUpperCase()
    );
  }
  if (filters.source) {
    result = result.filter((l) => l.source === filters.source);
  }
  if (filters.limit) {
    result = result.slice(0, parseInt(filters.limit));
  }

  return result;
}

/**
 * Get dashboard analytics
 */
export function getAnalytics() {
  const all = Array.from(leads.values());
  const total = all.length;

  if (total === 0) {
    return {
      total_leads: 0,
      categories: { HOT: 0, WARM: 0, COLD: 0 },
      avg_score: 0,
      conversion_rate: "0%",
      leads_today: 0,
      leads_this_week: 0,
      top_sources: [],
      score_distribution: { high: 0, medium: 0, low: 0 },
      recent_hot_leads: [],
    };
  }

  const categories = { HOT: 0, WARM: 0, COLD: 0 };
  const sources = {};
  let totalScore = 0;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - 7);

  let leadsToday = 0;
  let leadsThisWeek = 0;
  let highScore = 0;
  let medScore = 0;
  let lowScore = 0;

  all.forEach((lead) => {
    const cat = lead.analysis?.category || "COLD";
    categories[cat] = (categories[cat] || 0) + 1;

    const score = lead.analysis?.score || 0;
    totalScore += score;
    if (score >= 80) highScore++;
    else if (score >= 50) medScore++;
    else lowScore++;

    const src = lead.source || "unknown";
    sources[src] = (sources[src] || 0) + 1;

    const ts = new Date(lead.timestamp);
    if (ts >= todayStart) leadsToday++;
    if (ts >= weekStart) leadsThisWeek++;
  });

  const topSources = Object.entries(sources)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([source, count]) => ({ source, count }));

  const recentHot = all
    .filter((l) => l.analysis?.category === "HOT")
    .slice(0, 5)
    .map((l) => ({
      id: l.id,
      name: l.name,
      company: l.company,
      score: l.analysis?.score,
      timestamp: l.timestamp,
    }));

  return {
    total_leads: total,
    categories,
    avg_score: Math.round(totalScore / total),
    conversion_rate: `${Math.round((categories.HOT / total) * 100)}%`,
    leads_today: leadsToday,
    leads_this_week: leadsThisWeek,
    top_sources: topSources,
    score_distribution: { high: highScore, medium: medScore, low: lowScore },
    recent_hot_leads: recentHot,
  };
}

/**
 * Add an interaction to a lead (for memory layer)
 */
export function addInteraction(leadId, interaction) {
  const lead = leads.get(leadId);
  if (!lead) return null;

  lead.interactions.push({
    ...interaction,
    timestamp: new Date().toISOString(),
  });
  leads.set(leadId, lead);
  return lead;
}

/**
 * Check if a lead with same email already exists (repeat detection)
 */
export function findByEmail(email) {
  return Array.from(leads.values()).find(
    (l) => l.email?.toLowerCase() === email?.toLowerCase()
  );
}

/**
 * Delete a lead
 */
export function deleteLead(id) {
  return leads.delete(id);
}
