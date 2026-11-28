const crypto = require("crypto");
const { GoogleGenAI } = require("@google/genai");
const env = require("../config/env");
const catalogService = require("./catalogService");
const toolRegistry = require("./toolRegistry");

// In-memory conversation session store with cryptographic IDs & LRU pruning
const MAX_SESSIONS = 5000;
const sessions = new Map();

// Rate limiter per session: max 30 requests per minute
const rateLimits = new Map();

function isRateLimited(identifier) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxReqs = 30;

  if (!rateLimits.has(identifier)) {
    rateLimits.set(identifier, { count: 1, resetAt: now + windowMs });
    return false;
  }

  const record = rateLimits.get(identifier);
  if (now > record.resetAt) {
    record.count = 1;
    record.resetAt = now + windowMs;
    return false;
  }

  record.count++;
  return record.count > maxReqs;
}

/** Validate session identifier format to prevent session hijacking */
function isValidSessionId(id) {
  if (!id || typeof id !== "string") return false;
  return /^[0-9a-zA-Z_-]{8,100}$/i.test(id);
}

function getOrCreateSession(sessionId) {
  const now = Date.now();
  if (sessionId && isValidSessionId(sessionId)) {
    if (sessions.has(sessionId)) {
      const sess = sessions.get(sessionId);
      sess.lastActive = now;
      return sess;
    }

    const sess = {
      id: sessionId,
      history: [],
      activeFilters: {},
      lastCards: [],
      selectedProject: null,
      lastIntent: null,
      lastDeveloper: null,
      lastCity: null,
      lastActive: now
    };

    if (sessions.size >= MAX_SESSIONS) {
      const firstKey = sessions.keys().next().value;
      sessions.delete(firstKey);
    }
    sessions.set(sessionId, sess);
    return sess;
  }

  const newId = `sess_${crypto.randomUUID()}`;
  const sess = {
    id: newId,
    history: [],
    activeFilters: {},
    lastCards: [],
    selectedProject: null,
    lastIntent: null,
    lastDeveloper: null,
    lastCity: null,
    lastActive: now
  };

  if (sessions.size >= MAX_SESSIONS) {
    const firstKey = sessions.keys().next().value;
    sessions.delete(firstKey);
  }

  sessions.set(newId, sess);

  const ttlMs = (env.ai?.sessionTtlMinutes || 60) * 60 * 1000;
  for (const [id, s] of sessions.entries()) {
    if (now - s.lastActive > ttlMs) {
      sessions.delete(id);
    }
  }

  return sess;
}

/** Redact sensitive customer PII before sending to external LLM or logging */
function redactPii(text) {
  if (!text || typeof text !== "string") return text;
  return text
    .replace(/(?:\+91[\-\s]?)?[6-9]\d{4}[\-\s]?\d{5}\b/g, "[PHONE REDACTED]")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL REDACTED]")
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[CARD REDACTED]")
    .replace(/\b\d{4}\s\d{4}\s\d{4}\b/g, "[AADHAAR REDACTED]")
    .replace(/\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b/gi, "[PAN REDACTED]");
}

/**
 * Clean unwanted raw markdown artifacts (double asterisks, hashes, backticks)
 * from text fields to ensure clean, professional presentation
 */
