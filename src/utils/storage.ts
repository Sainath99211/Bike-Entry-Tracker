/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Company, DayTally, HistoryItem } from "../types";

// Local storage keys
const KEYS = {
  COMPANIES: "bike_tracker_companies",
  TODAY_TALLIES: "bike_tracker_today_tallies",
  HISTORY: "bike_tracker_history",
  LAST_OPEN_DATE: "bike_tracker_last_open_date",
};

// Default companies preloaded for immediate security-grade operation
const DEFAULT_COMPANIES: Company[] = [
  { id: "comp-1", name: "Amazon Prime Logistics", createdAt: new Date().toISOString() },
  { id: "comp-2", name: "DHL Express Depot", createdAt: new Date().toISOString() },
  { id: "comp-3", name: "FedEx Delivery Center", createdAt: new Date().toISOString() },
  { id: "comp-4", name: "Main Office & Employees", createdAt: new Date().toISOString() },
  { id: "comp-5", name: "Guardhouse Visitors Hub", createdAt: new Date().toISOString() },
];

export function getLocalDateString(dateInput: Date = new Date()): string {
  const year = dateInput.getFullYear();
  const month = String(dateInput.getMonth() + 1).padStart(2, "0");
  const day = String(dateInput.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// 1. Load Companies
export function getCompanies(): Company[] {
  try {
    const raw = localStorage.getItem(KEYS.COMPANIES);
    if (!raw) {
      localStorage.setItem(KEYS.COMPANIES, JSON.stringify(DEFAULT_COMPANIES));
      return DEFAULT_COMPANIES;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load companies, returning defaults", e);
    return DEFAULT_COMPANIES;
  }
}

// Save Companies
export function saveCompanies(companies: Company[]): void {
  localStorage.setItem(KEYS.COMPANIES, JSON.stringify(companies));
}

// 2. Load History
export function getHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(KEYS.HISTORY);
    if (!raw) return [];
    const items: HistoryItem[] = JSON.parse(raw);
    
    // Sort descending by date (newest first)
    return items.sort((a, b) => b.date.localeCompare(a.date));
  } catch (e) {
    console.error("Failed to load history", e);
    return [];
  }
}

// Save History
export function saveHistory(history: HistoryItem[]): void {
  // Enforce 7-day retention: Keep only top 7
  const cleaned = [...history]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7);
  localStorage.setItem(KEYS.HISTORY, JSON.stringify(cleaned));
}

// 3. Load Today's Tallies
export function getTodayTallies(): DayTally {
  try {
    const raw = localStorage.getItem(KEYS.TODAY_TALLIES);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error("Failed to load today's tallies", e);
    return {};
  }
}

// Save Today's Tallies
export function saveTodayTallies(tallies: DayTally): void {
  localStorage.setItem(KEYS.TODAY_TALLIES, JSON.stringify(tallies));
}

// 4. Checking date change and trigger Auto-Reset
export interface DateCheckResult {
  wasReset: boolean;
  previousDate: string | null;
  savedItem: HistoryItem | null;
}

export function checkAndPerformDailyReset(): DateCheckResult {
  const todayStr = getLocalDateString();
  const lastDateStr = localStorage.getItem(KEYS.LAST_OPEN_DATE);

  // If this is the very first launch, set today's date and return
  if (!lastDateStr) {
    localStorage.setItem(KEYS.LAST_OPEN_DATE, todayStr);
    return { wasReset: false, previousDate: null, savedItem: null };
  }

  // If date has changed (e.g. current date is different from stored last date)
  if (todayStr !== lastDateStr) {
    const todayTallies = getTodayTallies();
    
    // Calculate total for the pending date we are saving
    const companies = getCompanies();
    let grandTotal = 0;
    const finalTallies: DayTally = {};
    
    companies.forEach((company) => {
      const val = todayTallies[company.id] || 0;
      finalTallies[company.id] = val;
      grandTotal += val;
    });

    let savedItem: HistoryItem | null = null;

    // Only save to history if there is any logged company structure or non-empty counts
    if (companies.length > 0) {
      savedItem = {
        date: lastDateStr,
        tallies: finalTallies,
        grandTotal,
      };

      const history = getHistory();
      // Remove any duplicate for safety
      const filteredHistory = history.filter((h) => h.date !== lastDateStr);
      saveHistory([savedItem, ...filteredHistory]);
    }

    // Reset today's counts to 0
    const resetTallies: DayTally = {};
    companies.forEach((c) => {
      resetTallies[c.id] = 0;
    });
    saveTodayTallies(resetTallies);

    // Save active date reference to today
    localStorage.setItem(KEYS.LAST_OPEN_DATE, todayStr);

    return {
      wasReset: true,
      previousDate: lastDateStr,
      savedItem,
    };
  }

  return { wasReset: false, previousDate: lastDateStr, savedItem: null };
}

// Manual Midnight Reset Simulation (extremely useful for audit/testing)
export function forceSimulateMidnightReset(customPrevDate: string): HistoryItem {
  const currentTallies = getTodayTallies();
  const companies = getCompanies();
  
  let grandTotal = 0;
  const oldTallies: DayTally = {};
  
  companies.forEach((company) => {
    const val = currentTallies[company.id] || 0;
    oldTallies[company.id] = val;
    grandTotal += val;
  });

  const historyItem: HistoryItem = {
    date: customPrevDate,
    tallies: oldTallies,
    grandTotal,
  };

  const history = getHistory();
  // Filter out the simulated date if it exists, insert new simulated one
  const filtered = history.filter((h) => h.date !== customPrevDate);
  saveHistory([historyItem, ...filtered]);

  // Reset today's tallies to 0
  const resetTallies: DayTally = {};
  companies.forEach((c) => {
    resetTallies[c.id] = 0;
  });
  saveTodayTallies(resetTallies);
  
  // Set last open date to today for consistency
  localStorage.setItem(KEYS.LAST_OPEN_DATE, getLocalDateString());

  return historyItem;
}
