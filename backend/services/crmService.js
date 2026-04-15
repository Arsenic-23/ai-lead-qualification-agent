/**
 * CRM Integration Service
 * Pushes qualified leads to Airtable (easily swappable with HubSpot).
 */
import axios from "axios";

/**
 * Push a processed lead to Airtable CRM
 * @param {Object} lead - Processed lead object
 * @returns {Object} CRM response
 */
export async function pushToCRM(lead) {
  const apiKey = process.env.AIRTABLE_API_KEY;
  const baseId = process.env.AIRTABLE_BASE_ID;
  const tableName = process.env.AIRTABLE_TABLE_NAME || "Leads";

  if (!apiKey || !baseId) {
    console.warn("⚠️  Airtable not configured — skipping CRM push.");
    return { status: "skipped", reason: "CRM not configured" };
  }

  try {
    const response = await axios.post(
      `https://api.airtable.com/v0/${baseId}/${tableName}`,
      {
        records: [
          {
            fields: {
              Name: lead.name || "",
              Email: lead.email || "",
              Company: lead.company || "",
              "Job Title": lead.job_title || "",
              Phone: lead.phone || "",
              Source: lead.source || "website",
              Score: lead.analysis?.score || 0,
              Category: lead.analysis?.category || "COLD",
              Intent: lead.analysis?.intent || "Low",
              Budget: lead.analysis?.budget || "Unknown",
              Urgency: lead.analysis?.urgency || "Low",
              "ICP Match": lead.analysis?.icp_match || "Fair",
              Summary: lead.analysis?.summary || "",
              "Recommended Action": lead.analysis?.recommended_action || "",
              "Deal Size": lead.analysis?.estimated_deal_size || "Unknown",
              "Assigned Team": lead.analysis?.sales_rep_assignment || "smb",
              Message: lead.message || "",
              Timestamp: lead.timestamp || new Date().toISOString(),
              "Lead ID": lead.id || "",
            },
          },
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 10000,
      }
    );

    return {
      status: "success",
      crm: "airtable",
      record_id: response.data.records?.[0]?.id,
    };
  } catch (error) {
    console.error("CRM push failed:", error.message);
    return { status: "failed", error: error.message };
  }
}

/**
 * Update an existing CRM record
 * @param {string} recordId - Airtable record ID
 * @param {Object} fields - Fields to update
 */
export async function updateCRMRecord(recordId, fields) {
  const apiKey = process.env.AIRTABLE_API_KEY;
  const baseId = process.env.AIRTABLE_BASE_ID;
  const tableName = process.env.AIRTABLE_TABLE_NAME || "Leads";

  if (!apiKey || !baseId) return { status: "skipped" };

  try {
    await axios.patch(
      `https://api.airtable.com/v0/${baseId}/${tableName}`,
      {
        records: [{ id: recordId, fields }],
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      }
    );
    return { status: "updated", record_id: recordId };
  } catch (error) {
    return { status: "failed", error: error.message };
  }
}