function cleanRawMarkdown(str) {
  if (!str || typeof str !== "string") return "";
  return str
    // Remove markdown heading hashes: ### Heading -> Heading
    .replace(/^#{1,6}\s+/gm, "")
    // Remove bold asterisks: **text** -> text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    // Remove italic asterisks: *text* -> text
    .replace(/\*([^*]+)\*/g, "$1")
    // Remove markdown backticks: `code` -> code
    .replace(/`([^`]+)`/g, "$1")
    // Remove markdown links: [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // Remove json blocks if leaked
    .replace(/```(?:json)?\s*[\s\S]*?```/gi, "")
    .trim();
}

/** Initialize Google GenAI client */
let aiClient = null;
function getGenAiClient() {
  if (aiClient) return aiClient;
  const key = env.ai?.geminiApiKey;
  if (!key || !env.ai?.enabled || env.ai?.provider !== "gemini") return null;
  try {
    aiClient = new GoogleGenAI({ apiKey: key });
    return aiClient;
  } catch (err) {
    console.warn("[Aura AI] Failed to initialize GoogleGenAI client:", err.message);
    return null;
  }
}

/**
 * Deduplicate repeated city names in location strings (e.g. "Bidhannagar, Kolkata, Kolkata" -> "Bidhannagar, Kolkata")
 */
function formatLocationCity(location, cityName) {
  if (!location) return cityName || "";
  if (!cityName) return location;
  const loc = String(location).trim();
  const city = String(cityName).trim();
  if (loc.toLowerCase().endsWith(city.toLowerCase()) || loc.toLowerCase().includes(city.toLowerCase())) {
    return loc;
  }
  return `${loc}, ${city}`;
}

/**
 * Universal Natural-Language Query Understanding & Multi-Intent Parser
 * Supports English, Hindi, Kannada, mixed phrasing, abbreviations, and multi-part questions
 */
function parseUniversalQuery(text, session) {
  const raw = String(text || "").trim();
  const t = ` ${raw.toLowerCase()} `
    .replace(/\bfalcn\b/g, "falcon")
    .replace(/\bbangaluru\b/g, "bangalore")
    .replace(/\bcheepest\b/g, "cheapest")
    .replace(/\bkalkata\b/g, "kolkata")
    .replace(/\bhydrabad\b/g, "hyderabad")
    .replace(/\bgurgoan\b/g, "gurugram");

  const plan = {
    originalQuery: raw,
    intents: [],
    city: null,
    locality: null,
    developer: null,
    projectName: null,
    projectSlug: null,
    bhk: null,
    minPrice: null,
    maxPrice: null,
    status: null,
    amenities: [],
    currency: "INR",
    isCheaperRequested: false,
    isMostExpensiveRequested: false,
    relativeProjectIndex: null,
    compareProjectNames: null,
    needsCarpetArea: false,
    needsEmi: false,
    needsFloorPlan: false,
    needsStats: false,
    needsEligibility: false,
    needsAreaConvert: false,
    educationalTopic: null,
    websiteTopic: null,
    loanPrincipal: null,
    loanYears: 20,
    loanRate: 8.5,
    downPaymentPct: 20,
    monthlyIncome: null
  };

  // 1. Language & Greeting Detection
  if (/^(hi|hello|hey|namaste|vanakkam|namaskara|good\s*(morning|afternoon|evening)|halo|help|start)\b/i.test(raw.trim())) {
    plan.intents.push("greeting");
  }

  // 2. Educational & Terminology Inquiries (Must be asking for explanation/definition)
  if (/(?:what\s*is|meaning\s*of|define|explain)\s*carpet\s*area|carpet\s*area\s*(?:vs|\/|versus)|difference\s*between\s*carpet/i.test(t)) {
    plan.intents.push("educational");
    plan.educationalTopic = "carpet_area";
  } else if (/carpet\s*area/i.test(t)) {
    plan.needsCarpetArea = true;
  }

  if (/(?:what\s*is|meaning\s*of|define|explain)\s*rera|\brera\s*act\b|escrow\s*account/i.test(t)) {
    plan.intents.push("educational");
    plan.educationalTopic = "rera";
  }
  if (/freehold\s*(?:vs|\/|or|versus|and)\s*leasehold|difference\s*between\s*(?:freehold|leasehold)/i.test(t)) {
    plan.intents.push("educational");
    plan.educationalTopic = "freehold_vs_leasehold";
  }
  if (/difference\s*(between)?\s*(ready|under)|ready\s*vs\s*under/i.test(t)) {
    plan.intents.push("educational");
    plan.educationalTopic = "ready_vs_under_construction";
  }
  if (/checklist|check\s*before|precautions\s*before|due\s*diligence/i.test(t)) {
    plan.intents.push("educational");
    plan.educationalTopic = "checklist_before_buying";
  }
  if (/suitable\s*for\s*(?:a\s*)?family|family\s*with\s*(?:children|kids)|kids\s*friendly|family\s*friendly/i.test(t)) {
    plan.intents.push("educational");
    plan.educationalTopic = "family";
  }
  if (/difference\s*(?:between\s*)?(?:the\s*)?(?:two\s*)?floor\s*plans?|compare\s*floor\s*plans?/i.test(t)) {
    plan.intents.push("educational");
    plan.educationalTopic = "floor_plan";
  }
  if (/unavailable|missing\s*info|transparency/i.test(t)) {
    plan.intents.push("educational");
    plan.educationalTopic = "unavailable";
  }

  // 3. Website Services & Policies
  if (/brokerage|commission|charges|zero\s*brokerage/i.test(t)) {
    plan.intents.push("website_info");
    plan.websiteTopic = "brokerage";
  }
  if (/contact|phone|call\s*you|customer\s*care|hotline|support\s*number/i.test(t)) {
    plan.intents.push("website_info");
    plan.websiteTopic = "contact";
  }

  // 4. Area Conversion
  const areaConvertMatch = t.match(/convert\s*(\d+(?:\.\d+)?)\s*(sqft|sqm|sqyd|acre|guntha|cent)\s*(?:to|in|into)\s*(sqft|sqm|sqyd|acre|guntha|cent)/i);
  if (areaConvertMatch) {
    plan.intents.push("area_conversion");
    plan.needsAreaConvert = true;
    plan.areaConvert = {
      value: parseFloat(areaConvertMatch[1]),
      fromUnit: areaConvertMatch[2].toLowerCase(),
      toUnit: areaConvertMatch[3].toLowerCase()
    };
  }

  // 5. City extraction with aliases (English, Hindi, Kannada, common misspellings)
  const cityAliases = [
    { name: "bangalore", aliases: ["bangalore", "bengaluru", "bangaluru", "bengalore", "benglore", "bengalor", "banglore", "whitefield", "sarjapur", "electronic city", "hebbal", "yelahanka"] },
    { name: "mumbai", aliases: ["mumbai", "mumbaai", "mumbay", "bombay", "navi mumbai", "thane", "worli", "powai", "bandra", "andheri", "malad", "kandivali", "borivali", "dadar", "chembur"] },
    { name: "pune", aliases: ["pune", "pcmc", "hinjewadi", "hinjawadi", "wakad", "baner", "kharadi", "hadapsar", "punawale", "balewadi", "kothrud"] },
    { name: "delhi", aliases: ["delhi", "delhi ncr", "new delhi", "south delhi", "dwarka", "rohini"] },
    { name: "noida", aliases: ["noida", "greater noida", "noida expressway", "sector 150", "sector 75"] },
    { name: "gurugram", aliases: ["gurugram", "gurgaon", "gurgoan", "golf course road", "sohna road", "cyber city"] },
    { name: "hyderabad", aliases: ["hyderabad", "hydrabad", "haderabad", "secunderabad", "gachibowli", "hitec city", "kondapur", "jubilee hills", "banjara hills"] },
    { name: "chennai", aliases: ["chennai", "madras", "omr", "ecr", "velachery", "anna nagar", "adyar"] },
    { name: "kolkata", aliases: ["kolkata", "kolkatta", "calcutta", "new town", "rajarhat", "salt lake", "alipore"] },
    { name: "ahmedabad", aliases: ["ahmedabad", "amdavad", "sg highway", "bopal", "satellite", "prahlad nagar"] },
    { name: "lucknow", aliases: ["lucknow", "gomti nagar", "hazratganj", "amar shaheed path"] },
    { name: "dubai", aliases: ["dubai", "uae", "downtown dubai", "dubai marina", "business bay", "palm jumeirah", "jvc"] },
    { name: "kochi", aliases: ["kochi", "cochin", "ernakulam", "kakkanad", "marine drive kochi"] },
    { name: "goa", aliases: ["goa", "panaji", "candolim", "calangute", "porvorim", "north goa"] },
    { name: "coimbatore", aliases: ["coimbatore", "rs puram", "race course"] },
    { name: "nagpur", aliases: ["nagpur", "wardha road"] },
    { name: "thrissur", aliases: ["thrissur", "trichur"] },
    { name: "trivandrum", aliases: ["trivandrum", "thiruvananthapuram"] },
    { name: "calicut", aliases: ["calicut", "kozhikode"] }
  ];

  for (const { name, aliases } of cityAliases) {
    for (const a of aliases) {
      if (t.includes(` ${a} `) || t.includes(` ${a},`) || t.includes(` ${a}.`) || t.includes(` ${a}?`) || t.includes(a)) {
        plan.city = name;
        if (name === "dubai") plan.currency = "AED";
        break;
      }
    }
    if (plan.city) break;
  }

  // Check if user explicitly asked for "all cities" or "across india"
  if (/all\s*cities|across\s*india|in\s*india|entire\s*country|any\s*city/i.test(t)) {
    plan.city = null;
    plan.searchAllCities = true;
  }

  // 6. BHK Extraction
  const bhkMatches = [...t.matchAll(/(\d)\s*(?:,|&|and|\/)?\s*(\d)?\s*(?:bhk|rk|bed|bedroom)/gi)]
    .flatMap(m => [m[1], m[2]])
    .filter(Boolean)
    .map(Number);
  if (bhkMatches.length > 0) {
    plan.bhk = [...new Set(bhkMatches)];
  }

  // 7. Money & Budget Extraction (Supports Lakhs, Crores, Millions, Decimals, Ranges)
  const toAmount = (valStr, unitStr) => {
    const n = parseFloat(valStr);
    if (isNaN(n)) return null;
    const u = String(unitStr || "").toLowerCase();
    if (/cr|crore/i.test(u)) return Math.round(n * 1e7);
    if (/l|lac|lacs|lakh|lakhs/i.test(u)) return Math.round(n * 1e5);
    if (/m|million/i.test(u)) return Math.round(n * 1e6);
    if (/k|thousand/i.test(u)) return Math.round(n * 1e3);
    return Math.round(n);
  };

  const rangeMatch = t.match(/(?:between|from)\s*₹?\s*(\d+(?:\.\d+)?)\s*(cr|crore|l|lac|lacs|lakh|lakhs|m)?\s*(?:to|-|and)\s*₹?\s*(\d+(?:\.\d+)?)\s*(cr|crore|l|lac|lacs|lakh|lakhs|m)\b/i);
  if (rangeMatch) {
    plan.minPrice = toAmount(rangeMatch[1], rangeMatch[2] || rangeMatch[4]);
    plan.maxPrice = toAmount(rangeMatch[3], rangeMatch[4]);
  } else {
    const underMatch = t.match(/(?:under|below|within|upto|up\s*to|less\s*than|max(?:imum)?|budget(?:\s*of)?|for|around|at)\s*₹?\s*(\d+(?:\.\d+)?)\s*(cr|crore|l|lac|lacs|lakh|lakhs|m)/i);
    if (underMatch) {
      plan.maxPrice = toAmount(underMatch[1], underMatch[2]);
    } else {
      const bareBudget = t.match(/(?:have|budget|spend)\s*₹?\s*(\d+(?:\.\d+)?)\s*(cr|crore|l|lac|lacs|lakh|lakhs|m)/i);
      if (bareBudget) {
        plan.maxPrice = toAmount(bareBudget[1], bareBudget[2]);
      } else {
        // Hindi / Hinglish postposition budget: e.g. "50 lakh ke andar", "1 crore budget hai", "60L tak"
        const postBudget = t.match(/₹?\s*(\d+(?:\.\d+)?)\s*(cr|crore|l|lac|lacs|lakh|lakhs|m)\s*(?:ke\s*andar|andar|ke\s*niche|niche|tak|budget\s*hai|budget)/i);
        if (postBudget) {
          plan.maxPrice = toAmount(postBudget[1], postBudget[2]);
        }
      }
    }
  }

  // 8. Factual Extrema: Cheapest vs Most Expensive & Carpet Maximization
  if (/largest\s*(?:carpet)?\s*area|biggest\s*(?:flat|apartment|carpet|area)|maximum\s*carpet|spacious/i.test(t)) {
    plan.sort = "carpet_desc";
    plan.intents.push("property_search");
  } else if (/cheaper|cheapest|cheepest|cheapst|sasta|lowest\s*(?:total\s*)?(?:purchase\s*)?price|lowest\s*priced|least\s*expensive|most\s*affordable|budget\s*friendly|lower\s*budget|less\s*price|kam\s*budget|affordable\s*options/i.test(t)) {
    plan.isCheaperRequested = true;
    plan.intents.push("cheapest_search");
  } else if (/most\s*expensive|highest\s*price|costliest|ultra\s*luxury|premium\s*most/i.test(t)) {
    plan.isMostExpensiveRequested = true;
    plan.intents.push("expensive_search");
  }

  // 9. Multi-turn relative references
  if (/(?:first|1st)\s*(?:one|project|property)/i.test(t)) plan.relativeProjectIndex = 0;
  else if (/(?:second|2nd)\s*(?:one|project|property)/i.test(t)) plan.relativeProjectIndex = 1;
  else if (/(?:third|3rd)\s*(?:one|project|property)/i.test(t)) plan.relativeProjectIndex = 2;
  else if (/(?:fourth|4th)\s*(?:one|project|property)/i.test(t)) plan.relativeProjectIndex = 3;

  // 10. Floor Plan Inquiries
  if (/floor\s*plan|layout|unit\s*plan|sanctioned\s*plan|3d\s*tour|3d\s*plan/i.test(t)) {
    plan.needsFloorPlan = true;
    plan.intents.push("floor_plan");
  }

  // 11. EMI & Financial Inquiries
  if (/\bemi\b|loan|down\s*payment|monthly\s*installment|interest\s*rate/i.test(t)) {
    plan.needsEmi = true;
    plan.intents.push("financial");

    const tenureMatch = t.match(/(\d+)\s*(?:years?|yrs?|saal)/i);
    if (tenureMatch) plan.loanYears = parseInt(tenureMatch[1], 10);

    const dpMatch = t.match(/(\d+)%\s*(?:down\s*payment|upfront)/i);
    if (dpMatch) plan.downPaymentPct = parseFloat(dpMatch[1]);
  }

  // 12. Income & Eligibility Inquiries
  if (/salary|income|eligib(?:ility|le)|afford/i.test(t)) {
    plan.needsEligibility = true;
    plan.intents.push("financial");
    const incMatch = t.match(/(?:salary|income)\s*(?:of|is)?\s*₹?\s*(\d+(?:\.\d+)?)\s*(l|lac|lacs|lakh|lakhs|k)?/i);
    if (incMatch) {
      plan.monthlyIncome = toAmount(incMatch[1], incMatch[2] || "l");
    }
  }

  // 13. Conversational Context & Follow-ups
  const isFollowUpWhatAboutCity = /^(?:what\s*about|and\s*in|how\s*about)\s+([a-z\s]+)\??$/i.test(raw.trim());
  if (isFollowUpWhatAboutCity && session && session.lastIntent) {
    plan.isFollowUp = true;
    const cityMatch = raw.trim().match(/^(?:what\s*about|and\s*in|how\s*about)\s+([a-z\s]+)\??$/i);
    if (cityMatch) {
      const candidateCity = cityMatch[1].trim().toLowerCase();
      for (const { name, aliases } of cityAliases) {
        if (aliases.includes(candidateCity) || name === candidateCity) {
          plan.city = name;
          break;
        }
      }
    }
    if (session.lastIntent === "developer_ranking") {
      plan.intents.push("developer_ranking");
      plan.rankingLimit = 5;
    } else if (session.lastIntent === "status_count") {
      plan.intents.push("status_count");
    } else if (session.lastIntent === "cheapest_search") {
      plan.intents.push("cheapest_search");
    }
  }

  const isFollowUpShowProjects = /^(?:show\s*(?:me\s*)?(?:its|their|the\s*developer'?s?)\s*projects?|list\s*(?:its|their)\s*projects?)/i.test(raw.trim());
  if (isFollowUpShowProjects && session && session.lastDeveloper) {
    plan.isFollowUp = true;
    plan.developer = session.lastDeveloper;
    plan.city = session.lastCity || null;
    plan.intents.push("property_search");
  }

  // 14. Developer Comparison Intent
  // e.g. "Compare Godrej and Lodha based on their project counts", "Compare Godrej and Lodha"
  const devCompMatch = t.match(/compare\s+(?:developer\s+|builder\s+)?([a-z0-9&.\s]+?)\s+(?:and|with|to|vs\.?)\s+([a-z0-9&.\s]+?)(?:\s+(?:based\s*on|by|in\s*terms\s*of|on\s*the\s*basis\s*of)\s*(?:their\s*)?(?:project\s*counts?|projects?|portfolio|numbers?))?(?:\?|$)/i);
  if (devCompMatch && !plan.intents.includes("compare_developers")) {
    const cleanDev = s => s.replace(/(?:\s+(?:based\s*on|by|in\s*terms\s*of|on\s*the\s*basis\s*of).*$)/i, "").replace(/[?.!]+$/, "").trim();
    const rawDevA = cleanDev(devCompMatch[1].replace(/^compare\s+/i, ""));
    const rawDevB = cleanDev(devCompMatch[2]);
    const devKeywords = ["godrej", "lodha", "prestige", "sobha", "brigade", "tata", "dlf", "puravankara", "shapoorji", "kalpataru", "rustomjee", "hiranandani", "kolte", "oberoi", "mahindra", "l&t", "piramal", "rohan", "salarpuria", "sattva", "emaar", "damac", "casagrand", "ds max"];
    const isDevA = devKeywords.some(k => rawDevA.toLowerCase().includes(k)) || /developer|builder/i.test(t);
    const isDevB = devKeywords.some(k => rawDevB.toLowerCase().includes(k)) || /developer|builder/i.test(t);
    const isCountCompare = /project\s*count|projects?|portfolio/i.test(t);
    if ((isDevA && isDevB) || (isCountCompare && !/floor\s*plan/i.test(t))) {
      plan.intents.push("compare_developers");
      plan.compareDevelopers = [rawDevA, rawDevB];
    }
  }

  // 15. Specific Developer Project Count Intent
  // e.g. "How many projects does Godrej Properties have?", "How many projects does Prestige have?"
  const devCountMatch = t.match(/(?:how\s*many\s*projects\s*does\s+([a-z0-9&.\s]+?)\s*(?:have|own|list|develop)|count\s*of\s*projects\s*(?:by|for|of)\s+([a-z0-9&.\s]+?)(?:\s*in\s*([a-z\s]+))?)(?:\?|$)/i);
  if (devCountMatch && !plan.intents.includes("developer_project_count")) {
    const devTarget = (devCountMatch[1] || devCountMatch[2] || "").replace(/[?.!]+$/, "").trim();
    if (devTarget) {
      plan.intents.push("developer_project_count");
      plan.developerTarget = devTarget;
    }
  }

  // 16. Developer Ranking Intent (All phrasing variants)
  const isDevRankingQuery = (
    /(?:which|what|who)\s*(?:is|has)?\s*(?:the\s*)?(?:developer|builder)?\s*(?:has\s*)?(?:the\s*)?(?:highest|most|maximum|largest|biggest|top|leader|leading|fewest|least|lowest)\s*(?:number\s*of\s*)?(?:projects|portfolio|listings|properties|units)/i.test(t) ||
    /who\s*(?:has|is)\s*(?:the\s*)?(?:largest\s*portfolio|most\s*projects|maximum\s*listings|most\s*listed)/i.test(t) ||
    /rank\s*(?:the\s*)?(?:top\s*)?(?:developers|builders)/i.test(t) ||
    /(?:top|give\s*me\s*the\s*top)\s*(\d+|five|ten)?\s*(?:developers|builders)\s*(?:by|based\s*on)?\s*(?:project\s*count|listings|number)?/i.test(t) ||
    /(?:developer|builder)\s*(?:with\s*)?(?:the\s*)?(?:fewest|least|lowest)\s*projects/i.test(t) ||
    /(?:developer|builder)\s*(?:with\s*)?(?:the\s*)?(?:most|highest|maximum)\s*projects/i.test(t) ||
    /which\s*(?:developer|builder)\s*has\s*(?:the\s*)?most\s*projects/i.test(t) ||
    /developer\s*rankings?/i.test(t)
  );

  if (isDevRankingQuery && !plan.intents.includes("compare_developers") && !plan.intents.includes("developer_project_count")) {
    plan.intents.push("developer_ranking");
    if (/fewest|least|lowest/i.test(t)) {
      plan.sortOrder = "asc";
    } else {
      plan.sortOrder = "desc";
    }
    const numMatch = t.match(/(?:top|rank)\s*(\d+|five|ten)\b/i);
    if (numMatch) {
      if (numMatch[1].toLowerCase() === "ten") plan.rankingLimit = 10;
      else if (numMatch[1].toLowerCase() === "five") plan.rankingLimit = 5;
      else plan.rankingLimit = parseInt(numMatch[1], 10);
    } else {
      plan.rankingLimit = 10;
    }
  }

  // 17. City Ranking Intent
  // e.g. "Which city has the highest number of projects?"
  if (/(?:which|what)\s*city\s*has\s*(?:the\s*)?(?:highest|most|maximum|largest)\s*(?:number\s*of\s*)?(?:projects|properties|listings)/i.test(t) ||
      /rank\s*cities\s*(?:by|based\s*on)\s*(?:projects?|listings?)/i.test(t)) {
    plan.intents.push("city_ranking");
  }

  // 18. Inventory Status Count Intent
  // e.g. "How many ready-to-move properties are available in Pune?"
  const statusCountMatch = t.match(/how\s*many\s*(ready(?:[-\s]*to[-\s]*move)?|rtm|under[-\s]*construction|uc)\s*(?:properties|projects|flats|apartments|homes)?\s*(?:are\s*available\s*|are\s*there\s*)?in\s*([a-z\s]+)/i);
  if (statusCountMatch) {
    plan.intents.push("status_count");
    const st = statusCountMatch[1].toLowerCase();
    if (st.includes("ready") || st.includes("rtm")) plan.status = "ready-to-move";
    else if (st.includes("under") || st.includes("uc")) plan.status = "under-construction";
    if (statusCountMatch[2]) {
      const candCity = statusCountMatch[2].replace(/[?.!]+$/, "").trim().toLowerCase();
      for (const { name, aliases } of cityAliases) {
        if (aliases.includes(candCity) || name === candCity) {
          plan.city = name;
          break;
        }
      }
    }
  }

  // 19. Cheapest Properties List Intent (Explicit count requests like "ten cheapest 2 BHK")
  const cheapestListMatch = t.match(/(?:show|give|find|list|tell)\s*(?:me\s*)?(?:the\s*)?(\d+|ten|five)?\s*(?:cheapest|most\s*affordable|lowest\s*priced)\s*(\d)?\s*bhk/i);
  if (cheapestListMatch) {
    if (!plan.intents.includes("cheapest_search")) plan.intents.push("cheapest_search");
    plan.isCheaperRequested = true;
    const lStr = (cheapestListMatch[1] || "").toLowerCase();
    if (lStr === "ten" || lStr === "10") plan.limit = 10;
    else if (lStr === "five" || lStr === "5") plan.limit = 5;
    else if (lStr) plan.limit = parseInt(lStr, 10);
    else plan.limit = 10;
    if (cheapestListMatch[2]) {
      plan.bhk = [parseInt(cheapestListMatch[2], 10)];
    }
  }

  // 20. Amenities Search Intent
  // e.g. "Show me properties near a metro station with a children's play area"
  const amenitiesList = [];
  if (/metro|subway|train|railway/i.test(t)) amenitiesList.push("metro");
  if (/children|kid|play\s*area|toddler/i.test(t)) amenitiesList.push("kids_play");
  if (/gym|fitness|workout/i.test(t)) amenitiesList.push("gym");
  if (/pool|swimming/i.test(t)) amenitiesList.push("pool");
  if (/clubhouse|club/i.test(t)) amenitiesList.push("clubhouse");
  if (amenitiesList.length > 0) {
    plan.amenities = amenitiesList;
    if (!plan.intents.includes("property_search") && !plan.intents.includes("developer_ranking") && !plan.intents.includes("educational")) {
      plan.intents.push("property_search");
    }
  }

  // 21. General Comparison Intent (Projects)
  if (!plan.intents.includes("compare_developers")) {
    const compMatch = t.match(/compare\s+([^,]+?)\s+(?:and|with|to|vs\.?)\s+([^?]+)/i);
    if (compMatch) {
      plan.intents.push("compare");
      const clean = s => s.replace(/^compare\s+/i, "").replace(/[?.!]+$/, "").trim();
      plan.compareProjectNames = [clean(compMatch[1]), clean(compMatch[2])];
    } else if (/which\s*is\s*better|compare\s*(them|both|these)/i.test(t)) {
      plan.intents.push("compare");
    }
  }

  // 22. Construction Status Filter
  if (!plan.status) {
    if (/ready\s*to\s*move|\brtm\b|\bready\b|immediate\s*possession|completed|taiyar/i.test(t)) {
      plan.status = "ready-to-move";
    } else if (/under\s*construction|\buc\b/i.test(t)) {
      plan.status = "under-construction";
    } else if (/new\s*launch|pre\s*launch/i.test(t)) {
      plan.status = "new-launch";
    }
  }

  // 23. Specific Known Developer Matching
  const knownDevelopers = [
    "godrej properties", "godrej", "lodha group", "lodha", "prestige group", "prestige", "soobha", "sobha", "brigade group", "brigade", "tata", "dlf", "puravankara",
    "shapoorji", "kalpataru", "rustomjee", "hiranandani", "kolte patil", "oberoi", "mahindra",
    "l&t", "piramal", "rohan", "salarpuria", "sattva", "emaar", "damac", "casagrand", "ds max"
  ];
  for (const d of knownDevelopers) {
    if (t.includes(` ${d} `) || t.includes(` ${d}'s`)) {
      plan.developer = d === "l&t" ? "L&T" : d.charAt(0).toUpperCase() + d.slice(1);
      break;
    }
  }

  // 24. Named Project Extraction
  if (!plan.compareProjectNames && !plan.intents.includes("greeting") && !plan.intents.includes("educational") && !plan.intents.includes("developer_ranking") && !plan.intents.includes("compare_developers") && !plan.intents.includes("developer_project_count")) {
    const detailMatch = t.match(/(?:tell\s*me\s*about|details\s*of|about\s*project|overview\s*of)\s+([^?.!]+)/i);
    if (detailMatch) {
      plan.projectName = detailMatch[1].trim();
      plan.intents.push("project_details");
    } else {
      const iconicProjects = [
        "prestige falcon city", "wadhwa wise city", "lodha upper thane", "godrej carmichael",
        "rohan prathama", "super homez harmony", "shree ganesh residency", "dorabjee heights"
      ];
      for (const ip of iconicProjects) {
        if (t.includes(ip)) {
          plan.projectName = ip;
          plan.intents.push("project_details");
          break;
        }
      }
    }
  }

  // 25. Fallback Intent: If no intent, determine if it has search attributes or is unresolved
  if (plan.intents.length === 0) {
    if (plan.city || plan.bhk || plan.maxPrice || plan.developer || plan.amenities.length > 0 || plan.status) {
      plan.intents.push("property_search");
    } else {
      plan.intents.push("unresolved_query");
    }
  }

  return plan;
}

