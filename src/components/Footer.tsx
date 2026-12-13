import { Lock, Phone } from 'lucide-react';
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
}

export function Footer({ lang, onOpenAdmin }: FooterProps) {
  const t = COPY[lang];
  const year = new Date().getFullYear();

  const quickLinks = [
    { href: '#notices', label: lang === 'kn' ? 'ತುರ್ತು ಪ್ರಕಟಣೆಗಳು' : 'Live Notices' },
    { href: '#service-posters', label: lang === 'kn' ? 'ಸೇವಾ ಪೋಸ್ಟರ್‌ಗಳು' : 'Service Posters' },
    { href: '#services', label: t.navServices },
    { href: '#checklist', label: t.navChecklist },
    { href: '#banking', label: t.navBanking },
    { href: '#about', label: t.navAbout },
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
              <div className="text-xs sm:text-sm text-amber-300 font-semibold">
                {t.footerTagline}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed max-w-md mt-1.5">
                {t.centerAddress}
              </p>
            </div>

            <div className="text-xs font-mono text-slate-200 flex flex-wrap items-center gap-2 pt-1 tabular-nums">
              <a
                href={`tel:${MOBILE_TEL}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/15 hover:bg-white/20 text-white transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>{MOBILE_DISPLAY}</span>
              </a>
              <a
                href={`tel:${LANDLINE_TEL}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/15 hover:bg-white/20 text-white transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>{LANDLINE_DISPLAY}</span>
              </a>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold transition-colors"
              >
                <WhatsAppIcon className="w-3.5 h-3.5 text-white" />
                <span>WhatsApp · {MOBILE_DISPLAY}</span>
              </a>
            </div>
          </div>

          {/* Quick Navigation Column */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold text-white mb-3">
              {t.footerQuickLinks}
            </h3>
            <ul className="grid grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-2 text-xs text-slate-300">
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
              <h3 className="text-xs font-bold text-white mb-3">
                {t.footerConnect}
              </h3>
              <SocialLinks variant="dark" />
            </div>
            <div className="pt-2 border-t border-slate-700/60 text-xs text-slate-300 space-y-1">
              <div className="font-semibold text-white">{t.timingsLabel}</div>
              <p className="text-slate-300 leading-relaxed tabular-nums">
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
