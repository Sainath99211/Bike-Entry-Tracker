/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { ClipboardList, Building, History as HistoryIcon, Shield, Check, Info, FileText } from "lucide-react";

import { Company, DayTally, HistoryItem } from "./types";
import {
  getCompanies,
  getTodayTallies,
  getHistory,
  saveCompanies,
  saveTodayTallies,
  saveHistory,
  checkAndPerformDailyReset,
  forceSimulateMidnightReset,
} from "./utils/storage";

// View Components
import { CounterDashboard } from "./components/CounterDashboard";
import { CompanyManagement } from "./components/CompanyManagement";
import { HistoryViewer } from "./components/HistoryViewer";
import { ReportTab } from "./components/ReportTab";

export default function App() {
  const [activeTab, setActiveTab] = useState<"count" | "companies" | "history" | "report">("count");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [tallies, setTallies] = useState<DayTally>({});
  const [history, setHistory] = useState<HistoryItem[]>([]);
  
  // Notification state to let guards know of rollovers
  const [systemAlert, setSystemAlert] = useState<{
    message: string;
    sub?: string;
    type: "info" | "success";
  } | null>(null);

  // Initialize and check midnights
  useEffect(() => {
    // 1. Run date auto-reset check
    const resetCheck = checkAndPerformDailyReset();
    
    // 2. Fetch fresh local data sets and populate states
    const loadedCompanies = getCompanies();
    const loadedTallies = getTodayTallies();
    const loadedHistory = getHistory();

    setCompanies(loadedCompanies);
    setHistory(loadedHistory);

    // Initialize missing company tallies to 0
    const finalTallies = { ...loadedTallies };
    let madeChanges = false;
    loadedCompanies.forEach((company) => {
      if (finalTallies[company.id] === undefined) {
        finalTallies[company.id] = 0;
        madeChanges = true;
      }
    });

    if (madeChanges) {
      saveTodayTallies(finalTallies);
    }
    setTallies(finalTallies);

    // 3. User notified if count did roll over at midnight
    if (resetCheck.wasReset) {
      setSystemAlert({
        message: "AUTO-MIDNIGHT SHIFT ROLLOVER COMPLETED",
        sub: `Yesterday's counts (${resetCheck.previousDate}) successfully filed to Archive. Today's counter set to 0.`,
        type: "success",
      });
      // Dismiss automatically after 5.5 seconds
      setTimeout(() => setSystemAlert(null), 5500);
    }
  }, []);

  // 1. Counter Actions
  const handleIncrement = (companyId: string) => {
    setTallies((prev) => {
      const updated = {
        ...prev,
        [companyId]: (prev[companyId] || 0) + 1,
      };
      saveTodayTallies(updated);
      return updated;
    });
  };

  const handleDecrement = (companyId: string) => {
    setTallies((prev) => {
      const currentVal = prev[companyId] || 0;
      if (currentVal <= 0) return prev;
      const updated = {
        ...prev,
        [companyId]: currentVal - 1,
      };
      saveTodayTallies(updated);
      return updated;
    });
  };

  const handleResetAllToday = () => {
    const cleared: DayTally = {};
    companies.forEach((company) => {
      cleared[company.id] = 0;
    });
    saveTodayTallies(cleared);
    setTallies(cleared);
    
    setSystemAlert({
      message: "SHIFT TALLIES RESET SUCCESSFUL",
      sub: "All counters on the main dashboard restarted at 0.",
      type: "info",
    });
    setTimeout(() => setSystemAlert(null), 3000);
  };

  // 2. Company CRUD Callbacks
  const handleAddCompany = (name: string) => {
    const newComp: Company = {
      id: `comp-${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
    };
    
    const updatedCompanies = [...companies, newComp];
    saveCompanies(updatedCompanies);
    setCompanies(updatedCompanies);

    // Set fallback counts to zero
    setTallies((prev) => {
      const updated = { ...prev, [newComp.id]: 0 };
      saveTodayTallies(updated);
      return updated;
    });
  };

  const handleEditCompany = (id: string, newName: string) => {
    const updated = companies.map((comp) =>
      comp.id === id ? { ...comp, name: newName } : comp
    );
    saveCompanies(updated);
    setCompanies(updated);
  };

  const handleDeleteCompany = (id: string) => {
    const updatedCompanies = companies.filter((c) => c.id !== id);
    saveCompanies(updatedCompanies);
    setCompanies(updatedCompanies);

    setTallies((prev) => {
      const updated = { ...prev };
      delete updated[id];
      saveTodayTallies(updated);
      return updated;
    });
  };

  // 3. Shift Sandbox Simulation Callback
  const handleTriggerSimulatedReset = (customPrevDate: string) => {
    const savedArchiveItem = forceSimulateMidnightReset(customPrevDate);
    
    // Reload components from updated storage
    const loadedTallies = getTodayTallies();
    const loadedHistory = getHistory();
    
    setTallies(loadedTallies);
    setHistory(loadedHistory);

    setSystemAlert({
      message: `SIMULATED SHIFT ARCHIVED FOR ${customPrevDate}`,
      sub: `Archived log generated in History Ledger. Current counts successfully reset to 0.`,
      type: "success",
    });
    setTimeout(() => setSystemAlert(null), 4500);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex flex-col antialiased">
      {/* Dynamic Security Brand Top Header Banner */}
      <div className="bg-[#0A0A0A] border-b border-[#222] py-3.5 px-6 sticky top-0 z-40 hidden md:block">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-green-400" />
            <span className="text-sm font-bold tracking-widest text-[#F5F5F5] font-mono">
              BIKE STATION PRO
            </span>
          </div>
          <span className="text-[10px] font-mono text-[#888] font-bold uppercase tracking-wider">
            STATION ID: POST-ALPHA v1.2
          </span>
        </div>
      </div>

      {/* Main viewport area */}
      <main className="flex-1 overflow-y-auto w-full max-w-xl mx-auto relative">
        {/* Urgent System Toast Alert Header */}
        {systemAlert && (
          <div className="p-4 bg-[#161616] border-b border-[#222] px-6 text-xs select-none animate-fade-in">
            <div className="flex items-start gap-2.5">
              {systemAlert.type === "success" ? (
                <Check className="h-4 w-4 text-green-400 mt-0.5 flex-shrink-0" />
              ) : (
                <Info className="h-4 w-4 text-green-400 mt-0.5 flex-shrink-0" />
              )}
              <div className="flex-1">
                <p className="font-bold text-white tracking-wide text-[11px] uppercase">
                  {systemAlert.message}
                </p>
                {systemAlert.sub && (
                  <p className="text-[#888] mt-1.5 leading-relaxed text-[10.5px]">
                    {systemAlert.sub}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab Selection Switch rendering */}
        <div className="h-full">
          {activeTab === "count" && (
            <CounterDashboard
              companies={companies}
              tallies={tallies}
              onIncrement={handleIncrement}
              onDecrement={handleDecrement}
              onResetAll={handleResetAllToday}
            />
          )}

          {activeTab === "companies" && (
            <CompanyManagement
              companies={companies}
              tallies={tallies}
              onAddCompany={handleAddCompany}
              onEditCompany={handleEditCompany}
              onDeleteCompany={handleDeleteCompany}
            />
          )}

          {activeTab === "history" && (
            <HistoryViewer
              history={history}
              companies={companies}
              onTriggerSimulatedReset={handleTriggerSimulatedReset}
            />
          )}

          {activeTab === "report" && (
            <ReportTab
              companies={companies}
              tallies={tallies}
              onResetAll={handleResetAllToday}
            />
          )}
        </div>
      </main>

      {/* Bottom Sticky Tab Navigation Row (Optimized for standard mobile viewport heights) */}
      <nav id="nav-bottom-tabs" className="fixed bottom-0 left-0 right-0 z-50 bg-[#161616] border-t border-[#222] shadow-2xl max-w-xl mx-auto h-[62px]">
        <div className="h-full px-5 flex justify-between items-center bg-[#161616]/95 backdrop-blur-md gap-1">
          {/* 1. Dashboard Tab */}
          <button
            onClick={() => setActiveTab("count")}
            id="tab-btn-count"
            className={`flex-1 flex flex-col items-center justify-center gap-1.5 h-full transition duration-150 cursor-pointer ${
              activeTab === "count"
                ? "text-green-400 font-bold"
                : "text-[#888] hover:text-white"
            }`}
          >
            <ClipboardList className="h-5 w-5" />
            <span className="text-[10px] uppercase font-mono tracking-wider">
              Counters
            </span>
          </button>

          {/* 2. Companies Tab */}
          <button
            onClick={() => setActiveTab("companies")}
            id="tab-btn-companies"
            className={`flex-1 flex flex-col items-center justify-center gap-1.5 h-full transition duration-150 cursor-pointer ${
              activeTab === "companies"
                ? "text-green-400 font-bold"
                : "text-[#888] hover:text-white"
            }`}
          >
            <Building className="h-5 w-5" />
            <span className="text-[10px] uppercase font-mono tracking-wider">
              Companys
            </span>
          </button>

          {/* 3. History Tab */}
          <button
            onClick={() => setActiveTab("history")}
            id="tab-btn-history"
            className={`flex-1 flex flex-col items-center justify-center gap-1.5 h-full transition duration-150 cursor-pointer ${
              activeTab === "history"
                ? "text-green-400 font-bold"
                : "text-[#888] hover:text-white"
            }`}
          >
            <div className="relative">
              <HistoryIcon className="h-5 w-5" />
              {history.length > 0 && (
                <span className="absolute -top-1 -right-1.5 h-2.5 w-2.5 rounded-full bg-green-400 border border-[#161616] shadow-[0_0_6px_rgba(74,222,128,0.5)]" />
              )}
            </div>
            <span className="text-[10px] uppercase font-mono tracking-wider">
              History
            </span>
          </button>

          {/* 4. Report Tab */}
          <button
            onClick={() => setActiveTab("report")}
            id="tab-btn-report"
            className={`flex-1 flex flex-col items-center justify-center gap-1.5 h-full transition duration-150 cursor-pointer ${
              activeTab === "report"
                ? "text-green-400 font-bold"
                : "text-[#888] hover:text-white"
            }`}
          >
            <FileText className="h-5 w-5" />
            <span className="text-[10px] uppercase font-mono tracking-wider">
              Report
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
