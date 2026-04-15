/**
 * Dashboard Routes
 * Provides analytics data for the frontend dashboard.
 */
import { Router } from "express";
import { getAnalytics, getAllLeads } from "../services/storageService.js";

const router = Router();

/**
 * GET /api/dashboard/analytics
 * Returns aggregated dashboard metrics
 */
router.get("/analytics", (_req, res) => {
  const analytics = getAnalytics();
  res.json({ success: true, analytics });
});

/**
 * GET /api/dashboard/feed
 * Returns recent lead activity feed
 */
router.get("/feed", (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  const leads = getAllLeads({ limit });

  const feed = leads.map((lead) => ({
    id: lead.id,
    name: lead.name,
    company: lead.company,
    email: lead.email,
    score: lead.analysis?.score || 0,
    category: lead.analysis?.category || "COLD",
    summary: lead.analysis?.summary || "",
    source: lead.source,
    timestamp: lead.timestamp,
  }));

  res.json({ success: true, count: feed.length, feed });
});

export default router;
