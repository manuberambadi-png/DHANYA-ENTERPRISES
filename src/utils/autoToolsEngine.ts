export interface JpegPageInput {
  dataUrl: string;
  width: number;
  height: number;
}

export interface ResumeData {
  fullName: string;
  jobTitle: string;
  phone: string;
  email: string;
  address: string;
  dob: string;
  objective: string;
  education: string;
  experience: string;
  skills: string;
  languages: string;
  declaration: string;
}

export type ExamPresetId =
  | 'ssc-photo'
  | 'ssc-sign'
  | 'pan-photo'
  | 'pan-sign'
  | 'kpsc-photo'
  | 'custom';

export interface ExamPreset {
  id: ExamPresetId;
  labelKn: string;
  labelEn: string;
  widthPx: number;
  heightPx: number;
  maxKb: number;
}

export const EXAM_RESIZE_PRESETS: ExamPreset[] = [
  {
    id: 'kpsc-photo',
    labelKn: 'KPSC / SSC ಫೋಟೋ (350×450px, 50KB)',
    labelEn: 'KPSC / SSC Photo (350×450px, ≤50 KB)',
    widthPx: 350,
    heightPx: 450,
    maxKb: 50,
  },
  {
    id: 'ssc-sign',
    labelKn: 'KPSC / SSC ಸಹಿ (400×200px, 20KB)',
    labelEn: 'KPSC / SSC Signature (400×200px, ≤20 KB)',
    widthPx: 400,
    heightPx: 200,
    maxKb: 20,
  },
  {
    id: 'pan-photo',
    labelKn: 'PAN ಕಾರ್ಡ್ ಫೋಟೋ (213×213px, 30KB)',
    labelEn: 'PAN Card Photo (213×213px, ≤30 KB)',
    widthPx: 213,
    heightPx: 213,
    maxKb: 30,
  },
  {
    id: 'pan-sign',
    labelKn: 'PAN ಕಾರ್ಡ್ ಸಹಿ (400×200px, 60KB)',
    labelEn: 'PAN Card Signature (400×200px, ≤60 KB)',
    widthPx: 400,
    heightPx: 200,
    maxKb: 60,
  },
  {
    id: 'ssc-photo',
    labelKn: 'UPSC / ಬ್ಯಾಂಕ್ ಫೋಟೋ (300×400px, 40KB)',
    labelEn: 'UPSC / Bank Photo (300×400px, ≤40 KB)',
    widthPx: 300,
    heightPx: 400,
    maxKb: 40,
  },
  {
    id: 'custom',
    labelKn: 'ಕಸ್ಟಮ್ ಸೈಜ್ (Custom KB / px)',
    labelEn: 'Custom Dimensions & KB',
    widthPx: 400,
    heightPx: 500,
    maxKb: 100,
  },
];

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

