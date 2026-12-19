import { Globe, MapPin, Phone } from 'lucide-react';
import {
  LANDLINE_DISPLAY,
  Language,
  MOBILE_DISPLAY,
  WEBSITE_DISPLAY,
} from '../data/servicesData';

interface PosterBrandStripProps {
  lang: Language;
  zoomed?: boolean;
}

export function PosterBrandStrip({ lang, zoomed = false }: PosterBrandStripProps) {
  return (
    <div
      className={`bg-[#0A1E3D] text-white px-3.5 sm:px-5 pt-2.5 border-t-2 border-amber-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left ${
        zoomed ? 'pb-3' : 'pb-11 sm:pb-2.5 sm:pr-44'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <img
          src="/pwa-192x192.png"
          alt="Dhanya Enterprises"
          draggable={false}
          className="w-8 h-8 rounded-md bg-white border border-amber-400/70 shrink-0 object-contain mt-0.5 sm:mt-0"
        />
        <div className="min-w-0">
          <div className="text-[11px] sm:text-xs font-extrabold text-amber-400 leading-tight truncate">
            {lang === 'kn'
              ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ (DHANYA ENTERPRISES)'
              : 'DHANYA ENTERPRISES · Official CSC e-Seva'}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-200 leading-snug flex items-start gap-1 mt-0.5">
            <MapPin className="w-3 h-3 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {lang === 'kn'
                ? 'ಊಟಿ–ಮೈಸೂರು ಮುಖ್ಯ ರಸ್ತೆ, ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ – 571111'
                : 'Ooty–Mysore Main Road, Opp. KSRTC Bus Stand, Near Ramaswamy Clinic, Gundlupet – 571111'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-start sm:items-end gap-1 shrink-0 font-mono text-[10px] sm:text-[11px] font-bold text-white tabular-nums pl-10 sm:pl-0">
        <span className="inline-flex items-center gap-1 text-amber-300">
          <Globe className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
          <span>{WEBSITE_DISPLAY}</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <Phone className="w-3 h-3 text-amber-400" aria-hidden="true" />
            <span>{LANDLINE_DISPLAY}</span>
          </span>
          <span className="text-slate-400">|</span>
          <span className="text-emerald-300">WA: {MOBILE_DISPLAY}</span>
        </div>
      </div>
    </div>
  );
}
