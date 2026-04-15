/**
 * AI Lead Analysis Service
 * Uses OpenAI GPT-4.1 for intelligent lead scoring, intent analysis,
 * and actionable recommendations.
 */
import axios from "axios";

const SYSTEM_PROMPT = `You are an expert B2B sales qualification AI. Your job is to analyze inbound leads and provide structured scoring.

You must return ONLY valid JSON (no markdown, no code fences) with these exact fields:

{
  "score": <number 0-100>,
  "category": "<HOT|WARM|COLD>",
  "intent": "<Low|Medium|High>",
  "budget": "<Unknown|Low|Medium|Medium-High|High>",
  "urgency": "<Low|Medium|High>",
  "icp_match": "<Poor|Fair|Good|Excellent>",
  "summary": "<1-2 sentence summary of why this lead matters>",
  "recommended_action": "<specific next step>",
  "key_signals": ["<signal1>", "<signal2>", "<signal3>"],
  "risk_factors": ["<risk1>", "<risk2>"],
  "estimated_deal_size": "<range like $1k-$5k or Unknown>",
  "sales_rep_assignment": "<enterprise|mid-market|smb|partnerships>"
}

Scoring Guidelines:
- 80-100 (HOT): Clear budget, urgency, decision-maker, strong ICP match
- 50-79 (WARM): Some buying signals, needs nurturing, partial ICP match
- 0-49 (COLD): No clear intent, no budget mentioned, poor ICP match

Budget Detection:
- Look for dollar amounts, "budget", "investment", "spend"
- Infer from company size if possible

Urgency Detection:
- Keywords: "ASAP", "immediately", "this week", "deadline", "urgent"
- Timeline mentions: "Q1", "next month", "before launch"

Intent Analysis:
- Direct: "want to buy", "need a solution", "looking for vendor"
- Research: "exploring options", "comparing", "interested in"
- Low: Generic inquiry, information gathering

ICP Match (Ideal Customer Profile):
- B2B SaaS companies, 50-500 employees = Excellent
- Tech companies, any size = Good
- Non-tech B2B = Fair
- B2C or unclear = Poor`;

/**
 * Analyze a lead using AI
 * @param {Object} leadData - The lead information
 * @returns {Object} AI analysis result
 */
export async function analyzeLead(leadData) {
  const { name, email, company, message, source, phone, job_title } = leadData;

  const userPrompt = `Analyze this inbound lead:

Name: ${name || "Not provided"}
Email: ${email || "Not provided"}
Company: ${company || "Not provided"}
Job Title: ${job_title || "Not provided"}
Phone: ${phone || "Not provided"}
Message: ${message || "No message"}
Source: ${source || "Unknown"}
Email Domain: ${email ? email.split("@")[1] : "Unknown"}

Provide your structured JSON analysis.`;

  try {
    const response = await axios.post(
      "https://api.openai.com/v1/chat/completions",
      {
        model: process.env.AI_MODEL || "gpt-4.1",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 800,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      }
    );

    const content = response.data.choices[0].message.content;
    const parsed = JSON.parse(content);

    // Validate and sanitize
    return {
      score: Math.min(100, Math.max(0, parseInt(parsed.score) || 0)),
      category: ["HOT", "WARM", "COLD"].includes(parsed.category)
        ? parsed.category
        : "COLD",
      intent: parsed.intent || "Low",
      budget: parsed.budget || "Unknown",
      urgency: parsed.urgency || "Low",
      icp_match: parsed.icp_match || "Fair",
      summary: parsed.summary || "Analysis unavailable.",
      recommended_action: parsed.recommended_action || "Review manually.",
      key_signals: Array.isArray(parsed.key_signals)
        ? parsed.key_signals
        : [],
      risk_factors: Array.isArray(parsed.risk_factors)
        ? parsed.risk_factors
        : [],
      estimated_deal_size: parsed.estimated_deal_size || "Unknown",
      sales_rep_assignment: parsed.sales_rep_assignment || "smb",
    };
  } catch (error) {
    // Fallback: rule-based scoring when AI is unavailable
    console.error("AI Analysis failed, using fallback:", error.message);
    return fallbackAnalysis(leadData);
  }
}

/**
 * Rule-based fallback when AI is unavailable
 */
function fallbackAnalysis(leadData) {
  const { message = "", company = "", email = "" } = leadData;
  const msg = message.toLowerCase();
  let score = 30;

  // Budget signals
  const budgetMatch = msg.match(
    /\$[\d,]+k?|\d+[\s,]*(?:thousand|k)\b|budget|investment/i
  );
  if (budgetMatch) score += 20;

  // Urgency signals
  if (/asap|urgent|immediately|this week|deadline/i.test(msg)) score += 15;

  // Intent signals
  if (/want to|need|looking for|automate|solution|implement/i.test(msg))
    score += 15;
  if (/just browsing|curious|wondering/i.test(msg)) score -= 10;

  // Company email (not gmail/yahoo/etc)
  const freeEmails = [
    "gmail.com",
    "yahoo.com",
    "hotmail.com",
    "outlook.com",
    "aol.com",
  ];
  const domain = email.split("@")[1] || "";
  if (domain && !freeEmails.includes(domain.toLowerCase())) score += 10;

  // Company name present
  if (company && company.length > 2) score += 5;

  score = Math.min(100, Math.max(0, score));

  let category = "COLD";
  if (score >= 80) category = "HOT";
  else if (score >= 50) category = "WARM";

  return {
    score,
    category,
    intent: score >= 70 ? "High" : score >= 40 ? "Medium" : "Low",
    budget: budgetMatch ? "Medium" : "Unknown",
    urgency: /asap|urgent|immediately/i.test(msg) ? "High" : "Low",
    icp_match: "Fair",
    summary: `Fallback analysis: Lead scored ${score}/100 based on keyword signals.`,
    recommended_action:
      category === "HOT"
        ? "Immediate sales call"
        : category === "WARM"
          ? "Add to nurture sequence"
          : "Archive for later",
    key_signals: [],
    risk_factors: ["AI analysis unavailable — used rule-based fallback"],
    estimated_deal_size: "Unknown",
    sales_rep_assignment: "smb",
  };
}
