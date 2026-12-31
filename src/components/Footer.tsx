import { Eye, Lock } from 'lucide-react';
import {
  COPY,
  Language,
  WEBSITE_DISPLAY,
  WEBSITE_URL,
} from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

export interface VisitorStats {
  totalVisits: number;
  todayVisits: number;
}

interface FooterProps {
  lang: Language;
  visitorStats?: VisitorStats | null;
  onOpenAdmin?: () => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
  onJumpSection?: (href: string) => void;
}

export function Footer({
  lang,
  visitorStats,
  onOpenAdmin,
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
    <footer className="bg-[#0A1E3D] text-slate-300 border-t border-amber-400/90">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-5 border-b border-slate-700/60">
          {/* Official Brand Mark */}
          <div className="flex items-center gap-3.5">
            <div className="inline-block bg-white rounded-lg px-2.5 py-1.5 shrink-0">
              <BrandLogo className="h-8 sm:h-9 w-auto" />
            </div>
            <div>
              <div className="text-sm sm:text-base font-bold text-white tracking-tight">
                {t.brandName}
              </div>
              <div className="text-[11px] sm:text-xs text-amber-300 font-semibold mt-0.5">
                {t.footerTagline}
              </div>
            </div>
          </div>

          {/* Quick Section Navigation */}
          <nav aria-label={t.footerQuickLinks}>
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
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
                    className="hover:text-amber-300 transition-colors whitespace-nowrap"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Official Website Visitor Counter Row */}
        {visitorStats && (
          <div className="py-3 border-b border-slate-700/60 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="inline-flex items-center gap-2 text-slate-200 font-semibold">
              <Eye className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'kn' ? 'ವೆಬ್‌ಸೈಟ್ ಭೇಟಿ ಅಂಕಿಅಂಶಗಳು' : 'Website Visitor Counter'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-[12px]">
              <span className="text-slate-300">
                {lang === 'kn' ? 'ಒಟ್ಟು ಭೇಟಿಗಳು:' : 'Total Visits:'}{' '}
                <strong className="text-amber-300 font-bold">
                  {visitorStats.totalVisits.toLocaleString('en-IN')}
                </strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">|</span>
              <span className="text-slate-300">
                {lang === 'kn' ? 'ಇಂದಿನ ಭೇಟಿಗಳು:' : 'Today:'}{' '}
                <strong className="text-white font-bold">
                  {visitorStats.todayVisits.toLocaleString('en-IN')}
                </strong>
              </span>
            </div>
          </div>
        )}

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-[11px] text-slate-400">
          <div>
            &copy; {year} {t.footerRights}
          </div>
          <div className="flex flex-wrap items-center gap-3.5">
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-slate-300 hover:text-amber-300 font-medium cursor-pointer transition-colors"
              >
                {lang === 'kn' ? 'ಗೌಪ್ಯತಾ ನೀತಿ' : 'Privacy Policy'}
              </button>
            )}
            {onOpenTerms && (
              <button
                type="button"
                onClick={onOpenTerms}
                className="text-slate-300 hover:text-amber-300 font-medium cursor-pointer transition-colors"
              >
                {lang === 'kn' ? 'ನಿಯಮಗಳು & ಷರತ್ತುಗಳು' : 'Terms & Conditions'}
              </button>
            )}
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1 text-slate-300 hover:text-amber-300 font-medium cursor-pointer transition-colors"
              >
                <Lock className="w-3 h-3 text-amber-300" aria-hidden="true" />
                <span>
                  {lang === 'kn' ? 'ಕಚೇರಿ ಪೋರ್ಟಲ್' : 'Owner Portal'}
                </span>
              </button>
            )}
            <a
              href={WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-300 hover:text-amber-300 font-medium transition-colors"
            >
              {WEBSITE_DISPLAY}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
