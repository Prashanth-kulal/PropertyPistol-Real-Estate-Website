"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, ArrowUpRight } from "lucide-react";

export default function DeveloperCard({
  developer,
  onSelectDeveloper,
  cityName,
  className = "",
  style = {}
}) {
  const router = useRouter();
  if (!developer) return null;

  const featured = developer.featuredProjects?.[0];
  const devSlug = developer.slug || developer.id;

  const handleCardClick = (e) => {
    // If clicked on an internal link or button, let it navigate directly
    if (e.target.closest("a") || e.target.closest("button")) return;
    if (onSelectDeveloper) {
      onSelectDeveloper(developer);
    }
    router.push(`/developers/${devSlug}`);
  };

  // Safe display values
  const projectCountText =
    developer.cityProjectCount ||
    developer.projectCount ||
    (developer.projects ? `${developer.projects} Projects` : "Active Developer");

  const establishmentText = [
    developer.established ? `Est. ${developer.established}` : null,
    developer.experience ? developer.experience : null,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div
      onClick={handleCardClick}
      className={`shrink-0 p-4 sm:p-5 rounded-2xl border border-[#E8E3DA] bg-[#FAF8F4] hover:bg-white hover:border-[#D29324] hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between cursor-pointer group ${className}`}
      style={{
        width: 'min(310px, 85vw)',
        minWidth: 'min(310px, 85vw)',
        maxWidth: '310px',
        height: '340px',
        minHeight: '340px',
        maxHeight: '340px',
        flexShrink: 0,
        ...style
      }}
    >
      {/* 1. Developer Identity Header */}
      <div>
        <div className="flex items-start gap-3.5 mb-2.5">
          {/* Logo container matching homepage structure (strictly 56px by 56px) */}
          <div
            className="w-14 h-14 rounded-xl bg-white border border-[#E8E3DA] p-1.5 flex items-center justify-center shrink-0 shadow-2xs group-hover:border-[#D29324] group-hover:scale-105 transition-all duration-300 overflow-hidden"
            style={{
              width: '56px',
              height: '56px',
              minWidth: '56px',
              minHeight: '56px',
              maxWidth: '56px',
              maxHeight: '56px',
              flexShrink: 0
            }}
          >
            {developer.logo ? (
              <img
                src={developer.logo}
                alt={developer.name}
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.target.style.display = "none";
                  if (e.target.nextSibling) {
                    e.target.nextSibling.style.display = "flex";
                  }
                }}
              />
            ) : null}
            <div
              className="w-full h-full rounded-lg bg-[#FBF1DF] text-[#AE7419] font-extrabold text-base sm:text-lg flex items-center justify-center"
              style={{ display: developer.logo ? "none" : "flex" }}
            >
              {(developer.name || "D").charAt(0)}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <Link
              href={`/developers/${devSlug}`}
              className="block"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-sm font-bold text-[#252525] group-hover:text-[#AE7419] transition-colors truncate">
                {developer.name}
              </h3>
            </Link>

            <div className="inline-flex items-center gap-1.5 text-xs text-[#D29324] font-semibold mt-0.5 truncate max-w-full">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{projectCountText}</span>
            </div>

            {establishmentText && (
              <div className="text-[11px] text-[#6B7280] truncate mt-0.5">
                {establishmentText}
              </div>
            )}
          </div>
        </div>

        {/* Short Tagline / Excerpt */}
        {developer.aboutUs && (
          <p className="text-xs text-[#6B7280] line-clamp-2 leading-relaxed mb-3">
            {developer.aboutUs}
          </p>
        )}
      </div>

      {/* 2. Featured Project Preview Box with Dark Gradient */}
      {featured ? (
        <div className="mb-3 rounded-xl overflow-hidden border border-[#E8E3DA] bg-white group/preview transition-all hover:border-[#D29324]">
          <div
            className="relative w-full overflow-hidden bg-gray-100"
            style={{ height: '110px', minHeight: '110px', maxHeight: '110px' }}
          >
            <img
              src={featured.image || "/images/placeholder-property.jpg"}
              alt={featured.title}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
              onError={(e) => {
                e.target.src = "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80";
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent pointer-events-none" />
            <div className="absolute bottom-2 left-2 right-2 flex items-end justify-between text-white gap-2 pointer-events-none">
              <div className="min-w-0 flex-1">
                <span className="text-[9.5px] uppercase font-bold tracking-wider text-[#FBF1DF] block">
                  Featured Project
                </span>
                <span className="text-xs font-bold truncate block">
                  {featured.title}
                </span>
              </div>
              {featured.price && (
                <span className="text-xs font-extrabold text-[#FBF1DF] shrink-0 bg-black/40 px-1.5 py-0.5 rounded backdrop-blur-xs">
                  {featured.price}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="mb-3 rounded-xl border border-dashed border-[#E8E3DA] bg-[#FAF8F4] flex items-center justify-center text-xs text-[#6B7280]"
          style={{ height: '110px', minHeight: '110px', maxHeight: '110px' }}
        >
          <span>Grade-A Developer Portfolio</span>
        </div>
      )}

      {/* 3. Bottom View Profile Action with Circular Navigation Arrow */}
      <div className="pt-2 border-t border-[#E8E3DA]/80 flex items-center justify-between text-xs font-bold text-[#AE7419]">
        <Link
          href={`/developers/${devSlug}`}
          className="group-hover:text-[#D29324] transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          Explore Developer Portfolio
        </Link>
        <Link
          href={`/developers/${devSlug}`}
          className="w-7 h-7 rounded-full bg-[#FBF1DF] group-hover:bg-[#D29324] text-[#AE7419] group-hover:text-white flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:rotate-45 shrink-0"
          aria-label={`View ${developer.name} Portfolio`}
          onClick={(e) => e.stopPropagation()}
        >
          <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
