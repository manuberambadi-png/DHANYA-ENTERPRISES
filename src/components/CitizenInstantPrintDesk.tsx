import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Baby,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileBadge2,
  FileText,
  IdCard,
  Loader2,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  INSTANT_PRINT_DEFAULTS,
  INSTANT_PRINT_SERVICES,
  InstantServiceKey,
  Language,
} from '../data/servicesData';
import type { ClientProfile } from './ClientPortal';
import { getPortalConfigFromCloud, saveApplicationToCloud } from '../utils/cloudPortalStore';
import { SmartPaytmQr } from './SmartPaytmQr';
import { buildUpiUri } from '../utils/upiQr';

interface PanPortalConfigResponse {
  serviceFees?: Record<string, number>;
  upiId: string;
  merchantName: string;
  hasQrImage: boolean;
  updatedAt: string | null;
}

interface DeliveredFileItem {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  slotIndex: number;
  isDeliveredResult?: boolean;
}

interface InstantSubmissionReceipt {
  batchId: string;
  referenceId: string;
  serviceId: InstantServiceKey;
  serviceLabel: string;
  amount: number;
  status: 'pending' | 'completed';
  lookupNumber: string;
  extraInfo?: string;
  transactionId: string;
  deliveredResult?: {
    resultText?: string;
    fileId?: string;
    deliveredAt: string;
  };
  files: DeliveredFileItem[];
}

