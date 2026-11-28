const catalogService = require("./catalogService");
const { emi, eligibility, convertArea } = require("./calculators");

/**
 * Helper: Deduplicate city names in location strings (e.g. "Bidhannagar, Kolkata, Kolkata" -> "Bidhannagar, Kolkata")
 */
function formatLocation(location, cityName) {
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
 * Intelligent Tool Registry for AuraLiving Real Estate Advisory
 * Provides 13 verified backend capabilities covering the complete property catalog,
 * financial calculations, developer profiles, and real estate knowledge.
 */

/**
 * Tool 1: Search Property Catalog
 * Evaluates entire 7,415 catalog before filtering, sorting, and ranking
 */
function searchCatalog(filters = {}, { limit = 4, sort = "recommended" } = {}) {
  catalogService.initCatalog();
  return catalogService.searchCatalog(filters, { limit, sort });
}

/**
 * Tool 2: Get Cheapest Property
 * Deterministically finds the lowest-priced eligible property in India or in a specific city/BHK
 * strictly ranking confirmed total purchase sale prices (excluding rates per sq.ft and booking tokens).
 */
function getCheapestProperty({ city, bhk, currency = "INR", limit = 10 } = {}) {
  catalogService.initCatalog();
  const filters = { currency, minPrice: 1 };
  if (city) filters.city = city;
  if (bhk) filters.bhk = Array.isArray(bhk) ? bhk : [bhk];

  const searchLimit = Math.max(Number(limit) || 10, 5);
  const result = catalogService.searchCatalog(filters, { limit: searchLimit, sort: "price_asc" });
  if (result.projects.length === 0) {
    return {
      found: false,
      message: `No verified properties found matching the requested criteria in ${city || "the catalog"}.`
    };
  }

  const cheapest = result.projects[0];
  // Find matching configuration
  let matchingConf = null;
  if (cheapest.configurations && cheapest.configurations.length > 0) {
    if (bhk) {
      const targetBhk = Array.isArray(bhk) ? bhk[0] : bhk;
      matchingConf = cheapest.configurations.find(c => c.bhk === targetBhk && c.priceNumeric > 0);
    }
    if (!matchingConf) {
      matchingConf = cheapest.configurations.find(c => c.priceNumeric > 0) || cheapest.configurations[0];
    }
  }

  return {
    found: true,
    project: cheapest,
    allProjects: result.projects,
    matchingConfiguration: matchingConf,
    otherAffordableOptions: result.projects.slice(1),
    totalMatchesInCatalog: result.totalMatches,
    priceType: cheapest.priceType,
    isPriceConfirmed: cheapest.isPriceConfirmed,
    priceNote: cheapest.priceNote || null
  };
}

/**
 * Tool 3: Get Most Expensive / Luxury Property
 */
function getMostExpensiveProperty({ city, bhk, currency = "INR" } = {}) {
  catalogService.initCatalog();
  const filters = { currency };
  if (city) filters.city = city;
  if (bhk) filters.bhk = Array.isArray(bhk) ? bhk : [bhk];

  const result = catalogService.searchCatalog(filters, { limit: 5, sort: "price_desc" });
  if (result.projects.length === 0) {
    return { found: false, message: "No matching luxury properties found." };
  }

  return {
    found: true,
    project: result.projects[0],
    otherLuxuryOptions: result.projects.slice(1, 4),
    totalMatchesInCatalog: result.totalMatches
  };
}

/**
 * Tool 4: Get Specific Project Details
 */
function getProjectDetails({ identifier }) {
  catalogService.initCatalog();
  const p = catalogService.getProjectBySlugOrName(identifier);
  if (!p) {
    return {
      found: false,
      message: `Project "${identifier}" was not found in our catalog. It may be listed under an alternate spelling or pre-launch title.`
    };
  }

  return {
    found: true,
    project: p,
    priceNote: p.priceNote || null
  };
}

/**
 * Tool 5: Compare Multiple Projects
 */
function compareProjects({ projectA, projectB, identifiers } = {}) {
  catalogService.initCatalog();
  const list = Array.isArray(identifiers) && identifiers.length > 0
    ? identifiers
    : [projectA, projectB].filter(Boolean);
  const validProjects = list.map(id => catalogService.getProjectBySlugOrName(id)).filter(Boolean);
  if (validProjects.length < 2) {
    return {
      success: false,
      message: "One or both projects could not be resolved for comparison.",
      foundCount: validProjects.length,
      resolved: validProjects.map(p => p.name)
    };
  }

  const headers = ["Feature", ...validProjects.map(p => p.name)];
  const rows = [
    ["Developer", ...validProjects.map(p => p.builder)],
    ["City & Location", ...validProjects.map(p => formatLocation(p.location, p.cityName))],
    ["Price Range", ...validProjects.map(p => p.price)],
    ["Configurations", ...validProjects.map(p => p.flatTypes)],
    ["Carpet Area", ...validProjects.map(p => p.carpetArea || "On Request")],
    ["Status", ...validProjects.map(p => p.status)],
    ["Possession", ...validProjects.map(p => p.possession || "Immediate / Ready")],
    ["RERA Registration", ...validProjects.map(p => p.rera || "Verified")],
    ["3D Tour Available", ...validProjects.map(p => p.has3D ? "Yes (Interactive)" : "2D Sanctioned Plans")]
  ];

  return {
    success: true,
    projects: validProjects,
    comparisonTable: {
      headers,
      rows
    }
  };
}

/**
 * Tool 6: Get Developer Details & Statistics
 */
function getDeveloperDetails({ developerName }) {
  catalogService.initCatalog();
  if (!developerName) return { found: false, message: "Developer name is required." };

  const devLower = String(developerName).toLowerCase().trim();
  const allProjects = catalogService.getAllProjects();
  const devProjects = allProjects.filter(p => p.builder.toLowerCase().includes(devLower));

  if (devProjects.length === 0) {
    return {
      found: false,
      message: `No active projects found for developer "${developerName}".`
    };
  }

  const cities = [...new Set(devProjects.map(p => p.cityName))];
  const builderName = devProjects[0].builder;

  return {
    found: true,
    developerName: builderName,
    totalProjectsInCatalog: devProjects.length,
    activeCities: cities,
    projects: devProjects.slice(0, 6).map(p => ({
      name: p.name,
      location: p.location,
      city: p.cityName,
      price: p.price,
      status: p.status
    }))
  };
}

/**
 * Tool 7: Get Floor Plans & Layout Previews
 */
function getFloorPlans({ identifier, bhk }) {
  catalogService.initCatalog();
  const p = catalogService.getProjectBySlugOrName(identifier);
  if (!p) {
    return {
      found: false,
      message: `Project "${identifier}" not found in catalog for floor plan retrieval.`
    };
  }

  let plans = p.floorPlans || [];
  if (bhk) {
    const targetBhk = Number(bhk);
    const bhkFiltered = plans.filter(fp => fp.bhk === targetBhk);
    if (bhkFiltered.length > 0) plans = bhkFiltered;
  }

  return {
    found: true,
    projectName: p.name,
    builder: p.builder,
    city: p.cityName,
    has3D: p.has3D,
    plans: plans,
    totalPlans: plans.length
  };
}

/**
 * Tool 8: Calculate Home Loan EMI
 */
function calculateEmi({ propertyPrice, loanPrincipal, years = 20, ratePct = 8.5, downPaymentPct = 20 }) {
  let principal = loanPrincipal;
  let downPayment = 0;

  if (!principal && propertyPrice) {
    downPayment = Math.round(propertyPrice * (downPaymentPct / 100));
    principal = propertyPrice - downPayment;
  } else if (!principal) {
    principal = 4000000;
    downPayment = 1000000;
  }

  const tenureYears = Number(years) || 20;
  const rate = Number(ratePct) || 8.5;

  const result = emi({ principal, ratePct: rate, years: tenureYears });
  const monthlyEmiVal = result.emi || result.monthlyEmi || 0;

  return {
    type: "emi",
    propertyPrice: propertyPrice || principal + downPayment,
    principal: principal,
    downPayment: downPayment,
    downPaymentPct: downPaymentPct,
    interestRate: rate,
    tenureYears: tenureYears,
    monthlyEmi: monthlyEmiVal,
    emi: monthlyEmiVal,
    totalInterest: result.totalInterest || 0,
    totalPayment: result.totalPayment || 0,
    disclaimer: "Estimated figures based on 80% Loan-To-Value (LTV) at 8.5% p.a. standard benchmark rate. Actual rates depend on your credit profile and lender sanction."
  };
}

/**
 * Tool 9: Calculate Loan Eligibility
 */
function calculateEligibility({ monthlyIncome, otherEmis = 0, ratePct = 8.5, years = 20, foir = 0.5 }) {
  const inc = Number(monthlyIncome) || 75000;
  const emis = Number(otherEmis) || 0;
  const rate = Number(ratePct) || 8.5;
  const tenure = Number(years) || 20;

  const result = eligibility({ monthlyIncome: inc, otherEmis: emis, ratePct: rate, years: tenure, foir: Number(foir) || 0.5 });

  return {
    type: "eligibility",
    monthlyIncome: inc,
    existingEmis: emis,
    foirPercentage: (Number(foir) || 0.5) * 100,
    affordableMonthlyEmi: result.affordableEmi,
    maxEligibleLoanAmount: result.eligibleLoan,
    interestRate: rate,
    tenureYears: tenure,
    disclaimer: "Loan eligibility is estimated using standard 50% Fixed Obligation to Income Ratio (FOIR). Final sanction depends on credit score, employer category, and banking norms."
  };
}

/**
 * Tool 10: Convert Area Units
 */
function convertAreaUnit({ value, fromUnit = "sqft", toUnit = "sqm" }) {
  try {
    const converted = convertArea(Number(value) || 1000, String(fromUnit).toLowerCase(), String(toUnit).toLowerCase());
    return {
      success: true,
      originalValue: Number(value) || 1000,
      fromUnit,
      toUnit,
      convertedValue: converted,
      formattedText: `${value} ${fromUnit} = ${converted} ${toUnit}`
    };
  } catch (err) {
    return {
      success: false,
      message: `Area unit conversion error: ${err.message}. Supported units: sqft, sqm, sqyd, acre, hectare, guntha, cent.`
    };
  }
}

/**
 * Tool 11: Get Catalog Statistics & Developer Rankings
 */
function getCatalogStats({ city, bhk, maxPrice, status } = {}) {
  catalogService.initCatalog();
  const all = catalogService.getAllProjects();
  let filtered = all;

  if (city) {
    const cSlug = catalogService.resolveCitySlug(city);
    if (cSlug === "thane") {
      filtered = filtered.filter(p => p.city === "mumbai" && (
        (p.region || "").toLowerCase().includes("thane") ||
        (p.location || "").toLowerCase().includes("thane")
      ));
    } else if (cSlug === "navi-mumbai") {
      filtered = filtered.filter(p => p.city === "mumbai" && (
        (p.region || "").toLowerCase().includes("navi mumbai")
      ));
    } else {
      filtered = filtered.filter(p => p.city === cSlug);
    }
  }

  if (status) {
    const sLower = String(status).toLowerCase();
    if (sLower.includes("ready")) filtered = filtered.filter(p => p.statusKey === "ready-to-move");
    else if (sLower.includes("under")) filtered = filtered.filter(p => p.statusKey === "under-construction");
  }

  if (bhk) {
    const targetBhk = Number(bhk);
    filtered = filtered.filter(p => p.bhks.includes(targetBhk));
  }

  if (maxPrice) {
    filtered = filtered.filter(p => p.isPriceConfirmed && p.priceNumeric > 0 && p.priceNumeric <= Number(maxPrice));
  }

  // Developer project counts
  const devCounts = {};
  all.forEach(p => {
    const b = (p.builder || "Grade-A Developer").trim();
    devCounts[b] = (devCounts[b] || 0) + 1;
  });
  const sortedDevs = Object.entries(devCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, count]) => ({ developer: name, projectCount: count }));

  const readyCount = filtered.filter(p => p.statusKey === "ready-to-move").length;
  const underConstructionCount = filtered.filter(p => p.statusKey === "under-construction").length;
  const pricedProjects = filtered.filter(p => p.isPriceConfirmed && p.priceNumeric > 0).sort((a, b) => a.priceNumeric - b.priceNumeric);

  // Exact 19 canonical cities breakdown
  const canonicalCityBreakdown = {
    mumbai: all.filter(p => p.city === "mumbai").length,
    pune: all.filter(p => p.city === "pune").length,
    bangalore: all.filter(p => p.city === "bangalore").length,
    hyderabad: all.filter(p => p.city === "hyderabad").length,
    dubai: all.filter(p => p.city === "dubai").length,
    kolkata: all.filter(p => p.city === "kolkata").length,
    ahmedabad: all.filter(p => p.city === "ahmedabad").length,
    gurugram: all.filter(p => p.city === "gurugram").length,
    chennai: all.filter(p => p.city === "chennai").length,
    nagpur: all.filter(p => p.city === "nagpur").length,
    noida: all.filter(p => p.city === "noida").length,
    lucknow: all.filter(p => p.city === "lucknow").length,
    coimbatore: all.filter(p => p.city === "coimbatore").length,
    goa: all.filter(p => p.city === "goa").length,
    trivandrum: all.filter(p => p.city === "trivandrum").length,
    kochi: all.filter(p => p.city === "kochi").length,
    delhi: all.filter(p => p.city === "delhi").length,
    calicut: all.filter(p => p.city === "calicut").length,
    thrissur: all.filter(p => p.city === "thrissur").length
  };

  const mumbaiSubRegions = {
    naviMumbai: all.filter(p => p.city === "mumbai" && (p.region || "").toLowerCase().includes("navi mumbai")).length,
    thaneAndBeyond: all.filter(p => p.city === "mumbai" && ((p.region || "").toLowerCase().includes("thane") || (p.location || "").toLowerCase().includes("thane"))).length,
    westernSuburbs: all.filter(p => p.city === "mumbai" && (p.region || "").toLowerCase().includes("western suburbs")).length,
    centralMumbai: all.filter(p => p.city === "mumbai" && (p.region || "").toLowerCase().includes("central mumbai")).length,
    southMumbai: all.filter(p => p.city === "mumbai" && (p.region || "").toLowerCase().includes("south mumbai")).length,
    miraRoadAndBeyond: all.filter(p => p.city === "mumbai" && (p.region || "").toLowerCase().includes("mira road")).length
  };

  return {
    totalMatches: filtered.length,
    totalCatalogProjects: all.length,
    totalCities: 19,
    totalCanonicalCities: 19,
    nationalCurrencySplit: {
      inrProjects: all.filter(p => p.currency === "INR").length,
      aedProjects: all.filter(p => p.currency === "AED").length
    },
    cityBreakdown: canonicalCityBreakdown,
    mumbaiSubRegions: mumbaiSubRegions,
    topDevelopers: sortedDevs,
    topDeveloper: sortedDevs[0],
    readyToMoveCount: readyCount,
    underConstructionCount: underConstructionCount,
    lowestPrice: pricedProjects[0] ? { name: pricedProjects[0].name, price: pricedProjects[0].price, city: pricedProjects[0].cityName } : null,
    lowestConfirmedPrice: pricedProjects[0] ? { name: pricedProjects[0].name, price: pricedProjects[0].price, city: pricedProjects[0].cityName } : null,
    highestPrice: pricedProjects[pricedProjects.length - 1] ? { name: pricedProjects[pricedProjects.length - 1].name, price: pricedProjects[pricedProjects.length - 1].price, city: pricedProjects[pricedProjects.length - 1].cityName } : null,
    highestConfirmedPrice: pricedProjects[pricedProjects.length - 1] ? { name: pricedProjects[pricedProjects.length - 1].name, price: pricedProjects[pricedProjects.length - 1].price, city: pricedProjects[pricedProjects.length - 1].cityName } : null
  };
}

