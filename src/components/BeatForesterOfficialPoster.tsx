import {
  Calendar,
  CheckCircle2,
  Globe,
  GraduationCap,
  Phone,
  ShieldCheck,
  Trees,
} from 'lucide-react';
import { LANDLINE_DISPLAY, MOBILE_DISPLAY, WEBSITE_DISPLAY } from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

interface BeatForesterOfficialPosterProps {
  compact?: boolean;
  zoomed?: boolean;
}

export function BeatForesterOfficialPoster({
  compact = false,
  zoomed = false,
}: BeatForesterOfficialPosterProps) {
  if (compact) {
    return (
      <div
        className="w-12 h-12 rounded-lg bg-[#0A1E3D] border border-emerald-400/70 flex flex-col items-center justify-center p-1 text-center shrink-0 overflow-hidden"
        aria-hidden="true"
      >
        <Trees className="w-5 h-5 text-emerald-400" />
        <span className="text-[7px] font-bold text-white leading-tight mt-0.5 tracking-tight">
          KEA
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
      {/* Top Official Recruitment Header */}
      <div className="bg-gradient-to-r from-[#0A1E3D] via-[#0F332B] to-[#0A1E3D] text-white px-4 sm:px-6 py-3.5 sm:py-4 border-b-4 border-amber-400">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 text-left flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <p className="text-[10px] sm:text-xs font-semibold text-amber-300 tracking-wide">
                Karnataka Examinations Authority (KEA) • ಕರ್ನಾಟಕ ಪರೀಕ್ಷಾ ಪ್ರಾಧಿಕಾರ
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-300/60 text-[10px] font-bold text-emerald-200">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>RPC &amp; KK</span>
              </span>
            </div>
            <h4 className="text-sm sm:text-xl font-bold text-white leading-tight">
              ಗಸ್ತು ಅರಣ್ಯ ಪಾಲಕರು (Beat Foresters) ನೇಮಕಾತಿ – 2026
            </h4>
          </div>

          <div className="shrink-0 self-start sm:self-center bg-white rounded-lg px-2 py-1 border-2 border-amber-400 shadow-xs">
            <BrandLogo compact className="h-8 sm:h-10 w-auto" />
          </div>
        </div>
      </div>

      {/* Middle Recruitment Body */}
      <div className="flex-1 bg-gradient-to-b from-emerald-50/60 via-slate-50 to-white px-4 sm:px-6 py-4 sm:py-5 flex flex-col justify-center gap-4">
        {/* Subtitle Banner */}
        <div className="bg-[#0F332B]/10 border border-emerald-800/20 rounded-lg px-3.5 py-2 text-center">
          <p className="text-xs sm:text-sm font-bold text-[#0A1E3D]">
            APPLICATION FOR DIRECT RECRUITMENT TO THE POSTS OF BEAT FORESTERS (RPC &amp; KK) – 2026
          </p>
        </div>

        {/* Vacancy Summary + Eligibility Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          {/* Left: Structured Vacancy Card */}
          <div className="sm:col-span-5 flex items-center justify-center">
            <div className="w-full max-w-[270px] rounded-xl border border-emerald-800/25 bg-white p-3 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2 text-left">
                  <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <Trees className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-500 leading-none">
                      ಅರಣ್ಯ ಇಲಾಖೆ (Group-C)
                    </div>
                    <div className="text-xs font-extrabold text-[#0A1E3D] mt-0.5">
                      ಒಟ್ಟು ಹುದ್ದೆಗಳು
                    </div>
                  </div>
                </div>
                <span className="font-mono text-xl font-extrabold text-emerald-800 tabular-nums">
                  450
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-2">
                  <div className="text-[9px] font-bold text-emerald-900">
                    RPC (ಮೂಲ ವೃಂದ)
                  </div>
                  <div className="font-mono text-lg font-extrabold text-emerald-950 tabular-nums">
                    355
                  </div>
                </div>
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-2 py-2">
                  <div className="text-[9px] font-bold text-amber-900">
                    KK (ಕಲ್ಯಾಣ ಕರ್ನಾಟಕ)
                  </div>
                  <div className="font-mono text-lg font-extrabold text-amber-950 tabular-nums">
                    95
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-lg bg-[#0A1E3D] text-white px-2.5 py-2 text-left">
                <GraduationCap className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <div className="text-[10px] font-bold leading-snug">
                  ವಿದ್ಯಾರ್ಹತೆ: ದ್ವಿತೀಯ ಪಿಯುಸಿ (2nd PUC / 12th Pass)
                </div>
              </div>
            </div>
          </div>

          {/* Right: Kannada Application Details */}
          <div className="sm:col-span-7 text-left space-y-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-3.5 space-y-2">
              <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-slate-950">ಹುದ್ದೆಯ ಹೆಸರು:</strong> ಗಸ್ತು ಅರಣ್ಯ ಪಾಲಕರು (Beat Forester / Forest Guard) — RPC (355) &amp; KK (95) ವೃಂದ.
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-slate-950">ಬೇಕಾದ ದಾಖಲೆಗಳು:</strong> SSLC &amp; PUC ಅಂಕಪಟ್ಟಿ, ಆಧಾರ್ ಕಾರ್ಡ್, ಜಾತಿ/ಆದಾಯ (ಮೀಸಲಾತಿ ಇದ್ದಲ್ಲಿ), ಫೋಟೋ ಮತ್ತು ಸಹಿ.
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 font-medium leading-snug">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-slate-950">ಶುಲ್ಕ ಪಾವತಿ ಕೊನೆಯ ದಿನ:</strong> 23 ಡಿಸೆಂಬರ್ 2026 (23/12/2026) — KEA ಅಧಿಕೃತ ಆನ್‌ಲೈನ್ ಅರ್ಜಿ.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Urgent Crimson Deadline Ribbon */}
        <div className="rounded-lg bg-red-700 border border-red-800 text-white px-4 py-2 sm:py-2.5 flex items-center justify-center gap-2.5 shadow-xs">
          <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" aria-hidden="true" />
          <span className="text-xs sm:text-base font-bold tracking-wide tabular-nums">
            ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಕೊನೆಯ ದಿನಾಂಕ : 22 ಡಿಸೆಂಬರ್ 2026 (22/12/2026)
          </span>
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
