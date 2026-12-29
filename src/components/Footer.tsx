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
import { SocialLinks, WhatsAppIcon } from './SocialLinks';

interface FooterProps {
  lang: Language;
  onOpenAdmin?: () => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
  onJumpSection?: (href: string) => void;
}

export function Footer({
  lang,
  onOpenAdmin,
  onOpenPrivacy,
  onOpenTerms,
  onJumpSection,
}: FooterProps) {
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
    <footer className="bg-[#0A1E3D] text-slate-300 border-t border-amber-400/90">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-6 border-b border-slate-700/60 items-start">
          {/* Official Brand Column */}
          <div className="md:col-span-5 space-y-3">
            <div className="inline-block bg-white rounded-lg px-3 py-1.5">
              <BrandLogo className="h-9 sm:h-10 w-auto" />
            </div>

            <div>
              <div className="text-sm sm:text-base font-bold text-white tracking-tight">
                {t.brandName}
              </div>
              <div className="text-[11px] sm:text-xs text-amber-300 font-semibold mt-0.5">
                {t.footerTagline}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed max-w-md mt-1">
                {t.centerAddress}
              </p>
              <a
                href="https://www.google.com/maps/search/?api=1&query=Dhanya+Enterprises+Ooty+Mysore+Main+Road+Opposite+KSRTC+Bus+Stand+Gundlupet+571111"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:underline mt-1"
              >
                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'kn' ? 'ಗುಂಡ್ಲುಪೇಟೆ ಕಚೇರಿ — Google Maps ದಿಕ್ಕು' : 'Gundlupet Location — Google Maps'}
                </span>
              </a>
            </div>

            <div className="text-[11px] font-mono text-slate-200 flex flex-wrap items-center gap-2 pt-0.5 tabular-nums">
              <a
                href={`tel:${MOBILE_TEL}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold transition-colors"
              >
                <Phone className="w-3 h-3 text-slate-950" aria-hidden="true" />
                <span>
                  {lang === 'kn' ? 'ಕರೆ ಮಾಡಿ' : 'Call'} · {MOBILE_DISPLAY}
                </span>
              </a>
              <a
                href={`tel:${LANDLINE_TEL}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 border border-white/15 hover:bg-white/20 text-white font-semibold transition-colors"
              >
                <Phone className="w-3 h-3 text-amber-300" aria-hidden="true" />
                <span>{LANDLINE_DISPLAY}</span>
              </a>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white font-semibold transition-colors"
              >
                <WhatsAppIcon className="w-3 h-3 text-white" />
                <span>WhatsApp · {MOBILE_DISPLAY}</span>
              </a>
            </div>
          </div>

          {/* Quick Navigation Column */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold text-white mb-2.5">
              {t.footerQuickLinks}
            </h3>
            <ul className="grid grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-1.5 text-xs text-slate-300">
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => {
                      if (onJumpSection && ['#notices', '#service-posters', '#services', '#checklist', '#banking'].includes(item.href)) {
                        e.preventDefault();
                        onJumpSection(item.href);
                      }
                    }}
                    className="hover:text-amber-300 transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Official Social Media & Hours Column */}
          <div className="md:col-span-4 space-y-3.5">
            <div>
              <h3 className="text-xs font-bold text-white mb-2.5">
                {t.footerConnect}
              </h3>
              <SocialLinks variant="dark" />
            </div>
            <div className="pt-2.5 border-t border-slate-700/60 text-xs text-slate-300 space-y-0.5">
              <div className="font-semibold text-white">{t.timingsLabel}</div>
              <p className="text-slate-300 leading-relaxed tabular-nums">
                {t.deskHoursVal}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-[11px] text-slate-400">
          <div>
            &copy; {year} {t.footerRights}
          </div>
          <div className="flex flex-wrap items-center gap-3.5">
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-slate-300 hover:text-amber-300 font-medium cursor-pointer transition-colors"
              >
                {lang === 'kn' ? 'ಗೌಪ್ಯತಾ ನೀತಿ' : 'Privacy Policy'}
              </button>
            )}
            {onOpenTerms && (
              <button
                type="button"
                onClick={onOpenTerms}
                className="text-slate-300 hover:text-amber-300 font-medium cursor-pointer transition-colors"
              >
                {lang === 'kn' ? 'ನಿಯಮಗಳು & ಷರತ್ತುಗಳು' : 'Terms & Conditions'}
              </button>
            )}
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1 text-slate-300 hover:text-amber-300 font-medium cursor-pointer transition-colors"
              >
                <Lock className="w-3 h-3 text-amber-300" aria-hidden="true" />
                <span>
                  {lang === 'kn' ? 'ಕಚೇರಿ ಪೋರ್ಟಲ್' : 'Owner Portal'}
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
