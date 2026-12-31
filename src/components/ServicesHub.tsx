import { CheckSquare, Folder } from 'lucide-react';
import { CategoryId, Language } from '../data/servicesData';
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
}: ServicesHubProps) {
  const isChecklist = activeTab === 'checklist';

  return (
    <section
      id="services"
      className="py-8 sm:py-10 bg-digital-surface border-b border-slate-200 scroll-mt-16"
    >
      {/* Hidden anchor aliases so existing #checklist / #banking links keep working */}
      <span id="checklist" className="block -mt-16 pt-16 pointer-events-none" aria-hidden="true" />
      <span id="banking" className="block -mt-16 pt-16 pointer-events-none" aria-hidden="true" />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-5">
          <div>
            <div className="text-[11px] font-semibold text-[#EA4B0E] tracking-wide mb-1">
              {lang === 'kn' ? 'ಅಧಿಕೃತ ನಾಗರಿಕ ಸೇವಾ ಸೂಚ್ಯಂಕ' : 'Authorized Citizen Services'}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight [text-wrap:balance]">
              {lang === 'kn' ? 'ಸೇವಾ ವಿಭಾಗಗಳು & ದಾಖಲೆಗಳು' : 'Departments & Document Checklist'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {lang === 'kn'
                ? 'ವಿಭಾಗವನ್ನು ತೆರೆದು ಬೇಕಾದ ಸೇವೆಯನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ ನಾಗರಿಕ ಲಾಗಿನ್ ಅಥವಾ ನೋಂದಣಿ ಮೂಲಕ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.'
                : 'Open a department and click any service to proceed via Citizen Login or Registration.'}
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
              aria-selected={!isChecklist}
              onClick={() => onTabChange('directory')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                !isChecklist
                  ? 'bg-[#0B3C8C] text-white shadow-[0_3px_0_#051636]'
                  : 'text-slate-600 hover:text-[#0B3C8C]'
              }`}
            >
              <Folder className={`w-3.5 h-3.5 shrink-0 ${!isChecklist ? 'icon-blink text-[#FBBF24]' : ''}`} aria-hidden="true" />
              <span>{lang === 'kn' ? 'ಸೇವಾ ವಿಭಾಗಗಳು' : 'Departments'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isChecklist}
              onClick={() => onTabChange('checklist')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isChecklist
                  ? 'bg-[#0B3C8C] text-white shadow-[0_3px_0_#051636]'
                  : 'text-slate-600 hover:text-[#0B3C8C]'
              }`}
            >
              <CheckSquare className={`w-3.5 h-3.5 shrink-0 ${isChecklist ? 'icon-blink text-[#FBBF24]' : ''}`} aria-hidden="true" />
              <span>{lang === 'kn' ? 'ದಾಖಲೆ ಚೆಕ್‌ಲಿಸ್ಟ್' : 'Doc Checklist'}</span>
            </button>
          </div>
        </div>

        {isChecklist ? (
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
        )}
      </div>
    </section>
  );
}
