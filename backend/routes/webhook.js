/**
 * Webhook Routes
 * Handles inbound webhooks from n8n and external form providers.
 */
import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { analyzeLead } from "../services/aiService.js";
import { enrichLead } from "../services/enrichmentService.js";
import { pushToCRM } from "../services/crmService.js";
import { notifyByCategoriy } from "../services/notificationService.js";
import { storeLead } from "../services/storageService.js";

const router = Router();

/**
 * POST /api/webhook/n8n
 * Receives leads forwarded from n8n workflow
 */
router.post("/n8n", async (req, res) => {
  try {
    const leadData = req.body;
    const leadId = uuidv4();

    console.log(`\n🔗 n8n webhook received lead: ${leadData.name || "Unknown"}`);

    const enrichedData = await enrichLead(leadData);
    const analysis = await analyzeLead(enrichedData);

    const processedLead = {
      id: leadId,
      ...leadData,
      source: leadData.source || "n8n",
      timestamp: new Date().toISOString(),
      analysis,
      enrichment: enrichedData.enrichment || null,
    };

    storeLead(processedLead);
    pushToCRM(processedLead);
    notifyByCategoriy(processedLead);

    res.json({
      success: true,
      lead_id: leadId,
      analysis,
    });
  } catch (error) {
    console.error("n8n webhook error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/webhook/form
 * Direct form submission handler (for embeddable forms)
 */
router.post("/form", async (req, res) => {
  try {
    const { name, email, company, message, phone, job_title } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: "Name and email are required." });
    }

    const leadId = uuidv4();
    const enrichedData = await enrichLead({ name, email, company, message, phone, job_title });
    const analysis = await analyzeLead(enrichedData);

    const processedLead = {
      id: leadId,
      name, email, company, message, phone, job_title,
      source: "embedded_form",
      timestamp: new Date().toISOString(),
      analysis,
      enrichment: enrichedData.enrichment || null,
    };

    storeLead(processedLead);
    pushToCRM(processedLead);
    notifyByCategoriy(processedLead);

    // Return a simple success for form redirects
    res.json({
      success: true,
      message: "Thank you! We'll be in touch shortly.",
      lead_id: leadId,
      category: analysis.category,
    });
  } catch (error) {
    res.status(500).json({ error: "Submission failed. Please try again." });
  }
});

export default router;
