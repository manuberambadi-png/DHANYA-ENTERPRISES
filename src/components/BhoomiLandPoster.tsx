import {
  CheckCircle2,
  FileCheck2,
  FileSpreadsheet,
  Globe,
  MapPinned,
  Phone,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { LANDLINE_DISPLAY, MOBILE_DISPLAY, WEBSITE_DISPLAY } from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

interface BhoomiLandPosterProps {
  variant: 'rtc' | 'mr';
  compact?: boolean;
  zoomed?: boolean;
}

export function BhoomiLandPoster({
  variant,
  compact = false,
  zoomed = false,
}: BhoomiLandPosterProps) {
  const isRtc = variant === 'rtc';

  if (compact) {
    return (
      <div
        className="w-12 h-12 rounded-lg bg-[#0A1E3D] border border-amber-400/60 flex flex-col items-center justify-center p-1 text-center shrink-0 overflow-hidden"
        aria-hidden="true"
      >
        {isRtc ? (
          <MapPinned className="w-4 h-4 text-amber-400" />
        ) : (
          <FileSpreadsheet className="w-4 h-4 text-amber-400" />
        )}
        <span className="text-[8px] font-bold text-white leading-tight mt-0.5 tracking-tight">
          {isRtc ? 'RTC' : 'MR'}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`w-full bg-white flex flex-col justify-between overflow-hidden select-none border border-slate-200 ${
        zoomed ? 'rounded-xl' : 'min-h-[340px] sm:min-h-[460px]'
      }`}
    >
      {/* Top Official Karnataka Revenue Department Style Header */}
      <div className="bg-[#0A1E3D] text-white px-4 sm:px-6 py-3.5 sm:py-4 border-b-4 border-amber-400">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 text-left flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <p className="text-[10px] sm:text-xs font-semibold text-amber-300 tracking-wide">
                {isRtc
                  ? 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ • ಕಂದಾಯ ಇಲಾಖೆ (ಭೂಮಿ ಪೋರ್ಟಲ್)'
                  : 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ • ಕಂದಾಯ ಇಲಾಖೆ (ಭೂಮಿ / ಖಾತಾ ದಾಖಲೆ)'}
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 border border-amber-400/50 text-[10px] font-bold text-amber-300">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>{isRtc ? 'Form 16 • ಭೂಮಿ' : 'ಹಕ್ಕು ಬದಲಾವಣೆ • MR'}</span>
              </span>
            </div>
            <h4 className="text-base sm:text-2xl font-bold text-white leading-tight">
              {isRtc
                ? 'ಭೂಮಿ ಪಹಣಿ (RTC / Pahani) ಪ್ರತಿ ಸೇವೆ'
                : 'ಮ್ಯುಟೇಶನ್ ರಿಜಿಸ್ಟರ್ (MR) & ಖಾತಾ ಪ್ರತಿ'}
            </h4>
          </div>

          <div className="shrink-0 self-start sm:self-center bg-white rounded-lg px-2 py-1 border-2 border-amber-400 shadow-xs">
            <BrandLogo compact className="h-8 sm:h-10 w-auto" />
          </div>
        </div>
      </div>

      {/* Middle Official Notice Body */}
      <div className="flex-1 bg-gradient-to-b from-slate-50 to-white px-4 sm:px-6 py-4 sm:py-5 flex flex-col justify-center gap-4">
        <div className="bg-blue-950/5 border border-blue-900/15 rounded-lg px-3.5 py-2 text-center">
          <p className="text-xs sm:text-sm font-bold text-[#0A1E3D]">
            {isRtc
              ? 'ಡಿಜಿಟಲ್ ಸಹಿ (Digital Signature) ಇರುವ ಒರಿಜಿನಲ್ ಪಹಣಿ ಪ್ರತಿ ಕೇವಲ 5 ನಿಮಿಷಗಳಲ್ಲಿ ಲಭ್ಯ'
              : 'ಜಮೀನು ಖಾತಾ ಬದಲಾವಣೆ, ಪೌತಿ, ಕ್ರಯಪತ್ರ ಹಾಗೂ ಹಳೆಯ MR ಪ್ರತಿಗಳು ತಕ್ಷಣವೇ ಲಭ್ಯ'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          {/* Official Demo Bhoomi Extract Card */}
          <div className="sm:col-span-5 flex items-center justify-center">
            <div className="w-full max-w-[275px] rounded-xl border border-slate-300 bg-white p-2.5 shadow-sm">
              <div className="rounded-lg overflow-hidden border border-emerald-800/30 bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/70">
                <div className="bg-gradient-to-r from-[#0A1E3D] to-[#13386F] text-white px-2.5 py-1.5 flex items-center justify-between gap-2 border-b-2 border-amber-400">
                  <div className="min-w-0 text-left">
                    <div className="text-[8px] font-bold text-amber-300 leading-none">
                      ಕರ್ನಾಟಕ ಸರ್ಕಾರ • ಭೂಮಿ
                    </div>
                    <div className="text-[10px] font-bold text-white leading-tight mt-0.5 truncate">
                      {isRtc ? 'ಗ್ರಾಮ ನಮೂನೆ 16 (ಪಹಣಿ RTC)' : 'ಹಕ್ಕು ಬದಲಾವಣೆ ವಹಿ (MR)'}
                    </div>
                  </div>
                  <span className="shrink-0 text-[8px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-[#0A1E3D]">
                    ನಮೂನೆ DEMO
                  </span>
                </div>

                {/* Structured Revenue Record Table */}
                <div className="p-2.5 space-y-1.5 text-left text-[9px] leading-tight">
                  <div className="grid grid-cols-2 gap-1.5 pb-1.5 border-b border-slate-200">
                    <div>
                      <div className="text-[7px] text-slate-500 font-semibold">ಜಿಲ್ಲೆ / ತಾಲ್ಲೂಕು</div>
                      <div className="font-bold text-slate-900 truncate">ಚಾಮರಾಜನಗರ • ಗುಂಡ್ಲುಪೇಟೆ</div>
                    </div>
                    <div>
                      <div className="text-[7px] text-slate-500 font-semibold">
                        {isRtc ? 'ಸರ್ವೆ / ಹಿಸ್ಸಾ ನಂ.' : 'MR ನಂಬರ್'}
                      </div>
                      <div className="font-mono font-bold text-[#0A1E3D] tabular-nums">
                        {isRtc ? '124 / 2A' : 'H-45/2025-26'}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <div className="text-[7px] text-slate-500 font-semibold">
                        {isRtc ? 'ವಿಸ್ತೀರ್ಣ & ಬೆಳೆ' : 'ವರ್ಗಾವಣೆ ಪ್ರಕಾರ'}
                      </div>
                      <div className="font-semibold text-slate-800 truncate">
                        {isRtc ? '02 ಎಕರೆ 15 ಗುಂಟೆ' : 'ಕ್ರಯ / ಪೌತಿ / ವಿಭಾಗ'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[7px] text-slate-500 font-semibold">ಸ್ಥಿತಿ</div>
                      <div className="font-bold text-emerald-800 truncate">
                        {isRtc ? 'ಹಕ್ಕುದಾರರ ವಿವರ ಸಹಿತ' : 'ಅನುಮೋದಿತ (Approved)'}
                      </div>
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 text-[8px] font-semibold text-emerald-900">
                      <FileCheck2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                      <span>ಡಿಜಿಟಲ್ ಸಹಿ ದೃಢೀಕೃತ</span>
                    </div>
                    <QrCode className="w-5 h-5 text-slate-700 shrink-0" aria-hidden="true" />
                  </div>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#0A1E3D] text-white px-2.5 py-1.5">
                <span className="text-[10px] font-bold tracking-wide">
                  {isRtc ? 'ಭೂಮಿ RTC ತಕ್ಷಣ ಪ್ರಿಂಟ್' : 'ಭೂಮಿ MR & ಖಾತಾ ಪ್ರತಿ'}
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Official Kannada Instructions */}
          <div className="sm:col-span-7 text-left">
            <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4 space-y-2.5">
              {isRtc ? (
                <>
                  <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      ಬ್ಯಾಂಕ್ ಬೆಳೆ ಸಾಲ, PM-KISAN, ಬೆಳೆ ವಿಮೆ ಮತ್ತು ಜಮೀನು ನೋಂದಣಿಗೆ ಮಾನ್ಯವಾಗುವ ಡಿಜಿಟಲ್ ಪಹಣಿ.
                    </span>
                  </div>
                  <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      ಹಾಲಿ (Current) ಹಾಗೂ ಹಳೆಯ ವರ್ಷಗಳ (Old Year RTC) ಪಹಣಿ ಪ್ರತಿಗಳು ತಕ್ಷಣ ಸಿಗುತ್ತವೆ.
                    </span>
                  </div>
                  <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong className="text-slate-950">ಬೇಕಾದ ಮಾಹಿತಿ:</strong> ಜಿಲ್ಲೆ, ತಾಲ್ಲೂಕು, ಹೋಬಳಿ, ಗ್ರಾಮ ಮತ್ತು ಸರ್ವೆ / ಹಿಸ್ಸಾ ನಂಬರ್.
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      ಪೌತಿ ಖಾತೆ, ಕ್ರಯಪತ್ರ, ದಾನಪತ್ರ ಮತ್ತು ವಿಭಾಗ ಪತ್ರದ ಆಧಾರಿತ ಮ್ಯುಟೇಶನ್ ರಿಜಿಸ್ಟರ್ (MR Extract).
                    </span>
                  </div>
                  <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      ಬ್ಯಾಂಕ್ ಲೋನ್, ಲೀಗಲ್ ಒಪಿನಿಯನ್ (EC / MR) ಮತ್ತು ಜಮೀನು ಹದ್ದುಬಸ್ತು / ಸರ್ವೆಗೆ ಅತ್ಯಗತ್ಯ ದಾಖಲೆ.
                    </span>
                  </div>
                  <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong className="text-slate-950">ಬೇಕಾದ ಮಾಹಿತಿ:</strong> ತಾಲ್ಲೂಕು, ಗ್ರಾಮ, ಸರ್ವೆ ನಂಬರ್, MR ಸಂಖ್ಯೆ ಮತ್ತು ವರ್ಷ.
                    </span>
                  </div>
                </>
              )}
            </div>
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
              ಊಟಿ–ಮೈಸೂರು ಮುಖ್ಯ ರಸ್ತೆ, ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ – 571111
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