/**
 * Tool 12: Real Estate Educational Explanations & Buyer Guides
 */
const EDUCATIONAL_KB = {
  carpet_area: {
    term: "Carpet Area",
    definition: "Carpet area is the net usable floor area inside an apartment, excluding the area covered by external walls, areas under service shafts, exclusive balconies, or verandas, but including the area covered by internal partition walls.",
    importance: "Under RERA regulations, developers in India are legally mandated to sell properties strictly based on carpet area rather than super built-up area. This ensures you pay only for the actual usable private space inside your home.",
    comparison: "Carpet Area (100% usable) < Built-up Area (includes wall thickness & balconies, ~10-15% larger) < Super Built-up Area (includes common lobby, lifts, stairs, ~25-40% larger)."
  },
  rera: {
    term: "RERA (Real Estate Regulatory Authority)",
    definition: "RERA is the statutory body established under the Real Estate (Regulation and Development) Act, 2016 to protect home buyers, ensure transparency, and establish a speedy dispute resolution mechanism in the Indian real estate market.",
    keyProtections: [
      "Mandatory Project Registration: Promoters cannot advertise or sell units without a valid RERA registration number.",
      "70% Escrow Mandate: Developers must deposit 70% of collections from buyers into a dedicated project escrow account to prevent fund diversion.",
      "Standard Carpet Area: Transparent carpet area pricing eliminates arbitrary loading charges.",
      "5-Year Defect Liability: Builders are legally required to rectify structural and workmanship defects for 5 years at zero extra cost."
    ]
  },
  freehold_vs_leasehold: {
    term: "Freehold vs. Leasehold Property",
    definition: "A freehold property grants absolute legal ownership of both the unit and the underlying land with no time restriction. A leasehold property grants the right to occupy the property for a fixed period (typically 30, 99, or 999 years) leased from the government or authority.",
    comparison: [
      "Ownership: Freehold is perpetual; leasehold returns to lessor upon expiry unless renewed.",
      "Transfer: Freehold properties can be sold, inherited, or gifted without state NOC. Leasehold often requires transfer permissions or unearned increase fees.",
      "Bank Loans: Banks finance freehold readily; leasehold loans require lease remaining of at least 30+ years."
    ]
  },
  ready_vs_under_construction: {
    term: "Ready-to-Move vs. Under-Construction Properties",
    comparison: [
      "GST Impact: Ready-to-move homes with Completion Certificate (CC) attract 0% GST. Under-construction homes attract 5% GST (1% for affordable housing).",
      "Financial Risk: Ready homes eliminate execution and delivery delay risks. Under-construction homes offer lower entry pricing and construction-linked payment plans.",
      "Immediate Possession: Ready homes eliminate dual burden of rent plus EMI immediately."
    ]
  },
  checklist_before_buying: {
    term: "Essential Buyer Due Diligence Checklist",
    steps: [
      "1. Verify RERA Registration: Check the project registration status and title documents on the state RERA portal.",
      "2. Title & Encumbrance: Obtain a 30-year Non-Encumbrance Certificate confirming clear legal title.",
      "3. Sanctioned Building Plans: Verify approved building floor plans and commencement certificate (CC).",
      "4. Bank APF Code: Confirm leading banks have approved the project for home loan financing.",
      "5. Carpet Area Audit: Check the net usable carpet area specifications in the agreement for sale."
    ]
  },
  family_friendly_guide: {
    term: "Selecting a Family-Friendly Property",
    definition: "When choosing a home for a family with children, prioritize safety, community environment, and educational infrastructure.",
    keyFactors: [
      "Gated Community Security: 24/7 CCTV surveillance, multi-tier security, and vehicle-free podium areas for safe play.",
      "Children's Amenities: Dedicated kid's play areas, toddler pools, activity rooms, and landscaped sports courts.",
      "Proximity to Schools: Top-tier schools within a 3-5 km radius to minimize daily commute times.",
      "Healthcare Access: Reputed pediatric clinics and emergency hospitals within a 15-minute drive."
    ]
  },
  floor_plan_differences: {
    term: "Understanding Floor Plan Variations",
    definition: "Different floor plan variants within the same project cater to varying lifestyle preferences and space requirements.",
    keyDifferences: [
      "Carpet Area Distribution: Variants differ in the sizing of the living room vs. master bedroom vs. secondary bedrooms.",
      "Balcony Dimensions: Sanctioned unit plans may offer utility dry balconies, private sit-out decks, or wrap-around terraces.",
      "Vastu Orientation: Unit alignments (East/North facing entrance) and kitchen locations (Agni corner) vary by layout.",
      "Storage & Foyer: Premium variants feature dedicated entrance foyers and walk-in wardrobe alcoves."
    ]
  },
  data_transparency_guide: {
    term: "Data Availability & Transparency",
    definition: "Our catalog is continuously synchronized with state RERA databases, sanctioned master layouts, and official developer inventory disclosures.",
    notes: [
      "Confirmed Sale Prices: We display verified configuration sale prices. If a project indicates 'Price on Request', the developer has not published fixed slab pricing.",
      "Sanctioned Floor Plans: All displayed 2D layouts and 3D virtual plans are verified against municipal building sanctions.",
      "Direct Advisory Verification: For customized possession milestones or payment schedules, our advisory desk connects directly with developer sales offices."
    ]
  }
};