function concatUint8(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/**
 * Pure browser PDF 1.4 generator that embeds one or more JPEG data URLs onto A4 pages.
 * Zero external packages, fast, and universally supported across phones & desktops.
 */
export function buildPdfFromJpegs(
  pages: JpegPageInput[],
  options?: { orientation?: 'portrait' | 'landscape'; marginPt?: number }
): Blob {
  const encoder = new TextEncoder();
  const orientation = options?.orientation || 'portrait';
  const marginPt = typeof options?.marginPt === 'number' ? options.marginPt : 24;
  const pageW = orientation === 'landscape' ? 841.89 : 595.28;
  const pageH = orientation === 'landscape' ? 595.28 : 841.89;

  const objects: Array<{ id: number; body: Uint8Array }> = [];
  const pageIds: number[] = [];
  let nextId = 3; // 1 = Catalog, 2 = Pages

  for (const page of pages) {
    const imgBytes = dataUrlToBytes(page.dataUrl);
    const imgId = nextId++;
    const contentId = nextId++;
    const pageId = nextId++;
    pageIds.push(pageId);

    const maxW = Math.max(40, pageW - marginPt * 2);
    const maxH = Math.max(40, pageH - marginPt * 2);
    const scale = Math.min(maxW / page.width, maxH / page.height);
    const drawW = page.width * scale;
    const drawH = page.height * scale;
    const drawX = (pageW - drawW) / 2;
    const drawY = (pageH - drawH) / 2;

    const imgHeader = encoder.encode(
      `<< /Type /XObject /Subtype /Image /Width ${Math.round(page.width)} /Height ${Math.round(
        page.height
      )} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
    );
    const imgFooter = encoder.encode('\nendstream');
    objects.push({ id: imgId, body: concatUint8([imgHeader, imgBytes, imgFooter]) });

    const streamStr = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(
      2
    )} ${drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
    const streamBytes = encoder.encode(streamStr);
    objects.push({
      id: contentId,
      body: concatUint8([
        encoder.encode(`<< /Length ${streamBytes.length} >>\nstream\n`),
        streamBytes,
        encoder.encode('endstream'),
      ]),
    });

    objects.push({
      id: pageId,
      body: encoder.encode(
        `<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /MediaBox [0 0 ${pageW.toFixed(
          2
        )} ${pageH.toFixed(2)}] /Contents ${contentId} 0 R >>`
      ),
    });
  }

  const catalogObj = {
    id: 1,
    body: encoder.encode('<< /Type /Catalog /Pages 2 0 R >>'),
  };
  const pagesObj = {
    id: 2,
    body: encoder.encode(
      `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${
        pageIds.length
      } >>`
    ),
  };

  const allObjects = [catalogObj, pagesObj, ...objects].sort((a, b) => a.id - b.id);
  const chunks: Uint8Array[] = [encoder.encode('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')];
  const offsets: number[] = [0];
  let bytePos = chunks[0].length;

  for (const obj of allObjects) {
    offsets[obj.id] = bytePos;
    const head = encoder.encode(`${obj.id} 0 obj\n`);
    const tail = encoder.encode('\nendobj\n');
    chunks.push(head, obj.body, tail);
    bytePos += head.length + obj.body.length + tail.length;
  }

  const xrefOffset = bytePos;
  const maxObjId = allObjects[allObjects.length - 1].id;
  let xrefStr = `xref\n0 ${maxObjId + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= maxObjId; i += 1) {
    const off = offsets[i] || 0;
    xrefStr += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  chunks.push(encoder.encode(xrefStr + trailer));

  const merged = concatUint8(chunks);
  const buffer = merged.buffer.slice(merged.byteOffset, merged.byteOffset + merged.byteLength) as ArrayBuffer;
  return new Blob([buffer], { type: 'application/pdf' });
}

export function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image file.'));
    };
    img.src = url;
  });
}

export function convertImageToJpegDataUrl(
  img: HTMLImageElement,
  maxDimension = 1800,
  quality = 0.88
): JpegPageInput {
  const ratio = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * ratio));
  const h = Math.max(1, Math.round(img.naturalHeight * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
  }
  return {
    dataUrl: canvas.toDataURL('image/jpeg', quality),
    width: w,
    height: h,
  };
}

function drawCoverFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * Generates an A4 CR80 Front + Back ID Card sheet (150 DPI crisp print layout, 1240×1754).
 */
