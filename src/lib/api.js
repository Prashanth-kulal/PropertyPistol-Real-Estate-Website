// Frontend Data Access Layer – Dual-Mode Adapter (Express/MongoDB API + In-Memory Registry Fallback)
//
// • Set NEXT_PUBLIC_API_URL (e.g. http://localhost:5000/api) to connect to local Express/MongoDB backend.
// • Leave it unset and every function gracefully falls back to the bundled in-memory registry,
//   ensuring 100% UI stability, zero downtime, and instant responsiveness.

import {
  CITIES,
  PROJECTS,
  EXCLUSIVE_PROJECTS,
  DEVELOPERS,
  FAQS,
  getProjectSlug
} from "@/data";

const API = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
const AI_API = (process.env.NEXT_PUBLIC_AI_API_URL || API || "").replace(/\/$/, "");
export const hasBackend = Boolean(API);
export const hasAiBackend = Boolean(AI_API);

// ---------- Low-level fetch with auth & credentials ----------
let accessToken = null;
let refreshing = null;
export const setAccessToken = (t) => { accessToken = t; };

async function refreshAccess() {
  if (!refreshing) {
    refreshing = fetch(`${API}/auth/refresh`, { method: "POST", credentials: "include" })
      .then(async (r) => (r.ok ? (await r.json()).accessToken : null))
      .catch(() => null)
      .finally(() => { refreshing = null; });
  }
  accessToken = await refreshing;
  return accessToken;
}

async function request(path, { method = "GET", body, auth = false, retry = true } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    credentials: "include", // sends the httpOnly refresh cookie
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });

  if (res.status === 401 && auth && retry && (await refreshAccess())) {
    return request(path, { method, body, auth, retry: false });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

const qs = (o) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      p.set(k, Array.isArray(v) ? v.join(",") : v);
    }
  });
  const s = p.toString();
  return s ? `?${s}` : "";
};

// ---------- Catalogue (Dual-Mode: API with In-Memory Fallback) ----------
export async function getListings({ city = "mumbai", query = "", ...filters } = {}) {
  if (!hasBackend) {
    return mockListings({ city, query });
  }

  try {
    const run = (c) => request(`/projects${qs({ city: c, q: query, limit: 50, ...filters })}`);
    let { items } = await run(city && city !== "all" ? city : undefined);
    if (!items?.length && city && city !== "all" && !query) {
      ({ items } = await run(undefined));
    }
    return items || [];
  } catch (err) {
    console.warn("[AuraLiving API] Backend unavailable, falling back to local registry:", err.message);
    return mockListings({ city, query });
  }
}

export async function getExclusiveListings() {
  if (!hasBackend) return EXCLUSIVE_PROJECTS;
  try {
    return (await request("/projects/exclusive")).items || EXCLUSIVE_PROJECTS;
  } catch (err) {
    console.warn("[AuraLiving API] Backend unavailable, falling back to local registry:", err.message);
    return EXCLUSIVE_PROJECTS;
  }
}

export async function getCities() {
  if (!hasBackend) return CITIES;
  try {
    return (await request("/cities")).items || CITIES;
  } catch (err) {
    console.warn("[AuraLiving API] Backend unavailable, falling back to local registry:", err.message);
    return CITIES;
  }
}

export async function getFaqs() {
  if (!hasBackend) return FAQS;
  try {
    return (await request("/faqs")).items || FAQS;
  } catch (err) {
    return FAQS;
  }
}

export async function submitLead(leadData) {
  if (!hasBackend) {
    await new Promise((r) => setTimeout(r, 600));
    return {
      success: true,
      message: "Thank you! An AuraLiving advisor will connect with you within 15 minutes.",
      leadId: "lead_" + Date.now()
    };
  }

  // Pass lead directly to Express backend CRM pipeline
  return request("/leads", {
    method: "POST",
    body: {
      ...leadData,
      source: {
        page: typeof window !== "undefined" ? window.location.pathname : undefined
      }
    }
  });
}

