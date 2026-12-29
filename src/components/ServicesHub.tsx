import { CheckSquare, Landmark, LayoutList } from 'lucide-react';
import { CategoryId, Language, SERVICES } from '../data/servicesData';
import { BankingSection } from './BankingSection';
import { DocumentChecklist } from './DocumentChecklist';
import { ServicesDirectory } from './ServicesDirectory';

export type ServicesHubTabId = 'directory' | 'checklist' | 'divisions';

interface ServicesHubProps {
  lang: Language;
  activeTab: ServicesHubTabId;
  onTabChange: (tab: ServicesHubTabId) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeCategory: CategoryId;
  onCategoryChange: (cat: CategoryId) => void;
  checklistServiceId: string;
  onSelectChecklistService: (id: string) => void;
  checkedDocs: Record<string, boolean[]>;
  onToggleDoc: (serviceId: string, index: number, total: number) => void;
  onResetService: (serviceId: string) => void;
  onSelectChecklistFromCard: (serviceId: string) => void;
  onRequestService: (serviceId: string) => void;
  onSelectCategoryFromOverview: (cat: CategoryId) => void;
}

export function ServicesHub({
  lang,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  checklistServiceId,
  onSelectChecklistService,
  checkedDocs,
  onToggleDoc,
  onResetService,
  onSelectChecklistFromCard,
  onRequestService,
  onSelectCategoryFromOverview,
}: ServicesHubProps) {
  return (
    <section
      id="services"
      className="py-8 sm:py-10 bg-[#F7F9FC] border-b border-slate-200 scroll-mt-16"
    >
      {/* Hidden anchor aliases so existing #checklist / #banking links keep working */}
      <span id="checklist" className="block -mt-16 pt-16 pointer-events-none" aria-hidden="true" />
      <span id="banking" className="block -mt-16 pt-16 pointer-events-none" aria-hidden="true" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight [text-wrap:balance]">
              {lang === 'kn' ? 'ಸೇವೆಗಳು, ದಾಖಲೆಗಳು & ವಿಭಾಗಗಳು' : 'Citizen Services & Document Hub'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {lang === 'kn'
                ? `${SERVICES.length}+ ಅಧಿಕೃತ ಸೇವೆಗಳನ್ನು ಹುಡುಕಿ, ಅಗತ್ಯ ದಾಖಲೆ ಪಟ್ಟಿ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ವಿಭಾಗಗಳನ್ನು ವೀಕ್ಷಿಸಿ.`
                : `Search ${SERVICES.length}+ services, verify required documents, or browse service divisions.`}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={lang === 'kn' ? 'ಸೇವಾ ಕೇಂದ್ರದ ಟ್ಯಾಬ್‌ಗಳು' : 'Services hub tabs'}
            className="inline-flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200 overflow-x-auto max-w-full shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'directory'}
              onClick={() => onTabChange('directory')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'directory'
                  ? 'bg-[#0A1E3D] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'kn' ? 'ಸೇವಾ ಪಟ್ಟಿ' : 'All Services'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'checklist'}
              onClick={() => onTabChange('checklist')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'checklist'
                  ? 'bg-[#0A1E3D] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'kn' ? 'ದಾಖಲೆ ಚೆಕ್‌ಲಿಸ್ಟ್' : 'Doc Checklist'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'divisions'}
              onClick={() => onTabChange('divisions')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'divisions'
                  ? 'bg-[#0A1E3D] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'kn' ? 'ವಿಭಾಗಗಳು' : 'Divisions'}</span>
            </button>
          </div>
        </div>

        {activeTab === 'directory' ? (
          <ServicesDirectory
            lang={lang}
            embedded
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            activeCategory={activeCategory}
            onCategoryChange={onCategoryChange}
            onSelectChecklist={onSelectChecklistFromCard}
            onRequestService={onRequestService}
          />
        ) : activeTab === 'checklist' ? (
          <DocumentChecklist
            lang={lang}
            embedded
            selectedServiceId={checklistServiceId}
            onSelectService={onSelectChecklistService}
            checkedDocs={checkedDocs}
            onToggleDoc={onToggleDoc}
            onResetService={onResetService}
            onPrefillForm={onRequestService}
          />
        ) : (
          <BankingSection
            lang={lang}
            embedded
            onSelectCategory={onSelectCategoryFromOverview}
          />
        )}
      </div>
    </section>
  );
}
