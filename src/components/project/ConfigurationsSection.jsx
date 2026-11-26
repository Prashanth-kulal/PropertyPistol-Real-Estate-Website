"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Maximize2,
  PhoneCall,
  Calendar,
  X,
  Scan,
  Building2,
  Layers,
  Map,
  Compass,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Tag,
  Home
} from "lucide-react";
import { getProjectConfigurations, cacheProjectManifest } from "@/data/configurations";

/**
 * Extract a numeric area from any available variant field
 * Priority: carpetArea -> builtUpArea -> area -> superBuiltUpArea
 */
function resolveAreaNumber(v) {
  if (!v) return null;
  const parseVal = (val) => {
    if (val == null) return null;
    if (typeof val === "number" && !isNaN(val) && val > 0) return val;
    const s = String(val).trim();
    if (!s || /on\s*request/i.test(s) || s === "null" || s === "undefined") return null;
    const num = parseFloat(s.replace(/[^0-9.]/g, ""));
    return !isNaN(num) && num > 0 ? num : null;
  };
  return parseVal(v.carpetArea) || parseVal(v.builtUpArea) || parseVal(v.area) || parseVal(v.superBuiltUpArea);
}

/**
 * Generate clean, human-readable labels for variant tabs:
 * e.g. "366 Sq.ft.", "390 Sq.ft."
 * Disambiguates identical areas within the same BHK with (A), (B)
 */
function getVariantTabLabels(variants) {
  if (!variants || variants.length === 0) return [];
  const areas = variants.map(resolveAreaNumber);

  const counts = {};
  areas.forEach((a) => {
    if (a != null) counts[a] = (counts[a] || 0) + 1;
  });

  const seen = {};
  return variants.map((v, i) => {
    const a = areas[i];
    if (a != null) {
      if (counts[a] > 1) {
        seen[a] = (seen[a] || 0) + 1;
        const tag = String.fromCharCode(64 + seen[a]); // A, B, C...
        return `${a} Sq.ft. (${tag})`;
      }
      return `${a} Sq.ft.`;
    }
    if (variants.length === 1) {
      return "Area on Request";
    }
    return `Variant ${i + 1}`;
  });
}

/**
 * Format price string: "INR 54.81 Lacs" or "INR 4.89 Cr"
 */
function formatPriceDisplay(priceStr) {
  if (!priceStr || /on\s*request/i.test(String(priceStr))) {
    return "On Request";
  }
  const clean = String(priceStr).replace(/^[₹\s]+/, "").trim();
  if (!clean) return "On Request";
  if (clean.toLowerCase().startsWith("inr")) {
    return clean;
  }
  return `INR ${clean}`;
}

/**
 * Format area display: "366 Sq.ft."
 */
function formatAreaDisplay(areaVal) {
  if (!areaVal) return "On Request";
  const s = String(areaVal).trim();
  if (!s || /on\s*request/i.test(s) || s === "null" || s === "undefined") {
    return "On Request";
  }
  if (/sq\.?ft/i.test(s)) {
    return s.replace(/sq\.?ft\.?/i, "Sq.ft.");
  }
  return `${s} Sq.ft.`;
}

