import { useState } from 'react';
import { Check, Copy, Headphones, Mail, ShieldCheck } from 'lucide-react';
import { Language, OFFICIAL_EMAILS, OfficialEmailItem } from '../data/servicesData';

interface OfficialEmailsSectionProps {
  lang: Language;
}

const DEPT_EMAIL_META: Record<
  Exclude<OfficialEmailItem['id'], 'info' | 'support'>,
  { deptCode: string; deptKn: string; deptEn: string; purposeKn: string; purposeEn: string }
> = {
  accounts: {
    deptCode: 'DEPT-04',
    deptKn: 'ಬ್ಯಾಂಕಿಂಗ್ & ಹಣಕಾಸು ವಿಭಾಗ',
    deptEn: 'Banking & Accounts Department',
    purposeKn: 'ಬ್ಯಾಂಕಿಂಗ್ ಸೇವೆಗಳು, ಪಾವತಿ ರಸೀದಿಗಳು, ಬಿಲ್ಲಿಂಗ್ ಮತ್ತು ಖಾತೆ ವಿಚಾರಗಳು',
    purposeEn: 'Banking services, payment receipts, billing, and accounts inquiries',
  },
  insurance: {
    deptCode: 'DEPT-03',
    deptKn: 'ವಿಮಾ ಸೇವಾ ವಿಭಾಗ',
    deptEn: 'Insurance Department',
    purposeKn: 'ವಾಹನ, ಆರೋಗ್ಯ ಮತ್ತು ಸಾಮಾನ್ಯ ವಿಮಾ ಪಾಲಿಸಿ ಹಾಗೂ ನವೀಕರಣ ಸಹಾಯ',
    purposeEn: 'Vehicle, health, and general insurance policies, quotes, and renewals',
  },
  travels: {
    deptCode: 'DEPT-02',
    deptKn: 'ಟ್ರಾವೆಲ್ಸ್ ಟಿಕೆಟ್ ಬುಕಿಂಗ್ ವಿಭಾಗ',
    deptEn: 'Travels Booking Department',
    purposeKn: 'ರೈಲು, ವಿಮಾನ, ಬಸ್ ಟಿಕೆಟ್, ಹೋಟೆಲ್, ಕ್ಯಾಬ್ ಬುಕಿಂಗ್ ಮತ್ತು ವೀಸಾ ಸೇವೆಗಳು',
    purposeEn: 'Train, flight, bus tickets, hotel rooms, cab booking, and visa services',
  },
};

