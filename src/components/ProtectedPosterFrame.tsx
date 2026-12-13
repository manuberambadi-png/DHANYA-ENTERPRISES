import { ReactNode, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { MOBILE_DISPLAY } from '../data/servicesData';

interface ProtectedPosterFrameProps {
  children: ReactNode;
  className?: string;
}

/**
 * Multi-layer poster protection:
 * - Diagonal Dhanya Enterprises brand watermark across the entire frame
 * - Transparent interactive shield blocking right-click Save Image, drag-drop & mobile long-press save
 * - Privacy blur veil on PrintScreen / OS screenshot shortcut keys & tab hiding
 * - Hidden in @media print via `.poster-protected`
 */
export function ProtectedPosterFrame({
  children,
  className = '',
}: ProtectedPosterFrameProps) {
  const [privacyVeil, setPrivacyVeil] = useState(false);

  useEffect(() => {
    let veilTimer: number | undefined;

    const triggerVeil = () => {
      setPrivacyVeil(true);
      if (veilTimer) window.clearTimeout(veilTimer);
      veilTimer = window.setTimeout(() => {
        setPrivacyVeil(false);
      }, 2200);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const key = e.key.toLowerCase();

      // Screenshot keys (PrintScreen, Shift+Win+S, Cmd+Shift+3/4/5)
      if (
        e.key === 'PrintScreen' ||
        ((e.metaKey || e.ctrlKey) && e.shiftKey && ['3', '4', '5', 's'].includes(key))
      ) {
        e.preventDefault();
        triggerVeil();
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText('').catch(() => {});
        }
        return;
      }

      // Block Save / Print / View Source / Copy outside editable form controls
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(key)) {
        e.preventDefault();
        triggerVeil();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && key === 'c' && !isEditable) {
        e.preventDefault();
        return;
      }

      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key))
      ) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        triggerVeil();
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText('').catch(() => {});
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setPrivacyVeil(true);
      } else {
        window.setTimeout(() => setPrivacyVeil(false), 350);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp, { capture: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (veilTimer) window.clearTimeout(veilTimer);
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`poster-protected relative select-none overflow-hidden [touch-callout:none] [-webkit-touch-callout:none] ${className}`}
    >
      {/* Underlying Poster Content */}
      <div
        className={`transition-all duration-200 ${
          privacyVeil ? 'blur-2xl scale-[1.02] opacity-20' : ''
        }`}
      >
        {children}
      </div>

      {/* Permanent Diagonal Brand Watermark Overlay (Non-blocking for readability) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      >
        <div className="absolute -inset-12 grid grid-cols-2 gap-10 -rotate-24 items-center justify-items-center opacity-[0.13]">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="text-center whitespace-nowrap font-bold tracking-widest text-[#0A1E3D] drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]"
            >
              <div className="text-[11px] sm:text-xs">DHANYA ENTERPRISES</div>
              <div className="text-[9px] font-mono">
                {MOBILE_DISPLAY} • GUNDLUPET
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Transparent Protective Shield to intercept long-press / right-click on <img> */}
      <div
        aria-hidden="true"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        className="absolute inset-0 z-20 bg-transparent"
      />

      {/* Instant Screenshot / Print Privacy Veil */}
      {privacyVeil && (
        <div className="absolute inset-0 z-30 bg-[#0A1E3D]/95 text-white flex flex-col items-center justify-center p-6 text-center">
          <ShieldAlert className="w-10 h-10 text-amber-400 mb-3" aria-hidden="true" />
          <p className="text-sm sm:text-base font-bold text-amber-300">
            ಸುರಕ್ಷಿತ ಪ್ರದರ್ಶನ • Protected Poster
          </p>
          <p className="text-xs text-slate-200 mt-1 max-w-xs">
            Dhanya Enterprises Gundlupet — ಕಾಪಿ / ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಅನುಮತಿ ಇಲ್ಲ.
          </p>
        </div>
      )}
    </div>
  );
}