/**
 * Intelligent Multi-Tool Orchestration Engine
 * Executes all necessary backend tools for a given query plan
 */
async function executeToolPlan(plan, session) {
  catalogService.initCatalog();
  const results = {
    plan: plan,
    executedTools: [],
    facts: {},
    candidateCards: [],
    comparisonTable: null,
    calculation: null,
    educationalData: null,
    websiteData: null,
    floorPlanData: null,
    statsData: null
  };

  // 1. Handle Greetings & Pure Conversational Messages
  if (plan.intents.includes("greeting") && plan.intents.length === 1) {
    results.executedTools.push("greeting_handler");
    results.facts.greeting = true;
    return results;
  }

  // 1b. Handle Unresolved / Ambiguous Queries Honestly Without Generic Fallback Cards
  if (plan.intents.includes("unresolved_query")) {
    results.unresolved = true;
    results.facts.unresolved = true;
    results.candidateCards = [];
    return results;
  }

  // 1c. Handle Dynamic Developer Rankings
  if (plan.intents.includes("developer_ranking")) {
    results.executedTools.push("get_developer_rankings");
    const rankings = toolRegistry.getDeveloperRankings({
      city: plan.city,
      limit: plan.rankingLimit || 10,
      sortOrder: plan.sortOrder || "desc"
    });
    results.developerRankings = rankings;
    results.facts.developerRankings = rankings;
    session.lastDeveloper = rankings.topDeveloper?.developer;
    session.lastIntent = "developer_ranking";
    session.lastCity = plan.city;
    results.candidateCards = [];
    return results;
  }

  // 1d. Handle Developer Comparison
  if (plan.intents.includes("compare_developers") && plan.compareDevelopers) {
    results.executedTools.push("compare_developers");
    const devComp = toolRegistry.compareDevelopers({
      developerA: plan.compareDevelopers[0],
      developerB: plan.compareDevelopers[1],
      city: plan.city
    });
    results.developerComparison = devComp;
    results.comparisonTable = devComp.comparisonTable;
    results.facts.developerComparison = devComp;
    session.lastIntent = "compare_developers";
    results.candidateCards = [];
    return results;
  }

  // 1e. Handle Specific Developer Project Count
  if (plan.intents.includes("developer_project_count") && plan.developerTarget) {
    results.executedTools.push("get_developer_details");
    const devDet = toolRegistry.getDeveloperDetails({
      developerName: plan.developerTarget
    });
    results.developerDetails = devDet;
    results.facts.developerDetails = devDet;
    if (devDet.found) {
      session.lastDeveloper = devDet.developerName;
    }
    session.lastIntent = "developer_details";
    results.candidateCards = [];
    return results;
  }

  // 1f. Handle City Project Count Rankings
  if (plan.intents.includes("city_ranking")) {
    results.executedTools.push("get_city_rankings");
    const cityRanks = toolRegistry.getCityRankings({ limit: 10 });
    results.cityRankings = cityRanks;
    results.facts.cityRankings = cityRanks;
    session.lastIntent = "city_ranking";
    results.candidateCards = [];
    return results;
  }

  // 1g. Handle Inventory Status Count (e.g. Ready-to-move in Pune)
  if (plan.intents.includes("status_count")) {
    results.executedTools.push("get_inventory_status_count");
    const sc = toolRegistry.getInventoryStatusCount({
      city: plan.city,
      status: plan.status
    });
    results.inventoryStatusCount = sc;
    results.facts.inventoryStatusCount = sc;
    session.lastIntent = "status_count";
    session.lastCity = plan.city;
    results.candidateCards = [];
    return results;
  }

  // 2. Handle Real Estate Educational Knowledge
  if (plan.intents.includes("educational") && plan.educationalTopic) {
    results.executedTools.push("get_educational_answer");
    const edu = toolRegistry.getGeneralRealEstateAnswer({ topic: plan.educationalTopic });
    results.educationalData = edu;
    results.facts.educational = edu;
    results.candidateCards = [];
    if (plan.intents.length === 1) {
      return results;
    }
  }

  // 3. Handle Website Services & Policy Inquiries
  if (plan.intents.includes("website_info")) {
    results.executedTools.push("get_website_features");
    const web = toolRegistry.getWebsiteFeatures({ feature: plan.websiteTopic });
    results.websiteData = web;
    results.facts.website = web;
  }

  // 4. Handle Area Unit Conversions
  if (plan.needsAreaConvert && plan.areaConvert) {
    results.executedTools.push("convert_area_unit");
    const conv = toolRegistry.convertAreaUnit(plan.areaConvert);
    results.facts.areaConversion = conv;
  }

  // 5. Handle Catalog Statistics
  if (plan.needsStats) {
    results.executedTools.push("get_catalog_stats");
    const stats = toolRegistry.getCatalogStats({
      city: plan.city,
      bhk: plan.bhk ? plan.bhk[0] : null,
      maxPrice: plan.maxPrice,
      status: plan.status
    });
    results.statsData = stats;
    results.facts.stats = stats;
  }

  // 6. Handle Project Comparison
  if (plan.intents.includes("compare")) {
    results.executedTools.push("compare_projects");
    let projIdentifiers = plan.compareProjectNames || [];
    if (projIdentifiers.length < 2 && session.lastCards && session.lastCards.length >= 2) {
      projIdentifiers = [session.lastCards[0].slug, session.lastCards[1].slug];
    }
    if (projIdentifiers.length >= 2) {
      const comp = toolRegistry.compareProjects({ identifiers: projIdentifiers });
      if (comp.success) {
        results.comparisonTable = comp.comparisonTable;
        results.candidateCards = comp.projects;
        results.facts.comparison = comp;
      }
    }
  }

  // 7. Handle Specific Project Details & Relative Turn References
  let targetProject = null;
  if (plan.relativeProjectIndex !== null && plan.relativeProjectIndex !== undefined) {
    const idx = plan.relativeProjectIndex;
    if (session.lastCards && session.lastCards[idx]) {
      targetProject = catalogService.getProjectBySlugOrName(session.lastCards[idx].slug);
    }
  } else if (plan.projectName) {
    targetProject = catalogService.getProjectBySlugOrName(plan.projectName);
  }

  if (targetProject) {
    results.executedTools.push("get_project_details");
    session.selectedProject = targetProject;
    results.candidateCards = [targetProject];
    results.facts.targetProject = {
      name: targetProject.name,
      slug: targetProject.slug,
      builder: targetProject.builder,
      location: targetProject.location,
      cityName: targetProject.cityName,
      price: targetProject.price,
      priceNumeric: targetProject.priceNumeric,
      flatTypes: targetProject.flatTypes,
      carpetArea: targetProject.carpetArea,
      status: targetProject.status,
      possession: targetProject.possession,
      rera: targetProject.rera,
      has3D: targetProject.has3D,
      priceNote: targetProject.priceNote || null,
      overview: targetProject.overview
    };
  }

  // 8. Handle Floor Plans
  if (plan.needsFloorPlan) {
    results.executedTools.push("get_floor_plans");
    const projForPlan = targetProject || session.selectedProject || (session.lastCards && session.lastCards[0]);
    if (projForPlan) {
      const fp = toolRegistry.getFloorPlans({ identifier: projForPlan.slug || projForPlan.id, bhk: plan.bhk });
      results.floorPlanData = fp;
      results.facts.floorPlans = fp;
      if (results.candidateCards.length === 0) results.candidateCards = [projForPlan];
    }
  }

  // 9. Handle Cheapest Property Search
  if (plan.intents.includes("cheapest_search")) {
    results.executedTools.push("get_cheapest_property");
    const cheapestRes = toolRegistry.getCheapestProperty({
      city: plan.city,
      bhk: plan.bhk ? plan.bhk[0] : null,
      currency: plan.currency,
      limit: plan.limit || 10
    });
    if (cheapestRes.found) {
      results.facts.cheapestProperty = {
        name: cheapestRes.project.name,
        price: cheapestRes.project.price,
        priceNumeric: cheapestRes.project.priceNumeric,
        builder: cheapestRes.project.builder,
        location: formatLocationCity(cheapestRes.project.location, cheapestRes.project.cityName),
        cityName: cheapestRes.project.cityName,
        matchingConfiguration: cheapestRes.matchingConfiguration,
        totalMatchesInCatalog: cheapestRes.totalMatchesInCatalog
      };
      const cardsList = cheapestRes.allProjects && cheapestRes.allProjects.length > 0
        ? cheapestRes.allProjects
        : [cheapestRes.project, ...(cheapestRes.otherAffordableOptions || [])];
      results.candidateCards = cardsList.slice(0, plan.limit || 4);
      session.selectedProject = cheapestRes.project;
      session.lastIntent = "cheapest_search";
    }
  }

  // 10. Handle Most Expensive Property Search
  if (plan.intents.includes("expensive_search")) {
    results.executedTools.push("get_most_expensive_property");
    const expensiveRes = toolRegistry.getMostExpensiveProperty({
      city: plan.city,
      bhk: plan.bhk ? plan.bhk[0] : null,
      currency: plan.currency
    });
    if (expensiveRes.found) {
      results.facts.luxuryProperty = {
        name: expensiveRes.project.name,
        price: expensiveRes.project.price,
        builder: expensiveRes.project.builder,
        location: formatLocationCity(expensiveRes.project.location, expensiveRes.project.cityName),
        cityName: expensiveRes.project.cityName
      };
      results.candidateCards = [expensiveRes.project, ...(expensiveRes.otherLuxuryOptions || [])].slice(0, 4);
      session.selectedProject = expensiveRes.project;
      session.lastIntent = "expensive_search";
    }
  }

  // 11. Handle Home Loan EMI Calculation
  if (plan.needsEmi) {
    results.executedTools.push("calculate_emi");
    let propertyPrice = null;
    if (results.facts.cheapestProperty?.priceNumeric) {
      propertyPrice = results.facts.cheapestProperty.priceNumeric;
    } else if (targetProject?.priceNumeric) {
      propertyPrice = targetProject.priceNumeric;
    } else if (session.selectedProject?.priceNumeric) {
      propertyPrice = session.selectedProject.priceNumeric;
    } else if (plan.maxPrice) {
      propertyPrice = plan.maxPrice;
    } else if (session.lastCards && session.lastCards[0]?.priceNumeric) {
      propertyPrice = session.lastCards[0].priceNumeric;
    } else {
      propertyPrice = 5000000;
    }

    const emiCalc = toolRegistry.calculateEmi({
      propertyPrice: propertyPrice,
      loanPrincipal: plan.loanPrincipal,
      years: plan.loanYears || 20,
      ratePct: plan.loanRate || 8.5,
      downPaymentPct: plan.downPaymentPct || 20
    });
    results.calculation = emiCalc;
    results.facts.emiCalculation = emiCalc;
  }

  // 12. Handle Loan Eligibility
  if (plan.needsEligibility && plan.monthlyIncome) {
    results.executedTools.push("calculate_eligibility");
    const elig = toolRegistry.calculateEligibility({
      monthlyIncome: plan.monthlyIncome,
      ratePct: plan.loanRate || 8.5,
      years: plan.loanYears || 20
    });
    results.calculation = elig;
    results.facts.eligibilityCalculation = elig;
  }

  // 13. General Property Search (Strictly disabled for pure statistical, ranking, or count queries)
  const isStatisticalOrAdvisory = (
    plan.intents.includes("developer_ranking") ||
    plan.intents.includes("compare_developers") ||
    plan.intents.includes("developer_project_count") ||
    plan.intents.includes("city_ranking") ||
    plan.intents.includes("status_count") ||
    plan.intents.includes("unresolved_query") ||
    plan.intents.includes("greeting") ||
    (plan.intents.includes("educational") && !plan.intents.includes("property_search"))
  );

  if (!isStatisticalOrAdvisory && results.candidateCards.length === 0 && (plan.intents.includes("property_search") || plan.city || plan.bhk || plan.maxPrice)) {
    results.executedTools.push("search_catalog");
    let mergedFilters = {};
    if (plan.isFollowUp) {
      mergedFilters = {
        ...session.activeFilters,
        ...(plan.city ? { city: plan.city } : {}),
        ...(plan.searchAllCities ? { city: null } : {}),
        ...(plan.developer ? { developer: plan.developer } : {}),
        ...(plan.bhk ? { bhk: plan.bhk } : {}),
        ...(plan.status ? { status: plan.status } : {}),
        currency: plan.currency || "INR"
      };
    } else {
      // Independent query: reset previous filters to prevent context bleeding
      mergedFilters = {
        ...(plan.city ? { city: plan.city } : {}),
        ...(plan.locality ? { locality: plan.locality } : {}),
        ...(plan.developer ? { developer: plan.developer } : {}),
        ...(plan.bhk ? { bhk: plan.bhk } : {}),
        ...(plan.status ? { status: plan.status } : {}),
        ...(plan.amenities && plan.amenities.length > 0 ? { amenities: plan.amenities } : {}),
        currency: plan.currency || "INR"
      };
      if (plan.minPrice) mergedFilters.minPrice = plan.minPrice;
      if (plan.maxPrice) mergedFilters.maxPrice = plan.maxPrice;
    }

    if (plan.isCheaperRequested && session.lastCards && session.lastCards.length > 0) {
      const validPrices = session.lastCards.map(c => c.priceNumeric).filter(p => typeof p === "number" && p > 0);
      if (validPrices.length > 0) {
        mergedFilters.maxPrice = Math.min(...validPrices) - 1;
      }
    }

    session.activeFilters = mergedFilters;
    session.lastIntent = "property_search";
    const sortOrder = plan.sort || (plan.isCheaperRequested ? "price_asc" : "recommended");
    const searchRes = catalogService.searchCatalog(mergedFilters, {
      limit: plan.limit || env.ai?.maxCandidateProjects || 4,
      sort: sortOrder
    });

    results.candidateCards = searchRes.projects;
    results.facts.catalogSearch = {
      totalMatches: searchRes.totalMatches,
      returnedCount: searchRes.projects.length,
      filtersApplied: mergedFilters
    };
  }

  if (results.candidateCards.length > 0) {
    session.lastCards = results.candidateCards;
    if (!session.selectedProject) {
      session.selectedProject = results.candidateCards[0];
    }
  }

  return results;
}

