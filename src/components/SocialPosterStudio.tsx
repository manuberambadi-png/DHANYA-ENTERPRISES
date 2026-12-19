import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Info,
  Share2,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  COPY,
  FEATURED_NOTICES,
  LANDLINE_DISPLAY,
  Language,
  MOBILE_DISPLAY,
  SERVICE_POSTERS,
  WEBSITE_DISPLAY,
} from '../data/servicesData';

type PosterFormat = 'square' | 'vertical' | 'youtube';
type SocialPlatform = 'instagram' | 'facebook' | 'youtube';

interface SocialPosterStudioProps {
  lang: Language;
}

const FORMAT_DIMENSIONS: Record<
  PosterFormat,
  { width: number; height: number; labelKn: string; labelEn: string }
> = {
  square: {
    width: 1080,
    height: 1080,
    labelKn: 'Instagram / Facebook (1080×1080)',
    labelEn: 'Instagram / Facebook (1080×1080)',
  },
  vertical: {
    width: 1080,
    height: 1920,
    labelKn: 'Reels / Shorts / Story (1080×1920)',
    labelEn: 'Reels / Shorts / Story (1080×1920)',
  },
  youtube: {
    width: 1280,
    height: 720,
    labelKn: 'YouTube Thumbnail (1280×720)',
    labelEn: 'YouTube Thumbnail (1280×720)',
  },
};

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

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function SocialPosterStudio({ lang }: SocialPosterStudioProps) {
  const allPresets = useMemo(
    () => [
      ...FEATURED_NOTICES.map((item) => ({ ...item, group: 'urgent' as const })),
      ...SERVICE_POSTERS.slice(0, 6).map((item) => ({ ...item, group: 'service' as const })),
    ],
    []
  );

  const [selectedPresetId, setSelectedPresetId] = useState<string>(allPresets[0]?.id || 'custom');
  const [posterLang, setPosterLang] = useState<Language>(lang);
  const [format, setFormat] = useState<PosterFormat>('square');
  const [platform, setPlatform] = useState<SocialPlatform>('instagram');

  const initialPreset = allPresets[0];
  const [headline, setHeadline] = useState<string>(
    initialPreset ? (lang === 'kn' ? initialPreset.titleKn : initialPreset.titleEn) : ''
  );
  const [description, setDescription] = useState<string>(
    initialPreset ? (lang === 'kn' ? initialPreset.descKn : initialPreset.descEn) : ''
  );
  const [lastDate, setLastDate] = useState<string>(
    initialPreset
      ? (lang === 'kn' ? initialPreset.lastDateKn : initialPreset.lastDateEn) || ''
      : ''
  );
  const [bulletsText, setBulletsText] = useState<string>(
    initialPreset
      ? (lang === 'kn' ? initialPreset.highlightsKn : initialPreset.highlightsEn).join('\n')
      : ''
  );
  const [attachedImageSrc, setAttachedImageSrc] = useState<string | null>(
    initialPreset?.imageSrc || null
  );
  const [uploadedObjectUrl, setUploadedObjectUrl] = useState<string | null>(null);

  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    if (!attachedImageSrc) {
      setPhotoImg(null);
      return;
    }
    loadImage(attachedImageSrc).then((img) => {
      if (active) setPhotoImg(img);
    });
    return () => {
      active = false;
    };
  }, [attachedImageSrc]);

  useEffect(() => {
    return () => {
      if (uploadedObjectUrl) {
        URL.revokeObjectURL(uploadedObjectUrl);
      }
    };
  }, [uploadedObjectUrl]);

  const applyPreset = (presetId: string, nextLang: Language) => {
    setSelectedPresetId(presetId);
    if (presetId === 'custom') return;
    const found = allPresets.find((p) => p.id === presetId);
    if (!found) return;
    setHeadline(nextLang === 'kn' ? found.titleKn : found.titleEn);
    setDescription(nextLang === 'kn' ? found.descKn : found.descEn);
    setLastDate((nextLang === 'kn' ? found.lastDateKn : found.lastDateEn) || '');
    setBulletsText(
      (nextLang === 'kn' ? found.highlightsKn : found.highlightsEn).join('\n')
    );
    setAttachedImageSrc(found.imageSrc || null);
  };

  const handleUploadImage = (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (uploadedObjectUrl) {
      URL.revokeObjectURL(uploadedObjectUrl);
    }
    const url = URL.createObjectURL(file);
    setUploadedObjectUrl(url);
    setAttachedImageSrc(url);
  };

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = FORMAT_DIMENSIONS[format];
    canvas.width = width;
    canvas.height = height;

    const isVertical = format === 'vertical';
    const isYoutube = format === 'youtube';
    const padX = isYoutube ? 52 : 58;
    const fontFamily = "'Noto Sans Kannada', 'Plus Jakarta Sans', system-ui, sans-serif";

    // Soft bright official background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#F3F6FA');
    bgGrad.addColorStop(0.55, '#FFFFFF');
    bgGrad.addColorStop(1, '#E8EFF8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle outer border
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, width - 4, height - 4);

    // --- HEADER BAR ---
    const headerH = isYoutube ? 132 : isVertical ? 210 : 168;
    const headerGrad = ctx.createLinearGradient(0, 0, width, headerH);
    headerGrad.addColorStop(0, '#0A1E3D');
    headerGrad.addColorStop(0.6, '#0F2C56');
    headerGrad.addColorStop(1, '#0A1E3D');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, width, headerH);

    // Gold bottom stripe on header
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, headerH - 8, width, 8);

    // White Brand Logo Badge (Left)
    const badgeH = isYoutube ? 86 : isVertical ? 116 : 98;
    const badgeW = isYoutube ? 370 : isVertical ? 440 : 405;
    const badgeX = padX;
    const badgeY = Math.round((headerH - 8 - badgeH) / 2);

    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 16);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    ctx.stroke();

    const iconSize = badgeH - 22;
    if (logoImg) {
      ctx.drawImage(logoImg, badgeX + 12, badgeY + 11, iconSize, iconSize);
    }
    const textStartX = badgeX + iconSize + 24;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0B3C8C';
    ctx.font = `800 ${isYoutube ? 28 : isVertical ? 34 : 30}px ${fontFamily}`;
    ctx.fillText('DHANYA', textStartX, badgeY + (isYoutube ? 13 : 16));
    ctx.fillStyle = '#EA4B0E';
    ctx.font = `800 ${isYoutube ? 24 : isVertical ? 30 : 26}px ${fontFamily}`;
    ctx.fillText('ENTERPRISES', textStartX, badgeY + (isYoutube ? 44 : isVertical ? 54 : 49));
    ctx.fillStyle = '#475569';
    ctx.font = `600 ${isYoutube ? 13 : 15}px ${fontFamily}`;
    ctx.fillText(
      posterLang === 'kn' ? 'ಅಧಿಕೃತ ನಾಗರಿಕ ಸೇವಾ ಕೇಂದ್ರ' : 'Your Trusted e-Seva Center',
      textStartX,
      badgeY + badgeH - (isYoutube ? 20 : 24)
    );

    // Header right pill badge (Official Center Tag + Phone)
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FDE68A';
    ctx.font = `700 ${isYoutube ? 18 : 21}px ${fontFamily}`;
    ctx.fillText(
      posterLang === 'kn' ? 'ಗುಂಡ್ಲುಪೇಟೆ · PIN 571111' : 'Gundlupet · PIN 571111',
      width - padX,
      badgeY + (isYoutube ? 14 : 20)
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${isYoutube ? 22 : 27}px 'JetBrains Mono', monospace`;
    ctx.fillText(`WA: ${MOBILE_DISPLAY}`, width - padX, badgeY + (isYoutube ? 44 : 54));

    // --- FOOTER BAR ---
    const footerH = isYoutube ? 118 : isVertical ? 220 : 162;
    const footerY = height - footerH;
    ctx.fillStyle = '#0A1E3D';
    ctx.fillRect(0, footerY, width, footerH);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, footerY, width, 6);

    const fIconSize = isYoutube ? 58 : isVertical ? 82 : 68;
    if (logoImg) {
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, padX, footerY + 22, fIconSize + 8, fIconSize + 8, 12);
      ctx.fill();
      ctx.drawImage(logoImg, padX + 4, footerY + 26, fIconSize, fIconSize);
    }

    const addrX = padX + fIconSize + 24;
    const addrMaxW = width - addrX - padX;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FBBF24';
    ctx.font = `800 ${isYoutube ? 21 : isVertical ? 28 : 24}px ${fontFamily}`;
    ctx.fillText(
      posterLang === 'kn'
        ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ (DHANYA ENTERPRISES)'
        : 'DHANYA ENTERPRISES — Official Citizen Service Center',
      addrX,
      footerY + (isYoutube ? 18 : 24)
    );

    const officeAddress =
      posterLang === 'kn' ? COPY.kn.centerAddress : COPY.en.centerAddress;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `600 ${isYoutube ? 16 : isVertical ? 22 : 19}px ${fontFamily}`;
    const addrLines = wrapTextLines(ctx, officeAddress, addrMaxW, 2);
    addrLines.forEach((line, idx) => {
      ctx.fillText(line, addrX, footerY + (isYoutube ? 48 : isVertical ? 64 : 58) + idx * (isYoutube ? 21 : 26));
    });

    // Bottom contact & social handle strip inside footer
    const stripY = footerY + footerH - (isYoutube ? 30 : isVertical ? 48 : 38);
    ctx.fillStyle = '#6EE7B7';
    ctx.font = `700 ${isYoutube ? 15 : isVertical ? 20 : 17}px 'JetBrains Mono', monospace`;
    ctx.fillText(
      `Tel: ${LANDLINE_DISPLAY}  |  WhatsApp: ${MOBILE_DISPLAY}  |  ${WEBSITE_DISPLAY}`,
      padX,
      stripY
    );
    if (!isYoutube) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FDE68A';
      ctx.font = `600 ${isVertical ? 18 : 15}px ${fontFamily}`;
      ctx.fillText(
        'IG: @dhanya__enterprises  •  YT: @DHANYAENTERPRISES-h1c',
        width - padX,
        stripY + 1
      );
    }

    // --- BODY CONTENT ---
    let cursorY = headerH + (isYoutube ? 28 : isVertical ? 56 : 40);
    const bodyMaxW = width - padX * 2;
    const bodyBottomLimit = footerY - (isYoutube ? 22 : 34);

    // Optional Crimson Deadline Ribbon
    if (lastDate.trim()) {
      const ribbonH = isYoutube ? 48 : isVertical ? 70 : 58;
      ctx.fillStyle = '#B91C1C';
      drawRoundedRect(ctx, padX, cursorY, bodyMaxW, ribbonH, 12);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${isYoutube ? 22 : isVertical ? 29 : 25}px ${fontFamily}`;
      ctx.fillText(lastDate.trim(), width / 2, cursorY + ribbonH / 2 + 1);
      ctx.textBaseline = 'top';
      cursorY += ribbonH + (isYoutube ? 22 : isVertical ? 40 : 28);
    }

    // Split layout for YouTube landscape when a photo is present
    const showRightPhoto = isYoutube && photoImg;
    const textColW = showRightPhoto ? Math.round(bodyMaxW * 0.58) : bodyMaxW;

    // Main Headline
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0A1E3D';
    const titleFontSize = isYoutube ? 33 : isVertical ? 48 : 39;
    const titleLineH = isYoutube ? 43 : isVertical ? 62 : 52;
    ctx.font = `800 ${titleFontSize}px ${fontFamily}`;
    const titleLines = wrapTextLines(
      ctx,
      headline || 'DHANYA ENTERPRISES',
      textColW,
      isVertical ? 4 : 3
    );
    titleLines.forEach((line) => {
      ctx.fillText(line, padX, cursorY);
      cursorY += titleLineH;
    });
    cursorY += isYoutube ? 12 : 20;

    // Accent bar under title
    ctx.fillStyle = '#EA580C';
    drawRoundedRect(ctx, padX, cursorY, 120, 6, 3);
    ctx.fill();
    cursorY += isYoutube ? 18 : 26;

    // Right photo box for YouTube landscape
    if (showRightPhoto && photoImg) {
      const boxX = padX + textColW + 30;
      const boxW = bodyMaxW - textColW - 30;
      const boxY = headerH + (lastDate.trim() ? 98 : 32);
      const boxH = footerY - boxY - 26;
      ctx.fillStyle = '#F8FAFC';
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 16);
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3;
      ctx.stroke();

      const scale = Math.min((boxW - 18) / photoImg.width, (boxH - 18) / photoImg.height);
      const drawW = photoImg.width * scale;
      const drawH = photoImg.height * scale;
      ctx.drawImage(
        photoImg,
        boxX + (boxW - drawW) / 2,
        boxY + (boxH - drawH) / 2,
        drawW,
        drawH
      );
    }

    // Description paragraph
    if (description.trim() && cursorY < bodyBottomLimit - 80) {
      ctx.fillStyle = '#334155';
      const descSize = isYoutube ? 20 : isVertical ? 28 : 23;
      const descLineH = isYoutube ? 28 : isVertical ? 39 : 32;
      ctx.font = `600 ${descSize}px ${fontFamily}`;
      const descLines = wrapTextLines(ctx, description, textColW, isVertical ? 5 : 3);
      descLines.forEach((line) => {
        if (cursorY + descLineH < bodyBottomLimit) {
          ctx.fillText(line, padX, cursorY);
          cursorY += descLineH;
        }
      });
      cursorY += isYoutube ? 16 : 26;
    }

    // Optional Photo for Square / Vertical (fits cleanly above bullets)
    if (!isYoutube && photoImg && cursorY < bodyBottomLimit - 240) {
      const targetH = isVertical ? 560 : 280;
      const boxH = Math.min(targetH, bodyBottomLimit - cursorY - 190);
      if (boxH > 130) {
        ctx.fillStyle = '#F8FAFC';
        drawRoundedRect(ctx, padX, cursorY, bodyMaxW, boxH, 18);
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 3;
        ctx.stroke();

        const scale = Math.min(
          (bodyMaxW - 24) / photoImg.width,
          (boxH - 24) / photoImg.height
        );
        const drawW = photoImg.width * scale;
        const drawH = photoImg.height * scale;
        ctx.drawImage(
          photoImg,
          padX + (bodyMaxW - drawW) / 2,
          cursorY + (boxH - drawH) / 2,
          drawW,
          drawH
        );
        cursorY += boxH + 26;
      }
    }

    // Highlights card
    const bullets = bulletsText
      .split('\n')
      .map((b) => b.trim())
      .filter(Boolean)
      .slice(0, isVertical ? 5 : 4);

    if (bullets.length > 0 && cursorY < bodyBottomLimit - 80) {
      const cardH = Math.min(bodyBottomLimit - cursorY, isYoutube ? 200 : isVertical ? 430 : 265);
      ctx.fillStyle = '#F1F5F9';
      drawRoundedRect(ctx, padX, cursorY, textColW, cardH, 16);
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.stroke();

      let bY = cursorY + 22;
      const bFontSize = isYoutube ? 18 : isVertical ? 26 : 21;
      const bLineH = isYoutube ? 24 : isVertical ? 34 : 28;
      ctx.font = `700 ${bFontSize}px ${fontFamily}`;

      bullets.forEach((b) => {
        if (bY + bLineH > cursorY + cardH - 12) return;
        ctx.fillStyle = '#047857';
        ctx.beginPath();
        ctx.arc(padX + 24, bY + bFontSize * 0.62, isYoutube ? 6 : 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        const bLines = wrapTextLines(ctx, b, textColW - 62, 2);
        bLines.forEach((bl) => {
          if (bY + bLineH <= cursorY + cardH - 8) {
            ctx.fillText(bl, padX + 44, bY);
            bY += bLineH;
          }
        });
        bY += isYoutube ? 8 : 14;
      });
    }
  }, [
    bulletsText,
    description,
    format,
    headline,
    lastDate,
    logoImg,
    photoImg,
    posterLang,
  ]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas, fontsReady]);

  const captionText = useMemo(() => {
    const bullets = bulletsText
      .split('\n')
      .map((b) => b.trim())
      .filter(Boolean)
      .map((b) => `✅ ${b}`)
      .join('\n');
    const addr = posterLang === 'kn' ? COPY.kn.centerAddress : COPY.en.centerAddress;
    const deadlineLine = lastDate.trim() ? `\n📅 ${lastDate.trim()}\n` : '\n';

    if (platform === 'youtube') {
      return `${headline}\n${deadlineLine}${description}\n\n${bullets}\n\n📍 ${
        posterLang === 'kn' ? 'ಕಚೇರಿ ವಿಳಾಸ' : 'Office Address'
      }: ${addr}\n📞 Tel: ${LANDLINE_DISPLAY} | WhatsApp: ${MOBILE_DISPLAY}\n🌐 ${WEBSITE_DISPLAY}\n\nSubscribe: https://www.youtube.com/@DHANYAENTERPRISES-h1c\n\n#DhanyaEnterprises #Gundlupet #KarnatakaJobs #eSeva #CSC`;
    }

    if (platform === 'facebook') {
      return `📢 ${headline}${deadlineLine}\n${description}\n\n${bullets}\n\n🏢 ${
        posterLang === 'kn' ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್' : 'Dhanya Enterprises'
      }\n📍 ${addr}\n📞 ${LANDLINE_DISPLAY} | 💬 WhatsApp: ${MOBILE_DISPLAY}\n🌐 ${WEBSITE_DISPLAY}\n\n#DhanyaEnterprises #Gundlupet #Chamarajanagar #KarnatakaUpdates #OnlineServices`;
    }

    return `✨ ${headline}${deadlineLine}\n${description}\n\n${bullets}\n\n📍 ${addr}\n📲 WhatsApp: ${MOBILE_DISPLAY} | ☎ ${LANDLINE_DISPLAY}\n🌐 ${WEBSITE_DISPLAY}\n\nFollow @dhanya__enterprises\n#DhanyaEnterprises #Gundlupet #Karnataka #eSeva #CSC #OnlineApplication`;
  }, [bulletsText, description, headline, lastDate, platform, posterLang]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderCanvas();
    const link = document.createElement('a');
    link.download = `dhanya-enterprises-${selectedPresetId}-${format}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2500);
    } catch {
      setShareMsg(
        lang === 'kn'
          ? 'ಕ್ಯಾಪ್ಷನ್ ಕಾಪಿ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ — ದಯವಿಟ್ಟು ಕೈಯಿಂದ ಆಯ್ಕೆಮಾಡಿ ಕಾಪಿ ಮಾಡಿ.'
          : 'Could not copy automatically. Please select and copy the caption text.'
      );
    }
  };

  const handleShareDirect = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setShareMsg(null);
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `dhanya-${selectedPresetId}-${format}.png`, {
        type: 'image/png',
      });
      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        try {
          await navigator.share({
            title: headline,
            text: captionText,
            files: [file],
          });
          return;
        } catch {
          // user cancelled or unsupported
        }
      }
      handleDownloadPng();
      await navigator.clipboard?.writeText(captionText).catch(() => undefined);
      setShareMsg(
        lang === 'kn'
          ? 'ಪೋಸ್ಟರ್ ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ & ಕ್ಯಾಪ್ಷನ್ ಕಾಪಿ ಆಗಿದೆ! ಈಗ Instagram / Facebook / YouTube ಬಟನ್ ಒತ್ತಿ ಪೋಸ್ಟ್ ಮಾಡಿ.'
          : 'Poster PNG downloaded and caption copied! Now click Instagram, Facebook, or YouTube to publish.'
      );
    }, 'image/png');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
      {/* Section Heading */}
      <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" aria-hidden="true" />
            <span>
              {lang === 'kn'
                ? 'ಸೋಶಿಯಲ್ ಮೀಡಿಯಾ ಪೋಸ್ಟರ್ ಸ್ಟುಡಿಯೋ (Instagram / Facebook / YouTube)'
                : 'Social Media Poster Studio (Instagram / Facebook / YouTube)'}
            </span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            {lang === 'kn'
              ? 'ನಿಮ್ಮ ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ ಲೋಗೋ, ಪೂರ್ಣ ಗುಂಡ್ಲುಪೇಟೆ ಕಚೇರಿ ವಿಳಾಸ & ಫೋನ್ ನಂಬರ್‌ನೊಂದಿಗೆ ರೆಡಿ-ಮೇಡ್ PNG ಪೋಸ್ಟರ್ & ಕ್ಯಾಪ್ಷನ್ ರಚಿಸಿ.'
              : 'Generate ready-to-post high-resolution PNG posters stamped with your Dhanya Enterprises logo, full Gundlupet office address & contact numbers.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3F6FA] border border-slate-200 self-start">
          <button
            type="button"
            onClick={() => {
              setPosterLang('kn');
              applyPreset(selectedPresetId, 'kn');
            }}
            className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
              posterLang === 'kn'
                ? 'bg-[#0A1E3D] text-white'
                : 'text-slate-700 hover:bg-slate-200'
            }`}
          >
            ಕನ್ನಡ
          </button>
          <button
            type="button"
            onClick={() => {
              setPosterLang('en');
              applyPreset(selectedPresetId, 'en');
            }}
            className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
              posterLang === 'en'
                ? 'bg-[#0A1E3D] text-white'
                : 'text-slate-700 hover:bg-slate-200'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Honest Auto-Post Note */}
      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          {lang === 'kn'
            ? 'ಗಮನಿಸಿ: Instagram, Facebook & YouTube ಗೆ ಸಂಪೂರ್ಣ ಸ್ವಯಂಚಾಲಿತ (Auto Background) ಪೋಸ್ಟ್ ಮಾಡಲು Meta Business API & Google YouTube API ಅನುಮೋದನೆ/ಕೀಗಳು ಬೇಕಾಗುತ್ತವೆ. ಅಲ್ಲಿಯವರೆಗೆ ಇಲ್ಲಿಂದ 1-ಕ್ಲಿಕ್‌ನಲ್ಲಿ ಲೋಗೋ & ವಿಳಾಸ ಸಹಿತ PNG ಪೋಸ್ಟರ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ, ಕ್ಯಾಪ್ಷನ್ ಕಾಪಿ ಮಾಡಿ ನೇರವಾಗಿ ಶೇರ್/ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
            : 'Note: Hands-free automatic background posting to Instagram, Facebook & YouTube requires official Meta Business Graph API and Google YouTube Data API credentials. Until connected, download your logo + address PNG poster and formatted caption in one click and share directly.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Controls & Caption */}
        <div className="lg:col-span-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              {lang === 'kn' ? '1. ಪೋಸ್ಟರ್ ಮಾದರಿ ಆಯ್ಕೆ (Preset)' : '1. Choose Notice / Service Preset'}
            </label>
            <select
              value={selectedPresetId}
              onChange={(e) => applyPreset(e.target.value, posterLang)}
              className="w-full px-3 py-2.5 bg-[#F3F6FA] border border-slate-300 rounded-lg text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
            >
              {allPresets.map((item) => (
                <option key={item.id} value={item.id}>
                  {posterLang === 'kn' ? item.titleKn : item.titleEn}
                </option>
              ))}
              <option value="custom">
                {lang === 'kn' ? '— ಹೊಸ ಪೋಸ್ಟರ್ (Custom Text) —' : '— Custom Blank Poster —'}
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              {lang === 'kn' ? '2. ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಗಾತ್ರ (Size)' : '2. Poster Format Size'}
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {(Object.keys(FORMAT_DIMENSIONS) as PosterFormat[]).map((key) => {
                const active = format === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFormat(key)}
                    className={`px-3 py-2 text-left text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
                        : 'bg-[#F3F6FA] border-slate-200 text-slate-800 hover:border-blue-800/40'
                    }`}
                  >
                    {lang === 'kn'
                      ? FORMAT_DIMENSIONS[key].labelKn
                      : FORMAT_DIMENSIONS[key].labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              {lang === 'kn' ? 'ಶೀರ್ಷಿಕೆ (Headline)' : 'Headline'}
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F6FA] border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              {lang === 'kn' ? 'ಕೊನೆಯ ದಿನಾಂಕ (ಐಚ್ಛಿಕ)' : 'Last Date Ribbon (Optional)'}
            </label>
            <input
              type="text"
              value={lastDate}
              onChange={(e) => setLastDate(e.target.value)}
              placeholder={
                posterLang === 'kn'
                  ? 'ಉದಾ: ಕೊನೆಯ ದಿನಾಂಕ: 22 ಡಿಸೆಂಬರ್ 2026'
                  : 'e.g. Last Date: 22 December 2026'
              }
              className="w-full px-3 py-2 bg-[#F3F6FA] border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              {lang === 'kn' ? 'ವಿವರಣೆ (Description)' : 'Description'}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F6FA] border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              {lang === 'kn' ? 'ಮುಖ್ಯಾಂಶಗಳು (ಪ್ರತಿ ಸಾಲಿಗೆ ಒಂದು)' : 'Key Points (one per line)'}
            </label>
            <textarea
              rows={3}
              value={bulletsText}
              onChange={(e) => setBulletsText(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F6FA] border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
            />
          </div>

          {/* Optional Image Attachment */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleUploadImage(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#F3F6FA] hover:bg-slate-200 border border-slate-300 rounded-lg text-slate-800 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {lang === 'kn' ? 'ಚಿತ್ರ ಸೇರಿಸಿ / ಬದಲಿಸಿ' : 'Add / Replace Photo'}
              </span>
            </button>
            {attachedImageSrc && (
              <button
                type="button"
                onClick={() => setAttachedImageSrc(null)}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'kn' ? 'ಚಿತ್ರ ತೆಗೆಯಿರಿ' : 'Remove Photo'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Live High-Res Preview + Download & Platform Share */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-300 bg-[#E8EEF6] p-3 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className={`max-w-full rounded-lg shadow-sm border border-slate-200 ${
                format === 'vertical'
                  ? 'max-h-[520px] w-auto'
                  : 'w-full h-auto max-h-[520px] object-contain'
              }`}
            />
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>
                {lang === 'kn' ? 'ಲೋಗೋ & ವಿಳಾಸ ಸಹಿತ PNG ಡೌನ್‌ಲೋಡ್' : 'Download Branded PNG'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleShareDirect()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer transition-colors"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span>
                {lang === 'kn' ? 'ನೇರವಾಗಿ ಶೇರ್ ಮಾಡಿ' : 'Share to App'}
              </span>
            </button>
          </div>

          {shareMsg && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-900">
              {shareMsg}
            </div>
          )}

          {/* Auto-Generated Platform Captions */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(['instagram', 'facebook', 'youtube'] as SocialPlatform[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlatform(p)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border capitalize cursor-pointer ${
                      platform === p
                        ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-blue-800/40'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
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
              rows={7}
              value={captionText}
              className="w-full p-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-medium leading-relaxed"
            />

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href="https://www.instagram.com/dhanya__enterprises/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-100"
              >
                <span>Instagram</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href="https://www.facebook.com/Dhanyaenterprises.me"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-100"
              >
                <span>Facebook</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href="https://studio.youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-100"
              >
                <span>YouTube Studio</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
