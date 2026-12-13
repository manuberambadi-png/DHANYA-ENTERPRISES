import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

export type BackgroundPresetId =
  | 'original'
  | 'white'
  | 'sky-blue'
  | 'studio-blue'
  | 'passport-red'
  | 'light-grey';

export type SheetLayoutId = 'single' | '4x6-6' | '4x6-8' | 'a4-12' | 'a4-24' | 'a4-30';

export interface StudioEnhanceOptions {
  restoreOldPhoto: boolean;
  denoiseStrength: number; // 0..100
  sharpnessStrength: number; // 0..100
  brightness: number; // -40..40
  contrast: number; // -40..40
  blackAndWhite: boolean;
}

export interface StudioRenderOptions {
  bgPreset: BackgroundPresetId;
  customBgColor?: string;
  maskThreshold: number; // 0.25..0.75 (default 0.5)
  featherRadius: number; // 0..3
  panX: number; // -1..1
  panY: number; // -1..1
  zoom: number; // 0.8..2.6
  enhance: StudioEnhanceOptions;
  addPhotoBorder: boolean;
  watermarked: boolean;
}

export const BACKGROUND_PRESETS: Array<{
  id: BackgroundPresetId;
  color: string;
  labelKn: string;
  labelEn: string;
}> = [
  { id: 'white', color: '#FFFFFF', labelKn: 'ಬಿಳಿ (White)', labelEn: 'Pure White' },
  { id: 'sky-blue', color: '#DCEEFF', labelKn: 'ತಿಳಿ ನೀಲಿ (Sky Blue)', labelEn: 'Passport Sky Blue' },
  { id: 'studio-blue', color: '#1E40AF', labelKn: 'ಸ್ಟುಡಿಯೋ ನೀಲಿ (Studio Blue)', labelEn: 'Studio Royal Blue' },
  { id: 'passport-red', color: '#C81E1E', labelKn: 'ಕೆಂಪು (Red)', labelEn: 'Official Red' },
  { id: 'light-grey', color: '#E5E7EB', labelKn: 'ತಿಳಿ ಬೂದು (Light Grey)', labelEn: 'Soft Grey' },
  { id: 'original', color: 'transparent', labelKn: 'ಮೂಲ ಹಿನ್ನೆಲೆ (Original)', labelEn: 'Keep Original' },
];

export const PASSPORT_WIDTH = 413; // 35mm @ 300 DPI
export const PASSPORT_HEIGHT = 531; // 45mm @ 300 DPI

let segmenterPromise: Promise<ImageSegmenter | null> | null = null;

async function getPortraitSegmenter(): Promise<ImageSegmenter | null> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
        return await ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/mediapipe/selfie_segmenter.tflite',
            delegate: 'CPU',
          },
          runningMode: 'IMAGE',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        });
      } catch {
        return null;
      }
    })();
  }
  return segmenterPromise;
}

function clampByte(val: number): number {
  return val < 0 ? 0 : val > 255 ? 255 : val | 0;
}

/**
 * Fallback local portrait mask when WebAssembly segmentation isn't supported.
 * Estimates background color from image borders + center-weighted distance falloff.
 */
function computeBorderFallbackMask(imgData: ImageData): Float32Array {
  const { width, height, data } = imgData;
  const mask = new Float32Array(width * height);

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  const sampleEdge = Math.max(2, Math.floor(Math.min(width, height) * 0.04));

  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (x < sampleEdge || x >= width - sampleEdge || y < sampleEdge) {
        const idx = (y * width + x) * 4;
        rSum += data[idx];
        gSum += data[idx + 1];
        bSum += data[idx + 2];
        count += 1;
      }
    }
  }

  const bgR = count > 0 ? rSum / count : 240;
  const bgG = count > 0 ? gSum / count : 240;
  const bgB = count > 0 ? bSum / count : 240;

  for (let y = 0; y < height; y += 1) {
    const ny = (y - height * 0.52) / (height * 0.48);
    for (let x = 0; x < width; x += 1) {
      const nx = (x - width * 0.5) / (width * 0.42);
      const idx = (y * width + x) * 4;
      const dr = data[idx] - bgR;
      const dg = data[idx + 1] - bgG;
      const db = data[idx + 2] - bgB;
      const colorDist = Math.sqrt(dr * dr + dg * dg + db * db);
      const centerWeight = Math.max(0, 1 - (nx * nx + ny * ny) * 0.45);
      const score = Math.min(1, Math.max(0, (colorDist - 24) / 55 + centerWeight * 0.38));
      mask[y * width + x] = score;
    }
  }

  return mask;
}

