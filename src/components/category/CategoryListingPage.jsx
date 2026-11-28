"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  MapPin,
  Search,
  Filter,
  ChevronDown,
  ChevronUp,
  Building,
  Building2,
  ShieldCheck,
  PhoneCall,
  Download,
  Heart,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Sparkles,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  SlidersHorizontal,
  Home,
  Check,
  ArrowRight,
  ArrowLeft,
  Flame,
  X,
  LayoutGrid,
  List,
  Car,
  Waves,
  Dumbbell,
  Bookmark,
  Coins,
  Calendar,
  Star,
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PropertiesForSalePreFooter from "@/components/common/PropertiesForSalePreFooter";
import CitySelectorModal from "@/components/common/CitySelectorModal";
import ProjectInquiryModal from "@/components/common/ProjectInquiryModal";
import AuraAiModal from "@/components/common/AuraAiModal";
import WishlistButton from "@/components/common/WishlistButton";
import CompareCheckbox from "@/components/common/CompareCheckbox";
import CompareTray from "@/components/common/CompareTray";
import CityListingBanner from "@/components/category/CityListingBanner";
import PropertyListingCard from "@/components/category/PropertyListingCard";
import { useWishlist } from "@/context/WishlistContext";
import { CITIES, getCityDetails, getPropertiesForCity } from "@/data/cityData";
import { getProjectSlug } from "@/lib/projectUtils";
import { resolveCategory } from "@/data/categoryData";
import {
  getSearchSuggestions,
  interpretSearchQuery,
  warmUpSearchIndex,
} from "@/data/searchIndex";

// Robust locality matching helper handling spacing, hyphens, and transliterations
export function matchLocality(projectLocality, projectLocation, targetLocality) {
  if (!targetLocality) return true;
  const pStr = `${projectLocality || ""} ${projectLocation || ""}`.toLowerCase().trim();
  const tStr = targetLocality.toLowerCase().trim();

  // 1. Direct substring check
  if (pStr.includes(tStr)) return true;

  // 2. Compact check (stripping spaces, hyphens, punctuation)
  const pCompact = pStr.replace(/[^a-z0-9]/g, "");
  const tCompact = tStr.replace(/[^a-z0-9]/g, "");
  if (pCompact.includes(tCompact) || (tCompact.length >= 4 && tCompact.includes(pCompact))) return true;

  // 3. Known phonetic & transliteration aliases (e.g. Hinjewadi / Hinjawadi, Whitefield / White Field)
  const variants = [tStr];
  if (tStr.includes("hinjewadi")) variants.push("hinjawadi");
  if (tStr.includes("hinjawadi")) variants.push("hinjewadi");
  if (tStr.includes("whitefield")) variants.push("white field");
  if (tStr.includes("white field")) variants.push("whitefield");
  if (tStr.includes("kanakapura")) variants.push("kanakpura");
  if (tStr.includes("kanakpura")) variants.push("kanakapura");
  if (tStr.includes("electronic city")) variants.push("electronics city");
  if (tStr.includes("electronics city")) variants.push("electronic city");
  if (tStr.includes("indiranagar")) variants.push("indira nagar");
  if (tStr.includes("indira nagar")) variants.push("indiranagar");
  if (tStr.includes("koregaon park")) variants.push("koregaon");

  return variants.some((v) => {
    const vComp = v.replace(/[^a-z0-9]/g, "");
    return pStr.includes(v) || (vComp.length >= 4 && pCompact.includes(vComp));
  });
}

// Helper for dynamic numbered pagination with ellipses
function getPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) {
    return [1, 2, 3, "...", total];
  }
  if (current >= total - 2) {
    return [1, "...", total - 2, total - 1, total];
  }
  return [1, "...", current - 1, current, current + 1, "...", total];
}

// Quick filter chips arranged immediately below city banner
const QUICK_FILTER_BUTTONS = [
  {
    id: "new-projects",
    label: "New Projects",
    icon: Star,
  },
  {
    id: "ready-to-move",
    label: "Ready to Move",
    icon: Home,
  },
  {
    id: "70l-1cr",
    label: "70 L – 1 Cr",
    icon: Coins,
  },
  {
    id: "possession-1yr",
    label: "Possession in 1 Year",
    icon: Calendar,
  },
];

