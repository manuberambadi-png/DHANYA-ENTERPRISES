import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  QrCode,
  RotateCcw,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Language, MOBILE_DISPLAY } from '../data/servicesData';
import type { ClientProfile } from './ClientPortal';
import {
  BACKGROUND_PRESETS,
  BackgroundPresetId,
  SheetLayoutId,
  extractPortraitAlphaMask,
  renderPrintSheetCanvas,
  renderSinglePassportCanvas,
} from '../utils/photoStudioEngine';
import {
  getPortalConfigFromCloud,
  saveApplicationToCloud,
  subscribeToPortalConfigInCloud,
} from '../utils/cloudPortalStore';
import { SmartPaytmQr } from './SmartPaytmQr';
import { CounterPaymentToggle, OnlinePayButton } from './OnlinePayButton';
import { VerifiedOnlinePayment } from '../utils/razorpayCheckout';
import { buildUpiUri } from '../utils/upiQr';

interface PanPortalConfig {
  newPanFee: number;
  correctionPanFee: number;
  photoDigitalFee?: number;
  photoPrintFee?: number;
  upiId: string;
  merchantName: string;
  hasQrImage: boolean;
  updatedAt: string | null;
}

interface PhotoStudioDeskProps {
  lang: Language;
  isOwnerMode?: boolean;
  clientToken?: string;
  clientProfile?: ClientProfile;
  onSubmitted?: () => void;
}

const SHEET_OPTIONS: Array<{
  id: SheetLayoutId;
  labelKn: string;
  labelEn: string;
}> = [
  { id: 'single', labelKn: 'ಸಿಂಗಲ್ ಪಾಸ್‌ಪೋರ್ಟ್ (35×45mm)', labelEn: 'Single Passport (35×45mm)' },
  { id: '4x6-6', labelKn: '4×6 ಶೀಟ್ (6 ಫೋಟೋ)', labelEn: '4×6 Sheet (6 Copies)' },
  { id: '4x6-8', labelKn: '4×6 ಶೀಟ್ (8 ಫೋಟೋ)', labelEn: '4×6 Sheet (8 Copies)' },
  { id: 'a4-12', labelKn: 'A4 ಶೀಟ್ (12 ಫೋಟೋ)', labelEn: 'A4 Sheet (12 Copies)' },
  { id: 'a4-24', labelKn: 'A4 ಶೀಟ್ (24 ಫೋಟೋ)', labelEn: 'A4 Sheet (24 Copies)' },
  { id: 'a4-30', labelKn: 'A4 ಶೀಟ್ (30 ಫೋಟೋ)', labelEn: 'A4 Sheet (30 Copies)' },
];

