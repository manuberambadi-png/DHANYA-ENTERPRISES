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

export function HeroSection({ lang, onToggleLang }: HeroSectionProps) {
  const t = COPY[lang];
  const [bannerError, setBannerError] = useState(false);

  return (
    <section id="top" className="bg-gradient-to-b from-[#EAF0F8] via-white to-white border-b border-slate-200">
      {/* Official Citizen Center Bar & Language Selector */}
      <div className="bg-[#0A1E3D] text-white border-b-2 border-amber-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-amber-300 tracking-wide">
            {t.heroKicker}
          </p>

          <div
            role="group"
            aria-label={lang === 'kn' ? 'ಭಾಷೆ ಆಯ್ಕೆ' : 'Language selector'}
            className="inline-flex items-center gap-1 p-0.5 bg-white/10 rounded-lg border border-white/15"
          >
            <button
              type="button"
              onClick={() => onToggleLang('kn')}
              className={`px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
              className={`px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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

      {/* Main Split Hero */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold text-blue-900 mb-3">
              {t.heroSubTag}
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-950 mb-5 leading-tight [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 mb-8 leading-relaxed max-w-2xl">
              {t.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3.5">
              <a
                href="#services"
                className="px-6 py-3.5 text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              >
                {t.heroAction1}
              </a>
              <a
                href="#checklist"
                className="px-5 py-3.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              >
                {t.heroAction2}
              </a>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4 text-emerald-700" />
                <span>{t.heroAction3}</span>
              </a>
            </div>
          </div>

          {/* Right Column: Official Banner & Gundlupet Desk Card */}
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-2xl border border-slate-300 bg-[#F3F6FA] p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="rounded-xl overflow-hidden aspect-[16/9] bg-white border border-slate-200">
                {bannerError ? (
                  <div className="w-full h-full flex items-center justify-center gap-3 bg-slate-50 p-4">
                    <CivicCrest className="w-12 h-12 shrink-0" />
                    <span className="text-sm font-bold text-slate-900">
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

              <dl className="px-1 space-y-2.5 text-xs sm:text-sm">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
                  <dd className="text-slate-800 font-medium leading-snug">{t.deskLocation}</dd>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
                  <dd className="text-slate-700 tabular-nums">{t.deskHoursVal}</dd>
                </div>
                <div className="flex items-start gap-2.5">
                  <Globe className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
                  <dd className="flex flex-col gap-0.5">
                    <a
                      href={WEBSITE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-900 font-mono text-xs font-semibold hover:underline"
                    >
                      {WEBSITE_DISPLAY}
                    </a>
                    <span className="text-xs text-slate-600">{t.deskWhatsAppNote}</span>
                  </dd>
                </div>
              </dl>

              <div className="px-1 pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <a
                  href={`tel:${MOBILE_TEL}`}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:border-blue-800 transition-colors"
                >
                  <Phone className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-slate-500 leading-none">
                      {t.callMobileLabel}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                      {MOBILE_DISPLAY}
                    </div>
                  </div>
                </a>
                <a
                  href={`tel:${LANDLINE_TEL}`}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:border-blue-800 transition-colors"
                >
                  <Phone className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-slate-500 leading-none">
                      {t.callOfficeLabel}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                      {LANDLINE_DISPLAY}
                    </div>
                  </div>
                </a>
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
                >
                  <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-emerald-100 leading-none">
                      WhatsApp
                    </div>
                    <div className="text-xs font-mono font-bold text-white tabular-nums mt-0.5">
                      {MOBILE_DISPLAY}
                    </div>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Trust Strip */}
      <div className="bg-[#0A1E3D] text-slate-200 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 divide-y sm:divide-y-0 lg:divide-x divide-slate-700/70">
          <div className="pt-4 sm:pt-0 lg:px-4 first:pl-0 first:pt-0">
            <div className="text-2xl font-bold font-mono text-amber-400">{t.kpi1}</div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">{t.kpi1Sub}</div>
          </div>
          <div className="pt-4 sm:pt-0 lg:px-4">
            <div className="text-2xl font-bold font-mono text-amber-400">{t.kpi2}</div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">{t.kpi2Sub}</div>
          </div>
          <div className="pt-4 sm:pt-0 lg:px-4">
            <div className="text-2xl font-bold font-mono text-amber-400">{t.kpi3}</div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">{t.kpi3Sub}</div>
          </div>
          <div className="pt-4 sm:pt-0 lg:px-4">
            <div className="text-2xl font-bold font-mono text-amber-400">{t.kpi4}</div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">{t.kpi4Sub}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
