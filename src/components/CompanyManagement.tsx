/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Plus, Trash2, Edit2, Check, X, Building, AlertCircle } from "lucide-react";
import { Company, DayTally } from "../types";
import { triggerHaptic } from "../utils/haptic";

interface CompanyManagementProps {
  companies: Company[];
  tallies: DayTally;
  onAddCompany: (name: string) => void;
  onEditCompany: (id: string, newName: string) => void;
  onDeleteCompany: (id: string) => void;
}

export function CompanyManagement({
  companies,
  tallies,
  onAddCompany,
  onEditCompany,
  onDeleteCompany,
}: CompanyManagementProps) {
  const [newCompanyName, setNewCompanyName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // States for delete confirmation drawer/modal
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCompanyName.trim();
    if (!name) return;

    // Check for duplicate names
    const duplicate = companies.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      triggerHaptic(60);
      setFeedback("Company name already exists!");
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    triggerHaptic(30);
    onAddCompany(name);
    setNewCompanyName("");
    setFeedback("Company registered successfully.");
    setTimeout(() => setFeedback(null), 3000);
  };

  const startEditing = (company: Company) => {
    triggerHaptic(15);
    setEditingId(company.id);
    setEditingName(company.name);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingName("");
  };

  const handleSaveEdit = (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;

    triggerHaptic(30);
    onEditCompany(id, trimmed);
    setEditingId(null);
    setEditingName("");
  };

  const attemptDelete = (id: string) => {
    triggerHaptic(40);
    setDeleteConfirmId(id);
  };

  const handleConfirmDelete = (id: string) => {
    triggerHaptic(60);
    onDeleteCompany(id);
    setDeleteConfirmId(null);
    setFeedback("Company removed.");
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A0A] text-[#F5F5F5] font-sans p-6 pb-28">
      {/* 1. Header Details */}
      <div className="max-w-xl mx-auto w-full mb-6">
        <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          <Building className="h-5 w-5 text-green-400" />
          MANAGE ENTRIES
        </h2>
        <p className="text-xs text-[#888] mt-1.5 leading-relaxed">
          Add, rename, or delete tracked logistics zones. All registered zones automatically populate checkpoint counters.
        </p>
      </div>

      {/* 2. Registered Count & Add Form Card */}
      <div className="max-w-xl mx-auto w-full space-y-4">
        <form onSubmit={handleAdd} className="bg-[#161616] border border-[#222] rounded-2xl p-5 shadow-lg">
          <label htmlFor="new-company-input" className="block text-[10px] font-mono font-bold text-[#888] uppercase tracking-wider mb-2.5">
            Register New Company
          </label>
          <div className="flex gap-2.5">
            <input
              type="text"
              id="new-company-input"
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value)}
              placeholder="e.g. DHL Express Hub"
              maxLength={40}
              className="flex-1 bg-[#0A0A0A] border border-[#222] text-[#F5F5F5] placeholder-[#555] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-green-500/50 focus:border-green-500 font-medium"
            />
            <button
              type="submit"
              id="add-company-submit"
              className="px-4.5 bg-green-600 hover:bg-green-500 active:bg-green-700 text-white rounded-xl flex items-center justify-center transition duration-150 cursor-pointer shadow-lg"
            >
              <Plus className="h-5 w-5" strokeWidth={2.5} />
            </button>
          </div>

          {feedback && (
            <p className="text-xs text-green-400 font-medium mt-3 flex items-center gap-1.5 animate-fade-in">
              <Check className="h-4.5 w-4.5" />
              {feedback}
            </p>
          )}
        </form>

        {/* 3. Listed Registered Companies */}
        <div className="bg-[#161616] border border-[#222] rounded-2xl p-2.5 shadow-lg divide-y divide-[#222]">
          <div className="p-3 bg-[#111] rounded-xl mb-1.5 border border-[#222]/65">
            <span className="text-[10px] font-mono font-extrabold text-[#888] uppercase tracking-[0.15em] block">
              Registered Company ({companies.length})
            </span>
          </div>

          {companies.length === 0 ? (
            <div className="py-10 text-center text-[#555] text-xs font-medium">
              No companies currently listed. Use the register field above.
            </div>
          ) : (
            companies.map((company) => {
              const currentCount = tallies[company.id] || 0;
              const isEditing = editingId === company.id;

              return (
                <div
                  key={company.id}
                  id={`company-row-${company.id}`}
                  className="p-3.5 flex items-center justify-between gap-3.5 first:border-0"
                >
                  {isEditing ? (
                    /* Inline Editor Mode */
                    <div className="flex-1 flex items-center gap-2 animate-fade-in">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        maxLength={40}
                        className="flex-1 bg-[#0A0A0A] border border-[#222] text-[#F5F5F5] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSaveEdit(company.id)}
                        className="p-2 bg-green-950/40 border border-[#222] rounded-lg text-green-300 hover:bg-green-900/40 cursor-pointer"
                        title="Save Changes"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        onClick={cancelEditing}
                        className="p-2 bg-[#2A2A2A] text-slate-400 rounded-lg hover:text-white cursor-pointer"
                        title="Cancel"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    /* Normal Display Row */
                    <>
                      <div className="flex-1 min-w-0 pr-1">
                        <p className="text-sm font-semibold text-white truncate break-words leading-tight">
                          {company.name}
                        </p>
                        <p className="text-[10px] font-mono text-[#888] mt-1.5 flex items-center gap-1.5">
                          <span>Active Tally: <strong>{String(currentCount).padStart(3, "0")}</strong></span>
                          {currentCount > 0 && (
                            <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse shadow-[0_0_6px_rgba(74,222,128,0.5)]" />
                          )}
                        </p>
                      </div>

                      {/* Control buttons */}
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          onClick={() => startEditing(company)}
                          id={`edit-btn-${company.id}`}
                          className="p-2 text-slate-400 bg-[#2A2A2A] hover:bg-[#333] rounded-lg hover:text-green-400 active:scale-95 transition cursor-pointer"
                          title="Edit company name"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => attemptDelete(company.id)}
                          id={`delete-btn-${company.id}`}
                          className="p-2 text-[#FB923C] bg-[#2A2A2A] hover:bg-red-950/30 rounded-lg hover:text-red-400 active:scale-95 transition cursor-pointer"
                          title="Delete company"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 4. Delete Confirmation Sheets Overlay */}
      {deleteConfirmId && (() => {
        const item = companies.find((c) => c.id === deleteConfirmId);
        if (!item) return null;
        const currentCount = tallies[item.id] || 0;

        return (
          <div className="fixed inset-0 bg-[#0A0A0A]/85 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-[#161616] border border-[#222] rounded-2xl max-w-sm w-full p-6 shadow-2xl animate-scale-in">
              <h3 className="text-base font-bold text-red-400 flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-500" />
                Confirm Company Removal?
              </h3>
              
              <div className="mt-3 text-xs text-[#888] leading-relaxed">
                Deleting <strong className="text-white">{item.name}</strong> is final and clears it from counters:
                {currentCount > 0 && (
                  <div className="mt-3 p-3 bg-red-950/20 border border-red-500/20 text-red-300 rounded-xl font-medium flex items-start gap-1.5 animate-fade-in">
                    <span className="text-red-400 font-bold block mt-0.5">⚠️ WARNING:</span>
                    <span className="leading-snug">
                      This company currently has <strong className="text-white">{currentCount} active logs</strong> registered. Safe logs will be discarded immediately on confirmation.
                    </span>
                  </div>
                )}
              </div>

              <div className="flex gap-2.5 mt-5">
                <button
                  onClick={() => {
                    triggerHaptic(10);
                    setDeleteConfirmId(null);
                  }}
                  className="flex-1 py-2 px-3 bg-[#2A2A2A] hover:bg-[#333] text-slate-200 text-xs font-bold rounded-lg transition overflow-hidden cursor-pointer"
                >
                  Keep Company
                </button>
                <button
                  onClick={() => handleConfirmDelete(item.id)}
                  id="confirm-delete-company-btn"
                  className="flex-1 py-2 px-3 bg-red-600 hover:bg-red-500 active:scale-95 text-white text-xs font-bold rounded-lg transition cursor-pointer"
                >
                  Delete Company
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
