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
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-[62px] flex items-center justify-between gap-4 sm:gap-6">
        <a
          href={`${prefix}#top`}
          aria-label={t.brandName}
          className="relative overflow-hidden inline-flex items-center shrink-0 py-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-800 rounded group"
        >
          <div className="relative overflow-hidden rounded">
            <BrandLogo className="h-9 sm:h-10 w-auto" />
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
            className="hover:text-[#0A1E3D] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
          >
            {t.navServices}
          </a>
          <a
            href={`${prefix}#checklist`}
            onClick={(e) => handleHubNav(e, 'checklist')}
            className="hover:text-[#0A1E3D] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
          >
            {t.navChecklist}
          </a>
          <a
            href={`${prefix}#banking`}
            onClick={(e) => handleHubNav(e, 'divisions')}
            className="hover:text-[#0A1E3D] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
          >
            {t.navBanking}
          </a>
          <a href={`${prefix}#about`} className="hover:text-[#0A1E3D] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors">
            {t.navAbout}
          </a>
          <a href={`${prefix}#contact`} className="hover:text-[#0A1E3D] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors">
            {t.navContact}
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenClientPortal && (
            <button
              type="button"
              onClick={() => onOpenClientPortal(clientProfile ? 'login' : 'login')}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#0A1E3D] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {clientProfile ? (
                <>
                  <User className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span className="max-w-[88px] sm:max-w-[120px] truncate font-mono">
                    {clientProfile.userId}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 text-[#0A1E3D] shrink-0" aria-hidden="true" />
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

          <a
            href={`${prefix}#contact`}
            className="px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold text-white bg-[#0A1E3D] hover:bg-blue-950 rounded-md whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
          >
            {t.primaryCta}
          </a>
        </div>
      </div>
    </header>
  );
}