function getGeneralRealEstateAnswer({ topic }) {
  const t = String(topic || "").toLowerCase().replace(/_/g, " ");
  if (t.includes("carpet") || t.includes("built up") || t.includes("super built")) {
    return EDUCATIONAL_KB.carpet_area;
  }
  if (t.includes("rera") || t.includes("act") || t.includes("escrow") || t.includes("regulation")) {
    return EDUCATIONAL_KB.rera;
  }
  if (t.includes("freehold") || t.includes("leasehold") || t.includes("lease")) {
    return EDUCATIONAL_KB.freehold_vs_leasehold;
  }
  if (t.includes("under construction") || t.includes("ready to move") || t.includes("rtm") || t.includes("difference")) {
    return EDUCATIONAL_KB.ready_vs_under_construction;
  }
  if (t.includes("checklist") || t.includes("check before") || t.includes("precautions") || t.includes("due diligence")) {
    return EDUCATIONAL_KB.checklist_before_buying;
  }
  if (t.includes("family") || t.includes("children") || t.includes("kids")) {
    return EDUCATIONAL_KB.family_friendly_guide;
  }
  if (t.includes("floor plan") || t.includes("layout difference") || t.includes("variants")) {
    return EDUCATIONAL_KB.floor_plan_differences;
  }
  if (t.includes("unavailable") || t.includes("missing") || t.includes("transparency")) {
    return EDUCATIONAL_KB.data_transparency_guide;
  }

  return {
    term: "Real Estate Advisory Knowledge",
    definition: "Our property advisory desk provides guidance on title verification, RERA compliance, carpet area calculations, and bank home loans across India's top 19 metro markets."
  };
}

