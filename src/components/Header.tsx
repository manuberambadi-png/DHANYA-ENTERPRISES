import { LogIn, User } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { COPY, Language } from '../data/servicesData';
import { BrandLogo } from './BrandLogo';
import type { ClientProfile } from './ClientPortal';

interface HeaderProps {
  lang: Language;
  isSubPage?: boolean;
  clientProfile?: ClientProfile | null;
  onOpenClientPortal?: (tab?: 'login' | 'register') => void;
  onSelectNavTab?: (target: 'directory' | 'checklist' | 'divisions') => void;
}

export function Header({
  lang,
  isSubPage = false,
  clientProfile = null,
  onOpenClientPortal,
  onSelectNavTab,
}: HeaderProps) {
  const t = COPY[lang];
  const shouldReduceMotion = useReducedMotion();
  const prefix = isSubPage ? '/' : '';

  const handleHubNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    tab: 'directory' | 'checklist' | 'divisions'
  ) => {
    if (!isSubPage && onSelectNavTab) {
      e.preventDefault();
      onSelectNavTab(tab);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-lg border-b border-slate-200/80 shadow-[0_1px_3px_rgba(11,60,140,0.08)] print:static print:shadow-none">
      <div className="h-1 w-full bg-gradient-to-r from-[#072257] via-[#0B3C8C] to-[#EA4B0E] print:hidden" aria-hidden="true" />
      <div className="w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 xl:px-12 h-14 sm:h-[62px] flex items-center justify-between gap-3 sm:gap-6">
        <a
          href={`${prefix}#top`}
          aria-label={t.brandName}
          className="relative overflow-hidden inline-flex items-center shrink-0 py-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B3C8C] rounded group"
        >
          <div className="brand-logo-3d relative overflow-hidden rounded-lg px-2 py-1">
            <BrandLogo className="h-7 sm:h-9 w-auto" />
            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                initial={{ x: '-140%', opacity: 0 }}
                animate={{ x: '240%', opacity: [0, 0.75, 0] }}
                transition={{
                  delay: 2.2,
                  duration: 0.85,
                  repeat: Infinity,
                  repeatDelay: 6,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="pointer-events-none absolute inset-y-0 w-10 -skew-x-20 bg-gradient-to-r from-transparent via-white/75 to-transparent"
              />
            )}
          </div>
        </a>

        <nav
          aria-label={lang === 'kn' ? 'ಪ್ರಮುಖ ನ್ಯಾವಿಗೇಷನ್' : 'Primary Navigation'}
          className="hidden md:flex items-center gap-5 lg:gap-6 text-[13px] font-semibold text-slate-700"
        >
          <a
            href={`${prefix}#services`}
            onClick={(e) => handleHubNav(e, 'directory')}
            className="hover:text-[#0B3C8C] hover:underline decoration-[#EA4B0E] underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
          >
            {t.navServices}
          </a>
          <a
            href={`${prefix}#checklist`}
            onClick={(e) => handleHubNav(e, 'checklist')}
            className="hover:text-[#0B3C8C] hover:underline decoration-[#EA4B0E] underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
          >
            {t.navChecklist}
          </a>
          <a
            href={`${prefix}#banking`}
            onClick={(e) => handleHubNav(e, 'divisions')}
            className="hover:text-[#0B3C8C] hover:underline decoration-[#EA4B0E] underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
          >
            {t.navBanking}
          </a>
          <a href={`${prefix}#about`} className="hover:text-[#0B3C8C] hover:underline decoration-[#EA4B0E] underline-offset-4 whitespace-nowrap shrink-0 transition-colors">
            {t.navAbout}
          </a>
          <a href={`${prefix}#contact`} className="hover:text-[#0B3C8C] hover:underline decoration-[#EA4B0E] underline-offset-4 whitespace-nowrap shrink-0 transition-colors">
            {t.navContact}
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenClientPortal && (
            <button
              type="button"
              onClick={() => onOpenClientPortal(clientProfile ? 'login' : 'login')}
              className="btn-3d-citizen inline-flex items-center gap-2 pl-2 pr-3 sm:pl-2 sm:pr-4 py-1.5 text-[11px] sm:text-xs font-bold text-white rounded-xl whitespace-nowrap shrink-0 cursor-pointer print:hidden"
            >
              {clientProfile ? (
                <>
                  <span className="citizen-logo-3d w-6 h-6 rounded-lg flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5 text-white icon-blink" aria-hidden="true" />
                  </span>
                  <span className="max-w-[84px] sm:max-w-[120px] truncate font-mono">
                    {clientProfile.userId}
                  </span>
                </>
              ) : (
                <>
                  <span className="citizen-logo-3d w-6 h-6 rounded-lg flex items-center justify-center shrink-0">
                    <LogIn className="w-3.5 h-3.5 text-white icon-blink" aria-hidden="true" />
                  </span>
                  <span className="sm:hidden">
                    {lang === 'kn' ? 'ಲಾಗಿನ್' : 'Login'}
                  </span>
                  <span className="hidden sm:inline">
                    {lang === 'kn' ? 'ನಾಗರಿಕ ಲಾಗಿನ್' : 'Citizen Login'}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Compact Official Mobile Navigation Ribbon */}
      {!isSubPage && (
        <nav
          aria-label={lang === 'kn' ? 'ಮೊಬೈಲ್ ನ್ಯಾವಿಗೇಷನ್' : 'Mobile Navigation'}
          className="md:hidden border-t border-slate-200/90 bg-[#F4F8FD] px-2.5 overflow-x-auto print:hidden"
        >
          <div className="flex items-center justify-between gap-1 min-w-max py-1.5 text-[11px] font-semibold text-[#072257]">
            <a
              href="#notices"
              className="px-2.5 py-1 rounded hover:bg-[#0B3C8C]/10 whitespace-nowrap"
            >
              {lang === 'kn' ? 'ಪ್ರಕಟಣೆ' : 'Notices'}
            </a>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <a
              href="#services"
              onClick={(e) => handleHubNav(e, 'directory')}
              className="px-2.5 py-1 rounded hover:bg-[#0B3C8C]/10 whitespace-nowrap"
            >
              {lang === 'kn' ? 'ಸೇವೆಗಳು' : 'Services'}
            </a>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <a
              href="#checklist"
              onClick={(e) => handleHubNav(e, 'checklist')}
              className="px-2.5 py-1 rounded hover:bg-[#0B3C8C]/10 whitespace-nowrap"
            >
              {lang === 'kn' ? 'ದಾಖಲೆ' : 'Docs'}
            </a>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <a
              href="#contact"
              className="px-2.5 py-1 rounded hover:bg-[#0B3C8C]/10 whitespace-nowrap"
            >
              {lang === 'kn' ? 'ಸಂಪರ್ಕ' : 'Contact'}
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