export async function extractPortraitAlphaMask(
  sourceCanvas: HTMLCanvasElement
): Promise<Float32Array> {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const segmenter = await getPortraitSegmenter();

  if (segmenter) {
    try {
      const result = segmenter.segment(sourceCanvas);
      const masks = result.confidenceMasks;
      if (masks && masks.length > 0) {
        const targetMask = masks.length > 1 ? masks[1] : masks[0];
        const rawFloat = targetMask.getAsFloat32Array();
        const mw = targetMask.width || w;
        const mh = targetMask.height || h;

        const copied = new Float32Array(w * h);
        for (let y = 0; y < h; y += 1) {
          const sy = Math.min(mh - 1, Math.floor((y * mh) / h));
          for (let x = 0; x < w; x += 1) {
            const sx = Math.min(mw - 1, Math.floor((x * mw) / w));
            copied[y * w + x] = rawFloat[sy * mw + sx];
          }
        }

        // Verify corner orientation: corners in a portrait are background (< 0.5).
        const cornerIndices = [
          0,
          w - 1,
          Math.floor(w * 0.05),
          Math.floor(w * 0.95),
        ];
        let cornerAvg = 0;
        for (const ci of cornerIndices) {
          cornerAvg += copied[ci] || 0;
        }
        cornerAvg /= cornerIndices.length;
        if (cornerAvg > 0.6) {
          for (let i = 0; i < copied.length; i += 1) {
            copied[i] = 1 - copied[i];
          }
        }

        masks.forEach((m) => m.close());
        result.close();
        return copied;
      }
      result.close();
    } catch {
      // Fall back cleanly if WASM inference throws
    }
  }

  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) return new Float32Array(w * h).fill(1);
  return computeBorderFallbackMask(ctx.getImageData(0, 0, w, h));
}

/**
 * Enhances old/blurry/faded portrait photos using bilateral-style edge-preserving
 * denoise, auto fade & color-cast stretch, and unsharp mask detail sharpening.
 */
