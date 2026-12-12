import { motion, useReducedMotion } from 'motion/react';
import { COPY, Language } from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  lang: Language;
  isSubPage?: boolean;
}

export function Header({ lang, isSubPage = false }: HeaderProps) {
  const t = COPY[lang];
  const shouldReduceMotion = useReducedMotion();
  const prefix = isSubPage ? '/' : '';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-[76px] sm:h-[88px] flex items-center justify-between gap-3 sm:gap-6">
        <a
          href={`${prefix}#top`}
          aria-label={t.brandName}
          className="relative overflow-hidden inline-flex items-center shrink-0 py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-800 rounded group"
        >
          <div className="relative overflow-hidden rounded">
            <BrandLogo className="h-12 sm:h-16 w-auto" />
            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                initial={{ x: '-140%', opacity: 0 }}
                animate={{ x: '240%', opacity: [0, 0.85, 0] }}
                transition={{
                  delay: 1.9,
                  duration: 0.85,
                  repeat: Infinity,
                  repeatDelay: 4.5,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="pointer-events-none absolute inset-y-0 w-12 -skew-x-20 bg-gradient-to-r from-transparent via-white/80 to-transparent"
              />
            )}
          </div>
        </a>

        <nav
          aria-label={lang === 'kn' ? 'ಪ್ರಮುಖ ನ್ಯಾವಿಗೇಷನ್' : 'Primary Navigation'}
          className="hidden md:flex items-center gap-4 lg:gap-6 text-xs lg:text-sm font-medium text-slate-700"
        >
          <a href={`${prefix}#services`} className="hover:text-blue-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors">
            {t.navServices}
          </a>
          <a href={`${prefix}#checklist`} className="hover:text-blue-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors">
            {t.navChecklist}
          </a>
          <a href={`${prefix}#banking`} className="hover:text-blue-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors">
            {t.navBanking}
          </a>
          <a href={`${prefix}#about`} className="hover:text-blue-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors">
            {t.navAbout}
          </a>
          <a href={`${prefix}#contact`} className="hover:text-blue-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors">
            {t.navContact}
          </a>
        </nav>

        <a
          href={`${prefix}#contact`}
          className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
        >
          {t.primaryCta}
        </a>
      </div>
    </header>
  );
}
