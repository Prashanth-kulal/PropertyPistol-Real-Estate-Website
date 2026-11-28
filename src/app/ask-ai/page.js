"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Sparkles,
  Bot,
  Send,
  Plus,
  Clock,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  PhoneCall,
  ShieldCheck,
  Building2,
  MapPin,
  ExternalLink,
  MessageSquare,
  HelpCircle,
  CheckCircle2,
  Compass,
  ArrowRight,
  Mic,
  Star,
  Check,
  Trash2,
  RotateCcw
} from "lucide-react";
import { PROJECTS, CITIES, getProjectSlug } from "@/data";
import { askAura, submitLead } from "@/lib/api";
import WishlistButton from "@/components/common/WishlistButton";
import AiResponseRenderer from "@/components/common/AiResponseRenderer";

// Initial Suggestion Prompts matching PropertyPistol reference
const REFERENCE_PROMPTS = [
  "Which is the best location to invest in Mumbai?",
  "Which Noida localities offer the best ROI?",
  "I want to buy a 2 BHK in Pune",
  "We want a apartment in Worli with sunset view",
  "Which areas in Bangalore are ideal for first-time buyers?",
  "Top developer projects with direct builder discount",
  "Luxury 3 BHK near BKC with zero brokerage",
  "Ready-to-move apartments in Powai under 3 Cr"
];

// Default starter conversations are empty to ensure only authentic customer interactions appear in history
const DEFAULT_STARTER_CONVERSATIONS = [];

// Helper functions outside component to guarantee React 19 purity
function getNow() {
  return Date.now();
}

function createTimestamp() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function createId(prefix = "id") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function loadStoredConversations() {
  if (typeof window === "undefined") return [];
  try {
    const saved = localStorage.getItem("auraliving_ask_ai_conversations_v1");

    // Inspect legacy storage keys if primary key is not present
    if (!saved) {
      const legacyKeys = [
        "auraliving_ask_ai_history",
        "ask_ai_chats",
        "auraliving_chat_sessions",
        "recentChats",
        "aura_ai_conversations"
      ];
      for (const k of legacyKeys) {
        const val = localStorage.getItem(k);
        if (val) {
          try {
            const parsed = JSON.parse(val);
            if (Array.isArray(parsed) && parsed.length > 0) {
              const migrated = parsed
                .filter(item => item && !["c1", "c2", "c3", "c4"].includes(item.id))
                .map((item, idx) => ({
                  id: item.id || `migrated-${idx}`,
                  title: item.title || item.query || item.text || `Conversation ${idx + 1}`,
                  date: item.date || "Past",
                  updatedAt: item.updatedAt || 0,
                  sessionId: item.sessionId || null,
                  messages: Array.isArray(item.messages)
                    ? item.messages
                    : item.text
                    ? [
                        {
                          id: `mig-${idx}`,
                          sender: "user",
                          text: item.text,
                          timestamp: item.date || "Past"
                        }
                      ]
                    : []
                }));
              if (migrated.length > 0) {
                localStorage.setItem("auraliving_ask_ai_conversations_v1", JSON.stringify(migrated));
                return migrated;
              }
            }
          } catch {}
        }
      }
    }

    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        // Strip synthetic sample history (c1..c4) unless the user continued the chat
        const authentic = parsed.filter(c => {
          if (!c) return false;
          if (["c1", "c2", "c3", "c4"].includes(c.id) && Array.isArray(c.messages) && c.messages.length <= 2) {
            return false;
          }
          return true;
        });
        return authentic;
      }
    }
  } catch {}
  return [];
}

