import {
  Award,
  Building2,
  Bus,
  Calculator,
  Car,
  CreditCard,
  FileCheck2,
  FileText,
  Globe,
  HeartPulse,
  Hotel,
  Landmark,
  Plane,
  Receipt,
  ShieldCheck,
  TrainFront,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Language } from '../data/servicesData';

interface MotionServiceItem {
  id: string;
  Icon: LucideIcon;
  labelKn: string;
  labelEn: string;
  accent?: 'orange' | 'blue';
}

const HERO_SERVICE_ITEMS: MotionServiceItem[] = [
  { id: 'flight', Icon: Plane, labelKn: 'ವಿಮಾನ ಟಿಕೆಟ್', labelEn: 'Flight Tickets', accent: 'orange' },
  { id: 'train', Icon: TrainFront, labelKn: 'ರೈಲು ಬುಕಿಂಗ್', labelEn: 'Train Booking', accent: 'blue' },
  { id: 'bus', Icon: Bus, labelKn: 'ಬಸ್ ಟಿಕೆಟ್', labelEn: 'Bus Tickets', accent: 'blue' },
  { id: 'hotel', Icon: Hotel, labelKn: 'ಹೋಟೆಲ್ & ಕ್ಯಾಬ್', labelEn: 'Hotels & Cabs', accent: 'orange' },
  { id: 'health-ins', Icon: HeartPulse, labelKn: 'ಆರೋಗ್ಯ ವಿಮೆ', labelEn: 'Health Insurance', accent: 'orange' },
  { id: 'vehicle-ins', Icon: Car, labelKn: 'ವಾಹನ ವಿಮೆ', labelEn: 'Vehicle Insurance', accent: 'blue' },
  { id: 'shield-ins', Icon: ShieldCheck, labelKn: 'ವಿಮಾ ಸೇವೆ', labelEn: 'Insurance', accent: 'orange' },
  { id: 'aeps', Icon: Landmark, labelKn: 'ಬ್ಯಾಂಕಿಂಗ್ & AEPS', labelEn: 'Banking & AEPS', accent: 'blue' },
  { id: 'mini-atm', Icon: CreditCard, labelKn: 'ಮಿನಿ ATM / ಕಾರ್ಡ್', labelEn: 'Mini-ATM', accent: 'orange' },
  { id: 'money', Icon: Wallet, labelKn: 'ಹಣ ವರ್ಗಾವಣೆ', labelEn: 'Money Transfer', accent: 'blue' },
  { id: 'gst', Icon: Calculator, labelKn: 'GST & ITR', labelEn: 'GST & ITR', accent: 'orange' },
  { id: 'eseva', Icon: Building2, labelKn: 'ಸರ್ಕಾರಿ ಇ-ಸೇವೆ', labelEn: 'Gov e-Seva', accent: 'blue' },
  { id: 'passport', Icon: Globe, labelKn: 'ಪಾಸ್‌ಪೋರ್ಟ್ / ವೀಸಾ', labelEn: 'Passport / Visa', accent: 'orange' },
  { id: 'rtc', Icon: FileText, labelKn: 'RTC / ಪಹಣಿ / EC', labelEn: 'RTC / Land EC', accent: 'blue' },
  { id: 'cert', Icon: Award, labelKn: 'ಜಾತಿ & ಆದಾಯ', labelEn: 'Certificates', accent: 'orange' },
  { id: 'pan', Icon: FileCheck2, labelKn: 'PAN / ವೋಟರ್ ID', labelEn: 'PAN / Voter ID', accent: 'blue' },
  { id: 'receipt', Icon: Receipt, labelKn: 'ಬಿಲ್ ಪಾವತಿ', labelEn: 'Bill Payments', accent: 'blue' },
];

const BACKDROP_ROW_1 = HERO_SERVICE_ITEMS.slice(0, 9);
const BACKDROP_ROW_2 = HERO_SERVICE_ITEMS.slice(8);

/**
 * Animated video-like parallax service icon backdrop rendered inside the Hero band.
 */
