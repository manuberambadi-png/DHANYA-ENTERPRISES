import { ArrowLeft, FileCheck2, ShieldCheck } from 'lucide-react';
import {
  COPY,
  LANDLINE_DISPLAY,
  Language,
  MOBILE_DISPLAY,
  WEBSITE_DISPLAY,
} from '../data/servicesData';

interface LegalPagesProps {
  page: 'privacy' | 'terms';
  lang: Language;
  onToggleLang: (next: Language) => void;
  onBackHome: () => void;
  onSwitchPage: (next: 'privacy' | 'terms') => void;
}

export function LegalPages({
  page,
  lang,
  onToggleLang,
  onBackHome,
  onSwitchPage,
}: LegalPagesProps) {
  const t = COPY[lang];

  const privacySections =
    lang === 'kn'
      ? [
          {
            title: '1. ನಾವು ಸಂಗ್ರಹಿಸುವ ಮಾಹಿತಿ',
            body: 'ನಿಮ್ಮ ಸೇವಾ ಅರ್ಜಿಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಮಾತ್ರ ನಿಮ್ಮ ಹೆಸರು, ಮೊಬೈಲ್ ಸಂಖ್ಯೆ, ಗ್ರಾಮ/ವಿಳಾಸ, ಆಯ್ಕೆ ಮಾಡಿದ ಸೇವೆ, ಹಾಗೂ ನೀವು ಸ್ವಯಂಪ್ರೇರಿತವಾಗಿ ಅಪ್‌ಲೋಡ್ ಮಾಡುವ ದಾಖಲೆಗಳನ್ನು (ಆಧಾರ್, ಪ್ಯಾನ್, ಫೋಟೋ ಇತ್ಯಾದಿ) ನಾವು ಸಂಗ್ರಹಿಸುತ್ತೇವೆ.',
          },
          {
            title: '2. ದಾಖಲೆಗಳ ಸುರಕ್ಷತೆ ಮತ್ತು ಸ್ವಯಂಚಾಲಿತ ಅಳಿಸುವಿಕೆ',
            body: 'ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ದಾಖಲೆಗಳನ್ನು ಕೇವಲ ಅಧಿಕೃತ ಕಚೇರಿ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತದೆ ಮತ್ತು ಅರ್ಜಿ ಪೂರ್ಣಗೊಂಡ ನಂತರ ಅಥವಾ ಗರಿಷ್ಠ 30 ದಿನಗಳಲ್ಲಿ ಸರ್ವರ್‌ನಿಂದ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಅಳಿಸಲಾಗುತ್ತದೆ. ನಾವು ಯಾವುದೇ ದಾಖಲೆಗಳನ್ನು ಮೂರನೇ ವ್ಯಕ್ತಿಗಳಿಗೆ ಮಾರಾಟ ಮಾಡುವುದಿಲ್ಲ ಅಥವಾ ಹಂಚಿಕೊಳ್ಳುವುದಿಲ್ಲ.',
          },
          {
            title: '3. ಪಾವತಿ ಮತ್ತು ಲಾಗಿನ್ ಗೌಪ್ಯತೆ',
            body: 'UPI / QR ಪಾವತಿಗೆ ಕೇವಲ 12-ಅಂಕಿಯ UTR / ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಸಂಖ್ಯೆಯನ್ನು ದೃಢೀಕರಣಕ್ಕಾಗಿ ಪಡೆಯಲಾಗುತ್ತದೆ; ನಾವು ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಪಿನ್, ಒಟಿಪಿ ಅಥವಾ ಕಾರ್ಡ್ ವಿವರಗಳನ್ನು ಎಂದಿಗೂ ಕೇಳುವುದಿಲ್ಲ.',
          },
          {
            title: '4. ದಾಖಲೆ ಅಳಿಸುವಿಕೆ ಮತ್ತು ಸಂಪರ್ಕ',
            body: `ನಿಮ್ಮ ದಾಖಲೆಗಳನ್ನು ತಕ್ಷಣ ಅಳಿಸಲು ಅಥವಾ ತಿದ್ದುಪಡಿ ಮಾಡಲು 8971691220 (${MOBILE_DISPLAY}) ಗೆ ಕರೆ ಮಾಡಿ ಅಥವಾ support@dhanyaenterprises.co.in ಗೆ ಇಮೇಲ್ ಕಳುಹಿಸಿ.`,
          },
        ]
      : [
          {
            title: '1. Information We Collect',
            body: 'We collect only the details necessary to process your requested citizen service: your name, mobile number, village/town, selected service, and supporting documents (Aadhaar, PAN, photo, etc.) voluntarily uploaded by you.',
          },
          {
            title: '2. Document Security & 30-Day Retention',
            body: 'Uploaded documents are stored strictly inside our encrypted server desk portal for authorized operator processing and automatically expire after 30 days. We never sell, rent, or share citizen documents with unauthorized third parties.',
          },
          {
            title: '3. Payment & Account Privacy',
            body: 'For QR/UPI service fee verification, only the 12-digit UTR/Transaction ID is recorded. Dhanya Enterprises never asks for your bank PIN, UPI PIN, card CVV, or banking OTP.',
          },
          {
            title: '4. Deletion Requests & Contact',
            body: `To request immediate deletion of your uploaded documents or account data, contact our Gundlupet office at ${MOBILE_DISPLAY} or email support@dhanyaenterprises.co.in.`,
          },
        ];

  const termsSections =
    lang === 'kn'
      ? [
          {
            title: '1. ಸೇವಾ ವ್ಯಾಪ್ತಿ',
            body: 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ (ಗುಂಡ್ಲುಪೇಟೆ) ಅಧಿಕೃತ ನಾಗರಿಕ ಇ-ಸೇವಾ ಹಾಗೂ ಬ್ಯಾಂಕಿಂಗ್ ಸಹಾಯ ಕೇಂದ್ರವಾಗಿದ್ದು, ನಾಗರಿಕರಿಗೆ ಸರ್ಕಾರಿ ಪೋರ್ಟಲ್ ಅರ್ಜಿಗಳು, ಪ್ಯಾನ್ ಕಾರ್ಡ್, ಪಾಸ್‌ಪೋರ್ಟ್, ಪಹಣಿ, ವಿಮೆ ಮತ್ತು ಬ್ಯಾಂಕಿಂಗ್ ಸೇವೆಗಳನ್ನು ಸಲ್ಲಿಸಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
          },
          {
            title: '2. ಅರ್ಜಿದಾರರ ಜವಾಬ್ದಾರಿ',
            body: 'ನೀವು ಸಲ್ಲಿಸುವ ಎಲ್ಲಾ ಮಾಹಿತಿ ಹಾಗೂ ದಾಖಲೆಗಳು ಅಸಲಿ ಮತ್ತು ನಿಖರವಾಗಿರಬೇಕು. ತಪ್ಪು ಅಥವಾ ಅಪೂರ್ಣ ದಾಖಲೆಗಳಿಂದ ಅರ್ಜಿ ತಿರಸ್ಕೃತವಾದಲ್ಲಿ ಕೇಂದ್ರವು ಜವಾಬ್ದಾರವಾಗಿರುವುದಿಲ್ಲ.',
          },
          {
            title: '3. ಸರ್ಕಾರಿ ಇಲಾಖೆಯ ಸಮಯಾವಧಿ',
            body: 'ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ ನಂತರ ಅನುಮೋದನೆ ಹಾಗೂ ಪ್ರಮಾಣಪತ್ರ ವಿತರಣೆಯ ಸಮಯವು ಸಂಬಂಧಿತ ಸರ್ಕಾರಿ ಇಲಾಖೆ (ನಾಡಕಚೇರಿ, ಭೂಮಿ, NSDL, ಪಾಸ್‌ಪೋರ್ಟ್ ಇಲಾಖೆ ಇತ್ಯಾದಿ) ನಿಯಮಗಳಿಗೆ ಒಳಪಟ್ಟಿರುತ್ತದೆ.',
          },
          {
            title: '4. ಶುಲ್ಕ ಮತ್ತು ನ್ಯಾಯವ್ಯಾಪ್ತಿ',
            body: `ಪ್ರತಿ ಸೇವೆಯ ಶುಲ್ಕವನ್ನು ಪಾರದರ್ಶಕವಾಗಿ ಪ್ರದರ್ಶಿಸಲಾಗುತ್ತದೆ. ಒಮ್ಮೆ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಸರ್ಕಾರಿ ಶುಲ್ಕ ಪಾವತಿಸಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ ನಂತರ ಶುಲ್ಕ ಮರುಪಾವತಿ ಲಭ್ಯವಿರುವುದಿಲ್ಲ. ಎಲ್ಲಾ ವ್ಯವಹಾರಗಳು ಗುಂಡ್ಲುಪೇಟೆ / ಚಾಮರಾಜನಗರ ನ್ಯಾಯವ್ಯಾಪ್ತಿಗೆ ಒಳಪಡುತ್ತವೆ. ಸಹಾಯಕ್ಕಾಗಿ: ${MOBILE_DISPLAY} / ${LANDLINE_DISPLAY}.`,
          },
        ]
      : [
          {
            title: '1. Scope of Citizen Services',
            body: 'Dhanya Enterprises (Gundlupet) is an official citizen e-Seva and banking facilitation desk assisting residents with government portals, PAN, Passport, RTC, insurance, and banking services.',
          },
          {
            title: '2. Applicant Responsibility',
            body: 'Citizens must ensure that all personal details and uploaded documents are genuine, legible, and accurate. Dhanya Enterprises is not liable for rejections arising from incorrect or forged applicant records.',
          },
          {
            title: '3. Official Department Processing Time',
            body: 'Once an application is submitted, approval timelines and certificate issuance depend strictly on the respective government department or authority (Nadakacheri, Bhoomi, NSDL/Protean, Passport Seva, etc.).',
          },
          {
            title: '4. Fees & Jurisdiction',
            body: `Service charges are communicated transparently before submission. Fees paid toward government portal filings are non-refundable once processed. All disputes are subject to Gundlupet / Chamarajanagar jurisdiction. Support: ${MOBILE_DISPLAY} / ${LANDLINE_DISPLAY}.`,
          },
        ];

  const isPrivacy = page === 'privacy';
  const sections = isPrivacy ? privacySections : termsSections;

  return (
    <section className="py-12 sm:py-16 bg-[#F3F6FA]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-300 hover:border-blue-900 text-xs sm:text-sm font-extrabold text-slate-900 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'kn' ? 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to Home'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSwitchPage(isPrivacy ? 'terms' : 'privacy')}
              className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:border-blue-900 text-xs font-extrabold text-blue-900 cursor-pointer transition-colors"
            >
              {isPrivacy
                ? lang === 'kn'
                  ? 'ನಿಯಮಗಳು ಮತ್ತು ಷರತ್ತುಗಳು →'
                  : 'Read Terms & Conditions →'
                : lang === 'kn'
                ? 'ಗೌಪ್ಯತಾ ನೀತಿ →'
                : 'Read Privacy Policy →'}
            </button>
            <button
              type="button"
              onClick={() => onToggleLang(lang === 'kn' ? 'en' : 'kn')}
              className="px-3.5 py-2 rounded-lg bg-[#0A1E3D] text-amber-300 text-xs font-extrabold cursor-pointer"
            >
              {lang === 'kn' ? 'English' : 'ಕನ್ನಡ'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="bg-[#0A1E3D] text-white px-6 sm:px-8 py-6 border-b-4 border-amber-400">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                {isPrivacy ? (
                  <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                ) : (
                  <FileCheck2 className="w-6 h-6" aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="text-xs font-extrabold text-amber-300">
                  {t.brandName} · {WEBSITE_DISPLAY}
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
                  {isPrivacy
                    ? lang === 'kn'
                      ? 'ಗೌಪ್ಯತಾ ನೀತಿ (Privacy Policy)'
                      : 'Privacy Policy'
                    : lang === 'kn'
                    ? 'ನಿಯಮಗಳು ಮತ್ತು ಷರತ್ತುಗಳು (Terms & Conditions)'
                    : 'Terms & Conditions'}
                </h1>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <p className="text-xs font-bold text-slate-500">
              {lang === 'kn'
                ? 'ಕಚೇರಿ: ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ಊಟಿ–ಮೈಸೂರು ಮುಖ್ಯ ರಸ್ತೆ, ಗುಂಡ್ಲುಪೇಟೆ – 571111'
                : 'Office: Opposite KSRTC Bus Stand, Ooty–Mysore Main Road, Gundlupet – 571111, Karnataka'}
            </p>

            <div className="space-y-5">
              {sections.map((sec) => (
                <div
                  key={sec.title}
                  className="p-5 rounded-xl bg-[#F3F6FA] border border-slate-200"
                >
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-950 mb-2">
                    {sec.title}
                  </h2>
                  <p className="text-sm font-medium text-slate-800 leading-relaxed">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
