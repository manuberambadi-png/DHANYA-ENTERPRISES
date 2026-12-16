import { Lock, MapPin, Phone } from 'lucide-react';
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
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { SocialLinks, WhatsAppIcon } from './SocialLinks';

interface FooterProps {
  lang: Language;
  onOpenAdmin?: () => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
}

export function Footer({ lang, onOpenAdmin, onOpenPrivacy, onOpenTerms }: FooterProps) {
  const t = COPY[lang];
  const year = new Date().getFullYear();

  const quickLinks = [
    { href: '#notices', label: lang === 'kn' ? 'ತುರ್ತು ಪ್ರಕಟಣೆಗಳು' : 'Live Notices' },
    { href: '#service-posters', label: lang === 'kn' ? 'ಸೇವಾ ಪೋಸ್ಟರ್‌ಗಳು' : 'Service Posters' },
    { href: '#services', label: t.navServices },
    { href: '#checklist', label: t.navChecklist },
    { href: '#banking', label: t.navBanking },
    { href: '#about', label: t.navAbout },
    { href: '#reviews', label: lang === 'kn' ? 'ಗ್ರಾಹಕರ ಅಭಿಪ್ರಾಯಗಳು' : 'Customer Reviews' },
    { href: '#contact', label: t.navContact },
  ];

  return (
    <footer className="bg-[#0A1E3D] text-slate-300 border-t-2 border-amber-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-700/70 items-start">
          {/* Official Brand Column */}
          <div className="md:col-span-5 space-y-3.5">
            <div className="inline-block bg-white rounded-xl px-3.5 py-2">
              <BrandLogo className="h-12 sm:h-14 w-auto" />
            </div>

            <div>
              <div className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                {t.brandName}
              </div>
              <div className="text-xs sm:text-sm text-amber-300 font-bold mt-1">
                {t.footerTagline}
              </div>
              <p className="text-xs sm:text-[13px] font-semibold text-slate-100 leading-relaxed max-w-md mt-1.5">
                {t.centerAddress}
              </p>
              <a
                href="https://www.google.com/maps/search/?api=1&query=Dhanya+Enterprises+Ooty+Mysore+Main+Road+Opposite+KSRTC+Bus+Stand+Gundlupet+571111"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300 hover:underline mt-1.5"
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'kn' ? 'ಗುಂಡ್ಲುಪೇಟೆ ಕಚೇರಿ — Google Maps ದಿಕ್ಕು' : 'Gundlupet Location — Google Maps'}
                </span>
              </a>
            </div>

            <div className="text-xs font-mono text-slate-200 flex flex-wrap items-center gap-2 pt-1 tabular-nums">
              <a
                href={`tel:${MOBILE_TEL}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-slate-950" aria-hidden="true" />
                <span>
                  {lang === 'kn' ? 'ಈಗಲೇ ಕರೆ ಮಾಡಿ' : 'Call Now'} · {MOBILE_DISPLAY}
                </span>
              </a>
              <a
                href={`tel:${LANDLINE_TEL}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/10 border border-white/15 hover:bg-white/20 text-white font-bold transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>{LANDLINE_DISPLAY}</span>
              </a>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold transition-colors"
              >
                <WhatsAppIcon className="w-3.5 h-3.5 text-white" />
                <span>WhatsApp · {MOBILE_DISPLAY}</span>
              </a>
              <PWAInstallButton lang={lang} variant="footer" />
            </div>
          </div>

          {/* Quick Navigation Column */}
          <div className="md:col-span-3">
            <h3 className="text-xs sm:text-sm font-extrabold text-white mb-3">
              {t.footerQuickLinks}
            </h3>
            <ul className="grid grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-2 text-xs sm:text-[13px] font-semibold text-slate-200">
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="hover:text-amber-300 transition-colors">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Official Social Media & Hours Column */}
          <div className="md:col-span-4 space-y-4">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-white mb-3">
                {t.footerConnect}
              </h3>
              <SocialLinks variant="dark" />
            </div>
            <div className="pt-2 border-t border-slate-700/60 text-xs sm:text-[13px] text-slate-200 space-y-1">
              <div className="font-extrabold text-white">{t.timingsLabel}</div>
              <p className="font-medium text-slate-200 leading-relaxed tabular-nums">
                {t.deskHoursVal}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            &copy; {year} {t.footerRights}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-slate-200 hover:text-amber-300 font-semibold cursor-pointer transition-colors"
              >
                {lang === 'kn' ? 'ಗೌಪ್ಯತಾ ನೀತಿ (Privacy Policy)' : 'Privacy Policy'}
              </button>
            )}
            {onOpenTerms && (
              <button
                type="button"
                onClick={onOpenTerms}
                className="text-slate-200 hover:text-amber-300 font-semibold cursor-pointer transition-colors"
              >
                {lang === 'kn' ? 'ನಿಯಮಗಳು ಮತ್ತು ಷರತ್ತುಗಳು (Terms)' : 'Terms & Conditions'}
              </button>
            )}
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-amber-300 font-medium cursor-pointer transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>
                  {lang === 'kn' ? 'ಕಚೇರಿ ದಾಖಲೆ ಪೋರ್ಟಲ್' : 'Owner Document Portal'}
                </span>
              </button>
            )}
            <a
              href={WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-300 hover:text-amber-300 font-medium transition-colors"
            >
              {WEBSITE_DISPLAY}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
