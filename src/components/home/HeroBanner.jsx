"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Sparkles,
  ChevronDown,
  LocateFixed,
  SlidersHorizontal,
  Train,
  Car,
  MapPin,
  Check,
  Building,
  Building2,
  Home
} from "lucide-react";
import { CITIES } from "@/data/cities";
import { getSearchSuggestions, interpretSearchQuery, warmUpSearchIndex } from "@/data/searchIndex";

export default function HeroBanner({
  selectedCity,
  isCityPage = false,
  onSelectCity,
  onOpenCityModal,
  onOpenAiModal,
  onOpenCommuteModal,
  onSearch
}) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeTab, setActiveTab] = useState("ai");

  // Autocomplete Suggestions State
  const [highlightedSuggestionIndex, setHighlightedSuggestionIndex] = useState(-1);
  const searchContainerRef = useRef(null);

  // City Dropdown state
  const [isCityDropdownOpen, setIsCityDropdownOpen] = useState(false);
  const [citySearchQuery, setCitySearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const cityDropdownRef = useRef(null);
  const cityInputRef = useRef(null);

  // Close dropdowns on click or touch outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (cityDropdownRef.current && !cityDropdownRef.current.contains(event.target)) {
        setIsCityDropdownOpen(false);
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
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

  // Reset highlighted suggestion index when query or city changes
  useEffect(() => {
    setHighlightedSuggestionIndex(-1);
  }, [searchInput, selectedCity]);

  const currentCityObj =
    CITIES.find((c) => c.id.toLowerCase() === (selectedCity || "").toLowerCase()) || {
      name: "Mumbai",
      id: "mumbai"
    };

  // Filter cities for the dropdown
  const filteredDropdownCities = useMemo(() => {
    if (!citySearchQuery.trim()) return CITIES;
    const q = citySearchQuery.toLowerCase().trim();
    return CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.state && c.state.toLowerCase().includes(q))
    );
  }, [citySearchQuery]);

  const popularCities = useMemo(() => CITIES.filter((c) => c.popular), []);

  const handleCitySelect = (cityId) => {
    setIsCityDropdownOpen(false);
    setCitySearchQuery("");
    setHighlightedIndex(-1);
    setShowSuggestions(false);
    setHighlightedSuggestionIndex(-1);
    if (onSelectCity) {
      onSelectCity(cityId);
    } else {
      router.push(`/${cityId}`);
    }
  };

  const handleKeyDown = (e) => {
    if (!isCityDropdownOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setIsCityDropdownOpen(true);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setIsCityDropdownOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredDropdownCities.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredDropdownCities.length) % filteredDropdownCities.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < filteredDropdownCities.length) {
        handleCitySelect(filteredDropdownCities[highlightedIndex].id);
      } else if (filteredDropdownCities.length > 0) {
        handleCitySelect(filteredDropdownCities[0].id);
      }
    }
  };

  // Smart real-time search suggestions across cities/localities/developers/configs/projects
  const suggestions = useMemo(() => {
    return getSearchSuggestions(searchInput, selectedCity, 8);
  }, [searchInput, selectedCity]);

  const handleSelectSuggestion = (item) => {
    setShowSuggestions(false);
    setHighlightedSuggestionIndex(-1);
    if (!item) return;

    setSearchInput(item.title);

    if (item.destination) {
      router.push(item.destination);
    } else if (item.type === "city") {
      router.push(`/${item.city}`);
    } else if (item.type === "project") {
      router.push(`/projects/${item.slug || item.id}`);
    } else if (item.type === "locality") {
      router.push(`/${item.city}`);
    } else if (item.type === "developer") {
      router.push(`/developers/${item.slug || item.id}`);
    } else if (item.type === "bhk") {
      router.push(`/${item.city}`);
    }
  };

  // Keyboard navigation for search suggestions
  const handleSearchKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === "Enter") {
        handleSearchSubmit(e);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedSuggestionIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedSuggestionIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedSuggestionIndex >= 0 && highlightedSuggestionIndex < suggestions.length) {
        handleSelectSuggestion(suggestions[highlightedSuggestionIndex]);
      } else {
        handleSearchSubmit(e);
      }
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
      setHighlightedSuggestionIndex(-1);
    }
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    setShowSuggestions(false);
    setHighlightedSuggestionIndex(-1);

    const query = searchInput.trim();
    if (!query) {
      const targetCity = selectedCity && selectedCity !== "all" ? selectedCity : "mumbai";
      router.push(`/${targetCity}`);
      return;
    }

    if (onSearch) {
      onSearch(query);
      return;
    }

    const interpretation = interpretSearchQuery(query, selectedCity);
    if (interpretation.destination) {
      router.push(interpretation.destination);
    } else {
      const targetCity = selectedCity && selectedCity !== "all" ? selectedCity : "mumbai";
      router.push(`/${targetCity}?q=${encodeURIComponent(query)}`);
    }
  };

  const getSuggestionIcon = (type) => {
    switch (type) {
      case "city":
        return <MapPin className="w-4 h-4 text-[#D29324] shrink-0" />;
      case "locality":
        return <MapPin className="w-4 h-4 text-[#D29324] shrink-0" />;
      case "developer":
        return <Building2 className="w-4 h-4 text-[#1FB2C4] shrink-0" />;
      case "bhk":
        return <Home className="w-4 h-4 text-[#D29324] shrink-0" />;
      case "project":
      default:
        return <Building className="w-4 h-4 text-white/70 shrink-0" />;
    }
  };

  const getBadgeStyle = (badge) => {
    switch (badge) {
      case "CITY":
        return "bg-[#D29324]/20 text-[#FFE4A0] border-[#D29324]/40";
      case "LOCALITY":
        return "bg-[#D29324]/20 text-[#FFE4A0] border-[#D29324]/40";
      case "DEVELOPER":
        return "bg-[#114B5F]/80 text-[#54E2F2] border-[#1FB2C4]/40";
      case "CONFIG":
        return "bg-purple-900/60 text-purple-200 border-purple-500/40";
      case "PROJECT":
      default:
        return "bg-white/10 text-white/80 border-white/20";
    }
  };

  return (
    <section
      className="relative w-full overflow-hidden sm:overflow-visible bg-[#091120] bg-cover bg-center bg-no-repeat pt-8 pb-10 sm:pt-11 sm:pb-13 min-h-[440px] sm:min-h-[480px] lg:min-h-[500px] flex flex-col justify-center transition-all duration-300"
      style={{
        backgroundImage: "url('/images/Twilight%20Luxury%20Villa%20by%20the%20Sea.png')",
      }}
    >
      {/* Scoped Keyframes for Continuous Smooth Magnifying Glass Pulse Animation */}
      <style>{`
        @keyframes searchIconPulse {
          0%, 100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.2);
          }
        }
        .animate-search-pulse {
          animation: searchIconPulse 2s ease-in-out infinite;
          transform-origin: center;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-search-pulse {
            animation: none !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* Subtle gentle gradient overlay: leaves the seaside villa & infinity pool crisp and clear while guaranteeing text contrast */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent via-40% to-black/55 pointer-events-none" />

      <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 w-full z-10 flex flex-col justify-center">
        {/* Top Centered Headline & Subtitle */}
        <div className="text-center max-w-5xl mx-auto space-y-2.5 sm:space-y-3 mb-5 sm:mb-6 pt-1">
          {/* Main Headline: Single Line on Desktop */}
          <h1 className="text-xl sm:text-3xl lg:text-[37px] xl:text-[40px] font-extrabold text-white tracking-tight flex items-center justify-center flex-wrap lg:flex-nowrap gap-2 sm:gap-2.5 drop-shadow-lg leading-tight animate-hero-fade-up">
            <span className="whitespace-nowrap">Find Your</span>
            {/* Outlined Champagne-Gold Magnifying Glass Icon with Smooth Scale Pulse (No circle/border) */}
            <span className="inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 mx-0.5 sm:mx-1 shrink-0 select-none align-middle pointer-events-none" aria-hidden="true">
              <Search className="w-5 h-5 sm:w-6 sm:h-6 lg:w-[25px] lg:h-[25px] text-[#F5D99B] stroke-[2.2] animate-search-pulse" />
            </span>
            <span className="text-[#E6B75B] font-black drop-shadow-sm whitespace-nowrap">
              Dream Home
            </span>
            <span className="whitespace-nowrap">on AuraLiving</span>
          </h1>

          {/* Supporting Statement: Translucent Glass Pill */}
          <div className="flex items-center justify-center animate-hero-fade-up [animation-delay:150ms]">
            <div className="inline-flex items-center justify-center flex-wrap gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 shadow-sm text-xs sm:text-[13px] text-white/95">
              <span className="font-normal text-white/80">Over</span>
              <span className="font-bold text-white px-2 py-0.5 rounded-md bg-white/15 border border-white/25">
                40K+
              </span>
              <span className="font-normal text-white/80">properties worth</span>
              <span className="font-bold text-[#FFE4A0] px-2 py-0.5 rounded-md bg-[#D29324]/30 border border-[#D29324]/50">
                3 Billion Dollars
              </span>
              <span className="font-normal text-white/80">sold with</span>
              <span className="font-bold text-white px-2 py-0.5 rounded-md bg-white/15 border border-white/25">
                0% brokerage!
              </span>
            </div>
          </div>
        </div>

        {/* Floating Dark Glassmorphic Search Card Container */}
        <div className="w-full max-w-4xl lg:max-w-[940px] mx-auto bg-[#0A1320]/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-[#D29324]/35 overflow-visible relative z-30 transition-all animate-hero-scale-up [animation-delay:260ms]">
          {/* Top Row: Service & Feature Tabs */}
          <div className="flex items-center justify-between px-4 sm:px-6 border-b border-white/10 bg-transparent rounded-t-2xl">
            {/* Left Tabs Group */}
            <div className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar scroll-smooth">
              {/* Ask AI Tab */}
              <Link
                href="/ask-ai"
                onClick={() => setActiveTab("ai")}
                className={`relative flex items-center gap-1.5 py-3 sm:py-3.5 transition-colors cursor-pointer whitespace-nowrap text-xs sm:text-[13px] font-semibold shrink-0 ${activeTab === "ai"
                  ? "text-[#E6B75B] font-bold"
                  : "text-white/75 hover:text-white"
                  }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D29324]" />
                <span>Ask AI</span>
                {activeTab === "ai" && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#D29324] rounded-full shadow-xs" />
                )}
              </Link>

              {/* Home Loan */}
              <Link
                href="/home-loan"
                onClick={() => setActiveTab("loan")}
                className={`relative flex items-center gap-1.5 py-3 sm:py-3.5 transition-colors cursor-pointer whitespace-nowrap text-xs sm:text-[13px] font-semibold shrink-0 ${activeTab === "loan"
                  ? "text-[#E6B75B] font-bold"
                  : "text-white/75 hover:text-white"
                  }`}
              >
                <span>Home Loan</span>
                {activeTab === "loan" && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#D29324] rounded-full shadow-xs" />
                )}
              </Link>

              {/* PropCheck */}
              <Link
                href="/propcheck"
                onClick={() => setActiveTab("check")}
                className={`relative flex items-center gap-1.5 py-3 sm:py-3.5 transition-colors cursor-pointer whitespace-nowrap text-xs sm:text-[13px] font-semibold shrink-0 ${activeTab === "check"
                  ? "text-[#E6B75B] font-bold"
                  : "text-white/75 hover:text-white"
                  }`}
              >
                <span>PropCheck</span>
                {activeTab === "check" && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#D29324] rounded-full shadow-xs" />
                )}
              </Link>

              {/* Price Trends (rendered ONLY on city destination page banner near PropCheck) */}
              {isCityPage && (
                <Link
                  href={`/${currentCityObj.id || "mumbai"}/price-trends`}
                  onClick={() => setActiveTab("price-trends")}
                  className={`relative flex items-center gap-1.5 py-3 sm:py-3.5 transition-colors cursor-pointer whitespace-nowrap text-xs sm:text-[13px] font-semibold shrink-0 ${activeTab === "price-trends"
                    ? "text-[#E6B75B] font-bold"
                    : "text-white/75 hover:text-white"
                    }`}
                >
                  <span>Price Trends</span>
                  {activeTab === "price-trends" && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#D29324] rounded-full shadow-xs" />
                  )}
                </Link>
              )}

              {/* Rent Agreement */}
              <Link
                href="/rent-agreement"
                onClick={() => setActiveTab("rent")}
                className={`relative flex items-center gap-1.5 py-3 sm:py-3.5 transition-colors cursor-pointer whitespace-nowrap text-xs sm:text-[13px] font-semibold shrink-0 ${activeTab === "rent"
                  ? "text-[#E6B75B] font-bold"
                  : "text-white/75 hover:text-white"
                  }`}
              >
                <span>Rent Agreement</span>
                {activeTab === "rent" && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#D29324] rounded-full shadow-xs" />
                )}
              </Link>
            </div>

            {/* Right Tab: Dubai Desk with Exclusive Badge */}
            <div className="hidden sm:flex items-center pl-6 border-l border-white/10">
              <Link
                href="/dubai-desk"
                className="relative flex items-center gap-2 py-3 sm:py-3.5 transition-colors whitespace-nowrap text-xs sm:text-[13px] font-semibold text-white/90 hover:text-white group"
              >
                <span className="group-hover:text-[#E6B75B] transition-colors">Dubai Desk</span>
                <span className="px-2 py-[2px] rounded-full bg-[#114B5F]/90 border border-[#1FB2C4]/50 text-[#54E2F2] text-[9.5px] font-bold tracking-wider uppercase shadow-xs">
                  Exclusive
                </span>
              </Link>
            </div>
          </div>

          {/* Bottom Row: Search Controls */}
          <form
            onSubmit={handleSearchSubmit}
            className="p-2 sm:p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 relative bg-transparent rounded-b-2xl"
          >
            {/* City Selector Dropdown */}
            <div className="shrink-0 relative" ref={cityDropdownRef}>
              <button
                type="button"
                id="city-dropdown-button"
                aria-haspopup="listbox"
                aria-expanded={isCityDropdownOpen}
                onClick={() => {
                  setIsCityDropdownOpen((prev) => !prev);
                  setCitySearchQuery("");
                  setHighlightedIndex(-1);
                }}
                onKeyDown={handleKeyDown}
                className={`w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2 px-3.5 py-2.5 sm:py-2 text-xs sm:text-[13.5px] font-semibold transition-all rounded-xl cursor-pointer ${isCityDropdownOpen
                  ? "text-[#FFE2A7] bg-white/10 border border-[#D29324]/50"
                  : "text-white/90 hover:text-white bg-white/5 sm:bg-transparent border border-white/10 sm:border-transparent hover:bg-white/10"
                  }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#D29324] shrink-0" />
                  <span className="font-bold truncate max-w-[140px] sm:max-w-none text-white">
                    {isCityPage
                      ? currentCityObj.name
                      : selectedCity && selectedCity !== "all"
                        ? currentCityObj.name
                        : "Select City"}
                  </span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-white/60 transition-transform duration-200 shrink-0 ${isCityDropdownOpen ? "rotate-180 text-[#D29324]" : ""
                    }`}
                />
              </button>

              {/* City Dropdown Menu Panel (Dark Glassmorphism Theme) */}
              {isCityDropdownOpen && (
                <div
                  role="listbox"
                  aria-label="Select City"
                  className="absolute top-full left-0 mt-2 w-[calc(100vw-3rem)] sm:w-80 max-w-[340px] bg-[#0c1626] rounded-2xl shadow-2xl border border-[#D29324]/40 p-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150 ring-1 ring-black/40"
                >
                  {/* Quick Search inside Dropdown */}
                  <div className="relative mb-2.5">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-white/40" />
                    <input
                      ref={cityInputRef}
                      type="text"
                      value={citySearchQuery}
                      onChange={(e) => {
                        setCitySearchQuery(e.target.value);
                        setHighlightedIndex(0);
                      }}
                      onKeyDown={handleKeyDown}
                      placeholder="Search city or state..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#132035] border border-white/15 rounded-xl text-white placeholder-white/40 focus:outline-hidden focus:border-[#D29324] font-medium transition-all"
                      autoFocus
                    />
                  </div>

                  {/* Popular Metros Quick Chips */}
                  {!citySearchQuery && (
                    <div className="mb-2.5 pb-2.5 border-b border-white/10">
                      <span className="text-[10px] font-bold text-white/50 uppercase tracking-wider block mb-1.5 px-1">
                        Popular Metros
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {popularCities.slice(0, 7).map((c) => {
                          const isSelected = selectedCity?.toLowerCase() === c.id.toLowerCase();
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => handleCitySelect(c.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${isSelected
                                ? "bg-[#D29324] text-white shadow-xs font-bold"
                                : "bg-[#132035] text-white/80 hover:bg-[#1a2d4a] hover:text-[#FFE4A0] border border-white/10"
                                }`}
                            >
                              {c.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Cities Scrollable List */}
                  <div className="max-h-56 overflow-y-auto no-scrollbar space-y-0.5">
                    <span className="text-[10px] font-bold text-white/50 uppercase tracking-wider block mb-1 px-1">
                      {citySearchQuery ? "Search Results" : "All Operating Cities"}
                    </span>
                    {!citySearchQuery && (
                      <button
                        type="button"
                        role="option"
                        aria-selected={!selectedCity || selectedCity === "all"}
                        onClick={() => handleCitySelect("all")}
                        className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between text-xs transition-colors cursor-pointer mb-1 border-b border-white/10 ${!selectedCity || selectedCity === "all"
                          ? "bg-[#1a2d4a] text-[#FFE2A7] font-bold border border-[#D29324]/40"
                          : "text-white/80 hover:bg-[#132035]"
                          }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <MapPin
                            className={`w-3.5 h-3.5 shrink-0 ${!selectedCity || selectedCity === "all"
                              ? "text-[#D29324]"
                              : "text-white/40"
                              }`}
                          />
                          <div className="truncate">
                            <span className="font-semibold text-white">All Cities (Pan-India)</span>
                            <span className="text-[10px] text-white/40 ml-1.5">(National Search)</span>
                          </div>
                        </div>
                        {(!selectedCity || selectedCity === "all") && (
                          <Check className="w-3.5 h-3.5 text-[#D29324]" />
                        )}
                      </button>
                    )}
                    {filteredDropdownCities.length > 0 ? (
                      filteredDropdownCities.map((city, idx) => {
                        const isSelected = selectedCity?.toLowerCase() === city.id.toLowerCase();
                        const isHighlighted = highlightedIndex === idx;
                        return (
                          <button
                            key={city.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleCitySelect(city.id)}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between text-xs transition-colors cursor-pointer ${isSelected
                              ? "bg-[#1a2d4a] text-[#FFE2A7] font-bold border border-[#D29324]/40"
                              : isHighlighted
                                ? "bg-[#132035] text-white"
                                : "text-white/80 hover:bg-[#132035]"
                              }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <MapPin
                                className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-[#D29324]" : "text-white/40"
                                  }`}
                              />
                              <div className="truncate">
                                <span className="font-semibold text-white">{city.name}</span>
                                {city.state && (
                                  <span className="text-[10px] text-white/40 ml-1.5">
                                    ({city.state})
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 ml-2">
                              {city.projectsCount && (
                                <span className="text-[10px] text-white/40 font-medium">
                                  {city.projectsCount}+
                                </span>
                              )}
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#D29324]" />}
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="py-4 text-center text-xs text-white/50">
                        No cities match &ldquo;{citySearchQuery}&rdquo;
                      </div>
                    )}
                  </div>

                  {/* Footer link to open full City Selector Modal */}
                  <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between px-1">
                    <span className="text-[10px] text-white/40 font-medium">
                      {CITIES.length} Metros Available
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCityDropdownOpen(false);
                        if (onOpenCityModal) onOpenCityModal();
                      }}
                      className="text-[11px] font-bold text-[#E6B75B] hover:text-[#FFE4A0] transition-colors cursor-pointer"
                    >
                      View All Details &rarr;
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Vertical Divider */}
            <div className="hidden sm:block h-7 w-px bg-white/15 mx-1" />

            {/* Locality, Property, Developer Input */}
            <div
              ref={searchContainerRef}
              className="relative flex-1 flex items-center bg-white/5 sm:bg-transparent border border-white/10 sm:border-transparent rounded-xl px-2.5 sm:px-0 py-1 sm:py-0"
            >
              <Search className="w-4 h-4 text-white/50 ml-1 sm:ml-2 mr-2 shrink-0" />
              <input
                type="text"
                placeholder="Search a Locality, Property or Developer"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => {
                  warmUpSearchIndex();
                  setShowSuggestions(true);
                }}
                onKeyDown={handleSearchKeyDown}
                className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-white/45 focus:outline-hidden py-1.5 font-medium"
              />

              {/* Crosshair / Detect Location Icon */}
              <button
                type="button"
                onClick={() => {
                  setSearchInput(currentCityObj.name);
                  setShowSuggestions(false);
                }}
                className="p-1.5 text-white/50 hover:text-[#D29324] transition-colors cursor-pointer shrink-0"
                title="Detect My Location"
              >
                <LocateFixed className="w-4 h-4" />
              </button>

              {/* Filter Sliders Icon */}
              <button
                type="button"
                onClick={onOpenCityModal}
                className="p-1.5 text-white/50 hover:text-[#D29324] transition-colors cursor-pointer mr-0.5 sm:mr-1 shrink-0"
                title="Filter by City / Budget"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              {/* Autocomplete Suggestions Dropdown (Dark Theme) */}
              {showSuggestions && searchInput.trim().length > 0 && (
                <div
                  role="listbox"
                  aria-label="Search suggestions"
                  className="absolute top-full left-0 right-0 mt-3 bg-[#0c1626] rounded-2xl shadow-2xl border border-[#D29324]/40 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150 ring-1 ring-black/40 max-h-[380px] overflow-y-auto no-scrollbar space-y-1"
                >
                  <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 mb-1 text-[11px] font-bold text-white/50 uppercase tracking-wider">
                    <span>
                      {selectedCity && selectedCity !== "all"
                        ? `Suggestions in ${currentCityObj?.name || selectedCity}`
                        : "Top Pan-India Suggestions"}
                    </span>
                    <span className="text-[10px] lowercase font-normal text-white/40">
                      {suggestions.length} {suggestions.length === 1 ? "match" : "matches"}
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
                          className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer border ${isHighlighted
                            ? "bg-[#1a2d4a] text-white border-[#D29324]/40 shadow-xs"
                            : "border-transparent hover:bg-[#132035] text-white/90"
                            }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="p-1.5 rounded-lg bg-white/5 border border-white/10 shrink-0">
                              {getSuggestionIcon(item.type)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-white truncate text-[13px]">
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
                              <div className="text-white/60 text-[11px] truncate mt-0.5 font-normal">
                                {item.subtitle}
                              </div>
                            </div>
                          </div>

                          {item.price && (
                            <div className="shrink-0 text-right ml-2">
                              <span className="font-bold text-[#FFE4A0] text-xs">
                                ₹{item.price}
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    <div className="px-4 py-6 text-center">
                      <div className="text-xs font-semibold text-white/80">
                        No matching properties found
                        {selectedCity && selectedCity !== "all"
                          ? ` in ${currentCityObj?.name || selectedCity}`
                          : ""}
                      </div>
                      <div className="text-[11px] text-white/45 mt-1">
                        Try searching for another locality, developer, project name, or BHK configuration.
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Find Property CTA Button */}
            <button
              type="submit"
              className="w-full sm:w-auto bg-[#121B27] hover:bg-[#D29324] text-white font-bold text-xs sm:text-sm px-6 sm:px-7 py-3 sm:py-2.5 rounded-xl border border-[#D29324]/60 hover:border-[#D29324] shadow-md transition-all shrink-0 cursor-pointer text-center active:scale-[0.98] btn-tactile"
            >
              Find Property
            </button>
          </form>

          {/* Search by Rail Network or Commute Time (rendered ONLY on city destination page banner) */}
          {isCityPage && (
            <div className="pt-2.5 pb-2 flex items-center justify-center border-t border-white/10 px-2">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] sm:text-xs font-semibold text-white/90 flex-wrap justify-center">
                <span className="text-white/60">Search by</span>
                <Link
                  href={`/rail-network/${currentCityObj.id || "mumbai"}`}
                  className="inline-flex items-center gap-1.5 font-bold text-[#E6B75B] hover:text-[#FFE4A0] transition-colors group/rail"
                >
                  <Train className="w-3.5 h-3.5 text-[#D29324]" />
                  <span className="underline decoration-[#D29324] decoration-2 underline-offset-2">
                    Rail Network
                  </span>
                </Link>
                <span className="text-white/40">or</span>
                <button
                  type="button"
                  onClick={() => onOpenCommuteModal && onOpenCommuteModal()}
                  className="inline-flex items-center gap-1.5 font-bold text-[#E6B75B] hover:text-[#FFE4A0] transition-colors cursor-pointer group/commute"
                >
                  <Car className="w-3.5 h-3.5 text-[#D29324]" />
                  <span className="underline decoration-[#D29324] decoration-2 underline-offset-2">
                    Commute Time
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating WhatsApp Help Widget */}
      <div className="hidden lg:flex items-center gap-2 absolute right-6 -bottom-5 z-20 animate-subtle-float">
        <div className="bg-white px-3 py-1.5 rounded-xl shadow-md border border-gray-100 text-right leading-tight">
          <div className="text-[11px] text-gray-700 font-semibold">Looking for a property?</div>
          <div className="text-[10px] text-gray-400">Let us help you!</div>
        </div>
        <a
          href="https://wa.me/918080190190?text=Hi%20AuraLiving,%20I%20am%20looking%20for%20a%20property"
          target="_blank"
          rel="noreferrer"
          className="w-12 h-12 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer shrink-0"
          title="WhatsApp Support"
        >
          <svg className="w-7 h-7 fill-current shrink-0" viewBox="0 0 24 24">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
          </svg>
        </a>
      </div>
    </section>
  );
}
