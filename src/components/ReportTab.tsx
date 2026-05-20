/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from "react";
import { FileText, Check, AlertCircle, Share2, Award, ClipboardCheck } from "lucide-react";
import { Company, DayTally } from "../types";
import { triggerHaptic } from "../utils/haptic";
import { handleExportPDF } from "../utils/pdfGenerator";
import { getLocalDateString } from "../utils/storage";

interface ReportTabProps {
  companies: Company[];
  tallies: DayTally;
  onResetAll: () => void;
}

export function ReportTab({ companies, tallies, onResetAll }: ReportTabProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Compute stats
  const grandTotal = useMemo(() => {
    return companies.reduce((sum, comp) => sum + (tallies[comp.id] || 0), 0);
  }, [companies, tallies]);

  const activeCompaniesCount = useMemo(() => {
    return companies.filter((c) => (tallies[c.id] || 0) > 0).length;
  }, [companies, tallies]);

  const sortedTallyList = useMemo(() => {
    return [...companies]
      .map((c) => ({
        ...c,
        count: tallies[c.id] || 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [companies, tallies]);

  // Handle shift report sharing
  const triggerShare = async () => {
    if (companies.length === 0) {
      setExportNotice("Please register companies in the Companys tab.");
      setTimeout(() => setExportNotice(null), 3000);
      return;
    }

    try {
      setIsExporting(true);
      triggerHaptic(50);
      const todayStr = getLocalDateString();
      const res = await handleExportPDF({
        dateString: todayStr,
        companies,
        tallies,
        grandTotal,
        reportTitle: "Active Daily Bike Shift Report",
      });

      setExportNotice(
        res.action === "share"
          ? "Report shared successfully via mobile systems!"
          : "Daily PDF Report downloaded to downloads folder."
      );
      setTimeout(() => setExportNotice(null), 3500);
    } catch (e) {
      console.error(e);
      setExportNotice("Failed to generate report.");
      setTimeout(() => setExportNotice(null), 3500);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A0A] text-[#F5F5F5] font-sans p-6 pb-28">
      {/* 1. Header Details */}
      <div className="max-w-xl mx-auto w-full mb-6">
        <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          <FileText className="h-5 w-5 text-green-400" />
          DAILY SHIFT SUMMARY
        </h2>
        <p className="text-xs text-[#888] mt-1.5 leading-relaxed">
          Compile yesterday's or today's active tallies into a certified log report. Generate, preview, and share securely.
        </p>
      </div>

      <div className="max-w-xl mx-auto w-full space-y-5 flex-1">
        {/* Stats Summary dashboard widgets */}
        <div className="grid grid-cols-2 gap-3.5">
          <div className="bg-[#161616] border border-[#222] p-4 rounded-2xl flex flex-col justify-between">
            <span className="text-[9px] font-mono tracking-wider uppercase text-[#888] block mb-1">
              GRAND TOTAL LOGS
            </span>
            <span className="text-3xl font-mono font-bold text-white tracking-tight">
              {String(grandTotal).padStart(3, "0")}
            </span>
            <span className="text-[10px] text-green-400 font-mono mt-1.5 flex items-center gap-1">
              <span className="h-1.5 w-1.5 bg-green-400 rounded-full animate-pulse" />
              Bikes registered today
            </span>
          </div>

          <div className="bg-[#161616] border border-[#222] p-4 rounded-2xl flex flex-col justify-between">
            <span className="text-[9px] font-mono tracking-wider uppercase text-[#888] block mb-1">
              ACTIVE PROVIDERS
            </span>
            <span className="text-3xl font-mono font-bold text-white tracking-tight">
              {activeCompaniesCount} / {companies.length}
            </span>
            <span className="text-[10px] text-[#888] font-mono mt-1.5">
              Unique logistics lines active
            </span>
          </div>
        </div>

        {/* Master Export Trigger Panel */}
        <div className="bg-[#161616] border border-[#222] rounded-2xl p-5 shadow-lg text-center space-y-4">
          <div className="mx-auto w-10 h-10 bg-green-950/20 border border-green-500/20 rounded-full flex items-center justify-center">
            <ClipboardCheck className="h-5 w-5 text-green-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Share Certified Shift PDF</h3>
            <p className="text-xs text-[#888] mt-1 pr-1 pl-1">
              Produces a styled layout containing all company entries, time metrics, and certification badges.
            </p>
          </div>

          <button
            onClick={triggerShare}
            disabled={isExporting}
            className="w-full flex items-center justify-center gap-2.5 py-3 px-4 bg-green-600 hover:bg-green-500 active:bg-green-700 disabled:opacity-50 text-white font-semibold rounded-xl text-xs transition select-none cursor-pointer shadow-lg shadow-green-950/40"
          >
            <Share2 className="h-4 w-4" />
            {isExporting ? "Generating PDF report..." : "Share Report"}
          </button>

          {exportNotice && (
            <div className="p-2.5 bg-[#0A0A0A] border border-green-500/20 rounded-xl text-xs text-center text-green-400 animate-fade-in flex items-center justify-center gap-1.5 font-medium">
              <Check className="h-3.5 w-3.5 text-green-400" />
              {exportNotice}
            </div>
          )}
        </div>

        {/* Breakdown List Section */}
        <div className="bg-[#161616] border border-[#222] rounded-2xl p-4 shadow-lg space-y-3">
          <span className="text-[10px] font-mono font-bold text-[#888] uppercase tracking-[0.15em] block pb-2 border-b border-[#222]/60">
            PROVIDER TALLY DISTRIBUTION
          </span>

          <div className="space-y-2.5 max-h-52 overflow-y-auto divide-y divide-[#222]/40 pr-1">
            {companies.length === 0 ? (
              <p className="text-xs text-[#555] italic py-2">No companies currently registered.</p>
            ) : (
              sortedTallyList.map(({ id, name, count }) => {
                // Compute percentage width
                const pct = grandTotal > 0 ? (count / grandTotal) * 100 : 0;
                return (
                  <div key={id} className="pt-2.5 first:pt-0">
                    <div className="flex justify-between items-center text-xs pb-1">
                      <span className="font-semibold text-white truncate max-w-[200px]">{name}</span>
                      <span className="font-mono text-[#888]">{String(count).padStart(3, "0")} entries</span>
                    </div>
                    <div className="h-1 w-full bg-[#0A0A0A] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-green-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Safe handover reset button */}
        <div className="pt-2 text-center">
          <button
            onClick={() => {
              triggerHaptic(15);
              setShowResetConfirm(true);
            }}
            className="text-xs text-[#888] hover:text-orange-400 underline transition cursor-pointer"
          >
            Reset Shifts counts to zero
          </button>
        </div>
      </div>

      {/* Handover Reset Confirmation Dialog */}
      {showResetConfirm && (
        <div className="fixed inset-0 bg-[#0A0A0A]/85 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#161616] border border-[#222] rounded-2xl max-w-xs w-full p-6 shadow-2xl animate-scale-in">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-400" />
              Confirm Shift Handover?
            </h3>
            <p className="text-[#888] text-xs mt-2 leading-relaxed">
              Are you sure you want to wipe today's shift counts to <strong className="text-white">000</strong>? Ensure you have already shared the PDF report.
            </p>
            <div className="flex gap-2.5 mt-5">
              <button
                onClick={() => {
                  triggerHaptic(10);
                  setShowResetConfirm(false);
                }}
                className="flex-1 py-2 px-3 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] text-xs font-bold rounded-lg transition cursor-pointer"
              >
                No, Keep
              </button>
              <button
                onClick={() => {
                  triggerHaptic(60);
                  onResetAll();
                  setShowResetConfirm(false);
                }}
                className="flex-1 py-2 px-3 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold rounded-lg transition cursor-pointer"
              >
                Reset Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
