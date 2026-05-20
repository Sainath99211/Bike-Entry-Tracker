/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from "jspdf";
import { Company, DayTally } from "../types";

export interface PDFData {
  dateString: string;
  companies: Company[];
  tallies: DayTally;
  grandTotal: number;
  reportTitle?: string;
}

/**
 * Format date for display on reports
 */
export function formatReportDate(dateStr: string): string {
  try {
    const [year, month, day] = dateStr.split("-");
    if (!year || !month || !day) return dateStr;
    const dateObj = new Date(Number(year), Number(month) - 1, Number(day));
    return dateObj.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch (e) {
    return dateStr;
  }
}

/**
 * Generates and downloads or shares a professional PDF report.
 */
export async function handleExportPDF(data: PDFData): Promise<{ success: boolean; action: "download" | "share" }> {
  const { dateString, companies, tallies, grandTotal, reportTitle = "BIKE ENTRY TRACKER REPORT" } = data;
  
  // Create jsPDF document (Standard portrait, A4 page size in mm)
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const marginX = 20;
  
  // 1. Draw Professional Header Header Banner (Slate Steel Style)
  doc.setFillColor(30, 41, 59); // Tailwind slate-800
  doc.rect(0, 0, pageWidth, 42, "F");

  // Title Text inside banner
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text(reportTitle.toUpperCase(), marginX, 16);

  // Subtitle/Meta inside banner
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225); // Tailwind slate-300
  doc.text("SECURITY GUARD LOG SHEET — OFFLINE DATA LOGS", marginX, 24);

  const formattedDate = formatReportDate(dateString);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(74, 222, 128); // Light Accent Green
  doc.text(`LOG DATE: ${formattedDate.toUpperCase()}`, marginX, 32);

  // 2. Report Overview Card Box
  let currentY = 52;
  doc.setFillColor(248, 250, 252); // slate-50
  doc.rect(marginX, currentY, pageWidth - (marginX * 2), 18, "F");
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.3);
  doc.rect(marginX, currentY, pageWidth - (marginX * 2), 18, "D");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text("Generated On:", marginX + 6, currentY + 7);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 65, 85); // slate-700
  doc.text(new Date().toLocaleString("en-US"), marginX + 6, currentY + 12);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text("Status:", marginX + 110, currentY + 7);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(34, 197, 94); // green-500
  doc.text("COMPLETED & CLOSED", marginX + 110, currentY + 12);

  // 3. Tally Density Table Header
  currentY += 28;
  doc.setFillColor(51, 65, 85); // slate-700
  doc.rect(marginX, currentY, pageWidth - (marginX * 2), 10, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text("S.NO", marginX + 5, currentY + 6.5);
  doc.text("COMPANY LOGGED", marginX + 25, currentY + 6.5);
  doc.text("TALLY COUNT (BIKES)", pageWidth - marginX - 45, currentY + 6.5);

  currentY += 10;

  // 4. Populate Rows
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  
  if (companies.length === 0) {
    // Empty State Row
    doc.setFillColor(255, 255, 255);
    doc.rect(marginX, currentY, pageWidth - (marginX * 2), 12, "F");
    doc.setDrawColor(226, 232, 240);
    doc.rect(marginX, currentY, pageWidth - (marginX * 2), 12, "D");
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text("No companies configured on this day.", marginX + 25, currentY + 7.5);
    currentY += 12;
  } else {
    companies.forEach((company, index) => {
      const isEven = index % 2 === 0;
      const count = tallies[company.id] || 0;

      // Zebra striping
      doc.setFillColor(isEven ? 255 : 248, isEven ? 255 : 250, isEven ? 255 : 252); // white or slate-50
      doc.rect(marginX, currentY, pageWidth - (marginX * 2), 11, "F");
      
      // Bottom Row Border
      doc.setDrawColor(241, 245, 249); // slate-100
      doc.line(marginX, currentY + 11, pageWidth - marginX, currentY + 11);

      // Value text
      doc.setTextColor(51, 65, 85); // slate-700
      doc.setFont("helvetica", "normal");
      doc.text(String(index + 1).padStart(2, "0"), marginX + 5, currentY + 7);
      doc.setFont("helvetica", "bold");
      doc.text(company.name, marginX + 25, currentY + 7);

      doc.setFont("helvetica", "bold");
      doc.text(String(count).padStart(1, "0"), pageWidth - marginX - 30, currentY + 7, { align: "right" });

      currentY += 11;
    });
  }

  // 5. Grand Total Accent Highlights
  currentY += 3;
  doc.setFillColor(240, 253, 244); // green-50
  doc.rect(marginX, currentY, pageWidth - (marginX * 2), 16, "F");
  
  doc.setDrawColor(74, 222, 128); // green-400
  doc.setLineWidth(0.6);
  doc.rect(marginX, currentY, pageWidth - (marginX * 2), 16, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(21, 128, 61); // green-700
  doc.text("GRAND TOTAL:", marginX + 10, currentY + 10);
  
  doc.setFontSize(14);
  doc.text(`${grandTotal} BIKES`, pageWidth - marginX - 10, currentY + 10.5, { align: "right" });

  // 6. Security Auditor Affirmation Block
  currentY += 28;
  doc.setLineWidth(0.2);
  doc.setDrawColor(203, 213, 225);
  doc.line(marginX, currentY, marginX + 60, currentY);
  doc.line(pageWidth - marginX - 60, currentY, pageWidth - marginX, currentY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text("Security Officer Signature", marginX + 5, currentY + 4);
  doc.text("Checkpoint Auditor Verified", pageWidth - marginX - 55, currentY + 4);

  // 7. Footer
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Tally sheet automatically saved locally on user storage. Page 1 of 1.`, marginX, 280);
  doc.text("Secure Bike Tracker System", pageWidth - marginX - 45, 280);

  // 8. Output and Action Trigger
  const filename = `bike-tally-${dateString}.pdf`;
  const pdfBlob = doc.output("blob");

  // Attempt standard Android/iOS Native Web Share API first
  if (navigator.share && navigator.canShare) {
    const file = new File([pdfBlob], filename, { type: "application/pdf" });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `Bike Tally Report - ${dateString}`,
          text: `Daily bike tracking counts for checkpoint ${dateString}. Grand Total: ${grandTotal} bikes.`,
        });
        return { success: true, action: "share" };
      } catch (err) {
        console.warn("Native OS sharing declined or failed, falling back to download", err);
      }
    }
  }

  // Fallback to direct client-side download anchor
  const downloadUrl = URL.createObjectURL(pdfBlob);
  const anchor = document.createElement("a");
  anchor.href = downloadUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(downloadUrl);

  return { success: true, action: "download" };
}
