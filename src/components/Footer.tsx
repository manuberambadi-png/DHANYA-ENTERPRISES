import { useState } from 'react';
import { Phone } from 'lucide-react';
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
import { SocialLinks, WhatsAppIcon } from './SocialLinks';

interface FooterProps {
  lang: Language;
}

export function Footer({ lang }: FooterProps) {
  const t = COPY[lang];
  const year = new Date().getFullYear();
  const [logoError, setLogoError] = useState(false);

  return (
    <footer className="bg-[#0A1E3D] text-slate-300 border-t-2 border-amber-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-slate-700/70">
          {/* Official Brand Column */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="bg-white rounded-lg px-2 py-1 shrink-0">
                {logoError ? (
                  <CivicCrest className="w-10 h-10" />
                ) : (
                  <img
                    src="/assets/aistudio/logo20kb_67d02b29.jpeg"
                    alt={t.brandName}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoError(true)}
                    className="h-9 w-auto object-contain"
                  />
                )}
              </div>
              <div>
                <div className="text-base font-bold text-white">
                  {t.brandName}
                </div>
                <div className="text-xs text-amber-300 font-medium">
                  {t.footerTagline}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed max-w-md pt-1">
              {t.centerAddress}
            </p>
            <div className="text-xs font-mono text-slate-200 flex flex-wrap items-center gap-2 pt-2 tabular-nums">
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
              <a
                href={WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/15 text-slate-200 transition-colors"
              >
                {WEBSITE_DISPLAY}
              </a>
            </div>
          </div>

          {/* Quick Navigation Column */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold text-white mb-3">
              {t.footerQuickLinks}
            </h3>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>
                <a href="#services" className="hover:text-amber-300 transition-colors">
                  {t.navServices}
                </a>
              </li>
              <li>
                <a href="#checklist" className="hover:text-amber-300 transition-colors">
                  {t.navChecklist}
                </a>
              </li>
              <li>
                <a href="#banking" className="hover:text-amber-300 transition-colors">
                  {t.navBanking}
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-amber-300 transition-colors">
                  {t.navAbout}
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-amber-300 transition-colors">
                  {t.navContact}
                </a>
              </li>
            </ul>
          </div>

          {/* Official Social Media Column */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-bold text-white mb-3">
              {t.footerConnect}
            </h3>
            <SocialLinks variant="dark" />
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            &copy; {year} {t.footerRights}
          </div>
        </div>
      </div>
    </footer>
  );
}
