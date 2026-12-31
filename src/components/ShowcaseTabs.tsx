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
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12">
        <div className="notice-title-3d rounded-2xl px-4 sm:px-6 py-4 sm:py-5 mb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="notice-icon-3d relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0">
              <span
                aria-hidden="true"
                className="icon-beacon-dot absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#071923] print:hidden"
              />
              <Megaphone className="w-5 h-5 sm:w-6 sm:h-6 text-white icon-blink" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="notice-heading-3d text-lg sm:text-2xl font-extrabold text-white tracking-tight [text-wrap:balance]">
                {lang === 'kn' ? 'ಪ್ರಕಟಣೆಗಳು & ಸೇವಾ ಪೋಸ್ಟರ್‌ಗಳು' : 'Official Notices & Service Posters'}
              </h2>
              <p className="text-xs sm:text-sm text-cyan-100/90 mt-0.5 leading-snug">
                {lang === 'kn'
                  ? 'ಇತ್ತೀಚಿನ ಸರ್ಕಾರಿ ಪ್ರಕಟಣೆಗಳು ಮತ್ತು ವಿಮೆ, ಟ್ರಾವೆಲ್ಸ್, ಭೂಮಿ ಸೇವಾ ಪೋಸ್ಟರ್‌ಗಳು.'
                  : 'Latest government alerts alongside Insurance, Travels, and Land service posters.'}
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label={lang === 'kn' ? 'ಪ್ರಕಟಣೆ ಮತ್ತು ಪೋಸ್ಟರ್ ಟ್ಯಾಬ್‌ಗಳು' : 'Notices and posters tabs'}
            className="inline-flex items-center gap-1.5 p-1 bg-white/10 rounded-xl border border-cyan-300/30 shrink-0 self-start md:self-auto backdrop-blur-sm print:hidden"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'notices'}
              onClick={() => onTabChange('notices')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer transition-all ${
                activeTab === 'notices'
                  ? 'notice-tab-3d-active text-white'
                  : 'text-cyan-100 hover:bg-white/10 hover:text-white'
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer transition-all ${
                activeTab === 'posters'
                  ? 'notice-tab-3d-active text-white'
                  : 'text-cyan-100 hover:bg-white/10 hover:text-white'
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
