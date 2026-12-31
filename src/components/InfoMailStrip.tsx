import { useState } from 'react';
import { Check, Copy, Mail } from 'lucide-react';
import type { Language } from '../data/servicesData';

interface InfoMailStripProps {
  lang: Language;
}

const INFO_EMAIL = 'info@dhanyaenterprises.co.in';

export function InfoMailStrip({ lang }: InfoMailStripProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(INFO_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      aria-label={lang === 'kn' ? 'ಅಧಿಕೃತ ಮಾಹಿತಿ ಇಮೇಲ್' : 'Official Information Email'}
      className="bg-digital-surface border-b border-slate-200/90"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 py-4 sm:py-5">
        <div className="service-card-3d rounded-xl bg-digital-card border border-cyan-400/35 px-4 sm:px-6 py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#F97316] to-[#EA4B0E] border border-[#FBBF24]/70 shadow-[0_3px_0_#7C2D12] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5 text-white icon-blink" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
                {lang === 'kn' ? 'ಅಧಿಕೃತ ಮುಖ್ಯ ಇಮೇಲ್' : 'Official General Email'}
              </div>
              <div className="text-xs text-cyan-100/90 leading-snug mt-0.5">
                {lang === 'kn'
                  ? 'ಪ್ರತ್ಯೇಕ ವಿಭಾಗದ ಇಮೇಲ್ ಐಡಿಗಾಗಿ ಮೇಲಿನ ಸೇವಾ ಫೋಲ್ಡರ್ ತೆರೆಯಿರಿ.'
                  : 'Open any department folder above to view its dedicated service email.'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`mailto:${INFO_EMAIL}`}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-cyan-300/40 text-white font-mono text-xs sm:text-[13px] font-semibold transition-colors break-all"
            >
              <Mail className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span>{INFO_EMAIL}</span>
            </a>
            <button
              type="button"
              onClick={handleCopy}
              aria-label={lang === 'kn' ? 'ಇಮೇಲ್ ಕಾಪಿ ಮಾಡಿ' : 'Copy email address'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-100 text-[#072257] text-xs font-bold cursor-pointer transition-colors shadow-[0_2px_0_#04131E] active:translate-y-[1px] shrink-0 print:hidden"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>{lang === 'kn' ? 'ಕಾಪಿ ಆಯ್ತು' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#0B3C8C]" aria-hidden="true" />
                  <span>{lang === 'kn' ? 'ಕಾಪಿ' : 'Copy'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
