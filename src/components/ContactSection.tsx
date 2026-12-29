import {
  ExternalLink,
  MapPin,
  Phone,
} from 'lucide-react';
import {
  COPY,
  LANDLINE_TEL,
  Language,
  MOBILE_TEL,
  WEBSITE_DISPLAY,
  WEBSITE_URL,
  WHATSAPP_NUMBER,
} from '../data/servicesData';
import type { ClientProfile } from './ClientPortal';
import { SocialLinks, WhatsAppIcon } from './SocialLinks';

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
            {/* Left: Official Gundlupet Office Address & Details */}
            <div className="lg:col-span-7 space-y-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight leading-snug [text-wrap:balance]">
                  {t.contactHeading}
                </h2>
              </div>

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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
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
              </div>
            </div>

            {/* Right: Direct Call, WhatsApp & Social Links */}
            <div className="lg:col-span-5 space-y-4 lg:pt-1">
              <div className="text-xs font-bold text-slate-900">{t.phoneLabel}</div>
              <div className="space-y-2.5">
                <a
                  href={`tel:${MOBILE_TEL}`}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#0A1E3D] hover:bg-blue-950 text-white transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="text-sm font-bold text-white">
                    {lang === 'kn' ? 'ಈಗಲೇ ಕರೆ ಮಾಡಿ' : 'Call Now'}
                  </div>
                </a>

                <a
                  href={`tel:${LANDLINE_TEL}`}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#F3F6FA] border border-slate-200 hover:border-blue-800 transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-800 shrink-0">
                    <Phone className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {t.callOfficeLabel}
                  </div>
                </a>

                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <WhatsAppIcon className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-emerald-100">
                        {t.officialWaLabel}
                      </div>
                      <div className="text-sm font-bold text-white">
                        {lang === 'kn' ? 'WhatsApp ಸಂದೇಶ ಕಳುಹಿಸಿ' : 'Message on WhatsApp'}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-emerald-100 shrink-0" aria-hidden="true" />
                </a>
              </div>
              <p className="text-xs font-medium text-slate-600">{t.deskWhatsAppNote}</p>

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
