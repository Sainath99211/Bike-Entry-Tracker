/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState, useEffect } from "react";
import { Plus, Minus, RotateCcw, Check, AlertCircle, Mic, MicOff, ChevronLeft, ChevronRight, GripVertical } from "lucide-react";
import { Company, DayTally } from "../types";
import { triggerHaptic } from "../utils/haptic";
import { getLocalDateString } from "../utils/storage";

// Font size is set constantly to 18.75px (original 25px reduced by 25%) for all boxes to guarantee a snug fit.

interface CounterDashboardProps {
  companies: Company[];
  tallies: DayTally;
  onIncrement: (companyId: string) => void;
  onDecrement: (companyId: string) => void;
  onResetAll: () => void;
}

export function CounterDashboard({
  companies,
  tallies,
  onIncrement,
  onDecrement,
  onResetAll,
}: CounterDashboardProps) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [sortMode, setSortMode] = useState<"alphabetical" | "count" | "custom">(() => {
    const saved = localStorage.getItem("entrytracker_sort_mode");
    return (saved as any) || "alphabetical";
  });

  const [customOrder, setCustomOrder] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("entrytracker_custom_order");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Track drag state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Keep custom order synced with registered companies list
  useEffect(() => {
    const currentIds = companies.map((c) => c.id);
    const filtered = customOrder.filter((id) => currentIds.includes(id));
    const newIds = currentIds.filter((id) => !filtered.includes(id));
    const updated = [...filtered, ...newIds];

    if (JSON.stringify(updated) !== JSON.stringify(customOrder)) {
      setCustomOrder(updated);
      localStorage.setItem("entrytracker_custom_order", JSON.stringify(updated));
    }
  }, [companies]);

  // Persist chosen sorting mode
  useEffect(() => {
    localStorage.setItem("entrytracker_sort_mode", sortMode);
  }, [sortMode]);

  // Dynamic sorted list of companies mapping to active filters
  const sortedCompanies = useMemo(() => {
    let list = [...companies];
    if (sortMode === "alphabetical") {
      return list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortMode === "count") {
      return list.sort((a, b) => {
        const countA = tallies[a.id] || 0;
        const countB = tallies[b.id] || 0;
        if (countB !== countA) {
          return countB - countA;
        }
        return a.name.localeCompare(b.name);
      });
    } else {
      // sortMode === "custom"
      return list.sort((a, b) => {
        const idxA = customOrder.indexOf(a.id);
        const idxB = customOrder.indexOf(b.id);
        return idxA - idxB;
      });
    }
  }, [companies, tallies, sortMode, customOrder]);

  // Quick shift arrow triggers
  const moveCustomOrder = (index: number, direction: "left" | "right") => {
    const targetIdx = direction === "left" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= sortedCompanies.length) return;

    const list = [...sortedCompanies];
    const item = list[index];
    list.splice(index, 1);
    list.splice(targetIdx, 0, item);

    const updated = list.map((c) => c.id);
    setCustomOrder(updated);
    localStorage.setItem("entrytracker_custom_order", JSON.stringify(updated));
    triggerHaptic(25);
  };

  // Drag and drop mechanics
  const handleDragStart = (e: React.DragEvent, index: number) => {
    // Only support drag if custom reorder is active
    if (sortMode !== "custom") return;
    triggerHaptic(15);
    setDraggedIndex(index);
    e.dataTransfer.setData("text/plain", String(index));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    const rawIdx = e.dataTransfer.getData("text/plain");
    const sourceIndex = rawIdx ? parseInt(rawIdx, 10) : draggedIndex;

    if (sourceIndex !== null && sourceIndex !== targetIndex) {
      const list = [...sortedCompanies];
      const item = list[sourceIndex];
      list.splice(sourceIndex, 1);
      list.splice(targetIndex, 0, item);

      const updated = list.map((c) => c.id);
      setCustomOrder(updated);
      localStorage.setItem("entrytracker_custom_order", JSON.stringify(updated));
      triggerHaptic(40);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };
  
  // Real-time Clock for security guards (military time format)
  const [timeStr, setTimeStr] = useState("");
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString("en-US", { hour12: false }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Speech Recognition States
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<"idle" | "listening" | "error" | "unsupported">("idle");
  const [voiceHeard, setVoiceHeard] = useState<string | null>(null);
  const [recognitionObj, setRecognitionObj] = useState<any>(null);

  // Helper utility for fuzzy matching (Levenshtein distance calculation)
  const getLevenshteinDistance = (a: string, b: string): number => {
    const tmp = [];
    const alen = a.length, blen = b.length;
    if (alen === 0) return blen;
    if (blen === 0) return alen;
    for (let i = 0; i <= alen; i++) tmp[i] = [i];
    for (let j = 0; j <= blen; j++) tmp[0][j] = j;
    for (let i = 1; i <= alen; i++) {
      for (let j = 1; j <= blen; j++) {
        tmp[i][j] = Math.min(
          tmp[i - 1][j] + 1,
          tmp[i][j - 1] + 1,
          tmp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
    }
    return tmp[alen][blen];
  };

  const getSimilarity = (a: string, b: string): number => {
    const maxLength = Math.max(a.length, b.length);
    if (maxLength === 0) return 1.0;
    return (maxLength - getLevenshteinDistance(a, b)) / maxLength;
  };

  const findBestCompanyMatch = (spoken: string, list: Company[]): Company | null => {
    const s = spoken.toLowerCase().trim();
    if (!s) return null;

    let bestMatch: Company | null = null;
    let bestScore = 0;

    for (const company of list) {
      const cName = company.name.toLowerCase().trim();
      
      // 1. Exact match
      if (cName === s) {
        return company;
      }

      // 2. Substring matching gets high priority (e.g. "DHL" matches "DHL Hub")
      if (cName.includes(s) || s.includes(cName)) {
        const score = Math.min(s.length, cName.length) / Math.max(s.length, cName.length) * 0.95;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = company;
        }
      }

      // 3. Word-by-word intersection checks
      const spokenWords = s.split(/\s+/).filter(w => w.length > 1);
      const companyWords = cName.split(/\s+/).filter(w => w.length > 1);
      let overlappingWords = 0;
      for (const sW of spokenWords) {
        for (const cW of companyWords) {
          if (sW === cW || sW.includes(cW) || cW.includes(sW)) {
            overlappingWords++;
          }
        }
      }
      if (overlappingWords > 0 && spokenWords.length > 0) {
        const wordScore = (overlappingWords / Math.max(spokenWords.length, companyWords.length)) * 0.85;
        if (wordScore > bestScore) {
          bestScore = wordScore;
          bestMatch = company;
        }
      }

      // 4. Edit distance (Levenshtein) similarity for phonetic approximations
      const simScore = getSimilarity(s, cName);
      if (simScore > bestScore) {
        bestScore = simScore;
        bestMatch = company;
      }
    }

    // Match threshold of 0.35 allows loose dialect or audio fluctuations while discarding noise
    if (bestScore >= 0.35) {
      return bestMatch;
    }
    return null;
  };

  // Initialize Speech Recognition loop
  useEffect(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceStatus("unsupported");
      return;
    }

    if (isVoiceEnabled) {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onstart = () => {
        setVoiceStatus("listening");
      };

      rec.onerror = (e: any) => {
        console.error("Speech Recognition error callback:", e);
        if (e.error === "not-allowed") {
          setVoiceStatus("error");
          setIsVoiceEnabled(false);
        }
      };

      rec.onend = () => {
        // Automatically restart speech controller if still toggled active
        if (isVoiceEnabled) {
          try {
            rec.start();
          } catch (err) {
            console.error("Error restarting Speech:", err);
          }
        } else {
          setVoiceStatus("idle");
        }
      };

      rec.onresult = (event: any) => {
        const resultIndex = event.resultIndex;
        const transcript = event.results[resultIndex][0].transcript.toLowerCase().trim();
        console.log("Speech Recognizer caught phrase:", transcript);
        setVoiceHeard(transcript);

        // Required pattern: Must contain the word "add" as a trigger phrase
        const addIndex = transcript.indexOf("add");
        if (addIndex !== -1) {
          const rawSpokenName = transcript.substring(addIndex + 3).trim();
          if (!rawSpokenName) return;

          // Leverage the intelligent fuzzy matcher
          const match = findBestCompanyMatch(rawSpokenName, companies);

          if (match) {
            triggerHaptic(65);
            onIncrement(match.id);
            setExportNotice(`Added 1 count matching spoke candidate: "${match.name}"`);
            setTimeout(() => setExportNotice(null), 3500);
          }
        }
      };

      try {
        rec.start();
        setRecognitionObj(rec);
      } catch (err) {
        console.error("Fails to start speech engine:", err);
      }

      return () => {
        rec.onend = null;
        try {
          rec.stop();
        } catch (err) {}
      };
    } else {
      setVoiceStatus("idle");
      if (recognitionObj) {
        try {
          recognitionObj.onend = null;
          recognitionObj.stop();
        } catch (err) {}
        setRecognitionObj(null);
      }
    }
  }, [isVoiceEnabled, companies]);

  // Compute Grand Total
  const grandTotal = useMemo(() => {
    return companies.reduce((sum, comp) => sum + (tallies[comp.id] || 0), 0);
  }, [companies, tallies]);

  // Increment tally safely
  const handlePlusTap = (id: string) => {
    triggerHaptic(40);
    onIncrement(id);
  };

  // Decrement tally safely (rarely used, circular button)
  const handleMinusTap = (id: string, currentVal: number) => {
    if (currentVal <= 0) return;
    triggerHaptic(15);
    onDecrement(id);
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A0A] text-[#F5F5F5] font-sans pb-16">
      {/* 1. Ultra Compact Header (SECURITY CHECKPOINT & Live Count) */}
      <div className="bg-[#0A0A0A] border-b border-[#222] px-4 py-3 sticky top-0 z-30 shadow-md">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[10px] font-bold uppercase tracking-widest text-[#888] mb-0.5">
              SECURITY CHECKPOINT
            </h1>
            <p className="text-base font-bold tracking-tight text-[#F5F5F5]">
              Bike Entry Tracker
            </p>
          </div>
          
          <div className="text-right flex flex-col items-end">
            <div className="flex items-center gap-1.5 bg-[#161616] px-2 py-0.5 rounded-lg border border-[#222]/80">
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#888] font-mono">Total:</span>
              <span className="text-xs font-mono font-bold text-green-400">{grandTotal}</span>
            </div>
            <p className="text-[9px] font-mono text-[#666] mt-1.5">
              {getLocalDateString().replace(/-/g, ".")} — {timeStr || "12:00:00"}
            </p>
          </div>
        </div>

        {/* Action / Toolbar Subheader - Contains Voice controls and Clear reset button directly inside header card */}
        <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-[#222]/50">
          <div className="flex items-center gap-2">
            {isVoiceEnabled ? (
              <Mic className="h-3.5 w-3.5 text-green-400 animate-pulse" />
            ) : (
              <MicOff className="h-3.5 w-3.5 text-[#555]" />
            )}
            <span className="text-[9.5px] uppercase font-mono tracking-wider text-[#888]">Voice Command:</span>
            <button
              onClick={() => {
                triggerHaptic(10);
                setIsVoiceEnabled(!isVoiceEnabled);
              }}
              className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer transition select-none ${
                isVoiceEnabled
                  ? "bg-green-950/40 text-green-400 border border-green-900/60"
                  : "bg-[#161616] text-[#555] border border-[#222]"
              }`}
            >
              {isVoiceEnabled ? "RUNNING" : "MUTED"}
            </button>
            {voiceStatus === "listening" && (
              <span className="text-[8.5px] font-mono text-green-500 animate-pulse tracking-wide">(speak "add [name]")</span>
            )}
          </div>

          <button
            onClick={() => {
              triggerHaptic(15);
              setShowResetConfirm(true);
            }}
            id="today-reset-btn"
            className="flex items-center gap-1 py-1 px-2.5 bg-[#161616] hover:bg-[#222] text-[#888] border border-[#222] rounded-lg text-[9px] uppercase font-mono hover:text-orange-400 transition select-none cursor-pointer"
            title="Reset active tallies to zero"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        {/* Heard command and actions notifications banner */}
        {(voiceHeard || exportNotice) && (
          <div className="mt-2.5 p-1.5 bg-[#161616] border border-green-500/20 rounded-lg text-[10px] text-center text-green-400 animate-fade-in flex items-center justify-center gap-1.5 font-medium transition duration-200">
            {exportNotice ? (
              <>
                <Check className="h-3 w-3 text-green-400" />
                {exportNotice}
              </>
            ) : (
              <span className="text-[#888]">
                Detected voice command: <strong className="text-white">"{voiceHeard}"</strong>
              </span>
            )}
          </div>
        )}
      </div>

      {/* 2. Scrollable Company Count rows inside a dynamic adaptive grid */}
      <div className="flex-1 overflow-y-auto px-4 py-3 max-w-xl mx-auto w-full space-y-3.5">
        
        {/* Dynamic Sorting Selection Bar */}
        {companies.length > 0 && (
          <div className="bg-[#111111] border border-[#222] rounded-xl p-2.5 flex items-center justify-between gap-2.5 shadow-sm">
            <span className="text-[10px] font-mono tracking-wider uppercase text-[#888] font-bold">
              Sort Sequence
            </span>
            <div className="flex gap-1 bg-[#1a1a1a] p-1 rounded-lg border border-[#2d2d2d]">
              <button
                onClick={() => {
                  triggerHaptic(10);
                  setSortMode("alphabetical");
                }}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase transition select-none cursor-pointer ${
                  sortMode === "alphabetical"
                    ? "bg-green-600 text-white shadow-sm"
                    : "text-[#888] hover:text-white"
                }`}
              >
                A-Z
              </button>
              <button
                onClick={() => {
                  triggerHaptic(10);
                  setSortMode("count");
                }}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase transition select-none cursor-pointer ${
                  sortMode === "count"
                    ? "bg-green-600 text-white shadow-sm"
                    : "text-[#888] hover:text-white"
                }`}
              >
                High Tally
              </button>
              <button
                onClick={() => {
                  triggerHaptic(10);
                  setSortMode("custom");
                }}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase transition select-none cursor-pointer ${
                  sortMode === "custom"
                    ? "bg-green-600 text-white shadow-sm"
                    : "text-[#888] hover:text-white"
                }`}
              >
                Custom
              </button>
            </div>
          </div>
        )}

        {companies.length === 0 ? (
          <div className="py-14 text-center border border-[#222] rounded-2xl p-6 bg-[#161616]">
            <AlertCircle className="h-10 w-10 text-slate-600 mx-auto mb-3" />
            <p className="text-[#888] text-sm font-semibold animate-pulse">No Registered Companies yet</p>
            <p className="text-slate-500 text-xs mt-1.5 max-w-xs mx-auto">
              Please declare registered transport companies in the <span className="text-green-500 font-bold">Companys</span> tab to open tally triggers.
            </p>
          </div>
        ) : companies.length <= 6 ? (
          /* Generous Screen-fitting 2-column Grid for 6 or fewer companies */
          <div className="grid grid-cols-2 gap-4">
            {sortedCompanies.map((company, index) => {
              const currentCount = tallies[company.id] || 0;

              return (
                <div
                  key={company.id}
                  id={`tally-row-${company.id}`}
                  onClick={() => handlePlusTap(company.id)}
                  draggable={sortMode === "custom"}
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragEnd={handleDragEnd}
                  onDrop={(e) => handleDrop(e, index)}
                  className={`bg-[#161616] hover:bg-[#1f1f1f] border p-4 flex flex-col justify-between shadow-lg relative overflow-hidden h-[160px] cursor-pointer select-none transition-all duration-200 group animate-fade-in ${
                    sortMode === "custom"
                      ? "border-dashed border-green-800/40 hover:border-green-500/50"
                      : "border-[#222] hover:border-[#333]"
                  } ${
                    draggedIndex === index ? "opacity-35 scale-95 border-green-500 bg-[#122215]/30" : ""
                  } ${
                    dragOverIndex === index ? "border-green-400 bg-[#122515]" : ""
                  }`}
                >
                  {/* Top Header: Minus and custom drag controls on right */}
                  <div className="flex items-center justify-end gap-1.5 w-full shrink-0" onClick={(e) => e.stopPropagation()}>
                    {sortMode === "custom" && (
                      <div className="flex items-center gap-1 bg-[#222]/85 px-1 py-0.5 rounded-lg border border-[#333]">
                        <button
                          onClick={() => moveCustomOrder(index, "left")}
                          disabled={index === 0}
                          className="h-6 w-6 rounded flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-20 hover:bg-[#2d2d2d] cursor-pointer"
                          title="Move Left"
                        >
                          <ChevronLeft className="h-4.5 w-4.5" />
                        </button>
                        <div className="cursor-grab active:cursor-grabbing text-slate-500 hover:text-green-400 p-0.5 transition" title="Hold & Drag anywhere">
                          <GripVertical className="h-4.5 w-4.5" />
                        </div>
                        <button
                          onClick={() => moveCustomOrder(index, "right")}
                          disabled={index === sortedCompanies.length - 1}
                          className="h-6 w-6 rounded flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-20 hover:bg-[#2d2d2d] cursor-pointer"
                          title="Move Right"
                        >
                          <ChevronRight className="h-4.5 w-4.5" />
                        </button>
                      </div>
                    )}

                    <button
                      onClick={() => handleMinusTap(company.id, currentCount)}
                      disabled={currentCount <= 0}
                      id={`minus-btn-${company.id}`}
                      className={`h-7 w-7 rounded-sm flex items-center justify-center text-xs font-bold transition select-none ${
                        currentCount <= 0
                          ? "opacity-0 pointer-events-none"
                          : "bg-[#252525] hover:bg-[#333] text-orange-400 hover:text-white cursor-pointer shadow"
                      }`}
                      title="Subtract 1"
                    >
                      <Minus className="h-3.5 w-3.5" strokeWidth={3} />
                    </button>
                  </div>

                  {/* Middle Row: Name below/aside utility elements for distortion prevention, set to constant 18.75px (solid 25% reduction from 25px to fit perfectly) */}
                  <div className="w-full text-left py-1 min-w-0">
                    <h2 
                      className="text-[18.75px] font-extrabold uppercase tracking-wider text-white truncate leading-tight" 
                      title={company.name}
                    >
                      {company.name}
                    </h2>
                  </div>

                  {/* Bottom Row: Counter in big font number and medium size + button with green gradient background */}
                  <div className="flex items-end justify-between mt-auto w-full">
                    <span className="text-4xl sm:text-5xl font-mono font-black text-white tracking-tight leading-none tabular-nums group-active:text-green-400 transition duration-100 select-none">
                      {String(currentCount).padStart(3, "0")}
                    </span>

                    <div className="h-10 w-14 rounded-xl bg-gradient-to-br from-green-500 to-green-600 group-hover:from-green-400 group-hover:to-green-500 group-active:scale-95 text-white flex items-center justify-center shadow-[0_3px_12px_rgba(22,163,74,0.3)] transition shrink-0">
                      <Plus className="h-5.5 w-5.5 text-white" strokeWidth={3} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Packed Space-efficient 3-column Grid for more than 6 companies */
          <div className="grid grid-cols-3 gap-2">
            {sortedCompanies.map((company, index) => {
              const currentCount = tallies[company.id] || 0;

              return (
                <div
                  key={company.id}
                  id={`tally-row-${company.id}`}
                  onClick={() => handlePlusTap(company.id)}
                  draggable={sortMode === "custom"}
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragEnd={handleDragEnd}
                  onDrop={(e) => handleDrop(e, index)}
                  style={{ contentVisibility: "auto" }}
                  className={`bg-[#161616] hover:bg-[#1f1f1f] active:bg-[#252525] border p-2.5 flex flex-col justify-between shadow-md relative overflow-hidden h-[120px] cursor-pointer select-none transition-all duration-200 group ${
                    sortMode === "custom"
                      ? "border-dashed border-green-800/40 hover:border-green-500/50"
                      : "border-[#222] hover:border-[#333]"
                  } ${
                    draggedIndex === index ? "opacity-35 scale-95 border-green-500 bg-[#122215]/30" : ""
                  } ${
                    dragOverIndex === index ? "border-green-400 bg-[#122515]" : ""
                  }`}
                >
                  {/* Top Header Row for drag & minus buttons */}
                  <div className="flex justify-end items-center gap-1 w-full shrink-0" onClick={(e) => e.stopPropagation()}>
                    {sortMode === "custom" && (
                      <div className="flex items-center gap-0.5 bg-[#252525] p-0.5 rounded border border-[#333]">
                        <button
                          onClick={() => moveCustomOrder(index, "left")}
                          disabled={index === 0}
                          className="text-slate-400 hover:text-white disabled:opacity-20 flex items-center justify-center cursor-pointer"
                          title="Move Left"
                        >
                          <ChevronLeft className="h-3 w-3" />
                        </button>
                        <div className="cursor-grab active:cursor-grabbing text-slate-500 hover:text-green-500">
                          <GripVertical className="h-3 w-3" />
                        </div>
                        <button
                          onClick={() => moveCustomOrder(index, "right")}
                          disabled={index === sortedCompanies.length - 1}
                          className="text-slate-400 hover:text-white disabled:opacity-20 flex items-center justify-center cursor-pointer"
                          title="Move Right"
                        >
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    <button
                      onClick={() => handleMinusTap(company.id, currentCount)}
                      disabled={currentCount <= 0}
                      id={`minus-btn-${company.id}`}
                      className={`h-5 w-5 rounded flex items-center justify-center text-[10px] font-bold transition select-none ${
                        currentCount <= 0
                          ? "opacity-0 pointer-events-none"
                          : "bg-[#252525] hover:bg-[#333] text-orange-400 hover:text-white cursor-pointer shadow"
                      }`}
                      title="Subtract 1"
                    >
                      <Minus className="h-2.5 w-2.5" strokeWidth={3.5} />
                    </button>
                  </div>

                  {/* Middle Row: Title below utilities to avoid text distortion, set to constant 18.75px (solid 25% reduction from 25px to fit perfectly) */}
                  <div className="w-full text-left py-0.5 min-w-0">
                    <h2 
                      className="text-[18.75px] font-extrabold uppercase tracking-wide text-white truncate leading-tight" 
                      title={company.name}
                    >
                      {company.name}
                    </h2>
                  </div>

                  {/* Bottom Row with digital count on bottom left and custom green gradient plus button */}
                  <div className="flex items-end justify-between mt-auto w-full">
                    <span className="text-2xl font-mono font-black text-white tracking-tight leading-none tabular-nums group-active:text-green-400 select-none transition duration-100">
                      {String(currentCount).padStart(3, "0")}
                    </span>

                    <div className="h-8 w-11 rounded bg-gradient-to-br from-green-500 to-green-600 group-hover:from-green-400 group-hover:to-green-500 group-active:scale-95 text-white flex items-center justify-center shadow-[0_2px_8px_rgba(22,163,74,0.3)] transition shrink-0">
                      <Plus className="h-4 w-4 text-white" strokeWidth={3} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Reset Confirmation Dialog Sheet */}
      {showResetConfirm && (
        <div className="fixed inset-0 bg-[#0A0A0A]/85 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#161616] border border-[#222] rounded-2xl max-w-xs w-full p-6 shadow-2xl animate-scale-in">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <RotateCcw className="h-5 w-5 text-orange-400" />
              Reset Shift Tallies?
            </h3>
            <p className="text-[#888] text-xs mt-2 leading-relaxed">
              Are you sure you want to clear current Shift counts to <strong className="text-white">000</strong>? Active progress will be discarded.
            </p>
            <div className="flex gap-2.5 mt-5">
              <button
                onClick={() => {
                  triggerHaptic(10);
                  setShowResetConfirm(false);
                }}
                className="flex-1 py-2 px-3 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] text-xs font-bold rounded-lg transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  triggerHaptic(60);
                  onResetAll();
                  setShowResetConfirm(false);
                }}
                className="flex-1 py-1 px-3 bg-orange-600 hover:bg-orange-500 active:scale-95 text-white text-xs font-bold rounded-lg transition cursor-pointer"
              >
                Reset Counts
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
