import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Baby,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  FileBadge2,
  FileText,
  IdCard,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  INSTANT_PRINT_DEFAULTS,
  INSTANT_PRINT_SERVICES,
  InstantServiceKey,
  Language,
  WHATSAPP_NUMBER,
} from '../data/servicesData';
import type { ClientProfile } from './ClientPortal';
import {
  getPortalConfigFromCloud,
  saveApplicationToCloud,
  subscribeToPortalConfigInCloud,
} from '../utils/cloudPortalStore';
import { ProtectedPosterFrame } from './ProtectedPosterFrame';
import { SmartPaytmQr } from './SmartPaytmQr';
import { CounterPaymentToggle, OnlinePayButton } from './OnlinePayButton';
import { VerifiedOnlinePayment } from '../utils/razorpayCheckout';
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
  isPreviewOnly?: boolean;
}

interface PortalOtpInfo {
  required: boolean;
  promptMessage?: string;
  maskedTarget?: string;
  otpSessionId?: string;
  citizenOtp?: string;
  requestedAt?: string;
  submittedAt?: string;
}

interface PreviewResultInfo {
  summaryText?: string;
  fileId?: string;
  generatedAt: string;
}

type AutoFetchStatus =
  | 'completed'
  | 'otp_required'
  | 'relay_queued'
  | 'portal_unreachable'
  | 'operator_required';