/**
 * Stage 3: Grounded Conversational Synthesis with Gemini (or Deterministic Fallback)
 * Produces structured, professional responses without raw markdown characters
 */
async function synthesizeResponse(userMessage, toolResults, session) {
  const client = getGenAiClient();
  const model = env.ai?.geminiModel || "gemini-3.5-flash";
  const { facts, plan, candidateCards, comparisonTable, calculation, educationalData } = toolResults;

  const systemInstruction = `You are Aura AI, Senior Real Estate Advisory Specialist at AuraLiving (PropertyPistol).
Communicate like an experienced, professional, and friendly human property advisor.
Strictly adhere to the following rules:

1. GROUNDING RULE: Ground all property details, prices, counts, carpet areas, and calculations strictly on the Verified Facts provided. NEVER invent projects, prices, or bank offers.
2. RAW MARKDOWN BAN: NEVER output raw Markdown formatting characters such as double asterisks (**), Markdown heading hashes (###), backticks (\`), or unformatted pipe tables. All headings must be placed inside the structured "sections" array. Text must be clean and ready for React rendering.
3. ADVISORY TONE: Be helpful, concise, and articulate. Do not repeat the same project details in title, summary, and bullet points. Avoid repetitive promotional catchphrases like "Based on our verified catalog" or "Zero brokerage guarantee" on every turn.
4. FINANCIAL QUESTIONS: Clearly explain 80% LTV financing, 20% down payment, and 8.5% illustrative benchmark rate with disclaimer.
5. MISSING INFORMATION: If information is not in facts, state clearly and politely that it is unavailable. Never fabricate.
6. OUTPUT SCHEMA: Output strictly valid JSON matching this schema:
{
  "title": "Short, natural, professional title",
  "summary": "1-2 sentence executive summary answering the user directly",
  "sections": [
    {
      "heading": "Clear section heading",
      "text": "Clean descriptive narrative",
      "points": ["Bullet 1", "Bullet 2"]
    }
  ],
  "followUps": ["Relevant follow-up 1", "Relevant follow-up 2", "Relevant follow-up 3"]
}`;

  // For pure catalog statistics, counts, rankings, and developer comparisons, return deterministic response
  // to ensure 100% factual accuracy and zero LLM numeric divergence
  if (
    toolResults.developerRankings ||
    toolResults.developerComparison ||
    toolResults.developerDetails ||
    toolResults.cityRankings ||
    toolResults.inventoryStatusCount
  ) {
    return buildDeterministicResponse(toolResults);
  }

  if (client && env.ai?.enabled && env.ai?.provider === "gemini") {
    try {
      const prompt = `User Query: "${redactPii(userMessage)}"
Verified Facts from Backend Tools:
${JSON.stringify(facts, null, 2)}

Generate a complete, structured, and factual advisory response.`;

      const response = await client.models.generateContent({
        model: model,
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json"
        }
      });

      if (response && response.text) {
        const parsed = JSON.parse(response.text.trim());
        return {
          title: cleanRawMarkdown(parsed.title || "Property Advisory"),
          summary: cleanRawMarkdown(parsed.summary || ""),
          sections: (parsed.sections || []).map(s => ({
            heading: cleanRawMarkdown(s.heading || ""),
            text: cleanRawMarkdown(s.text || ""),
            points: (s.points || []).map(cleanRawMarkdown)
          })),
          followUps: (parsed.followUps || []).map(cleanRawMarkdown),
          provider: toolResults.executedTools && toolResults.executedTools.length > 0 ? "hybrid_gemini_tools" : "gemini",
          model: model
        };
      }
    } catch (err) {
      console.warn("[Aura AI] Gemini synthesis call failed, falling back to deterministic response:", err.message);
    }
  }

  // Deterministic Fallback Synthesis
  return buildDeterministicResponse(toolResults);
}