export function renderIdCardMergeSheet(
  frontImg: HTMLImageElement | null,
  backImg: HTMLImageElement | null,
  options: { copies: number; brightness: number; contrast: number; showBorder: boolean; watermark?: boolean }
): JpegPageInput {
  const sheetW = 1240; // A4 @ 150 DPI
  const sheetH = 1754;
  const cardW = 506; // 85.6 mm @ 150 DPI
  const cardH = 319; // 54.0 mm @ 150 DPI
  const gapX = 48;
  const gapY = 56;
  const startX = Math.round((sheetW - (cardW * 2 + gapX)) / 2);
  const startY = 120;

  const canvas = document.createElement('canvas');
  canvas.width = sheetW;
  canvas.height = sheetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', width: sheetW, height: sheetH };
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, sheetW, sheetH);

  // Subtle top label
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DHANYA ENTERPRISES — ID CARD FRONT & BACK PRINT SHEET (CR80 STANDARD)', sheetW / 2, 68);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(startX, 90);
  ctx.lineTo(sheetW - startX, 90);
  ctx.stroke();

  const rowCount = Math.max(1, Math.min(4, options.copies));
  const filterStr = `brightness(${100 + options.brightness}%) contrast(${100 + options.contrast}%)`;

  for (let row = 0; row < rowCount; row += 1) {
    const y = startY + row * (cardH + gapY);

    // Front card
    ctx.save();
    ctx.filter = filterStr;
    if (frontImg) {
      drawCoverFit(ctx, frontImg, startX, y, cardW, cardH);
    } else {
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(startX, y, cardW, cardH);
      ctx.filter = 'none';
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 18px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FRONT SIDE', startX + cardW / 2, y + cardH / 2);
    }
    ctx.restore();

    // Back card
    const backX = startX + cardW + gapX;
    ctx.save();
    ctx.filter = filterStr;
    if (backImg) {
      drawCoverFit(ctx, backImg, backX, y, cardW, cardH);
    } else {
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(backX, y, cardW, cardH);
      ctx.filter = 'none';
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 18px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BACK SIDE', backX + cardW / 2, y + cardH / 2);
    }
    ctx.restore();

    if (options.showBorder) {
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(startX, y, cardW, cardH);
      ctx.strokeRect(backX, y, cardW, cardH);
      ctx.restore();
    }
  }

  if (options.watermark) {
    ctx.save();
    ctx.translate(sheetW / 2, sheetH / 2);
    ctx.rotate(-0.42);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.22)';
    ctx.font = 'bold 58px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PREVIEW ONLY · PAY TO DOWNLOAD', 0, -20);
    ctx.fillStyle = 'rgba(10, 30, 61, 0.22)';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('DHANYA ENTERPRISES', 0, 36);
    ctx.restore();
  }

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.92),
    width: sheetW,
    height: sheetH,
  };
}

/**
 * Resizes an image to exact pixel dimensions and binary-searches JPEG quality to stay <= maxKb.
 */
