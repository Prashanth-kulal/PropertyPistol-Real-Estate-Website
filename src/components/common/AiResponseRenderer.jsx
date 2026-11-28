"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { CheckCircle2, Calculator, Table, Layers, ArrowUpRight, ShieldCheck, MapPin } from "lucide-react";

/**
 * Safely parse inline markdown (bold, italic) into React elements
 * without dangerouslySetInnerHTML to prevent script injection.
 */
export function formatRichText(text) {
  if (!text || typeof text !== "string") return null;

  // Split on **bold** or *italic* tokens
  const parts = [];
  let remaining = text;
  let keyIdx = 0;

  // Pattern matches **bold** or *italic*
  const pattern = /(\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let match;
  let lastIndex = 0;

  while ((match = pattern.exec(text)) !== null) {
    // Text before match
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }

    if (match[2]) {
      // Bold **match**
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#1F1F1F]">
          {match[2]}
        </strong>
      );
    } else if (match[3]) {
      // Italic *match*
      parts.push(
        <em key={`i-${keyIdx++}`} className="italic text-[#4B5563]">
          {match[3]}
        </em>
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

/**
 * Clean any remaining markdown heading symbols or pipe characters
 */
function cleanHeadingText(text) {
  if (!text || typeof text !== "string") return "";
  return text.replace(/^#{1,6}\s+/, "").replace(/\*\*([^*]+)\*\*/g, "$1").trim();
}

/**
 * Responsive Project Comparison Table Component
 */
export function ComparisonTable({ table }) {
  if (!table || !Array.isArray(table.headers) || !Array.isArray(table.rows)) {
    return null;
  }

  return (
    <div className="w-full my-3 overflow-hidden rounded-xl border border-[#E8E3DA] bg-white shadow-2xs">
      <div className="px-3 py-2 bg-[#FAF8F4] border-b border-[#E8E3DA] flex items-center gap-1.5 text-xs font-bold text-[#AE7419]">
        <Table className="w-3.5 h-3.5 text-[#D29324]" />
        <span>Project Comparison</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#FAF8F4] text-[#1F1F1F] border-b border-[#E8E3DA]">
              {table.headers.map((header, idx) => (
                <th
                  key={idx}
                  className={`p-2.5 font-bold whitespace-nowrap ${
                    idx === 0 ? "text-[#6B7280] w-1/4" : "text-[#D29324]"
                  }`}
                >
                  {cleanHeadingText(header)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E3DA]/60">
            {table.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={rIdx % 2 === 0 ? "bg-white" : "bg-[#FAF8F4]/50 hover:bg-[#FBF1DF]/30"}
              >
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className={`p-2.5 text-xs ${
                      cIdx === 0
                        ? "font-semibold text-[#4B5563] bg-[#FAF8F4]/80"
                        : "text-[#252525]"
                    }`}
                  >
                    {formatRichText(String(cell))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Financial Calculation / EMI Summary Card Component
 */
export function CalculationCard({ calculation }) {
  if (!calculation) return null;

  return (
    <div className="my-3 p-4 rounded-xl bg-gradient-to-br from-[#FAF8F4] to-[#FBF1DF]/60 border border-[#D29324]/30 shadow-2xs">
      <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#D29324]/20">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#D29324] text-white flex items-center justify-center shadow-xs">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-[#1F1F1F] uppercase tracking-wider">
              Home Loan EMI Estimation
            </h4>
            <span className="text-[10px] text-[#6B7280]">
              80% Financing • {calculation.tenureYears || 20} Years Tenure
            </span>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-[#6B7280] block">Estimated Monthly EMI</span>
          <span className="text-base sm:text-lg font-black text-[#D29324]">
            ₹{calculation.monthlyEmi ? calculation.monthlyEmi.toLocaleString("en-IN") : "0"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
        <div className="bg-white p-2 rounded-lg border border-[#E8E3DA]">
          <span className="text-[10px] text-[#6B7280] block">Down Payment (20%)</span>
          <span className="font-bold text-[#1F1F1F]">
            ₹{calculation.downPayment ? calculation.downPayment.toLocaleString("en-IN") : "0"}
          </span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-[#E8E3DA]">
          <span className="text-[10px] text-[#6B7280] block">Loan Principal (80%)</span>
          <span className="font-bold text-[#1F1F1F]">
            ₹{calculation.principal ? calculation.principal.toLocaleString("en-IN") : "0"}
          </span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-[#E8E3DA]">
          <span className="text-[10px] text-[#6B7280] block">Interest Rate</span>
          <span className="font-bold text-[#1F1F1F]">
            {calculation.interestRate || 8.5}% p.a.
          </span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-[#E8E3DA]">
          <span className="text-[10px] text-[#6B7280] block">Total Repayment</span>
          <span className="font-bold text-[#1F1F1F]">
            ₹{calculation.totalPayment ? calculation.totalPayment.toLocaleString("en-IN") : "0"}
          </span>
        </div>
      </div>

      {calculation.disclaimer && (
        <p className="text-[10px] text-[#6B7280] mt-2.5 pt-2 border-t border-[#D29324]/15 italic">
          ℹ️ {calculation.disclaimer}
        </p>
      )}
    </div>
  );
}

/**
 * Floor Plans Preview Card Component
 */
export function FloorPlansPreview({ floorPlans, projectName }) {
  if (!floorPlans || !Array.isArray(floorPlans) || floorPlans.length === 0) return null;

  return (
    <div className="my-3 p-3.5 rounded-xl bg-white border border-[#E8E3DA] shadow-2xs">
      <div className="flex items-center gap-2 mb-2.5">
        <Layers className="w-4 h-4 text-[#D29324]" />
        <h4 className="text-xs font-bold text-[#1F1F1F]">
          Sanctioned Floor Plans {projectName ? `for ${projectName}` : ""}
        </h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {floorPlans.slice(0, 4).map((plan, idx) => (
          <div
            key={idx}
            className="p-2.5 rounded-lg border border-[#E8E3DA] bg-[#FAF8F4] flex items-center justify-between"
          >
            <div>
              <span className="text-xs font-bold text-[#1F1F1F] block">{plan.type}</span>
              <span className="text-[11px] text-[#6B7280]">
                {plan.carpetArea ? `Carpet Area: ${plan.carpetArea}` : "Standard Unit Layout"}
              </span>
            </div>
            <span
              className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                plan.has3D
                  ? "bg-[#D29324] text-white"
                  : "bg-[#FBF1DF] text-[#AE7419] border border-[#D29324]/30"
              }`}
            >
              {plan.has3D ? "3D Tour" : "2D Plan"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Main AI Response Content Renderer
 * Eliminates all raw markdown symbols and presents clean, styled React components
 */
export default function AiResponseRenderer({ message }) {
  if (!message) return null;

  const { title, summary, sections, points, comparisonTable, calculation, floorPlans } = message;

  return (
    <div className="space-y-3.5 text-xs sm:text-sm text-[#252525] leading-relaxed">
      {/* Title & Summary */}
      {title && (
        <h3 className="text-sm sm:text-base font-bold text-[#1F1F1F] leading-snug">
          {cleanHeadingText(title)}
        </h3>
      )}

      {summary && (
        <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
          {formatRichText(summary)}
        </p>
      )}

      {/* Comparison Table */}
      {comparisonTable && <ComparisonTable table={comparisonTable} />}

      {/* Financial Calculation */}
      {calculation && <CalculationCard calculation={calculation} />}

      {/* Floor Plans Preview */}
      {floorPlans && <FloorPlansPreview floorPlans={floorPlans} projectName={title} />}

      {/* Structured Sections */}
      {Array.isArray(sections) && sections.length > 0 ? (
        <div className="space-y-3 pt-1">
          {sections.map((sec, sIdx) => (
            <div key={sIdx} className="space-y-1.5">
              {sec.heading && (
                <h4 className="text-xs sm:text-sm font-bold text-[#1F1F1F] flex items-center gap-1.5">
                  <span className="w-1.5 h-3 rounded-full bg-[#D29324] shrink-0" />
                  <span>{cleanHeadingText(sec.heading)}</span>
                </h4>
              )}
              {sec.text && (
                <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed pl-3">
                  {formatRichText(sec.text)}
                </p>
              )}
              {Array.isArray(sec.points) && sec.points.length > 0 && (
                <ul className="space-y-1.5 pl-3 pt-1">
                  {sec.points.map((pt, pIdx) => (
                    <li
                      key={pIdx}
                      className="flex items-start gap-2 text-xs sm:text-[13px] text-[#252525]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#D29324] shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{formatRichText(pt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      ) : (
        /* Legacy Points Fallback */
        Array.isArray(points) &&
        points.length > 0 && (
          <ul className="space-y-1.5 pt-1">
            {points.map((pt, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs sm:text-[13px] text-[#252525]"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D29324] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{formatRichText(pt)}</span>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