export default function CategoryListingPage({
  cityId = "mumbai",
  categorySlug = "new-projects",
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Normalize city & category
  const normalizedCityId = (cityId || "mumbai").toLowerCase().trim();
  const isPanIndia =
    normalizedCityId === "all" || normalizedCityId === "pan-india";

  const matchedCity = useMemo(() => {
    if (isPanIndia) {
      return { id: "all", name: "All Cities (Pan-India)", state: "India" };
    }
    return (
      CITIES.find(
        (c) =>
          c.id.toLowerCase() === normalizedCityId ||
          c.name.toLowerCase() === normalizedCityId.replace(/-/g, " ")
      ) || CITIES[0]
    );
  }, [normalizedCityId, isPanIndia]);

  const categoryConfig = useMemo(() => {
    return resolveCategory(categorySlug);
  }, [categorySlug]);

  const cityData = useMemo(() => {
    if (isPanIndia) {
      return {
        id: "all",
        name: "All Cities",
        state: "Pan-India",
        projectsCount: 5744,
        description:
          "Explore verified luxury residential properties across top Indian metropolitan regions.",
        image: "/projects/20550/cover.jpg",
      };
    }
    return getCityDetails(matchedCity.id);
  }, [matchedCity.id, isPanIndia]);

  const rawProperties = useMemo(() => {
    if (isPanIndia) {
      return getPropertiesForCity("all");
    }
    return getPropertiesForCity(matchedCity.id);
  }, [matchedCity.id, isPanIndia]);

  // Wishlist context
  const { savedCount } = useWishlist ? useWishlist() : { savedCount: 0 };

  // Modals state
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [inquiryProject, setInquiryProject] = useState(null);

  // View Mode: Grid (2 cards per row) vs List (1 wide card per row)
  const [viewMode, setViewMode] = useState("grid");

  // Locality extracted from category slug (e.g. projects-in-bavdhan)
  const categoryLocality =
    categoryConfig?.localityName ||
    (typeof categoryConfig?.localityFilter === "string" ? categoryConfig.localityFilter : "");

  // Search & Filters State
  const [activeLocality, setActiveLocality] = useState(
    () => searchParams?.get("locality") || categoryLocality || ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBhk, setSelectedBhk] = useState("all");
  const [selectedBudget, setSelectedBudget] = useState("all");
  const [selectedAmenity, setSelectedAmenity] = useState("all");
  const [selectedPossession, setSelectedPossession] = useState("all");
  const [sortBy, setSortBy] = useState("relevance");
  const [showMobileFilterDrawer, setShowMobileFilterDrawer] = useState(false);

  // Remove locality filter preserving other active filters and city
  const handleRemoveLocality = (e) => {
    if (e && e.stopPropagation) {
      e.stopPropagation();
      e.preventDefault();
    }
    setActiveLocality("");
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
    params.delete("locality");

    const isLocalitySlug =
      categorySlug &&
      (categorySlug.startsWith("projects-in-") ||
        categorySlug.startsWith("real-estate-projects-in-") ||
        categorySlug.includes("-in-"));
    const targetSlug = isLocalitySlug ? "projects" : categorySlug || "projects";
    const qs = params.toString();
    const nextUrl = qs
      ? `/${matchedCity.id}/buy/${targetSlug}?${qs}`
      : `/${matchedCity.id}/buy/${targetSlug}`;

    window.location.href = nextUrl;
  };

  // Autocomplete Suggestions State for Sub-Search Bar
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedSuggestionIndex, setHighlightedSuggestionIndex] = useState(-1);
  const searchContainerRef = useRef(null);

  // Close suggestions on outside click/touch
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target)
      ) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  // Reset highlight on query change
  useEffect(() => {
    setHighlightedSuggestionIndex(-1);
  }, [searchQuery]);

  // Read and apply URL query parameters on initial load / navigation changes
  useEffect(() => {
    if (!searchParams) return;

    // 1. BHK Filter from URL: ?bhk=2 or ?bhk=2bhk or ?bhk=2+BHK
    const rawBhk = searchParams.get("bhk");
    if (rawBhk) {
      const bClean = rawBhk.toLowerCase().trim().replace(/[-_]+/g, "");
      if (bClean.startsWith("1")) setSelectedBhk("1 BHK");
      else if (bClean.startsWith("2")) setSelectedBhk("2 BHK");
      else if (bClean.startsWith("3")) setSelectedBhk("3 BHK");
      else if (bClean.startsWith("4+")) setSelectedBhk("4+ BHK");
      else if (bClean.startsWith("4")) setSelectedBhk("4 BHK");
    }

    // 2. Locality Filter from URL: ?locality=Baner or from categorySlug route (projects-in-bavdhan)
    const rawLocality = searchParams.get("locality");
    if (rawLocality) {
      setActiveLocality(rawLocality);
      setSearchQuery("");
    } else if (categoryLocality) {
      setActiveLocality(categoryLocality);
      setSearchQuery("");
    } else {
      setActiveLocality("");
    }

    // 3. Developer Filter from URL: ?developer=Godrej
    const rawDeveloper = searchParams.get("developer");
    if (rawDeveloper) {
      setSearchQuery(rawDeveloper);
    }

    // 4. Free text Search / Q from URL: ?q=... or ?search=...
    const rawQ = searchParams.get("search") || searchParams.get("q");
    if (rawQ) {
      const qClean = rawQ.toLowerCase().trim();
      const bhkMatch =
        qClean.match(/^(\d+(?:\.5)?)\s*bhk$/i) ||
        qClean.replace(/[^a-z0-9]/g, "").match(/^(\d+(?:\.5)?)\s*bhk$/i);
      if (bhkMatch) {
        const num = bhkMatch[1];
        if (num === "1") setSelectedBhk("1 BHK");
        else if (num === "2") setSelectedBhk("2 BHK");
        else if (num === "3") setSelectedBhk("3 BHK");
        else if (num.startsWith("4") && num !== "4") setSelectedBhk("4+ BHK");
        else if (num === "4") setSelectedBhk("4 BHK");
      } else {
        setSearchQuery(rawQ);
      }
    }

    // 5. Budget from URL: ?budget=70l-1cr
    const rawBudget = searchParams.get("budget");
    if (rawBudget) {
      setSelectedBudget(rawBudget);
    }
  }, [searchParams, categorySlug, categoryLocality]);

  // Suggestions for Sub-Search Bar
  const suggestions = useMemo(() => {
    return getSearchSuggestions(
      searchQuery,
      isPanIndia ? "" : matchedCity.id,
      8
    );
  }, [searchQuery, isPanIndia, matchedCity.id]);

  const handleSelectSuggestion = (item) => {
    setShowSuggestions(false);
    setHighlightedSuggestionIndex(-1);
    if (!item) return;

    if (item.type === "project") {
      router.push(item.destination || `/projects/${item.slug || item.id}`);
    } else if (item.type === "bhk") {
      setSelectedBhk(`${item.bhk} BHK`);
      setSearchQuery("");
      if (item.city && item.city !== matchedCity.id) {
        router.push(`/${item.city}?bhk=${item.bhk}`);
      }
    } else if (item.type === "locality") {
      setActiveLocality(item.title);
      setSearchQuery("");
      if (item.city && item.city !== matchedCity.id) {
        router.push(`/${item.city}?locality=${encodeURIComponent(item.title)}`);
      } else {
        router.push(`/${matchedCity.id}?locality=${encodeURIComponent(item.title)}`);
      }
    } else if (item.type === "developer") {
      if (item.destination && item.destination.startsWith("/developers/")) {
        router.push(item.destination);
      } else {
        setSearchQuery(item.title);
      }
    } else if (item.type === "city") {
      router.push(`/${item.city}`);
    } else if (item.destination) {
      router.push(item.destination);
    }
  };

  const handleSubSearchKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === "Enter") {
        handleSubSearchSubmit(e);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedSuggestionIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedSuggestionIndex(
        (prev) => (prev - 1 + suggestions.length) % suggestions.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (
        highlightedSuggestionIndex >= 0 &&
        highlightedSuggestionIndex < suggestions.length
      ) {
        handleSelectSuggestion(suggestions[highlightedSuggestionIndex]);
      } else {
        handleSubSearchSubmit(e);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setShowSuggestions(false);
    }
  };

  const handleSubSearchSubmit = (e) => {
    e?.preventDefault();
    setShowSuggestions(false);

    if (
      highlightedSuggestionIndex >= 0 &&
      highlightedSuggestionIndex < suggestions.length
    ) {
      handleSelectSuggestion(suggestions[highlightedSuggestionIndex]);
      return;
    }

    if (!searchQuery.trim()) return;

    const interpreted = interpretSearchQuery(
      searchQuery,
      isPanIndia ? "" : matchedCity.id
    );
    if (interpreted.type === "bhk") {
      setSelectedBhk(interpreted.bhkLabel);
      setSearchQuery("");
      return;
    }
    if (interpreted.type === "project") {
      router.push(interpreted.destination);
      return;
    }
    if (interpreted.type === "city" && interpreted.city !== matchedCity.id) {
      router.push(interpreted.destination);
      return;
    }
    if (interpreted.type === "developer" && interpreted.slug) {
      router.push(interpreted.destination);
      return;
    }
  };

  const getSuggestionIcon = (type) => {
    switch (type) {
      case "city":
      case "locality":
        return <MapPin className="w-4 h-4 text-[#D29324] shrink-0" />;
      case "developer":
        return <Building2 className="w-4 h-4 text-[#167C80] shrink-0" />;
      case "bhk":
        return <Home className="w-4 h-4 text-[#D29324] shrink-0" />;
      case "project":
      default:
        return <Building className="w-4 h-4 text-gray-500 shrink-0" />;
    }
  };

  const getBadgeStyle = (badge) => {
    switch (badge) {
      case "CITY":
        return "bg-amber-100 text-[#AE7419] border-amber-200";
      case "LOCALITY":
        return "bg-[#FBF1DF] text-[#AE7419] border-[#D29324]/30";
      case "DEVELOPER":
        return "bg-teal-50 text-[#167C80] border-[#167C80]/30";
      case "CONFIG":
        return "bg-purple-50 text-purple-700 border-purple-200";
      case "PROJECT":
      default:
        return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  // Quick Filter Chips State
  const isCompleteCollection =
    categorySlug === "projects" ||
    categorySlug === "all" ||
    categorySlug === "all-projects" ||
    categoryConfig?.statusFilterDefault === "all";

  const initialQuickFilter = isCompleteCollection
    ? "all"
    : categoryConfig?.id === "ready-to-move"
    ? "ready-to-move"
    : categoryConfig?.id === "new-projects"
    ? "new-projects"
    : "all";

  const [activeQuickFilter, setActiveQuickFilter] = useState(initialQuickFilter);

  // Sync activeQuickFilter when categorySlug changes dynamically
  useEffect(() => {
    if (
      categorySlug === "projects" ||
      categorySlug === "all" ||
      categorySlug === "all-projects" ||
      categoryConfig?.statusFilterDefault === "all"
    ) {
      setActiveQuickFilter("all");
    } else if (categorySlug === "new-projects") {
      setActiveQuickFilter("new-projects");
    } else if (categorySlug === "ready-to-move") {
      setActiveQuickFilter("ready-to-move");
    }
  }, [categorySlug, categoryConfig?.statusFilterDefault]);

  // Pagination State (20 per page)
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 20;

  // Floating Back to Top Button state
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Accordion Expand/Collapse States for Sidebar
  const [openAccordions, setOpenAccordions] = useState({
    bedrooms: true,
    budget: true,
    amenities: true,
    possession: true,
  });

  const toggleAccordion = (key) => {
    setOpenAccordions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Interactive UI states
  const [activeImageIndexes, setActiveImageIndexes] = useState({});
  const [openFaq, setOpenFaq] = useState(0);
  const [toastMessage, setToastMessage] = useState("");

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleNextImage = (projId, total, e) => {
    e.stopPropagation();
    setActiveImageIndexes((prev) => ({
      ...prev,
      [projId]: ((prev[projId] || 0) + 1) % total,
    }));
  };

  const handlePrevImage = (projId, total, e) => {
    e.stopPropagation();
    setActiveImageIndexes((prev) => ({
      ...prev,
      [projId]: ((prev[projId] || 0) - 1 + total) % total,
    }));
  };

  const handleResetFilters = () => {
    setActiveQuickFilter("all");
    setSelectedBhk("all");
    setSelectedBudget("all");
    setSelectedAmenity("all");
    setSelectedPossession("all");
    setActiveLocality("");
    setSearchQuery("");
    setSortBy("relevance");
    setCurrentPage(1);
    handleRemoveLocality();
  };

  // Automatically reset to page 1 whenever any filter, search or sort changes
  useEffect(() => {
    setCurrentPage(1);
  }, [
    selectedBhk,
    selectedBudget,
    selectedAmenity,
    selectedPossession,
    activeLocality,
    searchQuery,
    sortBy,
    activeQuickFilter,
    cityId,
    categorySlug,
  ]);

  // Filter Properties Logic
  const filteredProperties = useMemo(() => {
    let list = [...rawProperties];

    // Locality Filter (from activeLocality state)
    if (activeLocality && activeLocality.trim()) {
      list = list.filter((p) =>
        matchLocality(p.locality, p.location, activeLocality)
      );
    }

    // Category preset filters
    if (categoryConfig.developerFilter) {
      const devFn =
        typeof categoryConfig.developerFilter === "function"
          ? categoryConfig.developerFilter
          : (b) => (b || "").toLowerCase().includes(String(categoryConfig.developerFilter).toLowerCase());
      list = list.filter((p) => devFn((p.builder || "").toLowerCase()));
    }
    if (categoryConfig.regionFilter) {
      const regFn =
        typeof categoryConfig.regionFilter === "function"
          ? categoryConfig.regionFilter
          : (loc) => (loc || "").toLowerCase().includes(String(categoryConfig.regionFilter).toLowerCase());
      list = list.filter((p) => regFn((p.location || "").toLowerCase()));
    }

    // Featured Projects filter (from categorySlug featured-projects or ?filter=featured)
    const isFeaturedCategory =
      categoryConfig?.id === "featured-projects" ||
      searchParams?.get("filter") === "featured";
    if (isFeaturedCategory) {
      const gradeABuilders = [
        "godrej",
        "l&t",
        "lodha",
        "prestige",
        "tata",
        "hiranandani",
        "shapoorji",
        "sobha",
        "brigade",
        "runwal",
        "dlf",
        "oberoi",
        "kolte",
        "vtp",
        "vilas javdekar",
        "puravankara",
        "kalpataru",
      ];
      const featuredList = list.filter((p) => {
        if (p.featured || p.exclusive || p.isFeatured || p.tag === "Featured") return true;
        const b = (p.builder || p.developer || "").toLowerCase();
        return gradeABuilders.some((g) => b.includes(g));
      });
      if (featuredList.length > 0) {
        list = featuredList;
      } else {
        list = list.slice(0, 16);
      }
    }

    // Quick filter chips
    if (activeQuickFilter === "new-projects") {
      list = list.filter((p) => {
        const s = (p.status || p.possessionStatus || "").toLowerCase();
        return (
          s.includes("new") ||
          s.includes("launch") ||
          s.includes("under construction") ||
          s.includes("upcoming")
        );
      });
    } else if (activeQuickFilter === "ready-to-move") {
      list = list.filter((p) => {
        const s = (p.status || p.possessionStatus || "").toLowerCase();
        return s.includes("ready") || s.includes("completed");
      });
    } else if (activeQuickFilter === "70l-1cr") {
      list = list.filter(
        (p) =>
          (p.priceNumeric || 0) >= 7000000 &&
          (p.priceNumeric || 0) <= 10000000
      );
    } else if (activeQuickFilter === "possession-1yr") {
      list = list.filter((p) => {
        const pos = (
          p.possessionDate ||
          p.possession ||
          p.possessionStatus ||
          ""
        ).toLowerCase();
        return (
          pos.includes("2024") ||
          pos.includes("2025") ||
          pos.includes("2026") ||
          pos.includes("ready") ||
          pos.includes("immediate")
        );
      });
    }

    // BHK filter
    if (selectedBhk !== "all") {
      const bLower = selectedBhk.toLowerCase();
      if (bLower.includes("4+")) {
        list = list.filter((p) => {
          const ft = (p.flatTypes || p.configuration || "").toLowerCase();
          return (
            ft.includes("4") || ft.includes("5") || ft.includes("penthouse")
          );
        });
      } else {
        const num = bLower.split(" ")[0]; // "1", "2", "3", "4"
        list = list.filter((p) => {
          const ft = (p.flatTypes || p.configuration || "").toLowerCase();
          return (
            ft.includes(`${num} bhk`) ||
            ft.includes(`${num},`) ||
            ft.includes(`${num} &`)
          );
        });
      }
    }

    // Budget range
    if (selectedBudget === "under-40l") {
      list = list.filter((p) => (p.priceNumeric || 0) < 4000000);
    } else if (selectedBudget === "40l-70l") {
      list = list.filter(
        (p) =>
          (p.priceNumeric || 0) >= 4000000 && (p.priceNumeric || 0) <= 7000000
      );
    } else if (selectedBudget === "70l-1cr") {
      list = list.filter(
        (p) =>
          (p.priceNumeric || 0) >= 7000000 && (p.priceNumeric || 0) <= 10000000
      );
    } else if (selectedBudget === "1cr-2cr") {
      list = list.filter(
        (p) =>
          (p.priceNumeric || 0) >= 10000000 &&
          (p.priceNumeric || 0) <= 20000000
      );
    } else if (selectedBudget === "above-2cr") {
      list = list.filter((p) => (p.priceNumeric || 0) > 20000000);
    } else if (selectedBudget === "on-request") {
      list = list.filter(
        (p) =>
          !p.priceNumeric ||
          p.priceNumeric === 0 ||
          (p.price || "").toLowerCase().includes("request")
      );
    }

    // Amenities filter
    if (selectedAmenity !== "all") {
      const aLower = selectedAmenity.toLowerCase();
      list = list.filter((p) => {
        const feats = Array.isArray(p.features)
          ? p.features.map((f) => f.toLowerCase())
          : [];
        const amens = Array.isArray(p.amenities)
          ? p.amenities.map((a) =>
              typeof a === "string" ? a.toLowerCase() : (a.name || "").toLowerCase()
            )
          : [];
        const combined = [...feats, ...amens];
        return combined.some((item) => item.includes(aLower));
      });
    }

    // Possession filter
    if (selectedPossession !== "all") {
      const posLower = selectedPossession.toLowerCase();
      list = list.filter((p) => {
        const statusLower = (
          p.possessionStatus ||
          p.status ||
          ""
        ).toLowerCase();
        return statusLower.includes(posLower);
      });
    }

    // Search input
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const qCompact = q.replace(/[^a-z0-9]/g, "");
      list = list.filter((p) => {
        const nNorm = (p.name || "").toLowerCase();
        const bNorm = (p.builder || "").toLowerCase();
        const lNorm = (p.location || "").toLowerCase();
        const locNorm = (p.locality || "").toLowerCase();
        const nComp = nNorm.replace(/[^a-z0-9]/g, "");
        const bComp = bNorm.replace(/[^a-z0-9]/g, "");
        const lComp = lNorm.replace(/[^a-z0-9]/g, "");
        const locComp = locNorm.replace(/[^a-z0-9]/g, "");
        return (
          nNorm.includes(q) ||
          nComp.includes(qCompact) ||
          bNorm.includes(q) ||
          bComp.includes(qCompact) ||
          lNorm.includes(q) ||
          lComp.includes(qCompact) ||
          locNorm.includes(q) ||
          locComp.includes(qCompact)
        );
      });
    }

    // Sorting
    if (sortBy === "price-low") {
      list.sort((a, b) => (a.priceNumeric || 0) - (b.priceNumeric || 0));
    } else if (sortBy === "price-high") {
      list.sort((a, b) => (b.priceNumeric || 0) - (a.priceNumeric || 0));
    } else if (sortBy === "most-recent") {
      list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }

    return list;
  }, [
    rawProperties,
    categoryConfig.developerFilter,
    categoryConfig.regionFilter,
    categoryConfig.localityFilter,
    activeQuickFilter,
    selectedBhk,
    selectedBudget,
    selectedAmenity,
    selectedPossession,
    activeLocality,
    searchQuery,
    sortBy,
  ]);

  // Dynamic Pagination calculations (20 items per page)
  const totalPages = Math.max(
    1,
    Math.ceil(filteredProperties.length / PAGE_SIZE)
  );
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginatedProperties = filteredProperties.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const cityFaqs = useMemo(() => {
    return categoryConfig.faqs(matchedCity.name);
  }, [categoryConfig, matchedCity.name]);

  const overviewParagraphs = useMemo(() => {
    return categoryConfig.overviewContent(matchedCity.name);
  }, [categoryConfig, matchedCity.name]);

  const hasActiveFilters =
    activeQuickFilter !== "all" ||
    selectedBhk !== "all" ||
    selectedBudget !== "all" ||
    selectedAmenity !== "all" ||
    selectedPossession !== "all" ||
    searchQuery.trim() !== "";

  // Amenity options with luxury icons matching Screenshot 2
  const amenityOptions = [
    { name: "Parking", icon: <Car className="w-3.5 h-3.5 text-[#D29324]" /> },
    { name: "Swimming Pool", icon: <Waves className="w-3.5 h-3.5 text-[#D29324]" /> },
    { name: "Lift", icon: <ArrowUpDown className="w-3.5 h-3.5 text-[#D29324]" /> },
    { name: "Gym", icon: <Dumbbell className="w-3.5 h-3.5 text-[#D29324]" /> },
    { name: "Clubhouse", icon: <Building className="w-3.5 h-3.5 text-[#D29324]" /> },
    { name: "Security", icon: <ShieldCheck className="w-3.5 h-3.5 text-[#D29324]" /> },
    { name: "Gated Community", icon: <ShieldCheck className="w-3.5 h-3.5 text-[#D29324]" /> },
    { name: "Gas Pipeline", icon: <Flame className="w-3.5 h-3.5 text-[#D29324]" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5F0] text-[#101828] selection:bg-[#D29324] selection:text-white">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#101828] text-white px-5 py-3 rounded-2xl shadow-2xl border border-[#D29324]/30 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in duration-300">
          <CheckCircle2 className="w-4 h-4 text-[#D29324]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Global Header */}
      <Header
        selectedCity={matchedCity.id}
        onOpenCityModal={() => setIsCityModalOpen(true)}
        onOpenAiModal={() => setIsAiModalOpen(true)}
      />

      {/* 2. Sticky Sub-Search Navigation Bar */}
      <div className="bg-white border-b border-[#E8E3DA] sticky top-[70px] z-30 shadow-2xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-3">
          {/* City Selector Pill */}
          <button
            type="button"
            onClick={() => setIsCityModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:border-[#D29324]/50 bg-white text-xs font-bold text-[#101828] transition-colors shrink-0 cursor-pointer shadow-2xs"
          >
            <MapPin className="w-3.5 h-3.5 text-[#D29324]" />
            <span>{matchedCity.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>

          {/* Search Input Container with Removable Locality Chip */}
          <div
            ref={searchContainerRef}
            className="relative flex-1 max-w-xl flex items-center gap-2 px-3 py-1.5 rounded-xl border border-gray-200 bg-white focus-within:border-[#D29324] shadow-2xs transition-colors"
          >
            <Search className="w-4 h-4 text-gray-400 shrink-0" />

            {/* Removable Locality Search Chip matching Screenshot 2 */}
            {activeLocality && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#EA580C] bg-[#FFF7ED] text-[#101828] text-xs font-semibold shrink-0 shadow-2xs animate-in fade-in duration-200">
                <span className="max-w-[110px] sm:max-w-[160px] truncate" title={activeLocality}>
                  {activeLocality}
                </span>
                <button
                  type="button"
                  onClick={handleRemoveLocality}
                  className="w-3.5 h-3.5 rounded-full bg-[#FFEDD5] hover:bg-[#FED7AA] text-[#EA580C] flex items-center justify-center transition-colors cursor-pointer"
                  title="Remove locality filter"
                  aria-label="Remove locality filter"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            )}

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => {
                warmUpSearchIndex();
                setShowSuggestions(true);
              }}
              onKeyDown={handleSubSearchKeyDown}
              placeholder="Enter Locality, Property or Developer"
              className="flex-1 min-w-[120px] bg-transparent text-xs text-[#101828] placeholder-gray-400 focus:outline-hidden py-1"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setShowSuggestions(false);
                }}
                className="text-gray-400 hover:text-gray-600 text-sm cursor-pointer shrink-0"
              >
                &times;
              </button>
            )}

            {/* Suggestions Dropdown */}
            {showSuggestions && searchQuery.trim().length > 0 && (
              <div
                role="listbox"
                aria-label="Search suggestions"
                className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-200 p-2 z-50 ring-1 ring-black/5 max-h-[380px] overflow-y-auto no-scrollbar space-y-1"
              >
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-gray-100 mb-1 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <span>
                    {isPanIndia
                      ? "Pan-India Suggestions"
                      : `Suggestions in ${matchedCity.name}`}
                  </span>
                  <span className="text-[10px] lowercase font-normal text-gray-400">
                    {suggestions.length}{" "}
                    {suggestions.length === 1 ? "match" : "matches"}
                  </span>
                </div>

                {suggestions.length > 0 ? (
                  suggestions.map((item, idx) => {
                    const isHighlighted = highlightedSuggestionIndex === idx;
                    return (
                      <button
                        key={item.id || `${item.type}-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isHighlighted}
                        onMouseEnter={() => setHighlightedSuggestionIndex(idx)}
                        onClick={() => handleSelectSuggestion(item)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer border ${
                          isHighlighted
                            ? "bg-[#FAF8F4] text-gray-900 border-[#D29324]/40 shadow-xs"
                            : "border-transparent hover:bg-[#FAF8F4] text-gray-800"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="p-1.5 rounded-lg bg-gray-50 border border-gray-100 shrink-0">
                            {getSuggestionIcon(item.type)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-gray-900 truncate text-[13px]">
                                {item.title}
                              </span>
                              <span
                                className={`text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md border shrink-0 ${getBadgeStyle(
                                  item.badge
                                )}`}
                              >
                                {item.badge}
                              </span>
                            </div>
                            <div className="text-gray-500 text-[11px] truncate mt-0.5 font-normal">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>

                        {item.price && (
                          <div className="shrink-0 text-right ml-2">
                            <span className="font-bold text-[#AE7419] text-xs">
                              ₹{item.price}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="px-4 py-6 text-center">
                    <div className="text-xs font-semibold text-gray-700">
                      No matching properties found
                      {!isPanIndia ? ` in ${matchedCity.name}` : ""}
                    </div>
                    <div className="text-[11px] text-gray-400 mt-1">
                      Try searching for another locality, developer, project
                      name, or BHK configuration.
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Commute Search Button */}
          <button
            type="button"
            onClick={() => showToast("Commute search will be available soon!")}
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:border-[#D29324]/50 bg-white text-xs font-semibold text-gray-700 transition-colors shrink-0 cursor-pointer shadow-2xs"
          >
            <span className="text-sm">🚗</span>
            <span>Commute Search</span>
          </button>

          {/* Mobile Filter Toggle */}
          <button
            type="button"
            onClick={() => setShowMobileFilterDrawer(true)}
            className="inline-flex lg:hidden items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 shrink-0 cursor-pointer shadow-2xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#D29324]" />
            <span>Filters</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-[#D29324] animate-pulse" />
            )}
          </button>
        </div>
      </div>

      {/* 3. Main Content Container */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-8 w-full flex-1 space-y-3 sm:space-y-3.5">
        {/* Full-Width Premium City Banner (Compact ~150–155px Desktop Height) */}
        <CityListingBanner
          city={cityData || matchedCity}
          categoryConfig={categoryConfig}
          locality={activeLocality}
        />

        {/* Results Toolbar: Dynamic Project Count + Quick Filters + View Mode & Sort Dropdown */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 pt-1 pb-1">
          {/* Mobile/Tablet Row 1 & Desktop Left Wrapper: Result Count */}
          <div className="flex items-center justify-between gap-3 w-full lg:w-auto">
            <div className="text-xs sm:text-sm font-semibold text-[#64748B] shrink-0 flex items-center flex-wrap gap-2">
              <span>
                Showing{" "}
                <span className="font-bold text-[#101828]">
                  {filteredProperties.length > 0 ? startIndex + 1 : 0}–
                  {Math.min(startIndex + PAGE_SIZE, filteredProperties.length)}
                </span>{" "}
                of{" "}
                <span className="font-bold text-[#101828]">
                  {filteredProperties.length}
                </span>{" "}
                properties{activeLocality ? ` in ${activeLocality}` : ""}
              </span>
            </div>

            {/* View Mode & Sort Controls on Mobile (< lg) */}
            <div className="flex lg:hidden items-center gap-2">
              {/* View Mode Toggle Controls */}
              <div className="flex items-center bg-white rounded-xl border border-gray-200 p-0.5 shadow-2xs h-[38px]">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-[#D29324] text-white shadow-xs"
                      : "text-gray-400 hover:text-gray-700"
                  }`}
                  aria-label="Grid view (2 cards per row)"
                  title="Grid view (2 cards per row)"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === "list"
                      ? "bg-[#D29324] text-white shadow-xs"
                      : "text-gray-400 hover:text-gray-700"
                  }`}
                  aria-label="List view (1 wide card per row)"
                  title="List view (1 wide card per row)"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Sorting Dropdown */}
              <div className="relative inline-flex items-center">
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 h-[38px] rounded-xl border border-gray-200 bg-white hover:border-gray-300 transition-colors shadow-2xs">
                  <ArrowUpDown className="w-3 h-3 text-[#D29324]" />
                  <select
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="bg-transparent text-[11.5px] font-semibold text-[#101828] focus:outline-hidden cursor-pointer pr-0.5"
                  >
                    <option value="relevance">Relevance</option>
                    <option value="most-recent">Most Recent</option>
                    <option value="price-low">Price: Low to High</option>
                    <option value="price-high">Price: High to Low</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Filter Buttons: Centered/Adjacent on Desktop, Horizontal Scroll on Mobile */}
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1">
            {QUICK_FILTER_BUTTONS.map((chip) => {
              const isActive = activeQuickFilter === chip.id;
              const IconComponent = chip.icon;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setActiveQuickFilter(isActive ? "all" : chip.id);
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 h-[40px] sm:h-[42px] min-h-[40px] sm:min-h-[42px] rounded-full text-[13.5px] sm:text-[14px] leading-none shrink-0 transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "bg-[#101828] text-white border border-[#D29324] font-bold shadow-xs scale-102"
                      : "bg-white text-[#101828] border border-[#E2D8CC] hover:border-[#D29324]/80 hover:bg-[#FFFDF9] font-medium shadow-2xs"
                  }`}
                >
                  <IconComponent
                    className={`w-4 h-4 shrink-0 ${
                      chip.id === "new-projects"
                        ? "fill-[#D29324] text-[#D29324]"
                        : "text-[#D29324]"
                    }`}
                  />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          {/* Desktop View Mode & Sort Controls (>= lg) */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            {/* View Mode Toggle Controls */}
            <div className="flex items-center bg-white rounded-xl border border-gray-200 p-0.5 shadow-2xs h-[40px] sm:h-[42px]">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`p-1.5 h-full rounded-lg transition-all cursor-pointer flex items-center justify-center ${
                  viewMode === "grid"
                    ? "bg-[#D29324] text-white shadow-xs"
                    : "text-gray-400 hover:text-gray-700"
                }`}
                aria-label="Grid view (2 cards per row)"
                title="Grid view (2 cards per row)"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`p-1.5 h-full rounded-lg transition-all cursor-pointer flex items-center justify-center ${
                  viewMode === "list"
                    ? "bg-[#D29324] text-white shadow-xs"
                    : "text-gray-400 hover:text-gray-700"
                }`}
                aria-label="List view (1 wide card per row)"
                title="List view (1 wide card per row)"
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {/* Sorting Dropdown */}
            <div className="relative inline-flex items-center">
              <div className="flex items-center gap-1.5 px-3 h-[40px] sm:h-[42px] rounded-xl border border-gray-200 bg-white hover:border-gray-300 transition-colors shadow-2xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#D29324]" />
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="bg-transparent text-xs font-semibold text-[#101828] focus:outline-hidden cursor-pointer pr-1"
                >
                  <option value="relevance">Relevance</option>
                  <option value="most-recent">Most Recent</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 4. MAIN LAYOUT: Left Listings (~75%) + Right Sticky Sidebar (~25%)       */}
        {/* ========================================================================= */}
        <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-8 xl:gap-9 pt-1">
          {/* ======================================================================= */}
          {/* LEFT: Property Listings (approx 75% width on desktop)                  */}
          {/* ======================================================================= */}
          <main className="flex-1 min-w-0 w-full lg:w-[73%] xl:w-[75%] space-y-5">
            {filteredProperties.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-gray-200 shadow-xs space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#FAF8F4] text-[#D29324] flex items-center justify-center mx-auto">
                  <Filter className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-gray-800">
                  No projects match your current filter selection
                </h3>
                <p className="text-xs text-gray-500 max-w-sm mx-auto">
                  Try clearing some bedroom, budget or quick filters to explore
                  other luxury developments in {matchedCity.name}.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-5 py-2 rounded-xl bg-[#D29324] text-white text-xs font-bold hover:bg-[#b87e1a] transition-all cursor-pointer shadow-md"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              /* Grid View (2 per row on wide screens) vs List View (1 wide card per row) */
              <div
                className={`grid gap-5 ${
                  viewMode === "grid"
                    ? "grid-cols-1 md:grid-cols-2"
                    : "grid-cols-1"
                }`}
              >
                {paginatedProperties.map((project, idx) => {
                  return (
                    <PropertyListingCard
                      key={project.id || idx}
                      project={project}
                      activeIdx={activeImageIndexes[project.id] || 0}
                      onPrevImage={handlePrevImage}
                      onNextImage={handleNextImage}
                      onInquiry={setInquiryProject}
                      viewMode={viewMode}
                    />
                  );
                })}
              </div>
            )}

            {/* Centered Pagination: [ < ] [ 1 ] [ 2 ] [ 3 ] [ ... ] [ 34 ] [ > ] */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-8 pb-4">
                {/* Previous Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (currentPage > 1) {
                      setCurrentPage((p) => p - 1);
                      window.scrollTo({ top: 120, behavior: "smooth" });
                    }
                  }}
                  disabled={currentPage === 1}
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    currentPage === 1
                      ? "border-gray-200 text-gray-300 cursor-not-allowed"
                      : "border-gray-200 text-gray-600 hover:border-gray-400 hover:text-gray-900 bg-white shadow-2xs"
                  }`}
                  aria-label="Previous Page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {/* Numbered Page Buttons & Ellipsis */}
                {getPageNumbers(currentPage, totalPages).map((item, idx) => {
                  if (item === "...") {
                    return (
                      <span
                        key={`ellipsis-${idx}`}
                        className="w-9 h-9 flex items-center justify-center text-gray-400 text-xs font-semibold select-none"
                      >
                        ...
                      </span>
                    );
                  }

                  const pageNum = Number(item);
                  const isActive = currentPage === pageNum;

                  return (
                    <button
                      key={`page-${pageNum}`}
                      type="button"
                      onClick={() => {
                        setCurrentPage(pageNum);
                        window.scrollTo({ top: 120, behavior: "smooth" });
                      }}
                      className={`w-9 h-9 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        isActive
                          ? "border-2 border-[#D29324] text-[#D29324] bg-white shadow-2xs font-bold"
                          : "border border-gray-200 text-gray-700 bg-white hover:border-gray-400 shadow-2xs"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                {/* Next Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (currentPage < totalPages) {
                      setCurrentPage((p) => p + 1);
                      window.scrollTo({ top: 120, behavior: "smooth" });
                    }
                  }}
                  disabled={currentPage === totalPages}
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    currentPage === totalPages
                      ? "border-gray-200 text-gray-300 cursor-not-allowed"
                      : "border-gray-200 text-gray-600 hover:border-gray-400 hover:text-gray-900 bg-white shadow-2xs"
                  }`}
                  aria-label="Next Page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </main>

          {/* ======================================================================= */}
          {/* RIGHT: Premium Filter Sidebar with Navy Header & Ivory Body            */}
          {/* ======================================================================= */}
          <aside
            className={`w-full lg:w-76 xl:w-80 shrink-0 bg-[#FFFCF7] rounded-2xl border border-[#E2D3B9] shadow-md shadow-amber-950/5 overflow-hidden flex flex-col ${
              showMobileFilterDrawer
                ? "fixed inset-y-0 right-0 z-50 w-80 max-w-[90vw] block shadow-2xl"
                : "hidden lg:flex sticky top-[138px] self-start max-h-[calc(100vh-150px)]"
            }`}
          >
            {/* 1. Dedicated Premium Navy Filter Header */}
            <div className="bg-[#101828] text-white px-4 sm:px-5 py-3.5 flex items-center justify-between shrink-0 border-b border-[#D29324]/30">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#D29324]" />
                <h3 className="text-[15px] sm:text-base font-bold text-white tracking-tight">
                  Filter Properties
                </h3>
              </div>
              <div className="flex items-center gap-2.5">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-xs font-semibold text-[#E6B75B] hover:text-[#FFE4A0] transition-colors cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
                {showMobileFilterDrawer && (
                  <button
                    type="button"
                    onClick={() => setShowMobileFilterDrawer(false)}
                    className="p-1 rounded-lg text-white/70 hover:text-white cursor-pointer lg:hidden"
                    aria-label="Close filters"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>

            {/* 2. Scrollable Filter Body (Warm Ivory #FFFCF7) */}
            <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 bg-[#FFFCF7]">
              {/* Saved Properties Box with Warmer Golden Tint #F5EBDD */}
              <div className="bg-[#F5EBDD] rounded-xl border border-[#E5D4B7] p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#101828]">
                    <Bookmark className="w-3.5 h-3.5 text-[#D29324]" />
                    <span>Saved Properties</span>
                  </div>
                  <Link
                    href="/saved-properties"
                    className="text-[10px] font-bold text-[#A87518] bg-[#EFE0C3] hover:bg-[#E5D4B7] px-2 py-0.5 rounded-full transition-colors cursor-pointer"
                  >
                    {savedCount > 0 ? `${savedCount} Saved` : "0 Saved"}
                  </Link>
                </div>
                {savedCount === 0 ? (
                  <p className="text-[11px] text-[#64748B] leading-snug">
                    You don&apos;t have any saved properties or projects, click on{" "}
                    <Heart className="w-3 h-3 inline-block text-rose-500 fill-current" />{" "}
                    to save
                  </p>
                ) : (
                  <p className="text-[11px] text-[#64748B] leading-snug">
                    <Link
                      href="/saved-properties"
                      className="hover:text-[#9A6817] hover:underline transition-colors block"
                    >
                      {savedCount === 1
                        ? "You have 1 saved property."
                        : `You have ${savedCount} saved properties.`}
                    </Link>
                  </p>
                )}
              </div>

              {/* Active Filters Section */}
              {hasActiveFilters && (
                <div className="pt-0.5">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                      Active Filters
                    </h4>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="text-xs font-semibold text-[#9A6817] hover:text-[#D29324] transition-colors cursor-pointer"
                    >
                      Clear All
                    </button>
                  </div>

                  {/* Active Filter Chips with Warm Gold Palette */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {activeQuickFilter !== "all" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#D29324] bg-[#F8EBD3] text-[#9A6817] text-xs font-semibold">
                        <span>
                          {activeQuickFilter === "new-projects"
                            ? "New Projects"
                            : activeQuickFilter === "ready-to-move"
                            ? "Ready to Move"
                            : activeQuickFilter === "70l-1cr"
                            ? "70 L – 1 Cr"
                            : "Possession in 1 Year"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveQuickFilter("all")}
                          className="hover:text-black transition-colors cursor-pointer text-xs"
                        >
                          &times;
                        </button>
                      </span>
                    )}

                    {selectedBhk !== "all" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#D29324] bg-[#F8EBD3] text-[#9A6817] text-xs font-semibold">
                        <span>{selectedBhk}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedBhk("all")}
                          className="hover:text-black transition-colors cursor-pointer text-xs"
                        >
                          &times;
                        </button>
                      </span>
                    )}

                    {selectedBudget !== "all" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#D29324] bg-[#F8EBD3] text-[#9A6817] text-xs font-semibold">
                        <span>
                          {selectedBudget.replace(/-/g, " ").toUpperCase()}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedBudget("all")}
                          className="hover:text-black transition-colors cursor-pointer text-xs"
                        >
                          &times;
                        </button>
                      </span>
                    )}

                    {selectedAmenity !== "all" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#D29324] bg-[#F8EBD3] text-[#9A6817] text-xs font-semibold">
                        <span>{selectedAmenity}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedAmenity("all")}
                          className="hover:text-black transition-colors cursor-pointer text-xs"
                        >
                          &times;
                        </button>
                      </span>
                    )}

                    {selectedPossession !== "all" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#D29324] bg-[#F8EBD3] text-[#9A6817] text-xs font-semibold">
                        <span>{selectedPossession}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedPossession("all")}
                          className="hover:text-black transition-colors cursor-pointer text-xs"
                        >
                          &times;
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Accordion: Number of Bedrooms */}
              <div className="pt-3 border-t border-[#E8DFD0]">
                <button
                  type="button"
                  onClick={() => toggleAccordion("bedrooms")}
                  className="w-full flex items-center justify-between text-xs font-bold text-[#101828] cursor-pointer mb-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <Home className="w-3.5 h-3.5 text-[#D29324]" />
                    <span>No. of Bedrooms</span>
                  </div>
                  {openAccordions.bedrooms ? (
                    <ChevronUp className="w-4 h-4 text-gray-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  )}
                </button>

                {openAccordions.bedrooms && (
                  <div className="flex flex-wrap gap-1.5 animate-in fade-in duration-200">
                    {["1 BHK", "2 BHK", "3 BHK", "4 BHK", "4+ BHK"].map((bhk) => {
                      const isSelected = selectedBhk === bhk;
                      return (
                        <button
                          key={bhk}
                          type="button"
                          onClick={() =>
                            setSelectedBhk(isSelected ? "all" : bhk)
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? "bg-[#F8EBD3] border-2 border-[#D29324] text-[#9A6817] shadow-2xs font-bold"
                              : "bg-white border border-[#E3D9C9] text-[#101828] hover:border-[#D29324]/60 hover:bg-[#FFF9EE] font-medium"
                          }`}
                        >
                          {bhk}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 4. Accordion: Budget */}
              <div className="pt-3 border-t border-[#E8DFD0]">
                <button
                  type="button"
                  onClick={() => toggleAccordion("budget")}
                  className="w-full flex items-center justify-between text-xs font-bold text-[#101828] cursor-pointer mb-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-[#D29324]" />
                    <span>Budget</span>
                  </div>
                  {openAccordions.budget ? (
                    <ChevronUp className="w-4 h-4 text-gray-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  )}
                </button>

                {openAccordions.budget && (
                  <div className="flex flex-wrap gap-1.5 animate-in fade-in duration-200">
                    {[
                      { id: "under-40l", label: "Under 40 L" },
                      { id: "40l-70l", label: "40 L – 70 L" },
                      { id: "70l-1cr", label: "70 L – 1 Cr" },
                      { id: "1cr-2cr", label: "1 Cr – 2 Cr" },
                      { id: "above-2cr", label: "Above 2 Cr" },
                      { id: "on-request", label: "On Request" },
                    ].map((item) => {
                      const isSelected = selectedBudget === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setSelectedBudget(isSelected ? "all" : item.id)
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? "bg-[#F8EBD3] border-2 border-[#D29324] text-[#9A6817] shadow-2xs font-bold"
                              : "bg-white border border-[#E3D9C9] text-[#101828] hover:border-[#D29324]/60 hover:bg-[#FFF9EE] font-medium"
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 5. Accordion: Amenities (with Icons) */}
              <div className="pt-3 border-t border-[#E8DFD0]">
                <button
                  type="button"
                  onClick={() => toggleAccordion("amenities")}
                  className="w-full flex items-center justify-between text-xs font-bold text-[#101828] cursor-pointer mb-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#D29324]" />
                    <span>Amenities</span>
                  </div>
                  {openAccordions.amenities ? (
                    <ChevronUp className="w-4 h-4 text-gray-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  )}
                </button>

                {openAccordions.amenities && (
                  <div className="flex flex-wrap gap-1.5 animate-in fade-in duration-200">
                    {amenityOptions.map((item) => {
                      const isSelected = selectedAmenity === item.name;
                      return (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() =>
                            setSelectedAmenity(isSelected ? "all" : item.name)
                          }
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? "bg-[#F8EBD3] border-2 border-[#D29324] text-[#9A6817] shadow-2xs font-bold"
                              : "bg-white border border-[#E3D9C9] text-[#101828] hover:border-[#D29324]/60 hover:bg-[#FFF9EE] font-medium"
                          }`}
                        >
                          {item.icon}
                          <span>{item.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 6. Accordion: Possession */}
              <div className="pt-3 border-t border-[#E8DFD0]">
                <button
                  type="button"
                  onClick={() => toggleAccordion("possession")}
                  className="w-full flex items-center justify-between text-xs font-bold text-[#101828] cursor-pointer mb-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#D29324]" />
                    <span>Possession</span>
                  </div>
                  {openAccordions.possession ? (
                    <ChevronUp className="w-4 h-4 text-gray-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  )}
                </button>

                {openAccordions.possession && (
                  <div className="flex flex-wrap gap-1.5 animate-in fade-in duration-200">
                    {[
                      "Ready to Move",
                      "Within 1 Year",
                      "Within 2 Years",
                      "2+ Years",
                    ].map((pos) => {
                      const isSelected = selectedPossession === pos;
                      return (
                        <button
                          key={pos}
                          type="button"
                          onClick={() =>
                            setSelectedPossession(isSelected ? "all" : pos)
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? "bg-[#F8EBD3] border-2 border-[#D29324] text-[#9A6817] shadow-2xs font-bold"
                              : "bg-white border border-[#E3D9C9] text-[#101828] hover:border-[#D29324]/60 hover:bg-[#FFF9EE] font-medium"
                          }`}
                        >
                          {pos}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Drawer Backdrop */}
      {showMobileFilterDrawer && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-xs"
          onClick={() => setShowMobileFilterDrawer(false)}
        />
      )}

      {/* 5. Pre-Footer Locality Links matching Screenshot 2 */}
      <PropertiesForSalePreFooter cityId={matchedCity.id} />

      {/* 6. In-Depth Category Guide / Overview & FAQs */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        {/* Knowledge Base */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200/80 space-y-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#AE7419] bg-[#FBF1DF] px-2.5 py-0.5 rounded-full inline-block">
            Buyer&apos;s Knowledge Base
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#101828]">
            {categoryConfig.overviewTitle(matchedCity.name)}
          </h2>
          <div className="space-y-3 text-xs sm:text-sm text-[#64748B] leading-relaxed">
            {overviewParagraphs.map((para, pIdx) => (
              <p key={pIdx}>{para}</p>
            ))}
          </div>
        </div>

        {/* FAQs Accordion */}
        {cityFaqs && cityFaqs.length > 0 && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200/80 space-y-6 shadow-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#AE7419] bg-[#FBF1DF] px-2.5 py-0.5 rounded-full inline-block mb-1">
                Got Questions?
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-[#101828] flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-[#D29324]" />
                <span>
                  Frequently Asked Questions about {categoryConfig.label} in{" "}
                  {matchedCity.name}
                </span>
              </h3>
            </div>

            <div className="space-y-3">
              {cityFaqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={idx}
                    className="border border-[#E8E3DA] rounded-2xl overflow-hidden transition-all bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="w-full p-4 text-left font-bold text-xs sm:text-sm text-[#101828] flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#D29324] transition-transform duration-200 shrink-0 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="p-4 text-xs text-[#64748B] leading-relaxed border-t border-[#E8E3DA] bg-[#FAF8F4]/40">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Floating Persistent Compare Tray */}
      <CompareTray />

      {/* Floating Back to Top Button matching Screenshot 2 */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-8 right-8 z-50 w-11 h-11 rounded-full bg-white border border-gray-200 shadow-xl flex items-center justify-center text-[#D29324] hover:text-[#b87e1a] hover:shadow-2xl hover:scale-105 transition-all cursor-pointer group"
          aria-label="Back to top"
          title="Back to top"
        >
          <ChevronUp className="w-5 h-5 stroke-[2.5] group-hover:-translate-y-0.5 transition-transform" />
        </button>
      )}

      {/* Global Footer */}
      <Footer />

      {/* Modals */}
      <ProjectInquiryModal
        isOpen={!!inquiryProject}
        onClose={() => setInquiryProject(null)}
        project={inquiryProject}
      />

      <CitySelectorModal
        isOpen={isCityModalOpen}
        onClose={() => setIsCityModalOpen(false)}
        selectedCity={matchedCity.id}
        onSelectCity={(newCityId) => {
          setIsCityModalOpen(false);
          router.push(`/${newCityId}/buy/real-estate-${newCityId}`);
        }}
      />

      <AuraAiModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onSelectProject={(proj) => setInquiryProject(proj)}
      />
    </div>
  );
}
