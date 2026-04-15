/**
 * Notification Service
 * Sends real-time Slack alerts for hot leads and email notifications.
 */
import axios from "axios";

/**
 * Send a Slack notification for a qualified lead
 * @param {Object} lead - Processed lead data
 * @returns {Object} Notification result
 */
export async function sendSlackAlert(lead) {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;

  if (!webhookUrl) {
    console.warn("⚠️  Slack webhook not configured — skipping notification.");
    return { status: "skipped", reason: "Slack not configured" };
  }

  const categoryEmoji = {
    HOT: "🔥",
    WARM: "🌤️",
    COLD: "❄️",
  };

  const emoji = categoryEmoji[lead.analysis?.category] || "📋";
  const category = lead.analysis?.category || "UNKNOWN";
  const score = lead.analysis?.score || 0;

  const blocks = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `${emoji} ${category} LEAD ALERT — Score: ${score}/100`,
      },
    },
    { type: "divider" },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*👤 Name:*\n${lead.name || "N/A"}` },
        { type: "mrkdwn", text: `*🏢 Company:*\n${lead.company || "N/A"}` },
        { type: "mrkdwn", text: `*📧 Email:*\n${lead.email || "N/A"}` },
        { type: "mrkdwn", text: `*📱 Phone:*\n${lead.phone || "N/A"}` },
        { type: "mrkdwn", text: `*💰 Budget:*\n${lead.analysis?.budget || "Unknown"}` },
        { type: "mrkdwn", text: `*⚡ Urgency:*\n${lead.analysis?.urgency || "Unknown"}` },
        { type: "mrkdwn", text: `*🎯 Intent:*\n${lead.analysis?.intent || "Unknown"}` },
        { type: "mrkdwn", text: `*📊 ICP Match:*\n${lead.analysis?.icp_match || "Unknown"}` },
      ],
    },
    { type: "divider" },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*📝 AI Summary:*\n${lead.analysis?.summary || "No summary available."}`,
      },
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*🎬 Recommended Action:*\n${lead.analysis?.recommended_action || "Review manually."}`,
      },
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*💵 Est. Deal Size:*  ${lead.analysis?.estimated_deal_size || "Unknown"}  |  *🏷️ Assigned:*  ${lead.analysis?.sales_rep_assignment || "Unassigned"}`,
      },
    },
    { type: "divider" },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `🔗 Source: ${lead.source || "Website"}  |  🕐 ${new Date().toLocaleString()}  |  🆔 ${lead.id || "N/A"}`,
        },
      ],
    },
  ];

  try {
    await axios.post(webhookUrl, { blocks }, { timeout: 5000 });
    return { status: "sent", channel: "slack" };
  } catch (error) {
    console.error("Slack notification failed:", error.message);
    return { status: "failed", error: error.message };
  }
}

/**
 * Send notification based on lead category
 */
export async function notifyByCategoriy(lead) {
  const category = lead.analysis?.category;

  switch (category) {
    case "HOT":
      return sendSlackAlert(lead);
    case "WARM":
      console.log(`📧 WARM lead "${lead.name}" → queued for nurture sequence.`);
      return { status: "queued", action: "nurture_sequence" };
    case "COLD":
      console.log(`🗄️  COLD lead "${lead.name}" → archived.`);
      return { status: "archived", action: "low_priority" };
    default:
      return { status: "unknown_category" };
  }
}
