import { Eye } from 'lucide-react';
import {
  COPY,
  Language,
} from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

export interface VisitorStats {
  totalVisits: number;
  todayVisits: number;
}

interface FooterProps {
  lang: Language;
  visitorStats?: VisitorStats | null;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
  onJumpSection?: (href: string) => void;
}

export function Footer({
  lang,
  visitorStats,
  onOpenPrivacy,
  onOpenTerms,
  onJumpSection,
}: FooterProps) {
  const t = COPY[lang];
  const year = new Date().getFullYear();

  const quickLinks = [
    { href: '#notices', label: lang === 'kn' ? 'ತುರ್ತು ಪ್ರಕಟಣೆಗಳು' : 'Live Notices' },
    { href: '#service-posters', label: lang === 'kn' ? 'ಸೇವಾ ಪೋಸ್ಟರ್‌ಗಳು' : 'Service Posters' },
    { href: '#services', label: t.navServices },
    { href: '#checklist', label: t.navChecklist },
    { href: '#official-emails', label: lang === 'kn' ? 'ಅಧಿಕೃತ ಇಮೇಲ್‌ಗಳು' : 'Official Emails' },
    { href: '#about', label: t.navAbout },
    { href: '#contact', label: t.navContact },
  ];

  return (
    <footer className="bg-digital-footer text-slate-200 border-t-4 border-[#EA4B0E]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-5 border-b border-white/15">
          {/* Official Brand Mark */}
          <div className="flex items-center gap-3">
            <div className="inline-block bg-white rounded-lg px-2.5 py-1.5 shrink-0 shadow-sm">
              <BrandLogo className="h-8 sm:h-9 w-auto" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                {t.brandName}
              </div>
              <div className="text-[11px] sm:text-xs text-[#FBBF24] font-semibold mt-0.5 leading-snug">
                {t.footerTagline}
              </div>
            </div>
          </div>

          {/* Quick Section Navigation */}
          <nav aria-label={t.footerQuickLinks}>
            <ul className="flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-2 text-xs text-slate-200">
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => {
                      if (
                        onJumpSection &&
                        ['#notices', '#service-posters', '#services', '#checklist', '#banking'].includes(
                          item.href
                        )
                      ) {
                        e.preventDefault();
                        onJumpSection(item.href);
                      }
                    }}
                    className="hover:text-[#FBBF24] transition-colors whitespace-nowrap"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* 3D Digital Website Visitor Counter Scoreboard */}
        {visitorStats && (
          <div className="py-4 border-b border-white/15">
            <div className="visitor-counter-3d rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-center gap-3">
                <div className="relative w-10 h-10 rounded-lg bg-gradient-to-br from-[#F97316] to-[#EA4B0E] border border-[#FBBF24]/70 shadow-[0_3px_0_#7C2D12] flex items-center justify-center shrink-0">
                  <span
                    aria-hidden="true"
                    className="icon-beacon-dot absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#071923]"
                  />
                  <Eye className="w-5 h-5 text-white icon-blink" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-xs sm:text-[13px] font-bold text-white tracking-wide">
                    {lang === 'kn' ? 'ಲೈವ್ ವೆಬ್‌ಸೈಟ್ ಭೇಟಿ ಕೌಂಟರ್' : 'Live Website Visitor Counter'}
                  </div>
                  <div className="text-[11px] text-cyan-200/90">
                    {lang === 'kn' ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ ಅಧಿಕೃತ ಪೋರ್ಟಲ್' : 'Dhanya Enterprises Official Portal'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 font-mono tabular-nums">
                <div className="counter-digit-3d rounded-lg px-3.5 py-2 text-center min-w-[116px]">
                  <div className="relative z-10 text-[10px] font-sans font-semibold uppercase tracking-wider text-cyan-200">
                    {lang === 'kn' ? 'ಒಟ್ಟು ಭೇಟಿಗಳು' : 'Total Visits'}
                  </div>
                  <div className="relative z-10 text-lg sm:text-xl font-bold text-[#FBBF24] tracking-widest mt-0.5 drop-shadow-[0_2px_6px_rgba(251,191,36,0.45)]">
                    {String(visitorStats.totalVisits).padStart(5, '0')}
                  </div>
                </div>

                <div className="counter-digit-3d rounded-lg px-3.5 py-2 text-center min-w-[104px]">
                  <div className="relative z-10 text-[10px] font-sans font-semibold uppercase tracking-wider text-cyan-200">
                    {lang === 'kn' ? 'ಇಂದಿನ ಭೇಟಿ' : 'Today'}
                  </div>
                  <div className="relative z-10 text-lg sm:text-xl font-bold text-white tracking-widest mt-0.5 drop-shadow-[0_2px_6px_rgba(34,211,238,0.45)]">
                    {String(visitorStats.todayVisits).padStart(4, '0')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-[11px] text-slate-300 text-center sm:text-left">
          <div>
            &copy; {year} {t.footerRights}
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-4">
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-slate-200 hover:text-[#FBBF24] font-medium cursor-pointer transition-colors"
              >
                {lang === 'kn' ? 'ಗೌಪ್ಯತಾ ನೀತಿ' : 'Privacy Policy'}
              </button>
            )}
            {onOpenTerms && (
              <button
                type="button"
                onClick={onOpenTerms}
                className="text-slate-200 hover:text-[#FBBF24] font-medium cursor-pointer transition-colors"
              >
                {lang === 'kn' ? 'ನಿಯಮಗಳು & ಷರತ್ತುಗಳು' : 'Terms & Conditions'}
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