export default function AskAiPage() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [queryInput, setQueryInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  // Durable Conversations State with synchronous lazy initialization
  const [conversations, setConversations] = useState(loadStoredConversations);
  const [activeConversationId, setActiveConversationId] = useState(() => {
    if (typeof window === "undefined") return null;
    try {
      return localStorage.getItem("auraliving_ask_ai_active_id") || null;
    } catch {
      return null;
    }
  });
  const [messages, setMessages] = useState(() => {
    const list = loadStoredConversations();
    if (typeof window !== "undefined") {
      try {
        const activeId = localStorage.getItem("auraliving_ask_ai_active_id");
        const found = list.find((c) => c.id === activeId);
        if (found) return found.messages || [];
      } catch {}
    }
    return [];
  });
  const [sessionId, setSessionId] = useState(() => {
    const list = loadStoredConversations();
    if (typeof window !== "undefined") {
      try {
        const activeId = localStorage.getItem("auraliving_ask_ai_active_id");
        const found = list.find((c) => c.id === activeId);
        if (found) return found.sessionId || null;
      } catch {}
    }
    return null;
  });

  const hasProcessedUrlQuery = useRef(false);

  // Dream Home Enquiry Modal State
  const [isEnquiryModalOpen, setIsEnquiryModalOpen] = useState(false);
  const [enquiryProject, setEnquiryProject] = useState(null);
  const [enquiryForm, setEnquiryForm] = useState({
    name: "",
    phone: "",
    email: "",
    allowSellers: true,
    whatsappUpdates: true
  });
  const [enquirySubmitted, setEnquirySubmitted] = useState(false);
  const [enquirySubmitting, setEnquirySubmitting] = useState(false);

  const messagesEndRef = useRef(null);

  // Synchronize conversations to durable localStorage
  useEffect(() => {
    if (typeof window !== "undefined" && conversations.length > 0) {
      try {
        localStorage.setItem("auraliving_ask_ai_conversations_v1", JSON.stringify(conversations));
      } catch (e) {
        console.warn("[Ask AI] Failed to save conversations to localStorage:", e);
      }
    }
  }, [conversations]);

  // Synchronize activeConversationId
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        if (activeConversationId) {
          localStorage.setItem("auraliving_ask_ai_active_id", activeConversationId);
        } else {
          localStorage.removeItem("auraliving_ask_ai_active_id");
        }
      } catch {}
    }
  }, [activeConversationId]);

  // Auto-scroll conversation
  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isTyping]);

  // Switch to an existing conversation
  const handleSelectConversation = (convId) => {
    const conv = conversations.find((c) => c.id === convId);
    if (!conv) return;
    setActiveConversationId(conv.id);
    setMessages(conv.messages || []);
    setSessionId(conv.sessionId || conv.id);
    setMobileSidebarOpen(false);
  };

  // Start a fresh, clean conversation session
  const handleStartNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setSessionId(null);
    setQueryInput("");
    setMobileSidebarOpen(false);
  };

  // Delete an individual conversation
  const handleDeleteConversation = (convId, e) => {
    if (e) e.stopPropagation();
    setConversations((prev) => {
      const updated = prev.filter((c) => c.id !== convId);
      try {
        localStorage.setItem("auraliving_ask_ai_conversations_v1", JSON.stringify(updated));
      } catch {}
      return updated;
    });

    if (activeConversationId === convId) {
      handleStartNewChat();
    }
  };

  // Send message logic with durable persistence and multi-turn context
  const handleSendMessage = async (textToSend, isRetry = false) => {
    const query = (textToSend || queryInput).trim();
    if (!query || isTyping) return;

    let targetConvId = activeConversationId;
    let currentConvMessages = messages;

    // If retrying, remove previous error message if present
    if (isRetry && currentConvMessages.length > 0 && currentConvMessages[currentConvMessages.length - 1].isError) {
      currentConvMessages = currentConvMessages.slice(0, -1);
    }

    let userMsg;
    if (!isRetry) {
      userMsg = {
        id: createId("usr"),
        sender: "user",
        text: query,
        timestamp: createTimestamp()
      };
      currentConvMessages = [...currentConvMessages, userMsg];
      setMessages(currentConvMessages);
      setQueryInput("");
    }

    setIsTyping(true);

    // If this is a new conversation session, initialize it immediately
    if (!targetConvId) {
      targetConvId = createId("conv");
      setActiveConversationId(targetConvId);
      const title = query.length > 38 ? `${query.slice(0, 38)}...` : query;
      const newConv = {
        id: targetConvId,
        title,
        date: "Just now",
        updatedAt: getNow(),
        sessionId: null,
        messages: currentConvMessages
      };
      setConversations((prev) => [newConv, ...prev.filter((c) => c.id !== targetConvId)]);
    } else {
      // Update existing conversation in list
      setConversations((prev) => {
        return prev.map((c) => {
          if (c.id === targetConvId) {
            return {
              ...c,
              updatedAt: getNow(),
              date: "Just now",
              messages: currentConvMessages
            };
          }
          return c;
        });
      });
    }

    try {
      // Build conversation history for multi-turn context
      const history = currentConvMessages.map((m) => ({
        role: m.sender === "user" ? "user" : "model",
        text: m.text || `${m.title || ""} - ${m.summary || ""}`
      }));

      const res = await askAura(query, { sessionId, history });

      if (res && res.sessionId) {
        setSessionId(res.sessionId);
      }

      const aiMsg = {
        id: createId("ai"),
        sender: "assistant",
        title: res?.title || "Property Advisory",
        summary: res?.summary || "",
        sections: res?.sections || [],
        points: res?.points || [],
        comparisonTable: res?.comparisonTable || null,
        calculation: res?.calculation || null,
        floorPlans: res?.floorPlans || null,
        cards: res?.cards || res?.propertyCards || [],
        followUps: res?.followUps || ["Schedule a site visit", "Calculate EMI for this property", "Show ready-to-move options"],
        mode: res?.mode || (res?.provider === "gemini" ? "gemini" : "rule-based-fallback"),
        model: res?.model || null,
        timestamp: createTimestamp()
      };

      const finalMessages = [...currentConvMessages, aiMsg];
      setMessages(finalMessages);

      // Save complete updated conversation to list
      setConversations((prev) => {
        const found = prev.find((c) => c.id === targetConvId);
        const updatedConv = {
          ...(found || { id: targetConvId, title: query.slice(0, 38) }),
          sessionId: res?.sessionId || sessionId || targetConvId,
          updatedAt: getNow(),
          messages: finalMessages
        };
        return [updatedConv, ...prev.filter((c) => c.id !== targetConvId)];
      });
    } catch (err) {
      console.error("[Ask AI Page] Error fetching advisory response:", err);
      const errorAiMsg = {
        id: createId("err"),
        sender: "assistant",
        title: "Connection Notice",
        summary: "The AI advisory engine encountered a temporary network delay reaching the catalog service.",
        points: [
          "Your query has been safely preserved in this session.",
          "Click Retry below to resubmit directly to the backend."
        ],
        isError: true,
        failedQuery: query,
        followUps: ["Try again", "Show properties in Mumbai", "Calculate EMI"],
        mode: "client_fallback",
        timestamp: createTimestamp()
      };

      const finalMessages = [...currentConvMessages, errorAiMsg];
      setMessages(finalMessages);

      setConversations((prev) => {
        const found = prev.find((c) => c.id === targetConvId);
        const updatedConv = {
          ...(found || { id: targetConvId, title: query.slice(0, 38) }),
          updatedAt: getNow(),
          messages: finalMessages
        };
        return [updatedConv, ...prev.filter((c) => c.id !== targetConvId)];
      });
    } finally {
      setIsTyping(false);
    }
  };

  // Retry failed query
  const handleRetry = (query) => {
    handleSendMessage(query, true);
  };

  const handleOpenEnquiryModal = (project) => {
    setEnquiryProject(project);
    setEnquirySubmitted(false);
    setIsEnquiryModalOpen(true);
  };

  const handleEnquirySubmit = async (e) => {
    e.preventDefault();
    if (!enquiryForm.name || !enquiryForm.phone) return;
    setEnquirySubmitting(true);
    try {
      await submitLead({
        name: enquiryForm.name,
        phone: enquiryForm.phone,
        email: enquiryForm.email,
        allowSellers: enquiryForm.allowSellers,
        whatsappUpdates: enquiryForm.whatsappUpdates,
        project: enquiryProject ? enquiryProject.name : undefined,
        city: enquiryProject ? enquiryProject.city : undefined,
        source: "ask-ai"
      });
      setEnquirySubmitted(true);
    } catch (err) {
      console.warn("[Ask AI Enquiry] Lead submission warning:", err);
      setEnquirySubmitted(true);
    } finally {
      setEnquirySubmitting(false);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-[#FAF8F4] text-[#252525] font-['Poppins',sans-serif] overflow-hidden">
      
      {/* MAIN TWO-PANE LAYOUT: Sidebar (LEFT) + Chat Workspace (RIGHT) */}
      <div className="flex-1 flex overflow-hidden relative">

        {/* ================= LEFT SIDEBAR ================= */}
        {/* Desktop Sidebar */}
        <aside
          className={`hidden md:flex flex-col bg-[#1F1F1F] text-white border-r border-gray-800 transition-all duration-300 z-20 ${
            sidebarCollapsed ? "w-20 items-center" : "w-72"
          }`}
        >
          {/* Logo Section */}
          <div className="p-4 border-b border-gray-800 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 group" aria-label="Deepshi Group of Companies Home">
              {sidebarCollapsed ? (
                <Image
                  src="/images/logo/logo-emblem.png"
                  alt="Deepshi Group of Companies"
                  width={32}
                  height={32}
                  className="w-8 h-8 object-contain transition-transform duration-200 group-hover:scale-105"
                />
              ) : (
                <Image
                  src="/images/logo/logo-white.png"
                  alt="Deepshi Group of Companies"
                  width={180}
                  height={76}
                  className="h-8 w-auto object-contain transition-transform duration-200 group-hover:scale-105"
                />
              )}
            </Link>

            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="text-gray-400 hover:text-white p-1 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
              title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          {/* New Chat Button */}
          <div className="p-3">
            <button
              type="button"
              onClick={handleStartNewChat}
              className={`w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#D29324] to-[#AE7419] hover:opacity-95 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer ${
                sidebarCollapsed ? "px-0" : ""
              }`}
              title="New Chat"
            >
              <Plus className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>New Chat</span>}
            </button>
          </div>

          {/* Recent Conversations List */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
            {!sidebarCollapsed && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-2 block mb-2">
                Saved Conversations
              </span>
            )}
            {conversations.length === 0 ? (
              !sidebarCollapsed && (
                <div className="px-3 py-6 text-center text-gray-400 text-xs">
                  <Clock className="w-5 h-5 mx-auto mb-2 opacity-40 text-gray-500" />
                  <p className="font-medium text-gray-300">No saved history yet</p>
                  <p className="text-[10px] text-gray-500 mt-1">Your authentic conversations will be saved here.</p>
                </div>
              )
            ) : (
              conversations.map((chat) => {
                const isActive = chat.id === activeConversationId;
                return (
                  <div
                    key={chat.id}
                    className={`group/item relative flex items-center rounded-xl transition-all cursor-pointer ${
                      isActive
                        ? "bg-white/15 text-white font-medium border-l-2 border-[#D29324]"
                        : "text-gray-300 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(chat.id)}
                      className={`flex-1 text-left p-2 text-xs flex items-center gap-2.5 overflow-hidden cursor-pointer ${
                        sidebarCollapsed ? "justify-center" : ""
                      }`}
                      title={chat.title}
                    >
                      <Clock
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? "text-[#D29324]" : "text-gray-400 group-hover/item:text-[#D29324]"
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <span className="truncate flex-1">{chat.title}</span>
                      )}
                    </button>

                    {!sidebarCollapsed && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteConversation(chat.id, e)}
                        className="opacity-0 group-hover/item:opacity-100 p-1.5 mr-1 text-gray-400 hover:text-rose-400 rounded-lg transition-all cursor-pointer"
                        title="Delete Conversation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Section */}
          <div className="p-3 border-t border-gray-800">
            <Link
              href="/"
              className={`w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold flex items-center gap-2 transition-colors ${
                sidebarCollapsed ? "justify-center px-0" : ""
              }`}
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Back to AuraLiving</span>}
            </Link>
          </div>
        </aside>

        {/* Mobile Slide-Out Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setMobileSidebarOpen(false)}
            ></div>
            <div className="relative w-72 bg-[#1F1F1F] text-white flex flex-col h-full shadow-2xl z-10">
              <div className="p-4 border-b border-gray-800 flex items-center justify-between">
                <span className="text-sm font-bold text-white">Aura AI Navigation</span>
                <button
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1 rounded-md text-gray-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-3">
                <button
                  onClick={() => {
                    handleStartNewChat();
                    setMobileSidebarOpen(false);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#D29324] text-white font-bold text-xs flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Chat</span>
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-2 block mb-2">
                  Saved Conversations
                </span>
                {conversations.length === 0 ? (
                  <div className="px-3 py-6 text-center text-gray-400 text-xs">
                    <Clock className="w-5 h-5 mx-auto mb-2 opacity-40 text-gray-500" />
                    <p className="font-medium text-gray-300">No saved history yet</p>
                  </div>
                ) : (
                  conversations.map((chat) => {
                    const isActive = chat.id === activeConversationId;
                    return (
                      <div
                        key={chat.id}
                        className={`flex items-center rounded-xl p-1 transition-colors ${
                          isActive ? "bg-white/15 text-white" : "text-gray-300 hover:bg-white/10"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectConversation(chat.id);
                            setMobileSidebarOpen(false);
                          }}
                          className="flex-1 text-left p-2 text-xs flex items-center gap-2 truncate cursor-pointer"
                        >
                          <Clock className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-[#D29324]" : "text-gray-400"}`} />
                          <span className="truncate">{chat.title}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteConversation(chat.id, e)}
                          className="p-1.5 text-gray-400 hover:text-rose-400 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="p-3 border-t border-gray-800">
                <Link
                  href="/"
                  className="w-full py-2 px-3 rounded-xl bg-white/5 text-gray-300 text-xs font-semibold flex items-center gap-2"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Back to AuraLiving Home</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* ================= RIGHT WORKSPACE ================= */}
        <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#FAF8F4]">
          
          {/* Top Sub-Header matching PropertyPistol's header-ai */}
          <header className="h-14 bg-white border-b border-[#E8E3DA] px-4 sm:px-6 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              {/* Mobile Menu trigger */}
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="md:hidden text-gray-600 hover:text-[#252525] p-1.5 rounded-lg hover:bg-gray-100"
              >
                <Menu className="w-5 h-5" />
              </button>

              <nav className="hidden sm:flex items-center gap-6 text-xs font-semibold text-[#6B7280]">
                <Link href="/" className="hover:text-[#D29324] transition-colors">
                  Discover
                </Link>
                <Link href="/post-property" className="hover:text-[#D29324] transition-colors">
                  Post Property
                </Link>
                <Link href="/why-us" className="hover:text-[#D29324] transition-colors">
                  Why Us
                </Link>
                <Link href="/services" className="hover:text-[#D29324] transition-colors">
                  Services
                </Link>
              </nav>
            </div>

            {/* Talk to us hotline */}
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#6B7280] hidden sm:inline">Talk to us:</span>
              <a
                href="tel:18002094040"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#AE7419] bg-[#FBF1DF] px-3 py-1.5 rounded-full border border-[#D29324]/30 hover:bg-[#D29324] hover:text-white transition-all"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>+91 8080 190190</span>
              </a>
            </div>
          </header>

          {/* Main Chat Stage / Conversation Container */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 max-w-4xl w-full mx-auto flex flex-col">
            
            {/* INITIAL GREETING STATE (Shown when no messages yet) */}
            {messages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center my-auto py-8">
                
                {/* AI Animation Orb matching PropertyPistol's ai-animation */}
                <div className="relative mb-6">
                  {/* Outer pulsating golden halo */}
                  <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-[#D29324] via-[#FBF1DF] to-[#AE7419] opacity-75 blur-lg animate-pulse"></div>
                  {/* Inner orb with sparkle */}
                  <div className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-gradient-to-br from-[#D29324] to-[#AE7419] shadow-xl flex items-center justify-center text-white">
                    <Sparkles className="w-8 h-8 fill-white/20 animate-spin-slow" />
                  </div>
                </div>

                {/* Main Heading & Disclaimer */}
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#252525] tracking-tight">
                  How can I help you today?
                </h1>
                <p className="text-xs sm:text-sm text-[#6B7280] mt-2 max-w-md">
                  Ask a clear and specific question to get the most accurate results.
                </p>

                {/* Horizontal Marquee / Track of Example Prompt Cards */}
                <div className="w-full mt-8 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl mx-auto">
                    {REFERENCE_PROMPTS.slice(0, 6).map((prompt, pIdx) => (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => handleSendMessage(prompt)}
                        className="p-3.5 rounded-2xl bg-white hover:bg-[#FBF1DF] border border-[#E8E3DA] hover:border-[#D29324] text-xs font-semibold text-[#252525] hover:text-[#AE7419] transition-all text-left flex items-start gap-2.5 shadow-2xs group cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 text-[#D29324] group-hover:scale-110 transition-transform shrink-0 mt-0.5" />
                        <span className="leading-snug">{prompt}</span>
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            ) : (
              /* ACTIVE CONVERSATION FEED */
              <div className="space-y-6 pb-6">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    {/* User Message */}
                    {msg.sender === "user" ? (
                      <div className="max-w-[85%] sm:max-w-[70%] bg-gradient-to-r from-[#D29324] to-[#AE7419] text-white p-4 rounded-2xl rounded-tr-xs shadow-md">
                        <p className="text-xs sm:text-sm font-medium leading-relaxed">
                          {msg.text}
                        </p>
                        <span className="text-[10px] text-white/75 block text-right mt-1">
                          {msg.timestamp}
                        </span>
                      </div>
                    ) : (
                      /* AI Assistant Message */
                      <div className="w-full bg-white rounded-2xl border border-[#E8E3DA] p-5 sm:p-6 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-[#E8E3DA]">
                          <div className="w-6 h-6 rounded-full bg-[#FBF1DF] text-[#D29324] flex items-center justify-center">
                            <Sparkles className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-xs font-bold text-[#AE7419] uppercase tracking-wider">
                            Aura AI Property Advisory
                          </span>
                          {msg.mode && (
                            <span className="text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-[#FBF1DF] text-[#D29324] border border-[#D29324]/30">
                              {msg.mode === "gemini" || msg.mode === "hybrid_gemini_tools"
                                ? "Gemini Live"
                                : msg.mode === "deterministic_tools"
                                ? "Verified Catalog Engine"
                                : msg.mode === "client_fallback"
                                ? "Offline Catalog Mode"
                                : "Advisory Engine"}
                            </span>
                          )}
                          <span className="text-[10px] text-[#6B7280] ml-auto">
                            {msg.timestamp}
                          </span>
                        </div>

                        {/* Rich Structured Response Renderer (Zero Raw Markdown Symbols) */}
                        <AiResponseRenderer message={msg} />

                        {/* Retry Button if request encountered an error */}
                        {msg.isError && msg.failedQuery && (
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={() => handleRetry(msg.failedQuery)}
                              disabled={isTyping}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white font-bold text-xs transition-all shadow-sm cursor-pointer disabled:opacity-50"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Retry Request</span>
                            </button>
                          </div>
                        )}

                        {/* Recommended Project Cards Matching Query */}
                        {msg.cards && msg.cards.length > 0 && (
                          <div className="pt-3 space-y-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#AE7419] block">
                              Recommended Properties:
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {msg.cards.map((proj) => {
                                const projSlug = proj.slug || (typeof getProjectSlug === "function" ? getProjectSlug(proj) : proj.id);
                                const rawPrice = proj.price ? String(proj.price).trim() : "";
                                let priceDisplay = rawPrice;
                                if (!rawPrice || /request|call|tba/i.test(rawPrice)) {
                                  priceDisplay = "Price on Request";
                                } else if (!rawPrice.startsWith("₹") && !rawPrice.startsWith("AED")) {
                                  priceDisplay = `₹ ${rawPrice}`;
                                }
                                const cleanLoc = proj.location ? proj.location.replace(/,\s*([^,]+),\s*\1$/i, ", $1") : (proj.cityName || "");
                                return (
                                <div
                                  key={proj.id || projSlug}
                                  className="bg-[#FAF8F4] rounded-xl border border-[#E8E3DA] overflow-hidden p-3 flex flex-col justify-between group hover:border-[#D29324] transition-all"
                                >
                                  {proj.image && (
                                    <div className="relative w-full h-28 mb-2 rounded-lg overflow-hidden bg-gray-100">
                                      <Image
                                        src={proj.image}
                                        alt={proj.name}
                                        fill
                                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                                        unoptimized
                                      />
                                      {proj.status && (
                                        <span className="absolute top-2 left-2 bg-black/60 backdrop-blur-xs text-white text-[9px] px-2 py-0.5 rounded font-medium">
                                          {proj.status}
                                        </span>
                                      )}
                                      {proj.has3D && (
                                        <span className="absolute top-2 right-2 bg-[#D29324] text-white text-[9px] px-1.5 py-0.5 rounded font-bold">
                                          3D Tour
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  <div>
                                    <div className="flex justify-between items-start gap-2 mb-1.5">
                                      <Link
                                        href={proj.destination || `/projects/${projSlug}`}
                                        className="text-xs font-bold text-[#252525] group-hover:text-[#AE7419] transition-colors line-clamp-1 flex-1"
                                      >
                                        {proj.name}
                                      </Link>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <span className="text-[10px] font-bold text-[#D29324]">
                                          {priceDisplay}
                                        </span>
                                        <WishlistButton project={proj} size="sm" variant="minimal" />
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 text-[11px] text-[#6B7280] mb-2">
                                      <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                                      <span className="truncate">{cleanLoc}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px] text-[#6B7280] pb-2 border-b border-gray-200">
                                      <span>By {proj.builder}</span>
                                      <span>•</span>
                                      <span>{proj.flatTypes}</span>
                                    </div>
                                  </div>

                                  <div className="pt-2 flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-[#AE7419]">
                                      Direct Developer Listing
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEnquiryModal(proj)}
                                      className="px-2.5 py-1 rounded-lg bg-[#D29324] hover:bg-[#AE7419] text-white text-[11px] font-bold transition-all cursor-pointer shadow-2xs"
                                    >
                                      Inquire Details →
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                            </div>
                          </div>
                        )}

                        {/* Follow-up Prompts */}
                        {msg.followUps && msg.followUps.length > 0 && (
                          <div className="pt-2 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] text-[#6B7280] font-medium">Follow-up:</span>
                            {msg.followUps.map((f, fIdx) => (
                              <button
                                key={fIdx}
                                type="button"
                                onClick={() => handleSendMessage(f)}
                                className="px-3 py-1 rounded-full bg-[#FAF8F4] hover:bg-[#FBF1DF] border border-[#E8E3DA] hover:border-[#D29324] text-[11px] font-semibold text-[#252525] transition-all cursor-pointer"
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {/* Typing Indicator */}
                {isTyping && (
                  <div className="flex items-center gap-2 text-xs text-[#6B7280] bg-white p-3.5 rounded-2xl border border-[#E8E3DA] w-fit">
                    <Sparkles className="w-4 h-4 text-[#D29324] animate-spin" />
                    <span>Aura AI is analyzing verified developer inventory...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* ================= FIXED BOTTOM INPUT BAR ================= */}
          <div className="bg-white border-t border-[#E8E3DA] p-4 shrink-0 shadow-sm">
            <div className="max-w-4xl mx-auto">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-center gap-2 bg-[#FAF8F4] rounded-full border border-[#E8E3DA] focus-within:border-[#D29324] focus-within:ring-2 focus-within:ring-[#D29324]/20 p-1.5 transition-all"
              >
                <input
                  type="text"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="Ask AI..."
                  className="flex-1 px-4 py-2 text-xs sm:text-sm text-[#252525] placeholder-gray-400 bg-transparent focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={!queryInput.trim()}
                  className="w-9 h-9 rounded-full bg-[#D29324] hover:bg-[#AE7419] text-white flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs shrink-0"
                  title="Send Query"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

              <p className="text-[11px] text-[#6B7280] text-center mt-2">
                Ask a clear and specific question to get the most accurate results.
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* ================= MODAL: Let's Find Your Dream Home ================= */}
      {isEnquiryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full border border-[#E8E3DA] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 bg-[#FAF8F4] border-b border-[#E8E3DA]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#AE7419]">
                  Personalized Advisory
                </span>
                <h3 className="text-lg font-bold text-[#252525]">
                  Let&apos;s Find Your Dream Home
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEnquiryModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-gray-100 flex items-center justify-center text-gray-500 hover:text-gray-900 border border-[#E8E3DA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              {enquirySubmitted ? (
                <div className="text-center py-6 space-y-3">
                  <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full mx-auto flex items-center justify-center">
                    <Check className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-[#252525]">
                    Inquiry Shortlist Registered!
                  </h4>
                  <p className="text-xs text-[#6B7280] leading-relaxed">
                    Thank you, <strong>{enquiryForm.name}</strong>. Our certified property advisor for{" "}
                    <strong>{enquiryProject ? enquiryProject.name : "your chosen locality"}</strong>{" "}
                    will contact you at <strong>{enquiryForm.phone}</strong> with complete floor plans, pricing sheets, and direct builder offers.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setIsEnquiryModalOpen(false)}
                      className="px-6 py-2 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white text-xs font-bold cursor-pointer"
                    >
                      Continue Exploring
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleEnquirySubmit} className="space-y-4">
                  {enquiryProject && (
                    <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E8E3DA] flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-[#252525] block">{enquiryProject.name}</span>
                        <span className="text-[11px] text-[#6B7280]">{enquiryProject.location}</span>
                      </div>
                      <span className="font-bold text-[#D29324]">₹{enquiryProject.price}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#252525] mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={enquiryForm.name}
                      onChange={(e) => setEnquiryForm({ ...enquiryForm, name: e.target.value })}
                      placeholder="e.g. Rajiv Mehra"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8E3DA] bg-white text-xs text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#D29324]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#252525] mb-1">
                      Phone Number *
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[#E8E3DA] bg-[#FAF8F4] text-xs font-bold text-[#6B7280]">
                        +91
                      </span>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={enquiryForm.phone}
                        onChange={(e) => setEnquiryForm({ ...enquiryForm, phone: e.target.value })}
                        placeholder="9876543210"
                        className="w-full px-3.5 py-2.5 rounded-r-xl border border-[#E8E3DA] bg-white text-xs text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#D29324]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#252525] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={enquiryForm.email}
                      onChange={(e) => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
                      placeholder="rajiv@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8E3DA] bg-white text-xs text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#D29324]"
                    />
                  </div>

                  {/* Checkboxes matching reference */}
                  <div className="space-y-2 pt-1 text-xs text-[#252525]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enquiryForm.allowSellers}
                        onChange={(e) => setEnquiryForm({ ...enquiryForm, allowSellers: e.target.checked })}
                        className="w-4 h-4 accent-[#D29324] rounded"
                      />
                      <span>Allow verified developer partners to contact me</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enquiryForm.whatsappUpdates}
                        onChange={(e) => setEnquiryForm({ ...enquiryForm, whatsappUpdates: e.target.checked })}
                        className="w-4 h-4 accent-[#D29324] rounded"
                      />
                      <span>Get WhatsApp updates with shortlisted units &amp; price sheets</span>
                    </label>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={enquirySubmitting}
                      className="w-full py-3 rounded-xl bg-[#D29324] hover:bg-[#AE7419] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer disabled:opacity-70"
                    >
                      {enquirySubmitting ? "Processing..." : "Proceed"}
                    </button>
                  </div>

                  {/* DNC Disclaimer matching reference */}
                  <p className="text-[10px] text-[#6B7280] leading-snug">
                    I authorize AuraLiving and its certified representatives to Call, SMS, Email, or WhatsApp me about property options and developer offers. This consent overrides any DNC/NDNC registration.
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