/**
 * Deterministic Response Builder for Fallback / Offline / Zero-Latency Mode
 */
function buildDeterministicResponse(toolResults) {
  const { plan = {}, facts = {}, candidateCards = [], comparisonTable, calculation, educationalData, statsData, floorPlanData } = toolResults;

  let title = "Verified Property Advisory";
  let summary = "";
  const sections = [];
  let followUps = [];

  // 1. Greeting
  if (facts.greeting) {
    title = "Welcome to AuraLiving Real Estate Advisory";
    summary = "Hello! I am Aura AI, your dedicated real estate advisor. How can I assist you with your home search today?";
    sections.push({
      heading: "How I Can Help",
      text: "You can ask me to discover top-rated properties, compare projects, check carpet areas, review verified floor plans, calculate home loan EMIs, or explore micro-markets across India and Dubai.",
      points: [
        "Discover 1, 2, 3 & 4 BHK apartments within your preferred budget",
        "Compare pricing, configurations, and RERA compliance side by side",
        "Calculate home loan EMIs with 80% financing benchmarks",
        "Explore interactive 2D and 3D architectural floor plans"
      ]
    });
    followUps = [
      "Find 2 BHK in Pune under 75 Lakhs",
      "Which is the cheapest flat in Bangalore?",
      "What is the difference between carpet area and built-up area?"
    ];
    return { title, summary, sections, followUps, provider: "rule-based-fallback", model: "deterministic-engine" };
  }

  // 1b. Unresolved / Ambiguous Queries (Honest Advisory Guidance Without Generic Property Cards)
  if (toolResults.unresolved) {
    title = "Property Advisory Assistance";
    summary = "I'm here to assist you with our catalog of 7,415 verified residences across India and Dubai. Could you please specify your preferred city, configuration, or budget?";
    sections.push({
      heading: "Recommended Inquiries",
      text: "You can ask questions such as:",
      points: [
        "Which developer has the highest number of projects on your website?",
        "Which is the cheapest 2 BHK in Pune or Bangalore?",
        "Compare Godrej and Lodha based on their project counts",
        "Calculate EMI for a 40 lakh loan at 8.5% for 20 years",
        "What is RERA?"
      ]
    });
    followUps = [
      "Find 2 BHK in Pune under 75 Lakhs",
      "Which is the cheapest flat in Bangalore?",
      "Who has the largest portfolio on your website?"
    ];
    return { title, summary, sections, followUps, provider: "advisory_guidance", model: "verified-catalog-engine" };
  }

  // 1c. Developer Rankings & Portfolio Extrema
  if (toolResults.developerRankings) {
    const dr = toolResults.developerRankings;
    if (dr.sortOrder === "asc") {
      title = `Developers with Fewest Projects${dr.city ? ` in ${dr.city}` : " on AuraLiving"}`;
      summary = `In our catalog${dr.city ? ` for ${dr.city}` : ""}, developers with the lowest active listings include ${dr.rankings.slice(0, 3).map(r => `${r.developer} (${r.projectCount} project)`).join(", ")}.`;
      sections.push({
        heading: "Developer Project Counts (Ascending)",
        text: "Developers with focused or niche catalog listings:",
        points: dr.rankings.map(r => `${r.rank}. ${r.developer}: ${r.projectCount} project${r.projectCount > 1 ? "s" : ""}`)
      });
    } else {
      title = dr.city ? `Top Developers in ${dr.city}` : "Top Developers on AuraLiving";
      summary = `On AuraLiving, ${dr.topDeveloper.developer} leads with ${dr.topDeveloper.projectCount} verified residential projects${dr.city ? ` in ${dr.city}` : " across India"}.`;
      sections.push({
        heading: `Top Developers by Project Count${dr.city ? ` (${dr.city})` : ""}`,
        text: "Leading real estate developers ranked by active catalog representation:",
        points: dr.rankings.map(r => `${r.rank}. ${r.developer}: ${r.projectCount} verified projects`)
      });
    }
    followUps = dr.city
      ? [`Show projects by ${dr.topDeveloper.developer}`, "Which developer has the most projects across India?", "Compare top developers"]
      : ["What about Bangalore?", `Show projects by ${dr.topDeveloper.developer}`, "Compare Godrej and Lodha based on project counts"];
    return { title, summary, sections, followUps, provider: "deterministic_tools", model: "verified-catalog-engine" };
  }

  // 1d. Developer Comparison (Godrej vs Lodha, etc.)
  if (toolResults.developerComparison) {
    const dc = toolResults.developerComparison;
    title = `Portfolio Comparison: ${dc.developerA} vs ${dc.developerB}`;
    summary = `Here is a side-by-side comparison of ${dc.developerA} (${dc.metricsA.count} projects) and ${dc.developerB} (${dc.metricsB.count} projects) on AuraLiving:`;
    sections.push({
      heading: "Comparative Overview",
      text: "Portfolio distribution across active metro markets and construction stages:",
      points: [
        `${dc.developerA}: ${dc.metricsA.count} listed projects across ${dc.metricsA.cities.length} cities (${dc.metricsA.readyCount} ready, ${dc.metricsA.underConstructionCount} under construction). Price range: ${dc.metricsA.priceRange}.`,
        `${dc.developerB}: ${dc.metricsB.count} listed projects across ${dc.metricsB.cities.length} cities (${dc.metricsB.readyCount} ready, ${dc.metricsB.underConstructionCount} under construction). Price range: ${dc.metricsB.priceRange}.`
      ]
    });
    followUps = [`Show projects by ${dc.developerA}`, `Show projects by ${dc.developerB}`, "Which developer has the highest number of projects?"];
    return { title, summary, sections, followUps, provider: "deterministic_tools", model: "verified-catalog-engine" };
  }

  // 1e. Developer Details & Specific Project Count
  if (toolResults.developerDetails) {
    const dd = toolResults.developerDetails;
    if (dd.found) {
      title = `${dd.developerName} - Project Portfolio`;
      summary = `${dd.developerName} has ${dd.totalProjectsInCatalog} verified residential projects listed on AuraLiving across ${dd.activeCities.join(", ")}.`;
      sections.push({
        heading: "Portfolio Summary",
        text: "Verified developer footprint on AuraLiving:",
        points: [
          `Total Listed Projects: ${dd.totalProjectsInCatalog}`,
          `Active Metro Markets: ${dd.activeCities.join(", ")}`,
          dd.projects && dd.projects.length > 0 ? `Representative Projects: ${dd.projects.slice(0, 4).map(p => `${p.name} (${p.city}, ${p.price})`).join("; ")}` : null
        ].filter(Boolean)
      });
      followUps = [`Show projects by ${dd.developerName}`, "Compare with another developer", "Which developer has the most projects?"];
    } else {
      title = "Developer Not Found";
      summary = dd.message || "No projects found for the requested developer.";
      followUps = ["Show top 10 developers", "Search properties across all cities"];
    }
    return { title, summary, sections, followUps, provider: "deterministic_tools", model: "verified-catalog-engine" };
  }

  // 1f. City Project Count Rankings
  if (toolResults.cityRankings) {
    const cr = toolResults.cityRankings;
    title = "City Project Count Rankings";
    summary = `Across our website, ${cr.topCity.city} has the highest number of projects with ${cr.topCity.count} verified residential listings.`;
    sections.push({
      heading: "Top Cities by Listed Inventory",
      text: "Metro distribution of verified residential inventory across AuraLiving:",
      points: cr.rankings.map(r => `${r.rank}. ${r.city}: ${r.count} projects`)
    });
    followUps = ["Show properties in Mumbai", "Show properties in Pune", "Which developer has the most projects?"];
    return { title, summary, sections, followUps, provider: "deterministic_tools", model: "verified-catalog-engine" };
  }

  // 1g. Inventory Status Count (e.g. Ready-to-move in Pune)
  if (toolResults.inventoryStatusCount) {
    const isc = toolResults.inventoryStatusCount;
    const cName = isc.city || "the catalog";
    title = `Residential Inventory in ${cName}`;
    summary = `In ${cName}, there are currently ${isc.readyToMoveCount} ready-to-move properties and ${isc.underConstructionCount} under-construction properties verified on AuraLiving (out of ${isc.totalProjects} total projects).`;
    sections.push({
      heading: `Construction Status Breakdown (${cName})`,
      text: "Live verified inventory tracked in our catalog:",
      points: [
        `Ready-to-Move Residences: ${isc.readyToMoveCount} projects (0% GST with Completion Certificate)`,
        `Under-Construction Residences: ${isc.underConstructionCount} projects (flexible construction-linked milestones)`,
        `Total Tracked Projects: ${isc.totalProjects}`
      ]
    });
    followUps = [`Show ready-to-move flats in ${cName}`, `Show under-construction in ${cName}`, "Calculate home loan EMI"];
    return { title, summary, sections, followUps, provider: "deterministic_tools", model: "verified-catalog-engine" };
  }

  // 2. Educational
  if (educationalData) {
    title = educationalData.term;
    summary = educationalData.definition;
    if (educationalData.importance) {
      sections.push({
        heading: "Buyer Protection & Importance",
        text: educationalData.importance,
        points: []
      });
    }
    if (educationalData.keyProtections) {
      sections.push({
        heading: "Key Statutory Protections",
        text: "Important provisions established to safeguard home buyers:",
        points: educationalData.keyProtections
      });
    }
    if (educationalData.steps) {
      sections.push({
        heading: "Due Diligence Checklist",
        text: "Important legal and financial verifications before purchasing an apartment:",
        points: educationalData.steps
      });
    }
    if (educationalData.keyFactors) {
      sections.push({
        heading: "Family-Friendly Selection Criteria",
        text: "Key aspects to evaluate when choosing a home for children:",
        points: educationalData.keyFactors
      });
    }
    if (educationalData.keyDifferences) {
      sections.push({
        heading: "Key Floor Plan Variations",
        text: "How architectural unit plan variants differ:",
        points: educationalData.keyDifferences
      });
    }
    if (educationalData.notes) {
      sections.push({
        heading: "Catalog Transparency Standards",
        text: "How AuraLiving ensures complete transparency:",
        points: educationalData.notes
      });
    }
    if (educationalData.comparison) {
      sections.push({
        heading: "Key Comparison",
        text: Array.isArray(educationalData.comparison) ? educationalData.comparison.join(" ") : educationalData.comparison,
        points: Array.isArray(educationalData.comparison) ? educationalData.comparison : []
      });
    }
    followUps = [
      "What should I check before buying a property?",
      "What are the benefits of RERA registration?",
      "Explore ready-to-move projects"
    ];
    // If pure educational query, return directly without card overhead
    if (!facts.cheapestProperty && !calculation && !comparisonTable) {
      return { title, summary, sections, followUps, provider: "deterministic_tools", model: "verified-catalog-engine" };
    }
  }

  // 3. Cheapest Property Section
  if (facts.cheapestProperty) {
    const cp = facts.cheapestProperty;
    const isMultipleCheapest = candidateCards.length > 1;
    if (isMultipleCheapest) {
      title = `Cheapest ${plan.bhk ? plan.bhk[0] + " BHK " : ""}Properties in ${plan.city ? plan.city.charAt(0).toUpperCase() + plan.city.slice(1) : "India"}`;
      summary = `Here are the ${candidateCards.length} lowest-priced verified ${plan.bhk ? plan.bhk[0] + " BHK " : ""}residences in ${plan.city ? plan.city.charAt(0).toUpperCase() + plan.city.slice(1) : "India"}, led by ${cp.name} in ${cp.cityName} (${cp.price}):`;
      sections.push({
        heading: "Affordable Housing Price Rankings",
        text: "Verified properties ranked strictly by confirmed purchase sale price:",
        points: candidateCards.map((c, idx) => `${idx + 1}. ${c.name} (${c.cityName}): ${c.flatTypes} starting at ${c.price} (${c.status})`)
      });
      followUps.push("Calculate EMI for the first property", "Show ready-to-move options", "Show projects under 25 Lakhs");
    } else {
      title = calculation ? "Affordable Housing & Home Loan Estimation" : "Most Affordable Verified Property";
      summary = `The lowest-priced verified property matching your criteria is ${cp.name} in ${cp.cityName} (${cp.price}).`;
      sections.push({
        heading: `Most Affordable Option: ${cp.name}`,
        text: `${cp.name} is developed by ${cp.builder} and situated in ${formatLocationCity(cp.location, cp.cityName)}.`,
        points: [
          `Listed Price: ${cp.price}`,
          `Location: ${formatLocationCity(cp.location, cp.cityName)}`,
          `Developer: ${cp.builder}`,
          `Configuration: ${cp.matchingConfiguration?.type || "Standard"} (${cp.matchingConfiguration?.carpetArea || "On Request"})`
        ]
      });
      followUps.push("Calculate EMI for this project", "Show its floor plan", "Show other affordable options");
    }
  }

  // 4. Comparison Section
  if (comparisonTable) {
    title = "Side-by-Side Project Comparison";
    summary = `Here is a detailed comparison of ${candidateCards.map(c => c.name).join(" and ")}:`;
    sections.push({
      heading: "Comparative Overview",
      text: "Compare pricing, unit configurations, carpet areas, and construction timelines to evaluate which project best suits your family's requirements:",
      points: candidateCards.map(c => `${c.name}: ${c.flatTypes} in ${formatLocationCity(c.location, c.cityName)} starting at ${c.price} (${c.status})`)
    });
    followUps.push("Which of these has earlier possession?", "Calculate EMI for the first project", "Show 3D floor plans");
  }

  // 5. Calculation / EMI Section
  if (calculation && calculation.type === "emi") {
    const emiVal = calculation.monthlyEmi || calculation.emi || 0;
    const dpVal = calculation.downPayment || 0;
    const totInt = calculation.totalInterest || 0;
    const totPay = calculation.totalPayment || 0;
    if (!title || title === "Verified Property Advisory") title = "Home Loan EMI Estimation";
    if (!summary) {
      summary = `For an estimated 80% loan principal of ₹${(calculation.principal / 1e5).toFixed(1)} Lakhs (with 20% down payment of ₹${(dpVal / 1e5).toFixed(1)} Lakhs) over ${calculation.tenureYears} years:`;
    }
    sections.push({
      heading: "Home Loan EMI Breakdown",
      text: `Based on an illustrative benchmark rate of ${calculation.interestRate}% p.a.:`,
      points: [
        `Estimated Monthly EMI: ₹${emiVal.toLocaleString("en-IN")}`,
        `Required Down Payment (20%): ₹${dpVal.toLocaleString("en-IN")}`,
        `Total Interest Payable: ₹${totInt.toLocaleString("en-IN")}`,
        `Total Repayment Amount: ₹${totPay.toLocaleString("en-IN")}`,
        `Financing Terms: 80% Loan-To-Value (LTV) with 20% down payment over ${calculation.tenureYears} years`
      ]
    });
    sections.push({
      heading: "Financing Assumption",
      text: calculation.disclaimer,
      points: []
    });
    followUps.push("Calculate EMI for 15 years", "What if I pay 30% down payment?", "Show projects within this EMI range");
  }

  // 6. Floor Plans Section
  if (floorPlanData && floorPlanData.found) {
    sections.push({
      heading: `Floor Plans for ${floorPlanData.projectName}`,
      text: floorPlanData.has3D ? "Both interactive 3D virtual unit tours and 2D sanctioned architectural layouts are verified for this project." : "Sanctioned 2D architectural unit layouts are verified for this project.",
      points: floorPlanData.plans.map(p => `${p.type}${p.carpetArea ? " (" + p.carpetArea + ")" : ""}: ${p.has3D ? "3D Tour & 2D Layout Available" : "2D Sanctioned Layout Available"}`)
    });
    if (sections[sections.length - 1].points.length === 0) {
      sections[sections.length - 1].points = ["Detailed sanctioned floor plans are available on request through our developer advisory desk."];
    }
  }

  // Target Project Specific Section
  if (facts.targetProject) {
    const tp = facts.targetProject;
    title = `${tp.name} - ${tp.builder}`;
    summary = `${tp.name} is a verified ${tp.status} residential development situated in ${formatLocationCity(tp.location, tp.cityName)} with apartments starting at ${tp.price}.`;
    sections.unshift({
      heading: `Project Overview: ${tp.name}`,
      text: `${tp.name} is developed by ${tp.builder} and features verified RERA registered documentation (${tp.rera}).`,
      points: [
        `Starting Price: ${tp.price}`,
        `Configurations: ${tp.flatTypes}`,
        `Carpet Area: ${tp.carpetArea}`,
        `Construction Status: ${tp.status} (Possession: ${tp.possession})`,
        `RERA Registration: ${tp.rera}`,
        tp.priceNote ? `Price Note: ${tp.priceNote}` : null
      ].filter(Boolean)
    });
    if (tp.priceNote) {
      sections.push({
        heading: "Price Semantics Clarification",
        text: tp.priceNote,
        points: []
      });
    }
    followUps.push("Show floor plans for this project", "Calculate EMI for this project", "Compare with similar projects");
  }

  // 7. Catalog Statistics Section
  if (statsData) {
    if (plan.subIntent === "top_developer" || (statsData.topDeveloper && !plan.city)) {
      title = "Top Developers on AuraLiving";
      summary = `On AuraLiving, ${statsData.topDeveloper.developer} has the largest catalog representation with ${statsData.topDeveloper.projectCount} verified residential projects across India.`;
      if (statsData.topDevelopers && statsData.topDevelopers.length > 0) {
        sections.push({
          heading: "Top Developers by Project Count",
          text: "Leading real estate developers represented in our verified catalog:",
          points: statsData.topDevelopers.slice(0, 7).map((d, i) => `${i + 1}. ${d.developer}: ${d.projectCount} verified projects`)
        });
      }
    } else {
      title = "AuraLiving Catalog Statistics";
      summary = `Our authoritative property catalog currently features ${statsData.totalMatches} verified projects matching your inquiry across ${statsData.totalCanonicalCities || 19} major metro markets.`;
      sections.push({
        heading: "Inventory Breakdown",
        text: "Live verified inventory tracked in our catalog:",
        points: [
          `Ready-to-Move Residences: ${statsData.readyToMoveCount}`,
          `Under-Construction Residences: ${statsData.underConstructionCount}`,
          statsData.lowestConfirmedPrice ? `Entry Price: ${statsData.lowestConfirmedPrice.price} (${statsData.lowestConfirmedPrice.name}, ${statsData.lowestConfirmedPrice.city})` : null,
          statsData.highestConfirmedPrice ? `Highest Price: ${statsData.highestConfirmedPrice.price} (${statsData.highestConfirmedPrice.name}, ${statsData.highestConfirmedPrice.city})` : null,
          statsData.topDeveloper ? `Developer with Most Listings: ${statsData.topDeveloper.developer} (${statsData.topDeveloper.projectCount} projects)` : null
        ].filter(Boolean)
      });
    }
    followUps.push("Show ready-to-move projects in Bangalore", "Show affordable properties in Pune", "Calculate home loan eligibility");
  }

  // 8. General Property Search Fallback Section
  if (sections.length === 0 && candidateCards.length > 0) {
    title = "Verified Property Recommendations";
    summary = `We found ${candidateCards.length} verified projects matching your criteria:`;
    sections.push({
      heading: "Shortlisted Projects",
      text: "Verified project specifications and RERA registration:",
      points: candidateCards.map(c => `${c.name} in ${formatLocationCity(c.location, c.cityName)}: ${c.flatTypes} starting at ${c.price} (${c.status})`)
    });
    followUps.push("Show ready-to-move options", "Calculate EMI for the first property", "Show me cheaper options");
  } else if (sections.length === 0) {
    title = "No Direct Matches Found";
    summary = "No verified properties currently match all your selected filters. Consider expanding your budget range or exploring adjacent micro-markets.";
    sections.push({
      heading: "Advisory Guidance",
      text: "Our catalog is updated daily with direct developer inventory. Our advisory team can help check upcoming pre-launch opportunities.",
      points: [
        "Broaden your budget threshold by 10-15% to view additional configurations",
        "Explore adjacent micro-markets offering rapid transit connectivity",
        "Speak with an AuraLiving property advisor at +91 8080 190190"
      ]
    });
    followUps.push("Search across all cities", "Show ready-to-move apartments", "Contact property advisory desk");
  }

  const executedToolsCount = toolResults.executedTools ? toolResults.executedTools.length : 0;
  return {
    title,
    summary,
    sections,
    followUps: [...new Set(followUps)].slice(0, 3),
    provider: executedToolsCount > 0 ? "deterministic_tools" : "rule_based_fallback",
    model: "verified-catalog-engine"
  };
}