export function resizeImageToTargetKb(
  img: HTMLImageElement,
  opts: {
    widthPx: number;
    heightPx: number;
    maxKb: number;
    brightness?: number;
    contrast?: number;
    watermark?: boolean;
  }
): { dataUrl: string; sizeBytes: number; qualityUsed: number; width: number; height: number } {
  const w = Math.max(60, Math.min(2400, Math.round(opts.widthPx)));
  const h = Math.max(60, Math.min(2400, Math.round(opts.heightPx)));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.filter = `brightness(${100 + (opts.brightness || 0)}%) contrast(${
      100 + (opts.contrast || 0)
    }%)`;
    drawCoverFit(ctx, img, 0, 0, w, h);
    ctx.filter = 'none';

    if (opts.watermark) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.45);
      ctx.fillStyle = 'rgba(185, 28, 28, 0.35)';
      ctx.font = `bold ${Math.max(14, Math.round(Math.min(w, h) * 0.12))}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('PREVIEW', 0, 4);
      ctx.restore();
    }
  }

  const maxBytes = Math.max(4096, opts.maxKb * 1024);
  let low = 0.12;
  let high = 0.95;
  let bestUrl = canvas.toDataURL('image/jpeg', 0.85);
  let bestQ = 0.85;

  const estimateBytes = (url: string) => {
    const idx = url.indexOf(',');
    const b64Len = idx >= 0 ? url.length - idx - 1 : url.length;
    return Math.round((b64Len * 3) / 4);
  };

  // Fast path if high quality already fits
  const topUrl = canvas.toDataURL('image/jpeg', high);
  if (estimateBytes(topUrl) <= maxBytes) {
    return {
      dataUrl: topUrl,
      sizeBytes: estimateBytes(topUrl),
      qualityUsed: high,
      width: w,
      height: h,
    };
  }

  for (let i = 0; i < 8; i += 1) {
    const mid = (low + high) / 2;
    const candidate = canvas.toDataURL('image/jpeg', mid);
    if (estimateBytes(candidate) <= maxBytes) {
      bestUrl = candidate;
      bestQ = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (estimateBytes(bestUrl) > maxBytes) {
    bestUrl = canvas.toDataURL('image/jpeg', 0.1);
    bestQ = 0.1;
  }

  return {
    dataUrl: bestUrl,
    sizeBytes: estimateBytes(bestUrl),
    qualityUsed: Math.round(bestQ * 100) / 100,
    width: w,
    height: h,
  };
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const out: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        out.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

/**
 * Renders a crisp executive A4 Resume / Bio-Data JPEG ready to embed directly into a PDF.
 */
export function renderResumePage(
  data: ResumeData,
  options?: { watermark?: boolean }
): JpegPageInput {
  const w = 1240;
  const h = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width: w, height: h };

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Header band
  ctx.fillStyle = '#0A1E3D';
  ctx.fillRect(0, 0, w, 210);
  ctx.fillStyle = '#FBBF24';
  ctx.fillRect(0, 210, w, 8);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 48px Arial, sans-serif';
  ctx.fillText((data.fullName || 'YOUR FULL NAME').toUpperCase(), 72, 92, w - 144);

  ctx.fillStyle = '#BAE6FD';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText(data.jobTitle || 'Job Title / Career Profile', 72, 134, w - 144);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '19px Arial, sans-serif';
  const contactLine = [
    data.phone ? `Tel: ${data.phone}` : '',
    data.email ? `Email: ${data.email}` : '',
    data.dob ? `DOB: ${data.dob}` : '',
  ]
    .filter(Boolean)
    .join('   |   ');
  ctx.fillText(contactLine || 'Tel: 9876543210  |  Email: name@example.com', 72, 178, w - 144);

  let y = 278;
  const left = 72;
  const contentW = w - 144;

  const drawSection = (heading: string, content: string) => {
    const clean = content.trim();
    if (!clean) return;
    if (y > h - 180) return;

    ctx.fillStyle = '#0A1E3D';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText(heading.toUpperCase(), left, y);
    y += 10;
    ctx.strokeStyle = '#0B3C8C';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left + contentW, y);
    ctx.stroke();
    y += 30;

    ctx.fillStyle = '#1E293B';
    ctx.font = '20px Arial, sans-serif';
    const lines = wrapLines(ctx, clean, contentW);
    for (const line of lines) {
      if (y > h - 110) break;
      if (line === '') {
        y += 14;
      } else {
        ctx.fillText(line, left, y);
        y += 30;
      }
    }
    y += 24;
  };

  if (data.address.trim()) {
    drawSection('Address', data.address);
  }
  drawSection('Career Objective', data.objective);
  drawSection('Education Qualifications', data.education);
  drawSection('Work Experience / Projects', data.experience);
  drawSection('Key Skills', data.skills);
  drawSection('Languages Known', data.languages);
  drawSection('Declaration', data.declaration);

  // Signature footer
  const sigY = Math.max(y + 20, h - 120);
  ctx.fillStyle = '#334155';
  ctx.font = '19px Arial, sans-serif';
  ctx.fillText(`Place: ${data.address.split(',')[0] || 'Gundlupet'}`, left, sigY);
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText(`(${data.fullName || 'Applicant Signature'})`, w - left, sigY);
  ctx.textAlign = 'left';

  if (options?.watermark) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.42);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.22)';
    ctx.font = 'bold 58px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PREVIEW ONLY · PAY TO DOWNLOAD', 0, -20);
    ctx.fillStyle = 'rgba(10, 30, 61, 0.22)';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('DHANYA ENTERPRISES', 0, 36);
    ctx.restore();
  }

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.92),
    width: w,
    height: h,
  };
}

export interface UpiPosterData {
  shopName: string;
  upiId: string;
  amount: string;
  phone: string;
  subtitle: string;
}

export function renderUpiQrPosterPage(
  data: UpiPosterData,
  qrImg: HTMLImageElement | null,
  options?: { watermark?: boolean }
): JpegPageInput {
  const w = 1240;
  const h = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width: w, height: h };

  // Rich navy gradient background
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#06152B');
  grad.addColorStop(0.5, '#0B3C8C');
  grad.addColorStop(1, '#06152B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Outer gold border
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 10;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Top label
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillText('ACCEPTED HERE · SCAN & PAY', w / 2, 130);

  // Shop name
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText((data.shopName || 'YOUR SHOP NAME').toUpperCase(), w / 2, 224, w - 160);

  if (data.subtitle.trim()) {
    ctx.fillStyle = '#BAE6FD';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText(data.subtitle.trim(), w / 2, 276, w - 160);
  }

  // White QR card
  const cardX = 190;
  const cardY = 340;
  const cardW = w - 380;
  const cardH = 880;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 36);
  ctx.fill();

  const qrSize = 660;
  const qrX = (w - qrSize) / 2;
  const qrY = cardY + 56;
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  } else {
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(qrX, qrY, qrSize, qrSize);
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText('ENTER VALID UPI ID', w / 2, qrY + qrSize / 2);
  }

  ctx.fillStyle = '#0A1E3D';
  ctx.font = 'bold 32px Arial, sans-serif';
  ctx.fillText(`UPI ID: ${data.upiId || 'name@upi'}`, w / 2, cardY + 772, cardW - 60);

  if (Number(data.amount) > 0) {
    ctx.fillStyle = '#047857';
    ctx.font = 'bold 38px Arial, sans-serif';
    ctx.fillText(`FIXED AMOUNT: Rs. ${Math.round(Number(data.amount))}`, w / 2, cardY + 834);
  } else {
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('PhonePe  •  Google Pay  •  Paytm  •  BHIM', w / 2, cardY + 834);
  }

  // Bottom contact strip
  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 34px Arial, sans-serif';
  if (data.phone.trim()) {
    ctx.fillText(`Contact: ${data.phone.trim()}`, w / 2, 1340);
  }
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('100% Instant Bank-to-Bank UPI Payment', w / 2, 1410);

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('Designed by Dhanya Enterprises Digital Studio', w / 2, 1650);

  if (options?.watermark) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.42);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.28)';
    ctx.font = 'bold 58px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PREVIEW ONLY · PAY TO DOWNLOAD', 0, -20);
    ctx.restore();
  }

  return { dataUrl: canvas.toDataURL('image/jpeg', 0.92), width: w, height: h };
}

export interface RentAgreementData {
  ownerName: string;
  ownerAddress: string;
  tenantName: string;
  tenantAddress: string;
  propertyAddress: string;
  monthlyRent: string;
  depositAmount: string;
  startDate: string;
  durationMonths: string;
  noticeMonths: string;
  place: string;
}

export function renderRentAgreementPage(
  data: RentAgreementData,
  options?: { watermark?: boolean }
): JpegPageInput {
  const w = 1240;
  const h = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width: w, height: h };

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#0A1E3D';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, w - 112, h - 112);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0A1E3D';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText('RENTAL / LEASE AGREEMENT DRAFT', w / 2, 140);
  ctx.fillStyle = '#475569';
  ctx.font = '19px Arial, sans-serif';
  ctx.fillText('(Ready for print on plain A4 or Stamp Paper)', w / 2, 174);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 198);
  ctx.lineTo(w - 96, 198);
  ctx.stroke();

  const left = 96;
  const contentW = w - 192;
  let y = 250;
  ctx.textAlign = 'left';

  const addPara = (text: string, bold = false) => {
    ctx.fillStyle = '#0F172A';
    ctx.font = `${bold ? 'bold ' : ''}21px Arial, sans-serif`;
    const lines = wrapLines(ctx, text, contentW);
    for (const line of lines) {
      if (y > h - 220) break;
      ctx.fillText(line, left, y);
      y += 33;
    }
    y += 18;
  };

  addPara(
    `This Rental Agreement is made and executed at ${data.place || 'Gundlupet'} on this date ${
      data.startDate || '____/____/2027'
    }, by and between:`
  );
  addPara(
    `LANDLORD / OWNER: ${data.ownerName || '________________'}, residing at ${
      data.ownerAddress || '________________________'
    } (hereinafter referred to as the "LESSOR").`,
    true
  );
  addPara(
    `TENANT / OCCUPANT: ${data.tenantName || '________________'}, residing at ${
      data.tenantAddress || '________________________'
    } (hereinafter referred to as the "LESSEE").`,
    true
  );
  addPara(
    `Whereas the Lessor is the lawful owner of the residential/commercial premises situated at: ${
      data.propertyAddress || '________________________'
    }.`
  );

  const clauses = [
    `1. TENANCY PERIOD: The tenancy shall commence from ${
      data.startDate || '____/____/2027'
    } for a period of ${data.durationMonths || '11'} months.`,
    `2. MONTHLY RENT: The Lessee agrees to pay a monthly rent of Rs. ${
      data.monthlyRent || '______'
    }/- on or before the 5th day of every English calendar month.`,
    `3. SECURITY DEPOSIT: The Lessee has paid a refundable interest-free security deposit of Rs. ${
      data.depositAmount || '______'
    }/-, refundable upon vacating the premises in good condition.`,
    `4. UTILITIES & MAINTENANCE: Electricity, water, and routine utility charges shall be borne by the Lessee as per actual meter readings.`,
    `5. USE OF PREMISES: The premises shall be used lawfully and shall not be sublet or assigned to any third party without prior written consent of the Lessor.`,
    `6. NOTICE PERIOD: Either party may terminate this agreement by giving ${
      data.noticeMonths || '1'
    } month(s) prior written notice.`,
  ];

  clauses.forEach((c) => addPara(c));

  const sigY = Math.max(y + 60, h - 220);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('LESSOR / OWNER SIGNATURE', left, sigY);
  ctx.textAlign = 'right';
  ctx.fillText('LESSEE / TENANT SIGNATURE', w - left, sigY);

  ctx.textAlign = 'left';
  ctx.font = '19px Arial, sans-serif';
  ctx.fillText('Witness 1: ________________________', left, sigY + 90);
  ctx.textAlign = 'right';
  ctx.fillText('Witness 2: ________________________', w - left, sigY + 90);
  ctx.textAlign = 'left';

  if (options?.watermark) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.42);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.22)';
    ctx.font = 'bold 58px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PREVIEW ONLY · PAY TO DOWNLOAD', 0, -20);
    ctx.restore();
  }

  return { dataUrl: canvas.toDataURL('image/jpeg', 0.92), width: w, height: h };
}

export interface FormalLetterData {
  letterType: 'job-leave' | 'school-leave' | 'bank-address' | 'self-declaration';
  date: string;
  fromText: string;
  toText: string;
  subject: string;
  bodyText: string;
  signName: string;
}

export function renderFormalLetterPage(
  data: FormalLetterData,
  options?: { watermark?: boolean }
): JpegPageInput {
  const w = 1240;
  const h = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width: w, height: h };

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0A1E3D';
  ctx.fillRect(0, 0, w, 24);

  const left = 110;
  const contentW = w - 220;
  let y = 130;

  const headingMap: Record<FormalLetterData['letterType'], string> = {
    'job-leave': 'LEAVE APPLICATION LETTER',
    'school-leave': 'SCHOOL / COLLEGE LEAVE LETTER',
    'bank-address': 'OFFICIAL REQUEST LETTER',
    'self-declaration': 'SELF-DECLARATION LETTER',
  };

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0A1E3D';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(headingMap[data.letterType], w / 2, y);
  y += 28;
  ctx.strokeStyle = '#0B3C8C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(w - left, y);
  ctx.stroke();

  y += 58;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillText(`Date: ${data.date || new Date().toISOString().split('T')[0]}`, w - left, y);

  ctx.textAlign = 'left';
  y += 52;
  const addBlock = (label: string, text: string, bold = false) => {
    if (label) {
      ctx.fillStyle = '#0A1E3D';
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText(label, left, y);
      y += 34;
    }
    ctx.fillStyle = '#0F172A';
    ctx.font = `${bold ? 'bold ' : ''}22px Arial, sans-serif`;
    const lines = wrapLines(ctx, text || '', contentW);
    for (const line of lines) {
      if (y > h - 220) break;
      ctx.fillText(line, left, y);
      y += 35;
    }
    y += 26;
  };

  addBlock('From,', data.fromText || 'Applicant Name\nAddress\nMobile Number');
  addBlock('To,', data.toText || 'The Manager / Principal / Officer\nOffice Address');
  addBlock('Subject:', data.subject || 'Formal Request Application', true);
  addBlock('Respected Sir / Madam,', data.bodyText || 'With due respect, I kindly request you to consider my application.');

  const sigY = Math.max(y + 40, h - 260);
  ctx.fillStyle = '#0F172A';
  ctx.font = '22px Arial, sans-serif';
  ctx.fillText('Thanking you,', left, sigY);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('Yours faithfully,', left, sigY + 46);
  ctx.fillText(data.signName || '______________________', left, sigY + 128);

  if (options?.watermark) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.42);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.22)';
    ctx.font = 'bold 58px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PREVIEW ONLY · PAY TO DOWNLOAD', 0, -20);
    ctx.restore();
  }

  return { dataUrl: canvas.toDataURL('image/jpeg', 0.92), width: w, height: h };
}

export interface NameBannerData {
  mainTitle: string;
  subtitle: string;
  footerText: string;
  theme: 'navy' | 'emerald' | 'crimson';
}

export function renderNameBannerPage(
  data: NameBannerData,
  options?: { watermark?: boolean }
): JpegPageInput {
  const w = 1754; // A4 Landscape @ 150 DPI
  const h = 1240;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width: w, height: h };

  const palette =
    data.theme === 'emerald'
      ? { bg1: '#042F2E', bg2: '#065F46', accent: '#FBBF24' }
      : data.theme === 'crimson'
      ? { bg1: '#450A0A', bg2: '#991B1B', accent: '#FDE68A' }
      : { bg1: '#06152B', bg2: '#0B3C8C', accent: '#FBBF24' };

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, palette.bg1);
  grad.addColorStop(1, palette.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(48, 48, w - 96, h - 96);
  ctx.lineWidth = 4;
  ctx.strokeRect(72, 72, w - 144, h - 144);

  ctx.textAlign = 'center';
  ctx.fillStyle = palette.accent;
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('WELCOME', w / 2, 260);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 104px Arial, sans-serif';
  ctx.fillText((data.mainTitle || 'YOUR TITLE HERE').toUpperCase(), w / 2, 570, w - 240);

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 220, 635);
  ctx.lineTo(w / 2 + 220, 635);
  ctx.stroke();

  if (data.subtitle.trim()) {
    ctx.fillStyle = '#E0F2FE';
    ctx.font = 'bold 46px Arial, sans-serif';
    ctx.fillText(data.subtitle.trim(), w / 2, 740, w - 240);
  }

  if (data.footerText.trim()) {
    ctx.fillStyle = palette.accent;
    ctx.font = 'bold 32px Arial, sans-serif';
    ctx.fillText(data.footerText.trim(), w / 2, 1060, w - 240);
  }

  if (options?.watermark) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.35);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PREVIEW ONLY · PAY TO DOWNLOAD', 0, 10);
    ctx.restore();
  }

  return { dataUrl: canvas.toDataURL('image/jpeg', 0.92), width: w, height: h };
}