interface PreviewDraftState {
  batchId: string;
  referenceId: string;
  serviceId: InstantServiceKey;
  serviceLabel: string;
  fee: number;
  lookupNumber: string;
  extraInfo?: string;
  autoFetchStatus?: AutoFetchStatus;
  autoFetchMessage?: string;
  portalOtp?: PortalOtpInfo;
  previewResult?: PreviewResultInfo;
  files: DeliveredFileItem[];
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
  autoFetchStatus?: AutoFetchStatus;
  autoFetchMessage?: string;
  portalOtp?: PortalOtpInfo;
  previewResult?: PreviewResultInfo;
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
  initialServiceId?: InstantServiceKey;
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
  initialServiceId = 'ration-print',
  onSubmitted,
}: CitizenInstantPrintDeskProps) {
  const [selectedServiceId, setSelectedServiceId] = useState<InstantServiceKey>(initialServiceId);
  const [applicantName, setApplicantName] = useState(clientProfile.name);
  const [applicantPhone, setApplicantPhone] = useState(clientProfile.phone);
  const [lookupNumber, setLookupNumber] = useState('');
  const [extraInfo, setExtraInfo] = useState('');

  const [utrNumber, setUtrNumber] = useState('');
  const [counterPayMode, setCounterPayMode] = useState<'paytm_qr' | 'paytm_swipe'>('paytm_qr');
  const [verifiedOnlinePayment, setVerifiedOnlinePayment] =
    useState<VerifiedOnlinePayment | null>(null);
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

  // Step 1: Watermarked Preview & Optional Portal OTP state
  const [checkingPreview, setCheckingPreview] = useState(false);
  const [previewDraft, setPreviewDraft] = useState<PreviewDraftState | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewFileMime, setPreviewFileMime] = useState<string>('');
  const [loadingPreviewFile, setLoadingPreviewFile] = useState(false);
  const [showManualOtpBox, setShowManualOtpBox] = useState(false);
  const [portalOtpInput, setPortalOtpInput] = useState('');
  const [submittingOtp, setSubmittingOtp] = useState(false);
  const [otpFeedbackMsg, setOtpFeedbackMsg] = useState<string | null>(null);

  // Step 2 & 3: Payment Submission & Final Print Unlock state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<InstantSubmissionReceipt | null>(null);
  const [pollingStatus, setPollingStatus] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [copiedResult, setCopiedResult] = useState(false);

  useEffect(() => {
    setSelectedServiceId(initialServiceId);
  }, [initialServiceId]);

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
        const preferCloud = Boolean(cloudCfg && !serverCfg?.updatedAt);
        const mergedFees: Record<string, number> = preferCloud
          ? { ...(serverCfg?.serviceFees || {}), ...(cloudCfg?.serviceFees || {}) }
          : { ...(cloudCfg?.serviceFees || {}), ...(serverCfg?.serviceFees || {}) };
        setConfig({
          serviceFees: mergedFees,
          upiId:
            (preferCloud ? cloudCfg?.upiId : serverCfg?.upiId || cloudCfg?.upiId) ||
            cloudCfg?.upiId ||
            '',
          merchantName:
            (preferCloud
              ? cloudCfg?.merchantName
              : serverCfg?.merchantName || cloudCfg?.merchantName) ||
            'Dhanya Enterprises',
          hasQrImage: Boolean(serverCfg?.hasQrImage),
          updatedAt: serverCfg?.updatedAt || null,
        });
      })
      .finally(() => {
        if (active) setLoadingConfig(false);
      });

    const unsubCloud = subscribeToPortalConfigInCloud((cloudCfg) => {
      if (!active || !cloudCfg) return;
      setConfig((prev) => ({
        ...prev,
        serviceFees: { ...(prev.serviceFees || {}), ...(cloudCfg.serviceFees || {}) },
        upiId: cloudCfg.upiId || prev.upiId,
        merchantName: cloudCfg.merchantName || prev.merchantName,
      }));
    });

    return () => {
      active = false;
      unsubCloud();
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

  // Fetch protected watermarked preview file (?preview=1) whenever a previewOnly file exists
  const activePreviewBatchId = activeReceipt?.batchId || previewDraft?.batchId || '';
  const activePreviewFile = useMemo(() => {
    const files = activeReceipt?.files || previewDraft?.files || [];
    const targetId = activeReceipt?.previewResult?.fileId || previewDraft?.previewResult?.fileId;
    return (
      files.find((f) => f.isPreviewOnly && (!targetId || f.fileId === targetId)) ||
      files.find((f) => f.isPreviewOnly) ||
      null
    );
  }, [activeReceipt, previewDraft]);

  useEffect(() => {
    if (!activePreviewBatchId || !activePreviewFile || !clientToken) {
      setPreviewBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setPreviewFileMime('');
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setLoadingPreviewFile(true);

    fetch(
      `/api/client/submissions/${encodeURIComponent(activePreviewBatchId)}/file/${encodeURIComponent(
        activePreviewFile.fileId
      )}?preview=1`,
      { headers: { Authorization: `Bearer ${clientToken}` } }
    )
      .then(async (res) => {
        if (!res.ok) return null;
        const blob = await res.blob();
        return { blob, mime: activePreviewFile.mimeType || blob.type };
      })
      .then((resData) => {
        if (cancelled || !resData) return;
        objectUrl = URL.createObjectURL(resData.blob);
        setPreviewBlobUrl(objectUrl);
        setPreviewFileMime(resData.mime);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoadingPreviewFile(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [activePreviewBatchId, activePreviewFile, clientToken]);

  const checkLiveStatus = useCallback(async () => {
    const targetBatchId = activeReceipt?.batchId || previewDraft?.batchId;
    if (!targetBatchId || !clientToken) return;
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
          autoFetchStatus?: AutoFetchStatus;
          autoFetchMessage?: string;
          portalOtp?: PortalOtpInfo;
          previewResult?: PreviewResultInfo;
          deliveredResult?: { resultText?: string; fileId?: string; deliveredAt: string };
          files: DeliveredFileItem[];
        }>;
      };
      const matched = data.submissions?.find((s) => s.batchId === targetBatchId);
      if (!matched) return;

      if (activeReceipt && activeReceipt.batchId === matched.batchId) {
        setActiveReceipt((prev) =>
          prev
            ? {
                ...prev,
                status: matched.status,
                autoFetchStatus: matched.autoFetchStatus || prev.autoFetchStatus,
                autoFetchMessage: matched.autoFetchMessage || prev.autoFetchMessage,
                portalOtp: matched.portalOtp || prev.portalOtp,
                previewResult: matched.previewResult || prev.previewResult,
                deliveredResult: matched.deliveredResult || prev.deliveredResult,
                files: matched.files || prev.files,
              }
            : null
        );
      } else if (previewDraft && previewDraft.batchId === matched.batchId) {
        setPreviewDraft((prev) =>
          prev
            ? {
                ...prev,
                autoFetchStatus: matched.autoFetchStatus || prev.autoFetchStatus,
                autoFetchMessage: matched.autoFetchMessage || prev.autoFetchMessage,
                portalOtp: matched.portalOtp || prev.portalOtp,
                previewResult: matched.previewResult || prev.previewResult,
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
  }, [activeReceipt, previewDraft, clientToken]);

  useEffect(() => {
    const shouldPoll =
      (activeReceipt && activeReceipt.status !== 'completed') || Boolean(previewDraft?.batchId);
    if (!shouldPoll) return;
    const timer = window.setInterval(() => {
      void checkLiveStatus();
    }, 4500);
    return () => window.clearInterval(timer);
  }, [activeReceipt, previewDraft, checkLiveStatus]);

  const handleSelectService = (svcId: InstantServiceKey) => {
    setSelectedServiceId(svcId);
    setErrorMsg(null);
    setOtpFeedbackMsg(null);
    setPreviewDraft(null);
    setShowManualOtpBox(false);
    setPortalOtpInput('');
  };

  const handleCheckPreview = async () => {
    if (checkingPreview) return;
    setErrorMsg(null);
    setOtpFeedbackMsg(null);

    const cleanName = applicantName.trim();
    const cleanPhone = applicantPhone.replace(/\D/g, '').slice(-10);
    const cleanNumber = lookupNumber.trim();

    if (cleanName.length < 2) {
      setErrorMsg(
        lang === 'kn' ? 'ದಯವಿಟ್ಟು ಅರ್ಜಿದಾರರ ಹೆಸರು ನಮೂದಿಸಿ.' : 'Please enter applicant name.'
      );
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ನಂಬರ್ ನಮೂದಿಸಿ.'
          : 'Enter a valid 10-digit mobile number.'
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

    setCheckingPreview(true);
    try {
      const res = await fetch('/api/client/instant-service/preview', {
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
          ...(previewDraft?.serviceId === selectedServiceId
            ? { existingBatchId: previewDraft.batchId }
            : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        batchId?: string;
        referenceId?: string;
        serviceId?: InstantServiceKey;
        serviceLabel?: string;
        fee?: number;
        instantDetails?: { lookupNumber: string; extraInfo?: string };
        autoFetchStatus?: AutoFetchStatus;
        autoFetchMessage?: string;
        portalOtp?: PortalOtpInfo;
        previewResult?: PreviewResultInfo;
        files?: DeliveredFileItem[];
        error?: string;
      };

      if (!res.ok || !data.batchId || !data.referenceId) {
        setErrorMsg(
          data.error ||
            (lang === 'kn'
              ? 'ವಾಟರ್‌ಮಾರ್ಕ್ ಪ್ರಿವ್ಯೂ ಪರಿಶೀಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
              : 'Could not generate watermarked preview.')
        );
        return;
      }

      setPreviewDraft({
        batchId: data.batchId,
        referenceId: data.referenceId,
        serviceId: selectedServiceId,
        serviceLabel:
          data.serviceLabel || (lang === 'kn' ? activeService.titleKn : activeService.titleEn),
        fee: data.fee || currentFee,
        lookupNumber: data.instantDetails?.lookupNumber || cleanNumber,
        extraInfo: data.instantDetails?.extraInfo || extraInfo.trim(),
        autoFetchStatus: data.autoFetchStatus,
        autoFetchMessage: data.autoFetchMessage,
        portalOtp: data.portalOtp,
        previewResult: data.previewResult,
        files: data.files || [],
      });
      if (data.portalOtp?.required) {
        setShowManualOtpBox(true);
      }
      onSubmitted();
    } catch {
      setErrorMsg(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.'
      );
    } finally {
      setCheckingPreview(false);
    }
  };

  const handleSubmitPortalOtp = async (targetBatchId: string) => {
    if (submittingOtp || !targetBatchId) return;
    setErrorMsg(null);
    setOtpFeedbackMsg(null);
    const cleanOtp = portalOtpInput.trim();
    if (!/^[A-Za-z0-9]{3,12}$/.test(cleanOtp)) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಮೊಬೈಲ್‌ಗೆ ಬಂದ 4–8 ಅಂಕಿಯ OTP ನಮೂದಿಸಿ.'
          : 'Please enter the 4–8 digit portal OTP received on your mobile.'
      );
      return;
    }

    setSubmittingOtp(true);
    try {
      const res = await fetch('/api/client/instant-service/submit-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientToken}`,
        },
        body: JSON.stringify({ batchId: targetBatchId, otpCode: cleanOtp }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: 'pending' | 'completed';
        portalOtp?: PortalOtpInfo;
        previewResult?: PreviewResultInfo;
        deliveredResult?: { resultText?: string; fileId?: string; deliveredAt: string };
        files?: DeliveredFileItem[];
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            (lang === 'kn' ? 'OTP ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not submit OTP.')
        );
        return;
      }

      setPortalOtpInput('');
      setOtpFeedbackMsg(
        lang === 'kn'
          ? `OTP (${cleanOtp}) ಯಶಸ್ವಿಯಾಗಿ ಸಲ್ಲಿಕೆಯಾಗಿದೆ! ಈಗ ಪ್ರಿವ್ಯೂ / ಪ್ರಿಂಟ್ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ.`
          : `OTP (${cleanOtp}) submitted successfully! Checking live preview / print update.`
      );

      if (activeReceipt && activeReceipt.batchId === targetBatchId) {
        setActiveReceipt((prev) =>
          prev
            ? {
                ...prev,
                status: data.status || prev.status,
                portalOtp: data.portalOtp || prev.portalOtp,
                previewResult: data.previewResult || prev.previewResult,
                deliveredResult: data.deliveredResult || prev.deliveredResult,
                files: data.files || prev.files,
              }
            : null
        );
      } else if (previewDraft && previewDraft.batchId === targetBatchId) {
        setPreviewDraft((prev) =>
          prev
            ? {
                ...prev,
                portalOtp: data.portalOtp || prev.portalOtp,
                previewResult: data.previewResult || prev.previewResult,
                files: data.files || prev.files,
              }
            : null
        );
      }
      onSubmitted();
    } catch {
      setErrorMsg(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.'
      );
    } finally {
      setSubmittingOtp(false);
    }
  };

  const handleDownloadOrPrintFile = async (
    batchId: string,
    file: DeliveredFileItem,
    mode: 'download' | 'print'
  ) => {
    if (file.isPreviewOnly) return;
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
    const cleanUtr = verifiedOnlinePayment?.paymentId || utrNumber.trim();

    if (cleanName.length < 2) {
      setErrorMsg(
        lang === 'kn' ? 'ದಯವಿಟ್ಟು ಅರ್ಜಿದಾರರ ಹೆಸರು ನಮೂದಿಸಿ.' : 'Please enter applicant name.'
      );
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ನಂಬರ್ ನಮೂದಿಸಿ.'
          : 'Enter a valid 10-digit mobile number.'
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
    if (!verifiedOnlinePayment && cleanUtr.length < 6) {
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

      const matchedPreviewBatchId =
        previewDraft && previewDraft.serviceId === selectedServiceId
          ? previewDraft.batchId
          : undefined;

      const res = await fetch('/api/client/instant-service/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientToken}`,
        },
        body: JSON.stringify({
          ...(matchedPreviewBatchId ? { previewBatchId: matchedPreviewBatchId } : {}),
          serviceId: selectedServiceId,
          applicantName: cleanName,
          phone: cleanPhone,
          lookupNumber: cleanNumber,
          extraInfo: extraInfo.trim(),
          ...(portalOtpInput.trim() ? { otpCode: portalOtpInput.trim() } : {}),
          payment: verifiedOnlinePayment
            ? {
                method: verifiedOnlinePayment.method,
                transactionId: verifiedOnlinePayment.paymentId,
                receiptToken: verifiedOnlinePayment.receiptToken,
              }
            : {
                method: counterPayMode,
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
        autoFetchStatus?: AutoFetchStatus;
        autoFetchMessage?: string;
        portalOtp?: PortalOtpInfo;
        previewResult?: PreviewResultInfo;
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

      await saveApplicationToCloud({
        batchId: data.batchId,
        referenceId: data.referenceId,
        clientUserId: clientProfile.userId,
        name: cleanName,
        phone: cleanPhone,
        email: clientProfile.email,
        serviceId: selectedServiceId,
        serviceLabel:
          data.serviceLabel || (lang === 'kn' ? activeService.titleKn : activeService.titleEn),
        notes: `${cleanNumber}${extraInfo.trim() ? ` · ${extraInfo.trim()}` : ''}`,
        applicationType: 'standard',
        paymentAmount: data.amount || verifiedOnlinePayment?.amount || currentFee,
        paymentUtr: cleanUtr,
        paymentMethod: verifiedOnlinePayment ? verifiedOnlinePayment.method : counterPayMode,
        fileNames: (data.files || []).filter((f) => !f.isPreviewOnly).map((f) => f.originalName),
      }).catch(() => undefined);

      setActiveReceipt({
        batchId: data.batchId,
        referenceId: data.referenceId,
        serviceId: selectedServiceId,
        serviceLabel:
          data.serviceLabel || (lang === 'kn' ? activeService.titleKn : activeService.titleEn),
        amount: data.amount || currentFee,
        status: data.status || 'pending',
        lookupNumber: data.instantDetails?.lookupNumber || cleanNumber,
        extraInfo: data.instantDetails?.extraInfo || extraInfo.trim(),
        transactionId: cleanUtr,
        autoFetchStatus: data.autoFetchStatus || previewDraft?.autoFetchStatus,
        autoFetchMessage: data.autoFetchMessage || previewDraft?.autoFetchMessage,
        portalOtp: data.portalOtp || previewDraft?.portalOtp,
        previewResult: data.previewResult || previewDraft?.previewResult,
        deliveredResult: data.deliveredResult,
        files: data.files || [],
      });

      setPreviewDraft(null);
      setPortalOtpInput('');
      setOtpFeedbackMsg(null);
      setShowManualOtpBox(Boolean(data.portalOtp?.required));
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
    const deliveredFiles = activeReceipt.files.filter(
      (f) => f.isDeliveredResult && !f.isPreviewOnly
    );
    const receiptServiceMeta =
      INSTANT_PRINT_SERVICES.find((s) => s.id === activeReceipt.serviceId) || activeService;
    const isCompleted = activeReceipt.status === 'completed';
    const otpState = activeReceipt.portalOtp;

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
                  ? 'ಪಾವತಿ ಯಶಸ್ವಿಯಾಗಿದೆ — ನಿಮ್ಮ ಸ್ವಚ್ಛ ಪ್ರಿಂಟ್ ಅನ್‌ಲಾಕ್ ಆಗುತ್ತಿದೆ'
                  : 'Payment Received — Unlocking Clean Download'}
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

        {/* Post-payment Portal OTP Section (if portal requested OTP or citizen received OTP) */}
        {!isCompleted && (otpState?.required || showManualOtpBox) && (
          <div className="rounded-xl bg-amber-50 border-2 border-amber-400 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? 'OTP ಬಂದಿದ್ದರೆ ಇಲ್ಲಿ ನಮೂದಿಸಿ ಸಲ್ಲಿಸಿ (Portal OTP Verification)'
                      : 'Enter Portal OTP & Submit'}
                  </span>
                </p>
                <p className="text-xs text-amber-900">
                  {otpState?.promptMessage ||
                    (lang === 'kn'
                      ? 'ನಿಮ್ಮ ಮೊಬೈಲ್‌ಗೆ ಪೋರ್ಟಲ್‌ನಿಂದ OTP ಬಂದಿದ್ದರೆ ಕೆಳಗೆ ನಮೂದಿಸಿ "OTP ಸಲ್ಲಿಸಿ" ಒತ್ತಿ.'
                      : 'If OTP arrived on your mobile, enter it below and click Submit OTP.')}
                  {otpState?.maskedTarget ? ` (${otpState.maskedTarget})` : ''}
                </p>
              </div>
              {otpState?.citizenOtp && (
                <span className="text-[11px] font-mono font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded">
                  {lang === 'kn' ? `ಸಲ್ಲಿಸಲಾಗಿದೆ: ${otpState.citizenOtp}` : `Sent: ${otpState.citizenOtp}`}
                </span>
              )}
            </div>

            {errorMsg && (
              <p className="text-xs font-bold text-red-700">{errorMsg}</p>
            )}
            {otpFeedbackMsg && (
              <p className="text-xs font-bold text-emerald-800">{otpFeedbackMsg}</p>
            )}

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={portalOtpInput}
                onChange={(e) => setPortalOtpInput(e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 10))}
                placeholder={lang === 'kn' ? 'ಮೊಬೈಲ್‌ಗೆ ಬಂದ OTP ನಮೂದಿಸಿ' : 'Enter 4–8 digit OTP'}
                className="flex-1 min-w-[180px] px-3.5 py-2 bg-white border border-amber-400 rounded-lg text-sm font-mono font-bold tracking-widest text-slate-900"
              />
              <button
                type="button"
                disabled={submittingOtp || portalOtpInput.trim().length < 3}
                onClick={() => void handleSubmitPortalOtp(activeReceipt.batchId)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {submittingOtp ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                )}
                <span>{lang === 'kn' ? 'OTP ಸಲ್ಲಿಸಿ' : 'Submit OTP'}</span>
              </button>
            </div>
          </div>
        )}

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
                            ? 'ವಾಟರ್‌ಮಾರ್ಕ್ ಇಲ್ಲದ ಸ್ವಚ್ಛ ಪ್ರಿಂಟ್ & PDF ಡೌನ್‌ಲೋಡ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ'
                            : 'Watermark Removed — Ready for Print & Clean Download'}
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
          <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 space-y-3 text-xs text-amber-950">
            <p className="font-bold flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-700 shrink-0" aria-hidden="true" />
              <span>
                {activeReceipt.autoFetchStatus === 'relay_queued'
                  ? lang === 'kn'
                    ? 'ಪಾವತಿ ದೃಢೀಕರಿಸಲಾಗಿದೆ! ಧನ್ಯ ಶಾಪ್-ಪಿಸಿ ಭಾರತೀಯ ರಿಲೇ ಮೂಲಕ ಅಧಿಕೃತ ಕಾರ್ಡ್ ಡೌನ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ...'
                    : 'Payment confirmed! Indian Shop-PC Relay is fetching your official print PDF right now...'
                  : lang === 'kn'
                  ? `ಪಾವತಿ ದೃಢೀಕರಿಸಲಾಗಿದೆ (UTR: ${activeReceipt.transactionId}) — ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ ಆಪರೇಟರ್ ಪರಿಶೀಲನೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.`
                  : `Payment Confirmed (UTR: ${activeReceipt.transactionId}) — Sent to Dhanya Enterprises Operator Desk.`}
              </span>
            </p>
            {activeReceipt.autoFetchStatus !== 'relay_queued' && (
              <p className="text-amber-900 leading-relaxed bg-white/75 border border-amber-200 rounded-lg p-2.5">
                {lang === 'kn'
                  ? 'ಕರ್ನಾಟಕ ಸರ್ಕಾರಿ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ Captcha / OTP ಮತ್ತು ಭಾರತೀಯ ಆಪರೇಟರ್ ಲಾಗಿನ್ ಅಗತ್ಯವಿರುವುದರಿಂದ ಕ್ಲೌಡ್ ಸರ್ವರ್‌ನಿಂದ ನೇರವಾಗಿ PDF ಡೌನ್‌ಲೋಡ್ ಆಗುವುದಿಲ್ಲ. ಶಾಪ್ ಆಪರೇಟರ್ ಅಧಿಕೃತ PDF ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ತಕ್ಷಣ ಇದೇ ಪರದೆಯಲ್ಲಿ ಹಾಗೂ ಕೆಳಗಿನ "ನೀವು ಸಲ್ಲಿಸಿದ ಅರ್ಜಿಗಳು" ಪಟ್ಟಿಯಲ್ಲಿ ಪ್ರಿಂಟ್ & ಡೌನ್‌ಲೋಡ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಅನ್‌ಲಾಕ್ ಆಗುತ್ತದೆ.'
                  : 'Government portals require Indian operator login + Captcha/OTP, so cloud servers cannot auto-download directly without our Shop-PC Relay. As soon as the operator uploads your official PDF, clean Print & Download unlocks right here automatically.'}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-amber-900">
                {lang === 'kn'
                  ? 'ಕೆಳಗಿನ "ನೀವು ಸಲ್ಲಿಸಿದ ಅರ್ಜಿಗಳು" ಪಟ್ಟಿಯಲ್ಲಿಯೂ ನಿಮ್ಮ ಡೌನ್‌ಲೋಡ್ ಲಭ್ಯವಿರುತ್ತದೆ.'
                  : 'Download also stays available anytime under "Your Submitted Applications" below.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    `Dhanya Enterprises - Paid Instant Print Request\nRef: ${activeReceipt.referenceId}\nService: ${activeReceipt.serviceLabel}\nNumber: ${activeReceipt.lookupNumber}\nPaytm UTR: ${activeReceipt.transactionId}\nPlease upload my official PDF on portal.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md font-bold"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'kn' ? 'WhatsApp ನಲ್ಲಿ ಶಾಪ್‌ಗೆ ತಿಳಿಸಿ' : 'Notify Shop on WhatsApp'}</span>
                </a>
                {!showManualOtpBox && !otpState?.required && (
                  <button
                    type="button"
                    onClick={() => setShowManualOtpBox(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-amber-400 rounded-md font-bold text-[#0A1E3D] cursor-pointer"
                  >
                    <KeyRound className="w-3 h-3" aria-hidden="true" />
                    <span>{lang === 'kn' ? 'OTP ಬಂದಿದೆಯೇ? ನಮೂದಿಸಿ' : 'Enter Portal OTP'}</span>
                  </button>
                )}
              </div>
            </div>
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
            onClick={() => {
              setActiveReceipt(null);
              setShowManualOtpBox(false);
            }}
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
              ? 'ನಾಗರಿಕ ತ್ವರಿತ ಪ್ರಿಂಟ್ & ಪ್ರಮಾಣ ಪತ್ರ ಡೆಸ್ಕ್ · ನಂಬರ್ ನಮೂದಿಸಿ ಪ್ರಿವ್ಯೂ & ಪ್ರಿಂಟ್ ಪಡೆಯಿರಿ'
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
          <span>{lang === 'kn' ? 'ಪ್ರಿವ್ಯೂ ನಂತರ Paytm ಪಾವತಿ → ಡೌನ್‌ಲೋಡ್' : 'Preview → Pay → Download'}</span>
        </span>
      </div>

      {/* Step 1: 5 Instant Services Icon Grid */}
      <div className="p-5 sm:p-6 bg-[#F3F6FA] border-b border-slate-200">
        <p className="text-xs font-bold text-slate-700 mb-3">
          {lang === 'kn'
            ? '1. ಸೇವೆಯ ಐಕಾನ್ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ (ಉದಾ: Ration Card Print / Voter ID / Aadhaar-PAN):'
            : '1. Click a Service Icon (e.g. Ration Card Print, Voter ID, Aadhaar-PAN Find):'}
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
                onClick={() => handleSelectService(svc.id)}
                className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-900 hover:border-blue-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-amber-400 text-slate-950' : 'bg-[#F3F6FA] text-[#0A1E3D]'
                    }`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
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
          {/* Left: Number Lookup, Watermarked Preview & Optional OTP */}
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
              <div className="flex flex-col sm:flex-row gap-2">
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
                  className="flex-1 px-4 py-3 bg-white border-2 border-blue-800/40 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
                <button
                  type="button"
                  disabled={checkingPreview}
                  onClick={() => void handleCheckPreview()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
                >
                  {checkingPreview ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-300" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  )}
                  <span>
                    {lang === 'kn'
                      ? 'ಪರಿಶೀಲಿಸಿ & ವಾಟರ್‌ಮಾರ್ಕ್ ಪ್ರಿವ್ಯೂ ನೋಡಿ'
                      : 'Check & View Preview'}
                  </span>
                </button>
              </div>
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

            {/* Watermarked Preview Box (Shown once Number is Checked) */}
            {previewDraft && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0A1E3D] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? `ವಾಟರ್‌ಮಾರ್ಕ್ ಪ್ರಿವ್ಯೂ (${previewDraft.referenceId}) — ಡೌನ್‌ಲೋಡ್ ಮಾಡಲು ₹${previewDraft.fee} ಪಾವತಿಸಿ`
                        : `Watermarked Preview (${previewDraft.referenceId}) — Pay ₹${previewDraft.fee} to Unlock Download`}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => void checkLiveStatus()}
                    disabled={pollingStatus}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-900 hover:underline cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${pollingStatus ? 'animate-spin' : ''}`} />
                    <span>{lang === 'kn' ? 'ಅಪ್‌ಡೇಟ್ ನೋಡಿ' : 'Refresh Preview'}</span>
                  </button>
                </div>

                <ProtectedPosterFrame className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-slate-50 via-blue-50 to-amber-50 p-4 sm:p-5">
                  {/* Extra Bold Paywall Diagonal Watermark */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
                  >
                    <div className="-rotate-20 text-center opacity-25 select-none">
                      <p className="text-base sm:text-xl font-black tracking-widest text-red-700">
                        WATERMARK PREVIEW ONLY
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold text-[#0A1E3D]">
                        {lang === 'kn'
                          ? `₹${previewDraft.fee} ಪಾವತಿಸಿದ ನಂತರ ಡೌನ್‌ಲೋಡ್`
                          : `PAY ₹${previewDraft.fee} VIA PAYTM TO DOWNLOAD`}
                      </p>
                    </div>
                  </div>

                  <div className="relative z-0 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-300/70 pb-2.5">
                      <div>
                        <p className="text-[11px] font-mono font-bold text-[#0A1E3D]">
                          DHANYA ENTERPRISES · {previewDraft.referenceId}
                        </p>
                        <p className="text-sm font-bold text-slate-900">
                          {lang === 'kn' ? activeService.titleKn : activeService.titleEn}
                        </p>
                      </div>
                      <span className="px-2 py-1 rounded bg-amber-200/90 text-amber-950 font-mono text-[11px] font-bold">
                        {lang === 'kn' ? 'ಲಾಕ್ ಆಗಿದೆ' : 'LOCKED PREVIEW'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="bg-white/80 rounded-lg p-2.5 border border-slate-200">
                        <span className="text-[10px] font-semibold text-slate-500 block">
                          {lang === 'kn' ? 'ಕಾರ್ಡ್ / ನೋಂದಣಿ ನಂಬರ್' : 'Card / Registration No'}
                        </span>
                        <span className="font-mono font-extrabold text-slate-950">
                          {previewDraft.lookupNumber}
                        </span>
                      </div>
                      <div className="bg-white/80 rounded-lg p-2.5 border border-slate-200">
                        <span className="text-[10px] font-semibold text-slate-500 block">
                          {lang === 'kn' ? 'ಅರ್ಜಿದಾರರು' : 'Applicant Name'}
                        </span>
                        <span className="font-bold text-slate-950">{applicantName}</span>
                      </div>
                    </div>

                    {previewDraft.previewResult?.summaryText && (
                      <div className="bg-white/85 rounded-lg p-3 border border-slate-200 text-xs text-slate-800 font-medium">
                        {previewDraft.previewResult.summaryText}
                      </div>
                    )}

                    {/* Server / Owner Uploaded Watermarked Preview Document */}
                    {loadingPreviewFile ? (
                      <div className="h-36 flex items-center justify-center bg-white/70 rounded-xl border border-slate-200">
                        <Loader2 className="w-5 h-5 animate-spin text-[#0A1E3D]" aria-hidden="true" />
                      </div>
                    ) : previewBlobUrl ? (
                      <div className="rounded-xl overflow-hidden border border-slate-300 bg-white">
                        {previewFileMime === 'application/pdf' ? (
                          <object
                            data={`${previewBlobUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                            type="application/pdf"
                            className="w-full h-72 pointer-events-none"
                          >
                            <p className="p-4 text-xs text-slate-600 text-center">
                              {lang === 'kn'
                                ? 'ವಾಟರ್‌ಮಾರ್ಕ್ PDF ಪ್ರಿವ್ಯೂ ಸಿದ್ಧವಾಗಿದೆ — ಡೌನ್‌ಲೋಡ್‌ಗಾಗಿ ಬಲಭಾಗದಲ್ಲಿ ಪಾವತಿಸಿ.'
                                : 'Watermarked PDF preview ready — pay on the right to download clean file.'}
                            </p>
                          </object>
                        ) : (
                          <img
                            src={previewBlobUrl}
                            alt="Watermarked Preview"
                            draggable={false}
                            className="w-full max-h-80 object-contain mx-auto pointer-events-none"
                          />
                        )}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-700 font-medium bg-white/85 rounded-lg px-3 py-2.5 border border-dashed border-slate-300 space-y-1">
                        <p className="font-bold text-[#0A1E3D]">
                          {previewDraft.autoFetchStatus === 'relay_queued'
                            ? lang === 'kn'
                              ? 'ಭಾರತೀಯ ಶಾಪ್-ಪಿಸಿ ರಿಲೇಯಿಂದ ವಾಟರ್‌ಮಾರ್ಕ್ ಪ್ರಿವ್ಯೂ ಪಡೆಯಲಾಗುತ್ತಿದೆ...'
                              : 'Fetching watermarked preview from Indian Shop-PC Relay...'
                            : lang === 'kn'
                            ? `ವಿನಂತಿ ನೋಂದಣಿಯಾಗಿದೆ (${previewDraft.referenceId}) — ಸರ್ಕಾರಿ ಪೋರ್ಟಲ್ Captcha/OTP ದೃಢೀಕರಣಕ್ಕಾಗಿ ಆಪರೇಟರ್ ಡೆಸ್ಕ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ.`
                            : `Request registered (${previewDraft.referenceId}) — official government portal requires operator Captcha/OTP verification.`}
                        </p>
                        <p>
                          {lang === 'kn'
                            ? `ಬಲಭಾಗದಲ್ಲಿ ₹${previewDraft.fee} ಪಾವತಿಸಿ ಸಲ್ಲಿಸಿದ ನಂತರ ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ ಆಪರೇಟರ್ (ಅಥವಾ ರಿಲೇ) ಅಧಿಕೃತ PDF ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ತಕ್ಷಣ ವಾಟರ್‌ಮಾರ್ಕ್ ಇಲ್ಲದ ಸ್ವಚ್ಛ ಪ್ರಿಂಟ್ & PDF ಡೌನ್‌ಲೋಡ್ ಅನ್‌ಲಾಕ್ ಆಗುತ್ತದೆ.`
                            : `After you pay ₹${previewDraft.fee} on the right, clean watermark-free Print & PDF unlocks automatically as soon as the Shop-PC Relay or operator uploads your verified card.`}
                        </p>
                      </div>
                    )}
                  </div>
                </ProtectedPosterFrame>

                {/* Optional Portal OTP Input Box (Shown if portal/admin asks OR citizen opens it) */}
                {(previewDraft.portalOtp?.required || showManualOtpBox) ? (
                  <div className="rounded-xl bg-amber-50 border-2 border-amber-400 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                        <KeyRound className="w-4 h-4 text-amber-700" aria-hidden="true" />
                        <span>
                          {lang === 'kn'
                            ? 'ಮೊಬೈಲ್‌ಗೆ OTP ಬಂದಿದ್ದರೆ ಇಲ್ಲಿ ನಮೂದಿಸಿ ಸಲ್ಲಿಸಿ'
                            : 'Enter Portal OTP & Submit'}
                        </span>
                      </p>
                      {previewDraft.portalOtp?.citizenOtp && (
                        <span className="text-[11px] font-mono font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded">
                          {lang === 'kn'
                            ? `ಸಲ್ಲಿಸಿದ OTP: ${previewDraft.portalOtp.citizenOtp}`
                            : `Submitted: ${previewDraft.portalOtp.citizenOtp}`}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-amber-900">
                      {previewDraft.portalOtp?.promptMessage ||
                        (lang === 'kn'
                          ? 'ರೇಷನ್ / ವೋಟರ್ ಪೋರ್ಟಲ್‌ನಿಂದ ನಿಮ್ಮ ಮೊಬೈಲ್‌ಗೆ OTP ಬಂದಿದ್ದರೆ ಇಲ್ಲಿ ನಮೂದಿಸಿ "OTP ಸಲ್ಲಿಸಿ" ಒತ್ತಿ.'
                          : 'If you received a verification OTP on your mobile, enter it and submit.')}
                      {previewDraft.portalOtp?.maskedTarget
                        ? ` (${previewDraft.portalOtp.maskedTarget})`
                        : ''}
                    </p>

                    {otpFeedbackMsg && (
                      <p className="text-xs font-bold text-emerald-800">{otpFeedbackMsg}</p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={10}
                        value={portalOtpInput}
                        onChange={(e) =>
                          setPortalOtpInput(e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 10))
                        }
                        placeholder={lang === 'kn' ? 'OTP ನಮೂದಿಸಿ (ಉದಾ: 123456)' : 'Enter 4–8 digit OTP'}
                        className="flex-1 min-w-[170px] px-3 py-2 bg-white border border-amber-400 rounded-lg text-sm font-mono font-bold tracking-widest text-slate-900"
                      />
                      <button
                        type="button"
                        disabled={submittingOtp || portalOtpInput.trim().length < 3}
                        onClick={() => void handleSubmitPortalOtp(previewDraft.batchId)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        {submittingOtp ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                        )}
                        <span>{lang === 'kn' ? 'OTP ಸಲ್ಲಿಸಿ' : 'Submit OTP'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowManualOtpBox(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A1E3D] bg-amber-50 hover:bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                      <span>
                        {lang === 'kn'
                          ? 'OTP ಬಂದಿದೆಯೇ? ಇಲ್ಲಿ ನಮೂದಿಸಿ ಸಲ್ಲಿಸಿ'
                          : 'Received Portal OTP? Enter & Submit'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Paytm Payment Scanner & Download Unlock */}
          <div className="lg:col-span-5 bg-[#F3F8FF] border-2 border-[#002970]/25 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3 text-center">
              <div className="flex items-center justify-between text-xs font-bold text-[#002970]">
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? '2. Paytm / UPI ಪಾವತಿ (ಡೌನ್‌ಲೋಡ್ ಅನ್‌ಲಾಕ್)'
                      : '2. Pay via Paytm / UPI to Unlock'}
                  </span>
                </span>
                <span className="font-mono text-base font-extrabold text-emerald-800 bg-white px-2.5 py-0.5 rounded-md border border-emerald-300">
                  ₹{currentFee}
                </span>
              </div>

              <OnlinePayButton
                lang={lang}
                serviceId={selectedServiceId}
                amount={currentFee}
                description={activeService.titleEn}
                customerName={applicantName || clientProfile.name}
                customerPhone={applicantPhone || clientProfile.phone}
                customerEmail={clientProfile.email}
                verifiedPayment={verifiedOnlinePayment}
                onVerified={(payment) => {
                  setVerifiedOnlinePayment(payment);
                  setUtrNumber(payment.paymentId);
                }}
                onClearVerified={() => setVerifiedOnlinePayment(null)}
              />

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
              <CounterPaymentToggle
                lang={lang}
                mode={counterPayMode}
                onChange={setCounterPayMode}
              />
              <div>
                <label
                  htmlFor="instantUtrInput"
                  className="block text-[11px] font-bold text-slate-800 mb-1"
                >
                  {counterPayMode === 'paytm_swipe'
                    ? lang === 'kn'
                      ? 'Paytm ಸ್ಲಿಪ್ RRN / Approval Code *'
                      : 'Paytm Slip RRN / Approval Code *'
                    : lang === 'kn'
                    ? 'Paytm / UPI 12-ಅಂಕಿಯ UTR / Ref No *'
                    : 'Paytm / UPI Transaction ID (UTR) *'}
                </label>
                <input
                  id="instantUtrInput"
                  type="text"
                  required={!verifiedOnlinePayment}
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder={
                    counterPayMode === 'paytm_swipe'
                      ? 'e.g. RRN / Approval Code'
                      : lang === 'kn'
                      ? 'ಪಾವತಿ ನಂತರದ 12 ಅಂಕಿಯ UTR ಸಂಖ್ಯೆ'
                      : 'e.g. 432198765432'
                  }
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
                  <Download className="w-4 h-4 text-amber-300" aria-hidden="true" />
                )}
                <span>
                  {lang === 'kn'
                    ? `₹${currentFee} ಪಾವತಿ ದೃಢೀಕರಿಸಿ & ಡೌನ್‌ಲೋಡ್ ಅನ್‌ಲಾಕ್ ಮಾಡಿ`
                    : `Confirm ₹${currentFee} Payment & Unlock Download`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