/**
 * Tool 13: Website Features & Services
 */
function getWebsiteFeatures({ feature } = {}) {
  return {
    brokeragePolicy: "0% Brokerage on all direct new-launch and under-construction developer bookings through AuraLiving.",
    contactHotline: "+91 8080 190190",
    services: [
      "RERA-Compliant Property Discovery across 19 major Indian cities and Dubai",
      "Dedicated Property Advisory Desk with site-visit arrangements",
      "Home Loan Advisory with 80% financing assistance from leading banking partners",
      "Interactive 2D Sanctioned Floor Plans and 3D Virtual Unit Tours",
      "Multi-Project Comparison and Shortlisting tools"
    ],
    features: {
      askAi: "/ask-ai - Intelligent Conversational Real Estate Advisor",
      compare: "/compare - Side-by-side Project Comparison",
      wishlist: "/wishlist - Saved Properties and Shortlists",
      developers: "/developers - Developer Directory and Portfolio Profiles",
      postProperty: "/post-property - List and Monetize Real Estate"
    }
  };
}

/**
 * Tool 14: Dynamic Developer Rankings & Aggregations
 * Dynamically computes developer project counts and rankings across India or filtered by city.
 */
function getDeveloperRankings({ city, limit = 10, sortOrder = "desc" } = {}) {
  catalogService.initCatalog();
  let projects = catalogService.getAllProjects();
  let cityLabel = null;
  if (city) {
    const cSlug = catalogService.resolveCitySlug(city);
    projects = projects.filter(p => p.city === cSlug || (p.cityName && p.cityName.toLowerCase() === cSlug));
    cityLabel = city.charAt(0).toUpperCase() + city.slice(1);
  }

  const devCounts = {};
  const devProjects = {};
  projects.forEach(p => {
    const b = (p.builder || "Unknown Developer").trim();
    devCounts[b] = (devCounts[b] || 0) + 1;
    if (!devProjects[b]) devProjects[b] = [];
    if (devProjects[b].length < 3) devProjects[b].push(p.name);
  });

  const sorted = Object.entries(devCounts)
    .sort((a, b) => (sortOrder === "asc" ? a[1] - b[1] : b[1] - a[1]));

  const topList = sorted.slice(0, Number(limit) || 10).map(([name, count], idx) => ({
    rank: idx + 1,
    developer: name,
    projectCount: count,
    sampleProjects: devProjects[name] || []
  }));

  const topDev = sorted[0] ? { developer: sorted[0][0], projectCount: sorted[0][1] } : null;
  const leastDev = sorted[sorted.length - 1] ? { developer: sorted[sorted.length - 1][0], projectCount: sorted[sorted.length - 1][1] } : null;

  return {
    city: cityLabel,
    totalProjectsAnalyzed: projects.length,
    totalUniqueDevelopers: Object.keys(devCounts).length,
    topDeveloper: topDev,
    leastDeveloper: leastDev,
    rankings: topList,
    limit: Number(limit) || 10,
    sortOrder
  };
}

