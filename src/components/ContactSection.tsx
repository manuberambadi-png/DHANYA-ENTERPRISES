import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  LogIn,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Share2,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  COPY,
  LANDLINE_DISPLAY,
  LANDLINE_TEL,
  Language,
  MOBILE_DISPLAY,
  MOBILE_TEL,
  SERVICES,
  WEBSITE_DISPLAY,
  WEBSITE_URL,
  WHATSAPP_NUMBER,
} from '../data/servicesData';
import type { ClientProfile } from './ClientPortal';
import { SocialLinks, WhatsAppIcon } from './SocialLinks';

interface ContactSectionProps {
  lang: Language;
  selectedServiceId: string;
  onSelectServiceId: (id: string) => void;
  clientToken?: string | null;
  clientProfile?: ClientProfile | null;
  onOpenClientPortal?: (tab: 'login' | 'register') => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
}

interface AttachedDocSummary {
  fileId?: string;
  slotIndex?: number;
  name: string;
  sizeBytes: number;
  mimeType: string;
  downloadUrl?: string;
  viewUrl?: string;
}

interface SubmittedRequest {
  referenceId: string;
  batchId?: string;
  documentUrl?: string;
  staticFallback?: boolean;
  name: string;
  phone: string;
  serviceId: string;
  serviceLabel: string;
  village: string;
  notes: string;
  files: AttachedDocSummary[];
  createdAt: string;
}

const STORAGE_KEY = 'dhanya_seva_last_request_v2';
const SLOT_COUNT = 6;
const MAX_PDF_BYTES = 8 * 1024 * 1024;
const MAX_RAW_IMAGE_BYTES = 18 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
]);
const ALLOWED_EXTENSIONS = /\.(pdf|jpe?g|png|webp)$/i;

const SLOT_LABELS: Array<{ kn: string; en: string }> = [
  { kn: 'ದಾಖಲೆ 1', en: 'Doc 1' },
  { kn: 'ದಾಖಲೆ 2', en: 'Doc 2' },
  { kn: 'ದಾಖಲೆ 3', en: 'Doc 3' },
  { kn: 'ದಾಖಲೆ 4', en: 'Doc 4' },
  { kn: 'ದಾಖಲೆ 5', en: 'Doc 5' },
  { kn: 'ದಾಖಲೆ 6', en: 'Doc 6' },
];

