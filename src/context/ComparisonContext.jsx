"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo
} from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { PROJECTS as ALL_PROJECTS } from "@/data";
import { getProjectBySlug } from "@/data/projectsData";
import { getProjectSlug } from "@/lib/projectUtils";

const ComparisonContext = createContext(null);

const STORAGE_KEY = "auraliving_compare_projects";
export const MAX_COMPARE_PROJECTS = 3;

// Fast lookup cache Maps for O(1) resolution across all 7,400+ projects
let projectsByIdMap = null;
let projectsBySlugMap = null;

function getProjectFromMap(identifier) {
  if (!identifier) return null;
  const clean = String(identifier).toLowerCase().trim();

  if (!projectsByIdMap) {
    projectsByIdMap = new Map();
    projectsBySlugMap = new Map();
    for (const p of ALL_PROJECTS) {
      if (p.id !== undefined && p.id !== null) {
        projectsByIdMap.set(String(p.id).toLowerCase().trim(), p);
      }
      if (p.slug) {
        projectsBySlugMap.set(String(p.slug).toLowerCase().trim(), p);
      }
    }
  }

  let found = projectsByIdMap.get(clean) || projectsBySlugMap.get(clean);
  if (!found) {
    const pidMatch = clean.match(/-pid-(\d+)$/) || clean.match(/-(\d+)$/);
    if (pidMatch) {
      found = projectsByIdMap.get(pidMatch[1]);
    }
  }
  return found || null;
}

/**
 * Resolves a full, authoritative project object from any ID, slug, or partial object
 * by querying both the comprehensive raw projects registry and rich details.
 */
export function resolveCompareProject(raw) {
  if (!raw) return null;

  let lookupKey = null;
  let partialObj = null;

  if (typeof raw === "object") {
    partialObj = raw;
    lookupKey = raw.slug || raw.id || (raw.name ? getProjectSlug(raw) : null);
  } else {
    lookupKey = raw;
  }

  // 1. Check raw registry in fast Map
  const rawP = lookupKey ? getProjectFromMap(lookupKey) : null;

  // 2. Check rich detail dataset
  const richP = lookupKey ? getProjectBySlug(lookupKey) : null;

  if (!rawP && !richP && !partialObj) return null;

  // Merge datasets to get complete technical specs + rich details
  const base = {
    ...(rawP || {}),
    ...(richP || {}),
    ...(partialObj || {}),
    ...(rawP?.features ? { features: rawP.features } : {}),
    ...(rawP?.projectArea ? { projectArea: rawP.projectArea } : {}),
    ...(rawP?.minPricePerSqft ? { minPricePerSqft: rawP.minPricePerSqft } : {}),
    ...(rawP?.builtUpArea ? { builtUpArea: rawP.builtUpArea } : {}),
    ...(rawP?.possessionDate ? { possessionDate: rawP.possessionDate } : {})
  };

  if (!base.name && !base.title) {
    if (rawP?.name) base.name = rawP.name;
    else if (richP?.name) base.name = richP.name;
    else return null;
  }

  const slug = base.slug || getProjectSlug(base);
  const id = String(base.id || slug);
  const name = base.name || base.title || "Project";
  const builder =
    base.builder ||
    base.developer ||
    (base.developerInfo && base.developerInfo.name) ||
    "Verified Developer";
  const location =
    base.location ||
    base.locality ||
    (base.cityName ? `${base.cityName}` : "Prime Location");
  const fullAddress =
    base.fullAddress ||
    (base.location ? `${base.location}, ${base.cityName || ""}`.replace(/,\s*$/, "") : location);
  const city = base.city || (base.cityName ? base.cityName.toLowerCase() : "mumbai");
  const cityName =
    base.cityName || (city ? city.charAt(0).toUpperCase() + city.slice(1) : "Mumbai");
  const price =
    base.price ||
    base.priceRange ||
    (base.priceNumeric ? `₹${(base.priceNumeric / 10000000).toFixed(2)} Cr` : "Price on Request");
  const avgPrice = base.avgPrice || "";
  const minPricePerSqft = base.minPricePerSqft || "";
  const flatTypes = base.flatTypes || base.configuration || "2, 3 BHK";
  const carpetArea = base.carpetArea || base.builtUpArea || "On Request";
  const builtUpArea = base.builtUpArea || "";
  const projectArea = base.projectArea || "";
  const status =
    base.status || base.possessionStatus || "Under Construction";
  const possessionDate = base.possessionDate || base.possession || "Under Construction";
  const rera =
    base.rera ||
    (base.rera_informations && base.rera_informations[0]?.rera_id) ||
    "";
  const totalTowers = base.totalTowers || (base.specs && base.specs.towers) || "";
  const totalUnits = base.totalUnits || (base.specs && base.specs.units) || "";
  const floors = base.floors || (base.specs && base.specs.floors) || "";
  const type = base.type || "Residential Apartments";
  const rating = base.rating || 4.8;
  const overview = base.overview || base.description || "";

  let images = [];
  if (Array.isArray(base.images) && base.images.length > 0) {
    images = base.images;
  } else if (base.image) {
    images = [base.image];
  } else {
    images = [
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80"
    ];
  }

  // Amenities list extraction
  let features = [];
  if (Array.isArray(base.features) && base.features.length > 0) {
    features = base.features;
  } else if (Array.isArray(base.amenities) && base.amenities.length > 0) {
    features = base.amenities.map((a) => (typeof a === "string" ? a : a.name));
  }

  const landmarks = Array.isArray(base.landmarks) ? base.landmarks : [];

  return {
    ...base,
    id,
    slug,
    name,
    title: name,
    builder,
    builderLogo:
      base.builderLogo || (base.developerInfo && base.developerInfo.logo) || null,
    location,
    fullAddress,
    city,
    cityName,
    price,
    avgPrice,
    minPricePerSqft,
    flatTypes,
    configuration: flatTypes,
    carpetArea,
    builtUpArea,
    projectArea,
    status,
    possessionStatus: status,
    possessionDate,
    rera,
    rera_informations: base.rera_informations || [],
    totalTowers,
    totalUnits,
    floors,
    type,
    rating,
    overview,
    images,
    image: images[0],
    features,
    landmarks
  };
}

