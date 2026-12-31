import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  Image as ImageIcon,
  Loader2,
  QrCode,
  Receipt,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { Language, MOBILE_DISPLAY } from '../data/servicesData';
import type { ClientProfile } from './ClientPortal';
import {
  getPortalConfigFromCloud,
  saveApplicationToCloud,
  subscribeToPortalConfigInCloud,
} from '../utils/cloudPortalStore';
import { SmartPaytmQr } from './SmartPaytmQr';
import { CounterPaymentToggle, OnlinePayButton } from './OnlinePayButton';
import { VerifiedOnlinePayment } from '../utils/razorpayCheckout';

interface PanPortalConfig {
  newPanFee: number;
  correctionPanFee: number;
  upiId: string;
  merchantName: string;
  hasQrImage: boolean;
  updatedAt: string | null;
}

interface CitizenPanDeskProps {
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

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function CitizenPanDesk({
  lang,
  clientToken,
  clientProfile,
  onSubmitted,
}: CitizenPanDeskProps) {
  const [panType, setPanType] = useState<'new' | 'correction'>('new');
  const [config, setConfig] = useState<PanPortalConfig>({
    newPanFee: 200,
    correctionPanFee: 200,
    upiId: '',
    merchantName: 'Dhanya Enterprises',
    hasQrImage: false,
    updatedAt: null,
  });

  const [applicantName, setApplicantName] = useState(clientProfile.name || '');
  const [applicantPhone, setApplicantPhone] = useState(clientProfile.phone || '');
  const [dob, setDob] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [existingPan, setExistingPan] = useState('');
  const [correctionDetails, setCorrectionDetails] = useState('');
  const [village, setVillage] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [counterPayMode, setCounterPayMode] = useState<'paytm_qr' | 'paytm_swipe'>('paytm_qr');
  const [verifiedOnlinePayment, setVerifiedOnlinePayment] =
    useState<VerifiedOnlinePayment | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // 6 slots aligned directly with the 6-column Owner Admin Portal:
  // 0: Passport Photo *, 1: DOB (SSLC Marks Card) *, 2: Address Proof (Aadhaar) *,
  // 3: Signature *, 4: Old PAN / Extra (Optional), 5: Paytm Payment Screenshot *
  const [slotFiles, setSlotFiles] = useState<Array<File | null>>([
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  const [slotPreviews, setSlotPreviews] = useState<string[]>(['', '', '', '', '', '']);
  const fileInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [processingSlot, setProcessingSlot] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    referenceId: string;
    serviceLabel: string;
    amount: number;
    utrNumber: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/pan-portal/config')
        .then((res) => (res.ok ? (res.json() as Promise<PanPortalConfig>) : null))
        .catch(() => null),
      getPortalConfigFromCloud().catch(() => null),
    ]).then(([serverData, cloudData]) => {
      if (!active) return;
      if (serverData && typeof serverData.newPanFee === 'number') {
        setConfig({
          ...serverData,
          newPanFee: cloudData?.newPanFee ?? serverData.newPanFee,
          correctionPanFee: cloudData?.correctionPanFee ?? serverData.correctionPanFee,
          upiId: cloudData?.upiId || serverData.upiId,
          merchantName: cloudData?.merchantName || serverData.merchantName,
        });
      } else if (cloudData) {
        setConfig((prev) => ({
          ...prev,
          newPanFee: cloudData.newPanFee,
          correctionPanFee: cloudData.correctionPanFee,
          upiId: cloudData.upiId || prev.upiId,
          merchantName: cloudData.merchantName || prev.merchantName,
        }));
      }
    });
    const unsubCloud = subscribeToPortalConfigInCloud((cloudData) => {
      if (!active || !cloudData) return;
      setConfig((prev) => ({
        ...prev,
        newPanFee: cloudData.newPanFee ?? prev.newPanFee,
        correctionPanFee: cloudData.correctionPanFee ?? prev.correctionPanFee,
        upiId: cloudData.upiId || prev.upiId,
        merchantName: cloudData.merchantName || prev.merchantName,
      }));
    });
    return () => {
      active = false;
      unsubCloud();
    };
  }, []);

  useEffect(() => {
    const urls = slotFiles.map((f) =>
      f && inferNormalizedMime(f).startsWith('image/') ? URL.createObjectURL(f) : ''
    );
    setSlotPreviews(urls);
    return () => {
      urls.forEach((u) => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, [slotFiles]);

  const activeFee = panType === 'new' ? config.newPanFee : config.correctionPanFee;

  const handleSelectFile = async (slotIdx: number, fileList: FileList | null) => {
    const raw = fileList?.[0];
    if (!raw) return;
    setErrorMsg(null);

    if (!isSupportedFile(raw)) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು PDF, JPG, PNG ಅಥವಾ WEBP ಫೈಲ್ ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
          : 'Please upload only PDF, JPG, PNG, or WEBP files.'
      );
      return;
    }

    const mime = inferNormalizedMime(raw);
    const maxAllowed = mime === 'application/pdf' ? MAX_PDF_BYTES : MAX_RAW_IMAGE_BYTES;
    if (raw.size > maxAllowed) {
      setErrorMsg(
        lang === 'kn'
          ? 'ಫೈಲ್ ಗಾತ್ರ ತುಂಬಾ ದೊಡ್ಡದಾಗಿದೆ (PDF ಗರಿಷ್ಠ 8 MB).'
          : 'File is too large (PDF max 8 MB).'
      );
      return;
    }

    setProcessingSlot(slotIdx);
    try {
      const prepared = await compressImageIfNeeded(raw);
      if (prepared.size > MAX_PDF_BYTES) {
        setErrorMsg(
          lang === 'kn'
            ? 'ಕಂಪ್ರೆಸ್ ಮಾಡಿದ ನಂತರವೂ ಫೈಲ್ 8 MB ಗಿಂತ ಹೆಚ್ಚಿದೆ.'
            : 'File exceeds 8 MB even after compression.'
        );
        return;
      }
      setSlotFiles((prev) => {
        const next = [...prev];
        next[slotIdx] = prepared;
        return next;
      });
    } finally {
      setProcessingSlot(null);
    }
  };

  const handleClearSlot = (slotIdx: number) => {
    setSlotFiles((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
    const inputEl = fileInputRefs.current[slotIdx];
    if (inputEl) inputEl.value = '';
  };

  const handleCopyUpi = () => {
    if (!config.upiId) return;
    navigator.clipboard?.writeText(config.upiId).catch(() => undefined);
    setCopiedUpi(true);
    window.setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const cleanName = applicantName.trim();
    const cleanPhone = applicantPhone.replace(/\D/g, '').slice(-10);
    if (cleanName.length < 2 || cleanPhone.length !== 10) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಅರ್ಜಿದಾರರ ಹೆಸರು ಮತ್ತು 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ನಂಬರ್ ನಮೂದಿಸಿ.'
          : 'Please enter valid applicant name and 10-digit mobile number.'
      );
      return;
    }
    if (!dob.trim() || !fatherName.trim()) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಜನ್ಮ ದಿನಾಂಕ (DOB) ಮತ್ತು ತಂದೆಯ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.'
          : 'Please enter Date of Birth and Father Name.'
      );
      return;
    }
    if (panType === 'correction' && existingPan.trim().length < 10) {
      setErrorMsg(
        lang === 'kn'
          ? 'ತಿದ್ದುಪಡಿಗಾಗಿ ದಯವಿಟ್ಟು 10 ಅಂಕಿಯ ಹಳೆಯ PAN ಕಾರ್ಡ್ ನಂಬರ್ ನಮೂದಿಸಿ.'
          : 'Please enter your 10-character Existing PAN Number for correction.'
      );
      return;
    }

    // Check 4 mandatory client documents + Paytm Payment Screenshot (slot 5)
    const missingNames: string[] = [];
    if (!slotFiles[0]) {
      missingNames.push(lang === 'kn' ? 'ಪಾಸ್‌ಪೋರ್ಟ್ ಫೋಟೋ' : 'Passport Size Photo');
    }
    if (!slotFiles[1]) {
      missingNames.push(
        lang === 'kn' ? 'SSLC ಅಂಕಪಟ್ಟಿ (DOB)' : 'DOB Doc (SSLC Marks Card)'
      );
    }
    if (!slotFiles[2]) {
      missingNames.push(
        lang === 'kn' ? 'ಆಧಾರ್ ಕಾರ್ಡ್ (Address)' : 'Address Proof (Aadhaar Card)'
      );
    }
    if (!slotFiles[3]) {
      missingNames.push(lang === 'kn' ? 'ಸಹಿ (Signature)' : 'Signature');
    }
    if (!slotFiles[5]) {
      missingNames.push(
        lang === 'kn' ? 'Paytm ಪೇಮೆಂಟ್ ಸ್ಕ್ರೀನ್‌ಶಾಟ್' : 'Paytm Payment Screenshot'
      );
    }

    if (missingNames.length > 0) {
      setErrorMsg(
        lang === 'kn'
          ? `ದಯವಿಟ್ಟು ಅಗತ್ಯವಿರುವ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ: ${missingNames.join(', ')}`
          : `Please upload required documents: ${missingNames.join(', ')}`
      );
      return;
    }

    const cleanUtr = verifiedOnlinePayment?.paymentId || utrNumber.trim();
    if (!verifiedOnlinePayment && cleanUtr.length < 6) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು Paytm ಪಾವತಿ ಮಾಡಿದ ನಂತರ 12 ಅಂಕಿಯ UPI Transaction ID / UTR ನಂಬರ್ ನಮೂದಿಸಿ.'
          : 'Please enter your Paytm / UPI Transaction ID (UTR number) after payment.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const filesPayload: Array<{
        name: string;
        type: string;
        dataBase64: string;
        slotIndex: number;
      }> = [];

      for (let idx = 0; idx < slotFiles.length; idx++) {
        const file = slotFiles[idx];
        if (!file) continue;
        const dataBase64 = await fileToBase64(file);
        filesPayload.push({
          name: file.name,
          type: inferNormalizedMime(file) || 'application/octet-stream',
          dataBase64,
          slotIndex: idx,
        });
      }

      const serviceId = panType === 'new' ? 'pan-new' : 'pan-correction';
      const serviceLabel =
        panType === 'new'
          ? lang === 'kn'
            ? 'ಹೊಸ ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಅರ್ಜಿ (New PAN Apply)'
            : 'New PAN Card Application'
          : lang === 'kn'
          ? 'ಪ್ಯಾನ್ ಕಾರ್ಡ್ ತಿದ್ದುಪಡಿ (PAN Correction)'
          : 'PAN Card Correction';

      const notesParts = [
        `DOB: ${dob.trim()}`,
        `Father: ${fatherName.trim()}`,
        ...(panType === 'correction' && existingPan.trim()
          ? [`Old PAN: ${existingPan.trim().toUpperCase()}`]
          : []),
        ...(panType === 'correction' && correctionDetails.trim()
          ? [`Correction: ${correctionDetails.trim()}`]
          : []),
        `Paytm Paid: ₹${activeFee} (UTR: ${cleanUtr})`,
      ];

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
          serviceId,
          serviceLabel,
          village: village.trim(),
          notes: notesParts.join(' | '),
          panDetails: {
            applicationType: panType,
            dob: dob.trim(),
            fatherName: fatherName.trim(),
            existingPan: panType === 'correction' ? existingPan.trim().toUpperCase() : '',
            correctionDetails: panType === 'correction' ? correctionDetails.trim() : '',
          },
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
              ? 'ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
              : 'Could not submit application. Please try again.')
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
          serviceId,
          serviceLabel,
          village: village.trim(),
          notes: notesParts.join(' | '),
          applicationType: panType,
          dob: dob.trim(),
          fatherName: fatherName.trim(),
          existingPan: panType === 'correction' ? existingPan.trim().toUpperCase() : '',
          correctionDetails: panType === 'correction' ? correctionDetails.trim() : '',
          paymentAmount: verifiedOnlinePayment?.amount || activeFee,
          paymentUtr: cleanUtr,
          paymentMethod: verifiedOnlinePayment ? verifiedOnlinePayment.method : counterPayMode,
          fileNames: filesPayload.map((f) => f.name),
        }).catch(() => undefined);
      }

      setSubmittedReceipt({
        referenceId: data.referenceId,
        serviceLabel,
        amount: activeFee,
        utrNumber: cleanUtr,
      });
      setSlotFiles([null, null, null, null, null, null]);
      fileInputRefs.current.forEach((el) => {
        if (el) el.value = '';
      });
      setDob('');
      setFatherName('');
      setExistingPan('');
      setCorrectionDetails('');
      setUtrNumber('');
      onSubmitted();
    } catch {
      setErrorMsg(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Unable to reach server. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const docSlotMeta: Array<{
    slotIdx: number;
    required: boolean;
    titleKn: string;
    titleEn: string;
    hintKn: string;
    hintEn: string;
    accept: string;
  }> = [
    {
      slotIdx: 0,
      required: true,
      titleKn: '1. ಪಾಸ್‌ಪೋರ್ಟ್ ಸೈಜ್ ಫೋಟೋ *',
      titleEn: '1. Passport Size Photo *',
      hintKn: 'ಸ್ಪಷ್ಟವಾದ ಪಾಸ್‌ಪೋರ್ಟ್ ಅಳತೆಯ ಫೋಟೋ (JPG/PNG)',
      hintEn: 'Clear color passport photo (JPG/PNG)',
      accept: 'image/jpeg,image/png,image/webp,application/pdf',
    },
    {
      slotIdx: 1,
      required: true,
      titleKn: '2. ಜನ್ಮ ದಿನಾಂಕ ದಾಖಲೆ (SSLC ಅಂಕಪಟ್ಟಿ) *',
      titleEn: '2. DOB Doc (SSLC Marks Card) *',
      hintKn: 'SSLC ಅಂಕಪಟ್ಟಿ ಪ್ರತಿ (PDF / Photo)',
      hintEn: 'SSLC Marks Card copy (PDF / Photo)',
      accept: 'application/pdf,image/jpeg,image/png,image/webp',
    },
    {
      slotIdx: 2,
      required: true,
      titleKn: '3. ವಿಳಾಸದ ಪುರಾವೆ (ಆಧಾರ್ ಕಾರ್ಡ್) *',
      titleEn: '3. Address Proof (Aadhaar Card) *',
      hintKn: 'ಆಧಾರ್ ಕಾರ್ಡ್ ಮುಂಭಾಗ & ಹಿಂಭಾಗ (PDF / Photo)',
      hintEn: 'Aadhaar Card copy (PDF / Photo)',
      accept: 'application/pdf,image/jpeg,image/png,image/webp',
    },
    {
      slotIdx: 3,
      required: true,
      titleKn: '4. ಸಹಿ (Signature) *',
      titleEn: '4. Signature *',
      hintKn: 'ಬಿಳಿ ಹಾಳೆಯಲ್ಲಿ ಕಪ್ಪು/ನೀಲಿ ಪೆನ್ ಸಹಿ ಫೋಟೋ',
      hintEn: 'Signature photo on plain white paper',
      accept: 'image/jpeg,image/png,image/webp,application/pdf',
    },
    {
      slotIdx: 4,
      required: false,
      titleKn:
        panType === 'correction'
          ? '5. ಹಳೆಯ ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಪ್ರತಿ (ಐಚ್ಛಿಕ)'
          : '5. ಹೆಚ್ಚುವರಿ ದಾಖಲೆ (ಐಚ್ಛಿಕ)',
      titleEn:
        panType === 'correction'
          ? '5. Old PAN Card Copy (Optional)'
          : '5. Supporting Doc (Optional)',
      hintKn:
        panType === 'correction'
          ? 'ಹಳೆಯ ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಫೋಟೋ ಇದ್ದರೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ'
          : 'ಬೇಕಿದ್ದರೆ ಇತರೆ ದಾಖಲೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
      hintEn:
        panType === 'correction'
          ? 'Upload existing PAN copy if available'
          : 'Optional supporting document',
      accept: 'application/pdf,image/jpeg,image/png,image/webp',
    },
  ];

  const qrSrc = config.hasQrImage
    ? `/api/pan-portal/qr${config.updatedAt ? `?v=${encodeURIComponent(config.updatedAt)}` : ''}`
    : '';

  const upiDeepLink = config.upiId
    ? `upi://pay?pa=${encodeURIComponent(config.upiId)}&pn=${encodeURIComponent(
        config.merchantName || 'Dhanya Enterprises'
      )}&am=${activeFee}&cu=INR&tn=${encodeURIComponent(
        panType === 'new' ? 'New PAN Apply' : 'PAN Correction'
      )}`
    : '';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="bg-[#0A1E3D] text-white px-5 sm:px-6 py-4 border-b-2 border-amber-400 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold text-amber-300">
            {lang === 'kn'
              ? 'ಆನ್‌ಲೈನ್ ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಅರ್ಜಿ & ಪಾವತಿ ವಿಭಾಗ'
              : 'ONLINE PAN CARD APPLY & PAYMENT DESK'}
          </p>
          <h2 className="text-lg sm:text-xl font-bold">
            {lang === 'kn'
              ? 'ಹೊಸ ಪ್ಯಾನ್ ಕಾರ್ಡ್ / ಪ್ಯಾನ್ ತಿದ್ದುಪಡಿ ಅರ್ಜಿ'
              : 'PAN Card — New Apply & Correction'}
          </h2>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-white/15 border border-white/20 px-3 py-1.5 rounded-lg text-xs font-bold text-amber-200">
          <CreditCard className="w-4 h-4" aria-hidden="true" />
          <span>
            {lang === 'kn' ? `ಸೇವಾ ಶುಲ್ಕ: ₹${activeFee}` : `Service Fee: ₹${activeFee}`}
          </span>
        </div>
      </div>

      {/* Mode Selector: New PAN vs PAN Correction */}
      <div className="grid grid-cols-2 border-b border-slate-200 bg-[#F3F6FA]">
        <button
          type="button"
          onClick={() => {
            setPanType('new');
            setSubmittedReceipt(null);
            setErrorMsg(null);
          }}
          className={`py-3.5 px-3 text-xs sm:text-sm font-bold flex flex-col sm:flex-row items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            panType === 'new'
              ? 'bg-white text-[#0A1E3D] border-b-2 border-[#0A1E3D]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>{lang === 'kn' ? 'ಹೊಸ ಪ್ಯಾನ್ ಅರ್ಜಿ (New Apply)' : 'New PAN Apply'}</span>
          <span className="font-mono text-xs bg-amber-100 text-amber-950 px-2 py-0.5 rounded-md">
            ₹{config.newPanFee}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPanType('correction');
            setSubmittedReceipt(null);
            setErrorMsg(null);
          }}
          className={`py-3.5 px-3 text-xs sm:text-sm font-bold flex flex-col sm:flex-row items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            panType === 'correction'
              ? 'bg-white text-[#0A1E3D] border-b-2 border-[#0A1E3D]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>{lang === 'kn' ? 'ಪ್ಯಾನ್ ತಿದ್ದುಪಡಿ (Correction)' : 'PAN Correction'}</span>
          <span className="font-mono text-xs bg-amber-100 text-amber-950 px-2 py-0.5 rounded-md">
            ₹{config.correctionPanFee}
          </span>
        </button>
      </div>

      <div className="p-5 sm:p-6">
        {submittedReceipt ? (
          <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" aria-hidden="true" />
            <h3 className="text-lg font-bold text-emerald-950">
              {lang === 'kn'
                ? 'ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಅರ್ಜಿ ಮತ್ತು ಪಾವತಿ ಯಶಸ್ವಿಯಾಗಿ ಸಲ್ಲಿಕೆಯಾಗಿದೆ!'
                : 'PAN Application & Payment Submitted Successfully!'}
            </h3>
            <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs font-mono font-bold">
              <span className="bg-[#0A1E3D] text-white px-3 py-1 rounded-md">
                Ref: {submittedReceipt.referenceId}
              </span>
              <span className="bg-white border border-emerald-300 text-emerald-900 px-3 py-1 rounded-md">
                Paytm: ₹{submittedReceipt.amount} · UTR: {submittedReceipt.utrNumber}
              </span>
            </div>
            <p className="text-xs text-slate-700 max-w-lg mx-auto">
              {lang === 'kn'
                ? 'ನಿಮ್ಮ ದಾಖಲೆಗಳು ಮತ್ತು Paytm ರಶೀದಿ ಕಚೇರಿಗೆ ತಲುಪಿದೆ. ಕೆಳಗಿನ "ನೀವು ಸಲ್ಲಿಸಿದ ಅರ್ಜಿಗಳು" ಪಟ್ಟಿಯಲ್ಲಿ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಬಹುದು.'
                : 'Your documents and Paytm payment receipt have been sent to Dhanya Enterprises. Track status below.'}
            </p>
            <button
              type="button"
              onClick={() => setSubmittedReceipt(null)}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-xl cursor-pointer"
            >
              {lang === 'kn' ? 'ಮತ್ತೊಂದು ಪ್ಯಾನ್ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ' : 'Submit Another PAN Application'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitApplication} className="space-y-6">
            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
              >
                {errorMsg}
              </div>
            )}

            {/* Step 1: Applicant Details */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#0A1E3D] border-b border-slate-200 pb-2">
                {lang === 'kn'
                  ? 'ಹಂತ 1: ಅರ್ಜಿದಾರರ ವಿವರಗಳು'
                  : 'Step 1: Applicant Details'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'kn'
                      ? 'ಪೂರ್ಣ ಹೆಸರು (ಆಧಾರ್ ಪ್ರಕಾರ) *'
                      : 'Full Name (As per Aadhaar) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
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
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'kn' ? 'ಜನ್ಮ ದಿನಾಂಕ (DOB) *' : 'Date of Birth (DOB) *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'kn'
                      ? 'ತಂದೆಯ ಹೆಸರು (ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಮೇಲೆ ಮುದ್ರಣಕ್ಕಾಗಿ) *'
                      : 'Father Name (For PAN Card Print) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder={lang === 'kn' ? 'ಉದಾ: ಮಹಾದೇವಪ್ಪ' : 'Father full name'}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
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
                    placeholder={lang === 'kn' ? 'ಉದಾ: ಗುಂಡ್ಲುಪೇಟೆ' : 'e.g. Gundlupet'}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  />
                </div>

                {panType === 'correction' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'kn'
                        ? 'ಹಳೆಯ ಪ್ಯಾನ್ ನಂಬರ್ (10 ಅಂಕಿ) *'
                        : 'Existing PAN Number (10 chars) *'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={10}
                      value={existingPan}
                      onChange={(e) => setExistingPan(e.target.value.toUpperCase())}
                      placeholder="ABCDE1234F"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                    />
                  </div>
                )}
              </div>

              {panType === 'correction' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'kn'
                      ? 'ಏನು ತಿದ್ದುಪಡಿ ಮಾಡಬೇಕು? (ಉದಾ: ಹೆಸರು, ಜನ್ಮ ದಿನಾಂಕ, ಫೋಟೋ, ಸಹಿ)'
                      : 'Correction Details (Name / DOB / Father Name / Photo / Signature)'}
                  </label>
                  <input
                    type="text"
                    value={correctionDetails}
                    onChange={(e) => setCorrectionDetails(e.target.value)}
                    placeholder={
                      lang === 'kn'
                        ? 'ತಿದ್ದುಪಡಿ ಮಾಡಬೇಕಾದ ವಿವರ ಬರೆಯಿರಿ...'
                        : 'Mention what needs to be corrected...'
                    }
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  />
                </div>
              )}
            </div>

            {/* Step 2: Client Required Documents */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#0A1E3D] border-b border-slate-200 pb-2">
                {lang === 'kn'
                  ? 'ಹಂತ 2: ಅಗತ್ಯ ದಾಖಲೆಗಳ ಅಪ್‌ಲೋಡ್ (ಫೋಟೋ, SSLC, ಆಧಾರ್, ಸಹಿ)'
                  : 'Step 2: Required Client Documents (Photo, SSLC, Aadhaar, Signature)'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {docSlotMeta.map((slot) => {
                  const file = slotFiles[slot.slotIdx];
                  const preview = slotPreviews[slot.slotIdx];
                  const isBusy = processingSlot === slot.slotIdx;

                  return (
                    <div
                      key={slot.slotIdx}
                      className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                        file
                          ? 'bg-emerald-50/50 border-emerald-300'
                          : slot.required
                          ? 'bg-[#F3F6FA] border-slate-300'
                          : 'bg-slate-50 border-dashed border-slate-300'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {lang === 'kn' ? slot.titleKn : slot.titleEn}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {lang === 'kn' ? slot.hintKn : slot.hintEn}
                        </p>
                      </div>

                      <input
                        ref={(el) => {
                          fileInputRefs.current[slot.slotIdx] = el;
                        }}
                        type="file"
                        accept={slot.accept}
                        className="hidden"
                        onChange={(e) => void handleSelectFile(slot.slotIdx, e.target.files)}
                      />

                      {file ? (
                        <div className="bg-white rounded-lg border border-emerald-200 p-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {preview ? (
                              <img
                                src={preview}
                                alt={file.name}
                                className="w-10 h-10 object-cover rounded border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                                <FileText className="w-5 h-5 text-blue-900" aria-hidden="true" />
                              </div>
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
                            onClick={() => handleClearSlot(slot.slotIdx)}
                            aria-label="Remove"
                            className="p-1 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => fileInputRefs.current[slot.slotIdx]?.click()}
                          className="w-full py-2.5 px-3 text-xs font-bold text-[#0A1E3D] bg-white hover:bg-blue-50 border border-slate-300 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Upload className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
                          )}
                          <span>
                            {lang === 'kn' ? 'ಫೈಲ್ ಆಯ್ಕೆಮಾಡಿ' : 'Choose File'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Paytm QR Scanner Payment */}
            <div className="rounded-2xl border-2 border-[#002970]/25 bg-[#F3F8FF] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 pb-3">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-[#002970]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-bold text-[#002970]">
                      {lang === 'kn'
                        ? 'ಹಂತ 3: Paytm QR ಸ್ಕ್ಯಾನರ್ ಪಾವತಿ (Payment Required)'
                        : 'Step 3: Paytm QR Scanner Payment'}
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      {lang === 'kn'
                        ? 'Paytm / PhonePe / GPay ಮೂಲಕ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಪಾವತಿಸಿದ ನಂತರ UTR ನಂಬರ್ ಮತ್ತು ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಹಾಕಿ.'
                        : 'Scan via Paytm / UPI App, pay the service fee, and attach your Transaction ID + screenshot.'}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-base font-extrabold text-white bg-[#002970] px-3.5 py-1 rounded-lg">
                  ₹{activeFee}
                </span>
              </div>

              <OnlinePayButton
                lang={lang}
                serviceId={panType === 'new' ? 'pan-new' : 'pan-correction'}
                amount={activeFee}
                description={panType === 'new' ? 'New PAN Card Application' : 'PAN Card Correction'}
                customerName={clientProfile.name}
                customerPhone={clientProfile.phone}
                customerEmail={clientProfile.email}
                verifiedPayment={verifiedOnlinePayment}
                onVerified={(payment) => {
                  setVerifiedOnlinePayment(payment);
                  setUtrNumber(payment.paymentId);
                }}
                onClearVerified={() => setVerifiedOnlinePayment(null)}
              />

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                {/* Left: Paytm Scanner Image */}
                <div className="md:col-span-5 bg-white rounded-xl border border-blue-200 p-4 flex flex-col items-center text-center space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#002970] bg-sky-100 px-3 py-1 rounded-md">
                    <span>Paytm · UPI ACCEPTED</span>
                  </div>

                  <SmartPaytmQr
                    hasQrImage={config.hasQrImage}
                    qrImgSrc={qrSrc}
                    upiId={config.upiId}
                    merchantName={config.merchantName}
                    amount={activeFee}
                    note={panType === 'new' ? 'New PAN Apply' : 'PAN Correction'}
                    alt="Dhanya Enterprises Paytm Payment QR Scanner"
                    className="w-48 h-48 sm:w-52 sm:h-52 object-contain rounded-lg border border-slate-200 bg-white p-1"
                    emptyFallback={
                      <div className="w-48 h-48 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-4 text-xs text-slate-600 space-y-2">
                        <QrCode className="w-10 h-10 text-slate-400" aria-hidden="true" />
                        <p className="font-semibold">
                          {lang === 'kn'
                            ? `Paytm / PhonePe ನಂಬರ್: ${MOBILE_DISPLAY}`
                            : `Pay via Paytm/UPI: ${MOBILE_DISPLAY}`}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {lang === 'kn'
                            ? '(ಮಾಲೀಕರು /admin ನಲ್ಲಿ Paytm QR ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು)'
                            : '(Owner can upload QR scanner image in /admin)'}
                        </p>
                      </div>
                    }
                  />

                  <p className="text-xs font-bold text-slate-900">
                    {config.merchantName || 'Dhanya Enterprises'}
                  </p>

                  {config.upiId && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span className="text-[11px] font-mono bg-slate-100 border border-slate-200 px-2 py-1 rounded text-slate-800">
                        {config.upiId}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-900 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded border border-blue-200 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}

                  {upiDeepLink && (
                    <a
                      href={upiDeepLink}
                      className="w-full py-2 px-3 text-xs font-bold text-white bg-[#002970] hover:bg-blue-900 rounded-lg inline-flex items-center justify-center gap-1.5"
                    >
                      <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {lang === 'kn'
                          ? `Paytm / UPI ಆ್ಯಪ್ ಮೂಲಕ ₹${activeFee} ಪಾವತಿಸಿ`
                          : `Open UPI App to Pay ₹${activeFee}`}
                      </span>
                    </a>
                  )}
                </div>

                {/* Right: Transaction ID + Payment Screenshot Upload (Slot 5) */}
                <div className="md:col-span-7 space-y-3.5">
                  <CounterPaymentToggle
                    lang={lang}
                    mode={counterPayMode}
                    onChange={setCounterPayMode}
                  />
                  <div>
                    <label
                      htmlFor="panUtrInput"
                      className="block text-xs font-bold text-slate-800 mb-1"
                    >
                      {counterPayMode === 'paytm_swipe'
                        ? lang === 'kn'
                          ? 'Paytm ಸ್ಲಿಪ್ RRN / Approval Code *'
                          : 'Paytm Slip RRN / Approval Code *'
                        : lang === 'kn'
                        ? 'Paytm / UPI Transaction ID (UTR No) *'
                        : 'Paytm / UPI Transaction ID (UTR Number) *'}
                    </label>
                    <input
                      id="panUtrInput"
                      type="text"
                      required={!verifiedOnlinePayment}
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      placeholder={
                        counterPayMode === 'paytm_swipe'
                          ? lang === 'kn'
                            ? 'ಸ್ಲಿಪ್‌ನಲ್ಲಿರುವ RRN / Approval Code'
                            : 'e.g. RRN / Approval Code'
                          : lang === 'kn'
                          ? 'ಉದಾ: 432198765432 (12 ಅಂಕಿಯ UTR ನಂಬರ್)'
                          : 'e.g. 432198765432'
                      }
                      className="w-full px-3.5 py-2.5 bg-white border border-blue-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                    />
                  </div>

                  {/* Slot 5: Payment Screenshot */}
                  <div className="rounded-xl border border-blue-200 bg-white p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Receipt className="w-4 h-4 text-[#002970]" aria-hidden="true" />
                        <span>
                          {lang === 'kn'
                            ? 'Paytm ಪೇಮೆಂಟ್ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಅಪ್‌ಲೋಡ್ *'
                            : 'Upload Paytm Payment Screenshot *'}
                        </span>
                      </span>
                      {slotFiles[5] && (
                        <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                          {lang === 'kn' ? 'ಲಗತ್ತಿಸಲಾಗಿದೆ' : 'Attached'}
                        </span>
                      )}
                    </div>

                    <input
                      ref={(el) => {
                        fileInputRefs.current[5] = el;
                      }}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="hidden"
                      onChange={(e) => void handleSelectFile(5, e.target.files)}
                    />

                    {slotFiles[5] ? (
                      <div className="bg-emerald-50/70 rounded-lg border border-emerald-200 p-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {slotPreviews[5] ? (
                            <img
                              src={slotPreviews[5]}
                              alt={slotFiles[5].name}
                              className="w-12 h-12 object-cover rounded border border-slate-200 shrink-0"
                            />
                          ) : (
                            <ImageIcon className="w-8 h-8 text-blue-900 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {slotFiles[5].name}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500">
                              {formatBytes(slotFiles[5].size)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleClearSlot(5)}
                          className="p-1.5 rounded-md text-slate-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={processingSlot === 5}
                        onClick={() => fileInputRefs.current[5]?.click()}
                        className="w-full py-2.5 px-3 text-xs font-bold text-[#002970] bg-sky-50 hover:bg-sky-100 border border-blue-200 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        {processingSlot === 5 ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Upload className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {lang === 'kn'
                            ? 'Paytm ರಶೀದಿ / ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಆಯ್ಕೆಮಾಡಿ'
                            : 'Choose Paytm Payment Screenshot'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {lang === 'kn'
                  ? `ಪ್ಯಾನ್ ಅರ್ಜಿ & ₹${activeFee} ಪಾವತಿ ರಶೀದಿ ಸಲ್ಲಿಸಿ`
                  : `Submit PAN Application & ₹${activeFee} Payment Receipt`}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
