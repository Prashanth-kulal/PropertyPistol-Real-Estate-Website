"use client";

import React, { useState, useMemo, Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Building2,
  MapPin,
  ShieldCheck,
  Award,
  ChevronRight,
  ChevronLeft,
  PhoneCall,
  Eye,
  SlidersHorizontal,
  ArrowUpDown,
  Download,
  Share2,
  Calendar,
  Layers,
  Sparkles,
  CheckCircle2,
  ArrowUpRight
} from "lucide-react";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ProjectInquiryModal from "@/components/common/ProjectInquiryModal";
import CitySelectorModal from "@/components/common/CitySelectorModal";
import EmiCalculatorModal from "@/components/common/EmiCalculatorModal";
import UnitConverterModal from "@/components/common/UnitConverterModal";
import AuraAiModal from "@/components/common/AuraAiModal";
import WishlistButton from "@/components/common/WishlistButton";

import {
  getDeveloperBySlug,
  getRelatedDevelopers,
  getAllDevelopers
} from "@/data/developersData";
import { getProjectSlug } from "@/data";

// Helper for dynamic numbered pagination with ellipses (matching category listing)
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

// Status normalization helper
function matchesStatus(project, filter) {
  if (!filter || filter === "all") return true;
  const s = (project?.status || "").toLowerCase().trim();
  if (filter === "Ongoing") {
    return s === "under construction" || s === "ongoing";
  }
  if (filter === "Upcoming") {
    return s === "upcoming" || s === "new launch" || s === "pre-launch" || s === "launch";
  }
  if (filter === "Ready") {
    return s === "ready to move" || s === "ready to move in" || s === "completed";
  }
  return s === filter.toLowerCase();
}

const PAGE_SIZE = 20;