export function enhancePortraitImageData(
  input: ImageData,
  opts: StudioEnhanceOptions
): ImageData {
  const { width, height, data } = input;
  const out = new Uint8ClampedArray(data);

  // 1. Edge-preserving 3x3 Bilateral-like Denoise (cleans old scan grain & dust)
  const denoiseAmt = opts.restoreOldPhoto ? Math.max(35, opts.denoiseStrength) : opts.denoiseStrength;
  if (denoiseAmt > 5) {
    const blend = Math.min(0.88, denoiseAmt / 105);
    const rangeSigma = 22 + denoiseAmt * 0.35;
    const invTwoSigma2 = 1 / (2 * rangeSigma * rangeSigma);
    const srcCopy = new Uint8ClampedArray(out);

    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const cIdx = (y * width + x) * 4;
        const cR = srcCopy[cIdx];
        const cG = srcCopy[cIdx + 1];
        const cB = srcCopy[cIdx + 2];

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let wSum = 0;

        for (let ky = -1; ky <= 1; ky += 1) {
          for (let kx = -1; kx <= 1; kx += 1) {
            const nIdx = ((y + ky) * width + (x + kx)) * 4;
            const nR = srcCopy[nIdx];
            const nG = srcCopy[nIdx + 1];
            const nB = srcCopy[nIdx + 2];
            const diff2 = (nR - cR) * (nR - cR) + (nG - cG) * (nG - cG) + (nB - cB) * (nB - cB);
            const spatial = ky === 0 && kx === 0 ? 1.5 : ky === 0 || kx === 0 ? 1.0 : 0.7;
            const weight = spatial * Math.exp(-diff2 * invTwoSigma2);
            sumR += nR * weight;
            sumG += nG * weight;
            sumB += nB * weight;
            wSum += weight;
          }
        }

        if (wSum > 0) {
          const smoothR = sumR / wSum;
          const smoothG = sumG / wSum;
          const smoothB = sumB / wSum;
          out[cIdx] = clampByte(cR * (1 - blend) + smoothR * blend);
          out[cIdx + 1] = clampByte(cG * (1 - blend) + smoothG * blend);
          out[cIdx + 2] = clampByte(cB * (1 - blend) + smoothB * blend);
        }
      }
    }
  }

  // 2. Old Photo Auto Tone & Fade Recovery (stretch 1.5%-98.5% dynamic range gently)
  if (opts.restoreOldPhoto) {
    const histR = new Uint32Array(256);
    const histG = new Uint32Array(256);
    const histB = new Uint32Array(256);
    const totalPixels = width * height;

    for (let i = 0; i < data.length; i += 4) {
      histR[out[i]] += 1;
      histG[out[i + 1]] += 1;
      histB[out[i + 2]] += 1;
    }

    const findPercentile = (hist: Uint32Array, pct: number): number => {
      const target = Math.floor(totalPixels * pct);
      let acc = 0;
      for (let v = 0; v < 256; v += 1) {
        acc += hist[v];
        if (acc >= target) return v;
      }
      return pct < 0.5 ? 0 : 255;
    };

    const loR = findPercentile(histR, 0.015);
    const hiR = Math.max(loR + 32, findPercentile(histR, 0.985));
    const loG = findPercentile(histG, 0.015);
    const hiG = Math.max(loG + 32, findPercentile(histG, 0.985));
    const loB = findPercentile(histB, 0.015);
    const hiB = Math.max(loB + 32, findPercentile(histB, 0.985));

    const stretchMix = 0.65; // Preserve natural skin warmth while removing haze/yellowing
    for (let i = 0; i < out.length; i += 4) {
      const stR = ((out[i] - loR) * 255) / (hiR - loR);
      const stG = ((out[i + 1] - loG) * 255) / (hiG - loG);
      const stB = ((out[i + 2] - loB) * 255) / (hiB - loB);

      // Gentle shadow lift + vibrant clarity
      const rMix = out[i] * (1 - stretchMix) + clampByte(stR) * stretchMix;
      const gMix = out[i + 1] * (1 - stretchMix) + clampByte(stG) * stretchMix;
      const bMix = out[i + 2] * (1 - stretchMix) + clampByte(stB) * stretchMix;

      out[i] = clampByte(rMix);
      out[i + 1] = clampByte(gMix);
      out[i + 2] = clampByte(bMix);
    }
  }

  // 3. Unsharp Mask Detail Sharpening (makes eyes, hair, and facial contours sharp)
  const sharpAmt = opts.restoreOldPhoto
    ? Math.max(45, opts.sharpnessStrength)
    : opts.sharpnessStrength;
  if (sharpAmt > 4) {
    const amount = (sharpAmt / 100) * 1.15;
    const baseCopy = new Uint8ClampedArray(out);

    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const idx = (y * width + x) * 4;
        for (let c = 0; c < 3; c += 1) {
          const center = baseCopy[idx + c];
          const avg =
            (baseCopy[((y - 1) * width + x) * 4 + c] +
              baseCopy[((y + 1) * width + x) * 4 + c] +
              baseCopy[(y * width + (x - 1)) * 4 + c] +
              baseCopy[(y * width + (x + 1)) * 4 + c] +
              baseCopy[((y - 1) * width + (x - 1)) * 4 + c] * 0.5 +
              baseCopy[((y - 1) * width + (x + 1)) * 4 + c] * 0.5 +
              baseCopy[((y + 1) * width + (x - 1)) * 4 + c] * 0.5 +
              baseCopy[((y + 1) * width + (x + 1)) * 4 + c] * 0.5) /
            6;
          const detail = center - avg;
          out[idx + c] = clampByte(center + detail * amount);
        }
      }
    }
  }

  // 4. Brightness, Contrast & Optional B&W Studio Grade
  const brightOffset = opts.brightness * 1.4;
  const contrastFactor = (259 * (opts.contrast * 1.6 + 255)) / (255 * (259 - opts.contrast * 1.6));

  for (let i = 0; i < out.length; i += 4) {
    let r = contrastFactor * (out[i] + brightOffset - 128) + 128;
    let g = contrastFactor * (out[i + 1] + brightOffset - 128) + 128;
    let b = contrastFactor * (out[i + 2] + brightOffset - 128) + 128;

    if (opts.blackAndWhite) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      r = luma;
      g = luma;
      b = luma;
    }

    out[i] = clampByte(r);
    out[i + 1] = clampByte(g);
    out[i + 2] = clampByte(b);
  }

  return new ImageData(out, width, height);
}

