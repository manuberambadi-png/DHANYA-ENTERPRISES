import { useState } from 'react';
import { Clock, ExternalLink, Globe, MapPin, Phone } from 'lucide-react';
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
import { PWAInstallButton } from './PWAInstallButton';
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
    <section id="top" className="bg-gradient-to-b from-[#EAF0F8] via-white to-white border-b border-slate-200">
      {/* Official Citizen Jurisdiction Strip & Language Selector */}
      <div className="bg-[#0A1E3D] text-white border-b-2 border-amber-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-amber-300 tracking-wide">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>{t.heroKicker}</span>
          </div>

          <div
            role="group"
            aria-label={lang === 'kn' ? 'ಭಾಷೆ ಆಯ್ಕೆ' : 'Language selector'}
            className="inline-flex items-center gap-1 p-0.5 bg-white/10 rounded-lg border border-white/15"
          >
            <button
              type="button"
              onClick={() => onToggleLang('kn')}
              className={`px-3 py-1 text-xs font-extrabold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
              className={`px-3 py-1 text-xs font-extrabold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs sm:text-sm font-extrabold text-blue-900 mb-3">
              {t.heroSubTag}
            </p>
            <h1 className="text-3xl sm:text-[2.65rem] lg:text-[3.05rem] font-extrabold tracking-tight text-slate-950 mb-5 leading-[1.16] [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="text-base sm:text-lg font-semibold text-slate-800 mb-6 leading-relaxed max-w-2xl">
              {t.heroSubtitle}
            </p>

            {/* Clean Architectural Gundlupet Office Highlight Strip */}
            <div className="mb-7 rounded-xl bg-white border border-slate-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 max-w-2xl">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0A1E3D] text-amber-300 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-950">
                    {lang === 'kn'
                      ? 'ಗುಂಡ್ಲುಪೇಟೆ ಅಧಿಕೃತ ಕಚೇರಿ · PIN 571111'
                      : 'Gundlupet Official Center · PIN 571111'}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-700 mt-0.5 leading-snug">
                    {lang === 'kn'
                      ? 'ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ಊಟಿ–ಮೈಸೂರು ಮುಖ್ಯ ರಸ್ತೆ'
                      : 'Opposite KSRTC Bus Stand, Ooty–Mysore Main Road'}
                  </p>
                </div>
              </div>
              <a
                href={GUNDLUPET_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F3F6FA] hover:bg-slate-200 border border-slate-300 text-xs font-extrabold text-[#0A1E3D] whitespace-nowrap shrink-0 self-start sm:self-center transition-colors"
              >
                <span>{lang === 'kn' ? 'Google Maps ದಿಕ್ಕು' : 'Get Directions'}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            {/* Disciplined Official 3-Button CTA Bar */}
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm sm:text-base font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              >
                <WhatsAppIcon className="w-5 h-5 text-white shrink-0" />
                <span>{t.heroAction3} · {MOBILE_DISPLAY}</span>
              </a>
              <a
                href={`tel:${MOBILE_TEL}`}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm sm:text-base font-extrabold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              >
                <Phone className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <span>{t.heroCallNow} · {MOBILE_DISPLAY}</span>
              </a>
              <a
                href="#services"
                className="px-5 py-3.5 text-sm sm:text-base font-extrabold text-slate-950 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              >
                {t.heroAction1}
              </a>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <PWAInstallButton lang={lang} variant="hero" />
              <span className="text-xs font-semibold text-slate-600">
                {lang === 'kn'
                  ? 'Android ಮತ್ತು iPhone ನಲ್ಲಿ ನೇರವಾಗಿ ಆ್ಯಪ್ ತರಹ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ'
                  : 'Install on Android & iPhone home screen'}
              </span>
            </div>
          </div>

          {/* Right Column: Official Gundlupet Citizen Facilitation Desk Card */}
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-2xl border border-slate-300 bg-white overflow-hidden flex flex-col justify-between">
              {/* Executive Navy Card Header */}
              <div className="bg-[#0A1E3D] text-white px-5 py-3 border-b-2 border-amber-400 flex items-center justify-between gap-3">
                <div className="text-xs sm:text-sm font-extrabold tracking-tight truncate">
                  {t.deskTitle}
                </div>
                <div className="font-mono text-xs font-extrabold text-amber-300 shrink-0 tabular-nums">
                  PIN 571111
                </div>
              </div>

              {/* Official Banner Image */}
              <div className="aspect-[16/9] bg-[#F3F6FA] border-b border-slate-200 overflow-hidden">
                {bannerError ? (
                  <div className="w-full h-full flex items-center justify-center gap-3 bg-slate-50 p-4">
                    <CivicCrest className="w-12 h-12 shrink-0" />
                    <span className="text-sm font-extrabold text-slate-950">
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
              <div className="p-5 flex-1 flex flex-col justify-between gap-4 bg-[#F3F6FA]">
                <dl className="space-y-3 text-xs sm:text-sm">
                  <div className="flex items-start gap-2.5 pb-3 border-b border-slate-200">
                    <MapPin className="w-4 h-4 text-[#0A1E3D] shrink-0 mt-0.5" aria-hidden="true" />
                    <dd className="space-y-1">
                      <div className="text-slate-950 font-bold leading-snug">
                        {t.deskLocation}
                      </div>
                      <a
                        href={GUNDLUPET_MAPS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-blue-900 hover:underline"
                      >
                        <span>
                          {lang === 'kn' ? 'Google Maps ನಲ್ಲಿ ಕಚೇರಿ ಸ್ಥಳ ನೋಡಿ →' : 'View Gundlupet Location on Google Maps →'}
                        </span>
                      </a>
                    </dd>
                  </div>
                  <div className="flex items-start gap-2.5 pb-3 border-b border-slate-200">
                    <Clock className="w-4 h-4 text-[#0A1E3D] shrink-0 mt-0.5" aria-hidden="true" />
                    <dd className="text-slate-800 font-semibold tabular-nums">{t.deskHoursVal}</dd>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Globe className="w-4 h-4 text-[#0A1E3D] shrink-0 mt-0.5" aria-hidden="true" />
                    <dd className="flex flex-col gap-0.5">
                      <a
                        href={WEBSITE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-950 font-mono text-xs font-extrabold hover:underline"
                      >
                        {WEBSITE_DISPLAY}
                      </a>
                      <span className="text-xs font-semibold text-slate-700">{t.deskWhatsAppNote}</span>
                    </dd>
                  </div>
                </dl>

                <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href={`tel:${LANDLINE_TEL}`}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 hover:border-blue-900 transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#0A1E3D] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-600 leading-none">
                        {t.callOfficeLabel}
                      </div>
                      <div className="text-xs font-mono font-extrabold text-slate-950 tabular-nums mt-0.5">
                        {LANDLINE_DISPLAY}
                      </div>
                    </div>
                  </a>
                  <a
                    href="#contact"
                    className="flex items-center justify-center px-3.5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold whitespace-nowrap transition-colors"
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 divide-y sm:divide-y-0 lg:divide-x divide-slate-700/70">
          <div className="pt-4 sm:pt-0 lg:px-4 first:pl-0 first:pt-0">
            <div className="text-2xl sm:text-[1.7rem] font-extrabold font-mono text-amber-400">{t.kpi1}</div>
            <div className="text-xs sm:text-sm font-bold text-slate-100 mt-1">{t.kpi1Sub}</div>
          </div>
          <div className="pt-4 sm:pt-0 lg:px-4">
            <div className="text-2xl sm:text-[1.7rem] font-extrabold font-mono text-amber-400">{t.kpi2}</div>
            <div className="text-xs sm:text-sm font-bold text-slate-100 mt-1">{t.kpi2Sub}</div>
          </div>
          <div className="pt-4 sm:pt-0 lg:px-4">
            <div className="text-2xl sm:text-[1.7rem] font-extrabold font-mono text-amber-400">{t.kpi3}</div>
            <div className="text-xs sm:text-sm font-bold text-slate-100 mt-1">{t.kpi3Sub}</div>
          </div>
          <div className="pt-4 sm:pt-0 lg:px-4">
            <div className="text-2xl sm:text-[1.7rem] font-extrabold font-mono text-amber-400">{t.kpi4}</div>
            <div className="text-xs sm:text-sm font-bold text-slate-100 mt-1">{t.kpi4Sub}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
