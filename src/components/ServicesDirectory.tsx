import { useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Copy, LogIn, Mail, Search, X } from 'lucide-react';
import {
  CategoryId,
  COPY,
  Language,
  ServiceItem,
  SERVICES,
} from '../data/servicesData';
import { CategoryIcon, ServiceIcon } from './ServiceIcon';

interface DepartmentMeta {
  code: string;
  id: Exclude<CategoryId, 'all'>;
  titleKn: string;
  titleEn: string;
  scopeKn: string;
  scopeEn: string;
  officialEmail: string;
}

const OFFICIAL_DEPARTMENTS: DepartmentMeta[] = [
  {
    code: 'DEPT-01',
    id: 'gov',
    titleKn: 'ಸರ್ಕಾರಿ & ಇ-ಸೇವಾ ವಿಭಾಗ',
    titleEn: 'Government & e-Seva Services',
    scopeKn: 'GST ನೋಂದಣಿ · ITR ಫೈಲಿಂಗ್ · MSME · ಪ್ಯಾನ್ ಕಾರ್ಡ್ · ಪಾಸ್‌ಪೋರ್ಟ್ · ವೋಟರ್ ಐಡಿ',
    scopeEn: 'GST Registration · ITR Filing · MSME · PAN Card · Passport · Voter ID',
    officialEmail: 'info@dhanyaenterprises.co.in',
  },
  {
    code: 'DEPT-02',
    id: 'travel',
    titleKn: 'ಟ್ರಾವೆಲ್ಸ್ ಟಿಕೆಟ್ ಬುಕಿಂಗ್ ವಿಭಾಗ',
    titleEn: 'Travels Tickets Booking',
    scopeKn: 'ರೈಲು · ವಿಮಾನ · ಬಸ್ · ಹೋಟೆಲ್ ಕೊಠಡಿ · ಕ್ಯಾಬ್ ಬುಕಿಂಗ್ · ವೀಸಾ ಸೇವೆಗಳು',
    scopeEn: 'Train · Flight · Bus · Hotel Rooms · Cab Booking · Visa Services',
    officialEmail: 'travels@dhanyaenterprises.co.in',
  },
  {
    code: 'DEPT-03',
    id: 'insurance',
    titleKn: 'ವಿಮಾ ಸೇವಾ ವಿಭಾಗ',
    titleEn: 'Insurance Services',
    scopeKn: 'ಆರೋಗ್ಯ ವಿಮೆ · ಸಾಮಾನ್ಯ ವಿಮೆ · ವಾಹನ ವಿಮೆ & ನವೀಕರಣ',
    scopeEn: 'Health Insurance · General Insurance · Vehicle Insurance & Renewal',
    officialEmail: 'insurance@dhanyaenterprises.co.in',
  },
  {
    code: 'DEPT-04',
    id: 'banking',
    titleKn: 'ಬ್ಯಾಂಕಿಂಗ್ & ಹಣಕಾಸು ವಿಭಾಗ',
    titleEn: 'Banking & Financial Services',
    scopeKn: 'AEPS ನಗದು ಹಿಂಪಡೆಯುವಿಕೆ · ಹಣ ವರ್ಗಾವಣೆ · ಮಿನಿ-ATM · ಸಾಲ ಸೇವೆಗಳು',
    scopeEn: 'AEPS Cash Withdrawal · Money Transfer · Mini-ATM · Loan Facilitation',
    officialEmail: 'accounts@dhanyaenterprises.co.in',
  },
  {
    code: 'DEPT-05',
    id: 'certificates',
    titleKn: 'ಪ್ರಮಾಣ ಪತ್ರಗಳು & ಭೂ ದಾಖಲೆ ವಿಭಾಗ',
    titleEn: 'Certificates & Land Records',
    scopeKn: 'ಜಾತಿ & ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ · ಭೂಮಿ RTC / ಪಹಣಿ · MR · EC · ಇ-ಖಾತಾ',
    scopeEn: 'Caste & Income · Bhoomi RTC · Mutation (MR) · EC · e-Khata',
    officialEmail: 'support@dhanyaenterprises.co.in',
  },
];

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
  const [copiedMail, setCopiedMail] = useState<string | null>(null);
  const q = searchQuery.trim().toLowerCase();

  const handleCopyMail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedMail(email);
      window.setTimeout(() => {
        setCopiedMail((prev) => (prev === email ? null : prev));
      }, 1800);
    } catch {
      setCopiedMail(null);
    }
  };

  const getDeptEmail = (cat: Exclude<CategoryId, 'all'>): string =>
    OFFICIAL_DEPARTMENTS.find((d) => d.id === cat)?.officialEmail || 'info@dhanyaenterprises.co.in';

  const isDepartmentOpen = activeCategory !== 'all';
  const showResults = isDepartmentOpen || q.length > 0;
  const activeDept = isDepartmentOpen
    ? OFFICIAL_DEPARTMENTS.find((d) => d.id === activeCategory)
    : undefined;

  const filteredServices: ServiceItem[] = showResults
    ? SERVICES.filter((s) => {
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
      })
    : [];

  const Wrapper = embedded ? 'div' : 'section';

  return (
    <Wrapper
      id={embedded ? undefined : 'services'}
      className={embedded ? '' : 'py-10 sm:py-12 bg-white border-b border-slate-200'}
    >
      <div className={embedded ? '' : 'w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12'}>
        {!embedded && (
          <div className="max-w-2xl mb-5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight mb-1.5 [text-wrap:balance]">
              {t.servicesHeading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{t.servicesSub}</p>
          </div>
        )}

        {/* Search & Navigation Bar */}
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
              placeholder={
                lang === 'kn'
                  ? 'ಸೇವೆ ಹುಡುಕಿ (ಉದಾ: GST, ITR, ರೈಲು, RTC, ವಿಮೆ)...'
                  : 'Search service by name or code (e.g. GST, ITR, Train, RTC)...'
              }
              aria-label={t.searchPlaceholder}
              className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-300 rounded-md text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B3C8C]/20 focus:border-[#0B3C8C] transition-colors"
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

          {showResults && (
            <button
              type="button"
              onClick={() => {
                onCategoryChange('all');
                onSearchChange('');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0B3C8C] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'kn' ? 'ಎಲ್ಲಾ ವಿಭಾಗಗಳಿಗೆ ಹಿಂತಿರುಗಿ' : 'All Departments'}</span>
            </button>
          )}
        </div>

        {/* Official Structured Department Register (Default View) */}
        {!showResults ? (
          <div className="bg-white rounded-xl border border-[#CBD9EE] overflow-hidden service-card-3d">
            {/* Official 3D Royal Blue Header */}
            <div className="bg-digital-card text-white px-4 sm:px-5 py-3.5 border-b-2 border-[#F97316] flex items-center justify-between gap-3">
              <div className="text-xs sm:text-[13px] font-bold tracking-wide">
                {lang === 'kn'
                  ? 'ಅಧಿಕೃತ ಸೇವಾ ವಿಭಾಗಗಳ ಸೂಚ್ಯಂಕ (Department Directory)'
                  : 'Official Department Directory'}
              </div>
              <span className="text-[11px] font-mono font-medium text-[#FBBF24] hidden sm:inline tabular-nums">
                {SERVICES.length}+ {lang === 'kn' ? 'ಸೇವೆಗಳು · ವಿಭಾಗ ತೆರೆಯಿರಿ' : 'services · Select a department'}
              </span>
            </div>

            {/* 3D Elevated Department Folder Cards */}
            <div className="p-3 sm:p-4 space-y-2.5 sm:space-y-3 bg-[#ECF2FB]">
              {OFFICIAL_DEPARTMENTS.map((dept, idx) => {
                const count = SERVICES.filter((s) => s.cat === dept.id).length;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => onCategoryChange(dept.id)}
                    className="group service-row-3d rounded-xl w-full text-left px-3.5 sm:px-5 py-3.5 sm:py-4 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B3C8C]"
                  >
                    <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
                      <div className="service-icon-3d w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0">
                        <span
                          aria-hidden="true"
                          style={{ animationDelay: `${idx * 0.2}s` }}
                          className="icon-beacon-dot absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#FBBF24] border-2 border-white print:hidden"
                        />
                        <span
                          style={{ animationDelay: `${idx * 0.28}s` }}
                          className="icon-blink inline-flex items-center justify-center"
                        >
                          <CategoryIcon categoryId={dept.id} className="w-5 h-5" />
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono text-[11px] font-bold text-[#0B3C8C] tabular-nums">
                            {dept.code}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                            {count} {lang === 'kn' ? 'ಸೇವೆಗಳು' : 'services'}
                          </span>
                        </div>
                        <h3 className="text-[14.5px] sm:text-[15.5px] font-bold text-slate-950 group-hover:text-[#0B3C8C] leading-snug mt-0.5">
                          {lang === 'kn' ? dept.titleKn : dept.titleEn}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          {lang === 'kn' ? dept.scopeKn : dept.scopeEn}
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex items-center justify-end sm:justify-start gap-1 text-xs font-bold text-[#0B3C8C] group-hover:text-[#EA4B0E] whitespace-nowrap shrink-0 pt-1.5 sm:pt-0 border-t border-slate-200/80 sm:border-0 transition-colors print:hidden">
                      <span>{lang === 'kn' ? 'ಸೇವೆಗಳನ್ನು ತೆರೆಯಿರಿ' : 'Open Services'}</span>
                      <ChevronRight
                        className="w-4 h-4 text-[#EA4B0E] group-hover:translate-x-1 transition-transform shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compact Department Switcher */}
            <div
              role="tablist"
              aria-label={lang === 'kn' ? 'ಅಧಿಕೃತ ಸೇವಾ ವಿಭಾಗಗಳು' : 'Official departments'}
              className="flex items-stretch gap-1 overflow-x-auto pb-0.5"
            >
              {OFFICIAL_DEPARTMENTS.map((dept) => {
                const active = activeCategory === dept.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onCategoryChange(active ? 'all' : dept.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                      active
                        ? 'bg-[#0B3C8C] text-white border-[#F97316]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-[#0B3C8C]'
                    }`}
                  >
                    <CategoryIcon
                      categoryId={dept.id}
                      className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#FBBF24]' : 'text-slate-500'}`}
                    />
                    <span>{lang === 'kn' ? dept.titleKn : dept.titleEn}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Department Register */}
            <div className="bg-white rounded-xl border border-[#CBD9EE] overflow-hidden service-card-3d">
              <div className="bg-digital-card text-white px-4 sm:px-5 py-3.5 border-b-2 border-[#F97316] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-bold truncate">
                    {activeDept
                      ? `${activeDept.code} — ${lang === 'kn' ? activeDept.titleKn : activeDept.titleEn}`
                      : lang === 'kn'
                      ? 'ಹುಡುಕಾಟ ಫಲಿತಾಂಶಗಳು'
                      : 'Search Results'}
                  </div>
                  <div className="text-[11px] text-[#FBBF24] mt-0.5">
                    {lang === 'kn'
                      ? 'ಯಾವುದೇ ಸೇವೆಯನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ ನಾಗರಿಕ ಲಾಗಿನ್ ಅಥವಾ ನೋಂದಣಿ ಮಾಡಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.'
                      : 'Click any service below to sign in or register on the Citizen Portal.'}
                  </div>
                </div>

                {/* Right-side Related Department Official Mail & Count */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activeDept && (
                    <div className="inline-flex items-center gap-1.5 bg-white/10 border border-cyan-300/35 rounded-lg px-2.5 py-1.5 backdrop-blur-sm">
                      <Mail className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                      <a
                        href={`mailto:${activeDept.officialEmail}`}
                        className="text-xs font-mono font-semibold text-white hover:text-[#FBBF24] transition-colors break-all"
                      >
                        {activeDept.officialEmail}
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyMail(activeDept.officialEmail)}
                        aria-label={lang === 'kn' ? 'ಇಮೇಲ್ ಕಾಪಿ' : 'Copy email'}
                        className="p-1 rounded hover:bg-white/15 text-cyan-100 cursor-pointer print:hidden"
                      >
                        {copiedMail === activeDept.officialEmail ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  )}
                  <span className="text-xs font-mono font-semibold text-cyan-100 tabular-nums shrink-0 px-2">
                    {filteredServices.length}{' '}
                    {lang === 'kn' ? 'ಸೇವೆಗಳು' : filteredServices.length === 1 ? 'service' : 'services'}
                  </span>
                </div>
              </div>

              {filteredServices.length === 0 ? (
                <div className="p-8 text-center">
                  <h3 className="text-base font-bold text-slate-900 mb-1.5">{t.emptyTitle}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 mb-5">{t.emptyDesc}</p>
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange('');
                      onCategoryChange('all');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0B3C8C] hover:bg-[#072257] rounded-md cursor-pointer transition-colors"
                  >
                    {lang === 'kn' ? 'ವಿಭಾಗಗಳಿಗೆ ಹಿಂತಿರುಗಿ' : 'Back to Departments'}
                  </button>
                </div>
              ) : (
                <div className="p-3 sm:p-4 space-y-2.5 bg-[#ECF2FB]">
                  {filteredServices.map((s, idx) => {
                    const name = lang === 'kn' ? s.nameKn : s.nameEn;
                    const portalLabel = lang === 'kn' ? s.portalKn : s.portalEn;
                    const timeLabel = lang === 'kn' ? s.timeKn : s.timeEn;
                    const serviceMail = getDeptEmail(s.cat);

                    return (
                      <div
                        key={s.id}
                        className="service-row-3d rounded-xl px-3.5 sm:px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                      >
                        {/* Clickable Service Identity — Opens Citizen Login / Register */}
                        <button
                          type="button"
                          onClick={() => onRequestService(s.id)}
                          className="group flex-1 min-w-0 text-left flex items-start gap-3 cursor-pointer"
                        >
                          <div className="service-icon-3d-sm w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                            <span
                              aria-hidden="true"
                              style={{ animationDelay: `${(idx % 6) * 0.2}s` }}
                              className="icon-beacon-dot absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#FBBF24] border border-white print:hidden"
                            />
                            <span
                              style={{ animationDelay: `${(idx % 6) * 0.24}s` }}
                              className="icon-blink inline-flex items-center justify-center"
                            >
                              <ServiceIcon serviceId={s.id} className="w-4 h-4" />
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="font-mono font-bold text-[#0B3C8C] tabular-nums">
                                {s.code}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{portalLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{timeLabel}</span>
                            </div>
                            <h3 className="text-sm sm:text-[15px] font-bold text-slate-950 group-hover:text-[#0B3C8C] group-hover:underline decoration-[#EA4B0E] underline-offset-2 leading-snug mt-0.5">
                              {name}
                            </h3>
                          </div>
                        </button>

                        {/* Side Official Related Mail + Row Actions */}
                        <div className="flex flex-wrap items-center gap-2 pl-12 lg:pl-0 shrink-0">
                          <a
                            href={`mailto:${serviceMail}`}
                            title={serviceMail}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono font-semibold text-[#0B4F6C] bg-cyan-50/90 hover:bg-[#0B4F6C] hover:text-white border border-cyan-200 rounded-md whitespace-nowrap transition-colors"
                          >
                            <Mail className="w-3 h-3 text-[#EA4B0E] shrink-0" aria-hidden="true" />
                            <span>{serviceMail}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => onSelectChecklist(s.id)}
                            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap cursor-pointer shadow-[0_2px_0_#cbd5e1] active:translate-y-[1px] active:shadow-none transition-all"
                          >
                            {lang === 'kn' ? 'ದಾಖಲೆಗಳು' : 'Documents'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestService(s.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B3C8C] hover:bg-[#072257] rounded-md whitespace-nowrap cursor-pointer shadow-[0_3px_0_#051636] active:translate-y-[2px] active:shadow-[0_1px_0_#051636] transition-all"
                          >
                            <LogIn className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                            <span>
                              {lang === 'kn' ? 'ಲಾಗಿನ್ / ನೋಂದಣಿ' : 'Login / Register'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Wrapper>
  );
}
