/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Company {
  id: string;
  name: string;
  createdAt: string;
}

export interface DayTally {
  [companyId: string]: number;
}

export interface HistoryItem {
  date: string; // YYYY-MM-DD format
  tallies: DayTally;
  grandTotal: number;
}