interface CitizenInstantPrintDeskProps {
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

function getServiceIcon(id: InstantServiceKey) {
  switch (id) {
    case 'ration-print':
      return FileBadge2;
    case 'voter-print':
      return IdCard;
    case 'aadhaar-pan-find':
      return Search;
    case 'birth-cert':
      return Baby;
    case 'death-cert':
      return FileText;
  }
}

export function CitizenInstantPrintDesk({
  lang,
  clientToken,
  clientProfile,
  onSubmitted,
}: CitizenInstantPrintDeskProps) {
  const [selectedServiceId, setSelectedServiceId] = useState<InstantServiceKey>('ration-print');
  const [applicantName, setApplicantName] = useState(clientProfile.name);
  const [applicantPhone, setApplicantPhone] = useState(clientProfile.phone);
  const [lookupNumber, setLookupNumber] = useState('');
  const [extraInfo, setExtraInfo] = useState('');

  const [utrNumber, setUtrNumber] = useState('');
  const [paymentScreenshot, setPaymentScreenshot] = useState<File | null>(null);

  const [config, setConfig] = useState<PanPortalConfigResponse>({
    serviceFees: {},
    upiId: '',
    merchantName: 'Dhanya Enterprises',
    hasQrImage: false,
    updatedAt: null,
  });
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<InstantSubmissionReceipt | null>(null);
  const [pollingStatus, setPollingStatus] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [copiedResult, setCopiedResult] = useState(false);

  useEffect(() => {
    setApplicantName(clientProfile.name);
    setApplicantPhone(clientProfile.phone);
  }, [clientProfile.name, clientProfile.phone]);

  useEffect(() => {
    let active = true;
    setLoadingConfig(true);
    Promise.all([
      fetch('/api/pan-portal/config')
        .then((r) => (r.ok ? (r.json() as Promise<PanPortalConfigResponse>) : null))
        .catch(() => null),
      getPortalConfigFromCloud().catch(() => null),
    ])
      .then(([serverCfg, cloudCfg]) => {
        if (!active) return;
        const mergedFees: Record<string, number> = {
          ...(cloudCfg?.serviceFees || {}),
          ...(serverCfg?.serviceFees || {}),
        };
        setConfig({
          serviceFees: mergedFees,
          upiId: serverCfg?.upiId || cloudCfg?.upiId || '',
          merchantName: serverCfg?.merchantName || cloudCfg?.merchantName || 'Dhanya Enterprises',
          hasQrImage: Boolean(serverCfg?.hasQrImage),
          updatedAt: serverCfg?.updatedAt || null,
        });
      })
      .finally(() => {
        if (active) setLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const getFeeForService = useCallback(
    (id: InstantServiceKey): number => {
      const configured = config.serviceFees?.[id];
      if (typeof configured === 'number' && configured > 0) {
        return Math.round(configured);
      }
      return INSTANT_PRINT_DEFAULTS[id];
    },
    [config.serviceFees]
  );

  const activeService = useMemo(
    () => INSTANT_PRINT_SERVICES.find((s) => s.id === selectedServiceId) || INSTANT_PRINT_SERVICES[0],
    [selectedServiceId]
  );

  const currentFee = getFeeForService(activeService.id);

  const upiDeepLink = useMemo(() => {
    if (!config.upiId) return '';
    return buildUpiUri({
      upiId: config.upiId,
      merchantName: config.merchantName,
      amount: currentFee,
      note: `Dhanya ${activeService.titleEn.slice(0, 28)}`,
    });
  }, [config.upiId, config.merchantName, currentFee, activeService.titleEn]);

  const checkLiveStatus = useCallback(async () => {
    if (!activeReceipt || !clientToken) return;
    setPollingStatus(true);
    try {
      const res = await fetch('/api/client/submissions', {
        headers: { Authorization: `Bearer ${clientToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        submissions?: Array<{
          batchId: string;
          status: 'pending' | 'completed';
          deliveredResult?: { resultText?: string; fileId?: string; deliveredAt: string };
          files: DeliveredFileItem[];
        }>;
      };
      const matched = data.submissions?.find((s) => s.batchId === activeReceipt.batchId);
      if (matched) {
        setActiveReceipt((prev) =>
          prev
            ? {
                ...prev,
                status: matched.status,
                deliveredResult: matched.deliveredResult || prev.deliveredResult,
                files: matched.files || prev.files,
              }
            : null
        );
      }
    } catch {
      // ignore poll hiccup
    } finally {
      setPollingStatus(false);
    }
  }, [activeReceipt, clientToken]);

  useEffect(() => {
    if (!activeReceipt || activeReceipt.status === 'completed') return;
    const timer = window.setInterval(() => {
      void checkLiveStatus();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeReceipt, checkLiveStatus]);

  const handleDownloadOrPrintFile = async (
    batchId: string,
    file: DeliveredFileItem,
    mode: 'download' | 'print'
  ) => {
    setDownloadingId(`${file.fileId}:${mode}`);
    try {
      const res = await fetch(
        `/api/client/submissions/${encodeURIComponent(batchId)}/file/${encodeURIComponent(
          file.fileId
        )}${mode === 'print' ? '?inline=1' : ''}`,
        { headers: { Authorization: `Bearer ${clientToken}` } }
      );
      if (!res.ok) return;
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);

      if (mode === 'download') {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = file.originalName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 6000);
        return;
      }

      // Print inline via hidden iframe so citizen stays cleanly inside portal
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = blobUrl;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          // fallback: trigger download if browser blocks PDF iframe printing
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = file.originalName;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
        setTimeout(() => {
          iframe.remove();
          URL.revokeObjectURL(blobUrl);
        }, 60000);
      };
      document.body.appendChild(iframe);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const cleanName = applicantName.trim();
    const cleanPhone = applicantPhone.replace(/\D/g, '').slice(-10);
    const cleanNumber = lookupNumber.trim();
    const cleanUtr = utrNumber.trim();

    if (cleanName.length < 2) {
      setErrorMsg(lang === 'kn' ? 'ದಯವಿಟ್ಟು ಅರ್ಜಿದಾರರ ಹೆಸರು ನಮೂದಿಸಿ.' : 'Please enter applicant name.');
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      setErrorMsg(
        lang === 'kn' ? 'ದಯವಿಟ್ಟು 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ನಂಬರ್ ನಮೂದಿಸಿ.' : 'Enter a valid 10-digit mobile number.'
      );
      return;
    }
    if (selectedServiceId === 'aadhaar-pan-find') {
      if (cleanNumber.replace(/\D/g, '').length !== 12) {
        setErrorMsg(
          lang === 'kn'
            ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ 12 ಅಂಕಿಯ ಆಧಾರ್ ನಂಬರ್ ನಮೂದಿಸಿ.'
            : 'Please enter a valid 12-digit Aadhaar number.'
        );
        return;
      }
    } else if (cleanNumber.length < 3) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಅಗತ್ಯ ಕಾರ್ಡ್ / ನೋಂದಣಿ ನಂಬರ್ ನಮೂದಿಸಿ.'
          : 'Please enter the required card or registration number.'
      );
      return;
    }
    if (cleanUtr.length < 6) {
      setErrorMsg(
        lang === 'kn'
          ? `ದಯವಿಟ್ಟು ₹${currentFee} Paytm ಪಾವತಿ ಮಾಡಿ 12 ಅಂಕಿಯ UTR / Transaction ID ನಮೂದಿಸಿ.`
          : `Please pay ₹${currentFee} via Paytm QR and enter your Transaction ID (UTR).`
      );
      return;
    }

    setSubmitting(true);
    try {
      let encodedScreenshot:
        | { name: string; type: string; dataBase64: string }
        | undefined;
      if (paymentScreenshot) {
        const encoded = await fileToBase64(paymentScreenshot);
        encodedScreenshot = {
          name: paymentScreenshot.name,
          type: encoded.normalizedMime,
          dataBase64: encoded.dataBase64,
        };
      }

      const res = await fetch('/api/client/instant-service/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientToken}`,
        },
        body: JSON.stringify({
          serviceId: selectedServiceId,
          applicantName: cleanName,
          phone: cleanPhone,
          lookupNumber: cleanNumber,
          extraInfo: extraInfo.trim(),
          payment: {
            transactionId: cleanUtr,
            ...(encodedScreenshot ? { screenshot: encodedScreenshot } : {}),
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        batchId?: string;
        referenceId?: string;
        serviceId?: InstantServiceKey;
        serviceLabel?: string;
        amount?: number;
        status?: 'pending' | 'completed';
        instantDetails?: { lookupNumber: string; extraInfo?: string };
        deliveredResult?: { resultText?: string; fileId?: string; deliveredAt: string };
        files?: DeliveredFileItem[];
        error?: string;
      };

      if (!res.ok || !data.batchId || !data.referenceId) {
        setErrorMsg(
          data.error ||
            (lang === 'kn' ? 'ವಿನಂತಿ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not submit request.')
        );
        return;
      }

      // Backup application metadata to Firestore if Google Cloud linked
      await saveApplicationToCloud({
        batchId: data.batchId,
        referenceId: data.referenceId,
        clientUserId: clientProfile.userId,
        name: cleanName,
        phone: cleanPhone,
        email: clientProfile.email,
        serviceId: selectedServiceId,
        serviceLabel: data.serviceLabel || (lang === 'kn' ? activeService.titleKn : activeService.titleEn),
        notes: `${cleanNumber}${extraInfo.trim() ? ` · ${extraInfo.trim()}` : ''}`,
        applicationType: 'standard',
        paymentAmount: data.amount || currentFee,
        paymentUtr: cleanUtr,
        paymentMethod: 'paytm_qr',
        fileNames: (data.files || []).map((f) => f.originalName),
      }).catch(() => undefined);

      setActiveReceipt({
        batchId: data.batchId,
        referenceId: data.referenceId,
        serviceId: selectedServiceId,
        serviceLabel: data.serviceLabel || (lang === 'kn' ? activeService.titleKn : activeService.titleEn),
        amount: data.amount || currentFee,
        status: data.status || 'pending',
        lookupNumber: data.instantDetails?.lookupNumber || cleanNumber,
        extraInfo: data.instantDetails?.extraInfo || extraInfo.trim(),
        transactionId: cleanUtr,
        deliveredResult: data.deliveredResult,
        files: data.files || [],
      });

      setLookupNumber('');
      setExtraInfo('');
      setUtrNumber('');
      setPaymentScreenshot(null);
      onSubmitted();
    } catch {
      setErrorMsg(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (activeReceipt) {
    const deliveredFiles = activeReceipt.files.filter((f) => f.isDeliveredResult);
    const receiptServiceMeta =
      INSTANT_PRINT_SERVICES.find((s) => s.id === activeReceipt.serviceId) || activeService;
    const isCompleted = activeReceipt.status === 'completed';

    return (
      <div className="bg-white rounded-2xl border-2 border-emerald-500 p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              {isCompleted ? (
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Clock className="w-6 h-6 text-amber-700" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-xs font-mono font-bold text-emerald-800">
                {activeReceipt.referenceId} · Paytm ₹{activeReceipt.amount} (UTR:{' '}
                {activeReceipt.transactionId})
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                {isCompleted
                  ? lang === 'kn'
                    ? receiptServiceMeta.resultHeadingKn
                    : receiptServiceMeta.resultHeadingEn
                  : lang === 'kn'
                  ? 'ಪಾವತಿ ಯಶಸ್ವಿಯಾಗಿದೆ — ನಿಮ್ಮ ಪ್ರಿಂಟ್ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ'
                  : 'Payment Received — Preparing Your Print'}
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                {lang === 'kn' ? 'ನಮೂದಿಸಿದ ನಂಬರ್:' : 'Entered Number:'}{' '}
                <span className="font-mono font-bold text-slate-900">
                  {activeReceipt.lookupNumber}
                </span>
              </p>
            </div>
          </div>

          {!isCompleted && (
            <button
              type="button"
              onClick={() => void checkLiveStatus()}
              disabled={pollingStatus}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#0A1E3D] bg-[#F3F6FA] hover:bg-slate-200 border border-slate-300 rounded-lg cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${pollingStatus ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{lang === 'kn' ? 'ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ' : 'Check Now'}</span>
            </button>
          )}
        </div>

        {isCompleted ? (
          <div className="space-y-4">
            {activeReceipt.deliveredResult?.resultText && (
              <div className="rounded-xl bg-emerald-50 border-2 border-emerald-400 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-emerald-900">
                    {lang === 'kn'
                      ? 'ಪತ್ತೆಯಾದ ವಿವರ / ಅಧಿಕೃತ ಫಲಿತಾಂಶ:'
                      : 'Verified Output / Found Result:'}
                  </p>
                  <p className="text-xl sm:text-2xl font-mono font-extrabold text-slate-950 tracking-wider mt-1">
                    {activeReceipt.deliveredResult.resultText}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(
                      activeReceipt.deliveredResult?.resultText || ''
                    );
                    setCopiedResult(true);
                    setTimeout(() => setCopiedResult(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {copiedResult
                      ? lang === 'kn'
                        ? 'ಕಾಪಿ ಆಗಿದೆ'
                        : 'Copied'
                      : lang === 'kn'
                      ? 'ಕಾಪಿ ಮಾಡಿ'
                      : 'Copy Result'}
                  </span>
                </button>
              </div>
            )}

            {deliveredFiles.length > 0 && (
              <div className="space-y-2.5">
                {deliveredFiles.map((file) => (
                  <div
                    key={file.fileId}
                    className="rounded-xl bg-[#F3F8FF] border border-blue-300 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#0A1E3D] text-amber-300 flex items-center justify-center shrink-0">
                        <Printer className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {file.originalName}
                        </p>
                        <p className="text-xs text-slate-600">
                          {lang === 'kn'
                            ? 'ಪ್ರಿಂಟ್ ಮತ್ತು PDF ಡೌನ್‌ಲೋಡ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ'
                            : 'Ready for direct Print & Download'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={downloadingId !== null}
                        onClick={() =>
                          void handleDownloadOrPrintFile(activeReceipt.batchId, file, 'print')
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-xl cursor-pointer"
                      >
                        <Printer className="w-4 h-4 text-amber-300" aria-hidden="true" />
                        <span>{lang === 'kn' ? 'ಈಗಲೇ ಪ್ರಿಂಟ್ ಮಾಡಿ' : 'Print Now'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={downloadingId !== null}
                        onClick={() =>
                          void handleDownloadOrPrintFile(activeReceipt.batchId, file, 'download')
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>{lang === 'kn' ? 'ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' : 'Download'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 space-y-2 text-xs text-amber-950">
            <p className="font-bold flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-700 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'kn'
                  ? 'ಪಾವತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ! ನಿಮ್ಮ ನಂಬರ್ ಪರಿಶೀಲಿಸಿ ಪ್ರಿಂಟ್ / PDF ತಕ್ಷಣ ಇಲ್ಲಿಯೇ ಅನ್‌ಲಾಕ್ ಆಗುತ್ತದೆ.'
                  : 'Payment confirmed! Your verified Print PDF / result will automatically unlock right here as soon as generated.'}
              </span>
            </p>
            <p className="text-amber-900">
              {lang === 'kn'
                ? 'ಈ ಪುಟವನ್ನು ಮುಚ್ಚಿದರೂ ಸಹ, ಕೆಳಗಿನ "ನೀವು ಸಲ್ಲಿಸಿದ ಅರ್ಜಿಗಳು" ಪಟ್ಟಿಯಲ್ಲಿ ನಿಮ್ಮ ಪ್ರಿಂಟ್ ಯಾವಾಗ ಬೇಕಾದರೂ ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
                : 'Even if you close this screen, your ready print file remains downloadable anytime under "Your Submitted Applications" below.'}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-800 bg-[#F3F6FA] hover:bg-slate-200 border border-slate-300 rounded-xl cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'kn' ? 'ರಸೀದಿ ಪ್ರಿಂಟ್' : 'Print Receipt'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveReceipt(null)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-xl cursor-pointer"
          >
            <span>{lang === 'kn' ? 'ಮತ್ತೊಂದು ಪ್ರಿಂಟ್ ಸೇವೆ ಸಲ್ಲಿಸಿ' : 'Request Another Print'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="bg-[#0A1E3D] text-white px-5 sm:px-6 py-4 border-b-2 border-amber-400 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold text-amber-300">
            {lang === 'kn'
              ? 'ನಾಗರಿಕ ತ್ವರಿತ ಪ್ರಿಂಟ್ & ಪ್ರಮಾಣ ಪತ್ರ ಡೆಸ್ಕ್ · ನಂಬರ್ ನಮೂದಿಸಿ ಪ್ರಿಂಟ್ ಪಡೆಯಿರಿ'
              : 'CITIZEN INSTANT PRINT & CERTIFICATE DESK'}
          </p>
          <h2 className="text-base sm:text-lg font-bold">
            {lang === 'kn'
              ? 'ರೇಷನ್ ಪ್ರಿಂಟ್, ವೋಟರ್ ಪ್ರಿಂಟ್, ಆಧಾರ್-ಪ್ಯಾನ್ ಪತ್ತೆ, ಜನನ & ಮರಣ ಪ್ರಮಾಣ ಪತ್ರ'
              : 'Ration Print, Voter Print, Aadhaar-PAN Find, Birth & Death Certificates'}
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-3 py-1 rounded-lg">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{lang === 'kn' ? 'Paytm ಪಾವತಿ ನಂತರ ಸ್ವಯಂ ಅನ್‌ಲಾಕ್' : 'Auto-Unlock After Payment'}</span>
        </span>
      </div>

      {/* 5 Instant Services Price & Selector Grid */}
      <div className="p-5 sm:p-6 bg-[#F3F6FA] border-b border-slate-200">
        <p className="text-xs font-bold text-slate-700 mb-3">
          {lang === 'kn'
            ? '1. ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆ ಆಯ್ಕೆಮಾಡಿ (ನಿಗದಿತ ಶುಲ್ಕ ಸಹಿತ):'
            : '1. Choose Service (Fixed Service Fee Included):'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {INSTANT_PRINT_SERVICES.map((svc) => {
            const Icon = getServiceIcon(svc.id);
            const fee = getFeeForService(svc.id);
            const isSelected = selectedServiceId === svc.id;
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => {
                  setSelectedServiceId(svc.id);
                  setErrorMsg(null);
                }}
                className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-900 hover:border-blue-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-amber-400 text-slate-950' : 'bg-[#F3F6FA] text-[#0A1E3D]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span
                    className={`font-mono text-sm font-extrabold px-2 py-0.5 rounded-md tabular-nums ${
                      isSelected
                        ? 'bg-emerald-500 text-white'
                        : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    }`}
                  >
                    ₹{fee}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold leading-snug">
                    {lang === 'kn' ? svc.titleKn : svc.titleEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-6">
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800"
          >
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Number & Applicant Details */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl bg-[#F3F8FF] border border-blue-200 p-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#0A1E3D]">
                  {lang === 'kn' ? activeService.titleKn : activeService.titleEn}
                </p>
                <span className="font-mono text-sm font-extrabold text-emerald-900 bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 rounded-md tabular-nums">
                  ₹{currentFee}
                </span>
              </div>
              <p className="text-xs text-slate-700">
                {lang === 'kn' ? activeService.subtitleKn : activeService.subtitleEn}
              </p>
            </div>

            <div>
              <label
                htmlFor="instantLookupNum"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                {lang === 'kn' ? activeService.numberLabelKn : activeService.numberLabelEn}
              </label>
              <input
                id="instantLookupNum"
                type="text"
                required
                maxLength={100}
                value={lookupNumber}
                onChange={(e) => {
                  const val =
                    selectedServiceId === 'aadhaar-pan-find'
                      ? e.target.value.replace(/\D/g, '').slice(0, 12)
                      : e.target.value;
                  setLookupNumber(val);
                }}
                placeholder={
                  lang === 'kn' ? activeService.numberPlaceholderKn : activeService.numberPlaceholderEn
                }
                className="w-full px-4 py-3 bg-white border-2 border-blue-800/40 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>

            <div>
              <label
                htmlFor="instantExtraInfo"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {lang === 'kn' ? activeService.extraLabelKn : activeService.extraLabelEn}
              </label>
              <input
                id="instantExtraInfo"
                type="text"
                maxLength={220}
                value={extraInfo}
                onChange={(e) => setExtraInfo(e.target.value)}
                placeholder={
                  lang === 'kn' ? activeService.extraPlaceholderKn : activeService.extraPlaceholderEn
                }
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'kn' ? 'ಅರ್ಜಿದಾರರ ಹೆಸರು *' : 'Applicant Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'kn' ? 'ಮೊಬೈಲ್ ನಂಬರ್ *' : 'Mobile Number *'}
                </label>
                <input
                  type="tel"
                  required
                  value={applicantPhone}
                  onChange={(e) => setApplicantPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Right: Paytm Payment Scanner & Auto-Unlock Trigger */}
          <div className="lg:col-span-5 bg-[#F3F8FF] border-2 border-[#002970]/25 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3 text-center">
              <div className="flex items-center justify-between text-xs font-bold text-[#002970]">
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'kn' ? '2. Paytm / UPI ಪಾವತಿ' : '2. Paytm / UPI Payment'}</span>
                </span>
                <span className="font-mono text-base font-extrabold text-emerald-800 bg-white px-2.5 py-0.5 rounded-md border border-emerald-300">
                  ₹{currentFee}
                </span>
              </div>

              {loadingConfig ? (
                <div className="h-44 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#002970]" aria-hidden="true" />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <SmartPaytmQr
                    hasQrImage={config.hasQrImage}
                    qrImgSrc={`/api/pan-portal/qr${config.updatedAt ? `?v=${encodeURIComponent(config.updatedAt)}` : ''}`}
                    upiId={config.upiId}
                    merchantName={config.merchantName}
                    amount={currentFee}
                    note={`Dhanya ${activeService.code}`}
                    alt="Dhanya Enterprises Paytm QR"
                    className="w-44 h-44 object-contain bg-white rounded-xl border border-slate-200 p-1.5"
                    emptyFallback={
                      <div className="w-44 h-44 rounded-xl border-2 border-dashed border-blue-300 bg-white flex flex-col items-center justify-center p-3 text-[11px] text-slate-500 gap-1.5">
                        <QrCode className="w-8 h-8 text-blue-300" aria-hidden="true" />
                        <span>
                          {lang === 'kn'
                            ? 'Paytm QR ಸಿದ್ಧವಾಗಿಲ್ಲ. UPI ID ಬಳಸಿ.'
                            : 'QR not uploaded yet.'}
                        </span>
                      </div>
                    }
                  />

                  {config.upiId && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(config.upiId);
                          setCopiedUpi(true);
                          setTimeout(() => setCopiedUpi(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-bold bg-white border border-blue-200 rounded-md text-[#002970] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>{copiedUpi ? 'Copied' : config.upiId}</span>
                      </button>

                      {upiDeepLink && (
                        <a
                          href={upiDeepLink}
                          className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold text-white bg-[#002970] hover:bg-blue-900 rounded-md"
                        >
                          <CreditCard className="w-3 h-3 text-amber-300" aria-hidden="true" />
                          <span>{lang === 'kn' ? `₹${currentFee} ಪಾವತಿಸಿ` : `Pay ₹${currentFee}`}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-blue-200">
              <div>
                <label
                  htmlFor="instantUtrInput"
                  className="block text-[11px] font-bold text-slate-800 mb-1"
                >
                  {lang === 'kn'
                    ? 'Paytm / UPI 12-ಅಂಕಿಯ UTR / Ref No *'
                    : 'Paytm / UPI Transaction ID (UTR) *'}
                </label>
                <input
                  id="instantUtrInput"
                  type="text"
                  required
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder={lang === 'kn' ? 'ಪಾವತಿ ನಂತರದ 12 ಅಂಕಿಯ UTR ಸಂಖ್ಯೆ' : 'e.g. 432198765432'}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#002970]"
                />
              </div>

              <div>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-900 cursor-pointer hover:underline">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {paymentScreenshot
                      ? paymentScreenshot.name
                      : lang === 'kn'
                      ? 'ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಸೇರಿಸಿ (ಐಚ್ಛಿಕ)'
                      : 'Attach Payment Screenshot (Optional)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      if (f) setPaymentScreenshot(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                {paymentScreenshot && (
                  <button
                    type="button"
                    onClick={() => setPaymentScreenshot(null)}
                    className="ml-2 text-red-600 hover:text-red-800 cursor-pointer align-middle"
                    aria-label="Remove payment screenshot"
                  >
                    <X className="w-3.5 h-3.5 inline" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Printer className="w-4 h-4 text-amber-300" aria-hidden="true" />
                )}
                <span>
                  {lang === 'kn'
                    ? `₹${currentFee} ಪಾವತಿ ದೃಢೀಕರಿಸಿ & ಪ್ರಿಂಟ್ ಪಡೆಯಿರಿ`
                    : `Confirm ₹${currentFee} Payment & Get Print`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
