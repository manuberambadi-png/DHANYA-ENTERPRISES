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

function binarizeImageData(imgData: ImageData, threshold: number): Uint8ClampedArray {
  const src = imgData.data;
  const out = new Uint8ClampedArray(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const lum = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
    const v = lum < threshold ? 0 : 255;
    out[i] = v;
    out[i + 1] = v;
    out[i + 2] = v;
    out[i + 3] = 255;
  }
  return out;
}

function scanCanvasRegion(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  targetSize: number,
  tryThreshold = false
): string | null {
  if (sw < 16 || sh < 16) return null;
  const scale = Math.min(1.5, targetSize / Math.max(sw, sh));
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
  if (decoded?.data) return decoded.data;

  if (tryThreshold) {
    for (const threshold of [128, 100, 155]) {
      const bw = binarizeImageData(imgData, threshold);
      const bwDecoded = jsQR(bw, w, h, { inversionAttempts: 'attemptBoth' });
      if (bwDecoded?.data) return bwDecoded.data;
    }
  }
  return null;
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

      const minDim = Math.min(iw, ih);
      const regions: Array<[number, number, number, number, number, boolean]> = [
        // 1. Full image (high res for tall screenshots)
        [0, 0, iw, ih, 1300, false],
        // 2. Center 76% crop
        [iw * 0.12, ih * 0.12, iw * 0.76, ih * 0.76, 900, false],
        // 3. Square centered at middle (common in Paytm Business / PhonePe posters)
        [(iw - minDim * 0.72) / 2, (ih - minDim * 0.72) / 2, minDim * 0.72, minDim * 0.72, 800, true],
        // 4. Square centered slightly lower (standee posters with top logo header)
        [(iw - minDim * 0.7) / 2, Math.max(0, ih * 0.56 - minDim * 0.35), minDim * 0.7, minDim * 0.7, 800, true],
        // 5. Square centered slightly upper
        [(iw - minDim * 0.7) / 2, Math.max(0, ih * 0.4 - minDim * 0.35), minDim * 0.7, minDim * 0.7, 800, true],
        // 6. Tight center 52% square with threshold binarization
        [(iw - minDim * 0.52) / 2, (ih - minDim * 0.52) / 2, minDim * 0.52, minDim * 0.52, 720, true],
        // 7. Full image with binarization fallback (glare / camera photo)
        [0, 0, iw, ih, 1100, true],
      ];

      for (const [rx, ry, rw, rh, size, threshold] of regions) {
        const sx = Math.max(0, Math.round(rx));
        const sy = Math.max(0, Math.round(ry));
        const sw = Math.min(iw - sx, Math.round(rw));
        const sh = Math.min(ih - sy, Math.round(rh));
        const text = scanCanvasRegion(img, sx, sy, sw, sh, size, threshold);
        const parsed = text ? parseUpiPayload(text) : null;
        if (parsed) {
          resolve(parsed);
          return;
        }
      }

      resolve(null);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function normalizeQrImageToPng(file: File): Promise<{
  dataUrl: string;
  base64: string;
  mimeType: 'image/png';
} | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) {
        resolve(null);
        return;
      }
      const maxEdge = 960;
      const scale = Math.min(1, maxEdge / Math.max(iw, ih));
      const w = Math.max(1, Math.round(iw * scale));
      const h = Math.max(1, Math.round(ih * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/png');
      const comma = dataUrl.indexOf(',');
      if (comma < 0) {
        resolve(null);
        return;
      }
      resolve({
        dataUrl,
        base64: dataUrl.slice(comma + 1),
        mimeType: 'image/png',
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}
