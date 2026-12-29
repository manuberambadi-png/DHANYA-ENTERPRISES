import { useState } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import {
  CATEGORY_TABS,
  CategoryId,
  COPY,
  Language,
  ServiceItem,
  SERVICES,
} from '../data/servicesData';
import { CategoryIcon, ServiceIcon } from './ServiceIcon';

const INITIAL_VISIBLE_COUNT = 9;

interface ServicesDirectoryProps {
  lang: Language;
  embedded?: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeCategory: CategoryId;
  onCategoryChange: (cat: CategoryId) => void;
  onSelectChecklist: (serviceId: string) => void;
  onRequestService: (serviceId: string) => void;
}

export function ServicesDirectory({
  lang,
  embedded = false,
  searchQuery,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  onSelectChecklist,
  onRequestService,
}: ServicesDirectoryProps) {
  const t = COPY[lang];
  const [showAll, setShowAll] = useState(false);
  const q = searchQuery.trim().toLowerCase();

  const filteredServices: ServiceItem[] = SERVICES.filter((s) => {
    const matchesCat = activeCategory === 'all' || s.cat === activeCategory;
    if (!matchesCat) return false;
    if (!q) return true;
    const searchable = [
      s.code,
      s.nameKn,
      s.nameEn,
      s.catKn,
      s.catEn,
      s.portalKn,
      s.portalEn,
      s.keywords,
      ...s.docsKn,
      ...s.docsEn,
    ]
      .join(' ')
      .toLowerCase();
    return searchable.includes(q);
  });

  const shouldLimit = activeCategory === 'all' && !q && !showAll && filteredServices.length > INITIAL_VISIBLE_COUNT;
  const visibleServices = shouldLimit ? filteredServices.slice(0, INITIAL_VISIBLE_COUNT) : filteredServices;
  const hiddenCount = filteredServices.length - visibleServices.length;
  const Wrapper = embedded ? 'div' : 'section';

  return (
    <Wrapper
      id={embedded ? undefined : 'services'}
      className={embedded ? '' : 'py-10 sm:py-12 bg-white border-b border-slate-200'}
    >
      <div className={embedded ? '' : 'max-w-6xl mx-auto px-4 sm:px-6'}>
        {!embedded && (
          <div className="max-w-2xl mb-5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight mb-1.5 [text-wrap:balance]">
              {t.servicesHeading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{t.servicesSub}</p>
          </div>
        )}

        {/* Search Input & Count */}
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full max-w-xl">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/30 focus:border-blue-800 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={t.clearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 tabular-nums shrink-0">
            {t.showingPrefix}{' '}
            <span className="font-mono font-semibold text-slate-900">
              {filteredServices.length} / {SERVICES.length}
            </span>
          </p>
        </div>

        {/* Official Department Filter Tabs */}
        <div
          role="tablist"
          aria-label={lang === 'kn' ? 'ಸೇವೆಗಳ ವಿಭಾಗಗಳು' : 'Service categories'}
          className="flex items-stretch gap-1 p-1 bg-white rounded-lg mb-5 overflow-x-auto border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          {CATEGORY_TABS.map((cat) => {
            const active = activeCategory === cat.id;
            const count =
              cat.id === 'all'
                ? SERVICES.length
                : SERVICES.filter((s) => s.cat === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onCategoryChange(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
                  active
                    ? 'bg-[#0A1E3D] text-white border-amber-400'
                    : 'text-slate-700 border-transparent hover:bg-slate-50 hover:text-[#0A1E3D]'
                }`}
              >
                <CategoryIcon
                  categoryId={cat.id}
                  className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-amber-300' : 'text-slate-500'}`}
                />
                <span>{lang === 'kn' ? cat.kn : cat.en}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? 'text-amber-200' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Service Cards or Empty State */}
        {filteredServices.length === 0 ? (
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-8 text-center max-w-lg mx-auto">
            <h3 className="text-base font-bold text-slate-900 mb-1.5">{t.emptyTitle}</h3>
            <p className="text-xs sm:text-sm text-slate-600 mb-5">{t.emptyDesc}</p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryChange('all');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0A1E3D] hover:bg-blue-950 rounded-md cursor-pointer transition-colors"
            >
              {t.emptyReset}
            </button>
          </div>
        ) : (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleServices.map((s) => {
              const name = lang === 'kn' ? s.nameKn : s.nameEn;
              const docs = lang === 'kn' ? s.docsKn : s.docsEn;
              const catLabel = lang === 'kn' ? s.catKn : s.catEn;
              const portalLabel = lang === 'kn' ? s.portalKn : s.portalEn;
              const timeLabel = lang === 'kn' ? s.timeKn : s.timeEn;

              return (
                <article
                  key={s.id}
                  className="bg-white rounded-lg border border-slate-200 p-4 sm:p-5 flex flex-col justify-between transition-colors hover:border-blue-900/35"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2.5 mb-2.5">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500 mb-1 font-medium flex flex-wrap items-center gap-1">
                          <span className="font-mono font-semibold text-slate-700">{s.code}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-blue-900 font-semibold">{catLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{portalLabel}</span>
                        </div>
                        <h3 className="text-[15px] font-bold text-slate-900 leading-snug">
                          {name}
                        </h3>
                      </div>
                      <div className="w-8 h-8 rounded-md bg-white border border-slate-200 text-[#0A1E3D] flex items-center justify-center shrink-0">
                        <ServiceIcon serviceId={s.id} className="w-4 h-4" />
                      </div>
                    </div>

                    <div className="border-y border-slate-200/70 py-1.5 mb-3 text-[11px] flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-500">{t.processingLabel}</span>
                      <span className="font-semibold text-slate-900 tabular-nums">{timeLabel}</span>
                    </div>

                    <ul className="space-y-1 text-xs text-slate-600 mb-4">
                      {docs.map((doc) => (
                        <li key={doc} className="flex items-start gap-1.5">
                          <span className="text-blue-900 font-bold select-none" aria-hidden="true">•</span>
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-slate-200/60 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectChecklist(s.id)}
                      className="px-2.5 py-2 text-[11px] sm:text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 rounded-md whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {t.checklistBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestService(s.id)}
                      className="px-2.5 py-2 text-[11px] sm:text-xs font-semibold text-white bg-[#0A1E3D] hover:bg-blue-950 rounded-md whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {t.applyBtn}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {activeCategory === 'all' && !q && filteredServices.length > INITIAL_VISIBLE_COUNT && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-[#0A1E3D] bg-white hover:bg-slate-100 border border-slate-300 rounded-md cursor-pointer transition-colors"
              >
                {showAll ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{lang === 'kn' ? 'ಕಡಿಮೆ ಸೇವೆಗಳನ್ನು ತೋರಿಸಿ' : 'Show Fewer Services'}</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? `ಉಳಿದ ${hiddenCount} ಸೇವೆಗಳನ್ನೂ ತೋರಿಸಿ (ಒಟ್ಟು ${filteredServices.length})`
                        : `View All ${filteredServices.length} Services (+${hiddenCount} more)`}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
          </>
        )}
      </div>
    </Wrapper>
  );
}
