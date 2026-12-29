import {
  Bus,
  CarFront,
  CheckCircle2,
  Globe,
  HeartPulse,
  Hotel,
  Phone,
  Plane,
  Shield,
  ShieldCheck,
  TrainFront,
} from 'lucide-react';
import { LANDLINE_DISPLAY, MOBILE_DISPLAY, WEBSITE_DISPLAY } from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

interface InsuranceTravelAdPosterProps {
  compact?: boolean;
  zoomed?: boolean;
}

const AD_COLUMNS = [
  {
    icon: Shield,
    titleKn: 'ಸಾಮಾನ್ಯ ವಿಮೆ',
    titleEn: 'General Insurance',
    badgeKn: 'ವೇಗದ ಪಾಲಿಸಿ',
    accentHeader: 'bg-[#0A1E3D] text-amber-300',
    accentBorder: 'border-blue-200',
    iconBg: 'bg-blue-50 text-[#0A1E3D] border-blue-200',
    itemsKn: [
      'ಬೈಕ್, ಕಾರ್ & ವಾಣಿಜ್ಯ ವಾಹನ ವಿಮೆ',
      'ಅಂಗಡಿ, ಮನೆ, ಬೆಂಕಿ & ಆಸ್ತಿ ವಿಮೆ',
      'ಪ್ರಯಾಣ & ವೈಯಕ್ತಿಕ ಅಪಘಾತ ವಿಮೆ',
      '10 ನಿಮಿಷಗಳಲ್ಲಿ ತ್ವರಿತ ಪಾಲಿಸಿ ಪ್ರತಿ',
    ],
  },
  {
    icon: HeartPulse,
    titleKn: 'ಆರೋಗ್ಯ ವಿಮೆ',
    titleEn: 'Health Insurance',
    badgeKn: 'ಕ್ಯಾಶ್‌ಲೆಸ್ ಚಿಕಿತ್ಸೆ',
    accentHeader: 'bg-emerald-800 text-emerald-100',
    accentBorder: 'border-emerald-200',
    iconBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    itemsKn: [
      'ವೈಯಕ್ತಿಕ & ಫ್ಯಾಮಿಲಿ ಫ್ಲೋಟರ್ ಪ್ಲಾನ್',
      'ಹಿರಿಯ ನಾಗರಿಕರ ಆರೋಗ್ಯ ವಿಮೆ',
      'ನಗದುರಹಿತ (Cashless) ಆಸ್ಪತ್ರೆ ಸೌಲಭ್ಯ',
      'ಹಳೆ ಪಾಲಿಸಿ ನವೀಕರಣ & ಪೋರ್ಟಬಿಲಿಟಿ',
    ],
  },
  {
    icon: Plane,
    titleKn: 'ಟ್ರಾವೆಲ್ಸ್ ಟಿಕೆಟ್ ಬುಕಿಂಗ್',
    titleEn: 'Travels Ticket Booking',
    badgeKn: 'ತಕ್ಷಣದ ದೃಢೀಕರಣ',
    accentHeader: 'bg-amber-600 text-white',
    accentBorder: 'border-amber-200',
    iconBg: 'bg-amber-50 text-amber-700 border-amber-200',
    itemsKn: [
      'ರೈಲು (IRCTC / Tatkal) & ವಿಮಾನ ಟಿಕೆಟ್',
      'KSRTC, ವೋಲ್ವೋ & AC ಸ್ಲೀಪರ್ ಬಸ್',
      'ಹೋಟೆಲ್ ರೂಮ್ & ಕ್ಯಾಬ್/ಟ್ಯಾಕ್ಸಿ ಬುಕಿಂಗ್',
      'ಟೂರಿಸ್ಟ್, ವಿಸಿಟ್ & ಬಿಸಿನೆಸ್ ವೀಸಾ ಸೇವೆ',
    ],
  },
];

