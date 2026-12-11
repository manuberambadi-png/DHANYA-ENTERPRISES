import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { COPY, Language } from '../data/servicesData';
import { WhatsAppIcon } from './SocialLinks';

interface ViewerFileItem {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

interface ViewerBatchData {
  batchId: string;
  referenceId: string;
  name: string;
  phone: string;
  serviceId: string;
  serviceLabel: string;
  village: string;
  notes: string;
  createdAt: string;
  expiresAt: string;
  files: ViewerFileItem[];
}

interface DocumentBatchViewerProps {
  batchId: string;
  lang: Language;
  onToggleLang: (next: Language) => void;
  onBackHome: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentBatchViewer({
  batchId,
  lang,
  onToggleLang,
  onBackHome,
}: DocumentBatchViewerProps) {
  const t = COPY[lang];
  const [data, setData] = useState<ViewerBatchData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/documents/${encodeURIComponent(batchId)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(t.viewerNotFound);
        }
        return (await res.json()) as ViewerBatchData;
      })
      .then((json) => {
        if (!cancelled) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(t.viewerNotFound);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [batchId, t.viewerNotFound]);

  return (
    <section className="py-10 sm:py-14 bg-[#F3F6FA] min-h-[70vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.viewerBackHome}</span>
          </button>

          <div
            role="group"
            aria-label={lang === 'kn' ? 'ಭಾಷೆ ಆಯ್ಕೆ' : 'Language selector'}
            className="inline-flex items-center gap-1 p-0.5 bg-[#0A1E3D] rounded-lg border border-slate-800"
          >
            <button
              type="button"
              onClick={() => onToggleLang('kn')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                lang === 'kn'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              ಕನ್ನಡ
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                lang === 'en'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              English
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="bg-[#0A1E3D] text-white px-6 py-5 border-b-2 border-amber-400">
            <p className="text-xs font-semibold text-amber-300 mb-1">
              {t.viewerBadge}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold">{t.viewerTitle}</h1>
          </div>

          <div className="p-6 sm:p-8">
            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-600">
                <Loader2 className="w-7 h-7 animate-spin text-blue-900" aria-hidden="true" />
                <p className="text-sm font-medium">{t.uploadingBtn}</p>
              </div>
            ) : error || !data ? (
              <div className="py-10 text-center space-y-4">
                <p className="text-base font-semibold text-slate-800">
                  {error || t.viewerNotFound}
                </p>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer transition-colors"
                >
                  {t.viewerBackHome}
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Applicant Metadata */}
                <div className="bg-[#F3F6FA] rounded-xl border border-slate-200 p-5 space-y-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <div>
                      <span className="text-xs text-slate-500 block">
                        {t.receiptTokenLabel}
                      </span>
                      <span className="font-mono text-base font-bold text-blue-900 tabular-nums">
                        {data.referenceId}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      {new Date(data.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-xs text-slate-500 block">
                        {t.labelName.replace(' *', '')}
                      </span>
                      <span className="font-bold text-slate-900">{data.name}</span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">
                        {t.labelPhone.replace(' *', '')}
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {data.phone}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">
                        {t.labelService}
                      </span>
                      <span className="font-semibold text-blue-900">
                        {data.serviceLabel}
                      </span>
                    </div>
                    {data.village && (
                      <div>
                        <span className="text-xs text-slate-500 block">
                          {t.labelVillage}
                        </span>
                        <span className="font-medium text-slate-800">
                          {data.village}
                        </span>
                      </div>
                    )}
                  </div>

                  {data.notes && (
                    <div className="pt-2 border-t border-slate-200">
                      <span className="text-xs text-slate-500 block mb-0.5">
                        {t.labelNotes}
                      </span>
                      <p className="text-xs sm:text-sm text-slate-700">{data.notes}</p>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 flex flex-wrap gap-2.5">
                    <a
                      href={`tel:${data.phone}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {t.viewerCallClient} ({data.phone})
                      </span>
                    </a>
                    <a
                      href={`https://wa.me/91${data.phone}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5" />
                      <span>{t.viewerWaClient}</span>
                    </a>
                  </div>
                </div>

                {/* Files List */}
                <div>
                  <h2 className="text-base font-bold text-slate-900 mb-3">
                    {t.viewerFilesHeading} ({data.files.length})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {data.files.map((file) => {
                      const downloadUrl = `/api/documents/${encodeURIComponent(
                        data.batchId
                      )}/file/${encodeURIComponent(file.fileId)}`;
                      const isImage = file.mimeType.startsWith('image/');

                      return (
                        <div
                          key={file.fileId}
                          className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-4 flex flex-col justify-between gap-3"
                        >
                          {isImage ? (
                            <div className="rounded-lg overflow-hidden bg-white border border-slate-200 aspect-[4/3]">
                              <img
                                src={`${downloadUrl}?inline=1`}
                                alt={file.originalName}
                                className="w-full h-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="rounded-lg bg-white border border-slate-200 aspect-[4/3] flex flex-col items-center justify-center gap-2 text-blue-900">
                              <FileText className="w-10 h-10" aria-hidden="true" />
                              <span className="text-xs font-mono font-semibold text-slate-600">
                                PDF Document
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                                {isImage ? (
                                  <ImageIcon className="w-3.5 h-3.5 text-blue-900 shrink-0" aria-hidden="true" />
                                ) : (
                                  <FileText className="w-3.5 h-3.5 text-blue-900 shrink-0" aria-hidden="true" />
                                )}
                                <span className="truncate">{file.originalName}</span>
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                                {formatBytes(file.sizeBytes)}
                              </p>
                            </div>
                            <a
                              href={downloadUrl}
                              download={file.originalName}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-blue-800 hover:bg-blue-900 rounded-lg whitespace-nowrap shrink-0 transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.viewerDownload}</span>
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500 pt-2 border-t border-slate-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>{t.viewerExpiryNote}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