export function ComparisonProvider({ children }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [isMounted, setIsMounted] = useState(false);
  const [toast, setToast] = useState(null);

  // Safe client hydration from localStorage
  useEffect(() => {
    setIsMounted(true);
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setSelectedIds(parsed.slice(0, MAX_COMPARE_PROJECTS));
        }
      }
    } catch (e) {
      console.warn("AuraLiving Comparison: Failed to read from localStorage", e);
    }
  }, []);

  // Multi-tab sync via storage & custom events
  useEffect(() => {
    const handleSync = () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setSelectedIds(parsed.slice(0, MAX_COMPARE_PROJECTS));
          }
        } else {
          setSelectedIds([]);
        }
      } catch (e) {
        // ignore
      }
    };

    window.addEventListener("storage", handleSync);
    window.addEventListener("auraliving_compare_sync", handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("auraliving_compare_sync", handleSync);
    };
  }, []);

  const triggerToast = useCallback((message, type = "success") => {
    const toastId = Date.now();
    setToast({ id: toastId, message, type });
    setTimeout(() => {
      setToast((current) => (current?.id === toastId ? null : current));
    }, 3500);
  }, []);

  const persist = useCallback((newList) => {
    setSelectedIds(newList);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newList));
      window.dispatchEvent(new Event("auraliving_compare_sync"));
    } catch (e) {
      console.warn("AuraLiving Comparison: Failed to persist to localStorage", e);
    }
  }, []);

  // Resolve all currently selected project objects with full data
  const selectedProjects = useMemo(() => {
    return selectedIds
      .map((id) => resolveCompareProject(id))
      .filter(Boolean);
  }, [selectedIds]);

  // Check if a project is in the comparison selection by id or slug
  const isCompared = useCallback(
    (idOrSlug) => {
      if (!idOrSlug) return false;
      const target = String(idOrSlug).toLowerCase().trim();
      return (
        selectedProjects.some((p) => {
          if (!p) return false;
          return (
            String(p.id).toLowerCase().trim() === target ||
            String(p.slug).toLowerCase().trim() === target
          );
        }) ||
        selectedIds.some((id) => String(id).toLowerCase().trim() === target)
      );
    },
    [selectedProjects, selectedIds]
  );

  // Toggle selection
  const toggleCompare = useCallback(
    (project) => {
      if (!project) return false;
      const resolved = resolveCompareProject(project);
      if (!resolved) return false;

      const targetId = String(resolved.id);
      const targetSlug = String(resolved.slug).toLowerCase();
      const projName = resolved.name || "Project";

      const existingIndex = selectedProjects.findIndex(
        (p) =>
          String(p.id).toLowerCase() === targetId.toLowerCase() ||
          String(p.slug).toLowerCase() === targetSlug
      );

      if (existingIndex >= 0) {
        // Remove
        const updated = selectedIds.filter((_, idx) => idx !== existingIndex);
        persist(updated);
        triggerToast(`Removed "${projName}" from comparison`, "removed");
        return false;
      } else {
        // Limit check
        if (selectedIds.length >= MAX_COMPARE_PROJECTS) {
          triggerToast(
            `You can compare up to ${MAX_COMPARE_PROJECTS} projects. Please remove one to add "${projName}".`,
            "warning"
          );
          return false;
        }

        // Add
        const updated = [...selectedIds, resolved.slug || resolved.id];
        persist(updated);
        triggerToast(
          `Added "${projName}" to comparison (${updated.length}/${MAX_COMPARE_PROJECTS})`,
          "success"
        );
        return true;
      }
    },
    [selectedIds, selectedProjects, persist, triggerToast]
  );

  // Remove single project by id or slug
  const removeCompare = useCallback(
    (idOrSlug) => {
      if (!idOrSlug) return;
      const target = String(idOrSlug).toLowerCase().trim();
      const projectToRemove = selectedProjects.find(
        (p) =>
          String(p?.id).toLowerCase().trim() === target ||
          String(p?.slug).toLowerCase().trim() === target
      );
      const projId = projectToRemove ? String(projectToRemove.id).toLowerCase().trim() : target;
      const projSlug = projectToRemove ? String(projectToRemove.slug).toLowerCase().trim() : target;

      const updated = selectedIds.filter((id) => {
        const clean = String(id).toLowerCase().trim();
        return clean !== target && clean !== projId && clean !== projSlug;
      });

      persist(updated);
      triggerToast(
        projectToRemove
          ? `Removed "${projectToRemove.name}" from comparison`
          : "Removed project from comparison",
        "removed"
      );
    },
    [selectedIds, selectedProjects, persist, triggerToast]
  );

  // Clear all
  const clearAllCompare = useCallback(() => {
    persist([]);
    triggerToast("Cleared comparison selection", "removed");
  }, [persist, triggerToast]);

  const value = useMemo(
    () => ({
      selectedIds,
      selectedProjects,
      compareCount: isMounted ? selectedProjects.length : 0,
      isLoaded: isMounted,
      isCompared,
      toggleCompare,
      removeCompare,
      clearAllCompare,
      maxLimit: MAX_COMPARE_PROJECTS,
      triggerToast
    }),
    [
      selectedIds,
      selectedProjects,
      isMounted,
      isCompared,
      toggleCompare,
      removeCompare,
      clearAllCompare,
      triggerToast
    ]
  );

  return (
    <ComparisonContext.Provider value={value}>
      {children}

      {/* Global Interactive Comparison Notification Toast */}
      {toast && (
        <div className="fixed bottom-24 right-6 z-50 pointer-events-auto animate-in slide-in-from-bottom-3 fade-in duration-300">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border backdrop-blur-md transition-all ${
              toast.type === "success"
                ? "bg-[#101828]/95 text-white border-[#D29324]/40 shadow-black/25"
                : toast.type === "warning"
                ? "bg-[#FFF8E6] text-[#8C5D00] border-[#E6B800] shadow-md"
                : "bg-white text-gray-800 border-gray-200 shadow-xl"
            }`}
          >
            <div
              className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                toast.type === "success"
                  ? "bg-[#D29324]/20 text-[#FFE2A7]"
                  : toast.type === "warning"
                  ? "bg-[#E6B800]/20 text-[#8C5D00]"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              {toast.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-[#D29324]" />
              ) : toast.type === "warning" ? (
                <AlertCircle className="w-4 h-4 text-[#8C5D00]" />
              ) : (
                <X className="w-4 h-4 text-gray-600" />
              )}
            </div>
            <div className="text-xs font-semibold max-w-xs pr-1">
              {toast.message}
            </div>
            <button
              onClick={() => setToast(null)}
              className="text-gray-400 hover:text-gray-200 p-1 cursor-pointer transition-colors"
              aria-label="Dismiss toast"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </ComparisonContext.Provider>
  );
}

export function useComparison() {
  const context = useContext(ComparisonContext);
  if (!context) {
    throw new Error("useComparison must be used within a ComparisonProvider");
  }
  return context;
}
