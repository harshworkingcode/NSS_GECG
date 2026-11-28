import type { CertificateRecord } from '../types/nss';

export async function generateCertificateQrDataUrl(certificateId: string): Promise<string> {
  const { default: QRCode } = await import('qrcode');
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nss-gec-godda';
  const verifyUrl = `${origin}/certificate-verify?id=${encodeURIComponent(certificateId)}`;
  return QRCode.toDataURL(verifyUrl, {
    width: 240,
    margin: 1,
    color: {
      dark: '#14213D',
      light: '#FFFFFF',
    },
  });
}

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

export async function downloadCertificatePdf(cert: CertificateRecord): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Institutional clean border framing
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  doc.setDrawColor(20, 33, 61); // #14213D Navy
  doc.setLineWidth(1.5);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);

  doc.setDrawColor(215, 25, 32); // #D71920 NSS Red
  doc.setLineWidth(0.5);
  doc.rect(13, 13, pageWidth - 26, pageHeight - 26);

  // Header strip
  doc.setFillColor(20, 33, 61);
  doc.rect(13, 13, pageWidth - 26, 26, 'F');

  if (cert.logoUrl) {
    const logoData = await loadImageAsDataUrl(cert.logoUrl);
    if (logoData) {
      try {
        doc.addImage(logoData, 'PNG', 18, 16, 20, 20);
      } catch {
        // Fallback cleanly if unsupported format
      }
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('NATIONAL SERVICE SCHEME (NSS)', pageWidth / 2, 23, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(cert.issuingOrganisation || 'Government Engineering College Godda, Jharkhand', pageWidth / 2, 31, {
    align: 'center',
  });

  // Certificate Type Title
  doc.setTextColor(215, 25, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(cert.certificateType.toUpperCase(), pageWidth / 2, 56, { align: 'center' });

  doc.setDrawColor(212, 160, 23); // Gold divider
  doc.setLineWidth(0.6);
  doc.line(90, 61, pageWidth - 90, 61);

  // Salutation & Recipient
  doc.setTextColor(107, 114, 128);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text('This is to certify that', pageWidth / 2, 74, { align: 'center' });

  doc.setTextColor(20, 33, 61);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text(cert.recipientName, pageWidth / 2, 88, { align: 'center' });

  if (cert.volunteerId) {
    doc.setTextColor(107, 114, 128);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Volunteer ID: ${cert.volunteerId}`, pageWidth / 2, 95, { align: 'center' });
  }

  // Body text
  doc.setTextColor(37, 37, 37);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12.5);
  const resolvedBody = cert.bodyText
    .replace(/\{\{name\}\}/gi, cert.recipientName)
    .replace(/\{\{event\}\}/gi, cert.eventName)
    .replace(/\{\{date\}\}/gi, cert.eventDate);
  const bodyLines = doc.splitTextToSize(resolvedBody, pageWidth - 68);
  doc.text(bodyLines, pageWidth / 2, 108, { align: 'center', lineHeightFactor: 1.5 });

  // Event & Date metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(20, 33, 61);
  doc.text(`Programme / Event: ${cert.eventName}`, pageWidth / 2, 134, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text(`Event Date: ${cert.eventDate}   |   Issue Date: ${cert.issueDate}`, pageWidth / 2, 141, {
    align: 'center',
  });

  // Revoked watermark only if revoked
  if (cert.status === 'Revoked') {
    doc.setTextColor(215, 25, 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.text('REVOKED', pageWidth / 2, 154, { align: 'center' });
  }

  // Signatories row
  const sigY = 172;
  if (cert.signatory1Image) {
    const sig1 = await loadImageAsDataUrl(cert.signatory1Image);
    if (sig1) {
      try {
        doc.addImage(sig1, 'PNG', 32, sigY - 18, 36, 14);
      } catch {
        // Ignore invalid image
      }
    }
  }
  doc.setDrawColor(107, 114, 128);
  doc.setLineWidth(0.3);
  doc.line(28, sigY, 88, sigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(20, 33, 61);
  doc.text(cert.signatory1Name, 58, sigY + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(107, 114, 128);
  doc.text(cert.signatory1Title, 58, sigY + 10, { align: 'center' });

  if (cert.signatory2Name && cert.signatory2Title) {
    if (cert.signatory2Image) {
      const sig2 = await loadImageAsDataUrl(cert.signatory2Image);
      if (sig2) {
        try {
          doc.addImage(sig2, 'PNG', pageWidth / 2 - 18, sigY - 18, 36, 14);
        } catch {
          // Ignore invalid image
        }
      }
    }
    doc.line(pageWidth / 2 - 30, sigY, pageWidth / 2 + 30, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(20, 33, 61);
    doc.text(cert.signatory2Name, pageWidth / 2, sigY + 5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(107, 114, 128);
    doc.text(cert.signatory2Title, pageWidth / 2, sigY + 10, { align: 'center' });
  }

  // QR Code & Verification ID on right
  const qrDataUrl = await generateCertificateQrDataUrl(cert.certificateId);
  doc.addImage(qrDataUrl, 'PNG', pageWidth - 52, 151, 28, 28);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(20, 33, 61);
  doc.text(cert.certificateId, pageWidth - 38, 183, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(107, 114, 128);
  doc.text('Scan to verify authenticity', pageWidth - 38, 187, { align: 'center' });

  doc.save(`${cert.certificateId}.pdf`);
}
