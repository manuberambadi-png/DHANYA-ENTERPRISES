import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Film,
  Loader2,
  Mic,
  Play,
  Square,
  Upload,
  Video,
  Volume2,
} from 'lucide-react';
import {
  COPY,
  FEATURED_NOTICES,
  LANDLINE_DISPLAY,
  Language,
  MOBILE_DISPLAY,
  WEBSITE_DISPLAY,
} from '../data/servicesData';

type VideoMode = 'promo' | 'upload';
type VideoFormat = 'reels' | 'youtube' | 'square';
type PromoPresetId =
  | 'all-services'
  | 'beat-forester'
  | 'ration-ekyc'
  | 'land-bhoomi'
  | 'pan-passport'
  | 'insurance-travel';
type VoiceChoice = 'Kore' | 'Puck' | 'Charon' | 'Zephyr';

interface VideoSlide {
  badge: string;
  headline: string;
  subline?: string;
  deadline?: string;
  points: string[];
  accentColor: string;
  imageSrc?: string;
}

interface ServiceVideoStudioProps {
  lang: Language;
  adminToken: string;
}

const VIDEO_DIMENSIONS: Record<
  VideoFormat,
  { width: number; height: number; labelKn: string; labelEn: string }
> = {
  reels: {
    width: 1080,
    height: 1920,
    labelKn: 'Full HD Reels / Shorts / Status (1080×1920)',
    labelEn: 'Full HD Reels / Shorts / Status (1080×1920)',
  },
  youtube: {
    width: 1920,
    height: 1080,
    labelKn: 'Full HD YouTube / Facebook (1920×1080)',
    labelEn: 'Full HD YouTube / Facebook (1920×1080)',
  },
  square: {
    width: 1080,
    height: 1080,
    labelKn: 'Full HD Feed Square (1080×1080)',
    labelEn: 'Full HD Feed Square (1080×1080)',
  },
};

const DEFAULT_VIDEO_DURATION_MS = 30_000;

function getDefaultKannadaScript(preset: PromoPresetId): string {
  switch (preset) {
    case 'beat-forester':
      return 'ನಮಸ್ಕಾರ! ಗುಂಡ್ಲುಪೇಟೆಯ ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್‌ನಿಂದ ಪ್ರಮುಖ ಉದ್ಯೋಗ ಮಾಹಿತಿ. ಕರ್ನಾಟಕ ಪರೀಕ್ಷಾ ಪ್ರಾಧಿಕಾರ, ಕೆ.ಇ.ಎ ಮೂಲಕ ಗಸ್ತು ಅರಣ್ಯ ಪಾಲಕರ ನೇಮಕಾತಿ ಅರ್ಜಿ ಆರಂಭವಾಗಿದೆ. ಒಟ್ಟು ನಾನೂರ ಐವತ್ತು ಹುದ್ದೆಗಳು, ವಿದ್ಯಾರ್ಹತೆ ದ್ವಿತೀಯ ಪಿಯುಸಿ. ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಕೊನೆಯ ದಿನಾಂಕ ಡಿಸೆಂಬರ್ ಇಪ್ಪತ್ತೆರಡು, ಎರಡು ಸಾವಿರದ ಇಪ್ಪತ್ತಾರು. ಇಂದೇ ನಿಮ್ಮ ದಾಖಲೆಗಳೊಂದಿಗೆ ಭೇಟಿ ನೀಡಿ: ಕೆ.ಎಸ್.ಆರ್.ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ. ವೆಬ್‌ಸೈಟ್: dhanyaenterprises.co.in, ವಾಟ್ಸಾಪ್: ಎಂಟು ಒಂಬತ್ತು ಏಳು ಒಂದು ಆರು ಒಂಬತ್ತು ಒಂದು ಎರಡು ಎರಡು ಸೊನ್ನೆ!';
    case 'ration-ekyc':
      return 'ನಮಸ್ಕಾರ! ಪಡಿತರ ಚೀಟಿದಾರರಿಗೆ ಮುಖ್ಯ ಸೂಚನೆ. ಆಹಾರ ಇಲಾಖೆಯ ನಿಯಮದಂತೆ ಬಿ.ಪಿ.ಎಲ್, ಎ.ಪಿ.ಎಲ್ ಮತ್ತು ಅಂತ್ಯೋದಯ ರೇಷನ್ ಕಾರ್ಡ್ ಹೊಂದಿರುವ ಎಲ್ಲಾ ಕುಟುಂಬ ಸದಸ್ಯರ ಆಧಾರ್ ಬಯೋಮೆಟ್ರಿಕ್ ಇ-ಕೆ.ವೈ.ಸಿ ಕಡ್ಡಾಯವಾಗಿದೆ. ಕೊನೆಯ ದಿನಾಂಕ ಡಿಸೆಂಬರ್ ಮೂವತ್ತೊಂದು, ಎರಡು ಸಾವಿರದ ಇಪ್ಪತ್ತಾರು. ನಿಮ್ಮ ರೇಷನ್ ಕಾರ್ಡ್, ಆಧಾರ್ ಕಾರ್ಡ್ ಮತ್ತು ಮೊಬೈಲ್ ನಂಬರ್‌ನೊಂದಿಗೆ ಇಂದೇ ಭೇಟಿ ನೀಡಿ: ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್, ಕೆ.ಎಸ್.ಆರ್.ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ. ವಾಟ್ಸಾಪ್: ಎಂಟು ಒಂಬತ್ತು ಏಳು ಒಂದು ಆರು ಒಂಬತ್ತು ಒಂದು ಎರಡು ಎರಡು ಸೊನ್ನೆ!';
    case 'land-bhoomi':
      return 'ನಮಸ್ಕಾರ! ಗುಂಡ್ಲುಪೇಟೆಯ ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್‌ನಲ್ಲಿ ಈಗ ಭೂಮಿ ಪಹಣಿ ಆರ್.ಟಿ.ಸಿ, ಮ್ಯುಟೇಶನ್ ರಿಜಿಸ್ಟರ್ ಎಂ.ಆರ್ ಮತ್ತು ಕಾವೇರಿ ಎರಡು ಪಾಯಿಂಟ್ ಸೊನ್ನೆ ಇ.ಸಿ ಪ್ರಮಾಣ ಪತ್ರಗಳು ಕೇವಲ ಐದು ನಿಮಿಷಗಳಲ್ಲಿ ಡಿಜಿಟಲ್ ಸಹಿಯೊಂದಿಗೆ ಲಭ್ಯ. ಬ್ಯಾಂಕ್ ಸಾಲ, ಪಿ.ಎಂ ಕಿಸಾನ್ ಮತ್ತು ಜಮೀನು ನೋಂದಣಿಗೆ ಅಧಿಕೃತ ಪ್ರತಿಗಳಿಗಾಗಿ ಇಂದೇ ಭೇಟಿ ನೀಡಿ: ಕೆ.ಎಸ್.ಆರ್.ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ. ವೆಬ್‌ಸೈಟ್: dhanyaenterprises.co.in, ವಾಟ್ಸಾಪ್: ಎಂಟು ಒಂಬತ್ತು ಏಳು ಒಂದು ಆರು ಒಂಬತ್ತು ಒಂದು ಎರಡು ಎರಡು ಸೊನ್ನೆ!';
    case 'pan-passport':
      return 'ನಮಸ್ಕಾರ! ಹೊಸ ಪ್ಯಾನ್ ಕಾರ್ಡ್, ತಿದ್ದುಪಡಿ, ಕಳೆದುಹೋದ ಪ್ಯಾನ್ ಪಿ.ಡಿ.ಎಫ್ ಮತ್ತು ಪಾಸ್‌ಪೋರ್ಟ್ ಸೇವೆಗಳಿಗಾಗಿ ಗುಂಡ್ಲುಪೇಟೆಯ ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್‌ಗೆ ಭೇಟಿ ನೀಡಿ. ಆಧಾರ್ ಪ್ಯಾನ್ ಲಿಂಕ್, ವೋಟರ್ ಐಡಿ ಪ್ರಿಂಟ್ ಮತ್ತು ಪೊಲೀಸ್ ವೆರಿಫಿಕೇಶನ್ ಅರ್ಜಿಗಳೂ ತ್ವರಿತವಾಗಿ ಲಭ್ಯ. ನಮ್ಮ ಕಚೇರಿ: ಕೆ.ಎಸ್.ಆರ್.ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ. ವೆಬ್‌ಸೈಟ್: dhanyaenterprises.co.in, ವಾಟ್ಸಾಪ್: ಎಂಟು ಒಂಬತ್ತು ಏಳು ಒಂದು ಆರು ಒಂಬತ್ತು ಒಂದು ಎರಡು ಎರಡು ಸೊನ್ನೆ!';
    case 'insurance-travel':
      return 'ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಸುರಕ್ಷತೆ ಮತ್ತು ಸುಗಮ ಪ್ರಯಾಣಕ್ಕೆ ಗುಂಡ್ಲುಪೇಟೆಯ ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ ಈಗ ಒಂದೇ ವಿಶ್ವಾಸಾರ್ಹ ಕೇಂದ್ರ. ನಮ್ಮಲ್ಲಿ ಬೈಕ್, ಕಾರ್, ವಾಣಿಜ್ಯ ವಾಹನ, ಅಂಗಡಿ, ಮನೆ ಮತ್ತು ಬೆಂಕಿ ವಿಮೆ ಸೇರಿದಂತೆ ಎಲ್ಲಾ ಸಾಮಾನ್ಯ ವಿಮೆಗಳು ಲಭ್ಯ. ಕುಟುಂಬಕ್ಕಾಗಿ ಕ್ಯಾಶ್‌ಲೆಸ್ ಆರೋಗ್ಯ ವಿಮೆ ಮತ್ತು ಹಿರಿಯ ನಾಗರಿಕರ ಪ್ಲಾನ್‌ಗಳು ತಕ್ಷಣ ಸಿಗುತ್ತವೆ. ಜೊತೆಗೆ ರೈಲು ತತ್ಕಾಲ್, ವಿಮಾನ, ಬಸ್ ಟಿಕೆಟ್, ಹೋಟೆಲ್ ರೂಮ್, ಕ್ಯಾಬ್ ಬುಕಿಂಗ್ ಮತ್ತು ವೀಸಾ ಸೇವೆಗಳೂ ಇಲ್ಲಿವೆ. ಇಂದೇ ಭೇಟಿ ನೀಡಿ: ಕೆ.ಎಸ್.ಆರ್.ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ. ವೆಬ್‌ಸೈಟ್: dhanyaenterprises.co.in, ವಾಟ್ಸಾಪ್: ಎಂಟು ಒಂಬತ್ತು ಏಳು ಒಂದು ಆರು ಒಂಬತ್ತು ಒಂದು ಎರಡು ಎರಡು ಸೊನ್ನೆ!';
    case 'all-services':
    default:
      return 'ನಮಸ್ಕಾರ! ಗುಂಡ್ಲುಪೇಟೆಯ ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ ಅಧಿಕೃತ ನಾಗರಿಕ ಸೇವಾ ಕೇಂದ್ರಕ್ಕೆ ಸ್ವಾಗತ. ಕೆ.ಇ.ಎ ಗಸ್ತು ಅರಣ್ಯ ಪಾಲಕರ ನೇಮಕಾತಿ ಅರ್ಜಿ ಆರಂಭವಾಗಿದೆ, ಕೊನೆಯ ದಿನಾಂಕ ಡಿಸೆಂಬರ್ ಇಪ್ಪತ್ತೆರಡು. ರೇಷನ್ ಕಾರ್ಡ್ ಇ-ಕೆ.ವೈ.ಸಿ ಮತ್ತು ತಿದ್ದುಪಡಿ ಸೇವೆ ಡಿಸೆಂಬರ್ ಮೂವತ್ತೊಂದರೊಳಗೆ ಪೂರ್ಣಗೊಳಿಸಿ. ಭೂಮಿ ಪಹಣಿ ಆರ್.ಟಿ.ಸಿ, ಎಂ.ಆರ್, ಇ.ಸಿ, ಜನನ ಮತ್ತು ಮರಣ ಪ್ರಮಾಣ ಪತ್ರಗಳು ತಕ್ಷಣ ಲಭ್ಯ. ಪ್ಯಾನ್ ಕಾರ್ಡ್, ವೋಟರ್ ಐಡಿ, ಪಾಸ್‌ಪೋರ್ಟ್, ಬ್ಯಾಂಕಿಂಗ್ ನಗದು ಡ್ರಾ ಮತ್ತು ವಿಮೆ ಸೇವೆಗಳೂ ಇಲ್ಲಿವೆ. ಇಂದೇ ಭೇಟಿ ನೀಡಿ: ಕೆ.ಎಸ್.ಆರ್.ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ. ವೆಬ್‌ಸೈಟ್: dhanyaenterprises.co.in, ವಾಟ್ಸಾಪ್: ಎಂಟು ಒಂಬತ್ತು ಏಳು ಒಂದು ಆರು ಒಂಬತ್ತು ಒಂದು ಎರಡು ಎರಡು ಸೊನ್ನೆ!';
  }
}

