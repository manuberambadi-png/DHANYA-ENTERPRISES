import jsQR from 'jsqr';
import QRCode from 'qrcode';

export interface ParsedUpiQr {
  upiId: string;
  merchantName: string;
  rawPayload: string;
}

export function buildUpiUri(params: {
  upiId: string;
  merchantName?: string;
  amount?: number;
  note?: string;
}): string {
  const cleanPa = params.upiId.trim();
  if (!cleanPa) return '';
  const search = new URLSearchParams();
  search.set('pa', cleanPa);
  search.set('pn', (params.merchantName || 'Dhanya Enterprises').trim() || 'Dhanya Enterprises');
  search.set('cu', 'INR');
  if (typeof params.amount === 'number' && Number.isFinite(params.amount) && params.amount > 0) {
    search.set('am', String(Math.round(params.amount)));
  }
  if (params.note && params.note.trim()) {
    search.set('tn', params.note.trim().slice(0, 80));
  }
  return `upi://pay?${search.toString()}`;
}

export async function generateUpiQrDataUrl(params: {
  upiId: string;
  merchantName?: string;
  amount?: number;
  note?: string;
}): Promise<string> {
  const uri = buildUpiUri(params);
  if (!uri) return '';
  return QRCode.toDataURL(uri, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0A1E3D',
      light: '#FFFFFF',
    },
  });
}

function parseUpiPayload(raw: string): ParsedUpiQr | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.toLowerCase().startsWith('upi://pay')) {
    const qIdx = trimmed.indexOf('?');
    if (qIdx >= 0) {
      const qs = new URLSearchParams(trimmed.slice(qIdx + 1));
      const pa = (qs.get('pa') || '').trim();
      const pn = (qs.get('pn') || '').trim();
      if (pa && pa.includes('@')) {
        return {
          upiId: pa,
          merchantName: pn,
          rawPayload: trimmed,
        };
      }
    }
  }

  // Fallback if plain VPA string like "9876543210@paytm"
  if (/^[a-zA-Z0-9._-]{2,80}@[a-zA-Z]{2,40}$/.test(trimmed)) {
    return {
      upiId: trimmed,
      merchantName: '',
      rawPayload: trimmed,
    };
  }

  return null;
}

function scanCanvasRegion(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  targetSize: number
): string | null {
  const scale = Math.min(1, targetSize / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const decoded = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
  return decoded?.data || null;
}

export async function extractUpiFromQrDataUrl(dataUrl: string): Promise<ParsedUpiQr | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) {
        resolve(null);
        return;
      }

      // Pass 1: full image
      const fullText = scanCanvasRegion(img, 0, 0, iw, ih, 900);
      const parsedFull = fullText ? parseUpiPayload(fullText) : null;
      if (parsedFull) {
        resolve(parsedFull);
        return;
      }

      // Pass 2: center 75% crop (Paytm / PhonePe standee screenshots often have headers/logos)
      const cx = Math.round(iw * 0.12);
      const cy = Math.round(ih * 0.12);
      const cw = Math.round(iw * 0.76);
      const ch = Math.round(ih * 0.76);
      const centerText = scanCanvasRegion(img, cx, cy, cw, ch, 800);
      const parsedCenter = centerText ? parseUpiPayload(centerText) : null;
      resolve(parsedCenter);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
