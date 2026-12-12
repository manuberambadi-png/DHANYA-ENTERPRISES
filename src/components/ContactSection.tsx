import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Phone,
  RotateCcw,
  Share2,
  Upload,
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
import { SocialLinks, WhatsAppIcon } from './SocialLinks';

interface ContactSectionProps {
  lang: Language;
  selectedServiceId: string;
  onSelectServiceId: (id: string) => void;
}

interface AttachedDocSummary {
  name: string;
  sizeBytes: number;
  mimeType: string;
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
const MAX_FILES = 5;
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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

export function ContactSection({
  lang,
  selectedServiceId,
  onSelectServiceId,
}: ContactSectionProps) {
  const t = COPY[lang];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [memoryFiles, setMemoryFiles] = useState<File[]>([]);

  const [submitted, setSubmitted] = useState<SubmittedRequest | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SubmittedRequest) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    setErrorMsg(null);
  }, [lang]);

  useEffect(() => {
    const urls = selectedFiles.map((file) =>
      file.type.startsWith('image/') ? URL.createObjectURL(file) : ''
    );
    setPreviewUrls(urls);
    return () => {
      urls.forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [selectedFiles]);

  const addFiles = (incomingList: FileList | null) => {
    if (!incomingList || incomingList.length === 0) return;
    const incoming = Array.from(incomingList);

    if (selectedFiles.length + incoming.length > MAX_FILES) {
      setErrorMsg(t.errFileCount);
      return;
    }

    const validated: File[] = [];
    for (const file of incoming) {
      const mime = file.type.toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(mime)) {
        setErrorMsg(t.errFileType);
        return;
      }
      if (file.size === 0 || file.size > MAX_FILE_BYTES) {
        setErrorMsg(t.errFileSize);
        return;
      }
      validated.push(file);
    }

    setErrorMsg(null);
    setSelectedFiles((prev) => [...prev, ...validated]);
  };

  const removeFileAt = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
    if (errorMsg) setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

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

    if (selectedFiles.length > 0) {
      setIsSubmitting(true);
      setErrorMsg(null);

      try {
        const encodedFiles = await Promise.all(
          selectedFiles.map(async (file) => ({
            name: file.name,
            type: file.type,
            dataBase64: await fileToBase64(file),
          }))
        );

        const response = await fetch('/api/documents/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            phone: normalizedPhone,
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
          };
          batchId = data.batchId;
          referenceId = data.referenceId || referenceId;
          documentUrl = `${window.location.origin}/d/${data.batchId}`;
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

    const fileSummaries: AttachedDocSummary[] = selectedFiles.map((f) => ({
      name: f.name,
      sizeBytes: f.size,
      mimeType: f.type,
    }));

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

    setMemoryFiles(selectedFiles);
    setErrorMsg(null);
    setSubmitted(record);
  };

  const buildWhatsAppMessage = (req: SubmittedRequest) => {
    const fileLines =
      req.files.length > 0
        ? [
            `Documents (${req.files.length}): ${req.files
              .map((f, idx) => `${idx + 1}. ${f.name}`)
              .join(', ')}`,
            req.documentUrl ? `Download Documents: ${req.documentUrl}` : '',
          ]
        : [];

    return [
      `Dhanya Enterprises Service Request (${req.referenceId})`,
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
    setSelectedFiles([]);
    setMemoryFiles([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <section id="contact" className="py-20 bg-[#F3F6FA] border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Office Information & Official Social Media */}
        <div className="lg:col-span-5 space-y-5 text-sm">
          <h2 className="text-3xl font-bold text-slate-900 leading-snug [text-wrap:balance]">
            {t.contactHeading}
          </h2>
          <div>
            <div className="font-bold text-slate-700">{t.addrLabel}</div>
            <p className="text-slate-700 mt-1 leading-relaxed">{t.centerAddress}</p>
          </div>
          <div>
            <div className="font-bold text-slate-800 mb-2">{t.phoneLabel}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={`tel:${MOBILE_TEL}`}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-blue-800 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-[#F3F6FA] border border-slate-200 flex items-center justify-center text-blue-900 shrink-0">
                  <Phone className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {t.callMobileLabel}
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {MOBILE_DISPLAY}
                  </div>
                </div>
              </a>

              <a
                href={`tel:${LANDLINE_TEL}`}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-blue-800 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-[#F3F6FA] border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                  <Phone className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {t.callOfficeLabel}
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {LANDLINE_DISPLAY}
                  </div>
                </div>
              </a>

              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="sm:col-span-2 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                    <WhatsAppIcon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-emerald-100">
                      {t.officialWaLabel}
                    </div>
                    <div className="font-mono text-sm font-bold text-white tabular-nums">
                      WhatsApp · {MOBILE_DISPLAY}
                    </div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-emerald-100 shrink-0" aria-hidden="true" />
              </a>
            </div>
            <p className="text-xs text-slate-600 mt-2">{t.deskWhatsAppNote}</p>
          </div>
          <div>
            <div className="font-bold text-slate-700">{t.emailLabel}</div>
            <p className="mt-1">
              <a
                href="mailto:dhanyaenterpris@gmail.com"
                className="text-blue-800 underline"
              >
                dhanyaenterpris@gmail.com
              </a>{' '}
              ·{' '}
              <a
                href={WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-medium hover:text-blue-900"
              >
                {WEBSITE_DISPLAY}
              </a>
            </p>
          </div>
          <div>
            <div className="font-bold text-slate-700">{t.timingsLabel}</div>
            <p className="text-slate-700 mt-1 leading-relaxed tabular-nums">
              {t.centerTimings}
            </p>
          </div>
          <div className="pt-2 border-t border-slate-200">
            <div className="font-bold text-slate-700 mb-3">{t.socialLabel}</div>
            <SocialLinks variant="light" />
          </div>
        </div>

        {/* Right: Application + Document Upload Form or Confirmation Receipt */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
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
                      {t.receiptDesc}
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
                  <div className="pt-2 border-t border-slate-200">
                    <dt className="text-xs font-semibold text-slate-600 mb-2">
                      {t.receiptDocsLabel} ({submitted.files.length})
                    </dt>
                    <dd className="space-y-1.5">
                      {submitted.files.map((f, idx) => (
                        <div
                          key={`${f.name}-${idx}`}
                          className="flex items-center justify-between gap-2 text-xs bg-white px-3 py-1.5 rounded-lg border border-slate-200"
                        >
                          <span className="truncate font-medium text-slate-800">
                            {idx + 1}. {f.name}
                          </span>
                          <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                            {formatBytes(f.sizeBytes)}
                          </span>
                        </div>
                      ))}
                    </dd>
                  </div>
                )}
                {submitted.documentUrl && (
                  <div className="pt-2 border-t border-slate-200">
                    <dt className="text-xs font-semibold text-slate-600 mb-1">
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
                )}
                {submitted.notes && (
                  <div className="pt-2 border-t border-slate-200">
                    <dt className="text-xs text-slate-500 mb-1">{t.labelNotes}</dt>
                    <dd className="text-xs text-slate-700">{submitted.notes}</dd>
                  </div>
                )}
              </dl>

              {submitted.staticFallback && submitted.files.length > 0 && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
                  {t.receiptStaticFallbackNote}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    buildWhatsAppMessage(submitted)
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap transition-colors"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>{t.receiptOpenWa}</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>

                {canDirectShareFiles && (
                  <button
                    type="button"
                    onClick={handleDirectShareFiles}
                    className="inline-flex items-center gap-2 px-4 py-3 text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>{t.receiptShareDirect}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap cursor-pointer transition-colors"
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

              {/* Document Upload Dropzone */}
              <div>
                <label
                  htmlFor="fDocs"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.labelDocs}
                </label>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    addFiles(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`rounded-xl border-2 border-dashed px-4 py-5 text-center cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-blue-700 bg-blue-50/70'
                      : 'border-slate-300 bg-[#F3F6FA] hover:border-blue-800/60 hover:bg-slate-100/70'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    id="fDocs"
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      addFiles(e.target.files);
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-blue-900">
                      <Upload className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-800">
                      {selectedFiles.length > 0 ? t.docsAddMore : t.docsDropTitle}
                    </p>
                    <p className="text-[11px] text-slate-500">{t.docsDropHint}</p>
                  </div>
                </div>

                {selectedFiles.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {selectedFiles.map((file, idx) => {
                      const previewUrl = previewUrls[idx];
                      return (
                        <li
                          key={`${file.name}-${file.size}-${idx}`}
                          className="flex items-center justify-between gap-3 bg-[#F3F6FA] border border-slate-200 rounded-lg px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {previewUrl ? (
                              <img
                                src={previewUrl}
                                alt={file.name}
                                className="w-9 h-9 rounded object-cover border border-slate-200 shrink-0 bg-white"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded bg-white border border-slate-200 flex items-center justify-center text-blue-900 shrink-0">
                                {file.type === 'application/pdf' ? (
                                  <FileText className="w-4 h-4" aria-hidden="true" />
                                ) : (
                                  <ImageIcon className="w-4 h-4" aria-hidden="true" />
                                )}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {file.name}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                                {formatBytes(file.size)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFileAt(idx)}
                            aria-label={`${t.docsRemove} ${file.name}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded-md cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{t.uploadingBtn}</span>
                  </>
                ) : (
                  <>
                    <WhatsAppIcon className="w-4 h-4" />
                    <span>
                      {selectedFiles.length > 0 ? t.formSubmit : t.formSubmitNoDocs}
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
