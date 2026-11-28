"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Sparkles,
  PhoneCall,
  ChevronLeft,
  ChevronRight,
  Flame,
} from "lucide-react";
import WishlistButton from "@/components/common/WishlistButton";
import CompareCheckbox from "@/components/common/CompareCheckbox";
import { getProjectSlug } from "@/lib/projectUtils";

export default function PropertyListingCard({
  project,
  activeIdx = 0,
  onPrevImage,
  onNextImage,
  onInquiry,
  viewMode = "grid",
  isCarousel = false,
  className = "",
  style = {}
}) {
  const projectSlug = getProjectSlug(project);
  const images =
    project?.images && project.images.length > 0
      ? project.images
      : [
          "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80",
        ];

  const title =
    project?.shortTitle || project?.title || project?.name || "Luxury Residence";
  const tagText = project?.tag || "Trending";
  const isRera = tagText.toLowerCase().includes("rera");

  // Format price string cleanly (handles "₹1.18 Cr", "61.6 Lacs", "On Request", etc.)
  const rawPrice = (project?.price || "On Request").trim();
  const isPriceOnRequest = !rawPrice || rawPrice.toLowerCase().includes("request");
  const displayPrice = isPriceOnRequest
    ? "Price on Request"
    : rawPrice.startsWith("₹")
    ? rawPrice
    : `₹ ${rawPrice}`;

  // Genuine offer availability check supported by catalog data
  const hasOffer = Boolean(
    (project?.offersBadge &&
      typeof project.offersBadge === "string" &&
      (project.offersBadge.toLowerCase().includes("offer") ||
        project.offersBadge.toLowerCase().includes("discount") ||
        project.offersBadge.toLowerCase().includes("deal"))) ||
    (project?.tag &&
      typeof project.tag === "string" &&
      (project.tag.toLowerCase().includes("offer") ||
        project.tag.toLowerCase().includes("discount") ||
        project.tag.toLowerCase().includes("deal"))) ||
    (project?.specialOffer &&
      typeof project.specialOffer === "string" &&
      project.specialOffer.trim() &&
      !project.specialOffer.toLowerCase().includes("none")) ||
    (project?.offer &&
      (typeof project.offer === "string"
        ? project.offer.trim() && !project.offer.toLowerCase().includes("none")
        : typeof project.offer === "object"
        ? Object.keys(project.offer).length > 0
        : project.offer === true)) ||
    (project?.offers &&
      (Array.isArray(project.offers)
        ? project.offers.length > 0
        : typeof project.offers === "string"
        ? project.offers.trim() && !project.offers.toLowerCase().includes("none")
        : typeof project.offers === "object"
        ? Object.keys(project.offers).length > 0
        : Boolean(project.offers)))
  );

  return (
    <div
      className={`bg-white rounded-2xl border border-gray-200/90 hover:border-[#D29324]/60 shadow-xs hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex ${
        isCarousel
          ? "flex-row h-[220px] max-h-[220px]"
          : `flex-col-reverse sm:flex-row ${viewMode === "list" ? "min-h-[220px]" : "min-h-[230px]"}`
      } group overflow-hidden relative ${className}`}
      style={isCarousel ? { height: '220px', minHeight: '220px', maxHeight: '220px', width: '100%', ...style } : style}
    >
      {/* ========================================================================= */}
      {/* 1. LEFT SIDE: Property Information Section (~52-54% width on desktop)    */}
      {/* ========================================================================= */}
      <div
        className={`flex flex-col justify-between min-w-0 h-full ${
          isCarousel
            ? "w-[54%] min-w-[54%] max-w-[54%] p-3 sm:p-3.5 space-y-1.5"
            : "p-4 sm:p-5 flex-1 sm:w-[52%] md:w-[54%] space-y-3"
        }`}
        style={isCarousel ? { width: '54%', minWidth: '54%', maxWidth: '54%' } : undefined}
      >
        <div className="space-y-1">
          {/* Top Badge: Trending or RERA Verified */}
          <div className="flex items-center gap-1.5">
            {isRera ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[10px] font-bold border border-emerald-100">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                <span>RERA Verified</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold border border-blue-100">
                <Sparkles className="w-3 h-3 text-blue-500" />
                <span>Trending</span>
              </span>
            )}
          </div>

          {/* Project Title */}
          <Link href={`/projects/${projectSlug}`} className="block">
            <h2
              className="text-sm font-extrabold text-[#101828] truncate hover:text-[#D29324] transition-colors leading-snug"
              title={project.name}
            >
              {title}
            </h2>
          </Link>

          {/* Subtitle / Location */}
          <p
            className="text-[11px] sm:text-xs text-[#64748B] truncate font-medium"
            title={`${project.flatTypes || "Apartments"} for Sale in ${project.location || ""}`}
          >
            {project.flatTypes || "Apartments"} for Sale in {project.location || "City"}
          </p>

          {/* 2x2 Specs Grid */}
          <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 pt-1.5 border-t border-gray-100 text-xs">
            {/* Configurations */}
            <div className="min-w-0">
              <span className="font-bold text-[#101828] block truncate text-[11px] sm:text-xs leading-tight">
                {project.flatTypes || "1, 2 & 3 BHK"}
              </span>
              <span className="text-[9.5px] text-[#64748B] block font-medium leading-none mt-0.5">
                Configurations
              </span>
            </div>

            {/* Per Sq.ft */}
            <div className="min-w-0">
              <span className="font-bold text-[#101828] block truncate text-[11px] sm:text-xs leading-tight">
                {project.avgPrice || "INR 14.98 K / sq.ft"}
              </span>
              <span className="text-[9.5px] text-[#64748B] block font-medium leading-none mt-0.5">
                Per Sq.ft
              </span>
            </div>

            {/* Built-up Area */}
            <div className="min-w-0">
              <span className="font-bold text-[#101828] block truncate text-[11px] sm:text-xs leading-tight">
                {project.builtUpArea || "On Request"}
              </span>
              <span className="text-[9.5px] text-[#64748B] block font-medium leading-none mt-0.5">
                Built up Area
              </span>
            </div>

            {/* Carpet Area */}
            <div className="min-w-0">
              <span className="font-bold text-[#101828] block truncate text-[11px] sm:text-xs leading-tight">
                {project.carpetArea || "366 – 1,500 sq.ft."}
              </span>
              <span className="text-[9.5px] text-[#64748B] block font-medium leading-none mt-0.5">
                Carpet Area
              </span>
            </div>
          </div>
        </div>

        {/* Bottom CTA Button: Get in Touch */}
        <div className="pt-1.5 border-t border-gray-100">
          <button
            type="button"
            onClick={() => onInquiry && onInquiry(project)}
            className="w-full py-1.5 sm:py-2 rounded-xl border border-[#D29324] text-[#D29324] hover:bg-[#D29324] hover:text-white font-bold text-xs tracking-wide transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-md active:scale-98"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Get in Touch</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. RIGHT SIDE: Property Image Carousel Section (~46-48% width on desktop) */}
      {/* ========================================================================= */}
      <div
        className={`shrink-0 relative overflow-hidden bg-gray-100 ${
          isCarousel
            ? "w-[46%] min-w-[46%] max-w-[46%] h-full"
            : "w-full sm:w-[48%] md:w-[46%] min-h-[190px] sm:min-h-full"
        }`}
        style={isCarousel ? { width: '46%', minWidth: '46%', maxWidth: '46%', height: '100%' } : undefined}
      >
        <Link
          href={`/projects/${projectSlug}`}
          className="absolute inset-0 block w-full h-full overflow-hidden"
          tabIndex={-1}
        >
          <img
            src={images[activeIdx] || images[0]}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            onError={(e) => {
              e.target.src = "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80";
            }}
          />
        </Link>

        {/* Top-Left: Offers Available Badge (Only when genuine offer exists) */}
        {hasOffer && (
          <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EA580C] text-white text-[9px] font-extrabold uppercase tracking-wider shadow-xs">
              <Flame className="w-3 h-3 fill-current text-white" />
              <span>Offers Available</span>
            </span>
          </div>
        )}

        {/* Top-Right: Heart (Wishlist) & Compare Checkbox */}
        <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
          <WishlistButton
            project={project}
            size="sm"
            variant="minimal"
            className="w-7 h-7 rounded-md bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors shadow-xs backdrop-blur-xs"
          />
          <CompareCheckbox project={project} size="sm" />
        </div>

        {/* Bottom-Right: Image Carousel Dots Indicator (Neatly separated from price badge) */}
        {images.length > 1 && (
          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 z-10 pointer-events-none bg-black/40 backdrop-blur-xs px-2 py-0.5 rounded-full">
            {images.slice(0, 5).map((_, dotIdx) => (
              <span
                key={dotIdx}
                className={`h-1.5 rounded-full transition-all ${
                  dotIdx === activeIdx
                    ? "bg-white w-3 shadow-xs"
                    : "bg-white/60 w-1.5"
                }`}
              />
            ))}
          </div>
        )}

        {/* Bottom-Left: Enhanced Prominent Property Price Badge */}
        <div className="absolute bottom-2.5 left-2.5 z-10 pointer-events-none">
          <div className="bg-white text-[#101828] border border-[#D29324] text-xs sm:text-[13px] font-bold px-2.5 py-1 rounded-[8px] shadow-md tracking-tight leading-none flex items-center">
            {displayPrice}
          </div>
        </div>

        {/* Hover Next / Prev Image Arrows */}
        {images.length > 1 && (
          <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 flex justify-between z-10 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={(e) => onPrevImage && onPrevImage(project.id, images.length, e)}
              className="w-6 h-6 rounded-full bg-white/90 text-gray-800 flex items-center justify-center shadow-md hover:bg-white cursor-pointer transition-transform hover:scale-110 active:scale-95"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => onNextImage && onNextImage(project.id, images.length, e)}
              className="w-6 h-6 rounded-full bg-white/90 text-gray-800 flex items-center justify-center shadow-md hover:bg-white cursor-pointer transition-transform hover:scale-110 active:scale-95"
              aria-label="Next image"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
