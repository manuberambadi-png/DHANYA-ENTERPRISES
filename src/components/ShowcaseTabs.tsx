import { Megaphone, LayoutGrid } from 'lucide-react';
import { Language } from '../data/servicesData';
import { FeaturedNoticesSection } from './FeaturedNoticesSection';
import { ServicePostersGallery } from './ServicePostersGallery';

export type ShowcaseTabId = 'notices' | 'posters';

interface ShowcaseTabsProps {
  lang: Language;
  activeTab: ShowcaseTabId;
  onTabChange: (tab: ShowcaseTabId) => void;
  onRequestService: (serviceId: string) => void;
}

export function ShowcaseTabs({
  lang,
  activeTab,
  onTabChange,
  onRequestService,
}: ShowcaseTabsProps) {
  return (
    <section
      id="notices"
      className="py-8 sm:py-10 bg-white border-b border-slate-200 scroll-mt-16"
    >
      {/* Hidden anchor alias for deep links to #service-posters */}
      <span id="service-posters" className="block -mt-16 pt-16 pointer-events-none" aria-hidden="true" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight [text-wrap:balance]">
              {lang === 'kn' ? 'ಪ್ರಕಟಣೆಗಳು & ಸೇವಾ ಪೋಸ್ಟರ್‌ಗಳು' : 'Official Notices & Service Posters'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {lang === 'kn'
                ? 'ಇತ್ತೀಚಿನ ಸರ್ಕಾರಿ ಪ್ರಕಟಣೆಗಳು ಮತ್ತು ವಿಮೆ, ಟ್ರಾವೆಲ್ಸ್, ಭೂಮಿ ಸೇವಾ ಪೋಸ್ಟರ್‌ಗಳು.'
                : 'Latest government alerts alongside Insurance, Travels, and Land service posters.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={lang === 'kn' ? 'ಪ್ರಕಟಣೆ ಮತ್ತು ಪೋಸ್ಟರ್ ಟ್ಯಾಬ್‌ಗಳು' : 'Notices and posters tabs'}
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80 shrink-0 self-start sm:self-auto print:hidden"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'notices'}
              onClick={() => onTabChange('notices')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'notices'
                  ? 'bg-[#0B3C8C] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0B3C8C]'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'kn' ? 'ತುರ್ತು ಪ್ರಕಟಣೆಗಳು' : 'Live Notices'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'posters'}
              onClick={() => onTabChange('posters')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'posters'
                  ? 'bg-[#0B3C8C] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0B3C8C]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'kn' ? 'ಸೇವಾ ಪೋಸ್ಟರ್‌ಗಳು' : 'Service Posters'}</span>
            </button>
          </div>
        </div>

        {activeTab === 'notices' ? (
          <FeaturedNoticesSection
            lang={lang}
            embedded
            onRequestService={onRequestService}
          />
        ) : (
          <ServicePostersGallery
            lang={lang}
            embedded
            onRequestService={onRequestService}
          />
        )}
      </div>
    </section>
  );
}