/**
 * Renders a passport-sized portrait (413x531 @ 300 DPI) onto a canvas with
 * background replacement, old-photo clarity restoration, pan/zoom crop, and optional watermark.
 */
export function renderSinglePassportCanvas(
  sourceImg: HTMLImageElement,
  alphaMask: Float32Array | null,
  maskWidth: number,
  maskHeight: number,
  options: StudioRenderOptions,
  targetW = PASSPORT_WIDTH,
  targetH = PASSPORT_HEIGHT
): HTMLCanvasElement {
  // First draw source onto working buffer at source resolution (capped at 1100px for instant UI speed)
  const maxWorkEdge = 1100;
  const scaleDown = Math.min(1, maxWorkEdge / Math.max(sourceImg.naturalWidth, sourceImg.naturalHeight));
  const workW = Math.max(1, Math.round(sourceImg.naturalWidth * scaleDown));
  const workH = Math.max(1, Math.round(sourceImg.naturalHeight * scaleDown));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const workCtx = workCanvas.getContext('2d')!;
  workCtx.drawImage(sourceImg, 0, 0, workW, workH);

  const rawData = workCtx.getImageData(0, 0, workW, workH);
  const enhanced = enhancePortraitImageData(rawData, options.enhance);

  // Apply background replacement directly onto enhanced work buffer if background preset !== 'original'
  if (options.bgPreset !== 'original' && alphaMask && maskWidth > 0 && maskHeight > 0) {
    const presetObj = BACKGROUND_PRESETS.find((b) => b.id === options.bgPreset);
    const hex = options.customBgColor || presetObj?.color || '#FFFFFF';
    const cleanHex = hex.replace('#', '');
    const bgR = parseInt(cleanHex.slice(0, 2) || 'FF', 16);
    const bgG = parseInt(cleanHex.slice(2, 4) || 'FF', 16);
    const bgB = parseInt(cleanHex.slice(4, 6) || 'FF', 16);

    const thresh = options.maskThreshold;
    const edgeSpan = Math.max(0.06, 0.08 + options.featherRadius * 0.07);
    const px = enhanced.data;

    for (let y = 0; y < workH; y += 1) {
      const my = Math.min(maskHeight - 1, Math.floor((y * maskHeight) / workH));
      for (let x = 0; x < workW; x += 1) {
        const mx = Math.min(maskWidth - 1, Math.floor((x * maskWidth) / workW));
        const conf = alphaMask[my * maskWidth + mx];
        const alpha = Math.min(1, Math.max(0, (conf - (thresh - edgeSpan)) / (edgeSpan * 2)));
        const idx = (y * workW + x) * 4;
        px[idx] = clampByte(px[idx] * alpha + bgR * (1 - alpha));
        px[idx + 1] = clampByte(px[idx + 1] * alpha + bgG * (1 - alpha));
        px[idx + 2] = clampByte(px[idx + 2] * alpha + bgB * (1 - alpha));
      }
    }
  }

  workCtx.putImageData(enhanced, 0, 0);

  // Now compose exact 35x45mm Passport frame with user Pan & Zoom
  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const outCtx = outCanvas.getContext('2d')!;

  const presetObj = BACKGROUND_PRESETS.find((b) => b.id === options.bgPreset);
  const bgFill =
    options.bgPreset === 'original'
      ? '#FFFFFF'
      : options.customBgColor || presetObj?.color || '#FFFFFF';
  outCtx.fillStyle = bgFill;
  outCtx.fillRect(0, 0, targetW, targetH);

  // Cover-fit calculation
  const coverScale = Math.max(targetW / workW, targetH / workH) * options.zoom;
  const drawW = workW * coverScale;
  const drawH = workH * coverScale;
  const maxShiftX = Math.max(targetW * 0.45, Math.abs(drawW - targetW) * 0.65);
  const maxShiftY = Math.max(targetH * 0.45, Math.abs(drawH - targetH) * 0.65);

  const drawX = (targetW - drawW) / 2 + options.panX * maxShiftX;
  const drawY = (targetH - drawH) / 2 + options.panY * maxShiftY;

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(workCanvas, drawX, drawY, drawW, drawH);

  if (options.addPhotoBorder) {
    outCtx.strokeStyle = '#334155';
    outCtx.lineWidth = Math.max(2, Math.round(targetW * 0.006));
    outCtx.strokeRect(1, 1, targetW - 2, targetH - 2);
  }

  if (options.watermarked) {
    drawDiagonalWatermark(outCtx, targetW, targetH);
  }

  return outCanvas;
}

