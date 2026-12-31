import { useState } from 'react';
import { ArrowRight, Clock, Globe, MapPin, Phone } from 'lucide-react';
import {
  COPY,
  Language,
  MOBILE_TEL,
  WEBSITE_DISPLAY,
  WEBSITE_URL,
  WHATSAPP_NUMBER,
} from '../data/servicesData';
import { CivicCrest } from './CivicCrest';
import { HeroServiceMotionBg, HeroServiceReel } from './HeroServiceMotionBg';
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
    <section id="top" className="relative bg-[#071923] text-white overflow-hidden">
      {/* Official Citizen Jurisdiction Strip & Language Selector */}
      <div className="relative z-10 bg-[#071923] border-b border-cyan-300/15">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-1.5 sm:py-2 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] sm:text-xs font-medium text-sky-100 tracking-wide min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#F97316] shrink-0" aria-hidden="true" />
            <span className="truncate">{t.heroKicker}</span>
          </div>

          <div
            role="group"
            aria-label={lang === 'kn' ? 'ಭಾಷೆ ಆಯ್ಕೆ' : 'Language selector'}
            className="inline-flex items-center gap-0.5 p-0.5 bg-white/10 rounded-md border border-white/20 print:hidden"
          >
            <button
              type="button"
              onClick={() => onToggleLang('kn')}
              className={`px-2.5 py-0.5 text-[11px] font-semibold rounded whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                lang === 'kn'
                  ? 'bg-[#EA4B0E] text-white'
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
                  ? 'bg-[#EA4B0E] text-white'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </div>

      {/* Logo-Matched Royal Blue & Orange Digital Hero Band */}
      <div className="relative bg-digital-hero overflow-hidden">
        {/* Video-like Animated 3D Service Icons Moving Across Background */}
        <HeroServiceMotionBg />

        {/* Subtle geometric digital globe arcs echoing BrandLogo.tsx */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 400"
          fill="none"
          className="pointer-events-none absolute -right-24 -top-16 w-[440px] sm:w-[600px] h-auto opacity-25 print:hidden"
        >
          <circle cx="380" cy="180" r="190" stroke="#38BDF8" strokeWidth="1" strokeDasharray="6 6" />
          <circle cx="380" cy="180" r="135" stroke="#38BDF8" strokeWidth="1.2" opacity="0.7" />
          <ellipse cx="380" cy="180" rx="240" ry="70" transform="rotate(-18 380 180)" stroke="#F97316" strokeWidth="2" opacity="0.85" />
          <circle cx="170" cy="212" r="4" fill="#FBBF24" />
          <circle cx="496" cy="94" r="3.5" fill="#38BDF8" />
        </svg>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-[#DC2626] via-[#F97316] to-[#FBBF24]"
        />

        <div className="relative z-10 max-w-6xl mx-auto px-3.5 sm:px-6 py-7 sm:py-12 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch">
            {/* Left Column: Crisp Digital Display Headline & Primary Actions */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-[13px] font-semibold text-[#FBBF24] tracking-wide mb-2.5 sm:mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] shrink-0" aria-hidden="true" />
                <span>{t.heroSubTag}</span>
              </p>
              <h1 className="text-[1.45rem] sm:text-[2.1rem] lg:text-[2.5rem] font-bold tracking-tight text-white mb-3 sm:mb-4 leading-[1.26] [text-wrap:balance]">
                {t.heroTitle}
              </h1>
              <p className="text-[13px] sm:text-[15px] font-normal text-sky-50/95 mb-5 sm:mb-7 leading-relaxed max-w-xl">
                {t.heroSubtitle}
              </p>

              {/* Top-Only WhatsApp & Call Now CTAs (phone numbers hidden on buttons) */}
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 print:hidden">
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4.5 py-2.5 text-xs sm:text-[13px] font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-md whitespace-nowrap transition-colors shadow-[0_2px_10px_rgba(16,185,129,0.28)]"
                >
                  <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                  <span>{t.heroAction3}</span>
                </a>
                <a
                  href={`tel:${MOBILE_TEL}`}
                  className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4.5 py-2.5 text-xs sm:text-[13px] font-semibold text-white bg-[#EA4B0E] hover:bg-[#C2410C] rounded-md whitespace-nowrap transition-colors shadow-[0_2px_12px_rgba(234,75,14,0.38)]"
                >
                  <Phone className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
                  <span>{t.heroCallNow}</span>
                </a>
                <a
                  href="#services"
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-[13px] font-semibold text-white bg-white/10 hover:bg-white/20 border border-sky-200/35 rounded-md whitespace-nowrap transition-colors backdrop-blur-sm"
                >
                  <span>{t.heroAction1}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Right Column: Elevated Digital Office Facilitation Desk Card */}
            <div className="lg:col-span-5 flex">
              <div className="w-full rounded-xl border border-white/25 bg-white text-slate-900 overflow-hidden flex flex-col justify-between shadow-[0_20px_50px_rgba(7,34,87,0.45)]">
                {/* Logo-matched Royal Blue Header + Orange Accent */}
                <div className="bg-[#0B3C8C] text-white px-4 py-3 border-b-2 border-[#F97316] flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold tracking-tight truncate">
                    {t.deskTitle}
                  </div>
                  <div className="font-mono text-[11px] font-semibold text-[#FBBF24] shrink-0 tabular-nums">
                    PIN 571111
                  </div>
                </div>

                {/* Official Banner Image */}
                <div className="aspect-[16/9] bg-slate-100 border-b border-slate-200 overflow-hidden">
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
                <div className="p-4 flex-1 flex flex-col justify-between bg-white">
                  <dl className="space-y-2.5 text-xs">
                    <div className="flex items-start gap-2.5 pb-2.5 border-b border-slate-200/80">
                      <MapPin className="w-4 h-4 text-[#0B3C8C] shrink-0 mt-0.5" aria-hidden="true" />
                      <dd className="space-y-0.5">
                        <div className="text-slate-900 font-semibold leading-snug">
                          {t.deskLocation}
                        </div>
                        <a
                          href={GUNDLUPET_MAPS_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EA4B0E] hover:underline print:hidden"
                        >
                          <span>
                            {lang === 'kn' ? 'Google Maps ನಲ್ಲಿ ಕಚೇರಿ ಸ್ಥಳ ನೋಡಿ →' : 'View location on Google Maps →'}
                          </span>
                        </a>
                      </dd>
                    </div>
                    <div className="flex items-start gap-2.5 pb-2.5 border-b border-slate-200/80">
                      <Clock className="w-4 h-4 text-[#0B3C8C] shrink-0 mt-0.5" aria-hidden="true" />
                      <dd className="text-slate-700 font-medium tabular-nums leading-snug">{t.deskHoursVal}</dd>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Globe className="w-4 h-4 text-[#0B3C8C] shrink-0 mt-0.5" aria-hidden="true" />
                      <dd className="flex flex-col gap-0.5">
                        <a
                          href={WEBSITE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#0B3C8C] font-mono text-[11px] font-semibold hover:underline"
                        >
                          {WEBSITE_DISPLAY}
                        </a>
                        <span className="text-[11px] text-slate-600">{t.deskWhatsAppNote}</span>
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Continuous Video-Like Moving Service Icons Reel */}
        <HeroServiceReel lang={lang} />
      </div>

      {/* Full-Width 4-Column Trust Metrics Strip */}
      <div className="bg-[#071923] text-slate-100 border-t border-cyan-300/15">
        <div className="max-w-6xl mx-auto px-0 sm:px-6 grid grid-cols-2 lg:grid-cols-4 lg:py-4 lg:divide-x divide-white/15">
          <div className="px-4 py-3.5 sm:py-4 lg:py-1 lg:first:pl-0 border-r border-b border-white/10 lg:border-0">
            <div className="text-base sm:text-xl font-bold text-[#FBBF24] tabular-nums">{t.kpi1}</div>
            <div className="text-[11px] sm:text-xs font-medium text-sky-100/90 mt-0.5 leading-snug">{t.kpi1Sub}</div>
          </div>
          <div className="px-4 py-3.5 sm:py-4 lg:py-1 border-b border-white/10 lg:border-0">
            <div className="text-base sm:text-xl font-bold text-[#FBBF24] tabular-nums">{t.kpi2}</div>
            <div className="text-[11px] sm:text-xs font-medium text-sky-100/90 mt-0.5 leading-snug">{t.kpi2Sub}</div>
          </div>
          <div className="px-4 py-3.5 sm:py-4 lg:py-1 border-r border-white/10 lg:border-0">
            <div className="text-base sm:text-xl font-bold text-[#FBBF24] tabular-nums">{t.kpi3}</div>
            <div className="text-[11px] sm:text-xs font-medium text-sky-100/90 mt-0.5 leading-snug">{t.kpi3Sub}</div>
          </div>
          <div className="px-4 py-3.5 sm:py-4 lg:py-1">
            <div className="text-base sm:text-xl font-bold text-[#FBBF24] tabular-nums">{t.kpi4}</div>
            <div className="text-[11px] sm:text-xs font-medium text-sky-100/90 mt-0.5 leading-snug">{t.kpi4Sub}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