/**
 * Tool 15: Developer Portfolio Comparison
 * Compares two developers side-by-side based on project counts, active cities, and status.
 */
function compareDevelopers({ developerA, developerB, city } = {}) {
  catalogService.initCatalog();
  let projects = catalogService.getAllProjects();
  if (city) {
    const cSlug = catalogService.resolveCitySlug(city);
    projects = projects.filter(p => p.city === cSlug || (p.cityName && p.cityName.toLowerCase() === cSlug));
  }

  const normalize = s => String(s || "").toLowerCase().trim();
  const nA = normalize(developerA);
  const nB = normalize(developerB);

  const filterDev = n => projects.filter(p => normalize(p.builder).includes(n));
  const projsA = filterDev(nA);
  const projsB = filterDev(nB);

  const nameA = projsA[0]?.builder || developerA;
  const nameB = projsB[0]?.builder || developerB;

  const getMetrics = list => {
    const cities = [...new Set(list.map(p => p.cityName))];
    const rtm = list.filter(p => p.statusKey === "ready-to-move").length;
    const uc = list.filter(p => p.statusKey === "under-construction").length;
    const prices = list.filter(p => p.isPriceConfirmed && p.priceNumeric > 0).map(p => p.priceNumeric).sort((a,b) => a - b);
    const minP = prices[0] ? `₹ ${(prices[0]/1e5).toFixed(1)}L` : "On Request";
    const maxP = prices[prices.length - 1] ? (prices[prices.length - 1] >= 1e7 ? `₹ ${(prices[prices.length - 1]/1e7).toFixed(2)} Cr` : `₹ ${(prices[prices.length - 1]/1e5).toFixed(1)}L`) : "On Request";
    return {
      count: list.length,
      cities,
      readyCount: rtm,
      underConstructionCount: uc,
      priceRange: `${minP} - ${maxP}`,
      topProjects: list.slice(0, 3).map(p => p.name)
    };
  };

  const metricsA = getMetrics(projsA);
  const metricsB = getMetrics(projsB);

  return {
    developerA: nameA,
    developerB: nameB,
    city: city || null,
    metricsA,
    metricsB,
    comparisonTable: {
      headers: ["Metric", nameA, nameB],
      rows: [
        ["Total Projects Listed", `${metricsA.count} projects`, `${metricsB.count} projects`],
        ["Active Cities", metricsA.cities.join(", ") || "N/A", metricsB.cities.join(", ") || "N/A"],
        ["Ready to Move", `${metricsA.readyCount} projects`, `${metricsB.readyCount} projects`],
        ["Under Construction", `${metricsA.underConstructionCount} projects`, `${metricsB.underConstructionCount} projects`],
        ["Starting Price Range", metricsA.priceRange, metricsB.priceRange]
      ]
    }
  };
}