// ---------- Project Detail, Search, Compare, Tools ----------
export const getProject = (slug) => request(`/projects/${encodeURIComponent(slug)}`);
export const getNearby = (slug, radiusKm = 10) => request(`/projects/${encodeURIComponent(slug)}/nearby${qs({ radiusKm })}`);
export const getCategoryListings = (category, params = {}) => request(`/projects/category/${category}${qs(params)}`);
export const compareProjects = (slugs) => request("/compare", { method: "POST", body: { slugs } });
export const suggestSearch = (q, city) => request(`/search/suggest${qs({ q, city })}`);
export const getCity = (slug) => request(`/cities/${slug}`);
export const getPriceTrends = (slug) => request(`/cities/${slug}/price-trends`);
export const getTransit = (slug) => request(`/cities/${slug}/transit`);
export const getDevelopers = () => request("/developers");
export const getDeveloper = (slug) => request(`/developers/${slug}`);
export const calcEmi = (principal, ratePct, years) => request("/tools/emi", { method: "POST", body: { principal, ratePct, years } });
export const calcEligibility = (body) => request("/tools/loan-eligibility", { method: "POST", body });

export async function askAura(message, { sessionId, history } = {}) {
  // Construct resilient endpoint candidates for Windows IPv4/IPv6 and route aliases
  const rawBase = (process.env.NEXT_PUBLIC_AI_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/$/, "");

  let primary;
  if (rawBase.endsWith("/tools/ai/chat") || rawBase.endsWith("/ai/chat")) {
    primary = rawBase;
  } else if (rawBase.endsWith("/tools")) {
    primary = `${rawBase}/ai/chat`;
  } else if (rawBase.endsWith("/api")) {
    primary = `${rawBase}/tools/ai/chat`;
  } else {
    primary = `${rawBase}/api/tools/ai/chat`;
  }

  const endpoints = [primary];

  // IPv4 <-> IPv6 localhost alternative
  if (primary.includes("localhost")) {
    endpoints.push(primary.replace("localhost", "127.0.0.1"));
  } else if (primary.includes("127.0.0.1")) {
    endpoints.push(primary.replace("127.0.0.1", "localhost"));
  }

  // Alias /api/ai/chat alternative
  if (primary.includes("/tools/ai/chat")) {
    endpoints.push(primary.replace("/tools/ai/chat", "/ai/chat"));
  }

  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, sessionId, history }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (data && data.success) {
          return data;
        }
      }
    } catch {
      // Try next candidate endpoint
    }
  }

  console.warn("[AuraLiving API] AI backend unreachable at endpoints:", endpoints, "- engaging local catalog advisory engine.");
  // Graceful client-side fallback if backend is unavailable
  const fallback = fallbackAskAura(message, { sessionId });
  return { ...fallback, mode: "client_fallback", isFallback: true };
}

export const postProperty = (form) => request("/property-submissions", { method: "POST", auth: true, body: form });

// ---------- Auth + Wishlist ----------
export async function sendOtp(phone) { return request("/auth/otp/request", { method: "POST", body: { phone } }); }
export async function verifyOtp(phone, code, name) {
  const data = await request("/auth/otp/verify", { method: "POST", body: { phone, code, name } });
  accessToken = data.accessToken;
  return data;
}
export async function loginWithEmail(email, password) {
  const data = await request("/auth/login", { method: "POST", body: { email, password } });
  accessToken = data.accessToken;
  return data;
}
export async function registerWithEmail({ name, email, password }) {
  const data = await request("/auth/register", { method: "POST", body: { name, email, password } });
  accessToken = data.accessToken;
  return data;
}
export async function restoreSession() {
  if (!hasBackend || !(await refreshAccess())) return null;
  try { return (await request("/auth/me", { auth: true })).user; } catch { return null; }
}
export async function logout() { await request("/auth/logout", { method: "POST" }).catch(() => {}); accessToken = null; }
export const getWishlist = () => request("/me/wishlist", { auth: true });
export const addToWishlist = (slug) => request(`/me/wishlist/${slug}`, { method: "PUT", auth: true });
export const removeFromWishlist = (slug) => request(`/me/wishlist/${slug}`, { method: "DELETE", auth: true });
export const syncWishlist = (slugs) => request("/me/wishlist/sync", { method: "POST", auth: true, body: { slugs } });

