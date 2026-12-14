import { ArrowRight } from 'lucide-react';
import { BANKING_FACILITIES, CategoryId, COPY, Language } from '../data/servicesData';
import { CategoryIcon } from './ServiceIcon';

interface BankingSectionProps {
  lang: Language;
  onSelectCategory: (cat: CategoryId) => void;
}

export function BankingSection({ lang, onSelectCategory }: BankingSectionProps) {
  const t = COPY[lang];

  return (
    <section id="banking" className="py-14 sm:py-16 bg-[#F3F6FA] border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-8">
          <p className="text-xs sm:text-sm font-extrabold text-blue-950 mb-2">{t.bankingTag}</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 leading-snug [text-wrap:balance]">
            {t.bankingHeading}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {BANKING_FACILITIES.map((item) => {
            const subItems = lang === 'kn' ? item.itemsKn : item.itemsEn;
            return (
              <div
                key={item.num}
                className="p-6 rounded-xl bg-white border border-slate-200 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-xl font-extrabold font-mono text-blue-900 tabular-nums">
                      {item.num}
                    </div>
                    <div className="w-9 h-9 rounded-lg bg-[#F3F6FA] border border-slate-200 text-blue-900 flex items-center justify-center shrink-0">
                      <CategoryIcon categoryId={item.catFilter} className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-950 mb-2.5 leading-snug">
                    {lang === 'kn' ? item.kn : item.en}
                  </h3>
                  <p className="text-xs sm:text-sm font-medium text-slate-700 leading-relaxed mb-4">
                    {lang === 'kn' ? item.descKn : item.descEn}
                  </p>
                  <ul className="space-y-1.5 text-xs sm:text-[13px] font-semibold text-slate-800 border-t border-slate-100 pt-3">
                    {subItems.map((sub) => (
                      <li key={sub} className="flex items-start gap-2">
                        <span className="text-blue-900 font-bold select-none" aria-hidden="true">•</span>
                        <span>{sub}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectCategory(item.catFilter)}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-blue-900 hover:text-blue-700 cursor-pointer pt-2 border-t border-slate-100"
                >
                  <span>{t.heroAction1}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
