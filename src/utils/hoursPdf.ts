import type { VolunteerProfile } from '../types/nss';
import type { ConfiguredTargetProgress, VolunteerHoursDashboardSummary } from './hours';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (!url || !url.trim()) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadHoursStatementPdf(params: {
  volunteer: VolunteerProfile;
  dashboard: VolunteerHoursDashboardSummary;
  targetProgress: ConfiguredTargetProgress;
  nssLogoUrl?: string;
  collegeLogoUrl?: string;
}): Promise<void> {
  const { volunteer, dashboard, targetProgress } = params;
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // Background & clean institutional frame
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  doc.setDrawColor(20, 33, 61);
  doc.setLineWidth(0.9);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);

  // Header Banner
  doc.setFillColor(20, 33, 61);
  doc.rect(8, 8, pageWidth - 16, 28, 'F');

  if (params.nssLogoUrl) {
    const logo = await loadImageAsDataUrl(params.nssLogoUrl);
    if (logo) {
      try {
        doc.addImage(logo, 'PNG', 12, 12, 18, 18);
      } catch {
        // Ignore unsupported image format
      }
    }
  }
  if (params.collegeLogoUrl) {
    const seal = await loadImageAsDataUrl(params.collegeLogoUrl);
    if (seal) {
      try {
        doc.addImage(seal, 'PNG', pageWidth - 30, 12, 18, 18);
      } catch {
        // Ignore unsupported image format
      }
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('NATIONAL SERVICE SCHEME (NSS)', pageWidth / 2, 19, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Government Engineering College Godda, Jharkhand', pageWidth / 2, 26, { align: 'center' });
  doc.setFontSize(8.5);
  doc.setTextColor(219, 234, 254);
  doc.text('OFFICIAL VOLUNTEER SERVICE HOURS STATEMENT', pageWidth / 2, 32.5, { align: 'center' });

  // Volunteer Identity Block
  let y = 45;
  doc.setFillColor(246, 248, 252);
  doc.setDrawColor(218, 224, 235);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 30, 2, 2, 'FD');

  doc.setTextColor(20, 33, 61);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(volunteer.fullName, margin + 4, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);
  doc.text(`Volunteer ID: ${volunteer.volunteerId}`, margin + 4, y + 13.5);
  doc.text(`Department: ${volunteer.department}`, margin + 4, y + 19.5);
  doc.text(`Batch / Semester: ${volunteer.batch} | ${volunteer.semester}`, margin + 4, y + 25.5);

  doc.text(`Status: ${volunteer.membershipStatus}`, pageWidth - margin - 4, y + 13.5, { align: 'right' });
  doc.text(`Reg No: ${volunteer.studentRegNo || 'N/A'}`, pageWidth - margin - 4, y + 19.5, { align: 'right' });
  const generatedStr = new Date().toISOString().slice(0, 10);
  doc.text(`Generated: ${generatedStr}`, pageWidth - margin - 4, y + 25.5, { align: 'right' });

  // Summary Boxes
  y += 37;
  const boxGap = 4;
  const boxW = (pageWidth - margin * 2 - boxGap * 3) / 4;
  const summaryStats = [
    { label: 'TOTAL APPROVED HOURS', value: `${dashboard.totalHours} hrs` },
    { label: 'EVENT HOURS', value: `${dashboard.attendanceHours} hrs` },
    { label: 'ADJUSTMENT HOURS', value: `${dashboard.adjustmentHours} hrs` },
    { label: 'APPROVED EVENTS', value: `${dashboard.eventsAttended}` },
  ];

  summaryStats.forEach((item, idx) => {
    const bx = margin + idx * (boxW + boxGap);
    doc.setFillColor(idx === 0 ? 20 : 255, idx === 0 ? 33 : 255, idx === 0 ? 61 : 255);
    doc.setDrawColor(218, 224, 235);
    doc.roundedRect(bx, y, boxW, 20, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(idx === 0 ? 191 : 107, idx === 0 ? 219 : 114, idx === 0 ? 254 : 128);
    doc.text(item.label, bx + boxW / 2, y + 6.5, { align: 'center' });

    doc.setFontSize(12);
    doc.setTextColor(idx === 0 ? 255 : 20, idx === 0 ? 255 : 33, idx === 0 ? 255 : 61);
    doc.text(item.value, bx + boxW / 2, y + 15, { align: 'center' });
  });

  y += 26;

  // Optional configured unit target notice (only if explicitly configured by Super Admin)
  if (targetProgress.configured && targetProgress.targetHours) {
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(191, 219, 254);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 11, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(20, 33, 61);
    doc.text(
      `${targetProgress.targetLabel}: ${targetProgress.totalHours} / ${targetProgress.targetHours} hrs (${targetProgress.percent}% complete)`,
      margin + 4,
      y + 7
    );
    y += 16;
  }

  // Approved Activity History Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(20, 33, 61);
  doc.text('VERIFIED SERVICE ACTIVITY LEDGER', margin, y);
  y += 4;

  const approvedRows = dashboard.allNormalizedRecords.filter(
    (rec) => rec.resolvedVerificationStatus === 'Approved' && rec.eligibleForCredit
  );

  // Table header
  const colWidths = [24, 68, 38, 22, 28];
  const headers = ['Date', 'Activity / Programme', 'Category', 'Status', 'Hours'];
  doc.setFillColor(20, 33, 61);
  doc.rect(margin, y, pageWidth - margin * 2, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);

  let cx = margin + 2;
  headers.forEach((h, i) => {
    const align = i === 4 ? 'right' : 'left';
    doc.text(h, i === 4 ? cx + colWidths[i] - 4 : cx, y + 5.2, { align });
    cx += colWidths[i];
  });
  y += 7.5;

  if (approvedRows.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    doc.text('No approved event service hours recorded yet.', margin + 3, y + 7);
    y += 12;
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);

    for (let idx = 0; idx < approvedRows.length; idx += 1) {
      const rec = approvedRows[idx];
      if (y > pageHeight - 36) {
        doc.addPage();
        doc.setDrawColor(20, 33, 61);
        doc.setLineWidth(0.9);
        doc.rect(8, 8, pageWidth - 16, pageHeight - 16);
        y = 18;
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
      }
      doc.setDrawColor(229, 231, 235);
      doc.line(margin, y + 7, pageWidth - margin, y + 7);

      doc.setTextColor(31, 41, 55);
      let rowX = margin + 2;
      doc.text(String(rec.eventDate || '').slice(0, 12), rowX, y + 4.8);
      rowX += colWidths[0];

      const titleClipped = doc.splitTextToSize(String(rec.eventTitle || 'NSS Activity'), colWidths[1] - 3)[0] || '';
      doc.text(titleClipped, rowX, y + 4.8);
      rowX += colWidths[1];

      const catClipped = doc.splitTextToSize(String(rec.resolvedCategory || ''), colWidths[2] - 3)[0] || '';
      doc.text(catClipped, rowX, y + 4.8);
      rowX += colWidths[2];

      doc.text(rec.status, rowX, y + 4.8);
      rowX += colWidths[3];

      doc.setFont('helvetica', 'bold');
      doc.text(`${rec.effectiveApprovedHours} hrs`, rowX + colWidths[4] - 4, y + 4.8, { align: 'right' });
      doc.setFont('helvetica', 'normal');

      y += 7;
    }
  }

  // Footer Verification Note
  const footerY = pageHeight - 20;
  doc.setDrawColor(209, 213, 219);
  doc.line(margin, footerY - 3, pageWidth - margin, footerY - 3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(107, 114, 128);
  doc.text(
    'This statement reflects verified service hours recorded in the NSS GEC Godda digital ledger for the authenticated volunteer account.',
    margin,
    footerY + 2
  );
  if (dashboard.pendingCount > 0) {
    doc.text(
      `Note: ${dashboard.pendingCount} pending verification record(s) (${dashboard.pendingHours} hrs) are excluded from the approved total above.`,
      margin,
      footerY + 6.5
    );
  }

  const safeId = volunteer.volunteerId.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${safeId}_Service_Hours_Statement.pdf`);
}
