/**
 * Lead Enrichment Service
 * Augments lead data with company intelligence from external APIs.
 */
import axios from "axios";

/**
 * Enrich lead with external data (Clearbit / domain-based lookup)
 * @param {Object} leadData - Raw lead data
 * @returns {Object} Enriched lead data
 */
export async function enrichLead(leadData) {
  const enriched = { ...leadData };
  const domain = leadData.email ? leadData.email.split("@")[1] : null;

  if (!domain) return enriched;

  // Skip free email providers
  const freeProviders = [
    "gmail.com", "yahoo.com", "hotmail.com", "outlook.com",
    "aol.com", "icloud.com", "protonmail.com", "mail.com",
  ];
  if (freeProviders.includes(domain.toLowerCase())) {
    enriched.enrichment = {
      status: "skipped",
      reason: "Free email provider",
      company_type: "Individual / Unknown",
    };
    return enriched;
  }

  try {
    // Try Clearbit enrichment if API key is available
    if (process.env.CLEARBIT_API_KEY) {
      const clearbitData = await fetchClearbit(domain);
      enriched.enrichment = {
        status: "enriched",
        source: "clearbit",
        ...clearbitData,
      };
      return enriched;
    }

    // Fallback: basic domain intelligence
    enriched.enrichment = await basicDomainEnrichment(domain);
    return enriched;
  } catch (error) {
    console.error("Enrichment failed:", error.message);
    enriched.enrichment = {
      status: "failed",
      reason: error.message,
    };
    return enriched;
  }
}

/**
 * Fetch company data from Clearbit
 */
async function fetchClearbit(domain) {
  const response = await axios.get(
    `https://company.clearbit.com/v2/companies/find?domain=${domain}`,
    {
      headers: { Authorization: `Bearer ${process.env.CLEARBIT_API_KEY}` },
      timeout: 5000,
    }
  );

  const d = response.data;
  return {
    company_name: d.name || null,
    company_domain: d.domain || domain,
    industry: d.category?.industry || null,
    employee_count: d.metrics?.employees || null,
    estimated_revenue: d.metrics?.estimatedAnnualRevenue || null,
    location: d.geo ? `${d.geo.city}, ${d.geo.country}` : null,
    description: d.description || null,
    logo: d.logo || null,
    tech_stack: d.tech || [],
    founded_year: d.foundedYear || null,
    linkedin_url: d.linkedin?.handle
      ? `https://linkedin.com/company/${d.linkedin.handle}`
      : null,
  };
}

/**
 * Basic domain-based enrichment (no API key required)
 */
async function basicDomainEnrichment(domain) {
  return {
    status: "basic",
    source: "domain_analysis",
    company_domain: domain,
    company_name: domain.split(".")[0].charAt(0).toUpperCase() + domain.split(".")[0].slice(1),
    is_business_email: true,
    tld: domain.split(".").pop(),
    region_hint: inferRegionFromTLD(domain),
  };
}

/**
 * Infer rough region from TLD
 */
function inferRegionFromTLD(domain) {
  const tld = domain.split(".").pop().toLowerCase();
  const tldMap = {
    com: "Global", us: "United States", uk: "United Kingdom",
    co: "Colombia / Global", de: "Germany", fr: "France",
    in: "India", au: "Australia", ca: "Canada", jp: "Japan",
    io: "Global (Tech)", ai: "Global (Tech)",
  };
  return tldMap[tld] || "Unknown";
}
