import { COPY, Language } from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

interface AboutSectionProps {
  lang: Language;
}

export function AboutSection({ lang }: AboutSectionProps) {
  const t = COPY[lang];

  const charterItems = [
    { num: '01', title: t.charter1Title, desc: t.charter1Desc },
    { num: '02', title: t.charter2Title, desc: t.charter2Desc },
    { num: '03', title: t.charter3Title, desc: t.charter3Desc },
  ];

  return (
    <section id="about" className="py-14 sm:py-16 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10 rounded-2xl bg-[#0A1E3D] text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-b-4 border-amber-400">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="bg-white rounded-xl px-3.5 py-2 shrink-0 self-start sm:self-auto">
              <BrandLogo className="h-12 sm:h-14 w-auto" />
            </div>
            <div>
              <div className="text-xs text-amber-300 font-bold mb-1">
                {t.aboutBadge}
              </div>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
                {t.brandName}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                {t.aboutLoc}
              </p>
            </div>
          </div>
          <a
            href="#contact"
            className="px-5 py-2.5 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg whitespace-nowrap shrink-0 transition-colors"
          >
            {t.visitBtn}
          </a>
        </div>

        <div className="max-w-3xl space-y-3 text-slate-700 leading-relaxed mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 [text-wrap:balance]">
            {t.aboutTitle}
          </h2>
          <p className="text-sm sm:text-base">{t.aboutP1}</p>
          <p className="text-sm sm:text-base text-slate-600">{t.aboutP2}</p>
        </div>

        {/* Official Citizen Service Charter */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-6 border-t border-slate-200">
          {charterItems.map((item) => (
            <div
              key={item.num}
              className="p-5 rounded-xl bg-[#F3F6FA] border border-slate-200"
            >
              <div className="font-mono text-sm font-bold text-blue-900 mb-2 tabular-nums">
                {item.num}.
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1.5">
                {item.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
