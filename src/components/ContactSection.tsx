import {
  ExternalLink,
  MapPin,
} from 'lucide-react';
import {
  COPY,
  Language,
} from '../data/servicesData';
import type { ClientProfile } from './ClientPortal';
import { SocialLinks } from './SocialLinks';

interface ContactSectionProps {
  lang: Language;
  selectedServiceId?: string;
  onSelectServiceId?: (id: string) => void;
  clientToken?: string | null;
  clientProfile?: ClientProfile | null;
  onOpenClientPortal?: (tab: 'login' | 'register') => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
}

export function ContactSection({ lang }: ContactSectionProps) {
  const t = COPY[lang];

  return (
    <section id="contact" className="py-8 sm:py-12 bg-digital-surface border-b border-slate-200 scroll-mt-16">
      <div className="w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 xl:px-12">
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-7 shadow-[0_1px_4px_rgba(11,60,140,0.07)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left: Official Gundlupet Office Address & Map */}
            <div className="lg:col-span-7 space-y-3.5 sm:space-y-4">
              <h2 className="text-lg sm:text-2xl font-bold text-slate-950 tracking-tight leading-snug [text-wrap:balance]">
                {t.contactHeading}
              </h2>

              <div className="rounded-xl bg-digital-card text-white p-4 sm:p-5 border-b-2 border-[#F97316] space-y-3.5 shadow-[0_8px_24px_rgba(7,34,87,0.22)]">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-md bg-white/10 text-[#FBBF24] flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#FBBF24]">
                      {lang === 'kn'
                        ? 'ಗುಂಡ್ಲುಪೇಟೆ ಅಧಿಕೃತ ಕಚೇರಿ · PIN 571111'
                        : 'Gundlupet Official Center · PIN 571111'}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-100 mt-1 leading-relaxed">
                      {t.centerAddress}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=Dhanya+Enterprises+Ooty+Mysore+Main+Road+Opposite+KSRTC+Bus+Stand+Gundlupet+571111"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#EA4B0E] hover:bg-[#C2410C] text-xs font-semibold text-white transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? 'Google Maps ನಲ್ಲಿ ಕಚೇರಿ ಸ್ಥಳ ನೋಡಿ'
                        : 'Open Location in Google Maps'}
                    </span>
                  </a>
                </div>
              </div>
            </div>

            {/* Right: Working Hours & Official Social Links */}
            <div className="lg:col-span-5 space-y-4 lg:pt-1 text-xs sm:text-sm">
              <div>
                <div className="font-bold text-slate-800">{t.timingsLabel}</div>
                <p className="text-slate-600 mt-1 leading-relaxed tabular-nums">
                  {t.centerTimings}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200">
                <div className="text-xs font-bold text-slate-800 mb-2.5">{t.socialLabel}</div>
                <SocialLinks variant="light" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