export function OfficialEmailsSection({ lang }: OfficialEmailsSectionProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const mainMail = OFFICIAL_EMAILS.find((e) => e.id === 'info')!;
  const supportMail = OFFICIAL_EMAILS.find((e) => e.id === 'support')!;
  const departmentMails = OFFICIAL_EMAILS.filter(
    (e): e is OfficialEmailItem & { id: 'accounts' | 'insurance' | 'travels' } =>
      e.id !== 'info' && e.id !== 'support'
  );

  return (
    <section
      id="official-emails"
      className="py-10 sm:py-12 bg-white border-b border-slate-200 scroll-mt-16"
    >
      <div className="w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 xl:px-12">
        <div className="max-w-2xl mb-5">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight leading-snug [text-wrap:balance]">
            {lang === 'kn'
              ? 'ಅಧಿಕೃತ ಇಮೇಲ್ ವಿಭಾಗಗಳು'
              : 'Official Email Directory'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
            {lang === 'kn'
              ? 'ಮುಖ್ಯ ವಿಚಾರಗಳಿಗೆ Main Mail, ಯಾವುದೇ ಸಹಾಯಕ್ಕಾಗಿ Support Mail, ಹಾಗೂ ಇತರೆ ಸೇವೆಗಳಿಗೆ ಆಯಾ ವಿಭಾಗದ ಇಮೇಲ್ ಬಳಸಿ.'
              : 'Use our Main Mail for official correspondence, Support Mail for any help, or write directly to the relevant department desk.'}
          </p>
        </div>

        {/* Tier 1: Main Mail & Support Mail — Highlighted Primary 3D Desk Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
          {/* Main Official Mail */}
          <div className="service-row-3d rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3 border-l-4 border-l-[#0B3C8C]">
            <div className="flex items-start gap-3.5">
              <div className="service-icon-3d w-11 h-11 rounded-xl flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#FBBF24]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-[#0B3C8C] bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded">
                  {lang === 'kn' ? 'ಮುಖ್ಯ ಇಮೇಲ್ · MAIN MAIL' : 'MAIN OFFICIAL MAIL'}
                </span>
                <h3 className="text-[15px] font-bold text-slate-950 mt-1 leading-snug">
                  {lang === 'kn'
                    ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ — ಮುಖ್ಯ ಕಚೇರಿ'
                    : 'Dhanya Enterprises — Head Office'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {lang === 'kn'
                    ? 'ಎಲ್ಲಾ ಮುಖ್ಯ ಅಧಿಕೃತ ವ್ಯವಹಾರ, ಸರ್ಕಾರಿ ಇ-ಸೇವಾ (DEPT-01) ಮತ್ತು ಸಾಮಾನ್ಯ ವಿಚಾರಣೆಗಳಿಗೆ.'
                    : 'For all official correspondence, Gov e-Seva (DEPT-01), and general inquiries.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
              <a
                href={`mailto:${mainMail.email}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B3C8C] hover:bg-[#072257] text-white text-xs font-mono font-semibold shadow-[0_3px_0_#051636] active:translate-y-[1px] transition-all break-all"
              >
                <Mail className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                <span>{mainMail.email}</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopy(mainMail.id, mainMail.email)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-semibold text-slate-700 cursor-pointer print:hidden"
              >
                {copiedId === mainMail.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span className="text-emerald-800">{lang === 'kn' ? 'ನಕಲಾಗಿದೆ' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>{lang === 'kn' ? 'ಕಾಪಿ' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Support / Any Help Mail */}
          <div className="service-row-3d rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3 border-l-4 border-l-[#EA4B0E]">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-gradient-to-br from-[#F97316] to-[#EA4B0E] border border-[#FBBF24]/70 shadow-[0_4px_0_#7C2D12,0_8px_16px_rgba(234,75,14,0.32)]">
                <Headphones className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-[#EA4B0E] bg-orange-50 border border-orange-200 px-2 py-0.5 rounded">
                  {lang === 'kn' ? 'ಸಹಾಯ & ಬೆಂಬಲ · SUPPORT MAIL' : 'ANY SUPPORT & HELP'}
                </span>
                <h3 className="text-[15px] font-bold text-slate-950 mt-1 leading-snug">
                  {lang === 'kn'
                    ? 'ಗ್ರಾಹಕ ಸಹಾಯ & ಪ್ರಮಾಣಪತ್ರ ವಿಭಾಗ'
                    : 'Citizen Support & Certificates Desk'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {lang === 'kn'
                    ? 'ಯಾವುದೇ ಸಹಾಯ, ಅರ್ಜಿ ಸ್ಥಿತಿ, ದಾಖಲೆ ಸಮಸ್ಯೆ ಹಾಗೂ ಪ್ರಮಾಣಪತ್ರ/ಭೂ ದಾಖಲೆ (DEPT-05) ವಿಚಾರಗಳಿಗೆ.'
                    : 'For any support, application status, document help, and Certificates (DEPT-05).'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
              <a
                href={`mailto:${supportMail.email}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#EA4B0E] hover:bg-[#C2410C] text-white text-xs font-mono font-semibold shadow-[0_3px_0_#7C2D12] active:translate-y-[1px] transition-all break-all"
              >
                <Mail className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" aria-hidden="true" />
                <span>{supportMail.email}</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopy(supportMail.id, supportMail.email)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-semibold text-slate-700 cursor-pointer print:hidden"
              >
                {copiedId === supportMail.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span className="text-emerald-800">{lang === 'kn' ? 'ನಕಲಾಗಿದೆ' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>{lang === 'kn' ? 'ಕಾಪಿ' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Tier 2: Dedicated Department Desk Emails */}
        <div className="bg-white rounded-xl border border-[#CBD9EE] overflow-hidden service-card-3d">
          <div className="bg-digital-card text-white px-4 sm:px-5 py-3 border-b-2 border-[#F97316] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-[13px] font-bold tracking-wide">
              <Mail className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span>
                {lang === 'kn'
                  ? 'ವಿಭಾಗವಾರು ಅಧಿಕೃತ ಇಮೇಲ್‌ಗಳು'
                  : 'Department-Specific Official Emails'}
              </span>
            </div>
            <span className="text-[11px] font-mono font-medium text-cyan-200 hidden sm:inline">
              @dhanyaenterprises.co.in
            </span>
          </div>

          <div className="divide-y divide-slate-200/80">
            {departmentMails.map((item) => {
              const meta = DEPT_EMAIL_META[item.id];
              const isCopied = copiedId === item.id;
              return (
                <div
                  key={item.id}
                  className="px-4 sm:px-5 py-3.5 hover:bg-cyan-50/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-mono text-[11px] font-bold text-[#0B4F6C] bg-cyan-50 border border-cyan-200/80 px-1.5 py-0.5 rounded tabular-nums">
                        {meta.deptCode}
                      </span>
                      <h3 className="text-sm sm:text-[15px] font-bold text-slate-950 leading-snug">
                        {lang === 'kn' ? meta.deptKn : meta.deptEn}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {lang === 'kn' ? meta.purposeKn : meta.purposeEn}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={`mailto:${item.email}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-100 hover:bg-[#0B3C8C] text-[#0B3C8C] hover:text-white border border-slate-300 hover:border-[#0B3C8C] text-xs font-mono font-semibold transition-colors break-all"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.email}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopy(item.id, item.email)}
                      aria-label={
                        lang === 'kn'
                          ? `${item.email} ನಕಲಿಸಿ`
                          : `Copy ${item.email}`
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors print:hidden"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span className="text-emerald-800">
                            {lang === 'kn' ? 'ನಕಲಾಗಿದೆ' : 'Copied'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          <span>{lang === 'kn' ? 'ಕಾಪಿ' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
