import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Copy,
  CreditCard,
  FileText,
  Image as ImageIcon,
  Loader2,
  QrCode,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORY_TABS,
  CategoryId,
  Language,
  MOBILE_DISPLAY,
  SERVICES,
} from '../data/servicesData';
import type { ClientProfile } from './ClientPortal';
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
  otherServiceDefaultFee?: number;
  serviceFees?: Record<string, number>;
  upiId: string;
  merchantName: string;
  hasQrImage: boolean;
  updatedAt: string | null;
}

interface CitizenServicesDeskProps {
  lang: Language;
  clientToken: string;
  clientProfile: ClientProfile;
  onSubmitted: () => void;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
]);
const ALLOWED_EXTENSIONS = /\.(pdf|jpe?g|png|webp)$/i;
const MAX_PDF_BYTES = 8 * 1024 * 1024;
const MAX_RAW_IMAGE_BYTES = 18 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferNormalizedMime(file: File): string {
  const mime = file.type.trim().toLowerCase();
  if (mime === 'image/jpg' || mime === 'image/pjpeg') return 'image/jpeg';
  if (ALLOWED_MIME_TYPES.has(mime)) return mime;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

function isSupportedFile(file: File): boolean {
  const mime = file.type.trim().toLowerCase();
  if (ALLOWED_MIME_TYPES.has(mime)) return true;
  if ((!mime || mime === 'application/octet-stream') && ALLOWED_EXTENSIONS.test(file.name)) {
    return true;
  }
  return false;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  const mime = inferNormalizedMime(file);
  if (!mime.startsWith('image/')) return file;
  if (file.size <= 900 * 1024) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxEdge = 1600;
      let targetW = img.width;
      let targetH = img.height;
      if (targetW > maxEdge || targetH > maxEdge) {
        if (targetW >= targetH) {
          targetH = Math.round((targetH * maxEdge) / targetW);
          targetW = maxEdge;
        } else {
          targetW = Math.round((targetW * maxEdge) / targetH);
          targetH = maxEdge;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const cleanBase = file.name.replace(/\.[^.]+$/, '') || 'document';
          resolve(new File([blob], `${cleanBase}.jpg`, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.86
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

function fileToBase64(file: File): Promise<{ dataBase64: string; normalizedMime: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Read failed'));
        return;
      }
      const mime = inferNormalizedMime(file) || 'application/octet-stream';
      resolve({ dataBase64: result.slice(commaIdx + 1), normalizedMime: mime });
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

export function CitizenServicesDesk({
  lang,
  clientToken,
  clientProfile,
  onSubmitted,
}: CitizenServicesDeskProps) {
  const [catFilter, setCatFilter] = useState<CategoryId>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState<string>(SERVICES[0]?.id || 'msme');
  const [customServiceName, setCustomServiceName] = useState('');

  const [applicantName, setApplicantName] = useState(clientProfile.name);
  const [applicantPhone, setApplicantPhone] = useState(clientProfile.phone);
  const [village, setVillage] = useState('');
  const [notes, setNotes] = useState('');

  const [docSlots, setDocSlots] = useState<Array<File | null>>([null, null, null, null, null]);
  const [paymentScreenshot, setPaymentScreenshot] = useState<File | null>(null);
  const [includePayment, setIncludePayment] = useState(false);
  const [paidAmount, setPaidAmount] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [counterPayMode, setCounterPayMode] = useState<'paytm_qr' | 'paytm_swipe'>('paytm_qr');
  const [verifiedOnlinePayment, setVerifiedOnlinePayment] =
    useState<VerifiedOnlinePayment | null>(null);

  const [panConfig, setPanConfig] = useState<PanPortalConfig | null>(null);
  const [amountEditedByUser, setAmountEditedByUser] = useState(false);
  const [upiCopied, setUpiCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successRef, setSuccessRef] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/pan-portal/config')
        .then((res) => (res.ok ? (res.json() as Promise<PanPortalConfig>) : null))
        .catch(() => null),
      getPortalConfigFromCloud().catch(() => null),
    ]).then(([serverData, cloudData]) => {
      if (!active) return;
      if (serverData) {
        const mergedFees =
          cloudData?.serviceFees && Object.keys(cloudData.serviceFees).length > 0
            ? cloudData.serviceFees
            : serverData.serviceFees || {};
        setPanConfig({
          ...serverData,
          newPanFee: cloudData?.newPanFee ?? serverData.newPanFee,
          correctionPanFee: cloudData?.correctionPanFee ?? serverData.correctionPanFee,
          otherServiceDefaultFee:
            cloudData?.otherServiceDefaultFee ?? serverData.otherServiceDefaultFee ?? 0,
          serviceFees: mergedFees,
          upiId: cloudData?.upiId || serverData.upiId,
          merchantName: cloudData?.merchantName || serverData.merchantName,
        });
      } else if (cloudData) {
        setPanConfig({
          newPanFee: cloudData.newPanFee,
          correctionPanFee: cloudData.correctionPanFee,
          otherServiceDefaultFee: cloudData.otherServiceDefaultFee ?? 0,
          serviceFees: cloudData.serviceFees || {},
          upiId: cloudData.upiId,
          merchantName: cloudData.merchantName,
          hasQrImage: false,
          updatedAt: null,
        });
      }
    });
    const unsubCloud = subscribeToPortalConfigInCloud((cloudData) => {
      if (!active || !cloudData) return;
      setPanConfig((prev) => ({
        newPanFee: cloudData.newPanFee ?? prev?.newPanFee ?? 0,
        correctionPanFee: cloudData.correctionPanFee ?? prev?.correctionPanFee ?? 0,
        otherServiceDefaultFee:
          cloudData.otherServiceDefaultFee ?? prev?.otherServiceDefaultFee ?? 0,
        serviceFees: { ...(prev?.serviceFees || {}), ...(cloudData.serviceFees || {}) },
        upiId: cloudData.upiId || prev?.upiId || '',
        merchantName: cloudData.merchantName || prev?.merchantName || '',
        hasQrImage: prev?.hasQrImage ?? false,
        updatedAt: prev?.updatedAt ?? null,
      }));
    });
    return () => {
      active = false;
      unsubCloud();
    };
  }, []);

  const configuredServiceFee = useMemo(() => {
    if (!panConfig) return 0;
    if (selectedServiceId !== 'custom' && panConfig.serviceFees?.[selectedServiceId]) {
      return panConfig.serviceFees[selectedServiceId];
    }
    return panConfig.otherServiceDefaultFee || 0;
  }, [panConfig, selectedServiceId]);

  useEffect(() => {
    if (!amountEditedByUser) {
      setPaidAmount(configuredServiceFee > 0 ? String(configuredServiceFee) : '');
    }
  }, [configuredServiceFee, amountEditedByUser]);

  const filteredServices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return SERVICES.filter((svc) => {
      if (catFilter !== 'all' && svc.cat !== catFilter) return false;
      if (!q) return true;
      return (
        svc.nameKn.toLowerCase().includes(q) ||
        svc.nameEn.toLowerCase().includes(q) ||
        svc.keywords.toLowerCase().includes(q) ||
        svc.code.toLowerCase().includes(q)
      );
    });
  }, [catFilter, searchTerm]);

  const selectedService = useMemo(
    () => SERVICES.find((s) => s.id === selectedServiceId) || null,
    [selectedServiceId]
  );

  const validateAndPickFile = async (
    fileList: FileList | null,
    onValid: (f: File) => void
  ) => {
    const raw = fileList?.[0];
    if (!raw) return;
    setErrorMsg(null);

    if (!isSupportedFile(raw)) {
      setErrorMsg(
        lang === 'kn'
          ? 'PDF, JPG, PNG ಅಥವಾ WEBP ಫೈಲ್ ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
          : 'Please upload PDF, JPG, PNG, or WEBP files only.'
      );
      return;
    }

    const mime = inferNormalizedMime(raw);
    if (mime === 'application/pdf' && raw.size > MAX_PDF_BYTES) {
      setErrorMsg(
        lang === 'kn' ? 'PDF ಫೈಲ್ 8 MB ಗಿಂತ ಚಿಕ್ಕದಾಗಿರಬೇಕು.' : 'PDF file must be 8 MB or smaller.'
      );
      return;
    }
    if (mime.startsWith('image/') && raw.size > MAX_RAW_IMAGE_BYTES) {
      setErrorMsg(
        lang === 'kn' ? 'ಚಿತ್ರವು 18 MB ಗಿಂತ ಚಿಕ್ಕದಾಗಿರಬೇಕು.' : 'Image file must be 18 MB or smaller.'
      );
      return;
    }

    const processed = await compressImageIfNeeded(raw);
    if (processed.size > MAX_PDF_BYTES) {
      setErrorMsg(
        lang === 'kn' ? 'ಫೈಲ್ ಗಾತ್ರ 8 MB ಗಿಂತ ಹೆಚ್ಚಿದೆ.' : 'Processed file exceeds 8 MB.'
      );
      return;
    }
    onValid(processed);
  };

  const handleSubmitService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSuccessRef(null);

    const cleanName = applicantName.trim();
    const cleanPhone = applicantPhone.replace(/\D/g, '');
    if (cleanName.length < 2) {
      setErrorMsg(lang === 'kn' ? 'ದಯವಿಟ್ಟು ಹೆಸರನ್ನು ನಮೂದಿಸಿ.' : 'Please enter applicant name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.'
          : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }

    const serviceLabel =
      selectedServiceId === 'custom'
        ? customServiceName.trim()
        : selectedService
        ? lang === 'kn'
          ? selectedService.nameKn
          : selectedService.nameEn
        : '';

    if (!serviceLabel) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಸೇವೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಸೇವೆಯ ಹೆಸರು ಬರೆಯಿರಿ.'
          : 'Please select a service or enter custom service name.'
      );
      return;
    }

    const uploadedDocsCount = docSlots.filter(Boolean).length;
    if (uploadedDocsCount === 0) {
      setErrorMsg(
        lang === 'kn'
          ? 'ಕನಿಷ್ಠ 1 ಅಗತ್ಯ ದಾಖಲೆಯನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
          : 'Please upload at least 1 required document.'
      );
      return;
    }

    const cleanUtr = verifiedOnlinePayment?.paymentId || utrNumber.trim();
    const numericAmt = verifiedOnlinePayment?.amount || Number(paidAmount);
    const hasPayment = Boolean(verifiedOnlinePayment) || includePayment;
    if (includePayment && !verifiedOnlinePayment) {
      if (!Number.isFinite(numericAmt) || numericAmt < 1) {
        setErrorMsg(
          lang === 'kn'
            ? 'ದಯವಿಟ್ಟು ಪಾವತಿಸಿದ ಮೊತ್ತ (₹) ನಮೂದಿಸಿ.'
            : 'Please enter the paid amount (₹).'
        );
        return;
      }
      if (cleanUtr.length < 6) {
        setErrorMsg(
          lang === 'kn'
            ? 'ದಯವಿಟ್ಟು Paytm / UPI UTR ನಂಬರ್ ನಮೂದಿಸಿ.'
            : 'Please enter valid Paytm / UPI Transaction ID (UTR).'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const filesPayload: Array<{
        name: string;
        type: string;
        dataBase64: string;
        slotIndex: number;
      }> = [];

      for (let i = 0; i < docSlots.length; i += 1) {
        const f = docSlots[i];
        if (!f) continue;
        const encoded = await fileToBase64(f);
        filesPayload.push({
          name: f.name,
          type: encoded.normalizedMime,
          dataBase64: encoded.dataBase64,
          slotIndex: i,
        });
      }

      if (includePayment && paymentScreenshot) {
        const encoded = await fileToBase64(paymentScreenshot);
        filesPayload.push({
          name: `paytm-receipt-${paymentScreenshot.name}`,
          type: encoded.normalizedMime,
          dataBase64: encoded.dataBase64,
          slotIndex: 5,
        });
      }

      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientToken}`,
        },
        body: JSON.stringify({
          name: cleanName,
          phone: cleanPhone,
          email: clientProfile.email,
          serviceId: selectedServiceId === 'custom' ? 'other-service' : selectedServiceId,
          serviceLabel,
          village: village.trim(),
          notes: notes.trim(),
          ...(hasPayment
            ? {
                payment: verifiedOnlinePayment
                  ? {
                      method: verifiedOnlinePayment.method,
                      amount: verifiedOnlinePayment.amount,
                      transactionId: verifiedOnlinePayment.paymentId,
                      receiptToken: verifiedOnlinePayment.receiptToken,
                    }
                  : {
                      method: counterPayMode,
                      amount: Math.round(numericAmt),
                      transactionId: cleanUtr,
                    },
              }
            : {}),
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
              ? 'ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮರುಪ್ರಯತ್ನಿಸಿ.'
              : 'Could not submit application. Please retry.')
        );
        return;
      }

      if (data.batchId) {
        await saveApplicationToCloud({
          batchId: data.batchId,
          referenceId: data.referenceId,
          clientUserId: clientProfile.userId,
          name: cleanName,
          phone: cleanPhone,
          email: clientProfile.email,
          serviceId: selectedServiceId === 'custom' ? 'other-service' : selectedServiceId,
          serviceLabel,
          village: village.trim(),
          notes: notes.trim(),
          applicationType: 'standard',
          paymentAmount: hasPayment ? Math.round(numericAmt) : 0,
          paymentUtr: hasPayment ? cleanUtr : '',
          paymentMethod: verifiedOnlinePayment
            ? verifiedOnlinePayment.method
            : includePayment
            ? counterPayMode
            : 'none',
          fileNames: filesPayload.map((f) => f.name),
        }).catch(() => undefined);
      }

      setSuccessRef(data.referenceId);
      setDocSlots([null, null, null, null, null]);
      setPaymentScreenshot(null);
      setIncludePayment(false);
      setVerifiedOnlinePayment(null);
      setPaidAmount('');
      setUtrNumber('');
      setNotes('');
      onSubmitted();
    } catch {
      setErrorMsg(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const slotTitles = lang === 'kn'
    ? [
        'ದಾಖಲೆ 1 (ಆಧಾರ್ / ಪ್ರಮುಖ ದಾಖಲೆ) *',
        'ದಾಖಲೆ 2 (ಫೋಟೋ / ಪಾಸ್‌ಬುಕ್)',
        'ದಾಖಲೆ 3 (ಅರ್ಜಿ / ಪೂರಕ ಪ್ರತಿ)',
        'ದಾಖಲೆ 4 (ಹೆಚ್ಚುವರಿ ದಾಖಲೆ)',
        'ದಾಖಲೆ 5 (ಇತರೆ ದಾಖಲೆ)',
      ]
    : [
        'Document 1 (Aadhaar / Primary Doc) *',
        'Document 2 (Photo / Passbook)',
        'Document 3 (Supporting Doc)',
        'Document 4 (Additional Doc)',
        'Document 5 (Extra Doc)',
      ];

  const qrVersion = panConfig?.updatedAt ? `?v=${encodeURIComponent(panConfig.updatedAt)}` : '';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="bg-[#0A1E3D] text-white px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-amber-300" aria-hidden="true" />
            <span>
              {lang === 'kn'
                ? 'ಎಲ್ಲಾ ಆನ್‌ಲೈನ್ ಸೇವೆಗಳಿಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ (40+ ಸೇವೆಗಳು)'
                : 'Apply for Any Online & e-Seva Service (40+ Services)'}
            </span>
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            {lang === 'kn'
              ? 'ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ, ಅಗತ್ಯ ದಾಖಲೆಗಳ ಪಟ್ಟಿಯನ್ನು ನೋಡಿ ನೇರವಾಗಿ ಸಲ್ಲಿಸಿ.'
              : 'Select any service below, check required documents, and upload directly from your account.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmitService} className="p-5 sm:p-6 space-y-6">
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
          >
            {errorMsg}
          </div>
        )}

        {successRef && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-emerald-950 space-y-1">
              <p className="font-bold text-sm">
                {lang === 'kn'
                  ? 'ಸೇವಾ ಅರ್ಜಿ ಯಶಸ್ವಿಯಾಗಿ ಸಲ್ಲಿಸಲಾಗಿದೆ!'
                  : 'Service Application Submitted Successfully!'}
              </p>
              <p>
                Ref ID:{' '}
                <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-300">
                  {successRef}
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Step 1: Filter & Select Service */}
        <div className="space-y-3 bg-[#F3F6FA] border border-slate-200 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs sm:text-sm font-bold text-[#0A1E3D]">
              {lang === 'kn' ? '1. ಸೇವೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ *' : '1. Choose Service *'}
            </label>
            <div className="relative w-full sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={lang === 'kn' ? 'ಸೇವೆ ಹುಡುಕಿ...' : 'Search service...'}
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCatFilter(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-md border cursor-pointer transition-colors ${
                  catFilter === tab.id
                    ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-blue-800/40'
                }`}
              >
                {lang === 'kn' ? tab.kn : tab.en}
              </button>
            ))}
          </div>

          <select
            value={selectedServiceId}
            onChange={(e) => {
              setSelectedServiceId(e.target.value);
              setAmountEditedByUser(false);
            }}
            className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
          >
            {filteredServices.map((svc) => (
              <option key={svc.id} value={svc.id}>
                {svc.code} — {lang === 'kn' ? svc.nameKn : svc.nameEn}
              </option>
            ))}
            <option value="custom">
              {lang === 'kn' ? 'ಇತರೆ ಸೇವೆ (ನಾನೇ ಹೆಸರು ಬರೆಯುತ್ತೇನೆ)' : 'Other Custom Service'}
            </option>
          </select>

          {selectedServiceId === 'custom' ? (
            <input
              type="text"
              value={customServiceName}
              onChange={(e) => setCustomServiceName(e.target.value)}
              placeholder={
                lang === 'kn'
                  ? 'ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆಯ ಹೆಸರು ಬರೆಯಿರಿ...'
                  : 'Enter service name you want to apply for...'
              }
              className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900"
            />
          ) : selectedService ? (
            <div className="bg-white border border-blue-200 rounded-lg p-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#0A1E3D]">
                  {lang === 'kn' ? 'ಬೇಕಾಗುವ ದಾಖಲೆಗಳು:' : 'Required Documents Checklist:'}
                </span>
                <span className="font-mono text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  {lang === 'kn' ? selectedService.timeKn : selectedService.timeEn}
                </span>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-slate-700">
                {(lang === 'kn' ? selectedService.docsKn : selectedService.docsEn).map((doc, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {/* Step 2: Applicant Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'kn' ? 'ಅರ್ಜಿದಾರರ ಹೆಸರು *' : 'Applicant Name *'}
            </label>
            <input
              type="text"
              required
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'kn' ? 'ಮೊಬೈಲ್ ನಂಬರ್ *' : 'Mobile Number *'}
            </label>
            <input
              type="tel"
              inputMode="numeric"
              required
              value={applicantPhone}
              onChange={(e) => setApplicantPhone(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'kn' ? 'ಗ್ರಾಮ / ಊರು' : 'Village / Town'}
            </label>
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder={lang === 'kn' ? 'ಉದಾ: ಪಿರಿಯಾಪಟ್ಟಣ' : 'e.g. Periyapatna'}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'kn' ? 'ಹೆಚ್ಚುವರಿ ಸೂಚನೆ / ವಿವರ' : 'Notes / Details'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'kn' ? 'ಬೇಕಾದ ಮಾಹಿತಿ ಬರೆಯಿರಿ' : 'Any specific details'}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
          </div>
        </div>

        {/* Step 3: Upload Documents (Slots 0..4) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0A1E3D]">
              {lang === 'kn'
                ? '2. ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (PDF / JPG / PNG)'
                : '2. Upload Required Documents (PDF / JPG / PNG)'}
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              {docSlots.filter(Boolean).length}/5
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {docSlots.map((file, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                  file ? 'bg-emerald-50/70 border-emerald-300' : 'bg-[#F3F6FA] border-slate-200'
                }`}
              >
                <div className="text-xs font-bold text-slate-800">{slotTitles[idx]}</div>
                {file ? (
                  <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-2 rounded-lg border border-emerald-200">
                    <div className="flex items-center gap-2 min-w-0">
                      {file.type === 'application/pdf' ? (
                        <FileText className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-blue-800 shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-900 truncate">
                          {file.name}
                        </p>
                        <p className="text-[10px] font-mono text-slate-500">
                          {formatBytes(file.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDocSlots((prev) => prev.map((item, i) => (i === idx ? null : item)))
                      }
                      aria-label="Remove file"
                      className="p-1 text-slate-500 hover:text-red-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-1.5 py-3 px-3 bg-white hover:bg-blue-50 border border-dashed border-slate-300 rounded-lg text-xs font-semibold text-blue-900 cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{lang === 'kn' ? 'ಫೈಲ್ ಆಯ್ಕೆಮಾಡಿ' : 'Choose File'}</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      className="hidden"
                      onChange={(e) =>
                        void validateAndPickFile(e.target.files, (f) =>
                          setDocSlots((prev) => prev.map((item, i) => (i === idx ? f : item)))
                        )
                      }
                    />
                  </label>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Optional Paytm QR Payment Section */}
        <div className="rounded-xl border border-blue-200 bg-[#F3F8FF] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#002970] cursor-pointer">
              <input
                type="checkbox"
                checked={includePayment}
                onChange={(e) => setIncludePayment(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300"
              />
              <span>
                {lang === 'kn'
                  ? 'ನಾನು Paytm QR ಮೂಲಕ ಶುಲ್ಕ ಪಾವತಿಸಿದ್ದೇನೆ (UTR ನಮೂದಿಸಲು ಟಿಕ್ ಮಾಡಿ)'
                  : 'I Paid via Paytm QR — Enter UTR & Receipt (Optional)'}
              </span>
            </label>
            {configuredServiceFee > 0 && (
              <span className="font-mono text-xs font-extrabold text-white bg-[#002970] px-2.5 py-1 rounded-md">
                {lang === 'kn' ? `ಸೇವಾ ಶುಲ್ಕ: ₹${configuredServiceFee}` : `Fee: ₹${configuredServiceFee}`}
              </span>
            )}
          </div>

          <OnlinePayButton
            lang={lang}
            serviceId={selectedServiceId === 'custom' ? 'other-service' : selectedServiceId}
            amount={Number(paidAmount) > 0 ? Math.round(Number(paidAmount)) : configuredServiceFee}
            description={
              selectedServiceId === 'custom'
                ? customServiceName.trim() || 'Dhanya Enterprises Service'
                : selectedService?.nameEn || 'Dhanya Enterprises Service'
            }
            customerName={clientProfile.name}
            customerPhone={clientProfile.phone}
            customerEmail={clientProfile.email}
            verifiedPayment={verifiedOnlinePayment}
            onVerified={(payment) => {
              setVerifiedOnlinePayment(payment);
              setIncludePayment(true);
              setPaidAmount(String(payment.amount));
              setUtrNumber(payment.paymentId);
            }}
            onClearVerified={() => setVerifiedOnlinePayment(null)}
          />

          {(includePayment || Boolean(panConfig?.hasQrImage) || Boolean(panConfig?.upiId)) && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-blue-200">
              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-3 flex flex-col items-center text-center space-y-2">
                {(() => {
                  const qrAmount =
                    Number(paidAmount) > 0
                      ? Math.round(Number(paidAmount))
                      : configuredServiceFee > 0
                      ? configuredServiceFee
                      : undefined;
                  const noteLabel =
                    selectedServiceId === 'custom'
                      ? customServiceName.trim() || 'e-Seva Service'
                      : selectedService?.nameEn || 'Dhanya Enterprises e-Seva';
                  const deepLink =
                    panConfig?.upiId && qrAmount
                      ? buildUpiUri({
                          upiId: panConfig.upiId,
                          merchantName: panConfig.merchantName,
                          amount: qrAmount,
                          note: noteLabel,
                        })
                      : '';
                  return (
                    <>
                      <SmartPaytmQr
                        hasQrImage={Boolean(panConfig?.hasQrImage)}
                        qrImgSrc={`/api/pan-portal/qr${qrVersion}`}
                        upiId={panConfig?.upiId}
                        merchantName={panConfig?.merchantName}
                        amount={qrAmount}
                        note={noteLabel}
                        alt="Paytm QR Scanner"
                        className="w-40 h-40 object-contain rounded-lg border border-slate-100 bg-white"
                        emptyFallback={
                          <div className="w-40 h-40 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-2 text-[11px] text-slate-600 gap-1">
                            <QrCode className="w-7 h-7 text-slate-400" aria-hidden="true" />
                            <span>
                              {lang === 'kn' ? `Paytm / PhonePe: ${MOBILE_DISPLAY}` : `Pay: ${MOBILE_DISPLAY}`}
                            </span>
                          </div>
                        }
                      />

                      {panConfig?.upiId && (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(panConfig.upiId);
                            setUpiCopied(true);
                            window.setTimeout(() => setUpiCopied(false), 1800);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-bold text-[#002970] bg-blue-50 border border-blue-200 rounded cursor-pointer"
                        >
                          <span>{panConfig.upiId}</span>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          {upiCopied && <span>Copied</span>}
                        </button>
                      )}

                      {deepLink && (
                        <a
                          href={deepLink}
                          className="w-full py-1.5 px-2.5 text-[11px] font-bold text-white bg-[#002970] hover:bg-blue-900 rounded-lg inline-flex items-center justify-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {lang === 'kn'
                              ? `Paytm / UPI ಆ್ಯಪ್ ₹${qrAmount} ಪಾವತಿಸಿ`
                              : `Open UPI App to Pay ₹${qrAmount}`}
                          </span>
                        </a>
                      )}
                    </>
                  );
                })()}
              </div>

              {includePayment ? (

              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'kn' ? 'ಪಾವತಿಸಿದ ಮೊತ್ತ (₹) *' : 'Paid Amount (₹) *'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50000}
                    required={includePayment && !verifiedOnlinePayment}
                    value={paidAmount}
                    onChange={(e) => {
                      setAmountEditedByUser(true);
                      setPaidAmount(e.target.value);
                    }}
                    placeholder="e.g. 150"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <CounterPaymentToggle
                    lang={lang}
                    mode={counterPayMode}
                    onChange={setCounterPayMode}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {counterPayMode === 'paytm_swipe'
                      ? lang === 'kn'
                        ? 'Paytm ಸ್ಲಿಪ್ RRN / Approval Code *'
                        : 'Paytm Slip RRN / Approval Code *'
                      : lang === 'kn'
                      ? 'Paytm / UPI UTR ನಂಬರ್ *'
                      : 'Paytm / UPI UTR Number *'}
                  </label>
                  <input
                    type="text"
                    required={includePayment && !verifiedOnlinePayment}
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value)}
                    placeholder={
                      counterPayMode === 'paytm_swipe'
                        ? 'e.g. RRN / Auth Code'
                        : 'e.g. 432198765432'
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'kn'
                      ? 'ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಅಪ್‌ಲೋಡ್ (ಐಚ್ಛಿಕ)'
                      : 'Upload Payment Screenshot (Optional)'}
                  </label>
                  {paymentScreenshot ? (
                    <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-300 rounded-lg px-3 py-2">
                      <span className="text-xs font-semibold text-emerald-900 truncate">
                        {paymentScreenshot.name} ({formatBytes(paymentScreenshot.size)})
                      </span>
                      <button
                        type="button"
                        onClick={() => setPaymentScreenshot(null)}
                        className="text-red-700 hover:underline text-xs font-bold cursor-pointer"
                      >
                        {lang === 'kn' ? 'ತೆಗೆಯಿರಿ' : 'Remove'}
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 py-2.5 px-3 bg-white hover:bg-blue-50 border border-dashed border-blue-300 rounded-lg text-xs font-bold text-[#002970] cursor-pointer">
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {lang === 'kn' ? 'ಪೇಮೆಂಟ್ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಆಯ್ಕೆಮಾಡಿ' : 'Choose Payment Screenshot'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        className="hidden"
                        onChange={(e) =>
                          void validateAndPickFile(e.target.files, (f) => setPaymentScreenshot(f))
                        }
                      />
                    </label>
                  )}
                </div>
              </div>
              ) : (
                <div className="lg:col-span-8 flex flex-col justify-center bg-white/80 rounded-xl border border-blue-100 p-4 text-xs text-slate-700 space-y-1.5">
                  <p className="font-bold text-[#002970]">
                    {lang === 'kn'
                      ? 'Paytm / PhonePe / GPay ಮೂಲಕ ಪಾವತಿ ಮಾಡಲು ಎಡಭಾಗದ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ'
                      : 'Scan the Paytm / UPI QR on the left to pay service fee'}
                  </p>
                  <p className="text-slate-600">
                    {lang === 'kn'
                      ? 'ಪಾವತಿ ಮಾಡಿದ ನಂತರ ಮೇಲಿನ ಬಾಕ್ಸ್ ಟಿಕ್ ಮಾಡಿ UTR ನಂಬರ್ ಮತ್ತು ರಶೀದಿ ಹಾಕಬಹುದು (ಅಥವಾ ಕಚೇರಿಯಲ್ಲಿ ಪಾವತಿಸಬಹುದು).'
                      : 'After paying, tick the checkbox above to enter your UTR number and attach receipt (optional).'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {lang === 'kn' ? 'ಸೇವಾ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ' : 'Submit Service Application'}
          </span>
        </button>
      </form>
    </div>
  );
}
