"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { X, ArrowRight, Trash2 } from "lucide-react";
import { useComparison } from "@/context/ComparisonContext";

export default function CompareTray() {
  const router = useRouter();
  const {
    selectedProjects,
    removeCompare,
    clearAllCompare,
    maxLimit,
    isLoaded
  } = useComparison();

  if (!isLoaded || selectedProjects.length === 0) {
    return null;
  }

  const canCompare = selectedProjects.length >= 2;

  const handleCompareClick = () => {
    if (!canCompare) return;
    // Navigate to /compare with selected project slugs or IDs in query param
    const query = selectedProjects.map((p) => p.slug || p.id).join(",");
    router.push(`/compare?projects=${encodeURIComponent(query)}`);
  };

  return (
    <div
      id="comparison_tray"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 max-w-[94vw] sm:max-w-[460px] bg-white rounded-2xl shadow-2xl border border-[#E8E3DA] p-4 transition-all duration-300 animate-in slide-in-from-bottom-4 fade-in"
      style={{
        boxShadow:
          "0 20px 40px -12px rgba(16, 24, 40, 0.25), 0 0 1px 1px rgba(16, 24, 40, 0.05)"
      }}
    >
      {/* Header with Title and Clear Action */}
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#E8E3DA]/70">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D29324] animate-pulse" />
          <span className="text-xs font-bold text-[#101828]">
            Compare Projects ({selectedProjects.length}/{maxLimit})
          </span>
        </div>
        <button
          type="button"
          onClick={clearAllCompare}
          className="text-[11px] font-semibold text-[#6B7280] hover:text-[#D29324] transition-colors flex items-center gap-1 cursor-pointer"
          title="Clear all selected projects"
        >
          <Trash2 className="w-3 h-3" />
          <span>Clear All</span>
        </button>
      </div>

      {/* Row of Selected Project Cards */}
      <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar py-1">
        {selectedProjects.map((project) => {
          const id = project.id || project.slug;
          const image =
            Array.isArray(project.images) && project.images.length > 0
              ? project.images[0]
              : project.image ||
                "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80";

          const displayName = project.name || project.title || "Project";

          return (
            <div
              key={id}
              className="w-24 sm:w-28 shrink-0 flex flex-col group relative"
            >
              {/* Thumbnail Container */}
              <div className="w-full h-18 sm:h-20 rounded-xl overflow-hidden relative border border-[#E8E3DA] bg-gray-100 shadow-2xs">
                <img
                  src={image}
                  alt={displayName}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />

                {/* Remove 'X' overlay button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeCompare(id);
                  }}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 hover:bg-[#D29324] text-white flex items-center justify-center transition-colors cursor-pointer shadow-xs z-10"
                  title={`Remove ${displayName} from comparison`}
                  aria-label={`Remove ${displayName}`}
                >
                  <X className="w-3 h-3 stroke-[2.5]" />
                </button>
              </div>

              {/* Title */}
              <span
                className="text-[11px] font-bold text-[#101828] truncate mt-1 text-center"
                title={displayName}
              >
                {displayName}
              </span>
            </div>
          );
        })}

        {/* Empty slots placeholders if fewer than maxLimit */}
        {Array.from({ length: Math.max(0, maxLimit - selectedProjects.length) }).map(
          (_, idx) => (
            <div
              key={`empty-${idx}`}
              className="w-24 sm:w-28 shrink-0 flex flex-col items-center justify-center h-18 sm:h-20 rounded-xl border-2 border-dashed border-[#E8E3DA] bg-[#FAF8F4]/80 text-[#A87518] p-2 text-center"
            >
              <span className="text-[10.5px] font-semibold leading-tight">
                + Add Project
              </span>
            </div>
          )
        )}
      </div>

      {/* Footer bar */}
      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#E8E3DA]/70">
        <span className="text-[11px] sm:text-xs text-[#6B7280] font-medium">
          {canCompare
            ? `Ready to compare ${selectedProjects.length} projects`
            : "Select at least 2 projects"}
        </span>

        <button
          type="button"
          onClick={handleCompareClick}
          disabled={!canCompare}
          title={
            canCompare
              ? "Compare selected projects"
              : "Select at least 2 projects to compare"
          }
          className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-[13px] tracking-wide transition-all flex items-center gap-1.5 ${
            canCompare
              ? "bg-[#D29324] hover:bg-[#AE7419] text-white shadow-md cursor-pointer active:scale-95"
              : "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
          }`}
        >
          <span>Compare</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