function DeveloperDetailContent() {
  const params = useParams();
  const router = useRouter();
  const rawSlug = params?.slug;
  const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;

  // Resolve developer data
  const developer = useMemo(() => {
    return getDeveloperBySlug(slug);
  }, [slug]);

  // Related developers
  const relatedDevelopers = useMemo(() => {
    return getRelatedDevelopers(developer.slug, 4);
  }, [developer.slug]);

  // Modals state
  const [selectedCity, setSelectedCity] = useState("mumbai");
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isEmiModalOpen, setIsEmiModalOpen] = useState(false);
  const [isConverterModalOpen, setIsConverterModalOpen] = useState(false);
  const [inquiryProject, setInquiryProject] = useState(null);

  // Developer page interactive states
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [activeCityTab, setActiveCityTab] = useState(
    developer.cities?.[0]?.citySlug || "mumbai"
  );
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'Ongoing' | 'Upcoming'
  const [sortBy, setSortBy] = useState("recommended"); // 'recommended' | 'price-asc' | 'price-desc' | 'area-desc'
  const [currentPage, setCurrentPage] = useState(1);
  const [projectImageIndexes, setProjectImageIndexes] = useState({});
  const [copiedLink, setCopiedLink] = useState(false);

  // Active city object
  const activeCity = useMemo(() => {
    return (
      developer.cities?.find((c) => c.citySlug === activeCityTab) ||
      developer.cities?.[0]
    );
  }, [developer, activeCityTab]);

  // Projects in the selected city
  const activeCityProjects = useMemo(() => {
    return activeCity?.projects || [];
  }, [activeCity]);

  // Dynamically calculated counts for filter tabs
  const allProjectsCount = activeCityProjects.length;
  const ongoingProjectsCount = useMemo(() => {
    return activeCityProjects.filter((p) => matchesStatus(p, "Ongoing")).length;
  }, [activeCityProjects]);
  const upcomingProjectsCount = useMemo(() => {
    return activeCityProjects.filter((p) => matchesStatus(p, "Upcoming")).length;
  }, [activeCityProjects]);

  // Filtered & sorted projects for the active city
  const filteredProjects = useMemo(() => {
    if (!activeCityProjects.length) return [];

    let list = [...activeCityProjects];

    // Status filter
    if (statusFilter !== "all") {
      list = list.filter((p) => matchesStatus(p, statusFilter));
    }

    // Sorting
    if (sortBy === "price-asc") {
      list.sort((a, b) => (a.priceNumeric || 0) - (b.priceNumeric || 0));
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => (b.priceNumeric || 0) - (a.priceNumeric || 0));
    } else if (sortBy === "area-desc") {
      list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }

    return list;
  }, [activeCityProjects, statusFilter, sortBy]);

  // Dynamic pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / PAGE_SIZE));

  const paginatedProjects = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredProjects.slice(start, start + PAGE_SIZE);
  }, [filteredProjects, currentPage]);

  const handlePageChange = (pageNum) => {
    setCurrentPage(pageNum);
    if (typeof window !== "undefined") {
      const el = document.getElementById("projects");
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  const handleNextImage = (projId, total, e) => {
    e.stopPropagation();
    setProjectImageIndexes((prev) => ({
      ...prev,
      [projId]: ((prev[projId] || 0) + 1) % total
    }));
  };

  const handlePrevImage = (projId, total, e) => {
    e.stopPropagation();
    setProjectImageIndexes((prev) => ({
      ...prev,
      [projId]: ((prev[projId] || 0) - 1 + total) % total
    }));
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#252525] selection:bg-[#D29324] selection:text-white">
      {/* 1. Global Header */}
      <Header
        selectedCity={selectedCity}
        onOpenCityModal={() => setIsCityModalOpen(true)}
        onOpenAiModal={() => setIsAiModalOpen(true)}
      />

      {/* 2. Breadcrumbs Bar */}
      <nav aria-label="Breadcrumb" className="bg-[#FAF8F4] border-b border-[#E8E3DA]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3">
          <ol className="flex items-center flex-wrap gap-2 text-xs text-[#6B7280]">
            <li>
              <Link href="/" className="hover:text-[#AE7419] transition-colors">
                Home
              </Link>
            </li>
            <li className="text-gray-300">/</li>
            <li>
              <Link href="/developers" className="hover:text-[#AE7419] transition-colors">
                Developers
              </Link>
            </li>
            <li className="text-gray-300">/</li>
            <li className="font-semibold text-[#252525] truncate max-w-xs">
              {developer.name}
            </li>
          </ol>
        </div>
      </nav>

      {/* 3. Hero Header Banner */}
      <section className="bg-gradient-to-b from-[#FAF8F4] to-white border-b border-[#E8E3DA] py-6 sm:py-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Developer Branding */}
            <div className="flex items-start gap-4 sm:gap-5">
              <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-2xl bg-white border-2 border-[#E8E3DA] p-2 flex items-center justify-center shrink-0 shadow-md overflow-hidden">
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
                  className="w-full h-full rounded-xl bg-[#FBF1DF] text-[#AE7419] font-extrabold text-2xl flex items-center justify-center"
                  style={{ display: developer.logo ? "none" : "flex" }}
                >
                  {developer.name.charAt(0)}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FBF1DF] border border-[#D29324]/40 text-[#AE7419] text-[11px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#D29324]" />
                    <span>RERA Compliant Grade-A Developer</span>
                  </span>
                  <span className="text-xs text-[#6B7280]">
                    Established {developer.established}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3.5xl font-extrabold text-[#252525] tracking-tight">
                  Properties by {developer.name}
                </h1>
                <p className="text-xs sm:text-sm text-[#6B7280] mt-1 max-w-2xl font-medium">
                  {developer.tagline}
                </p>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleShare}
                className="px-4 py-2.5 rounded-xl border border-[#E8E3DA] hover:border-[#D29324] bg-white text-xs font-semibold text-[#252525] hover:text-[#AE7419] transition-all flex items-center gap-2 shadow-2xs cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-[#D29324]" />
                <span>{copiedLink ? "Link Copied!" : "Share Profile"}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setInquiryProject({
                    id: developer.slug,
                    name: `${developer.name} Priority Portfolio`,
                    builder: developer.name,
                    price: "Direct Builder Quote",
                    location: `${activeCity?.name || "Pan-India"} Region`,
                    flatTypes: "Exclusive Residential Enquiries",
                    images: [developer.featuredProjects?.[0]?.image || developer.logo]
                  })
                }
                className="px-5 py-2.5 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs font-bold transition-all shadow-md hover:shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Enquire with Specialist</span>
              </button>
            </div>
          </div>

          {/* Developer Performance Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-6 pt-5 border-t border-[#E8E3DA]">
            {developer.stats?.map((st, idx) => (
              <div
                key={idx}
                className="p-3 sm:p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E8E3DA] text-center"
              >
                <div className="text-xs text-[#6B7280] font-medium">{st.label}</div>
                <div className="text-base sm:text-xl font-extrabold text-[#252525] mt-0.5">
                  {st.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Sub-Navigation Sticky Jump Bar */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E8E3DA] shadow-2xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8 overflow-x-auto no-scrollbar text-xs font-bold py-3.5">
            <a
              href="#overview"
              className="text-[#AE7419] border-b-2 border-[#D29324] pb-1 min-w-max hover:text-[#AE7419]"
            >
              Overview & Heritage
            </a>
            <a
              href="#projects"
              className="text-[#6B7280] hover:text-[#252525] pb-1 min-w-max transition-colors"
            >
              Residential Projects ({allProjectsCount})
            </a>
            <a
              href="#related-developers"
              className="text-[#6B7280] hover:text-[#252525] pb-1 min-w-max transition-colors"
            >
              Similar Developers
            </a>
          </div>
        </div>
      </div>

      {/* 5. Main Content Area */}
      <main className="flex-1 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 sm:space-y-10 w-full">
        {/* Section: Overview & Description with Expandable Toggle */}
        <section id="overview" className="scroll-mt-28">
          <div className="p-5 sm:p-7 rounded-2xl bg-[#FAF8F4] border border-[#E8E3DA]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D29324] uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Developer Heritage</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#252525]">
              About {developer.name}
            </h2>
            <p className="text-sm text-[#252525] leading-relaxed mt-2 font-medium">
              {developer.aboutUs}
            </p>

            <div className="mt-4 pt-4 border-t border-[#E8E3DA]">
              <h3 className="text-xs font-bold text-[#6B7280] uppercase tracking-wider mb-2">
                Company Background & Construction Philosophy
              </h3>
              <div
                className={`text-sm text-[#6B7280] leading-relaxed whitespace-pre-line ${
                  isDescriptionExpanded ? "" : "line-clamp-3"
                }`}
              >
                {developer.description}
              </div>

              <button
                type="button"
                onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                className="mt-3 text-xs font-bold text-[#AE7419] hover:text-[#D29324] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{isDescriptionExpanded ? "Read Less" : "Read More"}</span>
                <ChevronRight
                  className={`w-3.5 h-3.5 transition-transform ${
                    isDescriptionExpanded ? "rotate-90" : ""
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Section: City-Wise Project Showcase */}
        <section id="projects" className="scroll-mt-28">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-4 sm:mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D29324] uppercase tracking-wider mb-1">
                <Building2 className="w-3.5 h-3.5" />
                <span>Prime Residential Inventory</span>
              </div>
              <h2 className="text-xl sm:text-3xl font-extrabold text-[#252525] tracking-tight">
                Explore {developer.name} Projects in {activeCity?.name || "India"}
              </h2>
              <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
                Verified RERA pricing, architectural blueprints, and direct builder availability.
              </p>
            </div>

            {/* City Selector Pills (if developer operates in multiple cities) */}
            {developer.cities?.length > 1 && (
              <div className="flex items-center gap-2 p-1 rounded-xl bg-[#FAF8F4] border border-[#E8E3DA] overflow-x-auto no-scrollbar shrink-0">
                {developer.cities.map((c) => (
                  <button
                    key={c.citySlug}
                    type="button"
                    onClick={() => {
                      setActiveCityTab(c.citySlug);
                      setStatusFilter("all");
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      activeCityTab === c.citySlug
                        ? "bg-[#D29324] text-white shadow-xs"
                        : "text-[#6B7280] hover:text-[#252525]"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Working Filters & Sorting Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 sm:p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E8E3DA] mb-6">
            {/* Status Pills: All, Ongoing, Upcoming */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === "all"
                    ? "bg-white text-[#AE7419] border border-[#D29324] shadow-xs"
                    : "text-[#6B7280] hover:text-[#252525] border border-transparent"
                }`}
              >
                All Projects ({allProjectsCount})
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusFilter("Ongoing");
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === "Ongoing"
                    ? "bg-white text-[#AE7419] border border-[#D29324] shadow-xs"
                    : "text-[#6B7280] hover:text-[#252525] border border-transparent"
                }`}
              >
                Ongoing ({ongoingProjectsCount})
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusFilter("Upcoming");
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === "Upcoming"
                    ? "bg-white text-[#AE7419] border border-[#D29324] shadow-xs"
                    : "text-[#6B7280] hover:text-[#252525] border border-transparent"
                }`}
              >
                Upcoming ({upcomingProjectsCount})
              </button>
            </div>

            {/* Sorting Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#6B7280] flex items-center gap-1">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#D29324]" />
                <span>Sort By:</span>
              </span>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-white border border-[#E8E3DA] rounded-xl px-3 py-1.5 text-xs font-bold text-[#252525] focus:outline-hidden focus:border-[#D29324] cursor-pointer"
              >
                <option value="recommended">Recommended</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="area-desc">Top Rated First</option>
              </select>
            </div>
          </div>

          {/* Project Listings Grid */}
          {paginatedProjects.length > 0 ? (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5">
                {paginatedProjects.map((project) => {
                  const activeImgIdx = projectImageIndexes[project.id] || 0;
                  const projectSlug = project.slug || getProjectSlug(project);
                  const images = project.images || [
                    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80"
                  ];

                  return (
                    <div
                      key={project.id}
                      className="rounded-2xl border border-[#E8E3DA] bg-white overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row justify-between group"
                    >
                      {/* Left: Image Gallery Header with Slide Controls */}
                      <div className="w-full sm:w-[220px] md:w-[240px] shrink-0 relative h-[190px] sm:h-auto overflow-hidden bg-gray-100">
                        <Link href={`/projects/${projectSlug}`} className="block w-full h-full">
                          <img
                            src={images[activeImgIdx]}
                            alt={project.title || project.name}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </Link>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none" />

                        {/* Top Badges */}
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none z-10">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#D29324] text-white shadow-xs">
                            {project.tag || "Verified"}
                          </span>

                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/90 text-[#252525] backdrop-blur-xs">
                            {project.status}
                          </span>
                        </div>

                        {/* Wishlist Heart Button */}
                        <div className="absolute top-2.5 right-2.5 z-20">
                          <WishlistButton project={project} size="md" variant="floating" />
                        </div>

                        {/* Arrows for multi-image */}
                        {images.length > 1 && (
                          <div className="absolute inset-y-0 left-2 right-2 flex items-center justify-between pointer-events-none">
                            <button
                              type="button"
                              onClick={(e) => handlePrevImage(project.id, images.length, e)}
                              className="w-6 h-6 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center pointer-events-auto transition-colors cursor-pointer"
                              aria-label="Previous image"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleNextImage(project.id, images.length, e)}
                              className="w-6 h-6 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center pointer-events-auto transition-colors cursor-pointer"
                              aria-label="Next image"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Bottom Image Indicators */}
                        {images.length > 1 && (
                          <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1 pointer-events-none">
                            {images.map((_, i) => (
                              <div
                                key={i}
                                className={`h-1 rounded-full transition-all ${
                                  activeImgIdx === i ? "w-4 bg-[#D29324]" : "w-1 bg-white/60"
                                }`}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Right: Content Box */}
                      <div className="p-4 sm:p-4.5 flex-1 flex flex-col justify-between space-y-2.5">
                        <div className="space-y-2">
                          {/* Title & Price */}
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <Link href={`/projects/${projectSlug}`}>
                                <h3 className="text-[15px] font-bold text-[#252525] group-hover:text-[#AE7419] transition-colors truncate">
                                  {project.title || project.name}
                                </h3>
                              </Link>
                              <div className="flex items-center gap-1.5 text-xs text-[#6B7280] mt-0.5">
                                <MapPin className="w-3.5 h-3.5 text-[#D29324] shrink-0" />
                                <span className="truncate">{project.location}</span>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-sm sm:text-base font-extrabold text-[#AE7419]">
                                {typeof project.price === "string" && project.price.startsWith("₹")
                                  ? project.price
                                  : `₹${project.price}`}
                              </div>
                              {project.avgPrice && (
                                <div className="text-[10px] text-[#6B7280] font-medium">
                                  {project.avgPrice}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Config Specs Grid */}
                          <div className="grid grid-cols-2 gap-2 p-2 sm:p-2.5 rounded-xl bg-[#FAF8F4] border border-[#E8E3DA] text-xs">
                            <div>
                              <span className="text-[10px] text-[#6B7280] block font-medium uppercase tracking-wider">
                                Typology
                              </span>
                              <span className="font-bold text-[#252525] truncate block">
                                {project.flatTypes || project.bhk || "2, 3 BHK"}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-[#6B7280] block font-medium uppercase tracking-wider">
                                Carpet Area
                              </span>
                              <span className="font-bold text-[#252525] truncate block">
                                {project.carpetArea || "On Request"}
                              </span>
                            </div>
                          </div>

                          {/* RERA Badge & Rating */}
                          <div className="flex items-center justify-between text-[11px] text-[#6B7280] pt-0.5">
                            <span
                              className="font-medium truncate max-w-[150px] sm:max-w-[180px]"
                              title={project.rera ? `RERA: ${project.rera}` : "RERA: Verified"}
                            >
                              RERA: {project.rera ? (project.rera.length > 20 ? `${project.rera.slice(0, 18)}...` : project.rera) : "Verified"}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#AE7419] font-bold">
                              ★ {project.rating || "4.8"}
                            </span>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="pt-2 border-t border-[#E8E3DA] flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setInquiryProject({
                                id: project.id,
                                name: project.title || project.name,
                                builder: developer.name,
                                price: project.price,
                                location: project.location,
                                flatTypes: project.flatTypes || project.bhk,
                                images: project.images
                              })
                            }
                            className="flex-1 py-2 px-3 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs font-bold transition-all shadow-2xs hover:shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            <span>Enquire Now</span>
                          </button>

                          <Link
                            href={`/projects/${projectSlug}`}
                            className="px-3.5 py-2 rounded-xl border border-[#E8E3DA] hover:border-[#D29324] bg-white text-[#252525] hover:text-[#AE7419] text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Centered Pagination (hidden when totalPages <= 1) */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-8 pb-4">
                  {/* Previous Button */}
                  <button
                    type="button"
                    onClick={() => {
                      if (currentPage > 1) {
                        handlePageChange(currentPage - 1);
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
                        onClick={() => handlePageChange(pageNum)}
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
                        handlePageChange(currentPage + 1);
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
            </>
          ) : (
            <div className="p-10 sm:p-12 text-center rounded-2xl bg-[#FAF8F4] border border-[#E8E3DA] space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#FBF1DF] text-[#D29324] flex items-center justify-center mx-auto">
                <Building2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#252525]">
                No projects found for current filter
              </h3>
              <p className="text-xs text-[#6B7280]">
                Try selecting a different status filter or switch to another city.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setCurrentPage(1);
                }}
                className="px-4 py-2 rounded-xl bg-[#D29324] text-white text-xs font-bold hover:bg-[#AE7419] transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          )}
        </section>

        {/* Section: Related Prominent Developers */}
        <section id="related-developers" className="scroll-mt-28 pt-6 sm:pt-8 border-t border-[#E8E3DA]">
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="text-xs font-bold text-[#D29324] uppercase tracking-wider mb-1">
                Explore The Market
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#252525]">
                Other Leading Grade-A Developers
              </h2>
            </div>

            <Link
              href="/developers"
              className="text-xs font-bold text-[#AE7419] hover:text-[#D29324] flex items-center gap-1"
            >
              <span>View Directory</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedDevelopers.map((rel) => (
              <Link
                key={rel.slug}
                href={`/developers/${rel.slug}`}
                className="p-3.5 sm:p-4 rounded-2xl border border-[#E8E3DA] bg-[#FAF8F4] hover:bg-white hover:border-[#D29324] hover:shadow-md transition-all flex items-center gap-3.5 group cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-white border border-[#E8E3DA] p-1 flex items-center justify-center shrink-0 shadow-2xs group-hover:border-[#D29324] transition-colors overflow-hidden">
                  {rel.logo ? (
                    <img
                      src={rel.logo}
                      alt={rel.name}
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
                    className="w-full h-full rounded-lg bg-[#FBF1DF] text-[#AE7419] font-bold text-sm flex items-center justify-center"
                    style={{ display: rel.logo ? "none" : "flex" }}
                  >
                    {rel.name.charAt(0)}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-[#252525] group-hover:text-[#AE7419] transition-colors truncate">
                    {rel.name}
                  </h4>
                  <div className="text-[11px] text-[#6B7280]">{rel.projectCount}</div>
                  <div className="text-[10px] text-[#AE7419] font-semibold mt-0.5">
                    Explore Portfolio →
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* 6. Global Modals */}
      <CitySelectorModal
        isOpen={isCityModalOpen}
        onClose={() => setIsCityModalOpen(false)}
        selectedCity={selectedCity}
        onSelectCity={(cityId) => setSelectedCity(cityId)}
      />

      <ProjectInquiryModal
        isOpen={!!inquiryProject}
        onClose={() => setInquiryProject(null)}
        project={inquiryProject}
      />

      <EmiCalculatorModal
        isOpen={isEmiModalOpen}
        onClose={() => setIsEmiModalOpen(false)}
      />

      <UnitConverterModal
        isOpen={isConverterModalOpen}
        onClose={() => setIsConverterModalOpen(false)}
      />

      <AuraAiModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onSelectProject={(proj) => setInquiryProject(proj)}
      />

      {/* 7. Global Footer */}
      <Footer />
    </div>
  );
}

export default function DeveloperDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="w-8 h-8 border-3 border-[#D29324] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DeveloperDetailContent />
    </Suspense>
  );
}
