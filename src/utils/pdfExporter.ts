/**
 * Feature: Client-Side PDF Trust & Risk Report Generator
 *
 * This module builds clean, readable, shareable PDF reports for Indian home buyers
 * and families using jsPDF. Buyers can download a Project Trust Report or Plot Risk
 * Report right to their phone to share on WhatsApp with family members or carry to
 * a builder site visit.
 *
 * Use Cases:
 * 1. Project Trust Report PDF: Exports Green/Amber/Red rating, UP RERA status & number,
 *    possession vs today, builder track record, complaints, red flags, questions to ask
 *    the builder, verified web sources, and the mandatory UP RERA disclaimer.
 * 2. Plot Risk Report PDF: Exports risk score, colony/master-plan/demolition findings,
 *    UP Bhulekh & local-authority document checklist, sources, and mandatory plot disclaimer.
 */

import { jsPDF } from 'jspdf';
import { APP_CONFIG } from '../config/appConfig';
import type { PlotRiskReport, ProjectTrustReport, RiskScore } from '../types/rera';
import { logFunctionCall } from './logger';

/**
 * Maps a RiskScore to an RGB tuple and readable label for PDF header banners.
 *
 * @param score - Risk rating ('green' | 'amber' | 'red').
 * @returns RGB color values and printable badge label.
 */
function getScorePdfStyle(score: RiskScore): {
  rgb: [number, number, number];
  label: string;
} {
  if (score === 'green') {
    return { rgb: [94, 122, 90], label: 'SAFE · LOWER RISK' };
  }
  if (score === 'red') {
    return { rgb: [181, 101, 95], label: 'RISKY · HIGH CAUTION' };
  }
  return { rgb: [201, 161, 91], label: 'CHECK · VERIFY CAREFULLY' };
}

/**
 * Strips non-Latin characters cleanly if jsPDF's built-in Helvetica font is used so PDFs
 * never render garbled boxes, while preserving clean ASCII/English headings and data.
 *
 * @param text - Input text to render inside PDF.
 * @returns Sanitized text safe for built-in PDF Helvetica font.
 */
function toPdfSafeText(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const asciiOnly = cleaned.replace(/[^\x20-\x7E]/g, '').trim();
  return asciiOnly || cleaned;
}

/**
 * Adds a titled paragraph section to a jsPDF document with automatic page breaks.
 *
 * @param doc - Active jsPDF instance.
 * @param cursorY - Current vertical Y position in millimeters.
 * @param heading - Section heading text.
 * @param lines - Body lines or bullet strings to render.
 * @returns Updated vertical Y cursor position.
 */
function writePdfSection(
  doc: jsPDF,
  cursorY: number,
  heading: string,
  lines: string[]
): number {
  let y = cursorY;
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = 176;

  if (y > pageHeight - 32) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 28);
  doc.text(toPdfSafeText(heading), 17, y);
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(64, 76, 84);

  for (const rawLine of lines) {
    const wrapped = doc.splitTextToSize(toPdfSafeText(rawLine), maxWidth) as string[];
    for (const part of wrapped) {
      if (y > pageHeight - 24) {
        doc.addPage();
        y = 20;
      }
      doc.text(part, 17, y);
      y += 4.6;
    }
    y += 1.2;
  }

  return y + 3;
}

/**
 * Generates and downloads a one-page (or multi-page if long) Project Trust Report PDF.
 *
 * @param report - Completed ProjectTrustReport to download.
 */
