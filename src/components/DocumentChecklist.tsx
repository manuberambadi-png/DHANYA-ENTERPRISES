import { CheckSquare, RotateCcw, Square } from 'lucide-react';
import {
  COPY,
  Language,
  SERVICES,
  WHATSAPP_NUMBER,
} from '../data/servicesData';
import { WhatsAppIcon } from './SocialLinks';
import { ServiceIcon } from './ServiceIcon';

interface DocumentChecklistProps {
  lang: Language;
  embedded?: boolean;
  selectedServiceId: string;
  onSelectService: (id: string) => void;
  checkedDocs: Record<string, boolean[]>;
  onToggleDoc: (serviceId: string, index: number, total: number) => void;
  onResetService: (serviceId: string) => void;
  onPrefillForm: (serviceId: string) => void;
}

export function DocumentChecklist({
  lang,
  embedded = false,
  selectedServiceId,
  onSelectService,
  checkedDocs,
  onToggleDoc,
  onResetService,
  onPrefillForm,
}: DocumentChecklistProps) {
  const t = COPY[lang];
  const activeService =
    SERVICES.find((s) => s.id === selectedServiceId) || SERVICES[0];
  const docs = lang === 'kn' ? activeService.docsKn : activeService.docsEn;
  const serviceName = lang === 'kn' ? activeService.nameKn : activeService.nameEn;
  const serviceChecked = checkedDocs[activeService.id] || [];
  const checkedCount = docs.filter((_, idx) => Boolean(serviceChecked[idx])).length;
  const progressPct = docs.length > 0 ? Math.round((checkedCount / docs.length) * 100) : 0;

  const readyDocs = docs.filter((_, idx) => Boolean(serviceChecked[idx]));
  const missingDocs = docs.filter((_, idx) => !serviceChecked[idx]);
  const waText = [
    `Dhanya Enterprises - Document Enquiry`,
    `Service: ${serviceName} (${activeService.code})`,
    readyDocs.length > 0 ? `Ready (${readyDocs.length}/${docs.length}): ${readyDocs.join(', ')}` : '',
    missingDocs.length > 0 ? `Needed / Question: ${missingDocs.join(', ')}` : 'All documents ready!',
  ]
    .filter(Boolean)
    .join('\n');

  const Wrapper = embedded ? 'div' : 'section';

  return (
    <Wrapper
      id={embedded ? undefined : 'checklist'}
      className={embedded ? '' : 'py-10 sm:py-12 bg-[#F7F9FC] border-b border-slate-200'}
    >
      <div className={embedded ? '' : 'max-w-6xl mx-auto px-4 sm:px-6'}>
        {!embedded && (
          <div className="max-w-2xl mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight mb-1.5 [text-wrap:balance]">
              {t.checklistHeading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{t.checklistSub}</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Service Selector List */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-3.5">
            <p className="text-[11px] font-semibold text-slate-500 mb-2.5 px-1">
              {t.checklistSelectLabel}
            </p>
            <div className="space-y-1.5 max-h-[410px] overflow-y-auto pr-1">
              {SERVICES.map((s) => {
                const isSelected = s.id === activeService.id;
                const sDocs = lang === 'kn' ? s.docsKn : s.docsEn;
                const sChecked = (checkedDocs[s.id] || []).filter(Boolean).length;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectService(s.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors flex items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-[#0A1E3D] text-white border-[#0A1E3D]'
                        : 'bg-slate-50/70 text-slate-800 border-slate-200/80 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 leading-snug min-w-0">
                      <ServiceIcon
                        serviceId={s.id}
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-amber-300' : 'text-[#0A1E3D]'
                        }`}
                      />
                      <span className="truncate">
                        <span className={`font-mono mr-1.5 text-[11px] ${isSelected ? 'text-amber-300' : 'text-slate-400'}`}>
                          {s.code}
                        </span>
                        {lang === 'kn' ? s.nameKn : s.nameEn}
                      </span>
                    </span>
                    <span
                      className={`font-mono text-[10px] shrink-0 tabular-nums ${
                        isSelected ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    >
                      {sChecked}/{sDocs.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Checklist Panel */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
            <div className="pb-4 border-b border-slate-200 mb-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                    <span className="font-mono font-semibold text-slate-800">{activeService.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-blue-900 font-semibold">
                      {lang === 'kn' ? activeService.portalKn : activeService.portalEn}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                    {serviceName}
                  </h3>
                </div>
                <div className="w-9 h-9 rounded-md bg-slate-50 border border-slate-200 text-[#0A1E3D] flex items-center justify-center shrink-0">
                  <ServiceIcon serviceId={activeService.id} className="w-4 h-4" />
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-slate-700 tabular-nums">
                    {checkedCount} / {docs.length} {t.checklistProgressSuffix}
                  </span>
                  {checkedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onResetService(activeService.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>{t.checklistReset}</span>
                    </button>
                  )}
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 mb-4">
              {docs.map((doc, i) => {
                const isChecked = Boolean(serviceChecked[i]);
                return (
                  <button
                    key={doc}
                    type="button"
                    onClick={() => onToggleDoc(activeService.id, i, docs.length)}
                    aria-pressed={isChecked}
                    className={`w-full text-left flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-xs sm:text-[13px] font-medium cursor-pointer transition-colors ${
                      isChecked
                        ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950'
                        : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100/80'
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-mono text-[11px] text-slate-500 shrink-0 tabular-nums">
                      {String(i + 1).padStart(2, '0')}.
                    </span>
                    <span className={isChecked ? 'line-through decoration-emerald-700/40' : ''}>
                      {doc}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-slate-500 mb-4">{t.checklistTip}</p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onPrefillForm(activeService.id)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0A1E3D] hover:bg-blue-950 rounded-md whitespace-nowrap cursor-pointer transition-colors"
              >
                {t.checklistPrefillForm}
              </button>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md whitespace-nowrap transition-colors"
              >
                <WhatsAppIcon className="w-3.5 h-3.5" />
                <span>{t.checklistSendWa}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </Wrapper>
  );
}
