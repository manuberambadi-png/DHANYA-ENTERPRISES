import { ArrowRight } from 'lucide-react';
import { BANKING_FACILITIES, CategoryId, COPY, Language } from '../data/servicesData';
import { CategoryIcon } from './ServiceIcon';

interface BankingSectionProps {
  lang: Language;
  embedded?: boolean;
  onSelectCategory: (cat: CategoryId) => void;
}

export function BankingSection({ lang, embedded = false, onSelectCategory }: BankingSectionProps) {
  const t = COPY[lang];
  const Wrapper = embedded ? 'div' : 'section';

  return (
    <Wrapper
      id={embedded ? undefined : 'banking'}
      className={embedded ? '' : 'py-10 sm:py-12 bg-white border-b border-slate-200'}
    >
      <div className={embedded ? '' : 'max-w-6xl mx-auto px-4 sm:px-6'}>
        {!embedded && (
          <div className="max-w-2xl mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight leading-snug [text-wrap:balance]">
              {t.bankingHeading}
            </h2>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BANKING_FACILITIES.map((item) => {
            const subItems = lang === 'kn' ? item.itemsKn : item.itemsEn;
            return (
              <div
                key={item.num}
                className="p-4 sm:p-5 rounded-lg bg-white border border-slate-200 flex flex-col justify-between gap-4 hover:border-blue-900/35 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="text-base font-bold font-mono text-blue-900 tabular-nums">
                      {item.num}
                    </div>
                    <div className="w-8 h-8 rounded-md bg-slate-50 border border-slate-200 text-[#0A1E3D] flex items-center justify-center shrink-0">
                      <CategoryIcon categoryId={item.catFilter} className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-[15px] font-bold text-slate-900 mb-1.5 leading-snug">
                    {lang === 'kn' ? item.kn : item.en}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mb-3">
                    {lang === 'kn' ? item.descKn : item.descEn}
                  </p>
                  <ul className="space-y-1 text-xs font-medium text-slate-700 border-t border-slate-200/70 pt-2.5">
                    {subItems.map((sub) => (
                      <li key={sub} className="flex items-start gap-1.5">
                        <span className="text-blue-900 font-bold select-none" aria-hidden="true">•</span>
                        <span>{sub}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectCategory(item.catFilter)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 hover:text-blue-700 cursor-pointer pt-2.5 border-t border-slate-200/70"
                >
                  <span>{t.heroAction1}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </Wrapper>
  );
}