export function exportProjectReportToPdf(report: ProjectTrustReport): void {
  logFunctionCall('exportProjectReportToPdf', {
    projectName: report.projectName,
    score: report.score,
  });

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const style = getScorePdfStyle(report.score);

  // Header brand bar
  doc.setFillColor(246, 248, 247);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(21, 128, 61);
  doc.text('RERA Saathi', 17, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(82, 96, 103);
  doc.text(
    `Check before you pay.  |  ${toPdfSafeText(report.reraAuthorityName)} Project Trust Report`,
    17,
    21.5
  );
  doc.text(`Generated: ${new Date(report.checkedAt).toLocaleString('en-IN')}`, 17, 27.5);

  // Risk & Trust Score banner
  const ts = report.trustScore;
  const scoreBannerLabel = ts
    ? ts.confidence === 'low' || ts.numericScore === null
      ? `NOT ENOUGH VERIFIED DATA (${ts.confidence.toUpperCase()} CONFIDENCE)`
      : `${ts.numericScore}/100 · ${ts.label.toUpperCase()} (${ts.confidence.toUpperCase()} CONFIDENCE)`
    : style.label;

  doc.setFillColor(style.rgb[0], style.rgb[1], style.rgb[2]);
  doc.roundedRect(17, 39, 176, 15, 3, 3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`${scoreBannerLabel}  -  ${toPdfSafeText(report.projectName)}`, 22, 48);

  const foundLine = `Found in: ${report.detectedCity}, ${report.detectedState}  |  Checked on: ${report.reraAuthorityName}`;

  let y = 62;
  y = writePdfSection(doc, y, 'Summary & Project Overview', [
    foundLine,
    `Project: ${report.projectName} | Builder: ${report.builderName} | Area: ${report.location}`,
    ...(report.portalPublicDataLimited && report.portalDataNote
      ? [`Portal Data Note: ${report.portalDataNote}`]
      : []),
    report.summary,
  ]);

  if (ts) {
    const breakdownLines = ts.factors.map((f) => {
      const pts = f.included && f.earnedPoints !== null ? `${f.earnedPoints}/${f.maxPoints}` : 'Omitted';
      const srcTag = f.sourceUrl ? `[${f.isOfficial ? 'Official' : 'Third-party'}: ${f.sourceUrl}]` : '[No verified source]';
      return `- ${f.label} (${pts}): ${f.detail} ${srcTag}`;
    });
    if (ts.confidence === 'low' && ts.missingFactors.length > 0) {
      breakdownLines.push(`Missing / unverified official facts: ${ts.missingFactors.join(', ')}`);
    }
    y = writePdfSection(
      doc,
      y,
      `Why This Score (${ts.confidence.toUpperCase()} confidence · ${ts.officialFactorCount}/5 official factors)`,
      breakdownLines
    );
  }

  y = writePdfSection(doc, y, `${report.reraAuthorityName} & Possession Check`, [
    `RERA Status: ${report.reraStatus}`,
    `RERA Registration Number: ${report.reraNumber}`,
    `Promised Possession: ${report.promisedPossession}`,
    `Possession vs Today: ${report.possessionStatusVsToday}`,
    `Builder Track Record: ${report.builderTrackRecord}`,
  ]);

  if (report.complaintsAndNews.length > 0) {
    y = writePdfSection(
      doc,
      y,
      'Complaints & Public News',
      report.complaintsAndNews.map((item) => `- ${item}`)
    );
  }

  if (report.redFlags.length > 0) {
    y = writePdfSection(
      doc,
      y,
      'Red Flags to Watch',
      report.redFlags.map((item) => `- ${item}`)
    );
  }

  y = writePdfSection(
    doc,
    y,
    'Questions to Ask the Builder',
    report.questionsForBuilder.map((q, idx) => `${idx + 1}. ${q}`)
  );

  if (report.sources.length > 0) {
    y = writePdfSection(
      doc,
      y,
      'Public Sources Checked',
      report.sources.map((src) => `- ${src.title}: ${src.url}`)
    );
  }

  // Mandatory Disclaimer Box
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - 28) {
    doc.addPage();
    y = 20;
  }
  doc.setFillColor(254, 243, 199);
  doc.roundedRect(17, y, 176, 15, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(120, 53, 15);
  const disclaimerWrapped = doc.splitTextToSize(
    `Disclaimer: ${APP_CONFIG.disclaimers.project.en}`,
    166
  ) as string[];
  doc.text(disclaimerWrapped, 22, y + 6.5);

  const safeSlug = report.projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'project';
  doc.save(`rera-saathi-${safeSlug}-report.pdf`);
}

/**
 * Generates and downloads a Plot Risk Report PDF including the UP Bhulekh verification checklist.
 *
 * @param report - Completed PlotRiskReport to download.
 */
export function exportPlotReportToPdf(report: PlotRiskReport): void {
  logFunctionCall('exportPlotReportToPdf', {
    locationLabel: report.locationLabel,
    score: report.score,
  });

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const style = getScorePdfStyle(report.score);

  doc.setFillColor(246, 248, 247);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(21, 128, 61);
  doc.text('RERA Saathi', 17, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(82, 96, 103);
  doc.text('Check before you pay.  |  Plot & Non-RERA Land Risk Report', 17, 21.5);
  doc.text(`Generated: ${new Date(report.checkedAt).toLocaleString('en-IN')}`, 17, 27.5);

  doc.setFillColor(style.rgb[0], style.rgb[1], style.rgb[2]);
  doc.roundedRect(17, 39, 176, 15, 3, 3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(`${style.label}  —  ${toPdfSafeText(report.locationLabel)}`, 22, 48);

  let y = 62;
  y = writePdfSection(doc, y, 'Location & Findings', [
    `Location: ${report.locationLabel}`,
    ...(report.coordinates
      ? [
          `GPS Coordinates: ${report.coordinates.latitude.toFixed(5)}, ${report.coordinates.longitude.toFixed(5)}`,
        ]
      : []),
    `Unauthorised Colony Check: ${report.unauthorisedColonyStatus}`,
    `Master Plan / Land Use: ${report.masterPlanLandUse}`,
    report.summary,
  ]);

  if (report.demolitionOrSealingNews.length > 0) {
    y = writePdfSection(
      doc,
      y,
      'Demolition & Sealing News',
      report.demolitionOrSealingNews.map((item) => `- ${item}`)
    );
  }

  y = writePdfSection(
    doc,
    y,
    'Documents to Verify Before Paying',
    report.documentChecklist.map(
      (item, idx) => `${idx + 1}. [ ] ${item.title} — ${item.whereToCheck}`
    )
  );

  if (report.sources.length > 0) {
    y = writePdfSection(
      doc,
      y,
      'Public Sources Checked',
      report.sources.map((src) => `- ${src.title}: ${src.url}`)
    );
  }

  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - 28) {
    doc.addPage();
    y = 20;
  }
  doc.setFillColor(254, 243, 199);
  doc.roundedRect(17, y, 176, 15, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(120, 53, 15);
  const disclaimerWrapped = doc.splitTextToSize(
    `Disclaimer: ${APP_CONFIG.disclaimers.plot.en}`,
    166
  ) as string[];
  doc.text(disclaimerWrapped, 22, y + 6.5);

  doc.save('rera-saathi-plot-risk-report.pdf');
}