export default function ConfigurationsSection({ project, onOpenEnquiry, onScheduleVisit }) {
  // Load initial genuine project configurations from centralized data layer
  const initialData = useMemo(() => {
    return getProjectConfigurations(project);
  }, [project]);

  const [configData, setConfigData] = useState(initialData);

  // Synchronize state if project prop changes
  useEffect(() => {
    setConfigData(getProjectConfigurations(project));
  }, [project]);

  // Client-side hydration from per-project manifest.json
  useEffect(() => {
    const pid = project?.id || project?.sourceId;
    if (!pid) return;

    if (configData?.verificationStatus === "VERIFIED" && configData?.projectId === Number(pid)) {
      return;
    }

    fetch(`/projects/${pid}/configurations/manifest.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((manifest) => {
        if (manifest && manifest.unitPlans && manifest.unitPlans.length > 0) {
          cacheProjectManifest(manifest);
          setConfigData(manifest);
        }
      })
      .catch(() => { });
  }, [project?.id, project?.sourceId, configData?.verificationStatus, configData?.projectId]);

  // Determine available genuine plan types (Unit Plans | Master Plan | Site Plan)
  const availablePlanTypes = useMemo(() => {
    if (!configData) return ["unit"];
    const types = [];
    if (configData.unitPlans && configData.unitPlans.length > 0) types.push("unit");
    if (configData.masterPlans && configData.masterPlans.length > 0) types.push("master");
    if (configData.sitePlans && configData.sitePlans.length > 0) types.push("site");
    return types.length > 0 ? types : ["unit"];
  }, [configData]);

  const [activePlanType, setActivePlanType] = useState(availablePlanTypes[0] || "unit");
  const [activeBhkIndex, setActiveBhkIndex] = useState(0);
  const [activeVariantIndex, setActiveVariantIndex] = useState(0);
  const [viewMode, setViewMode] = useState("2D"); // '2D' or '3D'
  const [lightboxUrl, setLightboxUrl] = useState(null);

  // Synchronize active plan type if available types change
  useEffect(() => {
    if (!availablePlanTypes.includes(activePlanType)) {
      setActivePlanType(availablePlanTypes[0] || "unit");
    }
  }, [availablePlanTypes, activePlanType]);

  // Reset variant index when BHK index changes
  useEffect(() => {
    setActiveVariantIndex(0);
  }, [activeBhkIndex]);

  // Active BHK group
  const activeBhkGroup = configData?.unitPlans?.[activeBhkIndex] || null;

  // Compute tab labels for the variants of the active BHK group
  const variantTabLabels = useMemo(() => {
    if (!activeBhkGroup?.variants || activeBhkGroup.variants.length === 0) return [];
    return getVariantTabLabels(activeBhkGroup.variants);
  }, [activeBhkGroup]);

  // Active area variant
  const activeVariant =
    activeBhkGroup?.variants?.[activeVariantIndex] || activeBhkGroup?.variants?.[0] || null;

  // Determine available 2D / 3D images for the selected variant
  const has2D = Boolean(activeVariant?.plan2D || activeVariant?.twoDOriginalUrl);
  const has3D = Boolean(activeVariant?.plan3D || activeVariant?.threeDOriginalUrl);

  // Fallback to 2D if 3D is selected but not available
  useEffect(() => {
    if (viewMode === "3D" && !has3D && has2D) {
      setViewMode("2D");
    }
  }, [activeVariant, has2D, has3D, viewMode]);

  // Active displayed image for unit plan
  const unitPlanImage = useMemo(() => {
    if (!activeVariant) return null;
    if (viewMode === "2D") {
      return activeVariant.plan2D || activeVariant.twoDOriginalUrl || null;
    }
    if (viewMode === "3D") {
      return activeVariant.plan3D || activeVariant.threeDOriginalUrl || null;
    }
    return activeVariant.plan2D || activeVariant.twoDOriginalUrl || null;
  }, [activeVariant, viewMode]);

  // Navigation handlers for next/prev variant in unit plans
  const totalVariants = activeBhkGroup?.variants?.length || 0;
  const handlePrevVariant = () => {
    if (totalVariants <= 1) return;
    setActiveVariantIndex((prev) => (prev > 0 ? prev - 1 : totalVariants - 1));
  };
  const handleNextVariant = () => {
    if (totalVariants <= 1) return;
    setActiveVariantIndex((prev) => (prev < totalVariants - 1 ? prev + 1 : 0));
  };

  // Master & Site plans state
  const [activeMasterPlanIdx, setActiveMasterPlanIdx] = useState(0);
  const currentMasterPlan =
    configData?.masterPlans?.[activeMasterPlanIdx] || configData?.masterPlans?.[0] || null;

  const [activeSitePlanIdx, setActiveSitePlanIdx] = useState(0);
  const currentSitePlan =
    configData?.sitePlans?.[activeSitePlanIdx] || configData?.sitePlans?.[0] || null;

  // Escape key listener for lightbox modal
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") setLightboxUrl(null);
    };
    if (lightboxUrl) window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightboxUrl]);

  return (
    <section id="configurations" className="scroll-mt-32 space-y-4">
      {/* Configuration Card matching Reference Image 1 */}
      <div className="rounded-3xl border border-[#E8E3DA] bg-white p-5 sm:p-7 shadow-[0_4px_24px_rgba(0,0,0,0.04)] space-y-5">
        {/* Top Header: Title on Left, Plan Category Tabs on Right */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#E8E3DA]/80">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[#252525] tracking-tight">
              Configurations
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Choose your preferred unit configuration and area.
            </p>
          </div>

          {/* Dynamic Plan Categories (Unit Plans | Master Plan | Site Plan) */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActivePlanType("unit")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                activePlanType === "unit"
                  ? "bg-[#D29324] text-white shadow-sm"
                  : "bg-[#FAF8F4] text-gray-700 hover:bg-[#FBF1DF] hover:text-[#AE7419] border border-[#E8E3DA]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Unit Plans</span>
            </button>

            {availablePlanTypes.includes("master") && (
              <button
                type="button"
                onClick={() => setActivePlanType("master")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                  activePlanType === "master"
                    ? "bg-[#D29324] text-white shadow-sm"
                    : "bg-[#FAF8F4] text-gray-700 hover:bg-[#FBF1DF] hover:text-[#AE7419] border border-[#E8E3DA]"
                }`}
              >
                <Map className="w-3.5 h-3.5" />
                <span>Master Plan</span>
              </button>
            )}

            {availablePlanTypes.includes("site") && (
              <button
                type="button"
                onClick={() => setActivePlanType("site")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                  activePlanType === "site"
                    ? "bg-[#D29324] text-white shadow-sm"
                    : "bg-[#FAF8F4] text-gray-700 hover:bg-[#FBF1DF] hover:text-[#AE7419] border border-[#E8E3DA]"
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Site Plan</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. UNIT PLANS MAIN CONTENT (2 Columns: Middle Floor Plan Viewer + Right Config Select) */}
        {activePlanType === "unit" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* MIDDLE COLUMN (7 cols): Floor Plan Viewer */}
            <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-[#E8E3DA] bg-[#FAF8F4]/50 p-4 sm:p-5 relative min-h-[360px]">
              {/* Top Controls: 2D/3D Pill Toggle (Left) + Enlarge Button (Right) */}
              <div className="flex items-center justify-between gap-2 z-10 mb-3">
                {/* 2D / 3D Pill Toggle */}
                <div className="inline-flex items-center rounded-full border border-[#D29324]/30 bg-white p-0.5 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setViewMode("2D")}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                      viewMode === "2D"
                        ? "bg-[#D29324] text-white shadow-2xs"
                        : "text-gray-500 hover:text-gray-900 bg-transparent"
                    }`}
                  >
                    2D
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (has3D) {
                        setViewMode("3D");
                      } else {
                        onOpenEnquiry && onOpenEnquiry();
                      }
                    }}
                    title={has3D ? "View 3D Plan" : "Request 3D Layout"}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                      viewMode === "3D"
                        ? "bg-[#D29324] text-white shadow-2xs"
                        : "text-gray-500 hover:text-gray-900 bg-transparent"
                    }`}
                  >
                    3D
                  </button>
                </div>

                {/* Enlarge / Full View Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (unitPlanImage) setLightboxUrl(unitPlanImage);
                    else onOpenEnquiry && onOpenEnquiry();
                  }}
                  className="w-8 h-8 rounded-full bg-white hover:bg-[#FBF1DF] border border-[#E8E3DA] text-gray-700 hover:text-[#AE7419] flex items-center justify-center transition-all shadow-2xs cursor-pointer"
                  title="Enlarge Floor Plan"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Center Blueprint Image with Left & Right Nav Arrows */}
              <div className="relative flex-1 flex items-center justify-center w-full min-h-[220px] py-2">
                {/* Prev Arrow */}
                {totalVariants > 1 && (
                  <button
                    type="button"
                    onClick={handlePrevVariant}
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-gray-800 border border-[#E8E3DA] flex items-center justify-center shadow-md transition-all hover:scale-105 active:scale-95 cursor-pointer z-10"
                    aria-label="Previous floor plan variant"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                )}

                {/* Main Plan Image or Request Placeholder */}
                {unitPlanImage ? (
                  <div
                    onClick={() => setLightboxUrl(unitPlanImage)}
                    className="w-full h-full flex items-center justify-center cursor-pointer group"
                  >
                    <img
                      src={unitPlanImage}
                      alt={`${activeBhkGroup?.bhk || "Unit Plan"} - ${formatAreaDisplay(activeVariant?.carpetArea)}`}
                      className="max-h-[260px] sm:max-h-[300px] max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                      loading="lazy"
                    />
                  </div>
                ) : (
                  /* Placeholder when floor plan image is pending */
                  <div
                    onClick={onOpenEnquiry}
                    className="flex flex-col items-center justify-center cursor-pointer group py-4"
                  >
                    <div className="relative w-56 sm:w-64 h-36 rounded-2xl overflow-hidden border border-[#E8E3DA] bg-white shadow-xs flex items-center justify-center transition-all group-hover:border-[#D29324] group-hover:shadow-sm">
                      {/* Top-Left Ribbon */}
                      <div className="absolute top-0 left-0 w-20 h-20 overflow-hidden pointer-events-none z-10">
                        <div className="absolute top-3 -left-6 w-24 -rotate-45 bg-[#D29324] text-white text-[8px] font-black uppercase tracking-wider py-0.5 text-center shadow-xs">
                          REQUEST
                        </div>
                      </div>

                      {/* Schematic Drawing */}
                      <div className="w-full h-full p-4 flex items-center justify-center opacity-40 group-hover:opacity-60 transition-opacity">
                        <svg
                          viewBox="0 0 200 130"
                          className="w-full h-full stroke-gray-400 fill-none"
                          strokeWidth="1.5"
                        >
                          <rect x="10" y="10" width="180" height="110" rx="3" />
                          <rect x="10" y="10" width="100" height="70" />
                          <rect x="110" y="10" width="80" height="45" />
                          <rect x="10" y="80" width="90" height="40" />
                          <rect x="100" y="55" width="90" height="65" />
                          <path d="M 60 80 Q 70 70 80 80" strokeDasharray="2,2" />
                          <path d="M 140 55 Q 150 45 160 55" strokeDasharray="2,2" />
                        </svg>
                      </div>
                    </div>
                    <span className="mt-2.5 text-[11px] font-bold tracking-wider text-gray-500 group-hover:text-[#AE7419] transition-colors uppercase">
                      Request Blueprint & Floor Plan
                    </span>
                  </div>
                )}

                {/* Next Arrow */}
                {totalVariants > 1 && (
                  <button
                    type="button"
                    onClick={handleNextVariant}
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-gray-800 border border-[#E8E3DA] flex items-center justify-center shadow-md transition-all hover:scale-105 active:scale-95 cursor-pointer z-10"
                    aria-label="Next floor plan variant"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Bottom Dot Indicators */}
              {totalVariants > 1 && (
                <div className="flex items-center justify-center gap-1.5 pt-2">
                  {activeBhkGroup.variants.map((_, dotIdx) => (
                    <button
                      key={dotIdx}
                      type="button"
                      onClick={() => setActiveVariantIndex(dotIdx)}
                      className={`h-1.5 transition-all rounded-full cursor-pointer ${
                        activeVariantIndex === dotIdx
                          ? "w-6 bg-[#D29324]"
                          : "w-1.5 bg-gray-300 hover:bg-gray-400"
                      }`}
                      aria-label={`View variant ${dotIdx + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN (5 cols): Configuration Selection & Specs Cards */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                {/* 1. Select Configuration (BHK Buttons) */}
                <div>
                  <span className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-2">
                    Select Configuration
                  </span>
                  {configData?.unitPlans && configData.unitPlans.length > 0 ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      {configData.unitPlans.map((grp, idx) => {
                        const isActive = activeBhkIndex === idx;
                        return (
                          <button
                            key={grp.bhk || idx}
                            type="button"
                            onClick={() => setActiveBhkIndex(idx)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isActive
                                ? "bg-[#D29324] text-white shadow-sm ring-2 ring-[#D29324]/30"
                                : "bg-[#FAF8F4] text-gray-700 hover:bg-[#FBF1DF] hover:text-[#AE7419] border border-[#E8E3DA]"
                            }`}
                          >
                            {grp.bhk}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-xs text-gray-500">
                      {project?.flatTypes || "Configurations available on request"}
                    </div>
                  )}
                </div>

                {/* 2. Select Area (Variant Chips) */}
                {activeBhkGroup?.variants && activeBhkGroup.variants.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-2">
                      Select Area
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      {variantTabLabels.map((label, vIdx) => {
                        const isActive = activeVariantIndex === vIdx;
                        return (
                          <button
                            key={activeBhkGroup.variants[vIdx]?.id || vIdx}
                            type="button"
                            onClick={() => setActiveVariantIndex(vIdx)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isActive
                                ? "bg-[#FBF1DF] text-[#AE7419] border-2 border-[#D29324] shadow-xs"
                                : "bg-white text-gray-700 hover:bg-[#FAF8F4] border border-[#E8E3DA]"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. 2x2 Specs Cards Grid matching Reference Image 1 */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {/* Price Card */}
                  <div className="p-3 sm:p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E8E3DA] flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-white text-[#D29324] border border-[#E8E3DA] flex items-center justify-center shrink-0">
                      <Tag className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-gray-500 font-medium block">
                        Price
                      </span>
                      <div className="text-xs sm:text-[13px] font-black text-[#252525] truncate">
                        {formatPriceDisplay(activeVariant?.price || project?.price)}
                      </div>
                      <span className="text-[9px] text-[#AE7419] font-semibold">
                        Onwards
                      </span>
                    </div>
                  </div>

                  {/* Built-up Area Card */}
                  <div className="p-3 sm:p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E8E3DA] flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-white text-[#D29324] border border-[#E8E3DA] flex items-center justify-center shrink-0">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-gray-500 font-medium block">
                        Built-up Area
                      </span>
                      <div className="text-xs sm:text-[13px] font-black text-[#252525] truncate">
                        {formatAreaDisplay(
                          activeVariant?.builtUpArea ||
                          (activeVariant?.builtUpAreaDisplay !== "On Request" ? activeVariant?.builtUpAreaDisplay : null) ||
                          project?.builtUpArea
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Carpet Area Card */}
                  <div className="p-3 sm:p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E8E3DA] flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-white text-[#D29324] border border-[#E8E3DA] flex items-center justify-center shrink-0">
                      <Scan className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-gray-500 font-medium block">
                        Carpet Area
                      </span>
                      <div className="text-xs sm:text-[13px] font-black text-[#252525] truncate">
                        {formatAreaDisplay(
                          activeVariant?.carpetArea ||
                          (activeVariant?.carpetAreaDisplay !== "On Request" ? activeVariant?.carpetAreaDisplay : null) ||
                          project?.carpetArea
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Property Type Card */}
                  <div className="p-3 sm:p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E8E3DA] flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-white text-[#D29324] border border-[#E8E3DA] flex items-center justify-center shrink-0">
                      <Home className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-gray-500 font-medium block">
                        Property Type
                      </span>
                      <div className="text-xs sm:text-[13px] font-black text-[#252525] truncate">
                        {activeVariant?.propertyType || project?.propertyType || project?.type || "Apartment"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons for Configuration */}
              <div className="flex items-center gap-2 pt-2 border-t border-[#E8E3DA]">
                <button
                  type="button"
                  onClick={onOpenEnquiry}
                  className="flex-1 py-2.5 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Enquire for Unit</span>
                </button>
                <button
                  type="button"
                  onClick={onScheduleVisit}
                  className="py-2.5 px-4 rounded-xl border border-[#D29324] bg-white hover:bg-[#FBF1DF] text-[#AE7419] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#D29324]" />
                  <span>Site Visit</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. MASTER PLAN CONTENT */}
        {activePlanType === "master" && configData?.masterPlans?.length > 0 && (
          <div className="rounded-2xl border border-[#E8E3DA] bg-[#FAF8F4]/50 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#252525]">
                Master Architectural Plan
              </span>
              {configData.masterPlans.length > 1 && (
                <div className="flex items-center gap-2">
                  {configData.masterPlans.map((mp, idx) => (
                    <button
                      key={mp.id || idx}
                      type="button"
                      onClick={() => setActiveMasterPlanIdx(idx)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        activeMasterPlanIdx === idx
                          ? "bg-[#D29324] text-white border-[#D29324]"
                          : "bg-white text-gray-600 border-[#E8E3DA] hover:bg-gray-50"
                      }`}
                    >
                      Plan {idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative rounded-xl overflow-hidden bg-white border border-[#E8E3DA] p-4 flex items-center justify-center group">
              <img
                src={currentMasterPlan?.path || currentMasterPlan?.originalUrl}
                alt={`${project?.name || "Project"} Master Plan`}
                className="max-h-[460px] w-full object-contain rounded-lg"
                loading="lazy"
              />
              <button
                type="button"
                onClick={() => setLightboxUrl(currentMasterPlan?.path || currentMasterPlan?.originalUrl)}
                className="absolute bottom-4 right-4 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-gray-800 border border-[#E8E3DA] text-xs font-bold backdrop-blur-sm flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#D29324]" />
                <span>Full View</span>
              </button>
            </div>
          </div>
        )}

        {/* 4. SITE / LAYOUT PLAN CONTENT */}
        {activePlanType === "site" && configData?.sitePlans?.length > 0 && (
          <div className="rounded-2xl border border-[#E8E3DA] bg-[#FAF8F4]/50 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#252525]">
                Site & Tower Layout Plan
              </span>
              {configData.sitePlans.length > 1 && (
                <div className="flex items-center gap-2">
                  {configData.sitePlans.map((sp, idx) => (
                    <button
                      key={sp.id || idx}
                      type="button"
                      onClick={() => setActiveSitePlanIdx(idx)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        activeSitePlanIdx === idx
                          ? "bg-[#D29324] text-white border-[#D29324]"
                          : "bg-white text-gray-600 border-[#E8E3DA] hover:bg-gray-50"
                      }`}
                    >
                      Layout {idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative rounded-xl overflow-hidden bg-white border border-[#E8E3DA] p-4 flex items-center justify-center group">
              <img
                src={currentSitePlan?.path || currentSitePlan?.originalUrl}
                alt={`${project?.name || "Project"} Site Plan`}
                className="max-h-[460px] w-full object-contain rounded-lg"
                loading="lazy"
              />
              <button
                type="button"
                onClick={() => setLightboxUrl(currentSitePlan?.path || currentSitePlan?.originalUrl)}
                className="absolute bottom-4 right-4 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-gray-800 border border-[#E8E3DA] text-xs font-bold backdrop-blur-sm flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#D29324]" />
                <span>Full View</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Modal for Blueprint Fullscreen */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-5xl w-full max-h-[90vh] bg-white rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col items-center border border-white/20"
          >
            <div className="w-full flex items-center justify-between pb-3 border-b border-gray-100 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#AE7419] bg-[#FBF1DF] px-2.5 py-1 rounded-lg">
                  {activePlanType === "unit" ? `${activeBhkGroup?.bhk || "Unit Plan"} - ${formatAreaDisplay(activeVariant?.carpetArea)}` : activePlanType === "master" ? "Master Plan" : "Site Plan"}
                </span>
                <span className="text-xs text-gray-500 font-medium">
                  {project?.name || project?.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-all cursor-pointer"
                aria-label="Close blueprint viewer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="w-full flex-1 overflow-auto flex items-center justify-center p-2">
              <img
                src={lightboxUrl}
                alt="Enlarged Blueprint"
                className="max-h-[72vh] max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