export function HeroServiceMotionBg() {
  return (
    <div
      aria-hidden="true"
      className="hero-motion-bg pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Top gliding 3D service icon stream */}
      <div className="absolute top-3 sm:top-5 left-0 right-0 opacity-50 sm:opacity-[0.46] overflow-hidden">
        <div className="hero-marquee-track gap-3.5 sm:gap-6 px-2">
          {[...BACKDROP_ROW_1, ...BACKDROP_ROW_1].map((item, idx) => {
            const Icon = item.Icon;
            const isOrange = item.accent === 'orange';
            return (
              <div
                key={`top-${item.id}-${idx}`}
                className={`${
                  isOrange ? 'hero-glass-tile-orange' : 'hero-glass-tile'
                } w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0`}
              >
                <Icon
                  className={`w-5 h-5 sm:w-7 sm:h-7 ${
                    isOrange ? 'text-[#FBBF24]' : 'text-cyan-200'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Middle counter-gliding 3D service icon stream */}
      <div className="absolute top-[36%] sm:top-[42%] -translate-y-1/2 left-0 right-0 opacity-40 sm:opacity-[0.38] overflow-hidden">
        <div className="hero-marquee-track-reverse gap-4 sm:gap-7 px-2">
          {[...BACKDROP_ROW_2, ...BACKDROP_ROW_2].map((item, idx) => {
            const Icon = item.Icon;
            const isOrange = item.accent === 'orange';
            return (
              <div
                key={`mid-${item.id}-${idx}`}
                className={`${
                  isOrange ? 'hero-glass-tile-orange' : 'hero-glass-tile'
                } w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0`}
              >
                <Icon
                  className={`w-5 h-5 sm:w-7 sm:h-7 ${
                    isOrange ? 'text-[#FDE68A]' : 'text-cyan-100'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom ambient gliding 3D service icon stream (visible on mobile & desktop) */}
      <div className="absolute bottom-20 sm:bottom-16 left-0 right-0 opacity-45 sm:opacity-[0.38] overflow-hidden">
        <div className="hero-marquee-track gap-4 sm:gap-6 px-2">
          {[...HERO_SERVICE_ITEMS.slice(4, 13), ...HERO_SERVICE_ITEMS.slice(4, 13)].map(
            (item, idx) => {
              const Icon = item.Icon;
              const isOrange = item.accent === 'orange';
              return (
                <div
                  key={`bot-${item.id}-${idx}`}
                  className={`${
                    isOrange ? 'hero-glass-tile-orange' : 'hero-glass-tile'
                  } w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0`}
                >
                  <Icon
                    className={`w-5 h-5 sm:w-6 sm:h-6 ${
                      isOrange ? 'text-[#FBBF24]' : 'text-cyan-200'
                    }`}
                  />
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* Balanced readability veil protecting foreground hero typography */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 82% at 22% 50%, rgba(7, 25, 35, 0.58) 0%, rgba(7, 25, 35, 0.28) 58%, rgba(7, 25, 35, 0.10) 100%)',
        }}
      />
    </div>
  );
}

/**
 * Sleek video-like continuous service icon reel strip docked at the bottom of the Hero band.
 */
export function HeroServiceReel({ lang }: { lang: Language }) {
  return (
    <div
      className="hero-reel-wrap relative z-10 border-t border-cyan-300/20 bg-[#071923]/78 backdrop-blur-md py-2.5 sm:py-3 overflow-hidden print:hidden"
      aria-label={lang === 'kn' ? 'ಲಭ್ಯವಿರುವ ಮುಖ್ಯ ಸೇವೆಗಳು' : 'Featured Services Reel'}
    >
      <div className="hero-marquee-reel gap-3 sm:gap-4 px-3">
        {[...HERO_SERVICE_ITEMS, ...HERO_SERVICE_ITEMS].map((item, idx) => {
          const Icon = item.Icon;
          const isOrange = item.accent === 'orange';
          return (
            <div
              key={`reel-${item.id}-${idx}`}
              className="inline-flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 rounded-lg bg-white/[0.08] border border-sky-200/20 shrink-0 shadow-[0_3px_0_rgba(5,22,54,0.45)]"
            >
              <span
                className={`relative w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isOrange
                    ? 'bg-gradient-to-br from-[#F97316] to-[#EA4B0E] border border-[#FBBF24]/60 shadow-[0_2px_0_#7C2D12]'
                    : 'bg-gradient-to-br from-[#2563EB] to-[#0B3C8C] border border-sky-300/50 shadow-[0_2px_0_#051636]'
                }`}
              >
                <span
                  aria-hidden="true"
                  style={{ animationDelay: `${(idx % 6) * 0.25}s` }}
                  className="icon-beacon-dot absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#FBBF24]"
                />
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" aria-hidden="true" />
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap tracking-wide">
                {lang === 'kn' ? item.labelKn : item.labelEn}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
