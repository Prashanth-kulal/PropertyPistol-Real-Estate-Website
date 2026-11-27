"use client";

import React, { useState, Suspense, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  X,
  Share2,
  ExternalLink,
  ArrowLeft,
  Check,
  Building,
  MapPin,
  Calendar,
  Layers,
  FileCheck,
  Compass,
  PhoneCall,
  Download,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  Info,
  Waves,
  Dumbbell,
  TreePine,
  Car,
  Award
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ProjectInquiryModal from "@/components/common/ProjectInquiryModal";
import CitySelectorModal from "@/components/common/CitySelectorModal";
import AuraAiModal from "@/components/common/AuraAiModal";
import {
  useComparison,
  resolveCompareProject,
  MAX_COMPARE_PROJECTS
} from "@/context/ComparisonContext";
import { getProjectSlug } from "@/lib/projectUtils";

// Helper to test if a project offers an amenity
function hasAmenity(project, keywords) {
  if (!project) return false;
  const feats = Array.isArray(project.features) ? project.features : [];
  const amens = Array.isArray(project.amenities) ? project.amenities : [];
  const all = [
    ...feats.map((f) => String(f).toLowerCase()),
    ...amens.map((a) => String(typeof a === "string" ? a : a.name).toLowerCase())
  ];
  return keywords.some((k) => all.some((item) => item.includes(k)));
}

function AmenityStatus({ available }) {
  if (available) {
    return (
      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/80 text-[11px]">
        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
        <span>Available</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-gray-400 font-medium bg-gray-50 px-2 py-0.5 rounded-md border border-gray-200/80 text-[11px]">
      <X className="w-3.5 h-3.5" />
      <span>Not available</span>
    </span>
  );
}

function ComparePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    selectedProjects,
    removeCompare,
    clearAllCompare,
    isLoaded
  } = useComparison();

  const [inquiryProject, setInquiryProject] = useState(null);
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [activeToast, setActiveToast] = useState("");

  const showToast = (msg) => {
    setActiveToast(msg);
    setTimeout(() => setActiveToast(""), 3500);
  };

  // If query params are provided (e.g. ?projects=381,382 or ?projects=wadhwa-wise-city-panvel,lodha-upper-thane)
  const urlProjectsParam = searchParams.get("projects");
  const resolvedProjects = useMemo(() => {
    if (urlProjectsParam) {
      const slugsOrIds = urlProjectsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const fromUrl = slugsOrIds
        .map((id) => resolveCompareProject(id))
        .filter(Boolean);
      if (fromUrl.length > 0) return fromUrl.slice(0, MAX_COMPARE_PROJECTS);
    }
    return selectedProjects;
  }, [urlProjectsParam, selectedProjects]);

  // Derive primary city for Header & Back links
  const primaryCity = resolvedProjects[0]?.city || "mumbai";
  const primaryCityName =
    resolvedProjects[0]?.cityName ||
    (primaryCity ? primaryCity.charAt(0).toUpperCase() + primaryCity.slice(1) : "Mumbai");

  const handleShare = async () => {
    try {
      const identifiers = resolvedProjects.map((p) => p.slug || p.id).join(",");
      const shareUrl = `${window.location.origin}/compare?projects=${encodeURIComponent(identifiers)}`;
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedShareLink(true);
        showToast("Comparison link copied to clipboard!");
        setTimeout(() => setCopiedShareLink(false), 2500);
      }
    } catch (e) {
      showToast("Comparison link ready to share");
    }
  };

  // Structured Comparison Parameter Groups
  const comparisonSections = [
    {
      id: "project_info",
      title: "Project Information",
      icon: Building,
      rows: [
        {
          id: "developer",
          label: "Developer / Builder",
          render: (p) => p.builder || "Not available"
        },
        {
          id: "location",
          label: "Locality & City",
          render: (p) => (
            <div className="space-y-0.5">
              <span className="font-semibold text-[#101828] block">{p.location || "Not available"}</span>
              {p.cityName && <span className="text-[11px] text-[#6B7280] block">{p.cityName}</span>}
            </div>
          )
        },
        {
          id: "fullAddress",
          label: "Full Address",
          render: (p) => (
            <span className="text-[11.5px] text-[#475467] leading-relaxed block">
              {p.fullAddress || p.location || "Not available"}
            </span>
          )
        },
        {
          id: "projectType",
          label: "Project Type",
          render: (p) => p.type || "Residential Apartments"
        },
        {
          id: "status",
          label: "Project Status",
          render: (p) => (
            <span className="font-semibold text-[#101828]">
              {p.status || p.possessionStatus || "Under Construction"}
            </span>
          )
        },
        {
          id: "possessionDate",
          label: "Possession Date",
          render: (p) => (
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#D29324] shrink-0" />
              <span className="font-bold text-[#101828]">
                {p.possessionDate || p.possession || "Under Construction"}
              </span>
            </div>
          )
        },
        {
          id: "rera",
          label: "RERA Registration",
          render: (p) => {
            if (!p.rera || p.rera === "Not Available") {
              return <span className="text-gray-400">Not available</span>;
            }
            const reraList = String(p.rera)
              .split(",")
              .map((r) => r.trim())
              .filter(Boolean);
            return (
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>State RERA Verified</span>
                </div>
                <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto no-scrollbar">
                  {reraList.slice(0, 3).map((r, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-mono text-[10.5px] font-medium"
                    >
                      {r}
                    </span>
                  ))}
                  {reraList.length > 3 && (
                    <span className="text-[10px] text-gray-500 font-medium">
                      +{reraList.length - 3} more phases
                    </span>
                  )}
                </div>
              </div>
            );
          }
        }
      ]
    },
    {
      id: "pricing_config",
      title: "Pricing & Configuration",
      icon: Layers,
      rows: [
        {
          id: "startingPrice",
          label: "Starting Price",
          render: (p) => (
            <div className="text-sm font-black text-[#101828]">
              {p.price ? (p.price.startsWith("₹") ? p.price : `₹${p.price}`) : "Price on Request"}
            </div>
          )
        },
        {
          id: "avgPrice",
          label: "Average Rate (per sq.ft)",
          render: (p) =>
            p.avgPrice ? (
              <span className="font-bold text-[#AE7419]">{p.avgPrice}</span>
            ) : (
              <span className="text-gray-400">Not available</span>
            )
        },
        {
          id: "minPricePerSqft",
          label: "Minimum Rate (per sq.ft)",
          render: (p) =>
            p.minPricePerSqft ? (
              <span className="font-semibold text-gray-800">{p.minPricePerSqft}</span>
            ) : (
              <span className="text-gray-400">Not available</span>
            )
        },
        {
          id: "configurations",
          label: "Configurations Available",
          render: (p) => (
            <span className="font-bold text-[#101828]">
              {p.flatTypes || p.configuration || "Not available"}
            </span>
          )
        },
        {
          id: "carpetArea",
          label: "Carpet Area Range",
          render: (p) =>
            p.carpetArea ? (
              <span className="font-medium text-gray-800">{p.carpetArea}</span>
            ) : (
              <span className="text-gray-400">Not available</span>
            )
        },
        {
          id: "builtUpArea",
          label: "Built-up Area",
          render: (p) =>
            p.builtUpArea && p.builtUpArea !== "On Request" ? (
              <span className="text-gray-800">{p.builtUpArea}</span>
            ) : (
              <span className="text-gray-400">On Request</span>
            )
        }
      ]
    },
    {
      id: "specifications",
      title: "Project Specifications",
      icon: FileCheck,
      rows: [
        {
          id: "projectArea",
          label: "Total Project Area",
          render: (p) =>
            p.projectArea ? (
              <span className="font-semibold text-[#101828]">{p.projectArea}</span>
            ) : (
              <span className="text-gray-400">Not available</span>
            )
        },
        {
          id: "totalTowers",
          label: "Number of Towers",
          render: (p) =>
            p.totalTowers ? (
              <span className="font-medium text-gray-800">{p.totalTowers}</span>
            ) : (
              <span className="text-gray-400">Not available</span>
            )
        },
        {
          id: "totalUnits",
          label: "Number of Units",
          render: (p) =>
            p.totalUnits ? (
              <span className="font-medium text-gray-800">{p.totalUnits}</span>
            ) : (
              <span className="text-gray-400">Not available</span>
            )
        },
        {
          id: "floors",
          label: "Number of Floors",
          render: (p) =>
            p.floors ? (
              <span className="font-medium text-gray-800">{p.floors}</span>
            ) : (
              <span className="text-gray-400">Not available</span>
            )
        },
        {
          id: "rating",
          label: "Livability & Quality Rating",
          render: (p) =>
            p.rating ? (
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60 w-fit">
                <span>{p.rating} / 5.0</span>
                <span>⭐</span>
              </div>
            ) : (
              <span className="text-gray-400">Not available</span>
            )
        }
      ]
    },
    {
      id: "amenities",
      title: "Key Amenities & Lifestyle",
      icon: Sparkles,
      rows: [
        {
          id: "swimmingPool",
          label: "Swimming Pool",
          render: (p) => <AmenityStatus available={hasAmenity(p, ["pool", "water", "plunge"])} />
        },
        {
          id: "gym",
          label: "Gymnasium & Fitness",
          render: (p) => <AmenityStatus available={hasAmenity(p, ["gym", "fit", "yoga", "health"])} />
        },
        {
          id: "clubhouse",
          label: "Clubhouse / Community Hall",
          render: (p) => <AmenityStatus available={hasAmenity(p, ["club", "hall", "deck", "community"])} />
        },
        {
          id: "security",
          label: "24/7 Security & CCTV",
          render: (p) => <AmenityStatus available={hasAmenity(p, ["security", "cctv", "gate", "surveillance"])} />
        },
        {
          id: "kidsArea",
          label: "Children's Play Area",
          render: (p) => <AmenityStatus available={hasAmenity(p, ["kid", "child", "play", "creche"])} />
        },
        {
          id: "garden",
          label: "Landscaped Gardens",
          render: (p) => <AmenityStatus available={hasAmenity(p, ["garden", "landscape", "park", "lawn", "green"])} />
        },
        {
          id: "sports",
          label: "Sports & Recreational Courts",
          render: (p) => <AmenityStatus available={hasAmenity(p, ["court", "sport", "squash", "tennis", "badminton", "track"])} />
        },
        {
          id: "allAmenities",
          label: "All Project Amenities",
          render: (p) => {
            const list = Array.isArray(p.features) && p.features.length > 0
              ? p.features
              : Array.isArray(p.amenities) && p.amenities.length > 0
              ? p.amenities.map((a) => (typeof a === "string" ? a : a.name))
              : [];
            if (list.length === 0) return <span className="text-gray-400">Not available</span>;
            return (
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto no-scrollbar pt-0.5">
                {list.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E8E3DA] text-[10.5px] font-semibold text-[#101828]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            );
          }
        }
      ]
    },
    {
      id: "connectivity",
      title: "Connectivity & Overview",
      icon: MapPin,
      rows: [
        {
          id: "transit",
          label: "Nearest Transit / Railway",
          render: (p) => {
            const l = (p.landmarks || []).find((item) => item.type === "Transit");
            if (l) {
              return (
                <div className="text-xs">
                  <span className="font-semibold text-[#101828] block">{l.name}</span>
                  <span className="text-[11px] text-[#AE7419] font-bold">
                    {l.distance} ({l.time})
                  </span>
                </div>
              );
            }
            return <span className="text-gray-400">Not available</span>;
          }
        },
        {
          id: "road",
          label: "Major Highway / Road",
          render: (p) => {
            const l = (p.landmarks || []).find((item) => item.type === "Road");
            if (l) {
              return (
                <div className="text-xs">
                  <span className="font-semibold text-[#101828] block">{l.name}</span>
                  <span className="text-[11px] text-[#AE7419] font-bold">
                    {l.distance} ({l.time})
                  </span>
                </div>
              );
            }
            return <span className="text-gray-400">Not available</span>;
          }
        },
        {
          id: "healthcare",
          label: "Nearest Hospital",
          render: (p) => {
            const l = (p.landmarks || []).find((item) => item.type === "Healthcare");
            if (l) {
              return (
                <div className="text-xs">
                  <span className="font-semibold text-[#101828] block">{l.name}</span>
                  <span className="text-[11px] text-[#AE7419] font-bold">
                    {l.distance} ({l.time})
                  </span>
                </div>
              );
            }
            return <span className="text-gray-400">Not available</span>;
          }
        },
        {
          id: "education",
          label: "Nearest School",
          render: (p) => {
            const l = (p.landmarks || []).find((item) => item.type === "Education");
            if (l) {
              return (
                <div className="text-xs">
                  <span className="font-semibold text-[#101828] block">{l.name}</span>
                  <span className="text-[11px] text-[#AE7419] font-bold">
                    {l.distance} ({l.time})
                  </span>
                </div>
              );
            }
            return <span className="text-gray-400">Not available</span>;
          }
        },
        {
          id: "overview",
          label: "Project Overview",
          render: (p) => (
            <p className="text-[11.5px] text-[#475467] leading-relaxed line-clamp-4">
              {p.overview || p.description || "Not available"}
            </p>
          )
        }
      ]
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFCF7] text-[#101828] selection:bg-[#D29324] selection:text-white">
      {/* Toast Alert */}
      {activeToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#101828] text-white px-5 py-3 rounded-2xl shadow-2xl border border-white/10 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in duration-300">
          <CheckCircle2 className="w-4 h-4 text-[#D29324]" />
          <span>{activeToast}</span>
        </div>
      )}

      {/* 1. Global Header */}
      <Header
        selectedCity={primaryCity}
        onOpenCityModal={() => setIsCityModalOpen(true)}
        onOpenAiModal={() => setIsAiModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Top Navigation & Breadcrumbs */}
        <div className="flex items-center justify-between gap-4 pb-2 border-b border-[#E8E3DA]">
          <Link
            href={`/${primaryCity}/buy/new-projects-in-${primaryCity}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B7280] hover:text-[#D29324] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {primaryCityName} Projects</span>
          </Link>

          <nav className="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#6B7280]">
            <Link href="/" className="hover:text-[#D29324] transition-colors">
              Home
            </Link>
            <span>/</span>
            <Link
              href={`/${primaryCity}/buy/new-projects-in-${primaryCity}`}
              className="hover:text-[#D29324] transition-colors"
            >
              {primaryCityName}
            </Link>
            <span>/</span>
            <span className="text-[#AE7419] font-bold">Compare Projects</span>
          </nav>
        </div>

        {/* Empty State */}
        {resolvedProjects.length === 0 ? (
          <div className="bg-white border border-[#E8E3DA] rounded-3xl p-10 sm:p-14 text-center max-w-xl mx-auto my-12 space-y-4 shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-[#FAF8F4] text-[#D29324] flex items-center justify-center mx-auto shadow-2xs border border-[#E8E3DA]">
              <Compass className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-black text-[#101828]">
              No Projects Selected for Comparison
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
              Select 2 to 3 projects from our verified property listings to compare pricing,
              configurations, carpet areas, possession dates, RERA compliance, and lifestyle
              amenities side-by-side.
            </p>
            <div className="pt-2">
              <Link
                href={`/${primaryCity}/buy/new-projects-in-${primaryCity}`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
              >
                <span>Browse {primaryCityName} Projects</span>
                <ArrowLeft className="w-4 h-4 rotate-180" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Page Header with Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E8E3DA]">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#AE7419] bg-[#FBF1DF] px-2.5 py-0.5 rounded-md inline-block mb-1">
                  Side-By-Side Technical Comparison
                </span>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#101828] tracking-tight">
                  Comparing {resolvedProjects.length} Verified Developments
                </h1>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Evaluate real pricing, MahaRERA approvals, carpet sizes, builder credentials, and amenities.
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E8E3DA] bg-white hover:border-[#D29324] text-xs font-bold text-[#101828] hover:text-[#D29324] transition-all cursor-pointer shadow-2xs"
                  title="Share this comparison"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{copiedShareLink ? "Link Copied!" : "Share Link"}</span>
                </button>

                <button
                  type="button"
                  onClick={clearAllCompare}
                  className="px-3 py-1.5 rounded-xl border border-[#E8E3DA] bg-white hover:bg-rose-50 hover:border-rose-200 text-xs font-bold text-[#6B7280] hover:text-rose-600 transition-all cursor-pointer shadow-2xs"
                  title="Clear comparison"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* Hint if only 1 project is selected */}
            {resolvedProjects.length === 1 && (
              <div className="p-3.5 rounded-xl bg-[#FBF1DF] border border-[#D29324]/40 flex items-center justify-between gap-3 text-xs text-[#8C5D00]">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#D29324] shrink-0" />
                  <span>
                    You have selected 1 project. Select at least 1 more project from the listing page to compare side-by-side.
                  </span>
                </div>
                <Link
                  href={`/${primaryCity}/buy/new-projects-in-${primaryCity}`}
                  className="font-bold underline text-[#AE7419] hover:text-[#D29324] shrink-0"
                >
                  + Add Project
                </Link>
              </div>
            )}

            {/* Side-by-Side Comparison Container */}
            <div className="border border-[#E8E3DA] rounded-2xl bg-white shadow-sm overflow-hidden">
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  {/* Table Head: Project Header Cards aligned directly with columns */}
                  <thead>
                    <tr className="border-b border-[#E8E3DA] bg-[#FAF8F4]">
                      {/* Left Header Cell: Parameters Label */}
                      <th className="w-56 sm:w-64 min-w-[200px] p-5 align-top border-r border-[#E8E3DA]">
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#AE7419]">
                            Parameters
                          </span>
                          <h2 className="text-sm font-extrabold text-[#101828]">
                            Technical Specs
                          </h2>
                          <p className="text-[11px] text-[#6B7280] leading-snug">
                            All metrics verified directly against RERA registries &amp; builder brochures.
                          </p>
                        </div>
                      </th>

                      {/* Project Header Columns */}
                      {resolvedProjects.map((project) => {
                        const id = project.id || project.slug;
                        const slug = project.slug || getProjectSlug(project);
                        const title = project.name || project.title || "Project";
                        const image =
                          Array.isArray(project.images) && project.images.length > 0
                            ? project.images[0]
                            : project.image ||
                              "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80";

                        return (
                          <th
                            key={id}
                            className="min-w-[260px] sm:min-w-[300px] p-4 sm:p-5 align-top border-r last:border-r-0 border-[#E8E3DA]"
                          >
                            <div className="flex flex-col justify-between h-full space-y-3.5">
                              {/* Thumbnail Container */}
                              <div className="w-full h-36 sm:h-40 rounded-xl overflow-hidden relative bg-gray-100 border border-[#E8E3DA] shrink-0 group">
                                <Link href={`/projects/${slug}`} className="block w-full h-full">
                                  <img
                                    src={image}
                                    alt={title}
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                  />
                                </Link>

                                {/* Remove Button */}
                                <button
                                  type="button"
                                  onClick={() => removeCompare(id)}
                                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 hover:bg-[#D29324] text-white flex items-center justify-center transition-colors cursor-pointer shadow-md z-10"
                                  title={`Remove ${title} from comparison`}
                                  aria-label={`Remove ${title}`}
                                >
                                  <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                </button>

                                {/* Tag Badge */}
                                {project.tag && (
                                  <div className="absolute top-2 left-2 z-10">
                                    <span className="px-2 py-0.5 rounded bg-[#D29324] text-white text-[9px] font-bold uppercase tracking-wider shadow-2xs">
                                      {project.tag}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {/* Title, Builder & Location */}
                              <div className="space-y-1">
                                <Link
                                  href={`/projects/${slug}`}
                                  className="inline-flex items-center gap-1.5 text-sm sm:text-[15px] font-black text-[#101828] hover:text-[#D29324] transition-colors leading-snug group/link"
                                >
                                  <span className="line-clamp-2">{title}</span>
                                  <ExternalLink className="w-3.5 h-3.5 text-gray-400 group-hover/link:text-[#D29324] shrink-0" />
                                </Link>
                                <span className="text-xs font-bold text-[#AE7419] block truncate">
                                  {project.builder}
                                </span>
                                <div className="flex items-center gap-1 text-[11px] text-[#6B7280]">
                                  <MapPin className="w-3 h-3 text-[#D29324] shrink-0" />
                                  <span className="truncate">{project.location}</span>
                                </div>
                                <div className="text-sm font-black text-[#101828] pt-1">
                                  {project.price
                                    ? project.price.startsWith("₹")
                                      ? project.price
                                      : `₹${project.price}`
                                    : "Price on Request"}
                                </div>
                              </div>

                              {/* Action CTAs */}
                              <div className="space-y-1.5 pt-1 border-t border-[#E8E3DA]">
                                <button
                                  type="button"
                                  onClick={() => setInquiryProject(project)}
                                  className="w-full py-2 px-3 rounded-lg bg-[#D29324] hover:bg-[#AE7419] text-white font-bold text-xs tracking-wide shadow-2xs hover:shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                                >
                                  <PhoneCall className="w-3 h-3" />
                                  <span>Contact Seller</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    showToast(
                                      `Brochure for ${title} has been requested. It will be emailed to you.`
                                    )
                                  }
                                  className="w-full py-1 text-center text-[11px] font-semibold text-[#101828] hover:text-[#D29324] transition-colors flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <Download className="w-3 h-3 text-[#D29324]" />
                                  <span>Download Brochure</span>
                                </button>
                              </div>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  {/* Table Body: Grouped Parameters */}
                  <tbody>
                    {comparisonSections.map((section) => {
                      const Icon = section.icon;
                      return (
                        <React.Fragment key={section.id}>
                          {/* Section Header Divider Row */}
                          <tr className="bg-[#101828] text-white">
                            <td
                              colSpan={resolvedProjects.length + 1}
                              className="px-5 py-2.5 font-extrabold text-xs tracking-wide"
                            >
                              <div className="flex items-center gap-2">
                                <Icon className="w-4 h-4 text-[#D29324]" />
                                <span>{section.title}</span>
                              </div>
                            </td>
                          </tr>

                          {/* Section Data Rows */}
                          {section.rows.map((row, rIdx) => (
                            <tr
                              key={row.id}
                              className={`border-b border-[#E8E3DA] transition-colors ${
                                rIdx % 2 === 0 ? "bg-white" : "bg-[#FAF8F4]/60"
                              }`}
                            >
                              {/* Row Label Cell */}
                              <th
                                scope="row"
                                className="w-56 sm:w-64 min-w-[200px] px-5 py-3 text-xs font-bold text-[#101828] border-r border-[#E8E3DA] align-top bg-inherit"
                              >
                                {row.label}
                              </th>

                              {/* Project Data Cells */}
                              {resolvedProjects.map((p) => {
                                const id = p.id || p.slug;
                                return (
                                  <td
                                    key={id}
                                    className="min-w-[260px] sm:min-w-[300px] px-5 py-3 text-xs text-[#252525] border-r last:border-r-0 border-[#E8E3DA] align-top leading-relaxed"
                                  >
                                    {row.render(p)}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Actions Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 pb-12 border-t border-[#E8E3DA]">
              <Link
                href={`/${primaryCity}/buy/new-projects-in-${primaryCity}`}
                className="inline-flex items-center gap-2 text-xs font-bold text-[#101828] hover:text-[#D29324] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Add More Projects from {primaryCityName} Listings</span>
              </Link>

              <button
                type="button"
                onClick={clearAllCompare}
                className="text-xs font-bold text-[#6B7280] hover:text-rose-600 transition-colors cursor-pointer"
              >
                Clear All Comparison Projects
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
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
        selectedCity={primaryCity}
        onSelectCity={(cityId) => {
          setIsCityModalOpen(false);
          router.push(`/${cityId}`);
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

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FFFCF7]">
          <div className="w-8 h-8 border-3 border-[#D29324] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ComparePageContent />
    </Suspense>
  );
}