export function InsuranceTravelAdPoster({
  compact = false,
  zoomed = false,
}: InsuranceTravelAdPosterProps) {
  if (compact) {
    return (
      <div
        className="w-12 h-12 rounded-lg bg-[#0A1E3D] border border-amber-400/60 flex flex-col items-center justify-center p-1 text-center shrink-0 overflow-hidden"
        aria-hidden="true"
      >
        <ShieldCheck className="w-5 h-5 text-amber-400" />
        <span className="text-[7px] font-bold text-white leading-tight mt-0.5 tracking-tight">
          Ins+Trip
        </span>
      </div>
    );
  }

  return (
    <div
      className={`w-full bg-white flex flex-col justify-between overflow-hidden select-none border border-slate-200 ${
        zoomed ? 'rounded-xl' : 'min-h-[340px] sm:min-h-[450px]'
      }`}
    >
      {/* Top Official Ad Banner */}
      <div className="bg-gradient-to-r from-[#0A1E3D] via-[#123262] to-[#0A1E3D] text-white px-4 sm:px-6 py-3.5 sm:py-4 border-b-4 border-amber-400">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 text-left flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <p className="text-[10px] sm:text-xs font-semibold text-amber-300 tracking-wide">
                ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ • ವಿಮೆ & ಟ್ರಾವೆಲ್ಸ್ ವಿಶೇಷ ಜಾಹೀರಾತು
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-[#0A1E3D] text-[10px] font-extrabold">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>INSURANCE &amp; TRAVELS</span>
              </span>
            </div>
            <h4 className="text-base sm:text-2xl font-bold text-white leading-tight">
              ಸಾಮಾನ್ಯ ವಿಮೆ • ಆರೋಗ್ಯ ವಿಮೆ • ಟ್ರಾವೆಲ್ಸ್ ಟಿಕೆಟ್ ಬುಕಿಂಗ್
            </h4>
          </div>

          <div className="shrink-0 self-start sm:self-center bg-white rounded-lg px-2 py-1 border-2 border-amber-400 shadow-xs">
            <BrandLogo compact className="h-8 sm:h-10 w-auto" />
          </div>
        </div>
      </div>

      {/* 3-Pillar Promo Grid */}
      <div className="flex-1 bg-gradient-to-b from-slate-50 to-white px-4 sm:px-6 py-4 sm:py-5 flex flex-col justify-center gap-3.5">
        <div className="bg-amber-50 border border-amber-300 rounded-lg px-3.5 py-2 text-center">
          <p className="text-xs sm:text-sm font-bold text-[#0A1E3D]">
            ನಿಮ್ಮ ಸುರಕ್ಷಿತ ಭವಿಷ್ಯ ಮತ್ತು ಸುಗಮ ಪ್ರಯಾಣಕ್ಕೆ ಒಂದೇ ವಿಶ್ವಾಸಾರ್ಹ ಕೇಂದ್ರ — ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {AD_COLUMNS.map((col) => {
            const Icon = col.icon;
            return (
              <div
                key={col.titleEn}
                className={`rounded-xl border ${col.accentBorder} bg-white overflow-hidden shadow-xs flex flex-col text-left`}
              >
                <div className={`px-3 py-1.5 flex items-center justify-between gap-2 ${col.accentHeader}`}>
                  <span className="text-[10px] font-extrabold tracking-wide uppercase">
                    {col.badgeKn}
                  </span>
                  <Icon className="w-3.5 h-3.5 shrink-0 opacity-90" aria-hidden="true" />
                </div>
                <div className="p-3 space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${col.iconBg}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold text-[#0A1E3D] leading-tight">
                        {col.titleKn}
                      </div>
                      <div className="text-[10px] font-semibold text-blue-800 leading-tight">
                        {col.titleEn}
                      </div>
                    </div>
                  </div>
                  <ul className="space-y-1.5 pt-1 border-t border-slate-100">
                    {col.itemsKn.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-1.5 text-[11px] font-medium text-slate-800 leading-snug"
                      >
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Mini Strip: Icons + Payment Accepted */}
        <div className="rounded-lg bg-[#F3F8FF] border border-blue-200 px-3 py-2 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[10px] sm:text-[11px] font-bold text-[#0A1E3D]">
          <span className="inline-flex items-center gap-1">
            <TrainFront className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
            <span>Train</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Plane className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
            <span>Flight</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Bus className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Bus</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Hotel className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            <span>Hotel</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <CarFront className="w-3.5 h-3.5 text-orange-700" aria-hidden="true" />
            <span>Cab</span>
          </span>
          <span className="text-slate-400">|</span>
          <span className="text-emerald-800">
            UPI · Card · Paytm ಸ್ವೈಪ್ ಮಷಿನ್ ಸ್ವೀಕರಿಸಲಾಗುತ್ತದೆ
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
