import { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { Language } from '../data/servicesData';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'hero' | 'footer';
}

export function PWAInstallButton({
  lang,
  variant = 'hero',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuideModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuideModal]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuideModal(true);
  };

  const buttonClass =
    variant === 'footer'
      ? 'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-extrabold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors'
      : 'inline-flex items-center gap-2 px-5 py-3.5 text-sm sm:text-base font-extrabold text-[#0A1E3D] bg-amber-400 hover:bg-amber-300 rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors';

  return (
    <>
      <button type="button" onClick={() => void handleClick()} className={buttonClass}>
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          {lang === 'kn' ? 'ಮೊಬೈಲ್ ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ' : 'Install Mobile App'}
        </span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            lang === 'kn'
              ? 'ಮೊಬೈಲ್ ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಹಿತಿ'
              : 'Install Mobile App Guide'
          }
          onClick={() => setShowGuideModal(false)}
          className="fixed inset-0 z-50 bg-[#0A1E3D]/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xl"
          >
            <div className="bg-[#0A1E3D] text-white px-5 py-4 border-b-2 border-amber-400 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="Dhanya eSeva App Icon"
                  className="w-9 h-9 rounded-lg border border-white/20 shrink-0"
                />
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-white">
                    {lang === 'kn'
                      ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ ಆ್ಯಪ್'
                      : 'Dhanya eSeva Mobile App'}
                  </h3>
                  <p className="text-[11px] font-semibold text-amber-300">
                    {lang === 'kn'
                      ? 'ಫೋನ್ ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ಗೆ ಸೇರಿಸಿ'
                      : 'Install directly to your phone'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-sm text-slate-800">
              {isIOS ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 font-extrabold text-slate-950">
                    <Smartphone className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? 'iPhone / iPad (Safari) ವಿಧಾನ:'
                        : 'On iPhone / iPad (Safari):'}
                    </span>
                  </div>
                  <ol className="list-decimal pl-5 space-y-1.5 font-medium text-slate-700 leading-relaxed">
                    <li>
                      {lang === 'kn'
                        ? 'ಕೆಳಗಿನ Safari Share (↑) ಬಟನ್ ಒತ್ತಿ.'
                        : 'Tap the Share button at the bottom of Safari.'}
                    </li>
                    <li>
                      {lang === 'kn'
                        ? 'ಕೆಳಗೆ ಸ್ಕ್ರಾಲ್ ಮಾಡಿ "Add to Home Screen" ಆಯ್ಕೆಮಾಡಿ.'
                        : 'Scroll down and tap "Add to Home Screen".'}
                    </li>
                    <li>
                      {lang === 'kn'
                        ? 'ಮೇಲೆ "Add" ಒತ್ತಿದರೆ ಆ್ಯಪ್ ಐಕಾನ್ ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಬರುತ್ತದೆ.'
                        : 'Tap "Add" to install the Dhanya eSeva app icon.'}
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 font-extrabold text-slate-950">
                    <Smartphone className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? 'Android Chrome ನಲ್ಲಿ ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡುವ ವಿಧಾನ:'
                        : 'On Android Chrome:'}
                    </span>
                  </div>
                  <ol className="list-decimal pl-5 space-y-1.5 font-medium text-slate-700 leading-relaxed">
                    <li>
                      {lang === 'kn'
                        ? 'WhatsApp ಒಳಗೆ ತೆರೆದಿದ್ದರೆ ಮೊದಲು ಮೇಲಿನ 3 ಚುಕ್ಕೆ (⋮) ಒತ್ತಿ "Open in Chrome" ಆಯ್ಕೆಮಾಡಿ.'
                        : 'If opened inside WhatsApp, tap ⋮ and choose "Open in Chrome" first.'}
                    </li>
                    <li>
                      {lang === 'kn'
                        ? 'Chrome ಬ್ರೌಸರ್‌ನ ಬಲ ಮೇಲ್ಭಾಗದ 3 ಚುಕ್ಕೆ (⋮) ಮೆನು ಒತ್ತಿ.'
                        : 'Tap the ⋮ menu in the top-right corner of Chrome.'}
                    </li>
                    <li>
                      {lang === 'kn'
                        ? '"Install app" ಅಥವಾ "Add to Home screen" ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ — ತಕ್ಷಣ ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಆಗುತ್ತದೆ.'
                        : 'Tap "Install app" or "Add to Home screen" to install immediately.'}
                    </li>
                  </ol>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full py-2.5 rounded-xl bg-[#0A1E3D] hover:bg-blue-900 text-white text-sm font-extrabold cursor-pointer transition-colors"
              >
                {lang === 'kn' ? 'ಸರಿ, ಅರ್ಥವಾಯಿತು' : 'Got It'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
