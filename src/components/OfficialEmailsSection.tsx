import { useState } from 'react';
import { Check, Copy, Mail } from 'lucide-react';
import { Language, OFFICIAL_EMAILS, OfficialEmailItem } from '../data/servicesData';

interface OfficialEmailsSectionProps {
  lang: Language;
}

const EMAIL_META: Record<
  OfficialEmailItem['id'],
  { code: string; purposeKn: string; purposeEn: string }
> = {
  info: {
    code: 'MAIL-01',
    purposeKn: 'ಸಾಮಾನ್ಯ ವಿಚಾರಣೆಗಳು, ಸರ್ಕಾರಿ ಇ-ಸೇವಾ ಮತ್ತು ಕೇಂದ್ರದ ಅಧಿಕೃತ ಮಾಹಿತಿ',
    purposeEn: 'General inquiries, e-Seva assistance, and official center correspondence',
  },
  support: {
    code: 'MAIL-02',
    purposeKn: 'ಅರ್ಜಿ ಸ್ಥಿತಿ, ದಾಖಲೆ ಸಹಾಯ, ಪ್ರಮಾಣಪತ್ರ ಮತ್ತು ಗ್ರಾಹಕ ಬೆಂಬಲ',
    purposeEn: 'Application status, document help, certificates, and citizen support',
  },
  accounts: {
    code: 'MAIL-03',
    purposeKn: 'ಬ್ಯಾಂಕಿಂಗ್ ಸೇವೆಗಳು, ಪಾವತಿ ರಸೀದಿಗಳು, ಬಿಲ್ಲಿಂಗ್ ಮತ್ತು ಖಾತೆ ವಿಚಾರಗಳು',
    purposeEn: 'Banking services, payment receipts, billing, and accounts inquiries',
  },
  insurance: {
    code: 'MAIL-04',
    purposeKn: 'ವಾಹನ, ಆರೋಗ್ಯ ಮತ್ತು ಸಾಮಾನ್ಯ ವಿಮಾ ಪಾಲಿಸಿ ಹಾಗೂ ನವೀಕರಣ ಸಹಾಯ',
    purposeEn: 'Vehicle, health, and general insurance policies, quotes, and renewals',
  },
  travels: {
    code: 'MAIL-05',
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

  return (
    <section
      id="official-emails"
      className="py-10 sm:py-12 bg-white border-b border-slate-200"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-5">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight leading-snug [text-wrap:balance]">
            {lang === 'kn'
              ? 'ಅಧಿಕೃತ ಇಮೇಲ್ ವಿಭಾಗಗಳು'
              : 'Official Department Emails'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
            {lang === 'kn'
              ? 'ವೇಗವಾದ ಮತ್ತು ನಿಖರವಾದ ಸೇವೆಗೆ ನಿಮ್ಮ ಅಗತ್ಯಕ್ಕೆ ತಕ್ಕ ವಿಭಾಗದ ಅಧಿಕೃತ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ಸಂಪರ್ಕಿಸಿ.'
              : 'Contact the designated official desk email below for faster processing of your inquiry.'}
          </p>
        </div>

        <div className="bg-white rounded-lg border border-slate-300 overflow-hidden">
          <div className="bg-[#0A1E3D] text-white px-4 sm:px-5 py-3 border-b-2 border-amber-400 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-[13px] font-bold tracking-wide">
              <Mail className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'kn'
                  ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ — ಅಧಿಕೃತ ಇಮೇಲ್ ಸೂಚ್ಯಂಕ'
                  : 'Dhanya Enterprises — Official Email Register'}
              </span>
            </div>
            <span className="text-[11px] font-medium text-amber-200 hidden sm:inline">
              @dhanyaenterprises.co.in
            </span>
          </div>

          <div className="divide-y divide-slate-200">
            {OFFICIAL_EMAILS.map((item) => {
              const meta = EMAIL_META[item.id];
              const isCopied = copiedId === item.id;
              return (
                <div
                  key={item.id}
                  className="px-4 sm:px-5 py-3.5 hover:bg-slate-50/90 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-mono text-[11px] font-semibold text-blue-900 tabular-nums">
                        {meta.code}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <h3 className="text-sm sm:text-[15px] font-bold text-slate-950 leading-snug">
                        {lang === 'kn' ? item.divisionKn : item.divisionEn}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {lang === 'kn' ? meta.purposeKn : meta.purposeEn}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={`mailto:${item.email}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-100 hover:bg-[#0A1E3D] text-[#0A1E3D] hover:text-white border border-slate-300 hover:border-[#0A1E3D] text-xs font-mono font-semibold transition-colors break-all"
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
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