// ---------- Local Registry Fallback ----------
async function mockListings({ city, query }) {
  await new Promise((r) => setTimeout(r, 50));
  let filtered = [...PROJECTS];
  if (city && city !== "all") {
    const m = filtered.filter((p) => p.city.toLowerCase() === city.toLowerCase());
    if (m.length > 0) filtered = m;
  }
  if (query && query.trim()) {
    const q = query.toLowerCase().trim();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.builder.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
    );
  }
  return filtered;
}

// ---------- Client-Side Fallback for Ask AI ----------
function fallbackAskAura(query, { sessionId } = {}) {
  const q = String(query || "").toLowerCase();
  let matchedCity = null;
  const knownCities = ["mumbai", "pune", "bangalore", "bengaluru", "noida", "delhi", "hyderabad", "chennai", "gurugram", "kolkata", "ahmedabad", "lucknow", "dubai", "kochi", "goa", "coimbatore", "nagpur", "thrissur", "trivandrum", "calicut"];
  for (const c of knownCities) {
    if (q.includes(c)) {
      matchedCity = c === "bengaluru" ? "bangalore" : c;
      break;
    }
  }

  const cityNameDisplay = matchedCity ? matchedCity.charAt(0).toUpperCase() + matchedCity.slice(1) : "India";

  // 1. Dynamic Developer Rankings in Offline Mode
  const isDevRanking = (
    /(?:which|what|who)\s*(?:is|has)?\s*(?:the\s*)?(?:developer|builder)?\s*(?:has\s*)?(?:the\s*)?(?:highest|most|maximum|largest|biggest|top|leader|leading|fewest|least)\s*(?:number\s*of\s*)?(?:projects|portfolio|listings|properties)/i.test(q) ||
    /who\s*(?:has|is)\s*(?:the\s*)?(?:largest\s*portfolio|most\s*projects|maximum\s*listings|most\s*listed)/i.test(q) ||
    /rank\s*(?:the\s*)?(?:top\s*)?(?:developers|builders)/i.test(q) ||
    /top\s*(\d+|five|ten)?\s*(?:developers|builders)/i.test(q) ||
    /which\s*(?:developer|builder)\s*has\s*(?:the\s*)?most\s*projects/i.test(q)
  );

  if (isDevRanking) {
    const devCounts = {};
    let pool = [...PROJECTS];
    if (matchedCity) pool = pool.filter((p) => (p.city || "").toLowerCase() === matchedCity);
    pool.forEach((p) => {
      const b = (p.builder || "Unknown Developer").trim();
      devCounts[b] = (devCounts[b] || 0) + 1;
    });

    const isFewest = /fewest|least|lowest/i.test(q);
    const sortedDevs = Object.entries(devCounts).sort((a, b) => isFewest ? a[1] - b[1] : b[1] - a[1]);
    const topDev = sortedDevs[0] || ["Godrej Properties", 90];

    const title = isFewest
      ? `Developers with Fewest Projects in ${cityNameDisplay}`
      : `Top Developers in ${cityNameDisplay}`;
    const summary = `On AuraLiving, ${topDev[0]} has the largest representation with ${topDev[1]} verified residential projects${matchedCity ? ` in ${cityNameDisplay}` : " across India"}.`;
    const points = sortedDevs.slice(0, 7).map(([dev, count], i) => `${i + 1}. ${dev}: ${count} verified projects`);

    return {
      success: true,
      sessionId: sessionId || `sess_local_${Date.now()}`,
      title,
      summary,
      points,
      cards: [], // Strictly suppress property cards for statistical queries!
      followUps: [
        "What about Bangalore?",
        `Show projects by ${topDev[0]}`,
        "Which city has the highest number of projects?"
      ]
    };
  }

  // 2. City Rankings in Offline Mode
  if (/(?:which|what)\s*city\s*has\s*(?:the\s*)?(?:highest|most|maximum|largest)\s*(?:number\s*of\s*)?(?:projects|properties|listings)/i.test(q)) {
    const cityCounts = {};
    PROJECTS.forEach((p) => {
      const c = (p.city || "Other").toLowerCase();
      cityCounts[c] = (cityCounts[c] || 0) + 1;
    });
    const sortedCities = Object.entries(cityCounts).sort((a, b) => b[1] - a[1]);
    const topCity = sortedCities[0] ? sortedCities[0][0].charAt(0).toUpperCase() + sortedCities[0][0].slice(1) : "Mumbai";
    const topCount = sortedCities[0] ? sortedCities[0][1] : 2771;

    return {
      success: true,
      sessionId: sessionId || `sess_local_${Date.now()}`,
      title: "City Project Count Rankings",
      summary: `Across our website, ${topCity} has the highest number of projects with ${topCount} verified residential listings.`,
      points: sortedCities.slice(0, 7).map(([city, count], i) => `${i + 1}. ${city.charAt(0).toUpperCase() + city.slice(1)}: ${count} verified projects`),
      cards: [],
      followUps: ["Show properties in Mumbai", "Show properties in Pune", "Which developer has the most projects?"]
    };
  }

  // 3. Educational Inquiries in Offline Mode
  if (/(?:what\s*is|meaning\s*of|define|explain)\s*rera|\brera\s*act\b/i.test(q)) {
    return {
      success: true,
      sessionId: sessionId || `sess_local_${Date.now()}`,
      title: "RERA (Real Estate Regulatory Authority)",
      summary: "RERA is the statutory body established under the Real Estate (Regulation and Development) Act, 2016 to protect home buyers and ensure transparency in real estate transactions.",
      points: [
        "Mandatory Project Registration: Promoters cannot sell units without a valid RERA registration number.",
        "70% Escrow Mandate: Developers must deposit 70% of collections into a dedicated project escrow account.",
        "Standard Carpet Area: Builders are legally mandated to sell strictly by net usable carpet area.",
        "5-Year Defect Liability: Builders must rectify structural defects for 5 years at zero cost to buyers."
      ],
      cards: [],
      followUps: ["What is carpet area?", "What should I check before buying?", "Explore ready-to-move projects"]
    };
  }

  if (/(?:what\s*is|meaning\s*of|define|explain)\s*carpet\s*area|difference\s*between\s*carpet/i.test(q)) {
    return {
      success: true,
      sessionId: sessionId || `sess_local_${Date.now()}`,
      title: "Carpet Area vs Built-Up Area",
      summary: "Carpet area is the net usable floor area inside an apartment, excluding external walls, balconies, and common areas, but including internal partition walls.",
      points: [
        "Carpet Area: 100% usable private space inside your home.",
        "Built-Up Area: Carpet area plus thickness of inner/outer walls and balconies (~10-15% larger).",
        "Super Built-Up Area: Built-up area plus proportionate share of common lobby, lifts, and stairs (~25-40% larger).",
        "RERA Mandate: Developers in India are legally required to price and sell properties strictly by carpet area."
      ],
      cards: [],
      followUps: ["What is RERA?", "Show ready-to-move projects in Pune", "Calculate home loan EMI"]
    };
  }

  // 4. Cheapest Property Search in Offline Mode
  if (/cheapest|lowest\s*price|most\s*affordable/i.test(q)) {
    let pool = [...PROJECTS];
    if (matchedCity) pool = pool.filter((p) => (p.city || "").toLowerCase() === matchedCity);
    const priced = pool.filter((p) => p.priceNumeric && p.priceNumeric >= 500000).sort((a, b) => a.priceNumeric - b.priceNumeric);
    const cheapest = priced[0] || pool[0];

    return {
      success: true,
      sessionId: sessionId || `sess_local_${Date.now()}`,
      title: `Most Affordable Property in ${cityNameDisplay}`,
      summary: `The lowest-priced verified property in ${cityNameDisplay} is ${cheapest.name} starting at ${cheapest.price}.`,
      points: [
        `Project: ${cheapest.name}`,
        `Location: ${cheapest.location}`,
        `Developer: ${cheapest.builder}`,
        `Configurations: ${cheapest.flatTypes || "Standard"}`
      ],
      cards: priced.slice(0, 4).map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug || getProjectSlug(p),
        builder: p.builder,
        location: p.location,
        city: p.city,
        price: p.price,
        priceNumeric: p.priceNumeric,
        flatTypes: p.flatTypes,
        carpetArea: p.carpetArea,
        status: p.status,
        image: p.image || p.images?.[0] || "/images/placeholder-property.jpg",
        destination: `/projects/${p.slug || getProjectSlug(p)}`
      })),
      followUps: ["Calculate EMI for this project", "Show ready-to-move flats", "Show top developers"]
    };
  }

  // 5. BHK / General Property Search
  const bhkMatch = q.match(/(\d)\s*bhk/i);
  const targetBhk = bhkMatch ? parseInt(bhkMatch[1], 10) : null;

  let list = [...PROJECTS];
  if (matchedCity) {
    const byCity = list.filter((p) => (p.city || "").toLowerCase() === matchedCity);
    if (byCity.length > 0) list = byCity;
  }

  if (targetBhk) {
    const byBhk = list.filter((p) => {
      const ft = `${p.flatTypes || ""} ${p.bhk || ""} ${p.configurations || ""}`.toLowerCase();
      return ft.includes(`${targetBhk} bhk`) || ft.includes(`${targetBhk}bhk`);
    });
    if (byBhk.length > 0) list = byBhk;
  }

  // Only return property cards when query explicitly asked for properties or specified search criteria!
  const hasSearchCriteria = matchedCity || targetBhk || /flats|apartments|homes|projects|properties|buy|invest/i.test(q);

  if (!hasSearchCriteria) {
    // Unmatched / Unknown query: NEVER return random property cards!
    return {
      success: true,
      sessionId: sessionId || `sess_local_${Date.now()}`,
      title: "Property Advisory Assistance",
      summary: "I'm here to assist you with our catalog of verified residences across India and Dubai. Could you please specify your preferred city, configuration, or budget?",
      points: [
        "Which developer has the highest number of projects on your website?",
        "Which is the cheapest 2 BHK in Pune or Bangalore?",
        "Compare Godrej and Lodha based on project counts",
        "What is RERA?"
      ],
      cards: [], // Strictly 0 cards for unrecognized queries!
      followUps: [
        "Find 2 BHK in Pune under 75 Lakhs",
        "Which is the cheapest flat in Bangalore?",
        "Top developers by project count"
      ]
    };
  }

  const selected = list.slice(0, 4);
  const title = `Verified Properties in ${cityNameDisplay}`;
  const summary = `Based on active catalog listings, here are ${selected.length} verified developments in ${cityNameDisplay}:`;

  const cards = selected.map((p) => {
    const slug = p.slug || getProjectSlug(p);
    return {
      id: p.id,
      name: p.name,
      slug,
      builder: p.builder,
      location: p.location,
      city: p.city,
      price: p.price,
      priceNumeric: p.priceNumeric,
      flatTypes: p.flatTypes || p.bhk || "2 & 3 BHK",
      carpetArea: p.carpetArea || "650 - 1200 sq.ft.",
      status: p.status || "Ready to Move",
      image: p.image || p.images?.[0] || "/images/placeholder-property.jpg",
      rera: p.rera || "Verified",
      has3D: p.has3D || false,
      destination: `/projects/${slug}`
    };
  });

  const points = cards.map((c) => `${c.name} by ${c.builder} (${c.location}): ${c.flatTypes} starting at ₹${c.price} [${c.status}]`);

  return {
    success: true,
    sessionId: sessionId || `sess_local_${Date.now()}`,
    title,
    summary,
    points,
    cards,
    followUps: [
      `Show ready-to-move options in ${cityNameDisplay}`,
      "Calculate EMI for this property",
      "Which developer has the most projects?"
    ]
  };
}
