import { useState } from 'react';
import { Clock, Globe, MapPin, Phone } from 'lucide-react';
import {
  COPY,
  LANDLINE_DISPLAY,
  LANDLINE_TEL,
  Language,
  MOBILE_DISPLAY,
  MOBILE_TEL,
  WEBSITE_DISPLAY,
  WEBSITE_URL,
  WHATSAPP_NUMBER,
} from '../data/servicesData';
import { CivicCrest } from './CivicCrest';
import { WhatsAppIcon } from './SocialLinks';

interface HeroSectionProps {
  lang: Language;
  onToggleLang: (next: Language) => void;
}

const GUNDLUPET_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Dhanya+Enterprises+Ooty+Mysore+Main+Road+Opposite+KSRTC+Bus+Stand+Gundlupet+571111';

export function HeroSection({ lang, onToggleLang }: HeroSectionProps) {
  const t = COPY[lang];
  const [bannerError, setBannerError] = useState(false);

  return (
    <section id="top" className="bg-gradient-to-b from-[#F4F7FB] via-white to-white border-b border-slate-200">
      {/* Official Citizen Jurisdiction Strip & Language Selector */}
      <div className="bg-[#0A1E3D] text-white border-b border-amber-400/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-amber-200 tracking-wide">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>{t.heroKicker}</span>
          </div>

          <div
            role="group"
            aria-label={lang === 'kn' ? 'ಭಾಷೆ ಆಯ್ಕೆ' : 'Language selector'}
            className="inline-flex items-center gap-0.5 p-0.5 bg-white/10 rounded-md border border-white/15"
          >
            <button
              type="button"
              onClick={() => onToggleLang('kn')}
              className={`px-2.5 py-0.5 text-[11px] font-semibold rounded whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                lang === 'kn'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              ಕನ್ನಡ
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={`px-2.5 py-0.5 text-[11px] font-semibold rounded whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                lang === 'en'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </div>

      {/* Main Official Split Hero */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-9 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-[11px] sm:text-xs font-semibold text-blue-900 tracking-wide mb-2">
              {t.heroSubTag}
            </p>
            <h1 className="text-2xl sm:text-[1.95rem] lg:text-[2.2rem] font-bold tracking-tight text-slate-950 mb-3 leading-[1.2] [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="text-sm sm:text-[15px] font-normal text-slate-600 mb-6 leading-relaxed max-w-xl">
              {t.heroSubtitle}
            </p>

            {/* Disciplined Official CTA Bar */}
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-[13px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md whitespace-nowrap shrink-0 transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                <span>{t.heroAction3} · {MOBILE_DISPLAY}</span>
              </a>
              <a
                href={`tel:${MOBILE_TEL}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-[13px] font-semibold text-white bg-[#0A1E3D] hover:bg-blue-950 rounded-md whitespace-nowrap shrink-0 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <span>{t.heroCallNow} · {MOBILE_DISPLAY}</span>
              </a>
              <a
                href="#services"
                className="px-3.5 py-2 text-xs sm:text-[13px] font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap shrink-0 transition-colors"
              >
                {t.heroAction1}
              </a>
            </div>
          </div>

          {/* Right Column: Official Gundlupet Citizen Facilitation Desk Card */}
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
              {/* Executive Navy Card Header */}
              <div className="bg-[#0A1E3D] text-white px-4 py-2.5 border-b border-amber-400/90 flex items-center justify-between gap-2">
                <div className="text-xs font-semibold tracking-tight truncate">
                  {t.deskTitle}
                </div>
                <div className="font-mono text-[11px] font-semibold text-amber-300 shrink-0 tabular-nums">
                  PIN 571111
                </div>
              </div>

              {/* Official Banner Image */}
              <div className="aspect-[16/9] bg-slate-50 border-b border-slate-200 overflow-hidden">
                {bannerError ? (
                  <div className="w-full h-full flex items-center justify-center gap-2.5 bg-slate-50 p-3">
                    <CivicCrest className="w-10 h-10 shrink-0" />
                    <span className="text-xs font-bold text-slate-900">
                      {t.deskTitle}
                    </span>
                  </div>
                ) : (
                  <img
                    src="/assets/aistudio/unnamed_51ec91dc.webp"
                    alt={t.deskTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="w-full h-full object-cover object-top"
                  />
                )}
              </div>

              {/* Structured Hairline Office Info */}
              <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3 bg-slate-50/70">
                <dl className="space-y-2.5 text-xs">
                  <div className="flex items-start gap-2 pb-2.5 border-b border-slate-200/80">
                    <MapPin className="w-3.5 h-3.5 text-[#0A1E3D] shrink-0 mt-0.5" aria-hidden="true" />
                    <dd className="space-y-0.5">
                      <div className="text-slate-900 font-semibold leading-snug">
                        {t.deskLocation}
                      </div>
                      <a
                        href={GUNDLUPET_MAPS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-900 hover:underline"
                      >
                        <span>
                          {lang === 'kn' ? 'Google Maps ನಲ್ಲಿ ಕಚೇರಿ ಸ್ಥಳ ನೋಡಿ →' : 'View location on Google Maps →'}
                        </span>
                      </a>
                    </dd>
                  </div>
                  <div className="flex items-start gap-2 pb-2.5 border-b border-slate-200/80">
                    <Clock className="w-3.5 h-3.5 text-[#0A1E3D] shrink-0 mt-0.5" aria-hidden="true" />
                    <dd className="text-slate-700 font-medium tabular-nums">{t.deskHoursVal}</dd>
                  </div>
                  <div className="flex items-start gap-2">
                    <Globe className="w-3.5 h-3.5 text-[#0A1E3D] shrink-0 mt-0.5" aria-hidden="true" />
                    <dd className="flex flex-col gap-0.5">
                      <a
                        href={WEBSITE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-950 font-mono text-[11px] font-semibold hover:underline"
                      >
                        {WEBSITE_DISPLAY}
                      </a>
                      <span className="text-[11px] text-slate-600">{t.deskWhatsAppNote}</span>
                    </dd>
                  </div>
                </dl>

                <div className="pt-2.5 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href={`tel:${LANDLINE_TEL}`}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-white border border-slate-200 hover:border-blue-900 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#0A1E3D] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-medium text-slate-500 leading-none">
                        {t.callOfficeLabel}
                      </div>
                      <div className="text-[11px] font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                        {LANDLINE_DISPLAY}
                      </div>
                    </div>
                  </a>
                  <a
                    href="#contact"
                    className="flex items-center justify-center px-3 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    {t.primaryCta}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Official Trust Strip */}
      <div className="bg-[#0A1E3D] text-slate-100 border-t border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 lg:divide-x divide-slate-700/60">
          <div className="lg:px-4 first:pl-0">
            <div className="text-lg sm:text-xl font-bold font-mono text-amber-400 tabular-nums">{t.kpi1}</div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-300 mt-0.5">{t.kpi1Sub}</div>
          </div>
          <div className="lg:px-4">
            <div className="text-lg sm:text-xl font-bold font-mono text-amber-400 tabular-nums">{t.kpi2}</div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-300 mt-0.5">{t.kpi2Sub}</div>
          </div>
          <div className="lg:px-4">
            <div className="text-lg sm:text-xl font-bold font-mono text-amber-400 tabular-nums">{t.kpi3}</div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-300 mt-0.5">{t.kpi3Sub}</div>
          </div>
          <div className="lg:px-4">
            <div className="text-lg sm:text-xl font-bold font-mono text-amber-400 tabular-nums">{t.kpi4}</div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-300 mt-0.5">{t.kpi4Sub}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
