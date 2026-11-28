"use client";

import React, { useState, useMemo, Suspense, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import CategoryListingPage from "@/components/category/CategoryListingPage";
import {
  MapPin,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Building,
  Sparkles,
  ArrowRight,
  Award,
  Crown,
  CheckCircle2,
  HelpCircle,
  Clock,
  ChevronDown
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PropertiesForSalePreFooter from "@/components/common/PropertiesForSalePreFooter";
import HeroBanner from "@/components/home/HeroBanner";
import AuraShots from "@/components/home/AuraShots";
import ConsultationForm from "@/components/home/ConsultationForm";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import CitySelectorModal from "@/components/common/CitySelectorModal";
import ProjectInquiryModal from "@/components/common/ProjectInquiryModal";
import EmiCalculatorModal from "@/components/common/EmiCalculatorModal";
import UnitConverterModal from "@/components/common/UnitConverterModal";
import AuraAiModal from "@/components/common/AuraAiModal";
import CommuteTimeModal from "@/components/common/CommuteTimeModal";
import PropertyListingCard from "@/components/category/PropertyListingCard";
import DeveloperCard from "@/components/common/DeveloperCard";
import { DEVELOPERS } from "@/data/siteConstants";
import { getDeveloperBySlug } from "@/data/developersData";
import {
  CITIES,
  getCityDetails,
  getPropertiesForCity
} from "@/data/cityData";

function CityPageContent() {
  const params = useParams();
  const router = useRouter();

  // Normalize city parameter
  const rawCityParam = params?.city;
  const cityParam = Array.isArray(rawCityParam) ? rawCityParam[0] : rawCityParam || "mumbai";
  const cityId = cityParam.toLowerCase().trim();

  // Find matching city in registered CITIES
  const matchedCity = useMemo(() => {
    return CITIES.find(
      (c) => c.id.toLowerCase() === cityId || c.name.toLowerCase() === cityId.replace(/-/g, " ")
    );
  }, [cityId]);

  const cityData = useMemo(() => {
    return getCityDetails(matchedCity ? matchedCity.id : cityId);
  }, [matchedCity, cityId]);

  const cityProperties = useMemo(() => {
    return getPropertiesForCity(matchedCity ? matchedCity.id : cityId);
  }, [matchedCity, cityId]);

  const featuredDevelopers = useMemo(() => {
    return DEVELOPERS.map((siteDev) => {
      const fullDev = getDeveloperBySlug(siteDev.slug);
      return {
        ...fullDev,
        ...siteDev,
        aboutUs: fullDev?.aboutUs || `${siteDev.name} is a leading RERA-registered real estate developer with a proven track record.`,
        featuredProjects: (fullDev?.featuredProjects && fullDev.featuredProjects.length > 0)
          ? fullDev.featuredProjects
          : [
              {
                title: `${siteDev.name} Signature`,
                price: "Price on Request",
                image: "/images/placeholder-property.jpg"
              }
            ]
      };
    });
  }, []);

  // If query filter parameters are present (e.g. ?bhk=2, ?locality=Baner, ?developer=Godrej),
  // immediately render the city listing page with the corresponding filters active
  const searchParams = useSearchParams();
  const bhkParam = searchParams?.get("bhk");
  const localityParam = searchParams?.get("locality");
  const developerParam = searchParams?.get("developer");
  const qParam = searchParams?.get("search") || searchParams?.get("q");

  const hasFilterParams = Boolean(bhkParam || localityParam || developerParam || qParam);

  if (hasFilterParams) {
    return (
      <CategoryListingPage
        cityId={matchedCity ? matchedCity.id : cityId}
        categorySlug="projects"
      />
    );
  }

  // Modals state
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isEmiModalOpen, setIsEmiModalOpen] = useState(false);
  const [isConverterModalOpen, setIsConverterModalOpen] = useState(false);
  const [isCommuteModalOpen, setIsCommuteModalOpen] = useState(false);
  const [inquiryProject, setInquiryProject] = useState(null);

  // Search query & filtering
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocality, setSelectedLocality] = useState("");
  const [activeFaqIndex, setActiveFaqIndex] = useState(0);
  const [toastMessage, setToastMessage] = useState("");

  // Card carousel image state tracking
  const [activeImageIndexes, setActiveImageIndexes] = useState({});

  const handleNextImage = (projId, total, e) => {
    e.stopPropagation();
    setActiveImageIndexes((prev) => ({
      ...prev,
      [projId]: ((prev[projId] || 0) + 1) % total
    }));
  };

  const handlePrevImage = (projId, total, e) => {
    e.stopPropagation();
    setActiveImageIndexes((prev) => ({
      ...prev,
      [projId]: ((prev[projId] || 0) - 1 + total) % total
    }));
  };

  // Sliders refs
  const trendingSliderRef = useRef(null);
  const featuredSliderRef = useRef(null);
  const newProjectsSliderRef = useRef(null);
  const localitiesSliderRef = useRef(null);
  const developersSliderRef = useRef(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const scrollSlider = (ref, offset) => {
    if (ref.current) {
      ref.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  // Filter properties by search or locality (100% exact original selection logic)
  const displayedTrending = useMemo(() => {
    let list = [...cityProperties];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.builder.toLowerCase().includes(q) ||
          (p.locality && p.locality.toLowerCase().includes(q)) ||
          p.location.toLowerCase().includes(q)
      );
    }
    if (selectedLocality) {
      const locQ = selectedLocality.toLowerCase();
      list = list.filter((p) => (p.locality && p.locality.toLowerCase().includes(locQ)) || p.location.toLowerCase().includes(locQ));
    }
    if (!searchQuery.trim() && !selectedLocality && list.length > 24) {
      return list.slice(0, 24);
    }
    return list;
  }, [cityProperties, searchQuery, selectedLocality]);

  // Featured and New projects subsets
  const displayedFeatured = useMemo(() => {
    return cityProperties
      .filter((p) => p.tag === "Featured" || p.status === "Ready to Move" || (p.priceNumeric && p.priceNumeric >= 30000000))
      .slice(0, 12);
  }, [cityProperties]);

  const displayedNewLaunches = useMemo(() => {
    return cityProperties
      .filter((p) => p.status === "New Launch" || p.status === "Under Construction")
      .slice(0, 12);
  }, [cityProperties]);

  // If unknown city with no match
  if (!matchedCity && cityProperties.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-white text-[#252525]">
        <Header
          selectedCity="mumbai"
          onOpenCityModal={() => setIsCityModalOpen(true)}
          onOpenAiModal={() => setIsAiModalOpen(true)}
        />
        <main className="max-w-4xl mx-auto px-4 py-16 text-center space-y-6 flex-1 flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-3xl bg-[#FBF1DF] text-[#D29324] flex items-center justify-center mx-auto shadow-sm">
            <MapPin className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-extrabold text-[#252525]">
            City Not Found: &ldquo;{cityParam}&rdquo;
          </h1>
          <p className="text-sm text-[#6B7280] max-w-lg leading-relaxed">
            We currently curate exclusive, verified zero-brokerage properties across 18 major metropolitan hubs in India &amp; UAE. Please explore one of our top active metros below:
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-4 max-w-2xl">
            {CITIES.map((c) => (
              <Link
                key={c.id}
                href={`/${c.id}`}
                className="px-4 py-2 rounded-xl bg-[#FAF8F4] border border-[#E8E3DA] text-xs font-bold text-[#252525] hover:border-[#D29324] hover:text-[#AE7419] transition-all shadow-xs"
              >
                {c.name}
              </Link>
            ))}
          </div>
          <div className="pt-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D29324] text-white text-xs font-bold hover:bg-[#AE7419] transition-all shadow-md"
            >
              <span>Back to AuraLiving Home</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Horizontal Property Card Renderer (54% info on left, 46% imagery on right)
  const renderHorizontalPropertyCard = (project) => {
    return (
      <div
        key={project.id}
        className="shrink-0"
        style={{
          width: 'min(480px, 88vw)',
          minWidth: 'min(480px, 88vw)',
          maxWidth: '480px',
          height: '220px',
          maxHeight: '220px',
          flexShrink: 0
        }}
      >
        <PropertyListingCard
          project={project}
          activeIdx={activeImageIndexes[project.id] || 0}
          onPrevImage={handlePrevImage}
          onNextImage={handleNextImage}
          onInquiry={(proj) => setInquiryProject(proj)}
          viewMode="grid"
          isCarousel={true}
        />
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#252525] selection:bg-[#D29324] selection:text-white">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#252525] text-white px-5 py-3 rounded-2xl shadow-2xl border border-white/10 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in duration-300">
          <CheckCircle2 className="w-4 h-4 text-[#D29324]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Global Header with Selected City */}
      <Header
        selectedCity={matchedCity ? matchedCity.id : cityId}
        onOpenCityModal={() => setIsCityModalOpen(true)}
        onOpenAiModal={() => setIsAiModalOpen(true)}
        onSearchQuery={(q) => setSearchQuery(q)}
      />

      {/* 2. Hero Banner & Search Area (Pre-selected to this City) */}
      <HeroBanner
        selectedCity={matchedCity ? matchedCity.id : cityId}
        isCityPage={true}
        onSelectCity={(newCityId) => router.push(`/${newCityId}`)}
        onOpenCityModal={() => setIsCityModalOpen(true)}
        onOpenAiModal={() => setIsAiModalOpen(true)}
        onOpenCommuteModal={() => setIsCommuteModalOpen(true)}
        onSearch={(query) => setSearchQuery(query)}
      />

      {/* 3. Breadcrumbs */}
      <div className="bg-[#FAF8F4] border-b border-[#E8E3DA] py-2 sm:py-2.5">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-2 text-xs font-semibold text-[#6B7280]">
            <Link href="/" className="hover:text-[#D29324] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-[#AE7419] font-bold capitalize">
              {cityData.name}
            </span>
          </nav>
        </div>
      </div>

      {/* 4. EXPLORE CATEGORIES IN [CITY] SECTION */}
      <section className="py-6 sm:py-7 lg:py-8 bg-[#FAF8F4] border-b border-[#E8E3DA]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-4 sm:mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FBF1DF] border border-[#D29324]/40 text-[#AE7419] text-[11px] font-semibold mb-1">
                <Sparkles className="w-3.5 h-3.5 text-[#D29324]" />
                <span>Verified Classifications</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#252525] tracking-tight">
                Explore Categories in {cityData.name}
              </h2>
              <p className="text-xs sm:text-[13px] text-[#6B7280] mt-0.5">
                Navigate directly to verified developments by handover status, RERA audit, or builder allocations.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
            {[
              {
                title: "New Projects",
                slug: `new-projects-in-${cityData.id}`,
                desc: "Upcoming & newly launched residential towers",
                icon: Building,
                badge: "Pre-Launch Offers"
              },
              {
                title: "Ready to Move",
                slug: `ready-to-move-properties-in-${cityData.id}`,
                desc: "100% completed homes with OC & zero GST",
                icon: CheckCircle2,
                badge: "Immediate Handover"
              },
              {
                title: "Under Construction",
                slug: `under-construction-properties-in-${cityData.id}`,
                desc: "Ongoing developments with milestone plans",
                icon: Clock,
                badge: "High Appreciation"
              },
              {
                title: "RERA Compliant",
                slug: `rera-compliant-properties-in-${cityData.id}`,
                desc: "State RERA audited & carpet guaranteed",
                icon: ShieldCheck,
                badge: "100% Verified"
              },
              {
                title: "Developer Listings",
                slug: `developer-listings-in-${cityData.id}`,
                desc: "Direct Grade-A builder allocations",
                icon: Crown,
                badge: "Direct Allotment"
              }
            ].map((cat, idx) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={idx}
                  href={`/${cityData.id}/buy/${cat.slug}`}
                  className="bg-white rounded-xl border border-[#E8E3DA] p-3.5 sm:p-4 shadow-2xs hover:border-[#D29324] hover:shadow-md transition-all flex flex-col justify-between space-y-2.5 group cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="w-8 h-8 rounded-lg bg-[#FAF8F4] group-hover:bg-[#FBF1DF] text-[#D29324] flex items-center justify-center transition-colors shadow-2xs">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#AE7419] bg-[#FBF1DF] px-1.5 py-0.5 rounded">
                        {cat.badge}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-xs sm:text-[13px] font-black text-[#252525] group-hover:text-[#AE7419] transition-colors">
                        {cat.title}
                      </h3>
                      <p className="text-[10.5px] sm:text-[11px] text-[#6B7280] leading-snug mt-0.5">
                        {cat.desc}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#E8E3DA] flex items-center justify-between text-[11px] font-bold text-[#AE7419]">
                    <span>Explore &rarr;</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. SECTION 1: Trending Projects in [City] (Horizontal Property Cards) */}
      <section className="py-6 sm:py-7 lg:py-8 bg-white border-b border-[#E8E3DA]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-4 sm:mb-5">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#D29324] uppercase tracking-wider mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Zero Brokerage Portfolio</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#252525] tracking-tight">
                Trending Projects in {cityData.name}
              </h2>
              <p className="text-xs sm:text-[13px] text-[#6B7280] mt-0.5">
                Handpicked verified developments in {cityData.name} with direct builder pricing.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href={`/${matchedCity ? matchedCity.id : cityId}/buy/projects`}
                className="text-xs font-bold text-[#AE7419] hover:text-[#D29324] transition-colors hidden sm:block"
              >
                View All &rarr;
              </Link>

              {/* Slider Arrows */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollSlider(trendingSliderRef, -520)}
                  className="w-8 h-8 rounded-full bg-[#FAF8F4] hover:bg-[#FBF1DF] border border-[#E8E3DA] text-gray-700 hover:text-[#AE7419] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                  aria-label="Previous"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollSlider(trendingSliderRef, 520)}
                  className="w-8 h-8 rounded-full bg-[#D29324] hover:bg-[#AE7419] text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                  aria-label="Next"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Project Cards Carousel Track */}
          <div
            ref={trendingSliderRef}
            className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto scroll-smooth no-scrollbar pb-3 pt-1"
          >
            {displayedTrending.map(renderHorizontalPropertyCard)}
          </div>
        </div>
      </section>

      {/* 6. SECTION 2: Exclusive Deals in [City] */}
      <section className="py-6 sm:py-7 lg:py-8 bg-[#FAF8F4] border-b border-[#E8E3DA]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-4 sm:mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FBF1DF] border border-[#D29324]/40 text-[#AE7419] text-[11px] font-semibold mb-1">
                <Crown className="w-3.5 h-3.5 text-[#D29324]" />
                <span>AuraLiving Signature</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#252525] tracking-tight">
                Exclusive Deals in {cityData.name}
              </h2>
              <p className="text-xs sm:text-[13px] text-[#6B7280] mt-0.5">
                Limited allotment inventory and luxury waterfront penthouses in {cityData.name}.
              </p>
            </div>

            <Link
              href={`/projects?city=${matchedCity ? matchedCity.id : cityId}`}
              className="text-xs font-bold text-[#AE7419] hover:text-[#D29324] transition-colors hidden sm:block"
            >
              View All &rarr;
            </Link>
          </div>

          {/* Exclusive Spotlight Showcase Card */}
          <div className="bg-white rounded-2xl border border-[#E8E3DA] shadow-md overflow-hidden lg:h-[310px]">
            <div className="grid grid-cols-1 lg:grid-cols-12 h-full items-stretch">
              <div className="lg:col-span-7 relative h-[220px] sm:h-[260px] lg:h-full overflow-hidden group">
                <img
                  src={cityProperties[0]?.images?.[1] || cityData.heroImage}
                  alt={cityData.name}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute top-3.5 left-3.5">
                  <span className="px-3 py-1 rounded-full bg-[#D29324] text-white text-[11px] font-bold tracking-wider uppercase shadow-md flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Exclusive Pre-Launch</span>
                  </span>
                </div>
                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <span className="text-[11px] text-[#FFE2A7] font-bold block mb-0.5">
                    Direct Builder Allotment
                  </span>
                  <h3 className="text-lg sm:text-xl font-black">
                    {cityProperties[0]?.name || `Signature Horizon ${cityData.name}`}
                  </h3>
                  <p className="text-[11px] text-gray-200 mt-0.5">
                    {cityProperties[0]?.location || cityData.name} &bull; Zero Brokerage Guaranteed
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between bg-gradient-to-b from-white to-[#FAF8F4] h-full space-y-3">
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#AE7419] bg-[#FBF1DF] px-2 py-0.5 rounded inline-block">
                    Limited Tier Units
                  </span>
                  <h4 className="text-base sm:text-lg font-extrabold text-[#252525] leading-tight">
                    VIP Access &amp; Spot Booking Benefits
                  </h4>
                  <p className="text-[11.5px] text-[#6B7280] leading-relaxed">
                    Enjoy privileged pre-launch rates, customized payment milestones, and dedicated relationship manager site tours across {cityData.name}.
                  </p>

                  <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-[#E8E3DA] text-xs">
                    <div>
                      <span className="text-[10px] text-[#6B7280] block">Avg. Capital Gain</span>
                      <span className="text-sm sm:text-base font-extrabold text-[#252525]">{cityData.appreciationRate}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#6B7280] block">Gross Rental Yield</span>
                      <span className="text-sm sm:text-base font-extrabold text-[#252525]">{cityData.rentalYield}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#E8E3DA]">
                  <button
                    type="button"
                    onClick={() => {
                      setInquiryProject({
                        id: `exclusive-${cityData.id}`,
                        name: `Exclusive Deals in ${cityData.name}`,
                        city: cityData.name
                      });
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Request VIP Allotment Callback</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. SECTION 3: Featured Projects in [City] (Horizontal Property Cards) */}
      {displayedFeatured.length > 0 && (
        <section className="py-6 sm:py-7 lg:py-8 bg-white border-b border-[#E8E3DA]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between mb-4 sm:mb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#252525] tracking-tight">
                  Featured Projects in {cityData.name}
                </h2>
                <p className="text-xs sm:text-[13px] text-[#6B7280] mt-0.5">
                  Top-rated gated residential communities with high livability scores.
                </p>
              </div>

            <div className="flex items-center gap-3">
              <Link
                href={`/${matchedCity ? matchedCity.id : cityId}/buy/featured-projects`}
                className="text-xs font-bold text-[#AE7419] hover:text-[#D29324] transition-colors hidden sm:block"
              >
                View All &rarr;
              </Link>

              {/* Slider Arrows */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollSlider(featuredSliderRef, -520)}
                  className="w-8 h-8 rounded-full bg-[#FAF8F4] hover:bg-[#FBF1DF] border border-[#E8E3DA] text-gray-700 hover:text-[#AE7419] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                  aria-label="Previous"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollSlider(featuredSliderRef, 520)}
                  className="w-8 h-8 rounded-full bg-[#D29324] hover:bg-[#AE7419] text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                  aria-label="Next"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            </div>

            <div
              ref={featuredSliderRef}
              className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto scroll-smooth no-scrollbar pb-3 pt-1"
            >
              {displayedFeatured.map(renderHorizontalPropertyCard)}
            </div>
          </div>
        </section>
      )}

      {/* 8. SECTION 4: New Projects in [City] (Horizontal Property Cards) */}
      {displayedNewLaunches.length > 0 && (
        <section className="py-6 sm:py-7 lg:py-8 bg-[#FAF8F4] border-b border-[#E8E3DA]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between mb-4 sm:mb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#252525] tracking-tight">
                  New Projects in {cityData.name}
                </h2>
                <p className="text-xs sm:text-[13px] text-[#6B7280] mt-0.5">
                  Newly launched residential towers and upcoming handovers in {cityData.name}.
                </p>
              </div>

            <div className="flex items-center gap-3">
              <Link
                href={`/${matchedCity ? matchedCity.id : cityId}/buy/new-projects`}
                className="text-xs font-bold text-[#AE7419] hover:text-[#D29324] transition-colors hidden sm:block"
              >
                View All &rarr;
              </Link>

              {/* Slider Arrows */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollSlider(newProjectsSliderRef, -520)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-[#FBF1DF] border border-[#E8E3DA] text-gray-700 hover:text-[#AE7419] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                  aria-label="Previous"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollSlider(newProjectsSliderRef, 520)}
                  className="w-8 h-8 rounded-full bg-[#D29324] hover:bg-[#AE7419] text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                  aria-label="Next"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            </div>

            <div
              ref={newProjectsSliderRef}
              className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto scroll-smooth no-scrollbar pb-3 pt-1"
            >
              {displayedNewLaunches.map(renderHorizontalPropertyCard)}
            </div>
          </div>
        </section>
      )}

      {/* 9. SECTION 5: Top Localities in [City] */}
      <section id="top-localities" className="py-6 sm:py-7 lg:py-8 bg-white border-b border-[#E8E3DA]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-4 sm:mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FBF1DF] border border-[#D29324]/40 text-[#AE7419] text-[11px] font-semibold mb-1">
                <MapPin className="w-3.5 h-3.5 text-[#D29324]" />
                <span>Micro-Market Insights</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#252525] tracking-tight">
                Top Localities in {cityData.name}
              </h2>
              <p className="text-xs sm:text-[13px] text-[#6B7280] mt-0.5">
                Explore real estate pricing and active developments across prime neighborhoods in {cityData.name}.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollSlider(localitiesSliderRef, -300)}
                className="w-8 h-8 rounded-full bg-[#FAF8F4] hover:bg-[#FBF1DF] border border-[#E8E3DA] text-gray-700 hover:text-[#AE7419] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                aria-label="Previous"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollSlider(localitiesSliderRef, 300)}
                className="w-8 h-8 rounded-full bg-[#D29324] hover:bg-[#AE7419] text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                aria-label="Next"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Horizontal Localities Track linking directly to filtered listing page */}
          <div
            ref={localitiesSliderRef}
            className="flex items-stretch gap-3.5 sm:gap-4 overflow-x-auto scroll-smooth no-scrollbar pb-3 pt-1"
          >
            {cityData.localities.map((loc, idx) => {
              const locSlug = (loc.slug || loc.name || "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/(^-|-$)/g, "");
              return (
                <Link
                  key={idx}
                  href={`/${cityData.id}/buy/projects-in-${locSlug}`}
                  className="w-[190px] sm:w-[220px] shrink-0 bg-[#FAF8F4] rounded-xl p-3.5 sm:p-4 border border-[#E8E3DA] hover:border-[#D29324] hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between space-y-2.5"
                >
                  <div className="space-y-1">
                    <span className="text-[9.5px] font-bold text-[#AE7419] bg-[#FBF1DF] px-2 py-0.5 rounded inline-block">
                      {loc.tag || "Prime Hub"}
                    </span>
                    <h4 className="text-sm sm:text-[15px] font-extrabold text-[#252525] group-hover:text-[#AE7419] transition-colors truncate">
                      {loc.name}
                    </h4>
                  </div>

                  <div className="pt-2 border-t border-[#E8E3DA] text-xs">
                    <span className="font-extrabold text-[#252525] block">
                      {loc.avgPrice}
                    </span>
                    <span className="text-[10px] text-[#6B7280]">
                      Avg price per sq.ft.
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-bold text-[#AE7419] pt-1">
                    <span>{loc.projects} Projects</span>
                    <span className="group-hover:translate-x-1 transition-transform">&rarr;</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. SECTION 6: Featured Developers in [City] (Redesigned matching Homepage) */}
      <section id="featured-developers" className="py-6 sm:py-7 lg:py-8 bg-[#FAF8F4] border-b border-[#E8E3DA]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-4 sm:mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FBF1DF] border border-[#D29324]/40 text-[#AE7419] text-[11px] font-semibold mb-1">
                <Award className="w-3.5 h-3.5 text-[#D29324]" />
                <span>Tier-1 Construction Quality</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#252525] tracking-tight">
                Featured Developers in {cityData.name}
              </h2>
              <p className="text-xs sm:text-[13px] text-[#6B7280] mt-0.5">
                Direct partnerships with leading RERA-registered developers active in {cityData.name}.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/developers"
                className="text-xs font-bold text-[#AE7419] hover:text-[#D29324] transition-colors hidden sm:block"
              >
                View All Developers &rarr;
              </Link>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollSlider(developersSliderRef, -320)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-[#FBF1DF] border border-[#E8E3DA] text-gray-700 hover:text-[#AE7419] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                  aria-label="Previous Developers"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollSlider(developersSliderRef, 320)}
                  className="w-8 h-8 rounded-full bg-[#D29324] hover:bg-[#AE7419] text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                  aria-label="Next Developers"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div
            ref={developersSliderRef}
            className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto scroll-smooth no-scrollbar pb-3 pt-1"
          >
            {featuredDevelopers.map((dev) => (
              <DeveloperCard
                key={dev.slug}
                developer={dev}
                cityName={cityData.name}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 11. SECTION 7: PropertyPistol Shots / AuraShots */}
      <div className="bg-white border-b border-[#E8E3DA]">
        <AuraShots
          onOpenEmi={() => setIsEmiModalOpen(true)}
          onOpenConverter={() => setIsConverterModalOpen(true)}
          onOpenConsultation={() => {
            const el = document.getElementById("consultation_form");
            if (el) el.scrollIntoView({ behavior: "smooth" });
          }}
        />
      </div>

      {/* 12. SECTION 8: FREE Expert Consultation matching PropertyPistol id="consultation_form" */}
      <div className="bg-[#FAF8F4] border-b border-[#E8E3DA]">
        <ConsultationForm selectedCity={matchedCity ? matchedCity.id : cityId} />
      </div>

      {/* 13. SECTION 9: Frequently Asked Questions about [City] */}
      {cityData.faqs && cityData.faqs.length > 0 && (
        <section id="faq0" className="py-7 sm:py-8 lg:py-9 bg-white border-b border-[#E8E3DA]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-5 sm:mb-6">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FBF1DF] border border-[#D29324]/40 text-[#AE7419] text-[11px] font-semibold mb-1">
                <HelpCircle className="w-3.5 h-3.5 text-[#D29324]" />
                <span>Local Market Knowledge</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#252525] tracking-tight">
                Frequently Asked Questions
              </h2>
              <p className="text-xs sm:text-[13px] text-[#6B7280] mt-0.5">
                Everything you need to know about buying real estate, registration, and documentation in {cityData.name}.
              </p>
            </div>

            <div className="space-y-2 sm:space-y-2.5">
              {cityData.faqs.map((faq, idx) => {
                const isOpen = activeFaqIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`border rounded-xl overflow-hidden transition-all ${
                      isOpen
                        ? "border-[#D29324] bg-white shadow-xs"
                        : "border-[#E8E3DA] bg-[#FAF8F4] hover:border-gray-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveFaqIndex(isOpen ? -1 : idx)}
                      className="w-full px-4 sm:px-4.5 py-3 sm:py-3.5 text-left flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <span className="text-xs sm:text-sm font-bold text-[#252525]">
                        {faq.q}
                      </span>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-transform ${
                          isOpen
                            ? "bg-[#D29324] text-white rotate-180"
                            : "bg-white text-gray-500 border border-[#E8E3DA]"
                        }`}
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </div>
                    </button>
                    {isOpen && (
                      <div className="px-4 sm:px-4.5 pb-3.5 pt-1 text-xs text-[#6B7280] leading-relaxed border-t border-[#E8E3DA] bg-white">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 14. SECTION 10: Testimonials */}
      <div className="bg-[#FAF8F4] border-b border-[#E8E3DA]">
        <TestimonialsSection />
      </div>

      {/* Pre-Footer Locality Links */}
      <div className="bg-white">
        <PropertiesForSalePreFooter cityId={matchedCity ? matchedCity.id : cityId} />
      </div>

      {/* 15. Global Footer */}
      <Footer />

      {/* --- Interactive Modals --- */}
      <CitySelectorModal
        isOpen={isCityModalOpen}
        onClose={() => setIsCityModalOpen(false)}
        selectedCity={matchedCity ? matchedCity.id : cityId}
        onSelectCity={(newCityId) => {
          setIsCityModalOpen(false);
          router.push(`/${newCityId}`);
        }}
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

      <CommuteTimeModal
        isOpen={isCommuteModalOpen}
        onClose={() => setIsCommuteModalOpen(false)}
        cityId={matchedCity ? matchedCity.id : cityId}
      />
    </div>
  );
}

export default function CityPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="w-8 h-8 border-3 border-[#D29324] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <CityPageContent />
    </Suspense>
  );
}
