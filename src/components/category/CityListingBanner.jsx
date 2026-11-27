"use client";

import React from "react";
import Link from "next/link";
import { Star, Home, Calendar, Coins } from "lucide-react";

export default function CityListingBanner({
  city,
  categoryConfig,
  activeQuickFilter,
  onSelectQuickFilter,
}) {
  const cityName = city?.name || "Mumbai";
  const cityId = city?.id || "mumbai";
  const cityImage =
    city?.image ||
    city?.heroImage ||
    "/projects/20550/cover.jpg";

  const quickFilterButtons = [
    {
      id: "new-projects",
      label: "New Projects",
      icon: <Star className="w-3 h-3 fill-current text-[#D29324]" />,
    },
    {
      id: "ready-to-move",
      label: "Ready to Move",
      icon: <Home className="w-3 h-3 text-white/90" />,
    },
    {
      id: "70l-1cr",
      label: "70 L – 1 Cr",
      icon: <Coins className="w-3 h-3 text-white/90" />,
    },
    {
      id: "possession-1yr",
      label: "Possession in 1 Year",
      icon: <Calendar className="w-3 h-3 text-white/90" />,
    },
  ];

  return (
    <div className="w-full relative rounded-2xl md:rounded-3xl overflow-hidden shadow-xl bg-[#091120] text-white h-auto md:h-[230px] flex items-center border border-[#D29324]/20">
      {/* 1. RIGHT SIDE: Enhanced Luxury Skyline Image with Warm Golden Lighting & High Clarity */}
      <div className="absolute right-0 top-0 bottom-0 w-full sm:w-[60%] lg:w-[50%] pointer-events-none select-none z-0 overflow-hidden">
        {/* High Clarity & Enhanced Warmth Image */}
        <img
          src={cityImage}
          alt={`${cityName} residential skyline`}
          className="w-full h-full object-cover object-center scale-105 filter brightness-[1.14] contrast-[1.12] saturate-[1.12]"
        />
        {/* Subtle Warm Golden Ambient Light Layer over architecture */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#D29324]/14 via-[#FFE2A7]/8 to-transparent mix-blend-screen pointer-events-none" />
        {/* Smooth Gentle Dark Navy Fade towards left (lighter than before to keep buildings visible) */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#091120] via-[#091120]/55 via-25% to-transparent pointer-events-none" />
        {/* Soft top-bottom subtle vignette */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#091120]/25 via-transparent to-[#091120]/40 pointer-events-none" />
      </div>

      {/* 2. Sinuous Golden Curved Decorative Lines & Ambient Lighting (SVG scaled for 230px height) */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-[1]"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1440 230"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cityBannerGoldGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D29324" stopOpacity="0" />
            <stop offset="35%" stopColor="#D29324" stopOpacity="0.5" />
            <stop offset="65%" stopColor="#FFE4A0" stopOpacity="0.95" />
            <stop offset="85%" stopColor="#D29324" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#D29324" stopOpacity="0.1" />
          </linearGradient>

          <linearGradient id="cityBannerSoftGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D29324" stopOpacity="0" />
            <stop offset="40%" stopColor="#D29324" stopOpacity="0.32" />
            <stop offset="75%" stopColor="#F5B842" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#D29324" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Primary Sweeping Golden Ribbon Arc under Skyline */}
        <path
          d="M 380 230 C 580 220, 760 135, 960 80 S 1240 58, 1440 88"
          fill="none"
          stroke="url(#cityBannerGoldGrad)"
          strokeWidth="2.5"
        />
        {/* Secondary Harmonious Wave Ribbons */}
        <path
          d="M 340 230 C 550 225, 730 150, 940 95 S 1220 72, 1440 100"
          fill="none"
          stroke="url(#cityBannerSoftGrad)"
          strokeWidth="1.2"
        />
        <path
          d="M 420 230 C 620 218, 790 120, 980 66 S 1260 44, 1440 75"
          fill="none"
          stroke="url(#cityBannerSoftGrad)"
          strokeWidth="1.0"
          strokeDasharray="4 4"
        />
      </svg>

      {/* 3. Golden Ambient Glow behind Text & Wave Center */}
      <div
        className="absolute top-1/2 left-[15%] -translate-y-1/2 w-[480px] h-[280px] rounded-full blur-3xl opacity-22 pointer-events-none z-[1]"
        style={{
          background:
            "radial-gradient(circle, rgba(210, 147, 36, 0.45) 0%, rgba(210, 147, 36, 0.1) 50%, transparent 75%)",
        }}
      />
      <div
        className="absolute bottom-0 right-[25%] w-[420px] h-[170px] rounded-full blur-2xl opacity-28 pointer-events-none z-[1]"
        style={{
          background:
            "radial-gradient(circle, rgba(210, 147, 36, 0.5) 0%, transparent 70%)",
        }}
      />

      {/* 4. Left Gradient Mask for Maximum Text Readability */}
      <div className="absolute inset-y-0 left-0 w-full sm:w-[70%] lg:w-[58%] bg-gradient-to-r from-[#091120] via-[#091120]/95 via-68% to-transparent z-[2] pointer-events-none" />

      {/* 5. Banner Content Container (Compact 230px Balanced Spacing) */}
      <div className="relative z-10 w-full px-5 sm:px-7 lg:px-9 py-4 sm:py-4.5 flex flex-col justify-between h-full">
        <div className="space-y-1 sm:space-y-1.5 max-w-2xl">
          {/* Breadcrumb Navigation */}
          <nav className="flex items-center gap-1.5 text-[11px] text-white/70 overflow-x-auto no-scrollbar whitespace-nowrap">
            <Link
              href="/"
              className="hover:text-[#FFE4A0] transition-colors"
            >
              Home
            </Link>
            <span className="text-white/40">/</span>
            <Link
              href={`/${cityId}`}
              className="hover:text-[#FFE4A0] transition-colors capitalize"
            >
              {cityName}
            </Link>
            <span className="text-white/40">/</span>
            <span className="text-white/95 font-semibold">
              Real Estate {cityName}
            </span>
          </nav>

          {/* Dynamic Heading with Highlighted City Name */}
          <h1 className="text-lg sm:text-2xl md:text-[23px] font-black tracking-tight text-white leading-snug">
            Real Estate {cityName} — Property to buy in{" "}
            <span className="text-[#D29324] font-black">{cityName}</span>
          </h1>

          {/* City Description */}
          <p className="text-[11px] sm:text-xs text-white/80 leading-relaxed font-normal line-clamp-2 max-w-xl">
            Choose from our comprehensive list of luxury residential properties
            available for sale. Have an enriching home buying experience with
            PropertyPistol!
          </p>
        </div>

        {/* Quick Filter Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 sm:pt-2.5">
          {quickFilterButtons.map((chip) => {
            const isActive = activeQuickFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() =>
                  onSelectQuickFilter(isActive ? "all" : chip.id)
                }
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] sm:text-xs transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-[#D29324] text-white font-bold border border-[#D29324] shadow-md scale-102"
                    : "bg-white/10 hover:bg-white/20 text-white/95 border border-white/20 backdrop-blur-md font-medium"
                }`}
              >
                {chip.icon}
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
