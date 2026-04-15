/**
 * Lead Analysis Routes
 * Core API endpoints for lead intake, analysis, and retrieval.
 */
import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { analyzeLead } from "../services/aiService.js";
import { enrichLead } from "../services/enrichmentService.js";
import { pushToCRM } from "../services/crmService.js";
import { notifyByCategoriy } from "../services/notificationService.js";
import {
  storeLead,
  getLeadById,
  getAllLeads,
  findByEmail,
  addInteraction,
  deleteLead,
} from "../services/storageService.js";

const router = Router();

/**
 * POST /api/leads/analyze
 * Main endpoint: receives a lead, enriches, scores, routes, and stores.
 */
router.post("/analyze", async (req, res) => {
  try {
    const { name, email, company, message, source, phone, job_title } = req.body;

    // Validate required fields
    if (!name || !email) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["name", "email"],
        received: Object.keys(req.body),
      });
    }

    const leadId = uuidv4();
    const timestamp = new Date().toISOString();

    console.log(`\n📥 New lead received: ${name} (${email})`);

    // 1. Check for repeat leads (memory layer)
    const existingLead = findByEmail(email);
    const isRepeat = !!existingLead;
    if (isRepeat) {
      console.log(`🔁 Repeat lead detected — previous ID: ${existingLead.id}`);
      addInteraction(existingLead.id, {
        type: "repeat_submission",
        message,
        source,
      });
    }

    // 2. Enrich lead data
    console.log("🔍 Enriching lead data...");
    const enrichedData = await enrichLead({
      name, email, company, message, source, phone, job_title,
    });

    // 3. AI Analysis
    console.log("🤖 Running AI analysis...");
    const analysis = await analyzeLead(enrichedData);

    // 4. Build complete lead object
    const processedLead = {
      id: leadId,
      name,
      email,
      company,
      message,
      source: source || "website",
      phone,
      job_title,
      timestamp,
      analysis,
      enrichment: enrichedData.enrichment || null,
      is_repeat: isRepeat,
      previous_lead_id: isRepeat ? existingLead.id : null,
    };

    // 5. Store in database
    storeLead(processedLead);
    console.log(
      `💾 Lead stored: ${leadId} → ${analysis.category} (${analysis.score}/100)`
    );

    // 6. Push to CRM (async, don't block response)
    pushToCRM(processedLead).then((crmResult) => {
      console.log(`📋 CRM: ${crmResult.status}`);
    });

    // 7. Send notifications based on category
    notifyByCategoriy(processedLead).then((notifResult) => {
      console.log(`🔔 Notification: ${notifResult.status}`);
    });

    // 8. Return full analysis
    console.log(`✅ Lead processed successfully: ${analysis.category}\n`);

    res.status(201).json({
      success: true,
      lead_id: leadId,
      timestamp,
      is_repeat: isRepeat,
      analysis,
      enrichment: enrichedData.enrichment || null,
    });
  } catch (error) {
    console.error("❌ Lead analysis failed:", error);
    res.status(500).json({
      error: "Lead analysis failed",
      message: error.message,
    });
  }
});

/**
 * GET /api/leads
 * Retrieve all leads with optional filters
 */
router.get("/", (req, res) => {
  const { category, source, limit } = req.query;
  const leads = getAllLeads({ category, source, limit });
  res.json({
    success: true,
    count: leads.length,
    leads,
  });
});

/**
 * GET /api/leads/:id
 * Get a specific lead by ID
 */
router.get("/:id", (req, res) => {
  const lead = getLeadById(req.params.id);
  if (!lead) {
    return res.status(404).json({ error: "Lead not found" });
  }
  res.json({ success: true, lead });
});

/**
 * DELETE /api/leads/:id
 * Delete a lead
 */
router.delete("/:id", (req, res) => {
  const deleted = deleteLead(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: "Lead not found" });
  }
  res.json({ success: true, message: "Lead deleted" });
});

export default router;