function drawDiagonalWatermark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): void {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = Math.max(18, Math.round(w * 0.065));
  ctx.font = `700 ${fontSize}px sans-serif`;
  ctx.fillStyle = 'rgba(10, 30, 61, 0.28)';
  ctx.fillText('DHANYA ENTERPRISES PREVIEW', 0, -fontSize * 0.8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillText('DHANYA ENTERPRISES PREVIEW', 2, -fontSize * 0.8 + 2);
  ctx.fillStyle = 'rgba(10, 30, 61, 0.25)';
  ctx.fillText('PAY VIA PAYTM FOR HD', 0, fontSize * 0.9);
  ctx.restore();
}

/**
 * Generates printable 4x6 inch or A4 multi-copy passport photo sheets at 300 DPI.
 */
export function renderPrintSheetCanvas(
  singlePassportCanvas: HTMLCanvasElement,
  layout: SheetLayoutId,
  watermarked: boolean
): HTMLCanvasElement {
  if (layout === 'single') {
    return singlePassportCanvas;
  }

  const sheetCanvas = document.createElement('canvas');
  const ctx = sheetCanvas.getContext('2d')!;

  if (layout === '4x6-6' || layout === '4x6-8') {
    // 4x6 inches @ 300 DPI landscape: 1800 x 1200 px
    sheetCanvas.width = 1800;
    sheetCanvas.height = 1200;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);

    const cols = layout === '4x6-8' ? 4 : 3;
    const rows = 2;
    const photoW = 400; // fits cleanly with cut spacing on 4x6
    const photoH = Math.round((photoW * PASSPORT_HEIGHT) / PASSPORT_WIDTH); // ~514px
    const gapX = Math.floor((sheetCanvas.width - cols * photoW) / (cols + 1));
    const gapY = Math.floor((sheetCanvas.height - rows * photoH - 36) / (rows + 1));

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = gapX + c * (photoW + gapX);
        const y = gapY + r * (photoH + gapY);
        ctx.drawImage(singlePassportCanvas, x, y, photoW, photoH);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, photoW, photoH);
      }
    }

    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `Dhanya Enterprises Studio · 4x6 Print (${cols * rows} Passport Copies)`,
      sheetCanvas.width / 2,
      sheetCanvas.height - 14
    );
  } else {
    // A4 @ 300 DPI portrait: 2480 x 3508 px
    sheetCanvas.width = 2480;
    sheetCanvas.height = 3508;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);

    const cols = layout === 'a4-30' ? 5 : 4;
    const rows = layout === 'a4-12' ? 3 : 6;
    const photoW = PASSPORT_WIDTH; // exact 35mm @ 300 DPI
    const photoH = PASSPORT_HEIGHT; // exact 45mm @ 300 DPI
    const gapX = Math.floor((sheetCanvas.width - cols * photoW) / (cols + 1));
    const gapY = Math.min(80, Math.floor((sheetCanvas.height - 140 - rows * photoH) / (rows + 1)));
    const startY = 80;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = gapX + c * (photoW + gapX);
        const y = startY + r * (photoH + gapY);
        ctx.drawImage(singlePassportCanvas, x, y, photoW, photoH);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, photoW, photoH);
      }
    }

    ctx.fillStyle = '#475569';
    ctx.font = '700 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `Dhanya Enterprises Photo Studio · A4 Sheet (${cols * rows} Copies · 35x45mm)`,
      sheetCanvas.width / 2,
      sheetCanvas.height - 46
    );
  }

  if (watermarked) {
    drawDiagonalWatermark(ctx, sheetCanvas.width, sheetCanvas.height);
  }

  return sheetCanvas;
}