export function PhotoStudioDesk({
  lang,
  isOwnerMode = false,
  clientToken,
  clientProfile,
  onSubmitted,
}: PhotoStudioDeskProps) {
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string>('passport-photo');
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string | null>(null);
  const [alphaMask, setAlphaMask] = useState<Float32Array | null>(null);
  const [maskDims, setMaskDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [extractingMask, setExtractingMask] = useState(false);

  // Studio Editing Controls
  const [bgPreset, setBgPreset] = useState<BackgroundPresetId>('white');
  const [sheetLayout, setSheetLayout] = useState<SheetLayoutId>('4x6-8');
  const [restoreOldPhoto, setRestoreOldPhoto] = useState(true);
  const [denoiseStrength, setDenoiseStrength] = useState(45);
  const [sharpnessStrength, setSharpnessStrength] = useState(55);
  const [brightness, setBrightness] = useState(6);
  const [contrast, setContrast] = useState(10);
  const [blackAndWhite, setBlackAndWhite] = useState(false);
  const [maskThreshold, setMaskThreshold] = useState(0.5);
  const [featherRadius, setFeatherRadius] = useState(1.2);
  const [zoom, setZoom] = useState(1.05);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(-0.08);
  const [addPhotoBorder, setAddPhotoBorder] = useState(true);

  // Live previews (Data URLs)
  const [singlePreviewUrl, setSinglePreviewUrl] = useState<string | null>(null);
  const [sheetPreviewUrl, setSheetPreviewUrl] = useState<string | null>(null);

  // Business / Paytm Unlock State
  const [config, setConfig] = useState<PanPortalConfig | null>(null);
  const [orderType, setOrderType] = useState<'digital' | 'print'>('digital');
  const [utrNumber, setUtrNumber] = useState('');
  const [counterPayMode, setCounterPayMode] = useState<'paytm_qr' | 'paytm_swipe'>('paytm_qr');
  const [verifiedOnlinePayment, setVerifiedOnlinePayment] =
    useState<VerifiedOnlinePayment | null>(null);
  const [pickupPhone, setPickupPhone] = useState(clientProfile?.phone || '');
  const [paymentScreenshot, setPaymentScreenshot] = useState<File | null>(null);
  const [unlockedHd, setUnlockedHd] = useState(isOwnerMode);
  const [unlockedRefId, setUnlockedRefId] = useState<string | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [upiCopied, setUpiCopied] = useState(false);

  const draggingRef = useRef<{ startX: number; startY: number; origPanX: number; origPanY: number } | null>(null);

  useEffect(() => {
    setUnlockedHd(isOwnerMode);
  }, [isOwnerMode]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/pan-portal/config')
        .then((r) => (r.ok ? (r.json() as Promise<PanPortalConfig>) : null))
        .catch(() => null),
      getPortalConfigFromCloud().catch(() => null),
    ]).then(([serverData, cloudData]) => {
      if (!active) return;
      if (serverData) {
        setConfig({
          ...serverData,
          newPanFee: cloudData?.newPanFee ?? serverData.newPanFee,
          correctionPanFee: cloudData?.correctionPanFee ?? serverData.correctionPanFee,
          photoDigitalFee: cloudData?.photoDigitalFee ?? serverData.photoDigitalFee,
          photoPrintFee: cloudData?.photoPrintFee ?? serverData.photoPrintFee,
          upiId: cloudData?.upiId || serverData.upiId,
          merchantName: cloudData?.merchantName || serverData.merchantName,
        });
      } else if (cloudData) {
        setConfig({
          newPanFee: cloudData.newPanFee,
          correctionPanFee: cloudData.correctionPanFee,
          photoDigitalFee: cloudData.photoDigitalFee,
          photoPrintFee: cloudData.photoPrintFee,
          upiId: cloudData.upiId,
          merchantName: cloudData.merchantName,
          hasQrImage: false,
          updatedAt: null,
        });
      }
    });
    const unsubCloud = subscribeToPortalConfigInCloud((cloudData) => {
      if (!active || !cloudData) return;
      setConfig((prev) => ({
        newPanFee: cloudData.newPanFee ?? prev?.newPanFee ?? 200,
        correctionPanFee: cloudData.correctionPanFee ?? prev?.correctionPanFee ?? 200,
        photoDigitalFee: cloudData.photoDigitalFee ?? prev?.photoDigitalFee ?? 20,
        photoPrintFee: cloudData.photoPrintFee ?? prev?.photoPrintFee ?? 50,
        upiId: cloudData.upiId || prev?.upiId || '',
        merchantName: cloudData.merchantName || prev?.merchantName || 'Dhanya Enterprises',
        hasQrImage: prev?.hasQrImage ?? false,
        updatedAt: prev?.updatedAt ?? null,
      }));
    });
    return () => {
      active = false;
      unsubCloud();
    };
  }, []);

  // Cleanup object URL on unmount/change
  useEffect(() => {
    return () => {
      if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    };
  }, [sourcePreviewUrl]);

  const handleSelectPhoto = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|bmp)$/i.test(file.name)) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು JPG, PNG ಅಥವಾ WEBP ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ.'
          : 'Please upload a valid JPG, PNG, or WEBP photo.'
      );
      return;
    }
    if (file.size > 18 * 1024 * 1024) {
      setErrorMsg(
        lang === 'kn' ? 'ಫೋಟೋ 18 MB ಗಿಂತ ಚಿಕ್ಕದಾಗಿರಬೇಕು.' : 'Photo must be under 18 MB.'
      );
      return;
    }

    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      setSourceImg(img);
      setSourceFileName(file.name.replace(/\.[^.]+$/, '') || 'passport-photo');
      setSourcePreviewUrl(objUrl);
      setUnlockedHd(isOwnerMode);
      setUnlockedRefId(null);
      setUtrNumber('');
      setPaymentScreenshot(null);

      // Extract ML portrait mask once for instant background swaps
      setExtractingMask(true);
      try {
        const workCanvas = document.createElement('canvas');
        const maxSide = 768;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        workCanvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        workCanvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const wCtx = workCanvas.getContext('2d');
        if (wCtx) {
          wCtx.drawImage(img, 0, 0, workCanvas.width, workCanvas.height);
          const mask = await extractPortraitAlphaMask(workCanvas);
          setAlphaMask(mask);
          setMaskDims({ w: workCanvas.width, h: workCanvas.height });
        }
      } finally {
        setExtractingMask(false);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      setErrorMsg(lang === 'kn' ? 'ಫೋಟೋ ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not load image.');
    };
    img.src = objUrl;
  };

  // Re-render live studio preview whenever sliders/controls/unlock change
  useEffect(() => {
    if (!sourceImg) return;
    const handle = window.setTimeout(() => {
      const showWatermark = !isOwnerMode && !unlockedHd;
      const single = renderSinglePassportCanvas(
        sourceImg,
        alphaMask,
        maskDims.w,
        maskDims.h,
        {
          bgPreset,
          maskThreshold,
          featherRadius,
          panX,
          panY,
          zoom,
          enhance: {
            restoreOldPhoto,
            denoiseStrength,
            sharpnessStrength,
            brightness,
            contrast,
            blackAndWhite,
          },
          addPhotoBorder,
          watermarked: showWatermark,
        }
      );
      setSinglePreviewUrl(single.toDataURL('image/jpeg', 0.92));

      if (sheetLayout === 'single') {
        setSheetPreviewUrl(null);
      } else {
        const sheet = renderPrintSheetCanvas(single, sheetLayout, showWatermark);
        setSheetPreviewUrl(sheet.toDataURL('image/jpeg', 0.9));
      }
    }, 60);

    return () => window.clearTimeout(handle);
  }, [
    sourceImg,
    alphaMask,
    maskDims,
    bgPreset,
    maskThreshold,
    featherRadius,
    panX,
    panY,
    zoom,
    restoreOldPhoto,
    denoiseStrength,
    sharpnessStrength,
    brightness,
    contrast,
    blackAndWhite,
    addPhotoBorder,
    sheetLayout,
    isOwnerMode,
    unlockedHd,
  ]);

  const buildCleanOutputs = (): { singleUrl: string; sheetUrl: string | null } | null => {
    if (!sourceImg) return null;
    const single = renderSinglePassportCanvas(
      sourceImg,
      alphaMask,
      maskDims.w,
      maskDims.h,
      {
        bgPreset,
        maskThreshold,
        featherRadius,
        panX,
        panY,
        zoom,
        enhance: {
          restoreOldPhoto,
          denoiseStrength,
          sharpnessStrength,
          brightness,
          contrast,
          blackAndWhite,
        },
        addPhotoBorder,
        watermarked: false,
      }
    );
    const singleUrl = single.toDataURL('image/jpeg', 0.96);
    const sheetUrl =
      sheetLayout === 'single'
        ? null
        : renderPrintSheetCanvas(single, sheetLayout, false).toDataURL('image/jpeg', 0.94);
    return { singleUrl, sheetUrl };
  };

  const triggerDownload = (dataUrl: string, suffix: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${sourceFileName}-${suffix}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const digitalFee = config?.photoDigitalFee ?? 20;
  const printFee = config?.photoPrintFee ?? 50;
  const activeFee = orderType === 'print' ? printFee : digitalFee;

  const handleClientPayAndUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceImg || !clientToken || !clientProfile || submittingOrder) return;
    setErrorMsg(null);

    const cleanUtr = verifiedOnlinePayment?.paymentId || utrNumber.trim();
    const cleanPhone = (pickupPhone || clientProfile.phone).replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setErrorMsg(
        lang === 'kn' ? '10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.' : 'Enter valid 10-digit mobile number.'
      );
      return;
    }
    if (!verifiedOnlinePayment && cleanUtr.length < 6) {
      setErrorMsg(
        lang === 'kn'
          ? 'Paytm ಪಾವತಿ ಮಾಡಿದ ನಂತರ ಸಿಕ್ಕ UTR / Transaction ID ನಮೂದಿಸಿ.'
          : 'Please enter the valid Paytm / UPI Transaction ID (UTR) after payment.'
      );
      return;
    }

    const outputs = buildCleanOutputs();
    if (!outputs) return;

    setSubmittingOrder(true);
    try {
      const filesPayload: Array<{
        name: string;
        type: string;
        dataBase64: string;
        slotIndex: number;
      }> = [
        {
          name: `${sourceFileName}-passport-hd.jpg`,
          type: 'image/jpeg',
          dataBase64: outputs.singleUrl.split(',')[1] || '',
          slotIndex: 0,
        },
      ];

      if (outputs.sheetUrl) {
        filesPayload.push({
          name: `${sourceFileName}-${sheetLayout}-print-sheet.jpg`,
          type: 'image/jpeg',
          dataBase64: outputs.sheetUrl.split(',')[1] || '',
          slotIndex: 1,
        });
      }

      if (paymentScreenshot) {
        const reader = new FileReader();
        const ssBase64 = await new Promise<string>((resolve) => {
          reader.onload = () => {
            const str = typeof reader.result === 'string' ? reader.result : '';
            const idx = str.indexOf(',');
            resolve(idx >= 0 ? str.slice(idx + 1) : '');
          };
          reader.readAsDataURL(paymentScreenshot);
        });
        if (ssBase64) {
          filesPayload.push({
            name: `paytm-receipt-${paymentScreenshot.name}`,
            type: paymentScreenshot.type || 'image/jpeg',
            dataBase64: ssBase64,
            slotIndex: 5,
          });
        }
      }

      const serviceId = orderType === 'print' ? 'photo-studio-print' : 'photo-studio-digital';
      const serviceLabel =
        orderType === 'print'
          ? lang === 'kn'
            ? `ಪಾಸ್‌ಪೋರ್ಟ್ ಫೋಟೋ ಪ್ರಿಂಟ್ ಆರ್ಡರ್ (${sheetLayout})`
            : `Passport Photo Print Order (${sheetLayout})`
          : lang === 'kn'
          ? `ಪಾಸ್‌ಪೋರ್ಟ್ ಫೋಟೋ HD ಡೌನ್‌ಲೋಡ್ (${sheetLayout})`
          : `Passport Photo HD Download (${sheetLayout})`;
      const orderNotes = `BG: ${bgPreset} | OldPhotoClear: ${restoreOldPhoto ? 'Yes' : 'No'} | Layout: ${sheetLayout}`;

      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientToken}`,
        },
        body: JSON.stringify({
          name: clientProfile.name,
          phone: cleanPhone,
          email: clientProfile.email,
          serviceId,
          serviceLabel,
          village: '',
          notes: orderNotes,
          payment: verifiedOnlinePayment
            ? {
                method: verifiedOnlinePayment.method,
                amount: verifiedOnlinePayment.amount,
                transactionId: verifiedOnlinePayment.paymentId,
                receiptToken: verifiedOnlinePayment.receiptToken,
              }
            : {
                method: counterPayMode,
                amount: activeFee,
                transactionId: cleanUtr,
              },
          files: filesPayload,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        batchId?: string;
        referenceId?: string;
        error?: string;
      };
      if (!res.ok || !data.referenceId) {
        setErrorMsg(
          data.error ||
            (lang === 'kn'
              ? 'ಆರ್ಡರ್ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮರುಪ್ರಯತ್ನಿಸಿ.'
              : 'Could not save order. Please try again.')
        );
        return;
      }

      if (data.batchId) {
        await saveApplicationToCloud({
          batchId: data.batchId,
          referenceId: data.referenceId,
          clientUserId: clientProfile.userId,
          name: clientProfile.name,
          phone: cleanPhone,
          email: clientProfile.email,
          serviceId,
          serviceLabel,
          village: '',
          notes: orderNotes,
          applicationType: 'photo',
          paymentAmount: verifiedOnlinePayment?.amount || activeFee,
          paymentUtr: cleanUtr,
          paymentMethod: verifiedOnlinePayment ? verifiedOnlinePayment.method : counterPayMode,
          fileNames: filesPayload.map((f) => f.name),
        }).catch(() => undefined);
      }

      setUnlockedHd(true);
      setUnlockedRefId(data.referenceId);
      onSubmitted?.();
    } catch {
      setErrorMsg(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.'
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  const resetAdjustments = () => {
    setBgPreset('white');
    setRestoreOldPhoto(true);
    setDenoiseStrength(45);
    setSharpnessStrength(55);
    setBrightness(6);
    setContrast(10);
    setBlackAndWhite(false);
    setMaskThreshold(0.5);
    setFeatherRadius(1.2);
    setZoom(1.05);
    setPanX(0);
    setPanY(-0.08);
  };

  const qrVersion = config?.updatedAt ? `?v=${encodeURIComponent(config.updatedAt)}` : '';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      {/* Studio Banner */}
      <div className="bg-[#0A1E3D] text-white px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
            <Camera className="w-5 h-5 text-amber-300" aria-hidden="true" />
            <span>
              {lang === 'kn'
                ? 'ಸ್ಮಾರ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್ ಫೋಟೋ ಸ್ಟುಡಿಯೋ (Background + Old Photo Clear)'
                : 'Smart Passport Photo Studio (BG Change + Old Photo Clear)'}
            </span>
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            {isOwnerMode
              ? lang === 'kn'
                ? 'ಅಂಗಡಿ ಮಾಲೀಕರ ಮೋಡ್: ಗ್ರಾಹಕರ 1 ಫೋಟೋದಿಂದ ಹಳೆಯ ಫೋಟೋ ಕ್ಲಿಯರ್, ಬ್ಯಾಕ್‌ಗ್ರೌಂಡ್ ಬದಲಾವಣೆ ಹಾಗೂ A4 / 4×6 ಪ್ರಿಂಟ್ ಶೀಟ್ ರೆಡಿ ಮಾಡಿ.'
                : 'Shop Operator Mode: Restore old photos, change background, and export 4×6 or A4 passport sheets instantly.'
              : lang === 'kn'
              ? 'ಕೇವಲ 1 ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ — ಹಳೆಯ ಫೋಟೋ ಕ್ಲಿಯರ್, ಬ್ಯಾಕ್‌ಗ್ರೌಂಡ್ ಚೇಂಜ್ ಮತ್ತು ಪಾಸ್‌ಪೋರ್ಟ್ ಕಾಪಿ ಶೀಟ್ ತಕ್ಷಣ ಪಡೆಯಿರಿ!'
              : 'Upload 1 photo — get old photo HD restoration, studio background change, and ready passport sheets instantly!'}
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl cursor-pointer transition-colors">
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>
            {sourceImg
              ? lang === 'kn'
                ? 'ಬೇರೆ ಫೋಟೋ ಹಾಕಿ'
                : 'Change Photo'
              : lang === 'kn'
              ? 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ'
              : 'Upload Photo'}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => void handleSelectPhoto(e.target.files)}
          />
        </label>
      </div>

      {!sourceImg ? (
        <div className="p-8 sm:p-12 text-center space-y-5 bg-[#F3F6FA]">
          <div className="w-16 h-16 rounded-2xl bg-[#0A1E3D] text-amber-300 mx-auto flex items-center justify-center">
            <Sparkles className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="max-w-xl mx-auto space-y-2">
            <h3 className="text-lg sm:text-xl font-bold text-slate-900">
              {lang === 'kn'
                ? 'ಒಂದೇ ಫೋಟೋದಿಂದ 3 ಸೇವೆಗಳು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ರೆಡಿಯಾಗುತ್ತವೆ'
                : '3 Automatic Photo Tools From a Single Photo Upload'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {lang === 'kn'
                ? '1) ಹಳೆಯ / ಮಸುಕಾದ ಫೋಟೋ ಕ್ಲಿಯರ್ (HD Restore) · 2) ಬಿಳಿ / ನೀಲಿ / ಕೆಂಪು ಸ್ಟುಡಿಯೋ ಬ್ಯಾಕ್‌ಗ್ರೌಂಡ್ ಚೇಂಜ್ · 3) 4×6 (8 ಕಾಪಿ) ಅಥವಾ A4 (24/30 ಕಾಪಿ) ಪಾಸ್‌ಪೋರ್ಟ್ ಫೋಟೋ ಶೀಟ್!'
                : '1) Old/Blurry Photo HD Clear · 2) Instant White/Blue/Red Background Replacement · 3) Ready 4×6 (8 Copies) & A4 (24/30 Copies) Printable Passport Sheets!'}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-xl cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-amber-300" aria-hidden="true" />
            <span>
              {lang === 'kn' ? 'ಈಗಲೇ 1 ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ' : 'Select a Photo to Start'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleSelectPhoto(e.target.files)}
            />
          </label>
        </div>
      ) : (
        <div className="p-5 sm:p-6 space-y-6">
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Controls */}
            <div className="lg:col-span-5 space-y-4">
              {/* Background Color Picker */}
              <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0A1E3D] flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-blue-800" aria-hidden="true" />
                    <span>
                      {lang === 'kn' ? '1. ಬ್ಯಾಕ್‌ಗ್ರೌಂಡ್ ಚೇಂಜ್ (Background)' : '1. Background Color'}
                    </span>
                  </span>
                  {extractingMask && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-800">
                      <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                      <span>{lang === 'kn' ? 'ಕಟ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Detecting person...'}</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {BACKGROUND_PRESETS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setBgPreset(bg.id)}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left text-xs font-semibold cursor-pointer transition-colors ${
                        bgPreset === bg.id
                          ? 'bg-[#0A1E3D] text-white border-[#0A1E3D]'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-blue-800/40'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded border border-slate-300 shrink-0"
                        style={{
                          background:
                            bg.id === 'original'
                              ? 'linear-gradient(135deg, #cbd5e1 50%, #94a3b8 50%)'
                              : bg.color,
                        }}
                      />
                      <span className="truncate">{lang === 'kn' ? bg.labelKn : bg.labelEn}</span>
                    </button>
                  ))}
                </div>

                {bgPreset !== 'original' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {lang === 'kn' ? 'ಎಡ್ಜ್ ಕಟ್ ಹೊಂದಾಣಿಕೆ' : 'Cutout Tightness'}
                      </label>
                      <input
                        type="range"
                        min={0.25}
                        max={0.78}
                        step={0.02}
                        value={maskThreshold}
                        onChange={(e) => setMaskThreshold(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {lang === 'kn' ? 'ಎಡ್ಜ್ ಮೃದುತ್ವ' : 'Edge Smooth'}
                      </label>
                      <input
                        type="range"
                        min={0.2}
                        max={3}
                        step={0.2}
                        value={featherRadius}
                        onChange={(e) => setFeatherRadius(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Old Photo Clear & Studio Enhancement */}
              <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0A1E3D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={restoreOldPhoto}
                      onChange={(e) => setRestoreOldPhoto(e.target.checked)}
                      className="w-4 h-4 rounded"
                    />
                    <Sparkles className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? '2. ಹಳೆಯ ಫೋಟೋ ಕ್ಲಿಯರ್ (HD Clear)'
                        : '2. Old Photo Clear & Restore'}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={resetAdjustments}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>{lang === 'kn' ? 'ರೀಸೆಟ್' : 'Reset'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <div className="flex justify-between font-semibold text-slate-700 mb-0.5">
                      <span>{lang === 'kn' ? 'ಶಾರ್ಪ್‌ನೆಸ್ (Clarity)' : 'Sharpness'}</span>
                      <span className="font-mono">{sharpnessStrength}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sharpnessStrength}
                      onChange={(e) => setSharpnessStrength(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between font-semibold text-slate-700 mb-0.5">
                      <span>{lang === 'kn' ? 'ಗ್ರೇನ್ / ಕಲೆ ತೆಗೆಯಿರಿ' : 'Denoise'}</span>
                      <span className="font-mono">{denoiseStrength}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={denoiseStrength}
                      onChange={(e) => setDenoiseStrength(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between font-semibold text-slate-700 mb-0.5">
                      <span>{lang === 'kn' ? 'ಬೆಳಕು (Brightness)' : 'Brightness'}</span>
                      <span className="font-mono">{brightness}</span>
                    </div>
                    <input
                      type="range"
                      min={-30}
                      max={35}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between font-semibold text-slate-700 mb-0.5">
                      <span>{lang === 'kn' ? 'ಕಾಂಟ್ರಾಸ್ಟ್' : 'Contrast'}</span>
                      <span className="font-mono">{contrast}</span>
                    </div>
                    <input
                      type="range"
                      min={-30}
                      max={35}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={blackAndWhite}
                      onChange={(e) => setBlackAndWhite(e.target.checked)}
                      className="w-3.5 h-3.5 rounded"
                    />
                    <span>{lang === 'kn' ? 'ಕಪ್ಪು-ಬಿಳುಪು (B&W)' : 'Black & White'}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addPhotoBorder}
                      onChange={(e) => setAddPhotoBorder(e.target.checked)}
                      className="w-3.5 h-3.5 rounded"
                    />
                    <span>{lang === 'kn' ? 'ಬಾರ್ಡರ್ ಲೈನ್' : 'Photo Border'}</span>
                  </label>
                </div>
              </div>

              {/* Passport Crop & Sheet Layout */}
              <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-4 space-y-3">
                <div className="text-xs font-bold text-[#0A1E3D] flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-blue-800" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? '3. ಪಾಸ್‌ಪೋರ್ಟ್ ಅಳತೆ & ಕಾಪಿ ಶೀಟ್'
                      : '3. Passport Zoom & Copy Sheet'}
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-semibold text-slate-700 mb-0.5">
                    <span>
                      {lang === 'kn'
                        ? 'ಜೂಮ್ (ಪಕ್ಕದ ಫೋಟೋ ಮೇಲೆ ಡ್ರ್ಯಾಗ್ ಮಾಡಿ)'
                        : 'Zoom (Drag preview photo to center face)'}
                    </span>
                    <span className="font-mono">{zoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={2.4}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {lang === 'kn' ? 'ಪ್ರಿಂಟ್ ಶೀಟ್ ಆಯ್ಕೆ' : 'Copy Sheet Format'}
                  </label>
                  <select
                    value={sheetLayout}
                    onChange={(e) => setSheetLayout(e.target.value as SheetLayoutId)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900"
                  >
                    {SHEET_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {lang === 'kn' ? opt.labelKn : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Right Column: Live Before/After + Sheet Preview + Business/Download */}
            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Original Photo */}
                <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-3 flex flex-col items-center space-y-2">
                  <span className="text-[11px] font-bold text-slate-600 uppercase">
                    {lang === 'kn' ? 'ಮೂಲ ಫೋಟೋ (Before)' : 'Original (Before)'}
                  </span>
                  {sourcePreviewUrl && (
                    <img
                      src={sourcePreviewUrl}
                      alt="Original uploaded photo"
                      className="h-56 w-auto object-contain rounded-lg border border-slate-200 bg-white"
                    />
                  )}
                </div>

                {/* Processed Passport Photo (Interactive Drag-to-Frame) */}
                <div className="rounded-xl border-2 border-[#0A1E3D] bg-[#EFF6FF] p-3 flex flex-col items-center space-y-2">
                  <span className="text-[11px] font-bold text-[#0A1E3D] uppercase">
                    {lang === 'kn'
                      ? 'ರೆಡಿ ಪಾಸ್‌ಪೋರ್ಟ್ (After · ಡ್ರ್ಯಾಗ್ ಮಾಡಿ)'
                      : 'Passport Ready (After · Drag to Center)'}
                  </span>
                  {singlePreviewUrl ? (
                    <div
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        draggingRef.current = {
                          startX: e.clientX,
                          startY: e.clientY,
                          origPanX: panX,
                          origPanY: panY,
                        };
                      }}
                      onPointerMove={(e) => {
                        if (!draggingRef.current) return;
                        const dx = (e.clientX - draggingRef.current.startX) / 140;
                        const dy = (e.clientY - draggingRef.current.startY) / 180;
                        setPanX(Math.max(-1, Math.min(1, draggingRef.current.origPanX + dx)));
                        setPanY(Math.max(-1, Math.min(1, draggingRef.current.origPanY + dy)));
                      }}
                      onPointerUp={() => {
                        draggingRef.current = null;
                      }}
                      className="cursor-grab active:cursor-grabbing select-none"
                    >
                      <img
                        src={singlePreviewUrl}
                        alt="Processed Passport Photo"
                        draggable={false}
                        className="h-56 w-auto object-contain rounded shadow-sm border border-slate-300 bg-white"
                      />
                    </div>
                  ) : (
                    <div className="h-56 w-44 flex items-center justify-center">
                      <Loader2 className="w-6 h-6 animate-spin text-blue-900" aria-hidden="true" />
                    </div>
                  )}
                </div>
              </div>

              {/* Multi-copy Sheet Preview */}
              {sheetPreviewUrl && (
                <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-[#0A1E3D]" aria-hidden="true" />
                      <span>
                        {lang === 'kn'
                          ? `ಪ್ರಿಂಟ್ ಶೀಟ್ ಪ್ರಿವ್ಯೂ (${sheetLayout})`
                          : `Print Sheet Preview (${sheetLayout})`}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">300 DPI Ready</span>
                  </div>
                  <img
                    src={sheetPreviewUrl}
                    alt="Printable Passport Sheet Preview"
                    className="w-full max-h-72 object-contain bg-white rounded-lg border border-slate-200 p-1"
                  />
                </div>
              )}

              {/* Owner Direct Free Download vs Client Business Unlock */}
              {isOwnerMode || unlockedHd ? (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                    <span>
                      {isOwnerMode
                        ? lang === 'kn'
                          ? 'HD ಫೋಟೋ ಮತ್ತು ಪ್ರಿಂಟ್ ಶೀಟ್ ಡೌನ್‌ಲೋಡ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ!'
                          : 'Shop Mode: HD Photo & Print Sheet Ready!'
                        : lang === 'kn'
                        ? `ಪಾವತಿ ದೃಢೀಕರಿಸಲಾಗಿದೆ! (${unlockedRefId || ''}) — ಈಗ ವಾಟರ್‌ಮಾರ್ಕ್ ಇಲ್ಲದೆ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ:`
                        : `Payment Logged (${unlockedRefId || ''}) — Download Without Watermark:`}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const out = buildCleanOutputs();
                        if (out) triggerDownload(out.singleUrl, 'passport-35x45mm-hd');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-xl cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-amber-300" aria-hidden="true" />
                      <span>
                        {lang === 'kn'
                          ? 'ಸಿಂಗಲ್ ಪಾಸ್‌ಪೋರ್ಟ್ HD ಡೌನ್‌ಲೋಡ್'
                          : 'Download Single Passport HD'}
                      </span>
                    </button>

                    {sheetLayout !== 'single' && (
                      <button
                        type="button"
                        onClick={() => {
                          const out = buildCleanOutputs();
                          if (out?.sheetUrl) triggerDownload(out.sheetUrl, `${sheetLayout}-sheet`);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {lang === 'kn'
                            ? `ಪ್ರಿಂಟ್ ಶೀಟ್ ಡೌನ್‌ಲೋಡ್ (${sheetLayout})`
                            : `Download Print Sheet (${sheetLayout})`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* Client Business Conversion Box (Paytm QR Unlock OR Print Shop Order) */
                <form
                  onSubmit={handleClientPayAndUnlock}
                  className="rounded-xl border-2 border-[#002970] bg-[#F3F8FF] p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#002970]">
                      {lang === 'kn'
                        ? 'HD ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಅಂಗಡಿಯಲ್ಲಿ ಪ್ರಿಂಟ್ ಆರ್ಡರ್ ಮಾಡಿ:'
                        : 'Unlock Watermark-Free HD or Order Studio Prints:'}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setOrderType('digital')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        orderType === 'digital'
                          ? 'bg-[#002970] text-white border-[#002970]'
                          : 'bg-white text-slate-800 border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-xs sm:text-sm">
                        <span>
                          {lang === 'kn' ? 'ತಕ್ಷಣ HD ಡೌನ್‌ಲೋಡ್' : 'Instant HD Download'}
                        </span>
                        <span className="font-mono text-amber-300 bg-black/20 px-2 py-0.5 rounded">
                          ₹{digitalFee}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          orderType === 'digital' ? 'text-slate-200' : 'text-slate-500'
                        }`}
                      >
                        {lang === 'kn'
                          ? 'ಸಿಂಗಲ್ HD + 4×6 / A4 ಶೀಟ್ ತಕ್ಷಣ ಸೇವ್ ಮಾಡಿ'
                          : 'Download clean HD single + print sheet now'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOrderType('print')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        orderType === 'print'
                          ? 'bg-[#002970] text-white border-[#002970]'
                          : 'bg-white text-slate-800 border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-xs sm:text-sm">
                        <span>
                          {lang === 'kn' ? 'ಅಂಗಡಿಯಲ್ಲಿ ಪ್ರಿಂಟ್ ಆರ್ಡರ್' : 'Shop Print Pickup'}
                        </span>
                        <span className="font-mono text-amber-300 bg-black/20 px-2 py-0.5 rounded">
                          ₹{printFee}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          orderType === 'print' ? 'text-slate-200' : 'text-slate-500'
                        }`}
                      >
                        {lang === 'kn'
                          ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್‌ನಲ್ಲಿ ಪ್ರಿಂಟ್ ಪಡೆಯಿರಿ + HD ಫೈಲ್'
                          : 'Ready print at Dhanya Enterprises + HD file'}
                      </p>
                    </button>
                  </div>

                  <OnlinePayButton
                    lang={lang}
                    serviceId={orderType === 'print' ? 'photo-studio-print' : 'photo-studio-digital'}
                    amount={activeFee}
                    description={orderType === 'print' ? 'Passport Photo Print' : 'Passport Photo HD'}
                    customerName={clientProfile?.name}
                    customerPhone={pickupPhone || clientProfile?.phone}
                    customerEmail={clientProfile?.email}
                    verifiedPayment={verifiedOnlinePayment}
                    onVerified={(payment) => {
                      setVerifiedOnlinePayment(payment);
                      setUtrNumber(payment.paymentId);
                    }}
                    onClearVerified={() => setVerifiedOnlinePayment(null)}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-5 bg-white rounded-xl border border-slate-200 p-3 flex flex-col items-center text-center space-y-2">
                      <SmartPaytmQr
                        hasQrImage={Boolean(config?.hasQrImage)}
                        qrImgSrc={`/api/pan-portal/qr${qrVersion}`}
                        upiId={config?.upiId}
                        merchantName={config?.merchantName}
                        amount={activeFee}
                        note={orderType === 'print' ? 'Passport Photo Print' : 'Passport Photo HD'}
                        alt="Paytm QR Scanner"
                        className="w-40 h-40 object-contain rounded border border-slate-100 bg-white"
                        emptyFallback={
                          <div className="w-40 h-40 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-2 text-[11px] text-slate-600 gap-1">
                            <QrCode className="w-7 h-7 text-slate-400" aria-hidden="true" />
                            <span>
                              {lang === 'kn'
                                ? `Paytm / PhonePe: ${MOBILE_DISPLAY}`
                                : `Pay: ${MOBILE_DISPLAY}`}
                            </span>
                          </div>
                        }
                      />

                      {config?.upiId && (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(config.upiId);
                            setUpiCopied(true);
                            window.setTimeout(() => setUpiCopied(false), 1800);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-bold text-[#002970] bg-blue-50 border border-blue-200 rounded cursor-pointer"
                        >
                          <span>{config.upiId}</span>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          {upiCopied && <span>Copied</span>}
                        </button>
                      )}

                      {config?.upiId && (
                        <a
                          href={buildUpiUri({
                            upiId: config.upiId,
                            merchantName: config.merchantName,
                            amount: activeFee,
                            note: orderType === 'print' ? 'Passport Photo Print' : 'Passport Photo HD',
                          })}
                          className="w-full py-1.5 px-2.5 text-[11px] font-bold text-white bg-[#002970] hover:bg-blue-900 rounded-lg inline-flex items-center justify-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {lang === 'kn'
                              ? `Paytm / UPI ಆ್ಯಪ್ ₹${activeFee} ಪಾವತಿಸಿ`
                              : `Open UPI App to Pay ₹${activeFee}`}
                          </span>
                        </a>
                      )}
                    </div>

                    <div className="sm:col-span-7 space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {lang === 'kn' ? 'ಸಂಪರ್ಕ ಮೊಬೈಲ್ *' : 'Mobile Number *'}
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          required
                          value={pickupPhone}
                          onChange={(e) => setPickupPhone(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                        />
                      </div>

                      <CounterPaymentToggle
                        lang={lang}
                        mode={counterPayMode}
                        onChange={setCounterPayMode}
                      />

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {counterPayMode === 'paytm_swipe'
                            ? `Paytm Swipe ₹${activeFee} RRN / Auth Code *`
                            : `Paytm ₹${activeFee} UTR / Transaction ID *`}
                        </label>
                        <input
                          type="text"
                          required={!verifiedOnlinePayment}
                          value={utrNumber}
                          onChange={(e) => setUtrNumber(e.target.value)}
                          placeholder={
                            counterPayMode === 'paytm_swipe'
                              ? 'e.g. RRN / Approval Code'
                              : 'e.g. 432198765432'
                          }
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {lang === 'kn'
                            ? 'ಪೇಮೆಂಟ್ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ (ಐಚ್ಛಿಕ)'
                            : 'Payment Screenshot (Optional)'}
                        </label>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => setPaymentScreenshot(e.target.files?.[0] || null)}
                          className="block w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-[#002970]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submittingOrder}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                      >
                        {submittingOrder ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {orderType === 'print'
                            ? lang === 'kn'
                              ? `₹${activeFee} ಪಾವತಿ & ಪ್ರಿಂಟ್ ಆರ್ಡರ್ ಸಲ್ಲಿಸಿ`
                              : `Pay ₹${activeFee} & Order Print`
                            : lang === 'kn'
                            ? `₹${activeFee} ಪಾವತಿ & HD ಡೌನ್‌ಲೋಡ್ ಅನ್‌ಲಾಕ್ ಮಾಡಿ`
                            : `Pay ₹${activeFee} & Unlock HD Download`}
                        </span>
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