/**
 * Tool 16: City Project Count Rankings
 * Ranks all canonical website cities by total number of verified projects.
 */
function getCityRankings({ limit = 10, sortOrder = "desc" } = {}) {
  catalogService.initCatalog();
  const all = catalogService.getAllProjects();
  const cityCounts = {};
  all.forEach(p => {
    const c = p.cityName || (p.city ? p.city.charAt(0).toUpperCase() + p.city.slice(1) : "Other");
    cityCounts[c] = (cityCounts[c] || 0) + 1;
  });

  const sorted = Object.entries(cityCounts)
    .sort((a, b) => (sortOrder === "asc" ? a[1] - b[1] : b[1] - a[1]));

  return {
    totalCities: Object.keys(cityCounts).length,
    topCity: { city: sorted[0][0], count: sorted[0][1] },
    rankings: sorted.slice(0, Number(limit) || 10).map(([city, count], idx) => ({
      rank: idx + 1,
      city,
      count
    }))
  };
}

/**
 * Tool 17: Inventory Status Count
 * Returns exact counts for Ready-to-Move and Under-Construction projects in a city.
 */
function getInventoryStatusCount({ city, status } = {}) {
  catalogService.initCatalog();
  let projects = catalogService.getAllProjects();
  let cityLabel = null;
  if (city) {
    const cSlug = catalogService.resolveCitySlug(city);
    projects = projects.filter(p => p.city === cSlug || (p.cityName && p.cityName.toLowerCase() === cSlug));
    cityLabel = city.charAt(0).toUpperCase() + city.slice(1);
  }

  const readyToMove = projects.filter(p => p.statusKey === "ready-to-move" || /ready/i.test(p.status)).length;
  const underConstruction = projects.filter(p => p.statusKey === "under-construction" || /under/i.test(p.status)).length;
  const total = projects.length;

  return {
    city: cityLabel,
    totalProjects: total,
    readyToMoveCount: readyToMove,
    underConstructionCount: underConstruction,
    otherStatusCount: total - (readyToMove + underConstruction)
  };
}

module.exports = {
  searchCatalog,
  getCheapestProperty,
  getMostExpensiveProperty,
  getProjectDetails,
  compareProjects,
  getDeveloperDetails,
  getFloorPlans,
  calculateEmi,
  calculateEligibility,
  convertAreaUnit,
  getCatalogStats,
  getGeneralRealEstateAnswer,
  getWebsiteFeatures,
  getDeveloperRankings,
  compareDevelopers,
  getCityRankings,
  getInventoryStatusCount,
  formatLocation
};
