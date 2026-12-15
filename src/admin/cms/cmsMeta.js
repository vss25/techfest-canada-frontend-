/* Human labels for the Sanity content the panel edits.
   Values must match techfest-canada-backend services/cmsSchema.js. */

export const SPEAKER_TYPES = [
  { value: "speaker", label: "Speaker" },
  { value: "keynote", label: "Keynote" },
  { value: "panelist", label: "Panelist" },
  { value: "moderator", label: "Moderator" },
];

export const TECH_PILLARS = [
  { value: "ai", label: "Artificial Intelligence" },
  { value: "cybersecurity", label: "Cybersecurity & Digital Trust" },
  { value: "cloud-data", label: "Cloud & Data" },
  { value: "emerging-tech", label: "Emerging Tech" },
];

export const SECTORS = [
  { value: "healthcare-life-sci", label: "Public Healthcare" },
  { value: "manufacturing-supply", label: "Advanced Manufacturing & Supply Chain" },
  { value: "government", label: "Government & Public Sector" },
  { value: "financial-services", label: "Financial Services" },
  { value: "energy", label: "Energy & Sustainability" },
  { value: "media", label: "Media & Entertainment" },
];

export const PARTNER_CATEGORIES = [
  { value: "partnersAndSupporters", label: "Our Partners and Supporters" },
  { value: "governmentPartners", label: "Government Partners" },
  { value: "industryAssociates", label: "Industry Associates" },
  { value: "academicResearchInstitutions", label: "Academic and Research Institutions" },
  { value: "corporateEnterprisePartners", label: "Corporate and Enterprise Partners" },
  { value: "startupEcosystemPartners", label: "Startup and Ecosystem Partners" },
  { value: "internationalTradeBodies", label: "International Trade Bodies" },
  { value: "other", label: "Other" },
];

export const labelOf = (list, value) => list.find((x) => x.value === value)?.label || value || "";

/* Since Nov 2026 the editors save into the content workflow (cms/workflow.jsx): nothing goes live on save. */
export const LIVE_NOTE = "It isn't on the website yet: send it to staging from Changes when it's ready.";
