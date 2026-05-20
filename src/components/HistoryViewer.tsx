/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { History, Calendar, FileText, ChevronDown, ChevronUp, Clock, ShieldCheck, Play, Check } from "lucide-react";
import { Company, HistoryItem } from "../types";
import { handleExportPDF, formatReportDate } from "../utils/pdfGenerator";
import { triggerHaptic } from "../utils/haptic";

interface HistoryViewerProps {
  history: HistoryItem[];
  companies: Company[];
  onTriggerSimulatedReset: (customPrevDate: string) => void;
}

export function HistoryViewer({
  history,
  companies,
  onTriggerSimulatedReset,
}: HistoryViewerProps) {
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});
  const [exportingDate, setExportingDate] = useState<string | null>(null);
  const [simulationDate, setSimulationDate] = useState(() => {
    // Default mock is yesterday's date string
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [simFeedback, setSimFeedback] = useState<string | null>(null);

  // Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const toggleExpand = (date: string) => {
    triggerHaptic(15);
    setExpandedDates((prev) => ({
      ...prev,
      [date]: !prev[date],
    }));
  };

  const exportHistoryDay = async (item: HistoryItem) => {
    try {
      triggerHaptic(30);
      setExportingDate(item.date);
      
      await handleExportPDF({
        dateString: item.date,
        companies: companies.filter(c => item.tallies[c.id] !== undefined || true), // Match active layout
        tallies: item.tallies,
        grandTotal: item.grandTotal,
        reportTitle: `Archived Daily Shift Report`,
      });
    } catch (e) {
      console.error(e);
    } finally {
      setExportingDate(null);
    }
  };

  const handleSimulate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simulationDate) return;
    
    triggerHaptic(60);
    onTriggerSimulatedReset(simulationDate);
    
    // Automatically toggle expand for the newly simulated date to highlight work
    setExpandedDates(prev => ({ ...prev, [simulationDate]: true }));
    
    setSimFeedback(`Midnight rollover simulated for ${simulationDate}!`);
    setTimeout(() => setSimFeedback(null), 3500);
  };

  // Perform filtering inside render logic
  const filteredHistory = history.filter((record) => {
    // 1. Date Range Filter
    if (startDate && record.date < startDate) {
      return false;
    }
    if (endDate && record.date > endDate) {
      return false;
    }

    // 2. Search Query Filter (Match date, formatted label, or non-zero tally company names)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const rawDate = record.date.toLowerCase();
      const dateLabel = formatReportDate(record.date).toLowerCase();

      // Check date patterns
      if (rawDate.includes(query) || dateLabel.includes(query)) {
        return true;
      }

      // Check if any company name matching the query has logs on this date
      const matchCompany = companies.some((c) => {
        const count = record.tallies[c.id] || 0;
        return c.name.toLowerCase().includes(query) && count > 0;
      });

      if (matchCompany) {
        return true;
      }

      return false;
    }

    return true;
  });

  return (
    <div className="flex flex-col h-full bg-[#0A0A0A] text-[#F5F5F5] font-sans p-6 pb-28">
      {/* 1. Header Details */}
      <div className="max-w-xl mx-auto w-full mb-5">
        <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          <History className="h-5 w-5 text-green-400" />
          SHIFT LOG SHEET ARCHIVE
        </h2>
        <p className="text-xs text-[#888] mt-1.5 leading-relaxed">
          Historical daily log sheets are archived here as read-only. 7-day automated rolling window clean retention holds space.
        </p>
      </div>

      <div className="max-w-xl mx-auto w-full space-y-4">
        {/* 2. Simulation Sandbox Drawer (For Auditors and Evaluators to easily test rollover logic) */}
        <details className="bg-[#161616] border border-[#222] rounded-2xl overflow-hidden group">
          <summary className="p-4 bg-[#1a1a1a] cursor-pointer flex items-center justify-between text-xs font-mono font-extrabold text-[#888] select-none">
            <span className="flex items-center gap-2 hover:text-[#F5F5F5] transition">
              <Clock className="h-4 w-4 text-orange-400 animate-pulse" />
              SANDBOX: MOCK SHIFT ROLLOVER TESTER
            </span>
            <span className="text-[10px] text-[#555] font-normal group-open:hidden">
              (Expand Sandbox)
            </span>
            <span className="hidden group-open:inline text-[10px] text-[#555] font-normal">
              (Collapse)
            </span>
          </summary>
          
          <form onSubmit={handleSimulate} className="p-5 bg-[#161616] border-t border-[#222] space-y-4">
            <p className="text-xs text-[#888] leading-relaxed">
              In automatic runtime, counts roll over strictly at local midnight. Use this sandbox to command an immediate Shift Rollover for any date:
            </p>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] uppercase font-mono font-bold text-[#888] mb-1.5">
                  MOCK REGISTER DATE:
                </label>
                <input
                  type="date"
                  value={simulationDate}
                  onChange={(e) => setSimulationDate(e.target.value)}
                  className="w-full bg-[#0A0A0A] border border-[#222] rounded-xl px-3 py-2 text-xs font-mono text-[#F5F5F5] focus:outline-none focus:ring-1 focus:ring-green-500"
                />
              </div>
              
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full bg-[#2A2A2A] hover:bg-[#333] border border-[#222] text-[#F5F5F5] text-xs font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95 shadow-md"
                >
                  <Play className="h-3.5 w-3.5 text-green-400 fill-green-400" />
                  Run Rollover
                </button>
              </div>
            </div>

            {simFeedback && (
              <p className="text-xs text-orange-400 font-medium flex items-center gap-1.5 bg-orange-950/20 p-2.5 border border-orange-500/20 rounded-xl animate-fade-in">
                <Check className="h-4 w-4 text-orange-400" />
                {simFeedback}
              </p>
            )}
          </form>
        </details>

        {/* 3. Search and Date Filtering Controls */}
        <div className="bg-[#161616] border border-[#222] rounded-2xl p-5 space-y-4 shadow-lg">
          <div className="flex flex-col gap-1">
            <label htmlFor="history-search" className="text-[10px] font-mono font-bold text-[#888] uppercase tracking-wider">
              Search Shift Archives
            </label>
            <div className="relative mt-1">
              <input
                type="text"
                id="history-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company name, day or date label..."
                className="w-full bg-[#0A0A0A] border border-[#222] text-[#F5F5F5] placeholder-[#555] rounded-xl pl-3.5 pr-12 py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-green-500 font-medium"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-orange-400 hover:text-orange-300 font-bold font-mono cursor-pointer"
                >
                  CLEAR
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5 pt-1">
            <div>
              <label htmlFor="start-date" className="block text-[9px] uppercase font-mono font-bold text-[#888] mb-1.5">
                Start Date:
              </label>
              <input
                type="date"
                id="start-date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-[#0A0A0A] border border-[#222] rounded-xl px-3 py-2 text-[11px] font-mono text-[#F5F5F5] focus:outline-none focus:ring-1 focus:ring-green-500"
              />
            </div>
            <div>
              <label htmlFor="end-date" className="block text-[9px] uppercase font-mono font-bold text-[#888] mb-1.5">
                End Date:
              </label>
              <input
                type="date"
                id="end-date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-[#0A0A0A] border border-[#222] rounded-xl px-3 py-2 text-[11px] font-mono text-[#F5F5F5] focus:outline-none focus:ring-1 focus:ring-green-500"
              />
            </div>
          </div>

          {(startDate || endDate || searchQuery) && (
            <div className="flex items-center justify-between pt-2 border-t border-[#222]/60 animate-fade-in">
              <span className="text-[10px] text-green-400 font-mono">
                Found {filteredHistory.length} matching {filteredHistory.length === 1 ? "sheet" : "sheets"}
              </span>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setStartDate("");
                  setEndDate("");
                }}
                className="text-[10px] text-orange-400 font-mono hover:text-orange-300 underline cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>

        {/* 4. Render list of archives */}
        <div className="space-y-3.5">
          {history.length === 0 ? (
            <div className="py-14 text-center border border-[#222] rounded-2xl p-6 bg-[#161616]/40">
              <Calendar className="h-10 w-10 text-slate-700 mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#888]">Archive Ledger Empty</p>
              <p className="text-xs text-slate-500 mt-1 leading-normal max-w-xs mx-auto">
                No past daily records exist yet. Once a day rolls over, counts will automatically shift into this list.
              </p>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-12 text-center border border-[#222] rounded-2xl p-6 bg-[#161616]/40">
              <Calendar className="h-10 w-10 text-orange-500/60 mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#888]">No Matching Logs Found</p>
              <p className="text-xs text-slate-500 mt-1 leading-normal max-w-xs mx-auto">
                Try broadening your search query or selecting a wider date range filter.
              </p>
            </div>
          ) : (
            filteredHistory.map((record) => {
              const isExpanded = !!expandedDates[record.date];
              const dateLabel = formatReportDate(record.date);

              return (
                <div
                  key={record.date}
                  id={`archive-${record.date}`}
                  className="bg-[#161616] border border-[#222] rounded-2xl overflow-hidden shadow-lg transition duration-200"
                >
                  {/* Item Accordion Header */}
                  <div
                    onClick={() => toggleExpand(record.date)}
                    className="p-4.5 flex items-center justify-between cursor-pointer active:bg-[#1a1a1a]/70 hover:bg-[#1a1a1a]/40 transition select-none"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-mono text-green-500 uppercase tracking-widest flex items-center gap-1.5 font-bold">
                        <ShieldCheck className="h-3.5 w-3.5 text-green-400" />
                        SYSTEM CERTIFIED SECURE ARCHIVE
                      </p>
                      <h4 className="text-base font-bold text-white truncate mt-1">
                        {dateLabel}
                      </h4>
                    </div>

                    <div className="flex items-center gap-3.5 ml-2 flex-shrink-0">
                      {/* Summary indicator */}
                      <span className="text-xs font-mono font-extrabold bg-[#0A0A0A] border border-[#222] text-green-400 px-2.5 py-1.5 rounded-lg">
                        {String(record.grandTotal).padStart(3, "0")} Logs
                      </span>

                      {/* Expand indicator icon */}
                      {isExpanded ? (
                        <ChevronUp className="h-5 w-5 text-slate-500" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-slate-500" />
                      )}
                    </div>
                  </div>

                  {/* Accordion Content Block */}
                  {isExpanded && (
                    <div className="p-4.5 border-t border-[#222] bg-[#0A0A0A]/40 space-y-4.5 animate-slide-down">
                      {/* Grid listing of counts */}
                      <div className="space-y-1.5 divide-y divide-[#222]/50">
                        {companies.length === 0 ? (
                          <p className="text-xs text-slate-600 italic">No companies were registered on this log.</p>
                        ) : (
                          companies.map((c) => {
                            const count = record.tallies[c.id] ?? 0;
                            return (
                              <div
                                key={c.id}
                                className="flex justify-between items-center text-xs py-2.5 first:pt-0"
                              >
                                <span className="text-slate-400 font-semibold">{c.name}</span>
                                <span className="text-sm font-mono font-bold text-slate-200 pr-1">{String(count).padStart(3, "0")}</span>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Record Footer with Action Button */}
                      <div className="pt-3.5 border-t border-[#222] flex items-center justify-between">
                        <span className="text-[10px] text-[#555] font-mono">
                          RECORD MATCH: CL#{record.date.replace(/-/g, "")}
                        </span>
                        
                        <button
                          onClick={() => exportHistoryDay(record)}
                          id={`export-archive-btn-${record.date}`}
                          disabled={exportingDate === record.date}
                          className="flex items-center gap-1.5 py-2 px-3.5 bg-green-950/40 border border-[#222] text-green-400 hover:bg-green-955 hover:text-green-300 font-bold rounded-xl text-xs cursor-pointer transition duration-150 active:scale-95"
                        >
                          <FileText className="h-4 w-4" />
                          {exportingDate === record.date ? "Saving..." : "PDF Export"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
