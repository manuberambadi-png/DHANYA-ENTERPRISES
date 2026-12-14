import { Search, X } from 'lucide-react';
import {
  CATEGORY_TABS,
  CategoryId,
  COPY,
  Language,
  ServiceItem,
  SERVICES,
} from '../data/servicesData';
import { CategoryIcon, ServiceIcon } from './ServiceIcon';

interface ServicesDirectoryProps {
  lang: Language;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeCategory: CategoryId;
  onCategoryChange: (cat: CategoryId) => void;
  onSelectChecklist: (serviceId: string) => void;
  onRequestService: (serviceId: string) => void;
}

export function ServicesDirectory({
  lang,
  searchQuery,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  onSelectChecklist,
  onRequestService,
}: ServicesDirectoryProps) {
  const t = COPY[lang];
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

  return (
    <section id="services" className="py-20 bg-[#F3F6FA] border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-8">
          <p className="text-xs sm:text-sm font-extrabold text-blue-950 mb-2">{t.servicesTag}</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 mb-3 [text-wrap:balance]">
            {t.servicesHeading}
          </h2>
          <p className="text-base font-semibold text-slate-700 leading-relaxed">{t.servicesSub}</p>
        </div>

        {/* Search Input & Count */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative w-full max-w-2xl">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="w-full pl-11 pr-11 py-3.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800 focus:border-blue-800"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={t.clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-xs font-medium text-slate-600 tabular-nums shrink-0">
            {t.showingPrefix}{' '}
            <span className="font-mono font-semibold text-slate-900">
              {filteredServices.length} / {SERVICES.length}
            </span>
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label={lang === 'kn' ? 'ಸೇವೆಗಳ ವಿಭಾಗಗಳು' : 'Service categories'}
          className="flex items-center gap-1.5 p-1.5 bg-white rounded-xl mb-10 overflow-x-auto border border-slate-200"
        >
          {CATEGORY_TABS.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onCategoryChange(cat.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0A1E3D] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <CategoryIcon categoryId={cat.id} className="w-4 h-4 shrink-0" />
                <span>{lang === 'kn' ? cat.kn : cat.en}</span>
              </button>
            );
          })}
        </div>

        {/* Service Cards or Empty State */}
        {filteredServices.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-xl mx-auto">
            <h3 className="text-lg font-bold text-slate-900 mb-2">{t.emptyTitle}</h3>
            <p className="text-sm text-slate-600 mb-6">{t.emptyDesc}</p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryChange('all');
              }}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer transition-colors"
            >
              {t.emptyReset}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredServices.map((s) => {
              const name = lang === 'kn' ? s.nameKn : s.nameEn;
              const docs = lang === 'kn' ? s.docsKn : s.docsEn;
              const catLabel = lang === 'kn' ? s.catKn : s.catEn;
              const portalLabel = lang === 'kn' ? s.portalKn : s.portalEn;
              const timeLabel = lang === 'kn' ? s.timeKn : s.timeEn;

              return (
                <article
                  key={s.id}
                  className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between transition-colors hover:border-blue-800/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <div className="text-xs text-slate-600 mb-1.5 font-bold flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-extrabold text-slate-800">{s.code}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-blue-900 font-extrabold">{catLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{portalLabel}</span>
                        </div>
                        <h3 className="text-lg sm:text-[1.15rem] font-extrabold text-slate-950 leading-snug">
                          {name}
                        </h3>
                      </div>
                      <div className="w-10 h-10 rounded-lg bg-[#F3F6FA] border border-slate-200 text-blue-900 flex items-center justify-center shrink-0">
                        <ServiceIcon serviceId={s.id} className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="bg-[#F3F6FA] rounded-lg px-3.5 py-2.5 border border-slate-200 mb-4 text-xs flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-600">{t.processingLabel}</span>
                      <span className="font-extrabold text-slate-950 tabular-nums">{timeLabel}</span>
                    </div>

                    <ul className="space-y-1.5 text-xs sm:text-[13px] font-medium text-slate-700 mb-5">
                      {docs.map((doc) => (
                        <li key={doc} className="flex items-start gap-2">
                          <span className="text-blue-900 font-bold select-none" aria-hidden="true">•</span>
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectChecklist(s.id)}
                      className="px-3 py-2.5 text-xs font-extrabold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {t.checklistBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestService(s.id)}
                      className="px-3 py-2.5 text-xs font-extrabold text-white bg-blue-800 hover:bg-blue-900 rounded-lg whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {t.applyBtn}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