const SLOT_HINTS: Array<{ kn: string; en: string }> = [
  { kn: 'ಆಧಾರ್', en: 'Aadhaar' },
  { kn: 'ಪಾನ್ / ID', en: 'PAN / ID' },
  { kn: 'ಫೋಟೋ', en: 'Photo' },
  { kn: 'ರೇಷನ್ / ಬ್ಯಾಂಕ್', en: 'Ration / Bank' },
  { kn: 'ಪ್ರಮಾಣಪತ್ರ', en: 'Certificate' },
  { kn: 'ಇತರೆ ದಾಖಲೆ', en: 'Other Doc' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferNormalizedMime(file: File): string {
  const mime = file.type.trim().toLowerCase();
  if (mime === 'image/jpg' || mime === 'image/pjpeg') return 'image/jpeg';
  if (ALLOWED_MIME_TYPES.has(mime)) return mime;
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

function isSupportedDocumentFile(file: File): boolean {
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

function createEmptySlots(): Array<File | null> {
  return Array<File | null>(SLOT_COUNT).fill(null);
}

export function ContactSection({
  lang,
  selectedServiceId,
  onSelectServiceId,
  clientToken = null,
  clientProfile = null,
  onOpenClientPortal,
  onOpenPrivacy,
  onOpenTerms,
}: ContactSectionProps) {
  const t = COPY[lang];
  const bulkInputRef = useRef<HTMLInputElement | null>(null);
  const slotInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [name, setName] = useState(clientProfile?.name || '');
  const [phone, setPhone] = useState(clientProfile?.phone || '');
  const [village, setVillage] = useState('');
  const [notes, setNotes] = useState('');
  const [slots, setSlots] = useState<Array<File | null>>(createEmptySlots);
  const [previewUrls, setPreviewUrls] = useState<string[]>(() => Array(SLOT_COUNT).fill(''));
  const [memoryFiles, setMemoryFiles] = useState<File[]>([]);
  const [memoryPreviewUrls, setMemoryPreviewUrls] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [submitted, setSubmitted] = useState<SubmittedRequest | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SubmittedRequest) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (clientProfile) {
      setName((prev) => prev || clientProfile.name);
      setPhone((prev) => prev || clientProfile.phone);
    }
  }, [clientProfile]);

  useEffect(() => {
    setErrorMsg(null);
  }, [lang]);

  useEffect(() => {
    const urls = slots.map((file) =>
      file && inferNormalizedMime(file).startsWith('image/')
        ? URL.createObjectURL(file)
        : ''
    );
    setPreviewUrls(urls);
    return () => {
      urls.forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [slots]);

  useEffect(() => {
    const urls = memoryFiles.map((file) =>
      inferNormalizedMime(file).startsWith('image/') ? URL.createObjectURL(file) : ''
    );
    setMemoryPreviewUrls(urls);
    return () => {
      urls.forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [memoryFiles]);

  const validateAndCompress = async (incoming: File[]): Promise<File[] | null> => {
    for (const file of incoming) {
      if (!isSupportedDocumentFile(file)) {
        setErrorMsg(t.errFileType);
        return null;
      }
      const normMime = inferNormalizedMime(file);
      const maxAllowed = normMime === 'application/pdf' ? MAX_PDF_BYTES : MAX_RAW_IMAGE_BYTES;
      if (file.size === 0 || file.size > maxAllowed) {
        setErrorMsg(t.errFileSize);
        return null;
      }
    }

    setIsProcessingFiles(true);
    setErrorMsg(null);
    try {
      const processed = await Promise.all(
        incoming.map((file) => compressImageIfNeeded(file))
      );
      for (const f of processed) {
        if (f.size === 0 || f.size > MAX_PDF_BYTES) {
          setErrorMsg(t.errFileSize);
          return null;
        }
      }
      return processed;
    } finally {
      setIsProcessingFiles(false);
    }
  };

  // Fill specific column (1..6)
  const setSingleSlotFile = async (slotIndex: number, fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    if (fileList.length > 1) {
      await addMultipleToEmptySlots(fileList);
      return;
    }
    const processed = await validateAndCompress([fileList[0]]);
    if (!processed) return;
    setSlots((prev) => {
      const next = [...prev];
      next[slotIndex] = processed[0];
      return next;
    });
  };

  // Fill next open columns sequentially when picking multiple files
  const addMultipleToEmptySlots = async (incomingList: FileList | null) => {
    if (!incomingList || incomingList.length === 0) return;
    const incoming = Array.from(incomingList);
    const openIndices: number[] = [];
    slots.forEach((f, idx) => {
      if (!f) openIndices.push(idx);
    });

    if (incoming.length > openIndices.length) {
      setErrorMsg(t.errFileCount);
      return;
    }

    const processed = await validateAndCompress(incoming);
    if (!processed) return;

    setSlots((prev) => {
      const next = [...prev];
      let cursor = 0;
      for (const file of processed) {
        while (cursor < SLOT_COUNT && next[cursor] !== null) {
          cursor += 1;
        }
        if (cursor < SLOT_COUNT) {
          next[cursor] = file;
          cursor += 1;
        }
      }
      return next;
    });
  };

  const clearSlot = (slotIndex: number) => {
    setSlots((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    if (errorMsg) setErrorMsg(null);
  };

  const attachedSlots = slots
    .map((file, slotIndex) => (file ? { file, slotIndex } : null))
    .filter((entry): entry is { file: File; slotIndex: number } => entry !== null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isProcessingFiles) return;

    const cleanName = name.trim();
    const digits = phone.replace(/\D/g, '');
    const normalizedPhone =
      digits.length === 12 && digits.startsWith('91')
        ? digits.slice(2)
        : digits;

    if (!cleanName) {
      setErrorMsg(t.errName);
      return;
    }
    if (normalizedPhone.length !== 10) {
      setErrorMsg(t.errPhone);
      return;
    }

    const srv = SERVICES.find((s) => s.id === selectedServiceId) || SERVICES[0];
    const serviceLabel = lang === 'kn' ? srv.nameKn : srv.nameEn;

    let referenceId = `DE-${Math.floor(1000 + Math.random() * 9000)}`;
    let batchId: string | undefined;
    let documentUrl: string | undefined;
    let staticFallback = false;
    let fileSummaries: AttachedDocSummary[] = attachedSlots.map(({ file, slotIndex }) => ({
      slotIndex,
      name: file.name,
      sizeBytes: file.size,
      mimeType: inferNormalizedMime(file) || file.type,
    }));

    if (attachedSlots.length > 0) {
      setIsSubmitting(true);
      setErrorMsg(null);

      try {
        const encodedFiles = await Promise.all(
          attachedSlots.map(async ({ file, slotIndex }) => ({
            slotIndex,
            name: file.name,
            type: inferNormalizedMime(file) || file.type,
            dataBase64: await fileToBase64(file),
          }))
        );

        const uploadHeaders: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (clientToken) {
          uploadHeaders.Authorization = `Bearer ${clientToken}`;
        }

        const response = await fetch('/api/documents/upload', {
          method: 'POST',
          headers: uploadHeaders,
          body: JSON.stringify({
            name: cleanName,
            phone: normalizedPhone,
            email: clientProfile?.email || undefined,
            serviceId: srv.id,
            serviceLabel,
            village: village.trim(),
            notes: notes.trim(),
            files: encodedFiles,
          }),
        });

        if (response.ok) {
          const data = (await response.json()) as {
            batchId: string;
            referenceId: string;
            files?: Array<{
              fileId: string;
              slotIndex?: number;
              originalName: string;
              mimeType: string;
              sizeBytes: number;
              downloadPath?: string;
              viewPath?: string;
            }>;
          };
          batchId = data.batchId;
          referenceId = data.referenceId || referenceId;
          documentUrl = `${window.location.origin}/d/${data.batchId}`;

          if (Array.isArray(data.files) && data.files.length > 0) {
            fileSummaries = data.files.map((sf, idx) => ({
              fileId: sf.fileId,
              slotIndex: typeof sf.slotIndex === 'number' ? sf.slotIndex : idx,
              name: sf.originalName,
              sizeBytes: sf.sizeBytes,
              mimeType: sf.mimeType,
              downloadUrl: sf.downloadPath
                ? `${window.location.origin}${sf.downloadPath}`
                : `${window.location.origin}/api/documents/${encodeURIComponent(data.batchId)}/file/${encodeURIComponent(sf.fileId)}`,
              viewUrl: sf.viewPath
                ? `${window.location.origin}${sf.viewPath}`
                : `${window.location.origin}/api/documents/${encodeURIComponent(data.batchId)}/file/${encodeURIComponent(sf.fileId)}?inline=1`,
            }));
          }
        } else if (response.status === 400 || response.status === 429) {
          const errData = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          setErrorMsg(errData.error || t.errFileType);
          setIsSubmitting(false);
          return;
        } else {
          staticFallback = true;
        }
      } catch {
        staticFallback = true;
      } finally {
        setIsSubmitting(false);
      }
    }

    const record: SubmittedRequest = {
      referenceId,
      batchId,
      documentUrl,
      staticFallback,
      name: cleanName,
      phone: normalizedPhone,
      serviceId: srv.id,
      serviceLabel,
      village: village.trim(),
      notes: notes.trim(),
      files: fileSummaries,
      createdAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore storage errors
    }

    setMemoryFiles(attachedSlots.map((s) => s.file));
    setErrorMsg(null);
    setSubmitted(record);
  };

  const buildWhatsAppMessage = (req: SubmittedRequest) => {
    const fileLines: string[] = [];
    if (req.files.length > 0) {
      if (req.documentUrl) {
        fileLines.push(
          `📄 *ದಾಖಲೆಗಳನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ (Open / Download Documents):*`,
          req.documentUrl
        );
        req.files.forEach((f, idx) => {
          const fileLine = f.downloadUrl
            ? `${idx + 1}. ${f.name} -> ${f.downloadUrl}`
            : `${idx + 1}. ${f.name}`;
          fileLines.push(fileLine);
        });
      } else {
        fileLines.push(
          `Attached Files (${req.files.length}): ${req.files
            .map((f, idx) => `${idx + 1}. ${f.name}`)
            .join(', ')}`
        );
      }
    }

    return [
      `*Dhanya Enterprises Service Request (${req.referenceId})*`,
      `Name: ${req.name}`,
      `Phone: ${req.phone}`,
      `Service: ${req.serviceLabel}`,
      req.village ? `Village: ${req.village}` : '',
      ...fileLines,
      req.notes ? `Notes: ${req.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const canDirectShareFiles = (() => {
    if (memoryFiles.length === 0) return false;
    if (typeof navigator === 'undefined' || !navigator.share || !navigator.canShare) {
      return false;
    }
    try {
      return navigator.canShare({ files: memoryFiles });
    } catch {
      return false;
    }
  })();

  const handleDirectShareFiles = async () => {
    if (!submitted || memoryFiles.length === 0 || !navigator.share) return;
    try {
      await navigator.share({
        title: `Dhanya Enterprises (${submitted.referenceId})`,
        text: buildWhatsAppMessage(submitted),
        files: memoryFiles,
      });
    } catch {
      // user cancelled share dialog
    }
  };

  const handleCopy = async () => {
    if (!submitted) return;
    try {
      await navigator.clipboard.writeText(buildWhatsAppMessage(submitted));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleReset = () => {
    setSubmitted(null);
    setCopied(false);
    setName('');
    setPhone('');
    setVillage('');
    setNotes('');
    setSlots(createEmptySlots());
    setMemoryFiles([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <section id="contact" className="py-14 sm:py-16 bg-[#F3F6FA] border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left: Balanced Office Information Card */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6 text-sm">
          <div className="space-y-5">
            <div>
              <h2 className="text-3xl sm:text-[2rem] font-extrabold text-slate-950 leading-snug [text-wrap:balance]">
                {t.contactHeading}
              </h2>
            </div>

            <div className="rounded-xl bg-[#0A1E3D] text-white p-4 sm:p-5 border-b-4 border-amber-400 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-white/10 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-amber-300">
                    {lang === 'kn' ? 'ಗುಂಡ್ಲುಪೇಟೆ ಅಧಿಕೃತ ಕಚೇರಿ · PIN 571111' : 'Gundlupet Official Center · PIN 571111'}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-100 mt-1 leading-relaxed">
                    {t.centerAddress}
                  </p>
                </div>
              </div>
              <a
                href="https://www.google.com/maps/search/?api=1&query=Dhanya+Enterprises+Ooty+Mysore+Main+Road+Opposite+KSRTC+Bus+Stand+Gundlupet+571111"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-extrabold text-slate-950 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-slate-950" aria-hidden="true" />
                <span>
                  {lang === 'kn' ? 'Google Maps ನಲ್ಲಿ ಕಚೇರಿ ಸ್ಥಳ ನೋಡಿ' : 'Open Location in Google Maps'}
                </span>
              </a>
            </div>

            <div>
              <div className="font-extrabold text-slate-950 mb-2.5">{t.phoneLabel}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={`tel:${MOBILE_TEL}`}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#0A1E3D] hover:bg-blue-950 text-white transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-amber-300">
                      {lang === 'kn' ? 'ಈಗಲೇ ಕರೆ ಮಾಡಿ (Call Now)' : 'Call Now (Mobile)'}
                    </div>
                    <div className="font-mono text-sm font-extrabold text-white tabular-nums">
                      {MOBILE_DISPLAY}
                    </div>
                  </div>
                </a>

                <a
                  href={`tel:${LANDLINE_TEL}`}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#F3F6FA] border border-slate-300 hover:border-blue-800 transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-800 shrink-0">
                    <Phone className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-600">
                      {t.callOfficeLabel}
                    </div>
                    <div className="font-mono text-sm font-extrabold text-slate-950 tabular-nums">
                      {LANDLINE_DISPLAY}
                    </div>
                  </div>
                </a>

                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sm:col-span-2 flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <WhatsAppIcon className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-emerald-100">
                        {t.officialWaLabel}
                      </div>
                      <div className="font-mono text-sm sm:text-base font-extrabold text-white tabular-nums">
                        WhatsApp · {MOBILE_DISPLAY}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-emerald-100 shrink-0" aria-hidden="true" />
                </a>
              </div>
              <p className="text-xs font-medium text-slate-600 mt-2">{t.deskWhatsAppNote}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              <div>
                <div className="font-bold text-slate-800">{t.emailLabel}</div>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <a
                    href="mailto:dhanyaenterpris@gmail.com"
                    className="text-blue-800 underline"
                  >
                    dhanyaenterpris@gmail.com
                  </a>
                  <span className="text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <a
                    href={WEBSITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium text-slate-700 hover:text-blue-900"
                  >
                    {WEBSITE_DISPLAY}
                  </a>
                </p>
              </div>
              <div>
                <div className="font-bold text-slate-800">{t.timingsLabel}</div>
                <p className="text-slate-600 mt-1 leading-relaxed tabular-nums">
                  {t.centerTimings}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <div className="font-bold text-slate-800 mb-3">{t.socialLabel}</div>
            <SocialLinks variant="light" />
          </div>
        </div>

        {/* Right: Application + 6-Column Document Upload Form or Confirmation Receipt */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
          {submitted ? (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {t.receiptTitle}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {lang === 'kn'
                        ? 'ನಿಮ್ಮ ದಾಖಲೆಗಳು ನಮ್ಮ ಕಚೇರಿ ಪೋರ್ಟಲ್‌ಗೆ ತಲುಪಿವೆ. ಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ WhatsApp ನಲ್ಲೂ ಕಳುಹಿಸಿ.'
                        : t.receiptDesc}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {t.receiptTokenLabel}
                  </div>
                  <div className="font-mono text-sm font-bold text-blue-900 tabular-nums">
                    {submitted.referenceId}
                  </div>
                </div>
              </div>

              <dl className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2.5 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-slate-500">{t.labelName.replace(' *', '')}</dt>
                  <dd className="font-semibold text-slate-900">{submitted.name}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-slate-500">{t.labelPhone.replace(' *', '')}</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {submitted.phone}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-slate-500">{t.labelService}</dt>
                  <dd className="font-semibold text-blue-900 text-right">
                    {submitted.serviceLabel}
                  </dd>
                </div>
                {submitted.village && (
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className="text-slate-500">{t.labelVillage}</dt>
                    <dd className="font-medium text-slate-800">{submitted.village}</dd>
                  </div>
                )}

                {submitted.files && submitted.files.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-200">
                    <dt className="text-xs font-semibold text-slate-700 mb-2">
                      {t.receiptDocsLabel} ({submitted.files.length} / {SLOT_COUNT})
                    </dt>
                    <dd className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {submitted.files.map((f, idx) => {
                        const isImg = f.mimeType.startsWith('image/');
                        const thumbUrl = f.viewUrl || memoryPreviewUrls[idx] || '';
                        return (
                          <div
                            key={`${f.name}-${idx}`}
                            className="flex flex-col justify-between gap-2 bg-white p-2 rounded-xl border border-slate-200"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isImg && thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt={f.name}
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-[#F3F6FA] border border-slate-200 flex items-center justify-center text-blue-900 shrink-0">
                                  <FileText className="w-4 h-4" aria-hidden="true" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-[11px] font-bold text-slate-900 truncate">
                                  {idx + 1}. {f.name}
                                </p>
                                <p className="text-[10px] font-mono text-slate-500 tabular-nums">
                                  {formatBytes(f.sizeBytes)}
                                </p>
                              </div>
                            </div>

                            {f.downloadUrl && (
                              <a
                                href={f.downloadUrl}
                                download={f.name}
                                className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-bold text-blue-900 bg-[#F3F6FA] hover:bg-blue-100 border border-slate-200 rounded-lg transition-colors"
                              >
                                <Download className="w-3 h-3" aria-hidden="true" />
                                <span>{lang === 'kn' ? 'ತೆಗೆಯಿರಿ' : 'Save'}</span>
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </dd>
                  </div>
                )}

                {submitted.documentUrl && (
                  <div className="pt-2.5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold text-slate-700 mb-0.5">
                        {t.receiptDocLinkLabel}
                      </dt>
                      <dd className="text-xs">
                        <a
                          href={submitted.documentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-blue-800 underline break-all"
                        >
                          {submitted.documentUrl}
                        </a>
                      </dd>
                    </div>
                    <a
                      href={submitted.documentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg whitespace-nowrap shrink-0 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'kn' ? 'ದಾಖಲೆ ನೋಡಿ' : 'Open Docs'}</span>
                    </a>
                  </div>
                )}

                {submitted.notes && (
                  <div className="pt-2 border-t border-slate-200">
                    <dt className="text-xs text-slate-500 mb-1">{t.labelNotes}</dt>
                    <dd className="text-xs text-slate-700">{submitted.notes}</dd>
                  </div>
                )}
              </dl>

              {submitted.staticFallback && submitted.files.length > 0 && (
                <div className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded-xl px-4 py-3">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">
                    {canDirectShareFiles
                      ? lang === 'kn'
                        ? 'ನೇರ ಫೈಲ್ ಕಳುಹಿಸಲು ಕೆಳಗಿನ "ಫೋನ್‌ನಿಂದ ನೇರ ಫೈಲ್ ಶೇರ್ ಮಾಡಿ" ಬಟನ್ ಒತ್ತಿ WhatsApp ಆಯ್ಕೆಮಾಡಿ.'
                        : 'Tap "Share Files Directly via Phone" below to attach the document files straight into WhatsApp.'
                      : t.receiptStaticFallbackNote}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                {canDirectShareFiles && (
                  <button
                    type="button"
                    onClick={handleDirectShareFiles}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-xl whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>{t.receiptShareDirect}</span>
                  </button>
                )}

                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    buildWhatsAppMessage(submitted)
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl whitespace-nowrap transition-colors"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>
                    {submitted.documentUrl
                      ? lang === 'kn'
                        ? 'ದಾಖಲೆ ಲಿಂಕ್ ವಾಟ್ಸಾಪ್‌ಗೆ ಕಳುಹಿಸಿ'
                        : 'Send Document Link on WhatsApp'
                      : t.receiptOpenWa}
                  </span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>{copied ? t.receiptCopied : t.receiptCopy}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>{t.receiptNew}</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-lg font-bold text-slate-900">{t.formTitle}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{t.formSub}</p>
              </div>

              {onOpenClientPortal && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-[#F3F6FA] px-3.5 py-2.5 text-xs">
                  {clientProfile ? (
                    <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                      <span>
                        {lang === 'kn'
                          ? `ಲಾಗಿನ್ ಆಗಿದೆ: ${clientProfile.name} (${clientProfile.userId})`
                          : `Signed in: ${clientProfile.name} (${clientProfile.userId})`}
                      </span>
                    </div>
                  ) : (
                    <>
                      <span className="text-slate-700 font-medium">
                        {lang === 'kn'
                          ? 'ನಿಮ್ಮ ಅರ್ಜಿ ಸ್ಟೇಟಸ್ ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ನಾಗರಿಕ ಇ-ಸೇವಾ ಖಾತೆಗೆ ಲಾಗಿನ್ / ನೋಂದಣಿ ಮಾಡಿ'
                          : 'Sign in or register on the Citizen e-Seva Portal to track your application'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenClientPortal('login')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 font-bold text-[#0A1E3D] bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
                        >
                          <LogIn className="w-3 h-3" aria-hidden="true" />
                          <span>{lang === 'kn' ? 'ಲಾಗಿನ್' : 'Login'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenClientPortal('register')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer"
                        >
                          <UserPlus className="w-3 h-3" aria-hidden="true" />
                          <span>{lang === 'kn' ? 'ನೋಂದಣಿ' : 'Register'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
                >
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="fName"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {t.labelName}
                  </label>
                  <input
                    id="fName"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={t.phName}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  />
                </div>
                <div>
                  <label
                    htmlFor="fPhone"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {t.labelPhone}
                  </label>
                  <input
                    id="fPhone"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={t.phPhone}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="fService"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {t.labelService}
                  </label>
                  <select
                    id="fService"
                    value={selectedServiceId}
                    onChange={(e) => onSelectServiceId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  >
                    {SERVICES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} · {lang === 'kn' ? s.nameKn : s.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="fVillage"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {t.labelVillage}
                  </label>
                  <input
                    id="fVillage"
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder={t.phVillage}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  />
                </div>
              </div>

              {/* 6-Column Document Upload Box (4 to 6 Documents) */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void addMultipleToEmptySlots(e.dataTransfer.files);
                }}
                className={`rounded-xl border p-3.5 transition-colors ${
                  isDragging
                    ? 'border-blue-700 bg-blue-50/70'
                    : 'border-slate-200 bg-[#F3F6FA]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      {t.labelDocs} ({attachedSlots.length} / {SLOT_COUNT})
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {t.docsDropHint}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      ref={bulkInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                      onChange={(e) => {
                        void addMultipleToEmptySlots(e.target.files);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={isProcessingFiles || attachedSlots.length >= SLOT_COUNT}
                      onClick={() => bulkInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-50 rounded-lg cursor-pointer transition-colors"
                    >
                      {isProcessingFiles ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {lang === 'kn' ? 'ಒಟ್ಟಿಗೆ ಆಯ್ಕೆ ಮಾಡಿ' : 'Select Multiple'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* 6 Dedicated Document Columns */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {slots.map((file, slotIdx) => {
                    const slotTitle = SLOT_LABELS[slotIdx][lang];
                    const slotHint = SLOT_HINTS[slotIdx][lang];
                    const previewUrl = previewUrls[slotIdx];
                    const isPdf = file && inferNormalizedMime(file) === 'application/pdf';

                    return (
                      <div
                        key={slotIdx}
                        className={`relative rounded-xl border bg-white p-2 flex flex-col justify-between min-h-[116px] ${
                          file
                            ? 'border-emerald-500 ring-1 ring-emerald-500/20'
                            : 'border-dashed border-slate-300 hover:border-blue-800/60'
                        }`}
                      >
                        <input
                          ref={(el) => {
                            slotInputRefs.current[slotIdx] = el;
                          }}
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                          onChange={(e) => {
                            void setSingleSlotFile(slotIdx, e.target.files);
                            e.target.value = '';
                          }}
                          className="sr-only"
                        />

                        {file ? (
                          <>
                            <button
                              type="button"
                              onClick={() => clearSlot(slotIdx)}
                              aria-label={`${t.docsRemove} ${slotTitle}`}
                              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center cursor-pointer shadow-sm z-10"
                            >
                              <X className="w-3 h-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => slotInputRefs.current[slotIdx]?.click()}
                              className="w-full text-left cursor-pointer flex flex-col gap-1.5"
                            >
                              {previewUrl ? (
                                <img
                                  src={previewUrl}
                                  alt={file.name}
                                  className="w-full h-14 object-cover rounded-lg border border-slate-200 bg-slate-50"
                                />
                              ) : (
                                <div className="w-full h-14 rounded-lg bg-[#F3F6FA] border border-slate-200 flex items-center justify-center text-blue-900">
                                  {isPdf ? (
                                    <FileText className="w-5 h-5" aria-hidden="true" />
                                  ) : (
                                    <ImageIcon className="w-5 h-5" aria-hidden="true" />
                                  )}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="text-[10px] font-bold text-emerald-800 truncate">
                                  {slotTitle}
                                </div>
                                <div className="text-[10px] text-slate-600 truncate">
                                  {file.name}
                                </div>
                                <div className="text-[9px] font-mono text-slate-400 tabular-nums">
                                  {formatBytes(file.size)}
                                </div>
                              </div>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => slotInputRefs.current[slotIdx]?.click()}
                            className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-center py-2 cursor-pointer"
                          >
                            <div className="w-7 h-7 rounded-full bg-[#F3F6FA] border border-slate-200 flex items-center justify-center text-blue-900">
                              <Plus className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <div className="text-[11px] font-bold text-slate-800">
                              {slotTitle}
                            </div>
                            <div className="text-[10px] text-slate-500 leading-tight">
                              {slotHint}
                            </div>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="fNotes"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.labelNotes}
                </label>
                <textarea
                  id="fNotes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.phNotes}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              {(onOpenPrivacy || onOpenTerms) && (
                <p className="text-xs font-medium text-slate-600 leading-relaxed">
                  {lang === 'kn' ? 'ದಾಖಲೆ ಸಲ್ಲಿಸುವ ಮೂಲಕ ನೀವು ನಮ್ಮ ' : 'By submitting documents, you agree to our '}
                  {onOpenPrivacy && (
                    <button
                      type="button"
                      onClick={onOpenPrivacy}
                      className="font-bold text-blue-900 underline hover:text-blue-700 cursor-pointer"
                    >
                      {lang === 'kn' ? 'ಗೌಪ್ಯತಾ ನೀತಿ' : 'Privacy Policy'}
                    </button>
                  )}
                  {onOpenPrivacy && onOpenTerms && (lang === 'kn' ? ' ಮತ್ತು ' : ' and ')}
                  {onOpenTerms && (
                    <button
                      type="button"
                      onClick={onOpenTerms}
                      className="font-bold text-blue-900 underline hover:text-blue-700 cursor-pointer"
                    >
                      {lang === 'kn' ? 'ನಿಯಮಗಳು ಹಾಗೂ ಷರತ್ತುಗಳಿಗೆ' : 'Terms & Conditions'}
                    </button>
                  )}
                  {lang === 'kn' ? ' ಸಮ್ಮತಿಸುತ್ತೀರಿ.' : '.'}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isProcessingFiles}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl shadow-sm cursor-pointer transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{t.uploadingBtn}</span>
                  </>
                ) : (
                  <>
                    <WhatsAppIcon className="w-5 h-5" />
                    <span>
                      {attachedSlots.length > 0 ? t.formSubmit : t.formSubmitNoDocs}
                    </span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
