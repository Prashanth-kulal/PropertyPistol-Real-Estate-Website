"use client";

import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
  Suspense,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Building2,
  MapPin,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  PhoneCall,
  Calendar,
  Share2,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
  Calculator,
  Download,
  Heart,
  Layers,
  Train,
  Plane,
  Building,
  GraduationCap,
  Activity,
  Waves,
  Zap,
  Trophy,
  Smile,
  ExternalLink,
  ArrowRight,
  X,
  ChevronDown,
  ChevronUp,
  Phone,
  Mail,
  User,
  Home,
  Star,
  Car,
  Trees,
  Dumbbell,
  PlayCircle,
  Wifi,
  Utensils,
  Shield,
  Clock,
  IndianRupee,
  Info,
  Maximize2,
  SquareStack,
  Compass,
  TrendingUp,
  Check,
  ShoppingBag,
  Navigation,
  Eye,
  Scan,
} from "lucide-react";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PropertiesForSalePreFooter from "@/components/common/PropertiesForSalePreFooter";
import CitySelectorModal from "@/components/common/CitySelectorModal";
import AuraAiModal from "@/components/common/AuraAiModal";
import WishlistButton from "@/components/common/WishlistButton";
import { useWishlist } from "@/context/WishlistContext";

import {
  getProjectBySlug,
  getProjectSlug,
  CANONICAL_PROJECTS,
} from "@/data/projectsData";
import LocationMapSection from "@/components/project/LocationMapSection";
import PriceInsightsChart from "@/components/project/PriceInsightsChart";
import ConfigurationsSection from "@/components/project/ConfigurationsSection";
import ProjectHeroBackground from "@/components/project/ProjectHeroBackground";

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
function formatINR(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

// Clean formatting for starting price without duplicate currency markers
function formatStartingPrice(price) {
  if (!price) return "Price on Request";
  const str = String(price).trim();
  const cleaned = str.replace(/^(INR|₹)\s*/i, "").trim();
  return `INR ${cleaned}`;
}

// Clean formatting for average rate without duplicate units or currency markers
function formatAvgRate(raw) {
  if (!raw) return "INR 14.98 K / sq.ft.";
  const str = String(raw).trim();
  let cleaned = str.replace(/\/+\s*sq\.?\s*ft\.?/gi, "").trim();
  cleaned = cleaned.replace(/^(INR|₹)\s*/i, "").trim();
  return `INR ${cleaned} / sq.ft.`;
}

// Clean dynamic authority extraction
function getReraAuthority(project) {
  if (!project) return "RERA";
  if (project.rera_authority) return project.rera_authority;
  if (project.rera_informations?.[0]?.authority) return project.rera_informations[0].authority;

  const city = String(project.city || project.cityName || "").toLowerCase();
  if (city.includes("mumbai") || city.includes("pune") || city.includes("nagpur") || city.includes("thane") || city.includes("navi mumbai")) {
    return "MAHA RERA";
  }
  if (city.includes("gurugram") || city.includes("gurgaon") || city.includes("faridabad") || city.includes("haryana")) {
    return "HARERA";
  }
  if (city.includes("bangalore") || city.includes("bengaluru") || city.includes("karnataka")) {
    return "KAR RERA";
  }
  if (city.includes("hyderabad") || city.includes("telangana")) {
    return "TS RERA";
  }
  if (city.includes("chennai") || city.includes("coimbatore") || city.includes("tamil")) {
    return "TNRERA";
  }
  if (city.includes("noida") || city.includes("lucknow") || city.includes("uttar") || city.includes("ghaziabad")) {
    return "UP RERA";
  }
  if (city.includes("kolkata") || city.includes("west bengal")) {
    return "WB RERA";
  }
  if (city.includes("ahmedabad") || city.includes("gujarat")) {
    return "GUJRERA";
  }
  if (city.includes("dubai") || city.includes("uae")) {
    return "DLD RERA";
  }
  if (city.includes("kochi") || city.includes("kerala") || city.includes("trivandrum") || city.includes("thrissur") || city.includes("calicut")) {
    return "K-RERA";
  }
  if (city.includes("goa")) {
    return "GOA RERA";
  }
  return "RERA VERIFIED";
}

// Clean extraction of all distinct RERA numbers
function getReraNumbers(project) {
  if (!project) return [];
  const list = [];
  if (Array.isArray(project.rera_informations) && project.rera_informations.length > 0) {
    for (const info of project.rera_informations) {
      const num = info.registration_number || info.rera_number || info.number;
      if (num && !list.includes(String(num).trim())) {
        list.push(String(num).trim());
      }
    }
  }
  if (project.rera) {
    const parts = String(project.rera).split(/[,;/]+/).map((s) => s.trim()).filter(Boolean);
    for (const p of parts) {
      if (!list.includes(p)) list.push(p);
    }
  }
  return list.length > 0 ? list : ["PM1330002500429"];
}

function getAmenityIcon(iconName) {
  const map = {
    Waves: Waves,
    Building2: Building2,
    Sparkles: Sparkles,
    Activity: Activity,
    Zap: Zap,
    Trophy: Trophy,
    Smile: Smile,
    ShieldCheck: ShieldCheck,
    Trees: Trees,
    Dumbbell: Dumbbell,
    Wifi: Wifi,
    Utensils: Utensils,
    PlayCircle: PlayCircle,
    Car: Car,
  };
  const Icon = map[iconName] || Sparkles;
  return <Icon className="w-5 h-5" />;
}

// ─────────────────────────────────────────────
// Gallery Lightbox Modal
// ─────────────────────────────────────────────
function GalleryLightbox({ images, startIndex, onClose }) {
  const [currentIndex, setCurrentIndex] = useState(startIndex);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft")
        setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
      if (e.key === "ArrowRight")
        setCurrentIndex((prev) => (prev + 1) % images.length);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [images.length, onClose]);

  const captions = [
    "Exterior Elevation & Grand Architectural Facade",
    "Panoramic Horizon Views & Landscaped Enclave along Palm Beach Road",
    "Opulent Designer Interior & Double-Height Living Room",
    "Luxury Master Suite with Scenic Balcony Vistas",
  ];
  const currentCaption = captions[currentIndex % captions.length];

  return (
    <div className="fixed inset-0 z-[100] bg-black/95 flex flex-col items-center justify-between p-4 sm:p-6 backdrop-blur-md">
      {/* Top Bar with Counter and Close Button (non-overlapping) */}
      <div className="w-full flex items-center justify-between px-2 sm:px-6 z-20">
        <div className="bg-black/60 border border-white/20 text-white text-xs font-mono px-3.5 py-1.5 rounded-full shadow-lg">
          {currentIndex + 1} / {images.length}
        </div>
        <button
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-all cursor-pointer border border-white/20"
          aria-label="Close gallery"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Image with Nav Arrows */}
      <div className="relative flex-1 flex items-center justify-center w-full px-4 sm:px-16 my-auto max-h-[70vh]">
        <img
          src={images[currentIndex]}
          alt={`Gallery image ${currentIndex + 1}`}
          className="max-h-[68vh] max-w-full object-contain rounded-2xl shadow-2xl border border-white/10"
        />

        {/* Nav Arrows */}
        {images.length > 1 && (
          <>
            <button
              onClick={() =>
                setCurrentIndex((prev) => (prev - 1 + images.length) % images.length)
              }
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center transition-all cursor-pointer z-20 shadow-xl"
              aria-label="Previous"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              onClick={() =>
                setCurrentIndex((prev) => (prev + 1) % images.length)
              }
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center transition-all cursor-pointer z-20 shadow-xl"
              aria-label="Next"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Photo Caption & Description Container */}
      <div className="w-full max-w-2xl text-center px-4 py-2 z-10">
        <p className="text-xs sm:text-sm text-gray-200 bg-black/60 backdrop-blur-md px-4 py-2 rounded-xl inline-block leading-relaxed break-words shadow-lg border border-white/10 max-w-full">
          {currentCaption}
        </p>
      </div>

      {/* Thumbnails */}
      <div className="flex items-center gap-2 px-4 pb-2 overflow-x-auto no-scrollbar max-w-full z-10">
        {images.map((img, i) => (
          <button
            key={i}
            onClick={() => setCurrentIndex(i)}
            className={`shrink-0 w-16 h-12 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${currentIndex === i
              ? "border-[#D29324] opacity-100 scale-105 shadow-md"
              : "border-transparent opacity-50 hover:opacity-80"
              }`}
          >
            <img
              src={img}
              alt=""
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </button>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Enquiry Modal (unified for all CTA types)
// ─────────────────────────────────────────────
function EnquiryModal({ isOpen, onClose, project, mode = "enquire" }) {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    date: "",
    message: "",
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setForm({ name: "", phone: "", email: "", date: "", message: "" });
      setErrors({});
      setSubmitting(false);
      setSubmitted(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const modeConfig = {
    enquire: {
      title: "Enquire Now",
      subtitle: "Get instant pricing & availability",
      cta: "Send Enquiry",
      showDate: false,
      showMessage: true,
    },
    callback: {
      title: "Request a Callback",
      subtitle: "Speak with a verified property advisor within 15 minutes",
      cta: "Request Callback Now",
      showDate: false,
      showMessage: false,
    },
    brochure: {
      title: "Download Official Brochure",
      subtitle: "Get floor plans, price sheet, and project deck delivered instantly",
      cta: "Download Brochure PDF",
      showDate: false,
      showMessage: false,
    },
    visit: {
      title: "Schedule a Site Visit",
      subtitle: "Complimentary guided tour & pick-up assistance",
      cta: "Confirm Visit Schedule",
      showDate: true,
      showMessage: true,
    },
  };

  const cfg = modeConfig[mode] || modeConfig.enquire;

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = "Please enter your full name";
    if (!form.phone.trim()) {
      errs.phone = "Mobile number is required";
    } else if (!/^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, ""))) {
      errs.phone = "Please enter a valid 10-digit Indian mobile number";
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      errs.email = "Please enter a valid email address";
    }
    if (cfg.showDate && !form.date) {
      errs.date = "Please select a preferred visit date";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
    }, 900);
  };

  const inputClass = (field) =>
    `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${errors[field]
      ? "border-red-400 bg-red-50 focus:border-red-500"
      : "border-[#E8E3DA] bg-white focus:border-[#D29324]"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#E8E3DA] overflow-hidden">
        {/* Header */}
        <div className="p-6 bg-gradient-to-br from-[#FBF1DF] to-white border-b border-[#E8E3DA]">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold text-[#AE7419] uppercase tracking-wider block">
                {project.builder}
              </span>
              <h3 className="text-xl font-black text-[#252525] mt-0.5">
                {cfg.title}
              </h3>
              <p className="text-xs text-[#6B7280] mt-1">{cfg.subtitle}</p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white border border-[#E8E3DA] flex items-center justify-center text-[#6B7280] hover:text-[#252525] hover:bg-[#FAF8F4] transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {submitted ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-lg font-black text-[#252525]">Request Confirmed!</h4>
            <p className="text-xs text-[#6B7280] max-w-xs mx-auto leading-relaxed">
              Thank you, <span className="font-semibold text-[#252525]">{form.name}</span>. An authorized advisor for {project.title} will contact you shortly at +91 {form.phone}.
            </p>
            <button
              onClick={onClose}
              className="mt-4 px-6 py-2.5 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs font-bold transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
            {/* Name */}
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-3 text-[#6B7280]" />
                <input
                  type="text"
                  className={`${inputClass("name")} pl-9`}
                  placeholder="e.g. Rahul Sharma"
                  value={form.name}
                  onChange={(e) => {
                    setForm({ ...form, name: e.target.value });
                    if (errors.name) setErrors({ ...errors, name: "" });
                  }}
                />
              </div>
              {errors.name && (
                <p className="text-red-500 text-[11px] mt-1">{errors.name}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <div className="flex">
                <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[#E8E3DA] bg-[#FAF8F4] text-[#6B7280] text-sm font-medium">
                  +91
                </span>
                <input
                  type="tel"
                  className={`flex-1 px-3.5 py-2.5 rounded-r-xl border text-sm outline-none transition-all ${errors.phone
                    ? "border-red-400 bg-red-50 focus:border-red-500"
                    : "border-[#E8E3DA] bg-white focus:border-[#D29324]"
                    }`}
                  placeholder="98765 43210"
                  value={form.phone}
                  maxLength={10}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "");
                    setForm({ ...form, phone: val });
                    if (errors.phone) setErrors({ ...errors, phone: "" });
                  }}
                />
              </div>
              {errors.phone && (
                <p className="text-red-500 text-[11px] mt-1">{errors.phone}</p>
              )}
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Email Address <span className="text-[#6B7280] font-normal">(optional)</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-3 text-[#6B7280]" />
                <input
                  type="email"
                  className={`${inputClass("email")} pl-9`}
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => {
                    setForm({ ...form, email: e.target.value });
                    if (errors.email) setErrors({ ...errors, email: "" });
                  }}
                />
              </div>
              {errors.email && (
                <p className="text-red-500 text-[11px] mt-1">{errors.email}</p>
              )}
            </div>

            {/* Date (for visit) */}
            {cfg.showDate && (
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Preferred Visit Date <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 absolute left-3 top-3 text-[#6B7280]" />
                  <input
                    type="date"
                    className={`${inputClass("date")} pl-9`}
                    min={new Date().toISOString().split("T")[0]}
                    value={form.date}
                    onChange={(e) => {
                      setForm({ ...form, date: e.target.value });
                      if (errors.date) setErrors({ ...errors, date: "" });
                    }}
                  />
                </div>
                {errors.date && (
                  <p className="text-red-500 text-[11px] mt-1">{errors.date}</p>
                )}
              </div>
            )}

            {/* Message */}
            {cfg.showMessage && (
              <div>
                <label className="block text-xs font-semibold text-[#252525] mb-1">
                  Message <span className="text-[#6B7280] font-normal">(optional)</span>
                </label>
                <textarea
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E8E3DA] text-sm outline-none focus:border-[#D29324] resize-none"
                  rows={2}
                  placeholder="Any specific questions or preferred time..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white font-bold text-sm transition-all shadow-md disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Submitting…</span>
                </>
              ) : (
                cfg.cta
              )}
            </button>

            <p className="text-[10px] text-[#6B7280] text-center">
              <ShieldCheck className="w-3.5 h-3.5 inline mr-1 text-[#D29324]" />
              100% privacy protected · Zero brokerage · Verified advisory
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// 1. Sticky "Get Project Details" Enquiry Card (Reference Image 1)
// ─────────────────────────────────────────────
function StickyEnquiryCard({ project, onScheduleVisit }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [allowOtherSellers, setAllowOtherSellers] = useState(true);
  const [getWhatsappUpdates, setGetWhatsappUpdates] = useState(true);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!name.trim()) errs.name = "Name is required";
    const cleanPhone = phone.replace(/\D/g, "");
    if (!cleanPhone || cleanPhone.length !== 10) {
      errs.phone = "Enter 10-digit mobile number";
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email = "Invalid email format";
    }
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 800);
  };

  return (
    <div className="rounded-3xl border border-[#E8E3DA] bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] space-y-4">
      {/* Card Header: Developer Logo, Project Name, Developer Name & Gold Verified Badge */}
      <div className="flex items-center gap-3.5 pb-3.5 border-b border-[#E8E3DA]">
        <div className="w-12 h-12 rounded-2xl bg-[#FAF8F4] border border-[#E8E3DA] p-1.5 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
          {project.developerInfo?.logo ? (
            <img
              src={project.developerInfo.logo}
              alt={project.builder}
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
            className="w-full h-full rounded-xl bg-[#FBF1DF] text-[#AE7419] font-bold text-sm flex items-center justify-center"
            style={{ display: project.developerInfo?.logo ? "none" : "flex" }}
          >
            {project.builder?.charAt(0) || <Building2 className="w-5 h-5 text-[#D29324]" />}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-extrabold text-[#252525] truncate leading-tight">
            {project.title}
          </h4>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-xs text-[#6B7280] font-medium truncate">
              {project.builder}
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[#D29324] fill-[#D29324]/20 shrink-0" />
          </div>
        </div>
      </div>

      {/* Form Title & Subtitle matching Reference Image 1 */}
      <div>
        <h3 className="text-base font-black text-[#252525] tracking-tight">
          Get Project Details
        </h3>
        <p className="text-[11px] text-[#6B7280] mt-0.5">
          Fill in your details and our expert will get in touch with you.
        </p>
      </div>

      {submitted ? (
        <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
          <div className="text-xs font-bold text-emerald-800">
            Thank you, {name}!
          </div>
          <p className="text-[11px] text-emerald-700 leading-snug">
            Your enquiry has been received. Our expert will contact you at +91 {phone} with complete pricing and availability details.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Name Input with User Icon */}
          <div>
            <div className="relative">
              <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Your Name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors({ ...errors, name: "" });
                }}
                className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs outline-none transition-all ${errors.name
                  ? "border-red-400 bg-red-50 focus:border-red-500"
                  : "border-[#E8E3DA] bg-white focus:border-[#D29324] focus:ring-2 focus:ring-[#D29324]/20"
                  }`}
              />
            </div>
            {errors.name && (
              <p className="text-red-500 text-[10px] mt-1">{errors.name}</p>
            )}
          </div>

          {/* Phone Input with +91 and Phone Icon */}
          <div>
            <div className="flex">
              <div className="inline-flex items-center gap-1 px-3 rounded-l-xl border border-r-0 border-[#E8E3DA] bg-[#FAF8F4] text-[#252525] text-xs font-bold shrink-0">
                <Phone className="w-3.5 h-3.5 text-[#D29324]" />
                <span>+91</span>
                <ChevronDown className="w-3 h-3 text-gray-400 ml-0.5" />
              </div>
              <input
                type="tel"
                placeholder="Phone Number"
                value={phone}
                maxLength={10}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, ""));
                  if (errors.phone) setErrors({ ...errors, phone: "" });
                }}
                className={`flex-1 px-3 py-2.5 rounded-r-xl border text-xs outline-none transition-all ${errors.phone
                  ? "border-red-400 bg-red-50 focus:border-red-500"
                  : "border-[#E8E3DA] bg-white focus:border-[#D29324] focus:ring-2 focus:ring-[#D29324]/20"
                  }`}
              />
            </div>
            {errors.phone && (
              <p className="text-red-500 text-[10px] mt-1">{errors.phone}</p>
            )}
          </div>

          {/* Email Input with Mail Icon */}
          <div>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors({ ...errors, email: "" });
                }}
                className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs outline-none transition-all ${errors.email
                  ? "border-red-400 bg-red-50 focus:border-red-500"
                  : "border-[#E8E3DA] bg-white focus:border-[#D29324] focus:ring-2 focus:ring-[#D29324]/20"
                  }`}
              />
            </div>
            {errors.email && (
              <p className="text-red-500 text-[10px] mt-1">{errors.email}</p>
            )}
          </div>

          {/* Checkboxes matching Reference Image 1 */}
          <div className="space-y-2 pt-1 text-[11px] text-[#252525]">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowOtherSellers}
                onChange={(e) => setAllowOtherSellers(e.target.checked)}
                className="w-3.5 h-3.5 rounded text-[#D29324] accent-[#D29324] cursor-pointer"
              />
              <span>Allow other sellers to contact</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={getWhatsappUpdates}
                onChange={(e) => setGetWhatsappUpdates(e.target.checked)}
                className="w-3.5 h-3.5 rounded text-[#D29324] accent-[#D29324] cursor-pointer"
              />
              <span>Get WhatsApp updates</span>
            </label>
          </div>

          {/* Primary CTA: "Enquire Now" */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>{loading ? "Submitting..." : "Enquire Now"}</span>
          </button>

          {/* Secondary CTA: "Schedule a Visit" */}
          <button
            type="button"
            onClick={onScheduleVisit}
            className="w-full py-2.5 rounded-xl border-2 border-[#D29324] text-[#AE7419] hover:bg-[#FBF1DF] bg-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
          >
            <Calendar className="w-3.5 h-3.5 text-[#D29324]" />
            <span>Schedule a Visit</span>
          </button>

          {/* Disclaimer text */}
          <p className="text-[10px] text-[#6B7280] leading-tight pt-1">
            I authorize AuraLiving and its representatives to Call, SMS, RCS, Email or WhatsApp me about its products and offers. This consent overrides any registration for DNC/NDNC.
          </p>
        </form>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// 3. Price Insights of Locality Chart Component (Modular component imported from @/components/project/PriceInsightsChart)
// ─────────────────────────────────────────────
// 4. Configurations Section is imported from @/components/project/ConfigurationsSection
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// 2. Location Map Section is imported from @/components/project/LocationMapSection
// ─────────────────────────────────────────────


// ─────────────────────────────────────────────
// Inline EMI Calculator Section
// ─────────────────────────────────────────────
function EmiCalculatorSection({ basePrice }) {
  const [propertyPrice, setPropertyPrice] = useState(basePrice || 26800000);
  const [downPaymentPct, setDownPaymentPct] = useState(20);
  const [interestRate, setInterestRate] = useState(8.5);
  const [tenureYears, setTenureYears] = useState(20);

  const loanAmount = Math.round(propertyPrice * (1 - downPaymentPct / 100));
  const r = interestRate / 12 / 100;
  const n = tenureYears * 12;
  const emi =
    r === 0
      ? Math.round(loanAmount / n)
      : Math.round((loanAmount * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));
  const totalPayment = emi * n;
  const totalInterest = totalPayment - loanAmount;
  const downPaymentAmt = propertyPrice - loanAmount;

  return (
    <section
      id="emi"
      className="scroll-mt-32 p-6 sm:p-8 rounded-3xl bg-white border border-[#E8E3DA] shadow-sm space-y-6"
    >
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D29324] uppercase tracking-wider mb-1">
          <Calculator className="w-3.5 h-3.5" />
          <span>Payment Calculator</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-[#252525]">
          Estimate Your Monthly EMI
        </h2>
        <p className="text-xs text-[#6B7280] mt-0.5">
          Based on 20% down payment and current prevailing interest rates.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sliders (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Property Price */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs">
              <span className="font-semibold text-[#252525]">Property Value</span>
              <span className="font-black text-[#AE7419]">
                {formatINR(propertyPrice)}
              </span>
            </div>
            <input
              type="range"
              min={10000000}
              max={60000000}
              step={500000}
              value={propertyPrice}
              onChange={(e) => setPropertyPrice(Number(e.target.value))}
              className="w-full h-1.5 rounded-full accent-[#D29324] cursor-pointer"
            />
          </div>

          {/* Down Payment */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs">
              <span className="font-semibold text-[#252525]">Down Payment</span>
              <span className="font-black text-[#AE7419]">
                {downPaymentPct}% ({formatINR(downPaymentAmt)})
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={50}
              step={5}
              value={downPaymentPct}
              onChange={(e) => setDownPaymentPct(Number(e.target.value))}
              className="w-full h-1.5 rounded-full accent-[#D29324] cursor-pointer"
            />
          </div>

          {/* Interest Rate */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs">
              <span className="font-semibold text-[#252525]">Interest Rate</span>
              <span className="font-black text-[#AE7419]">{interestRate}%</span>
            </div>
            <input
              type="range"
              min={7.0}
              max={12.0}
              step={0.1}
              value={interestRate}
              onChange={(e) => setInterestRate(Number(e.target.value))}
              className="w-full h-1.5 rounded-full accent-[#D29324] cursor-pointer"
            />
          </div>

          {/* Tenure */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs">
              <span className="font-semibold text-[#252525]">Loan Tenure</span>
              <span className="font-black text-[#AE7419]">{tenureYears} Years</span>
            </div>
            <input
              type="range"
              min={5}
              max={30}
              step={1}
              value={tenureYears}
              onChange={(e) => setTenureYears(Number(e.target.value))}
              className="w-full h-1.5 rounded-full accent-[#D29324] cursor-pointer"
            />
          </div>
        </div>

        {/* Breakdown Card (5 cols) */}
        <div className="lg:col-span-5 p-5 bg-[#FAF8F4] rounded-2xl border border-[#E8E3DA] space-y-4">
          <div className="text-center p-4 bg-white rounded-xl border border-[#E8E3DA]">
            <span className="text-[10px] text-[#6B7280] uppercase tracking-wider font-bold">
              Estimated Monthly EMI
            </span>
            <div className="text-2xl sm:text-3xl font-black text-[#AE7419] mt-0.5">
              {formatINR(emi)} / mo*
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-[#E8E3DA]">
              <span className="text-[#6B7280]">Principal Loan Amount</span>
              <span className="font-bold text-[#252525]">{formatINR(loanAmount)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#E8E3DA]">
              <span className="text-[#6B7280]">Total Interest Payable</span>
              <span className="font-bold text-[#252525]">{formatINR(totalInterest)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#6B7280]">Total Payment</span>
              <span className="font-bold text-[#AE7419]">{formatINR(totalPayment)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────
// FAQ Section
// ─────────────────────────────────────────────
function FaqSection({ project }) {
  const [openIndex, setOpenIndex] = useState(null);

  const faqs = [
    {
      q: `What is the starting price of ${project.title}?`,
      a: `${project.title} starts at ₹${project.price}. The price varies depending on the BHK configuration and floor. Contact our advisor for the latest pricing and available units.`,
    },
    {
      q: `What BHK configurations are available in ${project.title}?`,
      a: `${project.title} offers ${project.flatTypes} configurations. Carpet areas range from ${project.carpetArea}. Please enquire for exact unit availability.`,
    },
    {
      q: `What is the RERA registration number of ${project.title}?`,
      a: project.rera
        ? `The project is registered under MahaRERA with registration number ${project.rera}. You can verify this on the official MahaRERA portal.`
        : `RERA registration details are available on request. Please contact our advisor for the latest compliance documentation.`,
    },
    {
      q: `What is the expected possession date?`,
      a: `The project has a target possession of ${project.possession || "December 2026"}. Confirm with our advisory team for tower-wise schedules.`,
    },
    {
      q: `Who is the developer of ${project.title}?`,
      a: `${project.title} is developed by ${project.builder}, celebrated for excellence, sustainability, and quality construction.`,
    },
    {
      q: `How can I schedule a site visit?`,
      a: `You can schedule a free, guided site visit by clicking "Schedule a Visit" on this page. Our advisor will confirm your appointment and arrange complimentary pick-up.`,
    },
  ];

  return (
    <section
      id="faqs"
      className="scroll-mt-32 p-6 sm:p-8 rounded-3xl bg-[#FAF8F4] border border-[#E8E3DA] space-y-4"
    >
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D29324] uppercase tracking-wider mb-1">
          <Info className="w-3.5 h-3.5" />
          <span>Frequently Asked Questions</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-[#252525]">
          Frequently Asked Questions
        </h2>
      </div>

      <div className="space-y-2">
        {faqs.map((faq, i) => (
          <div
            key={i}
            className="rounded-2xl border border-[#E8E3DA] bg-white overflow-hidden"
          >
            <button
              onClick={() => setOpenIndex(openIndex === i ? null : i)}
              className="w-full flex items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#252525] hover:bg-[#FAF8F4] transition-colors cursor-pointer"
            >
              <span className="flex-1 pr-4">{faq.q}</span>
              {openIndex === i ? (
                <ChevronUp className="w-4 h-4 text-[#D29324] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#6B7280] shrink-0" />
              )}
            </button>
            {openIndex === i && (
              <div className="px-5 pb-4 text-xs text-[#6B7280] leading-relaxed border-t border-[#E8E3DA] pt-3">
                {faq.a}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────
// Main ProjectDetailContent
// ─────────────────────────────────────────────
function ProjectDetailContent() {
  const params = useParams();
  const router = useRouter();
  const rawSlug = params?.slug;
  const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;

  const project = useMemo(() => getProjectBySlug(slug), [slug]);

  // Gallery state
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [imageAspectRatios, setImageAspectRatios] = useState({});

  const handleImageLoad = useCallback((index, e) => {
    const { naturalWidth, naturalHeight } = e.target;
    if (naturalWidth && naturalHeight) {
      setImageAspectRatios((prev) => ({
        ...prev,
        [index]: naturalWidth / naturalHeight,
      }));
    }
  }, []);

  // Gallery Navigation Handlers
  const handlePrevImage = () => {
    if (!images || images.length <= 1) return;
    setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  };
  const handleNextImage = () => {
    if (!images || images.length <= 1) return;
    setActiveImageIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  };

  // Read more overview toggle
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(false);

  // Amenities show more
  const [showAllAmenities, setShowAllAmenities] = useState(false);

  // Sticky nav active section
  const [activeSection, setActiveSection] = useState("overview");

  // Modals
  const [enquiryMode, setEnquiryMode] = useState(null); // null = closed
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isReraModalOpen, setIsReraModalOpen] = useState(false);

  // Dynamic RERA authority and all distinct registration numbers
  const reraAuthority = useMemo(() => getReraAuthority(project), [project]);
  const reraNumbers = useMemo(() => getReraNumbers(project), [project]);

  // Toast
  const [toast, setToast] = useState("");
  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  // Save / Share via Centralized Wishlist
  const { isSaved: checkIsSaved, toggleSave } = useWishlist();
  const isSaved = project ? checkIsSaved(project.id || project.slug) : false;

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href).catch(() => { });
      showToast("Project link copied to clipboard!");
    }
  };

  const handleToggleSave = () => {
    if (project) {
      toggleSave(project);
    }
  };

  // Conditionally show Price Insights only for Mumbai projects
  const isMumbaiProject =
    (project?.city || project?.cityName || "").trim().toLowerCase() === "mumbai";

  // Sticky in-page navigation sections (strictly matching DOM section flow)
  const navSections = useMemo(
    () => [
      { id: "overview", label: "Overview" },
      { id: "configurations", label: "Plans & Pricing" },
      ...(isMumbaiProject
        ? [{ id: "price-insights", label: "Price Insights" }]
        : []),
      { id: "amenities", label: "Amenities" },
      { id: "location", label: "Location" },
      { id: "emi", label: "Payment Calculator" },
      { id: "developer", label: "Developer" },
      { id: "similar", label: "Similar Projects" },
      { id: "faqs", label: "FAQs" },
    ],
    [isMumbaiProject]
  );

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      // 70px (Global Header) + ~46px (Sticky Section Nav) + 12px breathing room = 128px
      const headerOffset = 128;
      const elementPosition = el.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.scrollY - headerOffset;
      window.scrollTo({
        top: offsetPosition,
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const sectionIds = navSections.map((s) => s.id);
      let current = sectionIds[0];
      const threshold = 138;
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= threshold) {
            current = id;
          }
        }
      }
      setActiveSection(current);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [navSections]);

  // Related projects
  const relatedProjects = useMemo(() => {
    if (!project) return [];
    const list = [];
    for (const relSlug of project.relatedProjectSlugs || []) {
      const rel = getProjectBySlug(relSlug);
      if (rel && rel.slug !== project.slug) list.push(rel);
    }
    if (list.length < 3) {
      for (const p of CANONICAL_PROJECTS) {
        if (p.slug !== project.slug && !list.some((r) => r.slug === p.slug)) {
          list.push(p);
          if (list.length >= 3) break;
        }
      }
    }
    return list.slice(0, 3);
  }, [project]);

  if (!project) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#252525]">
        <Header
          selectedCity="mumbai"
          onOpenCityModal={() => setIsCityModalOpen(true)}
          onOpenAiModal={() => setIsAiModalOpen(true)}
        />
        <main className="flex-1 max-w-4xl mx-auto px-4 py-24 flex flex-col items-center justify-center text-center">
          <div className="w-20 h-20 rounded-3xl bg-[#FBF1DF] border border-[#D29324]/30 flex items-center justify-center text-[#D29324] mb-6">
            <Building2 className="w-10 h-10" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#252525] mb-3">
            Project Not Found
          </h1>
          <p className="text-sm text-[#6B7280] max-w-md mb-8">
            The project &quot;{slug}&quot; could not be found in our directory.
          </p>
          <Link
            href="/"
            className="px-6 py-3 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-sm font-bold"
          >
            Return to Homepage
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  // Hero gallery images
  const images = project.images?.length
    ? project.images
    : [
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
    ];

  const currentAspectRatio = imageAspectRatios[activeImageIndex] ?? 1.5;
  const isCurrentPortrait = currentAspectRatio < 1.15;

  const amenities = project.amenities || [];
  const visibleAmenities = showAllAmenities ? amenities : amenities.slice(0, 8);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#252525] selection:bg-[#D29324] selection:text-white">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-[90] bg-[#252525] text-white px-4 py-3 rounded-2xl shadow-2xl text-xs font-semibold flex items-center gap-2.5 animate-in slide-in-from-bottom-4 duration-300">
          <CheckCircle2 className="w-4 h-4 text-[#D29324]" />
          {toast}
        </div>
      )}

      {/* Gallery Lightbox */}
      {lightboxOpen && (
        <GalleryLightbox
          images={images}
          startIndex={activeImageIndex}
          onClose={() => setLightboxOpen(false)}
        />
      )}

      {/* Enquiry Modal */}
      <EnquiryModal
        isOpen={!!enquiryMode}
        onClose={() => setEnquiryMode(null)}
        project={{
          id: project.id,
          title: project.title,
          builder: project.builder,
          price: project.price,
          location: project.location,
          flatTypes: project.flatTypes,
          images: project.images,
        }}
        mode={enquiryMode || "enquire"}
      />

      <CitySelectorModal
        isOpen={isCityModalOpen}
        onClose={() => setIsCityModalOpen(false)}
        selectedCity={project.city || "mumbai"}
        onSelectCity={(cityId) => router.push(`/${cityId}`)}
      />
      <AuraAiModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onSelectProject={() => { }}
      />

      {/* RERA Modal for Multi-Phase Registrations */}
      {isReraModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E8E3DA] space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E3DA] pb-3">
              <div>
                <span className="text-[10px] font-bold text-[#D29324] uppercase tracking-wider block">
                  Verified Registrations
                </span>
                <h3 className="text-lg font-black text-[#252525] flex items-center gap-1.5">
                  <ShieldCheck className="w-5 h-5 text-[#D29324]" />
                  {reraAuthority} Numbers
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsReraModalOpen(false)}
                className="p-1 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              <strong>{project.title}</strong> has {reraNumbers.length} registered project phase numbers under {reraAuthority}.
            </p>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {reraNumbers.map((num, idx) => (
                <div key={idx} className="p-3 bg-[#FAF8F4] rounded-xl border border-[#E8E3DA] flex items-center justify-between text-xs">
                  <div className="font-mono font-bold text-[#252525]">{num}</div>
                  <span className="text-[10px] font-semibold text-[#AE7419] bg-[#FFE2A7]/40 px-2 py-0.5 rounded-full">
                    Phase {idx + 1}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setIsReraModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Header */}
      <Header
        selectedCity={project.city || "mumbai"}
        onOpenCityModal={() => setIsCityModalOpen(true)}
        onOpenAiModal={() => setIsAiModalOpen(true)}
      />

      {/* 2. Compact Breadcrumb Bar with Favourite & Share Buttons */}
      <div className="bg-[#FAF8F4] border-b border-[#E8E3DA]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-4">
          {/* Breadcrumb Hierarchy */}
          <ol className="flex items-center gap-1.5 text-xs text-[#6B7280] overflow-x-auto no-scrollbar whitespace-nowrap min-w-0 flex-1">
            <li>
              <Link href="/" className="hover:text-[#AE7419] transition-colors flex items-center gap-1 shrink-0 font-medium">
                <Home className="w-3.5 h-3.5 text-gray-400" />
                <span>Home</span>
              </Link>
            </li>
            <li className="text-gray-400 shrink-0">/</li>
            <li className="shrink-0">
              <Link href={`/${project.city || "mumbai"}`} className="hover:text-[#AE7419] transition-colors whitespace-nowrap font-medium">
                {project.cityName || "Mumbai"}
              </Link>
            </li>
            <li className="text-gray-400 shrink-0">/</li>
            <li className="shrink-0">
              <Link href={`/${project.city || "mumbai"}/buy/real-estate`} className="hover:text-[#AE7419] transition-colors whitespace-nowrap font-medium">
                New Projects in {project.location ? project.location.split(",")[0].trim() : (project.cityName || "Mumbai")}
              </Link>
            </li>
            <li className="text-gray-400 shrink-0">/</li>
            <li className="font-bold text-[#252525] truncate">
              {project.title}
            </li>
          </ol>

          {/* Right Action Controls: Favourite & Share */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSave}
              title={isSaved ? "Saved" : "Save project"}
              className={`p-1.5 sm:p-2 rounded-xl border cursor-pointer transition-all ${
                isSaved
                  ? "bg-rose-50 border-rose-300 text-rose-500 shadow-xs"
                  : "bg-white border-[#E8E3DA] text-[#6B7280] hover:border-[#D29324] hover:text-[#AE7419]"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleShare}
              title="Share"
              className="p-1.5 sm:p-2 rounded-xl border border-[#E8E3DA] bg-white text-[#6B7280] hover:border-[#D29324] hover:text-[#AE7419] transition-all cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Hero Showcase (Luxury Constellation & Golden Waves Canvas) */}
      <section className="relative bg-[#04070F] text-white overflow-hidden border-b border-[#D29324]/20 py-4 sm:py-5 lg:py-6">
        {/* Luxury Architectural Constellation & Golden Wave Background */}
        <ProjectHeroBackground />

        {/* Hero Content Canvas */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Top Row: Developer Badge on Left & Bounded RERA Badge on Right */}
          <div className="flex items-center justify-between gap-3 mb-2.5 sm:mb-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 backdrop-blur-md border border-[#D29324] text-[#FFE2A7] text-[11px] font-bold tracking-wide shadow-xs">
                <Building2 className="w-3 h-3 text-[#D29324]" />
                <span>{project.builder}</span>
              </span>
            </div>

            {/* Bounded RERA Badge */}
            <div className="max-w-[220px] sm:max-w-[270px] shrink-0">
              <div className="bg-[#091220]/80 hover:bg-[#091220] backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/20 text-white flex items-center gap-2.5 shadow-lg transition-colors">
                <div className="w-8 h-8 bg-white p-0.5 rounded-lg shrink-0 overflow-hidden flex items-center justify-center">
                  {project.rera_informations?.[0]?.qr_url ? (
                    <img
                      src={project.rera_informations[0].qr_url}
                      alt={`${reraAuthority} QR`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full bg-black/90 flex items-center justify-center text-[7px] font-mono font-bold text-white">
                      QR
                    </div>
                  )}
                </div>
                <div className="text-[10px] leading-tight min-w-0 flex-1">
                  <div className="font-bold text-gray-200 uppercase tracking-wider text-[9px]">
                    {reraAuthority}
                  </div>
                  {reraNumbers.length <= 1 ? (
                    <div className="font-mono text-[#FFE2A7] truncate font-semibold mt-0.5" title={reraNumbers[0]}>
                      {reraNumbers[0]}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="font-mono text-[#FFE2A7] truncate font-semibold max-w-[110px]" title={reraNumbers[0]}>
                        {reraNumbers[0]}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsReraModalOpen(true);
                        }}
                        className="px-1.5 py-0.5 rounded bg-[#D29324]/30 hover:bg-[#D29324]/60 border border-[#D29324]/60 text-[9px] text-[#FFE2A7] font-bold cursor-pointer whitespace-nowrap transition-colors"
                        title="View all RERA registrations"
                      >
                        +{reraNumbers.length - 1} More
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Two Balanced Columns */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
            {/* LEFT COLUMN: Project Information (46-48% width on desktop) */}
            <div className="lg:col-span-5 flex flex-col justify-center space-y-2.5 z-10">
              {/* Project Title */}
              <h1 className="text-xl sm:text-2xl lg:text-[28px] font-black text-white tracking-tight leading-snug drop-shadow-sm">
                {project.title}
              </h1>

              {/* Location */}
              <p className="flex items-center gap-1.5 text-xs text-gray-200 font-medium">
                <MapPin className="w-3.5 h-3.5 text-[#D29324] shrink-0" />
                <span className="truncate">{project.location || `${project.cityName || "Mumbai"}, India`}</span>
              </p>

              {/* Tagline / Brief Description */}
              <p className="text-xs text-gray-300 leading-relaxed line-clamp-2 max-w-lg">
                {project.overview
                  ? (project.overview.length > 130 ? `${project.overview.slice(0, 130)}...` : project.overview)
                  : `A thoughtfully planned township with modern homes, world-class amenities and excellent connectivity.`}
              </p>

              {/* Key Specs Row */}
              <div className="flex items-center gap-3 sm:gap-4 pt-1 text-xs text-white/95 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <div className="w-6 h-6 rounded-md bg-white/10 backdrop-blur-sm border border-white/15 flex items-center justify-center text-[#FFE2A7]">
                    <Building className="w-3 h-3" />
                  </div>
                  <div>
                    <span className="font-bold block text-[11px] leading-tight">{project.flatTypes || "1, 2, 3 BHK"}</span>
                    <span className="text-[9px] text-gray-300">Configurations</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="w-6 h-6 rounded-md bg-white/10 backdrop-blur-sm border border-white/15 flex items-center justify-center text-[#FFE2A7]">
                    <Calendar className="w-3 h-3" />
                  </div>
                  <div>
                    <span className="font-bold block text-[11px] leading-tight">{project.possession || "Dec 2026"}</span>
                    <span className="text-[9px] text-gray-300">Possession</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="w-6 h-6 rounded-md bg-white/10 backdrop-blur-sm border border-white/15 flex items-center justify-center text-[#FFE2A7]">
                    <Layers className="w-3 h-3" />
                  </div>
                  <div>
                    <span className="font-bold block text-[11px] leading-tight">{project.status || "Under Construction"}</span>
                    <span className="text-[9px] text-gray-300">Project Status</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 pt-1.5">
                <button
                  type="button"
                  onClick={() => setEnquiryMode("enquire")}
                  className="px-4 sm:px-5 py-2 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Enquire Now</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEnquiryMode("visit")}
                  className="px-4 sm:px-5 py-2 rounded-xl border border-[#D29324] bg-black/40 hover:bg-[#D29324]/20 text-white text-xs font-bold transition-all backdrop-blur-md flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#D29324]" />
                  <span>Schedule Site Visit</span>
                </button>
              </div>
            </div>

            {/* RIGHT COLUMN: Dedicated Single Image Gallery Frame (52-54% width on desktop) */}
            <div className="lg:col-span-7 flex flex-col gap-2.5 z-10 relative">
              {/* Subtle Golden Ambient Lighting Aura wrapping the property image */}
              <div className="absolute -inset-1.5 rounded-2xl bg-[#D29324]/15 blur-lg -z-10 pointer-events-none" />

              {/* Diffused Running Golden Aura around outer edge of frame */}
              <div
                className="absolute -inset-1 rounded-2xl pointer-events-none z-0 overflow-hidden blur-[3px] opacity-70"
                style={{
                  padding: "3px",
                  WebkitMask:
                    "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                  WebkitMaskComposite: "xor",
                  mask:
                    "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                  maskComposite: "exclude",
                }}
              >
                <div
                  className="absolute inset-[-150%] animate-running-border-beam"
                  style={{
                    background:
                      "conic-gradient(from 0deg at 50% 50%, transparent 0deg, transparent 290deg, rgba(210, 147, 36, 0.35) 310deg, #D29324 330deg, #FFEAB5 352deg, transparent 360deg)",
                  }}
                />
              </div>

              {/* Single Image Frame with Thin Golden Border and Running Energy Stream */}
              <div className="relative w-full h-[270px] sm:h-[320px] lg:h-[350px] rounded-2xl overflow-hidden border border-[#D29324] shadow-[0_0_24px_rgba(210,147,36,0.28)] bg-[#070D18] p-0">
                {/* Animated Running Golden Light Beam Segment (travels clockwise around border) */}
                <div
                  className="absolute inset-0 rounded-2xl pointer-events-none z-[15] overflow-hidden"
                  style={{
                    padding: "1.5px",
                    WebkitMask:
                      "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                    WebkitMaskComposite: "xor",
                    mask:
                      "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                    maskComposite: "exclude",
                  }}
                >
                  <div
                    className="absolute inset-[-150%] animate-running-border-beam"
                    style={{
                      background:
                        "conic-gradient(from 0deg at 50% 50%, transparent 0deg, transparent 285deg, rgba(210, 147, 36, 0.25) 305deg, #D29324 325deg, #F5B842 342deg, #FFEAB5 352deg, #FFFFFF 357deg, transparent 360deg)",
                    }}
                  />
                </div>

                {/* Subtle Ambient Golden Edge Accent */}
                <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#D29324]/60 to-transparent z-20 pointer-events-none" />
                <div className="absolute bottom-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#D29324]/60 to-transparent z-20 pointer-events-none" />
                {isCurrentPortrait ? (
                  /* Adaptive Centered Presentation for Portrait Images */
                  <div className="relative w-full h-full flex items-center justify-center">
                    {/* Ambient subtle blur backdrop matching image tone */}
                    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
                      <img
                        src={images[activeImageIndex] || images[0]}
                        alt=""
                        aria-hidden="true"
                        className="w-full h-full object-cover object-center filter blur-2xl scale-110 opacity-30 transition-all duration-700"
                      />
                      <div className="absolute inset-0 bg-[#070D18]/70" />
                    </div>
                    {/* Sharp Foreground Portrait Image */}
                    <img
                      src={images[activeImageIndex] || images[0]}
                      alt={project.title}
                      onLoad={(e) => handleImageLoad(activeImageIndex, e)}
                      className="relative z-10 max-h-full max-w-full w-auto h-full object-contain object-center transition-all duration-500"
                    />
                  </div>
                ) : (
                  /* 100% Full-Bleed Edge-to-Edge Display for Standard Landscape Images */
                  <img
                    src={images[activeImageIndex] || images[0]}
                    alt={project.title}
                    onLoad={(e) => handleImageLoad(activeImageIndex, e)}
                    className="w-full h-full object-cover object-center transition-all duration-500"
                  />
                )}

                {/* Gallery Navigation Arrows - Pinned securely to the inner edges */}
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrevImage}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 border border-[#D29324]/40 hover:border-[#D29324] text-white flex items-center justify-center transition-all cursor-pointer z-20 shadow-xl hover:scale-110 active:scale-95"
                      aria-label="Previous property photo"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextImage}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 border border-[#D29324]/40 hover:border-[#D29324] text-white flex items-center justify-center transition-all cursor-pointer z-20 shadow-xl hover:scale-110 active:scale-95"
                      aria-label="Next property photo"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              {/* Gallery Thumbnails Strip & Photos Button Row - Aligned with Image Frame */}
              <div className="flex items-center justify-between gap-3 px-0.5">
                {/* Thumbnails */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 max-w-[80%] sm:max-w-[85%]">
                  {images.map((img, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveImageIndex(i)}
                      className={`relative w-12 sm:w-16 h-8 sm:h-10 rounded-lg overflow-hidden border transition-all shrink-0 cursor-pointer ${
                        activeImageIndex === i
                          ? "border-[#D29324] ring-2 ring-[#D29324]/60 scale-105 shadow-md"
                          : "border-[#D29324]/30 hover:border-[#D29324]/70 opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>

                {/* Photos Count & Enlarge CTA */}
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-[#0E1A2C]/80 hover:bg-[#0E1A2C] backdrop-blur-md border border-[#D29324]/40 hover:border-[#D29324] text-white text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-sm"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#D29324]" />
                  <span className="hidden sm:inline">Photos</span>
                  <span>({images.length})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Pricing Summary Panel (Completely Separate, Normal Flow, Zero Overlap!) */}
      <div className="bg-[#FAF8F4] pt-3 pb-2 border-b border-[#E8E3DA]/60">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl border border-[#E8E3DA] p-3 sm:p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4 text-[#252525]">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 flex-1">
              {/* Starting Price */}
              <div className="border-r border-[#E8E3DA] pr-2">
                <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider block">
                  Starting Price
                </span>
                <div className="text-base sm:text-lg font-black text-[#252525] truncate mt-0.5">
                  {formatStartingPrice(project.price)}
                </div>
              </div>

              {/* Average Rate (NO DUPLICATE UNITS) */}
              <div className="border-r border-[#E8E3DA] pr-2">
                <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider block">
                  Average Rate
                </span>
                <div className="text-xs sm:text-sm font-bold text-[#AE7419] truncate mt-0.5">
                  {formatAvgRate(project.avgPrice)}
                </div>
              </div>

              {/* Carpet Area */}
              <div className="border-r border-[#E8E3DA] pr-2">
                <div className="flex items-center gap-1 text-[10px] text-gray-500 font-semibold uppercase tracking-wider">
                  <Scan className="w-3 h-3 text-[#D29324]" />
                  <span>Carpet Area</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#252525] truncate mt-0.5">
                  {project.carpetArea || "366 - 1,500 sq.ft."}
                </div>
              </div>

              {/* Configurations (NO TRUNCATION) */}
              <div>
                <div className="flex items-center gap-1 text-[10px] text-gray-500 font-semibold uppercase tracking-wider">
                  <Layers className="w-3 h-3 text-[#D29324]" />
                  <span>Configurations</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#252525] leading-snug break-words mt-0.5">
                  {project.flatTypes || "1, 2, 3 & 4 BHK"}
                </div>
              </div>
            </div>

            {/* Download Brochure CTA */}
            <button
              type="button"
              onClick={() => setEnquiryMode("brochure")}
              className="px-5 py-2.5 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs sm:text-sm font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer shrink-0 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Download className="w-4 h-4" />
              <span>Download Brochure</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Sticky In-Page Navigation Bar */}
      <div className="sticky top-[70px] z-30 bg-white/95 backdrop-blur-md border-b border-[#E8E3DA] shadow-xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-2">
            {navSections.map((s) => (
              <button
                key={s.id}
                onClick={() => scrollToSection(s.id)}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-2xl whitespace-nowrap transition-all cursor-pointer ${activeSection === s.id
                  ? "bg-[#D29324] text-white shadow-xs"
                  : "text-[#6B7280] hover:text-[#252525] hover:bg-[#FAF8F4]"
                  }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* 6. UPPER CONTAINER — 2-Column Grid with Left Sticky Sidebar */}
      {/* (CRITICAL: Enquiry Form on LEFT, Main Content on RIGHT)    */}
      {/* (Stops precisely at the end of Amenities before Location)  */}
      {/* ══════════════════════════════════════════════════════════ */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN (4 cols): Sticky Enquiry Card (Sticks until Location Section) */}
          <div className="lg:col-span-4 lg:self-start lg:sticky lg:top-[128px] space-y-4 z-20">
            <StickyEnquiryCard
              project={project}
              onScheduleVisit={() => setEnquiryMode("visit")}
            />
          </div>

          {/* RIGHT COLUMN (8 cols): Overview, Configurations, Price Insight, Amenities */}
          <div className="lg:col-span-8 space-y-8">
            {/* Overview Section */}
            <section
              id="overview"
              className="scroll-mt-32 p-6 sm:p-8 rounded-3xl bg-white border border-[#E8E3DA] shadow-xs space-y-4"
            >
              <h2 className="text-xl sm:text-2xl font-black text-[#252525]">
                About {project.title}, {project.location ? project.location.split(",")[0].trim() : (project.cityName || "India")}
              </h2>

              {/* Status specs strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-[#FAF8F4] rounded-2xl border border-[#E8E3DA] text-xs">
                <div>
                  <span className="text-[10px] text-[#6B7280] block font-medium">Project Status</span>
                  <span className="font-bold text-[#252525]">{project.status || "Launch"}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block font-medium">Project Type</span>
                  <span className="font-bold text-[#252525]">High Rise</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block font-medium">Total Floors</span>
                  <span className="font-bold text-[#252525]">36</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block font-medium">Plot Area</span>
                  <span className="font-bold text-[#252525]">87,120 Sq.ft</span>
                </div>
              </div>

              {/* Description */}
              <div className="text-xs text-[#252525] leading-relaxed">
                {isOverviewExpanded ? (
                  <p className="whitespace-pre-line">{project.overview}</p>
                ) : (
                  <p>
                    {project.overview
                      ? (project.overview.length > 260
                        ? `${project.overview.slice(0, 260)}...`
                        : project.overview)
                      : `Welcome to ${project.title}, an ultra-premium residential landmark by ${project.builder} featuring thoughtfully designed apartments with contemporary architecture and lifestyle amenities.`}
                  </p>
                )}
                <button
                  onClick={() => setIsOverviewExpanded(!isOverviewExpanded)}
                  className="text-[#AE7419] font-bold text-xs mt-1.5 hover:underline cursor-pointer block"
                >
                  {isOverviewExpanded ? "Read less" : "Read more"}
                </button>
              </div>
            </section>

            {/* Configurations Section (Floor Plan in Middle & Details on Right) */}
            <ConfigurationsSection
              project={project}
              onOpenEnquiry={() => setEnquiryMode("enquire")}
              onScheduleVisit={() => setEnquiryMode("visit")}
            />

            {/* Price Insights of Locality (Interactive SVG Graph - Mumbai projects only) */}
            {isMumbaiProject && (
              <div id="price-insights" className="scroll-mt-32">
                <PriceInsightsChart project={project} />
              </div>
            )}

            {/* Price Details & Table */}
            <section
              id="price"
              className="scroll-mt-32 p-6 sm:p-8 rounded-3xl bg-white border border-[#E8E3DA] shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-[#D29324] uppercase tracking-wider block">
                    Verified Registry
                  </span>
                  <h3 className="text-xl font-black text-[#252525]">
                    Pricing Breakdown
                  </h3>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-black text-[#AE7419]">
                    ₹{project.price}
                  </div>
                  <span className="text-[10px] text-[#6B7280]">
                    ₹{project.avgPrice || "33.48 K/sq.ft"}
                  </span>
                </div>
              </div>

              {project.floorPlans?.length > 0 && (
                <div className="rounded-2xl border border-[#E8E3DA] overflow-hidden">
                  <div className="divide-y divide-[#E8E3DA]">
                    {project.floorPlans.map((fp, i) => (
                      <div
                        key={i}
                        className="p-3.5 flex items-center justify-between hover:bg-[#FAF8F4] transition-colors text-xs"
                      >
                        <div>
                          <div className="font-bold text-[#252525]">{fp.type}</div>
                          <div className="text-[11px] text-[#6B7280]">{fp.carpetArea}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold text-[#AE7419]">{fp.price}</div>
                          <button
                            onClick={() => setEnquiryMode("enquire")}
                            className="text-[10px] text-[#D29324] font-bold hover:underline cursor-pointer"
                          >
                            Check Availability →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Amenities Section */}
            {amenities.length > 0 && (
              <section
                id="amenities"
                className="scroll-mt-32 p-6 sm:p-8 rounded-3xl bg-[#FAF8F4] border border-[#E8E3DA] shadow-xs space-y-4"
              >
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#252525]">
                    World-Class Amenities
                  </h2>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {amenities.length} curated lifestyle amenities for residents
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {visibleAmenities.map((am, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl bg-white border border-[#E8E3DA] hover:border-[#D29324] transition-all flex items-start gap-2.5"
                    >
                      <div className="w-8 h-8 rounded-xl bg-[#FBF1DF] text-[#D29324] flex items-center justify-center shrink-0">
                        {getAmenityIcon(am.icon)}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[9px] uppercase font-bold text-[#AE7419] block">
                          {am.category}
                        </span>
                        <h4 className="text-[11px] font-bold text-[#252525] truncate">
                          {am.name}
                        </h4>
                      </div>
                    </div>
                  ))}
                </div>

                {amenities.length > 8 && (
                  <button
                    onClick={() => setShowAllAmenities(!showAllAmenities)}
                    className="text-xs font-bold text-[#AE7419] hover:underline cursor-pointer block"
                  >
                    {showAllAmenities ? "Show Less" : `Show All ${amenities.length} Amenities →`}
                  </button>
                )}
              </section>
            )}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* 8. LOWER CONTAINER — Full Width Sections                  */}
      {/* (Location, Payment Calculator, Developer, Similar, FAQs)  */}
      {/* ══════════════════════════════════════════════════════════ */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 w-full space-y-8">
        {/* Location Section with Category Filters & Map */}
        <LocationMapSection project={project} />

        {/* Payment Calculator Section */}
        <EmiCalculatorSection basePrice={project.priceNumeric} />

        {/* Developer Profile */}
        {project.developerInfo && (
          <section
            id="developer"
            className="scroll-mt-32 p-6 sm:p-8 rounded-3xl bg-white border border-[#E8E3DA] shadow-sm space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-[#FAF8F4] border border-[#E8E3DA] p-2 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                  {project.developerInfo.logo ? (
                    <img
                      src={project.developerInfo.logo}
                      alt={project.developerInfo.name}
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
                    className="w-full h-full rounded-xl bg-[#FBF1DF] text-[#AE7419] font-bold text-xl flex items-center justify-center"
                    style={{ display: project.developerInfo.logo ? "none" : "flex" }}
                  >
                    {project.developerInfo.name?.charAt(0) || <Building2 className="w-8 h-8 text-[#D29324]" />}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-[#D29324] uppercase tracking-wider block">
                    Developer Profile
                  </span>
                  <h3 className="text-lg font-black text-[#252525]">
                    {project.developerInfo.name}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                    <span>{project.developerInfo.experience} Experience</span>
                    <span>•</span>
                    <span>{project.developerInfo.projectsCount}</span>
                  </div>
                </div>
              </div>

              {project.developerInfo.slug && (
                <Link
                  href={`/developers/${project.developerInfo.slug}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E8E3DA] hover:border-[#D29324] bg-[#FAF8F4] hover:bg-white text-xs font-bold text-[#AE7419] transition-all self-start"
                >
                  <span>View All Projects</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            {project.developerInfo.description && (
              <p className="text-xs text-[#6B7280] leading-relaxed">
                {project.developerInfo.description}
              </p>
            )}
          </section>
        )}

        {/* Similar Projects Section */}
        {relatedProjects.length > 0 && (
          <SimilarProjectsCarousel relatedProjects={relatedProjects} />
        )}

        {/* FAQs */}
        <FaqSection project={project} />
      </div>

      {/* Mobile Sticky CTA Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-[#E8E3DA] shadow-2xl px-4 py-3 flex items-center gap-2">
        <button
          onClick={() => setEnquiryMode("enquire")}
          className="flex-1 py-3 rounded-xl bg-[#EA580C] hover:bg-[#c2410c] text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
        >
          <PhoneCall className="w-4 h-4" />
          Enquire Now
        </button>
        <button
          onClick={() => setEnquiryMode("visit")}
          className="flex-1 py-3 rounded-xl border border-[#EA580C] bg-amber-50/50 text-xs font-bold text-[#EA580C] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Calendar className="w-4 h-4" />
          Schedule Visit
        </button>
      </div>

      {/* Pre-Footer Locality Links matching Screenshot 2 */}
      <PropertiesForSalePreFooter cityId={project?.city || "mumbai"} />

      {/* Footer */}
      <div className="pb-20 lg:pb-0">
        <Footer />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Similar Projects Carousel Component (Image-Left, Info-Right)
// ─────────────────────────────────────────────
function SimilarProjectsCarousel({ relatedProjects }) {
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 10);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
    }
  }, []);

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener("scroll", checkScroll);
      window.addEventListener("resize", checkScroll);
      return () => {
        el.removeEventListener("scroll", checkScroll);
        window.removeEventListener("resize", checkScroll);
      };
    }
  }, [checkScroll]);

  const handleScroll = (direction) => {
    if (scrollRef.current) {
      const offset = direction === "left" ? -380 : 380;
      scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  return (
    <section id="similar" className="scroll-mt-32 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#252525]">
            Similar Projects
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Handpicked alternatives matching your preferences &amp; budget
          </p>
        </div>

        {/* Scroll Arrows */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleScroll("left")}
            disabled={!canScrollLeft}
            aria-label="Previous projects"
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-all ${canScrollLeft
              ? "border-[#E8E3DA] bg-white text-[#252525] hover:bg-[#FAF8F4] hover:border-[#D29324] shadow-xs cursor-pointer"
              : "border-gray-200 bg-gray-50 text-gray-300 cursor-not-allowed"
              }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleScroll("right")}
            disabled={!canScrollRight}
            aria-label="Next projects"
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-all ${canScrollRight
              ? "border-[#E8E3DA] bg-white text-[#252525] hover:bg-[#FAF8F4] hover:border-[#D29324] shadow-xs cursor-pointer"
              : "border-gray-200 bg-gray-50 text-gray-300 cursor-not-allowed"
              }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-4 sm:gap-5 overflow-x-auto pb-4 pt-1 snap-x scroll-smooth no-scrollbar"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {relatedProjects.map((rel) => (
          <div
            key={rel.slug}
            className="w-[320px] sm:w-[420px] shrink-0 snap-start rounded-2xl border border-[#E8E3DA] bg-white overflow-hidden hover:shadow-lg transition-all flex flex-row group"
          >
            {/* Left: Project Image */}
            <div className="w-[130px] sm:w-[170px] shrink-0 relative bg-gray-100 overflow-hidden">
              <Link
                href={`/projects/${rel.slug}`}
                className="block w-full h-full"
              >
                <img
                  src={
                    rel.images?.[0] ||
                    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80"
                  }
                  alt={rel.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#D29324] text-white text-[9px] font-bold uppercase pointer-events-none shadow-xs">
                  {rel.tag || "Verified"}
                </span>
                <div className="absolute bottom-2 left-2.5 right-2 text-white pointer-events-none">
                  <div className="text-sm sm:text-base font-black leading-tight drop-shadow-xs">₹{rel.price}</div>
                  <div className="text-[10px] text-gray-200 truncate">
                    {rel.flatTypes}
                  </div>
                </div>
              </Link>

              {/* Wishlist Button */}
              <div className="absolute top-2.5 right-2.5 z-20">
                <WishlistButton project={rel} size="sm" variant="floating" />
              </div>
            </div>

            {/* Right: Project Details */}
            <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between space-y-2 min-w-0">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-[#AE7419] uppercase block truncate tracking-wide">
                  {rel.builder}
                </span>
                <Link
                  href={`/projects/${rel.slug}`}
                  className="text-xs sm:text-sm font-extrabold text-[#252525] group-hover:text-[#EA580C] transition-colors line-clamp-1"
                >
                  {rel.title}
                </Link>
                <div className="flex items-center gap-1 text-[11px] text-[#6B7280]">
                  <MapPin className="w-3 h-3 text-[#EA580C] shrink-0" />
                  <span className="truncate">{rel.location}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#E8E3DA] text-xs">
                <Link
                  href={`/projects/${rel.slug}`}
                  className="font-bold text-[#EA580C] hover:underline text-xs flex items-center gap-1"
                >
                  <span>Details</span>
                  <span>→</span>
                </Link>
                <span className="text-[10px] text-[#6B7280]">
                  {rel.rera ? "RERA" : "Verified"}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────
// Page Export
// ─────────────────────────────────────────────
export default function ProjectDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F4]">
          <div className="flex flex-col items-center gap-4">
            <div className="w-10 h-10 border-3 border-[#D29324] border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-[#6B7280] font-medium">
              Loading project details…
            </span>
          </div>
        </div>
      }
    >
      <ProjectDetailContent />
    </Suspense>
  );
}
