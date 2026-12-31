import {
  Calendar,
  CheckCircle2,
  Fingerprint,
  Globe,
  Phone,
  QrCode,
  ShieldCheck,
  User,
} from 'lucide-react';
import { LANDLINE_DISPLAY, MOBILE_DISPLAY, WEBSITE_DISPLAY } from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

interface RationEkycOfficialPosterProps {
  compact?: boolean;
  zoomed?: boolean;
}

export function RationEkycOfficialPoster({
  compact = false,
  zoomed = false,
}: RationEkycOfficialPosterProps) {
  if (compact) {
    return (
      <div
        className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#0F3B4C] to-[#072257] border border-amber-400/80 shadow-[0_3px_0_#041330] flex flex-col items-center justify-center p-1 text-center shrink-0 overflow-hidden"
        aria-hidden="true"
      >
        <Fingerprint className="w-5 h-5 text-amber-300 icon-blink" />
        <span className="text-[7px] font-bold text-white leading-tight mt-0.5 tracking-tight">
          e-KYC
        </span>
      </div>
    );
  }

  return (
    <div
      className={`ekyc-poster-3d w-full bg-white flex flex-col justify-between overflow-hidden select-none ${
        zoomed ? 'rounded-xl' : 'min-h-[340px] sm:min-h-[460px]'
      }`}
    >
      {/* Top Official Department-Style Header */}
      <div className="bg-[#0A1E3D] text-white px-4 sm:px-6 py-3.5 sm:py-4 border-b-4 border-amber-400">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 text-left flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <p className="text-[10px] sm:text-xs font-semibold text-amber-300 tracking-wide">
                ಆಹಾರ, ನಾಗರಿಕ ಸರಬರಾಜು ಮತ್ತು ಗ್ರಾಹಕರ ವ್ಯವಹಾರಗಳ ಇಲಾಖೆ (Ahara)
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 border border-amber-400/50 text-[10px] font-bold text-amber-300">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>BPL • APL • AAY</span>
              </span>
            </div>
            <h4 className="text-base sm:text-2xl font-bold text-white leading-tight">
              ಪಡಿತರ ಚೀಟಿ (Ration Card) e-KYC
            </h4>
          </div>

          <div className="brand-logo-3d shrink-0 self-start sm:self-center rounded-lg px-2 py-1 border-2 border-amber-400">
            <BrandLogo compact className="h-8 sm:h-10 w-auto" />
          </div>
        </div>
      </div>

      {/* Middle Official Notice Body */}
      <div className="flex-1 bg-gradient-to-b from-slate-50 to-white px-4 sm:px-6 py-4 sm:py-5 flex flex-col justify-center gap-4">
        {/* Urgent Sub-headline */}
        <div className="bg-blue-950/5 border border-blue-900/15 rounded-lg px-3.5 py-2 text-center">
          <p className="text-xs sm:text-sm font-bold text-[#0A1E3D]">
            ಪಡಿತರ ಚೀಟಿಯಲ್ಲಿರುವ ಕುಟುಂಬದ ಎಲ್ಲಾ ಸದಸ್ಯರ ಆಧಾರ್ ಬಯೋಮೆಟ್ರಿಕ್ (e-KYC) ಕಡ್ಡಾಯವಾಗಿದೆ
          </p>
        </div>

        {/* Graphic Card + Checklist Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          {/* Official 3D Demo Karnataka Ration Card & Biometric Visual */}
          <div className="sm:col-span-5 flex items-center justify-center">
            <div className="ekyc-card-3d w-full max-w-[270px] rounded-xl border border-[#0B3C8C]/25 bg-white p-2.5">
              {/* Realistic Karnataka Demo Ration Card */}
              <div className="relative rounded-lg overflow-hidden border border-amber-700/40 bg-gradient-to-br from-amber-50 via-white to-emerald-50">
                {/* Karnataka Tricolor-Inspired Ration Card Header */}
                <div className="bg-gradient-to-r from-[#0A1E3D] via-[#123262] to-[#0A1E3D] text-white px-2.5 py-1.5 flex items-center justify-between gap-2 border-b-2 border-amber-400">
                  <div className="min-w-0 text-left">
                    <div className="text-[8px] font-bold text-amber-300 leading-none">
                      ಕರ್ನಾಟಕ ಸರ್ಕಾರ • ಆಹಾರ ಇಲಾಖೆ
                    </div>
                    <div className="text-[10px] font-bold text-white leading-tight mt-0.5">
                      ಆದ್ಯತಾ ಪಡಿತರ ಚೀಟಿ (BPL)
                    </div>
                  </div>
                  <span className="shrink-0 text-[8px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-[#0A1E3D]">
                    ನಮೂನೆ DEMO
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-2.5 flex items-start gap-2.5 text-left">
                  {/* Photo + QR */}
                  <div className="flex flex-col items-center gap-1.5 shrink-0">
                    <div className="w-11 h-12 rounded border border-slate-300 bg-slate-100 flex flex-col items-center justify-center text-slate-500">
                      <User className="w-5 h-5 text-slate-600" aria-hidden="true" />
                      <span className="text-[6px] font-bold text-slate-600 mt-0.5">
                        ಭಾವಚಿತ್ರ
                      </span>
                    </div>
                    <QrCode className="w-5 h-5 text-slate-700" aria-hidden="true" />
                  </div>

                  {/* Demo Details */}
                  <div className="flex-1 min-w-0 space-y-1 text-[9px] leading-tight">
                    <div>
                      <div className="text-[7.5px] text-slate-500 font-semibold">
                        ಪಡಿತರ ಚೀಟಿ ಸಂಖ್ಯೆ (RC No.)
                      </div>
                      <div className="font-mono text-[10px] font-bold text-[#0A1E3D] tabular-nums">
                        2904-XXXX-1234
                      </div>
                    </div>
                    <div>
                      <div className="text-[7.5px] text-slate-500 font-semibold">
                        ಕುಟುಂಬದ ಮುಖ್ಯಸ್ಥರು
                      </div>
                      <div className="font-bold text-slate-900 truncate">
                        ನಮೂನೆ ಹೆಸರು (Demo)
                      </div>
                    </div>
                    <div>
                      <div className="text-[7.5px] text-slate-500 font-semibold">
                        ತಾಲ್ಲೂಕು / ಜಿಲ್ಲೆ
                      </div>
                      <div className="font-semibold text-slate-800 truncate">
                        ಗುಂಡ್ಲುಪೇಟೆ, ಚಾಮರಾಜನಗರ
                      </div>
                    </div>
                    <div className="pt-0.5 flex items-center gap-1">
                      <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[7.5px] font-bold border border-emerald-300">
                        BPL • APL • AAY
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Biometric e-KYC Strip */}
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#0A1E3D] text-white px-2.5 py-1.5">
                <div className="flex items-center gap-1.5">
                  <Fingerprint className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                  <span className="text-[10px] font-bold tracking-wide">
                    ಬಯೋಮೆಟ್ರಿಕ್ e-KYC ದೃಢೀಕರಣ
                  </span>
                </div>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Official Kannada Instructions */}
          <div className="sm:col-span-7 text-left space-y-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-3.5 space-y-2">
              <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  ಅನ್ನಭಾಗ್ಯ ಪಡಿತರ ಧಾನ್ಯ ಹಾಗೂ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು (ಗೃಹಲಕ್ಷ್ಮಿ ಇತ್ಯಾದಿ) ನಿಲ್ಲದಂತೆ ತಕ್ಷಣ ಅಪ್‌ಡೇಟ್ ಮಾಡಿಸಿ.
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-slate-950">ಬೇಕಾದ ದಾಖಲೆಗಳು:</strong> ಹಾಲಿ ಪಡಿತರ ಚೀಟಿ, ಕುಟುಂಬದ ಎಲ್ಲಾ ಸದಸ್ಯರ ಆಧಾರ್ ಕಾರ್ಡ್ ಹಾಗೂ ಚಾಲ್ತಿಯಲ್ಲಿರುವ ಮೊಬೈಲ್ ನಂಬರ್.
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  ಹೊಸ ಸದಸ್ಯರ ಸೇರ್ಪಡೆ, ಹೆಸರು ತಿದ್ದುಪಡಿ ಮತ್ತು ಬಯೋಮೆಟ್ರಿಕ್ e-KYC ಸೇವೆ ತಕ್ಷಣವೇ ಲಭ್ಯ.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3D Extended Crimson Deadline Ribbon */}
        <div className="ekyc-deadline-3d relative rounded-xl text-white px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <span className="ekyc-badge-3d inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[#450A0A] text-[10px] sm:text-[11px] font-extrabold tracking-wide uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-red-700 icon-beacon-dot" aria-hidden="true" />
            <span>ವಿಸ್ತರಿಸಲಾಗಿದೆ • EXTENDED</span>
          </span>
          <div className="inline-flex items-center gap-2">
            <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 icon-blink shrink-0" aria-hidden="true" />
            <span className="text-xs sm:text-base font-extrabold tracking-wide tabular-nums">
              15 ಜನವರಿ 2027 (15/01/2027)
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Official Center Contact Footer */}
      <div
        className={`bg-[#0A1E3D] text-white px-4 sm:px-6 pt-2.5 border-t border-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left ${
          zoomed ? 'pb-3' : 'pb-11 sm:pb-3 sm:pr-48'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="Dhanya Enterprises"
            className="w-8 h-8 rounded-md bg-white border border-amber-400/70 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-amber-400">
              ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ (DHANYA ENTERPRISES)
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-300 leading-snug">
              ಊಟಿ-ಮೈಸೂರು ಮುಖ್ಯ ರಸ್ತೆ, ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ - 571111
            </div>
          </div>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-1 shrink-0 font-mono text-[10px] sm:text-[11px] font-bold text-white tabular-nums pl-10 sm:pl-0">
          <span className="inline-flex items-center gap-1 text-amber-300">
            <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>{WEBSITE_DISPLAY}</span>
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>{LANDLINE_DISPLAY}</span>
            </span>
            <span className="text-slate-400">|</span>
            <span className="text-emerald-300">WhatsApp: {MOBILE_DISPLAY}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
