import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { COPY, Language } from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

interface LogoSplashProps {
  lang: Language;
}

export function LogoSplash({ lang }: LogoSplashProps) {
  const shouldReduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => !shouldReduceMotion);
  const t = COPY[lang];

  useEffect(() => {
    if (shouldReduceMotion) {
      setVisible(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 1100);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setVisible(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [shouldReduceMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="logo-splash"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] } }}
          onClick={() => setVisible(false)}
          role="status"
          aria-label={t.brandName}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0A1E3D] px-6 cursor-pointer overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex flex-col items-center text-center max-w-sm"
          >
            <div className="relative overflow-hidden bg-white rounded-xl px-6 py-4 shadow-lg border border-amber-400/80 mb-4">
              <motion.div
                initial={{ x: '-140%', opacity: 0 }}
                animate={{ x: '220%', opacity: [0, 0.7, 0] }}
                transition={{ delay: 0.2, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-y-0 w-16 -skew-x-20 bg-gradient-to-r from-transparent via-amber-200/70 to-transparent"
                aria-hidden="true"
              />
              <BrandLogo className="relative z-10 h-14 sm:h-16 w-auto" />
            </div>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="text-sm sm:text-base font-semibold text-white tracking-wide"
            >
              {t.brandName}
            </motion.p>
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="text-[11px] text-amber-300 font-medium mt-1"
            >
              {t.aboutBadge}
            </motion.p>

            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.18, duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="mt-4 h-0.5 w-32 origin-left bg-amber-400/90 rounded-full"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
