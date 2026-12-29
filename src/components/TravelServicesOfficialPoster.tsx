import {
  Bus,
  CarFront,
  CheckCircle2,
  Globe,
  Globe2,
  Hotel,
  Phone,
  Plane,
  ShieldCheck,
  TrainFront,
} from 'lucide-react';
import { LANDLINE_DISPLAY, MOBILE_DISPLAY, WEBSITE_DISPLAY } from '../data/servicesData';
import { BrandLogo } from './BrandLogo';

interface TravelServicesOfficialPosterProps {
  compact?: boolean;
  zoomed?: boolean;
}

const TRAVEL_ITEMS = [
  {
    icon: TrainFront,
    titleKn: 'ರೈಲು ಟಿಕೆಟ್ ಬುಕಿಂಗ್',
    titleEn: 'Train Tickets',
    subKn: 'IRCTC ಸಾಮಾನ್ಯ & ತತ್ಕಾಲ್ ಇ-ಟಿಕೆಟ್',
    accent: 'text-sky-700 bg-sky-50 border-sky-200',
  },
  {
    icon: Plane,
    titleKn: 'ವಿಮಾನ ಟಿಕೆಟ್ ಬುಕಿಂಗ್',
    titleEn: 'Flight Tickets',
    subKn: 'ದೇಶೀಯ & ಅಂತರರಾಷ್ಟ್ರೀಯ ವಿಮಾನ ಟಿಕೆಟ್',
    accent: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  {
    icon: Bus,
    titleKn: 'ಬಸ್ ಟಿಕೆಟ್ ಬುಕಿಂಗ್',
    titleEn: 'Bus Tickets',
    subKn: 'KSRTC, ವೋಲ್ವೋ & AC ಸ್ಲೀಪರ್ ಬಸ್',
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  {
    icon: Hotel,
    titleKn: 'ಹೋಟೆಲ್ ರೂಮ್ ಬುಕಿಂಗ್',
    titleEn: 'Hotel Room Booking',
    subKn: 'AC/Non-AC, ರೆಸಾರ್ಟ್ & ಹೋಮ್‌ಸ್ಟೇ',
    accent: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  {
    icon: CarFront,
    titleKn: 'ಕ್ಯಾಬ್ / ಟ್ಯಾಕ್ಸಿ ಬುಕಿಂಗ್',
    titleEn: 'Cab Booking',
    subKn: 'ಲೋಕಲ್, ಏರ್‌ಪೋರ್ಟ್ & ಔಟ್‌ಸ್ಟೇಷನ್ ಕ್ಯಾಬ್',
    accent: 'text-orange-700 bg-orange-50 border-orange-200',
  },
  {
    icon: Globe2,
    titleKn: 'ವೀಸಾ ಸೇವೆಗಳು',
    titleEn: 'Visa Services',
    subKn: 'ಟೂರಿಸ್ಟ್, ಬಿಸಿನೆಸ್ & ವಿಸಿಟ್ ವೀಸಾ',
    accent: 'text-rose-700 bg-rose-50 border-rose-200',
  },
];

export function TravelServicesOfficialPoster({
  compact = false,
  zoomed = false,
}: TravelServicesOfficialPosterProps) {
  if (compact) {
    return (
      <div
        className="w-12 h-12 rounded-lg bg-[#0A1E3D] border border-amber-400/60 flex flex-col items-center justify-center p-1 text-center shrink-0 overflow-hidden"
        aria-hidden="true"
      >
        <Plane className="w-5 h-5 text-amber-400" />
        <span className="text-[7px] font-bold text-white leading-tight mt-0.5 tracking-tight">
          Travel
        </span>
      </div>
    );
  }

  return (
    <div
      className={`w-full bg-white flex flex-col justify-between overflow-hidden select-none border border-slate-200 ${
        zoomed ? 'rounded-xl' : 'min-h-[340px] sm:min-h-[440px]'
      }`}
    >
      {/* Top Official Header */}
      <div className="bg-[#0A1E3D] text-white px-4 sm:px-6 py-3.5 sm:py-4 border-b-4 border-amber-400">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 text-left flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <p className="text-[10px] sm:text-xs font-semibold text-amber-300 tracking-wide">
                ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ • ಟೂರ್ಸ್ & ಟ್ರಾವೆಲ್ಸ್ (Tours & Travels)
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 border border-amber-400/50 text-[10px] font-bold text-amber-300">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>INSTANT BOOKING</span>
              </span>
            </div>
            <h4 className="text-base sm:text-2xl font-bold text-white leading-tight">
              ಸಂಪೂರ್ಣ ಪ್ರಯಾಣ, ಹೋಟೆಲ್, ಕ್ಯಾಬ್ & ವೀಸಾ ಸೇವೆಗಳು
            </h4>
          </div>

          <div className="shrink-0 self-start sm:self-center bg-white rounded-lg px-2 py-1 border-2 border-amber-400 shadow-xs">
            <BrandLogo compact className="h-8 sm:h-10 w-auto" />
          </div>
        </div>
      </div>

      {/* Body Grid */}
      <div className="flex-1 bg-gradient-to-b from-slate-50 to-white px-4 sm:px-6 py-4 sm:py-5 flex flex-col justify-center gap-3.5">
        <div className="bg-blue-950/5 border border-blue-900/15 rounded-lg px-3.5 py-2 text-center">
          <p className="text-xs sm:text-sm font-bold text-[#0A1E3D]">
            ಯಾತ್ರೆ ಸುಲಭ, ಸೇವೆ ನಮ್ಮದು — ಒಂದೇ ಸೂರಿನಡಿ ಎಲ್ಲಾ ಟಿಕೆಟ್ & ಬುಕಿಂಗ್ ಸೌಲಭ್ಯಗಳು
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {TRAVEL_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.titleEn}
                className="rounded-xl border border-slate-200 bg-white p-3 flex items-start gap-2.5 shadow-xs text-left"
              >
                <div
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${item.accent}`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#0A1E3D] leading-snug">
                    {item.titleKn}
                  </div>
                  <div className="text-[11px] font-semibold text-blue-800 leading-tight">
                    {item.titleEn}
                  </div>
                  <div className="text-[10px] text-slate-600 leading-snug mt-0.5">
                    {item.subKn}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] sm:text-xs font-semibold text-emerald-900">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>ತಕ್ಷಣದ ದೃಢೀಕೃತ ಇ-ಟಿಕೆಟ್</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>ವಾಟ್ಸಾಪ್ ಮೂಲಕ ಸುಲಭ ಬುಕಿಂಗ್</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>ದೇಶೀಯ & ವಿದೇಶಿ ಪ್ರಯಾಣ ನೆರವು</span>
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