function pickSupportedRecorderMime(): { mimeType: string; ext: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', ext: 'webm' };
  }
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      if (lines.length >= maxLines) {
        lines[lines.length - 1] = `${lines[lines.length - 1].replace(/\s*\S*$/, '')}…`;
        return lines;
      }
      current = words[i];
    }
  }
  if (lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function buildPresetSlides(preset: PromoPresetId, lang: Language): VideoSlide[] {
  const isKn = lang === 'kn';
  const beatNotice = FEATURED_NOTICES.find((n) => n.id === 'beat-forester-2026');
  const rationNotice = FEATURED_NOTICES.find((n) => n.id === 'ration-ekyc-2026');
  const panNotice = FEATURED_NOTICES.find((n) => n.id === 'pan-pdf-poster');

  const introSlide: VideoSlide = {
    badge: isKn ? 'ಅಧಿಕೃತ ನಾಗರಿಕ ಸೇವಾ ಕೇಂದ್ರ' : 'Official Citizen e-Seva Center',
    headline: isKn
      ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ — ಗುಂಡ್ಲುಪೇಟೆ'
      : 'DHANYA ENTERPRISES — Gundlupet',
    subline: isKn
      ? 'ಎಲ್ಲಾ ಸರ್ಕಾರಿ ಆನ್‌ಲೈನ್ ಅರ್ಜಿಗಳು, ಪ್ರಮಾಣ ಪತ್ರಗಳು, ಭೂಮಿ ದಾಖಲೆಗಳು ಮತ್ತು ಬ್ಯಾಂಕಿಂಗ್ ಸೇವೆಗಳು ಒಂದೇ ಸೂರಿನಡಿ!'
      : 'All Government Online Applications, Certificates, Land Records & Banking Services Under One Roof!',
    points: isKn
      ? [
          'ವೇಗದ • ವಿಶ್ವಾಸಾರ್ಹ • ಅಧಿಕೃತ e-Seva ಸೇವೆ',
          'ವಾಟ್ಸಾಪ್‌ನಲ್ಲೇ ದಾಖಲೆ ಕಳುಹಿಸಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು',
          'Paytm QR ಪಾವತಿ ಹಾಗೂ ತಕ್ಷಣದ ಪ್ರಿಂಟ್ ಸೌಲಭ್ಯ',
        ]
      : [
          'Fast • Trusted • Official Citizen e-Seva Center',
          'Send documents on WhatsApp for quick online filing',
          'Instant printing & secure digital certificate delivery',
        ],
    accentColor: '#F59E0B',
  };

  const outroSlide: VideoSlide = {
    badge: isKn ? 'ಇಂದೇ ಭೇಟಿ ನೀಡಿ / ಸಂಪರ್ಕಿಸಿ' : 'Visit or Contact Us Today',
    headline: isKn
      ? 'ಎಲ್ಲಾ ಆನ್‌ಲೈನ್ ಸೇವೆಗಳಿಗೆ ಒಂದೇ ವಿಳಾಸ'
      : 'Your Trusted Partner for Online Services',
    subline: isKn ? COPY.kn.centerAddress : COPY.en.centerAddress,
    points: [
      `🌐 ${WEBSITE_DISPLAY}`,
      `💬 WhatsApp: ${MOBILE_DISPLAY}  |  ☎ ${LANDLINE_DISPLAY}`,
      'Instagram: @dhanya__enterprises  •  YouTube: @DHANYAENTERPRISES-h1c',
    ],
    accentColor: '#10B981',
  };

  if (preset === 'beat-forester') {
    return [
      introSlide,
      {
        badge: 'KEA RECRUITMENT 2026',
        headline: isKn
          ? 'ಗಸ್ತು ಅರಣ್ಯ ಪಾಲಕರು (Beat Foresters) ನೇಮಕಾತಿ 2026'
          : 'KEA Direct Recruitment — Beat Foresters (RPC & KK)',
        deadline: isKn
          ? 'ಕೊನೆಯ ದಿನಾಂಕ: 22 ಡಿಸೆಂಬರ್ 2026 (22/12/2026)'
          : 'Last Date: 22 December 2026 (22/12/2026)',
        subline: beatNotice
          ? isKn
            ? beatNotice.descKn
            : beatNotice.descEn
          : undefined,
        points: isKn
          ? [
              'ಒಟ್ಟು 450 ಹುದ್ದೆಗಳು — RPC: 355 | KK: 95',
              'ವಿದ್ಯಾರ್ಹತೆ: ದ್ವಿತೀಯ ಪಿಯುಸಿ (2nd PUC / 12th Pass)',
              'ಶುಲ್ಕ ಪಾವತಿ ಕೊನೆಯ ದಿನ: 23/12/2026',
              'SSLC/PUC ಅಂಕಪಟ್ಟಿ, ಆಧಾರ್, ಫೋಟೋ & ಸಹಿ ತನ್ನಿ',
            ]
          : [
              'Total 450 Vacancies — RPC: 355 | KK: 95',
              'Qualification: 2nd PUC / Class 12 Pass',
              'Fee Payment Last Date: 23/12/2026',
              'Bring SSLC/PUC marks cards, Aadhaar, photo & sign',
            ],
        accentColor: '#10B981',
      },
      outroSlide,
    ];
  }

  if (preset === 'ration-ekyc') {
    return [
      introSlide,
      {
        badge: isKn ? 'ಆಹಾರ ಇಲಾಖೆ (Ahara)' : 'Karnataka Food Dept (Ahara)',
        headline: isKn
          ? 'ಪಡಿತರ ಚೀಟಿ (Ration Card) e-KYC & ತಿದ್ದುಪಡಿ'
          : 'Ration Card e-KYC Update & Member Add',
        deadline: isKn
          ? 'ವಿಸ್ತರಿಸಲಾಗಿದೆ: 15 ಜನವರಿ 2027 (15/01/2027)'
          : 'Extended Date: 15 January 2027 (15/01/2027)',
        subline: rationNotice
          ? isKn
            ? rationNotice.descKn
            : rationNotice.descEn
          : undefined,
        points: isKn
          ? [
              'BPL / APL / AAY ಎಲ್ಲಾ ಸದಸ್ಯರ ಬಯೋಮೆಟ್ರಿಕ್ e-KYC',
              'ಹೊಸ ಸದಸ್ಯರ ಸೇರ್ಪಡೆ (Member Add) & ತಿದ್ದುಪಡಿ',
              'ಪಡಿತರ ಧಾನ್ಯ & ಗೃಹಲಕ್ಷ್ಮಿ ಯೋಜನೆ ನಿಲ್ಲದಂತೆ ಅಪ್‌ಡೇಟ್ ಮಾಡಿ',
              'ರೇಷನ್ ಕಾರ್ಡ್, ಆಧಾರ್ ಕಾರ್ಡ್ & OTP ಮೊಬೈಲ್ ತನ್ನಿ',
            ]
          : [
              'Biometric Aadhaar e-KYC for BPL / APL / AAY families',
              'New member addition & name/address correction',
              'Keep monthly ration & welfare schemes active',
              'Bring Ration Card, Aadhaar cards & OTP mobile',
            ],
        accentColor: '#F59E0B',
      },
      outroSlide,
    ];
  }

  if (preset === 'land-bhoomi') {
    return [
      introSlide,
      {
        badge: isKn ? 'ಭೂಮಿ & ಕಾವೇರಿ 2.0' : 'Karnataka Bhoomi & Kaveri 2.0',
        headline: isKn
          ? 'ಪಹಣಿ (RTC), ಮ್ಯುಟೇಶನ್ (MR) & EC ಪ್ರತಿಗಳು'
          : 'Bhoomi RTC (Pahani), MR Extract & EC Copies',
        points: isKn
          ? [
              'ಡಿಜಿಟಲ್ ಸಹಿ (e-Sign) ಒರಿಜಿನಲ್ ಪಹಣಿ ಕೇವಲ 5 ನಿಮಿಷಗಳಲ್ಲಿ',
              'ಪೌತಿ ಖಾತೆ, ಕ್ರಯಪತ್ರ & ವಿಭಾಗ ಪತ್ರಕ್ಕೆ MR ಪ್ರತಿ',
              'ಕಾವೇರಿ 2.0 ಅಧಿಕೃತ ಋಣಭಾರ ಪ್ರಮಾಣ ಪತ್ರ (EC Form 15/16)',
              'ಬ್ಯಾಂಕ್ ಬೆಳೆ ಸಾಲ, PM-KISAN & ನೋಂದಣಿಗೆ ಮಾನ್ಯ',
            ]
          : [
              'Digitally signed RTC / Pahani copies in 5 minutes',
              'Mutation Register (MR) extracts for Khata & loans',
              'Official Kaveri 2.0 Encumbrance Certificate (EC)',
              'Valid for crop loans, PM-KISAN & property registration',
            ],
        accentColor: '#38BDF8',
        imageSrc: '/assets/aistudio/EC_89b1132f.jpeg',
      },
      outroSlide,
    ];
  }

  if (preset === 'pan-passport') {
    return [
      introSlide,
      {
        badge: isKn ? 'ಪ್ಯಾನ್ & ಪಾಸ್‌ಪೋರ್ಟ್ ಸೇವೆ' : 'PAN Card & Passport Services',
        headline: isKn
          ? 'ಹೊಸ PAN, ತಿದ್ದುಪಡಿ, PDF & ಪಾಸ್‌ಪೋರ್ಟ್ ಅರ್ಜಿ'
          : 'New PAN, Correction, Lost PDF & Passport',
        subline: panNotice ? (isKn ? panNotice.descKn : panNotice.descEn) : undefined,
        points: isKn
          ? [
              'ಕಳೆದುಹೋದ PAN ಕಾರ್ಡ್‌ಗೆ ವಾಟ್ಸಾಪ್‌ನಲ್ಲೇ PDF ಲಭ್ಯ',
              'ಹೊಸ PAN ಅರ್ಜಿ, ಹೆಸರು/ಜನ್ಮ ದಿನಾಂಕ ತಿದ್ದುಪಡಿ',
              'ಆಧಾರ್–ಪ್ಯಾನ್ ಲಿಂಕ್ & PAN ನಂಬರ್ ಪತ್ತೆ ಸೇವೆ',
              'ಹೊಸ ಪಾಸ್‌ಪೋರ್ಟ್, ನವೀಕರಣ & ಪೊಲೀಸ್ ವೆರಿಫಿಕೇಶನ್',
            ]
          : [
              'Retrieve lost PAN Card PDF directly on WhatsApp',
              'New PAN application, name & DOB correction',
              'Aadhaar–PAN link & PAN number lookup service',
              'Fresh Passport, renewal & PCC online filing',
            ],
        accentColor: '#EA580C',
        imageSrc: panNotice?.imageSrc,
      },
      outroSlide,
    ];
  }

  if (preset === 'insurance-travel') {
    return [
      introSlide,
      {
        badge: isKn ? 'ವಿಮೆ & ಟ್ರಾವೆಲ್ಸ್ ವಿಶೇಷ ಜಾಹೀರಾತು' : 'Insurance & Travels Ad',
        headline: isKn
          ? 'ಸಾಮಾನ್ಯ ವಿಮೆ & ಆರೋಗ್ಯ ವಿಮೆ'
          : 'General Insurance & Health Insurance',
        points: isKn
          ? [
              'ಬೈಕ್, ಕಾರ್, ವಾಣಿಜ್ಯ ವಾಹನ, ಅಂಗಡಿ, ಮನೆ & ಬೆಂಕಿ ವಿಮೆ',
              'ವೈಯಕ್ತಿಕ & ಫ್ಯಾಮಿಲಿ ಫ್ಲೋಟರ್ ಆರೋಗ್ಯ ವಿಮೆ (Cashless)',
              'ಹಿರಿಯ ನಾಗರಿಕರ ಮೆಡಿಕ್ಲೈಮ್ & ಹಳೆಯ ಪಾಲಿಸಿ ನವೀಕರಣ',
              'ಪ್ರಯಾಣ & ವೈಯಕ್ತಿಕ ಅಪಘಾತ ವಿಮೆ ತ್ವರಿತ ಸೇವೆ',
            ]
          : [
              'Bike, Car, Commercial, Shop, Home & Fire Insurance',
              'Individual & Family Floater Cashless Health Insurance',
              'Senior Citizen Mediclaim & easy policy renewals',
              'Travel & Personal Accident cover with fast policy copy',
            ],
        accentColor: '#059669',
      },
      {
        badge: isKn ? 'ಟ್ರಾವೆಲ್ಸ್ ಟಿಕೆಟ್ ಬುಕಿಂಗ್' : 'Travels Ticket Booking',
        headline: isKn
          ? 'ರೈಲು, ವಿಮಾನ, ಬಸ್, ಹೋಟೆಲ್, ಕ್ಯಾಬ್ & ವೀಸಾ'
          : 'Train, Flight, Bus, Hotel, Cab & Visa',
        points: isKn
          ? [
              'IRCTC ರೈಲು (ಸಾಮಾನ್ಯ & ತತ್ಕಾಲ್) ಮತ್ತು ವಿಮಾನ ಟಿಕೆಟ್',
              'KSRTC, ವೋಲ್ವೋ & AC ಸ್ಲೀಪರ್ ಬಸ್ ಟಿಕೆಟ್ ಬುಕಿಂಗ್',
              'ಹೋಟೆಲ್ ರೂಮ್ & ಲೋಕಲ್ / ಔಟ್‌ಸ್ಟೇಷನ್ ಕ್ಯಾಬ್ ಬುಕಿಂಗ್',
              'UPI, ಕಾರ್ಡ್ & Paytm ಸ್ವೈಪ್ ಮಷಿನ್ ಸ್ವೀಕರಿಸಲಾಗುತ್ತದೆ',
            ]
          : [
              'IRCTC Regular & Tatkal Train and Flight Tickets',
              'KSRTC, Volvo & AC Sleeper Bus Ticket Booking',
              'Hotel Room, Local/Outstation Cab & Visa Services',
              'UPI, Cards & Paytm Swipe Machine accepted',
            ],
        accentColor: '#D97706',
      },
      outroSlide,
    ];
  }

  return [
    introSlide,
    {
      badge: isKn ? 'ತುರ್ತು ನೇಮಕಾತಿ 2026' : 'Urgent Govt Recruitment',
      headline: isKn
        ? 'KEA ಗಸ್ತು ಅರಣ್ಯ ಪಾಲಕರು (Beat Foresters) 2026'
        : 'KEA Beat Foresters (RPC & KK) 2026',
      deadline: isKn ? 'ಕೊನೆಯ ದಿನಾಂಕ: 22/12/2026' : 'Last Date: 22/12/2026',
      points: isKn
        ? [
            'ಒಟ್ಟು 450 ಹುದ್ದೆಗಳು (RPC: 355 | KK: 95)',
            'ವಿದ್ಯಾರ್ಹತೆ: 2nd PUC / 12th Pass',
            'ಶುಲ್ಕ ಪಾವತಿ ಕೊನೆಯ ದಿನ: 23/12/2026',
          ]
        : [
            '450 Vacancies (RPC: 355 | KK: 95)',
            'Qualification: 2nd PUC / 12th Pass',
            'Fee Payment Last Date: 23/12/2026',
          ],
      accentColor: '#10B981',
    },
    {
      badge: isKn ? 'ಆಹಾರ ಇಲಾಖೆ (Ahara)' : 'Food Dept (Ahara)',
      headline: isKn
        ? 'ಪಡಿತರ ಚೀಟಿ e-KYC & ಹೊಸ ಸದಸ್ಯರ ಸೇರ್ಪಡೆ'
        : 'Ration Card e-KYC & Corrections',
      deadline: isKn ? 'ವಿಸ್ತರಿಸಲಾಗಿದೆ: 15/01/2027' : 'Extended: 15/01/2027',
      points: isKn
        ? [
            'BPL / APL / AAY ಕುಟುಂಬ ಸದಸ್ಯರ ಬಯೋಮೆಟ್ರಿಕ್ e-KYC',
            'ಹೊಸ ಸದಸ್ಯರ ಸೇರ್ಪಡೆ, ಹೆಸರು/ವಿಳಾಸ ತಿದ್ದುಪಡಿ',
            'ರೇಷನ್ ಕಾರ್ಡ್, ಆಧಾರ್ & OTP ಮೊಬೈಲ್ ತಂದರೇ ಸಾಕು',
          ]
        : [
            'Biometric e-KYC for all BPL / APL / AAY members',
            'Member addition & name/address correction',
            'Bring Ration Card, Aadhaar & OTP mobile',
          ],
      accentColor: '#F59E0B',
    },
    {
      badge: isKn ? 'ಭೂಮಿ & ಪ್ರಮಾಣ ಪತ್ರ' : 'Land & Certificates',
      headline: isKn
        ? 'ಭೂಮಿ RTC ಪಹಣಿ, MR, EC & ಜನನ/ಮರಣ ಪತ್ರ'
        : 'RTC Pahani, MR, EC, Birth & Death Certs',
      points: isKn
        ? [
            'ಡಿಜಿಟಲ್ ಸಹಿ ಒರಿಜಿನಲ್ ಪಹಣಿ (RTC) & MR ಪ್ರತಿಗಳು',
            'ಕಾವೇರಿ 2.0 ಋಣಭಾರ ಪ್ರಮಾಣ ಪತ್ರ (EC)',
            'ಜಾತಿ, ಆದಾಯ, ವಾಸಸ್ಥಳ, ಜನನ & ಮರಣ ಪ್ರಮಾಣ ಪತ್ರ',
          ]
        : [
            'Digitally signed RTC (Pahani) & MR extracts',
            'Kaveri 2.0 Encumbrance Certificate (EC)',
            'Caste, Income, Birth & Death certificates',
          ],
      accentColor: '#38BDF8',
    },
    {
      badge: isKn ? 'ಪ್ಯಾನ್ • ಪಾಸ್‌ಪೋರ್ಟ್ • ಬ್ಯಾಂಕಿಂಗ್' : 'PAN • Passport • Banking',
      headline: isKn
        ? 'PAN ಕಾರ್ಡ್, ವೋಟರ್ ಐಡಿ, AEPS & ವಿಮೆ'
        : 'PAN, Voter ID, Passport, AEPS & Insurance',
      points: isKn
        ? [
            'ಹೊಸ PAN, ತಿದ್ದುಪಡಿ, PDF & ವೋಟರ್ ಐಡಿ ಪ್ರಿಂಟ್',
            'ಆಧಾರ್ ನಗದು ಡ್ರಾ (AEPS), ಹಣ ವರ್ಗಾವಣೆ & ಬಿಲ್ ಪಾವತಿ',
            'ವಾಹನ ವಿಮೆ, PM-KISAN, SSP ಸ್ಕಾಲರ್‌ಷಿಪ್ & EPFO',
          ]
        : [
            'New PAN, correction, PDF & Voter ID print',
            'Aadhaar cash withdrawal (AEPS) & bill payments',
            'Vehicle insurance, PM-KISAN, SSP & EPFO services',
          ],
      accentColor: '#EA580C',
    },
    outroSlide,
  ];
}

export function ServiceVideoStudio({ lang, adminToken }: ServiceVideoStudioProps) {
  const [mode, setMode] = useState<VideoMode>('promo');
  const [videoLang, setVideoLang] = useState<Language>(lang);
  const [format, setFormat] = useState<VideoFormat>('reels');
  const [preset, setPreset] = useState<PromoPresetId>('all-services');

  const [kannadaScript, setKannadaScript] = useState<string>(() =>
    getDefaultKannadaScript('all-services')
  );
  const [selectedVoice, setSelectedVoice] = useState<VoiceChoice>('Kore');
  const [generatingVoice, setGeneratingVoice] = useState(false);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [voiceDurationMs, setVoiceDurationMs] = useState<number>(DEFAULT_VIDEO_DURATION_MS);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadExt, setDownloadExt] = useState<'mp4' | 'webm'>('webm');
  const [copiedCaption, setCopiedCaption] = useState(false);

  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);
  const [uploadedVideoName, setUploadedVideoName] = useState<string>('');

  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [slideImages, setSlideImages] = useState<Record<string, HTMLImageElement>>({});
  const [fontsReady, setFontsReady] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceVideoRef = useRef<HTMLVideoElement | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStopFlagRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);

  const slides = useMemo(() => buildPresetSlides(preset, videoLang), [preset, videoLang]);
  // Always at least 30 seconds (or exact voice duration if longer/generated)
  const targetPromoDurationMs = voiceUrl
    ? Math.max(8_000, voiceDurationMs)
    : DEFAULT_VIDEO_DURATION_MS;
  const slideDurationMs = targetPromoDurationMs / slides.length;

  useEffect(() => {
    let active = true;
    loadImage('/pwa-192x192.png').then((img) => {
      if (active) setLogoImg(img);
    });
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontsReady(true);
      });
    } else {
      setFontsReady(true);
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const urls = Array.from(
      new Set(slides.map((s) => s.imageSrc).filter((u): u is string => Boolean(u)))
    );
    Promise.all(urls.map(async (u) => ({ u, img: await loadImage(u) }))).then((results) => {
      if (!active) return;
      const next: Record<string, HTMLImageElement> = {};
      results.forEach(({ u, img }) => {
        if (img) next[u] = img;
      });
      setSlideImages(next);
    });
    return () => {
      active = false;
    };
  }, [slides]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      if (uploadedVideoUrl) URL.revokeObjectURL(uploadedVideoUrl);
      if (voiceUrl) URL.revokeObjectURL(voiceUrl);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, [downloadUrl, uploadedVideoUrl, voiceUrl]);

  const ensureVoiceAudioRouting = useCallback(() => {
    const audioEl = voiceAudioRef.current;
    if (!audioEl) return null;
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioEl);
      const dest = ctx.createMediaStreamDestination();
      source.connect(dest);
      source.connect(ctx.destination);
      audioCtxRef.current = ctx;
      audioSourceRef.current = source;
      audioDestRef.current = dest;
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => undefined);
    }
    return audioDestRef.current?.stream || null;
  }, []);

  const handleGenerateKannadaVoice = async () => {
    setVoiceError(null);
    setErrorMsg(null);
    const trimmed = kannadaScript.trim();
    if (!trimmed) {
      setVoiceError(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಕನ್ನಡ ಸ್ಕ್ರಿಪ್ಟ್ ನಮೂದಿಸಿ.'
          : 'Please enter a Kannada voiceover script.'
      );
      return;
    }

    setGeneratingVoice(true);
    try {
      const res = await fetch('/api/admin/tts-kannada', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ text: trimmed, voice: selectedVoice }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        setVoiceError(
          data.error ||
            (lang === 'kn'
              ? 'ಕನ್ನಡ ಧ್ವನಿ ರಚಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
              : 'Could not generate Kannada voiceover. Please try again.')
        );
        return;
      }

      const blob = base64ToBlob(data.audioBase64, data.mimeType || 'audio/wav');
      const url = URL.createObjectURL(blob);
      if (voiceUrl) URL.revokeObjectURL(voiceUrl);
      setVoiceUrl(url);
      setStatusMsg(
        lang === 'kn'
          ? 'ಕನ್ನಡ ಧ್ವನಿ (Voiceover) ಸಿದ್ಧವಾಗಿದೆ! ಈಗ ಪ್ಲೇ ಮಾಡಿ ಕೇಳಿ ಅಥವಾ "ಕನ್ನಡ ಧ್ವನಿ ಸಹಿತ HD ವೀಡಿಯೊ ತಯಾರಿಸಿ" ಒತ್ತಿ.'
          : 'Kannada voiceover generated! Play to listen or click Export Full HD Video with Kannada Voice.'
      );
    } catch {
      setVoiceError(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Unable to reach server for voiceover generation.'
      );
    } finally {
      setGeneratingVoice(false);
    }
  };

  const drawBrandChrome = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      progress01: number,
      isPortrait: boolean,
      isSquare: boolean
    ) => {
      const fontFamily = "'Noto Sans Kannada', 'Plus Jakarta Sans', system-ui, sans-serif";
      const padX = isPortrait ? 52 : isSquare ? 48 : 64;

      const headerH = isPortrait ? 200 : isSquare ? 156 : 140;
      const headerGrad = ctx.createLinearGradient(0, 0, width, headerH);
      headerGrad.addColorStop(0, '#071630');
      headerGrad.addColorStop(0.55, '#0F2C56');
      headerGrad.addColorStop(1, '#071630');
      ctx.fillStyle = headerGrad;
      ctx.fillRect(0, 0, width, headerH);

      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, headerH - 8, width, 8);

      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(0, 0, width, 10);
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(0, 0, Math.round(width * Math.max(0, Math.min(1, progress01))), 10);

      const badgeH = isPortrait ? 114 : isSquare ? 94 : 88;
      const badgeW = isPortrait ? 430 : isSquare ? 390 : 390;
      const badgeY = Math.round((headerH - 8 - badgeH) / 2) + 4;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, padX, badgeY, badgeW, badgeH, 16);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4;
      ctx.stroke();

      const iconS = badgeH - 22;
      if (logoImg) {
        ctx.drawImage(logoImg, padX + 12, badgeY + 11, iconS, iconS);
      }
      const wordX = padX + iconS + 22;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#0B3C8C';
      ctx.font = `800 ${isPortrait ? 33 : 28}px ${fontFamily}`;
      ctx.fillText('DHANYA', wordX, badgeY + (isPortrait ? 16 : 12));
      ctx.fillStyle = '#EA4B0E';
      ctx.font = `800 ${isPortrait ? 29 : 24}px ${fontFamily}`;
      ctx.fillText('ENTERPRISES', wordX, badgeY + (isPortrait ? 52 : 43));
      ctx.fillStyle = '#475569';
      ctx.font = `700 ${isPortrait ? 15 : 13}px ${fontFamily}`;
      ctx.fillText(
        videoLang === 'kn' ? 'ಅಧಿಕೃತ ನಾಗರಿಕ ಸೇವಾ ಕೇಂದ್ರ' : 'Official Citizen e-Seva Center',
        wordX,
        badgeY + badgeH - (isPortrait ? 24 : 20)
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = '#FDE68A';
      ctx.font = `700 ${isPortrait ? 23 : 20}px ${fontFamily}`;
      ctx.fillText(
        videoLang === 'kn' ? 'ಗುಂಡ್ಲುಪೇಟೆ · 571111' : 'Gundlupet · 571111',
        width - padX,
        badgeY + (isPortrait ? 18 : 14)
      );
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${isPortrait ? 28 : 25}px 'JetBrains Mono', monospace`;
      ctx.fillText(`WA: ${MOBILE_DISPLAY}`, width - padX, badgeY + (isPortrait ? 54 : 46));

      const footerH = isPortrait ? 255 : isSquare ? 175 : 150;
      const footerY = height - footerH;
      ctx.fillStyle = '#071630';
      ctx.fillRect(0, footerY, width, footerH);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, footerY, width, 6);

      const fIconS = isPortrait ? 86 : isSquare ? 66 : 62;
      if (logoImg) {
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, padX, footerY + (isPortrait ? 28 : 22), fIconS + 10, fIconS + 10, 12);
        ctx.fill();
        ctx.drawImage(logoImg, padX + 5, footerY + (isPortrait ? 33 : 27), fIconS, fIconS);
      }

      const addrX = padX + fIconS + 26;
      const addrMaxW = width - addrX - padX;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FBBF24';
      ctx.font = `800 ${isPortrait ? 29 : isSquare ? 24 : 23}px ${fontFamily}`;
      ctx.fillText(
        videoLang === 'kn'
          ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ (DHANYA ENTERPRISES)'
          : 'DHANYA ENTERPRISES · Official CSC Center',
        addrX,
        footerY + (isPortrait ? 26 : 20)
      );

      const fullAddress =
        videoLang === 'kn' ? COPY.kn.centerAddress : COPY.en.centerAddress;
      ctx.fillStyle = '#E2E8F0';
      ctx.font = `600 ${isPortrait ? 23 : isSquare ? 19 : 18}px ${fontFamily}`;
      const addrLines = wrapTextLines(ctx, fullAddress, addrMaxW, 2);
      addrLines.forEach((line, idx) => {
        ctx.fillText(
          line,
          addrX,
          footerY + (isPortrait ? 68 : 54) + idx * (isPortrait ? 30 : 24)
        );
      });

      const stripY = footerY + footerH - (isPortrait ? 58 : 38);
      ctx.fillStyle = '#FDE68A';
      ctx.font = `700 ${isPortrait ? 22 : isSquare ? 18 : 19}px 'JetBrains Mono', monospace`;
      ctx.fillText(`🌐 ${WEBSITE_DISPLAY}`, padX, stripY);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#6EE7B7';
      ctx.font = `700 ${isPortrait ? 22 : isSquare ? 18 : 19}px 'JetBrains Mono', monospace`;
      ctx.fillText(`Tel: ${LANDLINE_DISPLAY}  |  WA: ${MOBILE_DISPLAY}`, width - padX, stripY);

      return { headerH, footerY, padX };
    },
    [logoImg, videoLang]
  );

  const drawPromoFrame = useCallback(
    (elapsedMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width, height } = VIDEO_DIMENSIONS[format];
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const isPortrait = format === 'reels';
      const isSquare = format === 'square';
      const clampedMs = Math.max(0, Math.min(targetPromoDurationMs - 1, elapsedMs));
      const slideIdx = Math.min(slides.length - 1, Math.floor(clampedMs / slideDurationMs));
      const localMs = clampedMs - slideIdx * slideDurationMs;
      const slideT = localMs / slideDurationMs;
      const slide = slides[slideIdx];
      const fontFamily = "'Noto Sans Kannada', 'Plus Jakarta Sans', system-ui, sans-serif";

      const enter = Math.min(1, localMs / 450);
      const easeOut = 1 - Math.pow(1 - enter, 3);
      const exit = slideT > 0.9 ? Math.max(0, (1 - slideT) / 0.1) : 1;
      const alpha = easeOut * exit;
      const offsetY = (1 - easeOut) * 34;

      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#F1F5F9');
      bgGrad.addColorStop(0.45, '#FFFFFF');
      bgGrad.addColorStop(1, '#E2ECF8');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = slide.accentColor;
      const driftX = Math.sin(elapsedMs / 1800) * 40;
      ctx.beginPath();
      ctx.arc(width * 0.85 + driftX, height * 0.35, isPortrait ? 360 : 320, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0A1E3D';
      ctx.beginPath();
      ctx.arc(width * 0.12 - driftX, height * 0.65, isPortrait ? 260 : 240, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const { headerH, footerY, padX } = drawBrandChrome(
        ctx,
        width,
        height,
        elapsedMs / targetPromoDurationMs,
        isPortrait,
        isSquare
      );

      const sheenPhase = (elapsedMs % 3200) / 3200;
      if (sheenPhase < 0.35) {
        const sx = (sheenPhase / 0.35) * (width + 260) - 130;
        const sg = ctx.createLinearGradient(sx, 0, sx + 160, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.5, 'rgba(255,255,255,0.22)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, width, headerH - 8);
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      const bodyMaxW = width - padX * 2;
      const areaTop = headerH + (isPortrait ? 84 : isSquare ? 42 : 44) + offsetY;
      const areaBottom = footerY - (isPortrait ? 90 : isSquare ? 40 : 40);
      const slideImg = slide.imageSrc ? slideImages[slide.imageSrc] : undefined;
      const splitLandscape = !isPortrait && !isSquare && Boolean(slideImg);
      const contentW = splitLandscape ? Math.round(bodyMaxW * 0.6) : bodyMaxW;

      let cursorY = areaTop;

      const dotGap = 18;
      slides.forEach((_, idx) => {
        ctx.fillStyle = idx === slideIdx ? slide.accentColor : '#CBD5E1';
        const dw = idx === slideIdx ? 42 : 14;
        drawRoundedRect(
          ctx,
          padX + idx * (dotGap + 14) + (idx > slideIdx ? 28 : 0),
          cursorY,
          dw,
          10,
          5
        );
        ctx.fill();
      });
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#475569';
      ctx.font = `700 ${isPortrait ? 22 : 19}px 'JetBrains Mono', monospace`;
      ctx.fillText(
        `${slideIdx + 1} / ${slides.length}  •  ${Math.round(targetPromoDurationMs / 1000)}s`,
        width - padX,
        cursorY - 6
      );
      cursorY += isPortrait ? 48 : 38;

      ctx.font = `800 ${isPortrait ? 28 : 22}px ${fontFamily}`;
      const badgeText = slide.badge.toUpperCase();
      const bW = Math.min(contentW, ctx.measureText(badgeText).width + 48);
      const bH = isPortrait ? 58 : 48;
      ctx.fillStyle = slide.accentColor;
      drawRoundedRect(ctx, padX, cursorY, bW, bH, 12);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = slide.accentColor === '#F59E0B' ? '#0A1E3D' : '#FFFFFF';
      ctx.fillText(badgeText, padX + 24, cursorY + bH / 2 + 1);
      ctx.textBaseline = 'top';
      cursorY += bH + (isPortrait ? 38 : 26);

      ctx.fillStyle = '#0A1E3D';
      const titleSize = isPortrait ? 58 : isSquare ? 42 : 48;
      const titleLH = isPortrait ? 76 : isSquare ? 54 : 62;
      ctx.font = `800 ${titleSize}px ${fontFamily}`;
      const hLines = wrapTextLines(ctx, slide.headline, contentW, isPortrait ? 4 : 3);
      hLines.forEach((line) => {
        ctx.fillText(line, padX, cursorY);
        cursorY += titleLH;
      });
      cursorY += isPortrait ? 26 : 16;

      if (slide.deadline) {
        const dH = isPortrait ? 78 : 62;
        ctx.fillStyle = '#B91C1C';
        drawRoundedRect(ctx, padX, cursorY, contentW, dH, 14);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 ${isPortrait ? 32 : 26}px ${fontFamily}`;
        ctx.fillText(slide.deadline, padX + contentW / 2, cursorY + dH / 2 + 1);
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        cursorY += dH + (isPortrait ? 34 : 24);
      }

      if (slide.subline && cursorY < areaBottom - 160) {
        ctx.fillStyle = '#334155';
        const sSize = isPortrait ? 30 : isSquare ? 22 : 24;
        const sLH = isPortrait ? 44 : isSquare ? 31 : 34;
        ctx.font = `600 ${sSize}px ${fontFamily}`;
        const sLines = wrapTextLines(ctx, slide.subline, contentW, isPortrait ? 4 : 3);
        sLines.forEach((line) => {
          ctx.fillText(line, padX, cursorY);
          cursorY += sLH;
        });
        cursorY += isPortrait ? 32 : 20;
      }

      if (splitLandscape && slideImg) {
        const boxX = padX + contentW + 38;
        const boxW = bodyMaxW - contentW - 38;
        const boxY = areaTop + 44;
        const boxH = areaBottom - boxY;
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 20);
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 4;
        ctx.stroke();

        const sc = Math.min((boxW - 24) / slideImg.width, (boxH - 24) / slideImg.height);
        const dw = slideImg.width * sc;
        const dh = slideImg.height * sc;
        ctx.drawImage(slideImg, boxX + (boxW - dw) / 2, boxY + (boxH - dh) / 2, dw, dh);
      }

      const points = slide.points.slice(0, 4);
      if (points.length > 0 && cursorY < areaBottom - 80) {
        const cardH = Math.min(
          areaBottom - cursorY,
          isPortrait ? 480 : isSquare ? 290 : 300
        );
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, padX, cursorY, contentW, cardH, 20);
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = slide.accentColor;
        drawRoundedRect(ctx, padX, cursorY, 10, cardH, 6);
        ctx.fill();

        let pY = cursorY + (isPortrait ? 34 : 24);
        const pSize = isPortrait ? 30 : isSquare ? 22 : 24;
        const pLH = isPortrait ? 42 : isSquare ? 30 : 32;
        ctx.font = `700 ${pSize}px ${fontFamily}`;

        points.forEach((pt, idx) => {
          const itemReveal = Math.max(0, Math.min(1, (localMs - idx * 220) / 350));
          if (itemReveal <= 0 || pY + pLH > cursorY + cardH - 12) return;
          ctx.save();
          ctx.globalAlpha = alpha * itemReveal;
          ctx.fillStyle = '#047857';
          ctx.beginPath();
          ctx.arc(padX + 38, pY + pSize * 0.56, isPortrait ? 10 : 8, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0F172A';
          const pLines = wrapTextLines(ctx, pt, contentW - 84, 2);
          pLines.forEach((pl) => {
            if (pY + pLH <= cursorY + cardH - 8) {
              ctx.fillText(pl, padX + 62, pY);
              pY += pLH;
            }
          });
          pY += isPortrait ? 20 : 12;
          ctx.restore();
        });
      }

      // Live animated voice equalizer bars when Kannada voiceover is attached
      if (voiceUrl && isPortrait && cursorY + 120 < areaBottom) {
        const eqY = areaBottom - 70;
        const bars = 24;
        const totalW = bars * 16;
        const startX = (width - totalW) / 2;
        for (let b = 0; b < bars; b += 1) {
          const bh = 12 + Math.abs(Math.sin(elapsedMs / 180 + b * 0.6)) * 32;
          ctx.fillStyle = b % 2 === 0 ? '#0A1E3D' : '#F59E0B';
          drawRoundedRect(ctx, startX + b * 16, eqY + (44 - bh) / 2, 9, bh, 4);
          ctx.fill();
        }
      }

      ctx.restore();
      setActiveSlideIdx(slideIdx);
    },
    [
      drawBrandChrome,
      format,
      slideDurationMs,
      slideImages,
      slides,
      targetPromoDurationMs,
      voiceUrl,
    ]
  );

  useEffect(() => {
    if (mode === 'promo' && !isPlaying && !isRecording) {
      drawPromoFrame(activeSlideIdx * slideDurationMs + 900);
    }
  }, [activeSlideIdx, drawPromoFrame, fontsReady, isPlaying, isRecording, mode, slideDurationMs]);

  const stopActiveLoops = useCallback(() => {
    recordStopFlagRef.current = true;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (sourceVideoRef.current && !sourceVideoRef.current.paused) {
      sourceVideoRef.current.pause();
    }
    if (voiceAudioRef.current && !voiceAudioRef.current.paused) {
      voiceAudioRef.current.pause();
      voiceAudioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setIsRecording(false);
  }, []);

  const handlePreviewPromo = async () => {
    stopActiveLoops();
    setErrorMsg(null);
    setStatusMsg(null);
    setIsPlaying(true);

    if (voiceUrl && voiceAudioRef.current) {
      voiceAudioRef.current.currentTime = 0;
      await voiceAudioRef.current.play().catch(() => undefined);
    }

    const startTs = performance.now();
    const step = (now: number) => {
      const elapsed =
        voiceUrl && voiceAudioRef.current && !voiceAudioRef.current.paused
          ? voiceAudioRef.current.currentTime * 1000
          : now - startTs;
      if (elapsed >= targetPromoDurationMs) {
        drawPromoFrame(targetPromoDurationMs - 10);
        setProgressPct(100);
        setIsPlaying(false);
        return;
      }
      drawPromoFrame(elapsed);
      setProgressPct(Math.round((elapsed / targetPromoDurationMs) * 100));
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const handleRecordPromoHd = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setErrorMsg(
        lang === 'kn'
          ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ HD ವೀಡಿಯೊ ರೆಕಾರ್ಡಿಂಗ್ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು Chrome ಅಥವಾ Edge ಬಳಸಿ.'
          : 'HD video recording is not supported in this browser. Please use Chrome or Edge.'
      );
      return;
    }

    stopActiveLoops();
    setErrorMsg(null);
    setStatusMsg(
      voiceUrl
        ? lang === 'kn'
          ? 'ಕನ್ನಡ ಧ್ವನಿ ಸಹಿತ 30 ಸೆ Full HD ವೀಡಿಯೊ ತಯಾರಾಗುತ್ತಿದೆ... ದಯವಿಟ್ಟು ಟ್ಯಾಬ್ ತೆರೆದಿರಲಿ.'
          : 'Rendering Full HD video with Kannada voiceover... Please keep this tab open.'
        : lang === 'kn'
        ? '30 ಸೆ Full HD ವೀಡಿಯೊ ತಯಾರಾಗುತ್ತಿದೆ... (ಮೊದಲು "ಕನ್ನಡ ಧ್ವನಿ ರಚಿಸಿ" ಒತ್ತಿದರೆ ಕನ್ನಡ ಮಾತೂ ಸೇರುತ್ತದೆ!)'
        : 'Rendering 30s Full HD video... (Tip: generate Kannada voiceover first to include speech!)'
    );
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    const { mimeType, ext } = pickSupportedRecorderMime();
    setDownloadExt(ext);
    const stream = canvas.captureStream(30);

    // Mix Kannada TTS audio track straight into the recorded HD video
    if (voiceUrl && voiceAudioRef.current) {
      const audioStream = ensureVoiceAudioRouting();
      if (audioStream) {
        audioStream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }
      voiceAudioRef.current.currentTime = 0;
      await voiceAudioRef.current.play().catch(() => undefined);
    }

    recordedChunksRef.current = [];
    recordStopFlagRef.current = false;

    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 })
      : new MediaRecorder(stream, { videoBitsPerSecond: 6_000_000 });
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      if (voiceAudioRef.current && !voiceAudioRef.current.paused) {
        voiceAudioRef.current.pause();
      }
      const blob = new Blob(recordedChunksRef.current, {
        type: mimeType || 'video/webm',
      });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setIsRecording(false);
      setIsPlaying(false);
      setProgressPct(100);
      setStatusMsg(
        lang === 'kn'
          ? `Full HD ವೀಡಿಯೊ ಸಿದ್ಧವಾಗಿದೆ (${(blob.size / (1024 * 1024)).toFixed(1)} MB · ${Math.round(
              targetPromoDurationMs / 1000
            )} ಸೆ)! ಕೆಳಗಿನ ಡೌನ್‌ಲೋಡ್ ಬಟನ್ ಒತ್ತಿ.`
          : `Full HD video ready (${(blob.size / (1024 * 1024)).toFixed(1)} MB · ${Math.round(
              targetPromoDurationMs / 1000
            )}s)! Click Download below.`
      );
    };

    recorder.start(250);
    setIsRecording(true);
    setIsPlaying(true);

    const startTs = performance.now();
    const step = (now: number) => {
      if (recordStopFlagRef.current) return;
      const elapsed =
        voiceUrl && voiceAudioRef.current && !voiceAudioRef.current.paused
          ? voiceAudioRef.current.currentTime * 1000
          : now - startTs;
      const endedAudio = Boolean(voiceUrl && voiceAudioRef.current?.ended);
      if (endedAudio || elapsed >= targetPromoDurationMs) {
        drawPromoFrame(targetPromoDurationMs - 10);
        setProgressPct(100);
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      drawPromoFrame(elapsed);
      setProgressPct(Math.round((elapsed / targetPromoDurationMs) * 100));
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const handleUploadRawVideo = (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('video/')) return;
    stopActiveLoops();
    if (uploadedVideoUrl) URL.revokeObjectURL(uploadedVideoUrl);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }
    const url = URL.createObjectURL(file);
    setUploadedVideoUrl(url);
    setUploadedVideoName(file.name);
    setStatusMsg(null);
    setErrorMsg(null);
    setProgressPct(0);
  };

  const renderUploadedVideoFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const vid = sourceVideoRef.current;
    if (!canvas || !vid) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = VIDEO_DIMENSIONS[format];
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const isPortrait = format === 'reels';
    const isSquare = format === 'square';
    const progress01 = vid.duration > 0 ? vid.currentTime / vid.duration : 0;

    ctx.fillStyle = '#071630';
    ctx.fillRect(0, 0, width, height);

    const { headerH, footerY } = drawBrandChrome(
      ctx,
      width,
      height,
      progress01,
      isPortrait,
      isSquare
    );

    const availH = footerY - headerH;
    if (vid.videoWidth > 0 && vid.videoHeight > 0) {
      const sc = Math.min(width / vid.videoWidth, availH / vid.videoHeight);
      const dw = vid.videoWidth * sc;
      const dh = vid.videoHeight * sc;
      ctx.drawImage(vid, (width - dw) / 2, headerH + (availH - dh) / 2, dw, dh);
    }
  }, [drawBrandChrome, format]);

  const handleRecordBrandedUpload = async () => {
    const canvas = canvasRef.current;
    const vid = sourceVideoRef.current;
    if (!canvas || !vid || !uploadedVideoUrl) return;

    stopActiveLoops();
    setErrorMsg(null);
    setStatusMsg(
      lang === 'kn'
        ? 'ನಿಮ್ಮ ವೀಡಿಯೊಗೆ ಲೋಗೋ & ವಿಳಾಸ ಸೇರಿಸಿ HD ವೀಡಿಯೊ ರೆಂಡರ್ ಆಗುತ್ತಿದೆ...'
        : 'Rendering your HD video with Dhanya Enterprises logo & office address...'
    );
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    const { mimeType, ext } = pickSupportedRecorderMime();
    setDownloadExt(ext);
    const canvasStream = canvas.captureStream(30);

    try {
      const vWithCapture = vid as HTMLVideoElement & {
        captureStream?: () => MediaStream;
        mozCaptureStream?: () => MediaStream;
      };
      const vStream = vWithCapture.captureStream?.() || vWithCapture.mozCaptureStream?.();
      if (vStream) {
        vStream.getAudioTracks().forEach((track) => canvasStream.addTrack(track));
      }
    } catch {
      // silent fallback
    }

    recordedChunksRef.current = [];
    recordStopFlagRef.current = false;

    const recorder = mimeType
      ? new MediaRecorder(canvasStream, { mimeType, videoBitsPerSecond: 6_000_000 })
      : new MediaRecorder(canvasStream, { videoBitsPerSecond: 6_000_000 });
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setIsRecording(false);
      setIsPlaying(false);
      setProgressPct(100);
      setStatusMsg(
        lang === 'kn'
          ? `ಲೋಗೋ & ವಿಳಾಸ ಸಹಿತ HD ವೀಡಿಯೊ ಸಿದ್ಧವಾಗಿದೆ (${(blob.size / (1024 * 1024)).toFixed(1)} MB)!`
          : `Branded HD video ready (${(blob.size / (1024 * 1024)).toFixed(1)} MB)!`
      );
    };

    vid.currentTime = 0;
    await vid.play().catch(() => {
      setErrorMsg(
        lang === 'kn'
          ? 'ವೀಡಿಯೊ ಪ್ಲೇ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. MP4 ಅಥವಾ WebM ವೀಡಿಯೊ ಬಳಸಿ.'
          : 'Could not play uploaded video. Please use an MP4 or WebM file.'
      );
    });

    recorder.start(250);
    setIsRecording(true);
    setIsPlaying(true);

    const step = () => {
      if (recordStopFlagRef.current) return;
      renderUploadedVideoFrame();
      if (vid.duration > 0) {
        setProgressPct(Math.min(99, Math.round((vid.currentTime / vid.duration) * 100)));
      }
      if (vid.ended) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const captionText = useMemo(() => {
    const addr = videoLang === 'kn' ? COPY.kn.centerAddress : COPY.en.centerAddress;
    const titleLine =
      videoLang === 'kn'
        ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ (DHANYA ENTERPRISES) — ಗುಂಡ್ಲುಪೇಟೆ ಅಧಿಕೃತ ಸೇವಾ ಕೇಂದ್ರ'
        : 'DHANYA ENTERPRISES — Official Citizen e-Seva Center, Gundlupet';
    return `🎬 ${titleLine}\n\n✅ ಸೇವಾ ಸಿಂಧು • ರೇಷನ್ ಕಾರ್ಡ್ e-KYC • KEA ಗಸ್ತು ಅರಣ್ಯ ಪಾಲಕರು • ಭೂಮಿ RTC / MR / EC\n✅ PAN ಕಾರ್ಡ್ • ಪಾಸ್‌ಪೋರ್ಟ್ • ವೋಟರ್ ಐಡಿ • ಬ್ಯಾಂಕಿಂಗ್ AEPS • ವಿಮೆ & ಆನ್‌ಲೈನ್ ಅರ್ಜಿಗಳು\n\n📍 ${addr}\n🌐 ${WEBSITE_DISPLAY}\n📞 Tel: ${LANDLINE_DISPLAY} | 💬 WhatsApp: ${MOBILE_DISPLAY}\n\n▶️ YouTube: https://www.youtube.com/@DHANYAENTERPRISES-h1c\n📸 Instagram: @dhanya__enterprises\n📘 Facebook: Dhanyaenterprises.me\n\n#DhanyaEnterprises #Gundlupet #Chamarajanagar #Karnataka #eSeva #CSC #OnlineServices`;
  }, [videoLang]);

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Film className="w-5 h-5 text-red-700" aria-hidden="true" />
            <span>
              {lang === 'kn'
                ? '30 ಸೆ ಕನ್ನಡ ಧ್ವನಿ HD ವೀಡಿಯೊ ಸ್ಟುಡಿಯೋ (Kannada Voice + Logo + Address)'
                : '30s Kannada Voice HD Video Studio (Logo + Address + Website)'}
            </span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            {lang === 'kn'
              ? 'ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡುವ 30 ಸೆಕೆಂಡ್ Full HD ವೀಡಿಯೊವನ್ನು ನಿಮ್ಮ ಲೋಗೋ, ಗುಂಡ್ಲುಪೇಟೆ ಕಚೇರಿ ವಿಳಾಸ & www.dhanyaenterprises.co.in ಜೊತೆ ತಯಾರಿಸಿ.'
              : 'Generate a 30-second Full HD promotional video speaking in clear Kannada with your logo, Gundlupet office address & www.dhanyaenterprises.co.in.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3F6FA] border border-slate-200 self-start">
          <button
            type="button"
            onClick={() => setVideoLang('kn')}
            className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
              videoLang === 'kn'
                ? 'bg-[#0A1E3D] text-white'
                : 'text-slate-700 hover:bg-slate-200'
            }`}
          >
            ಕನ್ನಡ
          </button>
          <button
            type="button"
            onClick={() => setVideoLang('en')}
            className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
              videoLang === 'en'
                ? 'bg-[#0A1E3D] text-white'
                : 'text-slate-700 hover:bg-slate-200'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Mode Switch */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            stopActiveLoops();
            setMode('promo');
            setStatusMsg(null);
            setProgressPct(0);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg border cursor-pointer transition-colors ${
            mode === 'promo'
              ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
              : 'bg-[#F3F6FA] border-slate-200 text-slate-800 hover:border-blue-800/40'
          }`}
        >
          <Mic className="w-4 h-4" aria-hidden="true" />
          <span>
            {lang === 'kn'
              ? '30 ಸೆ ಕನ್ನಡ ಧ್ವನಿ ಪ್ರೋಮೋ ವೀಡಿಯೊ (HD)'
              : '30s Kannada Voice Promo (HD)'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            stopActiveLoops();
            setMode('upload');
            setStatusMsg(null);
            setProgressPct(0);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg border cursor-pointer transition-colors ${
            mode === 'upload'
              ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
              : 'bg-[#F3F6FA] border-slate-200 text-slate-800 hover:border-blue-800/40'
          }`}
        >
          <Video className="w-4 h-4" aria-hidden="true" />
          <span>
            {lang === 'kn'
              ? 'ನಿಮ್ಮ ವೀಡಿಯೊಗೆ ಲೋಗೋ & ವಿಳಾಸ ಸೇರಿಸಿ'
              : 'Brand Your Uploaded Video'}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <div className="lg:col-span-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              {lang === 'kn' ? '1. HD ವೀಡಿಯೊ ಗಾತ್ರ (Resolution)' : '1. Full HD Format'}
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {(Object.keys(VIDEO_DIMENSIONS) as VideoFormat[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={isRecording}
                  onClick={() => setFormat(key)}
                  className={`px-3 py-2 text-left text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                    format === key
                      ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
                      : 'bg-[#F3F6FA] border-slate-200 text-slate-800 hover:border-blue-800/40'
                  }`}
                >
                  {lang === 'kn'
                    ? VIDEO_DIMENSIONS[key].labelKn
                    : VIDEO_DIMENSIONS[key].labelEn}
                </button>
              ))}
            </div>
          </div>

          {mode === 'promo' ? (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  {lang === 'kn' ? '2. ಸೇವಾ ವೀಡಿಯೊ ವಿಷಯ (Preset)' : '2. Choose Service Video Topic'}
                </label>
                <select
                  value={preset}
                  disabled={isRecording}
                  onChange={(e) => {
                    const next = e.target.value as PromoPresetId;
                    stopActiveLoops();
                    setPreset(next);
                    setKannadaScript(getDefaultKannadaScript(next));
                    if (voiceUrl) {
                      URL.revokeObjectURL(voiceUrl);
                      setVoiceUrl(null);
                    }
                    setActiveSlideIdx(0);
                    setProgressPct(0);
                  }}
                  className="w-full px-3 py-2.5 bg-[#F3F6FA] border border-slate-300 rounded-lg text-xs sm:text-sm font-semibold text-slate-900"
                >
                  <option value="all-services">
                    {videoLang === 'kn'
                      ? 'ಎಲ್ಲಾ ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ ಸೇವೆಗಳು (30 ಸೆ)'
                      : 'All Dhanya Enterprises Services (30s)'}
                  </option>
                  <option value="beat-forester">
                    {videoLang === 'kn'
                      ? 'KEA ಗಸ್ತು ಅರಣ್ಯ ಪಾಲಕರು 2026 (22/12/2026)'
                      : 'KEA Beat Foresters 2026 (22/12/2026)'}
                  </option>
                  <option value="ration-ekyc">
                    {videoLang === 'kn'
                      ? 'ರೇಷನ್ ಕಾರ್ಡ್ e-KYC & ತಿದ್ದುಪಡಿ (15/01/2027)'
                      : 'Ration Card e-KYC & Corrections (15/01/2027)'}
                  </option>
                  <option value="land-bhoomi">
                    {videoLang === 'kn'
                      ? 'ಭೂಮಿ ಪಹಣಿ (RTC), MR & EC'
                      : 'Bhoomi RTC (Pahani), MR & EC'}
                  </option>
                  <option value="pan-passport">
                    {videoLang === 'kn'
                      ? 'PAN ಕಾರ್ಡ್ & ಪಾಸ್‌ಪೋರ್ಟ್ ಸೇವೆಗಳು'
                      : 'PAN Card & Passport Services'}
                  </option>
                  <option value="insurance-travel">
                    {videoLang === 'kn'
                      ? 'ಸಾಮಾನ್ಯ ವಿಮೆ, ಆರೋಗ್ಯ ವಿಮೆ & ಟ್ರಾವೆಲ್ಸ್ ಜಾಹೀರಾತು (30 ಸೆ)'
                      : 'General, Health Insurance & Travels Ad (30s)'}
                  </option>
                </select>
              </div>

              {/* Kannada Voiceover Panel */}
              <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0A1E3D]">
                    <Volume2 className="w-4 h-4 text-amber-700" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? '3. ಕನ್ನಡ ಧ್ವನಿ ಸ್ಕ್ರಿಪ್ಟ್ (~30 ಸೆಕೆಂಡ್)'
                        : '3. Kannada Voiceover Script (~30s)'}
                    </span>
                  </span>
                  <select
                    value={selectedVoice}
                    disabled={generatingVoice || isRecording}
                    onChange={(e) => setSelectedVoice(e.target.value as VoiceChoice)}
                    className="px-2 py-1 bg-white border border-amber-300 rounded-md text-[11px] font-bold text-slate-800"
                  >
                    <option value="Kore">
                      {lang === 'kn' ? 'ಸ್ತ್ರೀ ಧ್ವನಿ (Kore)' : 'Female (Kore)'}
                    </option>
                    <option value="Puck">
                      {lang === 'kn' ? 'ಪುರುಷ ಧ್ವನಿ (Puck)' : 'Male (Puck)'}
                    </option>
                    <option value="Charon">
                      {lang === 'kn' ? 'ಗಂಭೀರ ಧ್ವನಿ (Charon)' : 'Deep (Charon)'}
                    </option>
                    <option value="Zephyr">
                      {lang === 'kn' ? 'ಮೃದು ಧ್ವನಿ (Zephyr)' : 'Soft (Zephyr)'}
                    </option>
                  </select>
                </div>

                <textarea
                  rows={5}
                  value={kannadaScript}
                  onChange={(e) => setKannadaScript(e.target.value)}
                  className="w-full p-2.5 bg-white border border-amber-300 rounded-lg text-xs text-slate-900 leading-relaxed"
                />

                <button
                  type="button"
                  disabled={generatingVoice || isRecording}
                  onClick={() => void handleGenerateKannadaVoice()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {generatingVoice ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  )}
                  <span>
                    {generatingVoice
                      ? lang === 'kn'
                        ? 'ಕನ್ನಡ ಧ್ವನಿ ತಯಾರಾಗುತ್ತಿದೆ...'
                        : 'Generating Kannada Voice...'
                      : lang === 'kn'
                      ? 'ಕನ್ನಡ ಧ್ವನಿ ರಚಿಸಿ (Generate Voice)'
                      : 'Generate Kannada Voice'}
                  </span>
                </button>

                {voiceError && (
                  <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
                    {voiceError}
                  </p>
                )}

                <audio
                  ref={voiceAudioRef}
                  src={voiceUrl || undefined}
                  controls={Boolean(voiceUrl)}
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur) && dur > 1) {
                      setVoiceDurationMs(Math.round(dur * 1000));
                    }
                  }}
                  className={voiceUrl ? 'w-full h-9' : 'hidden'}
                />
                {voiceUrl && (
                  <p className="text-[11px] font-bold text-emerald-800">
                    ✓{' '}
                    {lang === 'kn'
                      ? `ಕನ್ನಡ ಧ್ವನಿ ಸಿದ್ಧವಾಗಿದೆ (${Math.round(voiceDurationMs / 1000)} ಸೆಕೆಂಡ್). ಈಗ ಕೆಳಗೆ "HD ವೀಡಿಯೊ ತಯಾರಿಸಿ" ಒತ್ತಿ!`
                      : `Kannada voiceover ready (${Math.round(voiceDurationMs / 1000)}s). Click Export Full HD Video below!`}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                onChange={(e) => handleUploadRawVideo(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>
                  {uploadedVideoName
                    ? lang === 'kn'
                      ? 'ಬೇರೆ ವೀಡಿಯೊ ಆಯ್ಕೆಮಾಡಿ'
                      : 'Choose Different Video'
                    : lang === 'kn'
                    ? 'ನಿಮ್ಮ ವೀಡಿಯೊ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (MP4 / WebM)'
                    : 'Upload Your Video (MP4 / WebM)'}
                </span>
              </button>
              {uploadedVideoName && (
                <p className="text-xs font-semibold text-emerald-800 truncate">
                  ✓ {uploadedVideoName}
                </p>
              )}
              <video
                ref={sourceVideoRef}
                src={uploadedVideoUrl || undefined}
                onLoadedData={() => renderUploadedVideoFrame()}
                playsInline
                className="hidden"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'promo' ? (
              <>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => void handlePreviewPromo()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'kn' ? 'ಪ್ಲೇ ಮಾಡಿ ನೋಡಿ' : 'Preview'}</span>
                </button>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => void handleRecordPromoHd()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isRecording ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {isRecording
                      ? `${progressPct}%`
                      : voiceUrl
                      ? lang === 'kn'
                        ? 'ಕನ್ನಡ ಧ್ವನಿ ಸಹಿತ HD ವೀಡಿಯೊ ತಯಾರಿಸಿ'
                        : 'Export HD Video + Kannada Voice'
                      : lang === 'kn'
                      ? '30 ಸೆ HD ವೀಡಿಯೊ ತಯಾರಿಸಿ'
                      : 'Export 30s Full HD Video'}
                  </span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!uploadedVideoUrl || isRecording}
                onClick={() => void handleRecordBrandedUpload()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {isRecording ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {isRecording
                    ? `${progressPct}%`
                    : lang === 'kn'
                    ? 'ಲೋಗೋ & ವಿಳಾಸ ಸಹಿತ HD ಎಕ್ಸ್‌ಪೋರ್ಟ್'
                    : 'Export Branded HD Video'}
                </span>
              </button>
            )}

            {(isPlaying || isRecording) && (
              <button
                type="button"
                onClick={stopActiveLoops}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>{lang === 'kn' ? 'ನಿಲ್ಲಿಸಿ' : 'Stop'}</span>
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-800">
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 space-y-2 text-xs font-semibold text-emerald-900">
              <div>{statusMsg}</div>
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  download={`dhanya-enterprises-${mode === 'promo' ? preset : 'branded'}-${format}-HD.${downloadExt}`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A1E3D] hover:bg-blue-900 text-white font-bold"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? `Full HD ವೀಡಿಯೊ ಡೌನ್‌ಲೋಡ್ (.${downloadExt.toUpperCase()})`
                      : `Download HD Video (.${downloadExt.toUpperCase()})`}
                  </span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Live Full HD Canvas Preview + Caption */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-300 bg-[#0A1E3D]/95 p-3 flex flex-col items-center justify-center gap-2">
            <canvas
              ref={canvasRef}
              className={`max-w-full rounded-lg border border-slate-700 bg-white ${
                format === 'reels'
                  ? 'max-h-[540px] w-auto'
                  : 'w-full h-auto max-h-[460px] object-contain'
              }`}
            />
            {(isPlaying || isRecording) && (
              <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-100"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                {lang === 'kn'
                  ? 'Instagram Reels / YouTube Shorts / Facebook ಕ್ಯಾಪ್ಷನ್'
                  : 'Ready Caption (Reels / Shorts / Facebook)'}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg cursor-pointer"
              >
                {copiedCaption ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {copiedCaption
                    ? lang === 'kn'
                      ? 'ಕಾಪಿ ಆಗಿದೆ!'
                      : 'Copied!'
                    : lang === 'kn'
                    ? 'ಕ್ಯಾಪ್ಷನ್ ಕಾಪಿ'
                    : 'Copy Caption'}
                </span>
              </button>
            </div>
            <textarea
              readOnly
              rows={6}
              value={captionText}
              className="w-full p-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 leading-relaxed"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
