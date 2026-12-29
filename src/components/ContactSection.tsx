import {
  ExternalLink,
  MapPin,
} from 'lucide-react';
import {
  COPY,
  Language,
  WEBSITE_DISPLAY,
  WEBSITE_URL,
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
    <section id="contact" className="py-10 sm:py-12 bg-[#F7F9FC] border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left: Official Gundlupet Office Address & Map */}
            <div className="lg:col-span-7 space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight leading-snug [text-wrap:balance]">
                {t.contactHeading}
              </h2>

              <div className="rounded-lg bg-[#0A1E3D] text-white p-4 sm:p-5 border-b-2 border-amber-400 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-md bg-white/10 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-amber-300">
                      {lang === 'kn'
                        ? 'ಗುಂಡ್ಲುಪೇಟೆ ಅಧಿಕೃತ ಕಚೇರಿ · PIN 571111'
                        : 'Gundlupet Official Center · PIN 571111'}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-100 mt-1 leading-relaxed">
                      {t.centerAddress}
                    </p>
                  </div>
                </div>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Dhanya+Enterprises+Ooty+Mysore+Main+Road+Opposite+KSRTC+Bus+Stand+Gundlupet+571111"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-xs font-semibold text-slate-950 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-950" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? 'Google Maps ನಲ್ಲಿ ಕಚೇರಿ ಸ್ಥಳ ನೋಡಿ'
                      : 'Open Location in Google Maps'}
                  </span>
                </a>
              </div>
            </div>

            {/* Right: Email, Website, Timings & Social Links (Call/WhatsApp live only at top) */}
            <div className="lg:col-span-5 space-y-4 lg:pt-1 text-xs sm:text-sm">
              <div>
                <div className="font-bold text-slate-800">{t.emailLabel}</div>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <a
                    href="mailto:dhanyaenterpris@gmail.com"
                    className="text-blue-800 underline"
                  >
                    dhanyaenterpris@gmail.com
                  </a>
                  <span className="text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <a
                    href={WEBSITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium text-slate-700 hover:text-blue-900"
                  >
                    {WEBSITE_DISPLAY}
                  </a>
                </p>
              </div>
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
