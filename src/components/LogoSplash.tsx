import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { COPY, Language } from '../data/servicesData';
import { CivicCrest } from './CivicCrest';

interface LogoSplashProps {
  lang: Language;
}

export function LogoSplash({ lang }: LogoSplashProps) {
  const shouldReduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => !shouldReduceMotion);
  const [logoError, setLogoError] = useState(false);
  const t = COPY[lang];

  useEffect(() => {
    if (shouldReduceMotion) {
      setVisible(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 1850);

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
          exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } }}
          onClick={() => setVisible(false)}
          role="status"
          aria-label={t.brandName}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#0A1E3D] via-[#0F2C56] to-[#0A1E3D] px-6 cursor-pointer overflow-hidden"
        >
          {/* Radial Flash Burst behind logo */}
          <motion.div
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: [0, 0.75, 0], scale: [0.4, 1.45, 1.9] }}
            transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
            className="absolute w-72 h-72 rounded-full bg-amber-300/35 blur-2xl pointer-events-none"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.76 }}
            animate={{ opacity: 1, scale: [0.76, 1.04, 1] }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex flex-col items-center text-center max-w-md"
          >
            {/* Logo Card with Flash Sheen Sweep */}
            <div className="relative overflow-hidden bg-white rounded-2xl px-7 py-5 shadow-xl border-2 border-amber-400 mb-5">
              {/* Specular Flash Sweep */}
              <motion.div
                initial={{ x: '-140%', opacity: 0 }}
                animate={{ x: '220%', opacity: [0, 0.95, 0] }}
                transition={{ delay: 0.25, duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-y-0 w-24 -skew-x-20 bg-gradient-to-r from-transparent via-amber-200/80 to-transparent"
                aria-hidden="true"
              />
              {/* Second quick flash pulse */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.6, 0] }}
                transition={{ delay: 0.35, duration: 0.45 }}
                className="pointer-events-none absolute inset-0 bg-white"
                aria-hidden="true"
              />

              {logoError ? (
                <CivicCrest className="w-20 h-20 relative z-10" />
              ) : (
                <img
                  src="/assets/aistudio/logo20kb_67d02b29.jpeg"
                  alt={t.brandName}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="relative z-10 h-20 sm:h-24 w-auto object-contain"
                />
              )}
            </div>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="text-base sm:text-lg font-bold text-white tracking-wide"
            >
              {t.brandName}
            </motion.p>
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.34, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="text-xs text-amber-300 font-medium mt-1"
            >
              {t.aboutBadge} · {t.heroSubTag}
            </motion.p>

            {/* Animated Gold Flash Bar */}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.28, duration: 1.25, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 h-0.5 w-48 origin-left bg-amber-400 rounded-full"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