/**
 * Main Entry Point: Natural-Language Chat Assistant
 */
async function chat(message, { sessionId, history = [] } = {}) {
  const rateLimitKey = sessionId || "anonymous";
  if (isRateLimited(rateLimitKey)) {
    return {
      success: false,
      error: "RATE_LIMITED",
      title: "Too Many Requests",
      summary: "You are sending messages too quickly. Please wait a few seconds before trying again.",
      sections: [],
      points: [],
      cards: [],
      propertyCards: [],
      followUps: ["Try again in 30 seconds"]
    };
  }

  catalogService.initCatalog();
  const session = getOrCreateSession(sessionId);

  // Validate and sanitize client-provided history
  if (Array.isArray(history) && history.length > 0) {
    const validRoles = ["user", "model", "assistant"];
    session.history = history
      .slice(-10)
      .filter(h => h && typeof h === "object" && validRoles.includes(h.role) && typeof h.text === "string")
      .map(h => ({
        role: h.role === "assistant" ? "model" : h.role,
        text: redactPii(String(h.text).slice(0, 1000))
      }));

    // If session context is unset, recover intent and entities from previous conversation turns
    if (!session.lastIntent && session.history.length > 0) {
      const lastUserTurn = [...session.history].reverse().find(h => h.role === "user");
      if (lastUserTurn) {
        if (/developer|builder|portfolio|most\s*projects/i.test(lastUserTurn.text)) {
          session.lastIntent = "developer_ranking";
        }
      }
      const lastModelTurn = [...session.history].reverse().find(h => h.role === "model");
      if (lastModelTurn) {
        if (lastModelTurn.text.includes("DS Max")) session.lastDeveloper = "DS Max Properties";
        else if (lastModelTurn.text.includes("Prestige")) session.lastDeveloper = "Prestige Group";
        else if (lastModelTurn.text.includes("Godrej")) session.lastDeveloper = "Godrej Properties";
      }
    }
  }

  const sanitizedUserMessage = redactPii(String(message || "").slice(0, 1000));
  session.history.push({ role: "user", text: sanitizedUserMessage });

  // Stage 1: Universal Natural-Language Query Understanding
  const plan = parseUniversalQuery(sanitizedUserMessage, session);

  // Stage 2: Intelligent Multi-Tool Execution
  const toolResults = await executeToolPlan(plan, session);

  // Stage 3: Grounded Conversational Synthesis (Gemini or Deterministic)
  const synthesis = await synthesizeResponse(sanitizedUserMessage, toolResults, session);

  // Format verified property cards (ONLY when relevant!)
  const formattedCards = (toolResults.candidateCards || []).map(p => ({
    id: p.id,
    name: p.name,
    title: p.name,
    slug: p.slug,
    builder: p.builder,
    developer: p.builder,
    location: p.location,
    city: p.city,
    cityName: p.cityName,
    price: p.price,
    priceNumeric: p.priceNumeric,
    priceNote: p.priceNote || null,
    flatTypes: p.flatTypes,
    carpetArea: p.carpetArea,
    status: p.status,
    statusKey: p.statusKey,
    image: p.image,
    images: p.images,
    rera: p.rera,
    has3D: p.has3D,
    destination: `/projects/${p.slug}`
  }));

  // Flatten points for backward compatibility with older UI consumers
  const flattenedPoints = synthesis.sections
    ? synthesis.sections.flatMap(s => (s.points && s.points.length > 0 ? s.points : [s.text])).filter(Boolean)
    : [];

  const responsePayload = {
    success: true,
    sessionId: session.id,
    title: synthesis.title,
    summary: synthesis.summary,
    sections: synthesis.sections || [],
    points: flattenedPoints,
    comparisonTable: toolResults.comparisonTable || null,
    calculation: toolResults.calculation || null,
    floorPlans: toolResults.floorPlanData?.plans || null,
    cards: formattedCards,
    propertyCards: formattedCards,
    followUps: synthesis.followUps || [],
    filters: session.activeFilters,
    mode: synthesis.provider,
    model: synthesis.model
  };

  session.history.push({
    role: "model",
    text: `${synthesis.title} - ${synthesis.summary}`
  });

  return responsePayload;
}

module.exports = {
  chat,
  parseUniversalQuery,
  getOrCreateSession,
  redactPii,
  cleanRawMarkdown
};
