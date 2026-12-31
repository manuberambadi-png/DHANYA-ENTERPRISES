import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { COPY, Language } from '../data/servicesData';

interface AboutSectionProps {
  lang: Language;
}

interface AccordionItem {
  id: string;
  label: string;
  content: string;
}

export function AboutSection({ lang }: AboutSectionProps) {
  const t = COPY[lang];
  const [openId, setOpenId] = useState<string>('charter-1');

  const items: AccordionItem[] = [
    {
      id: 'charter-1',
      label: `01. ${t.charter1Title}`,
      content: t.charter1Desc,
    },
    {
      id: 'charter-2',
      label: `02. ${t.charter2Title}`,
      content: t.charter2Desc,
    },
    {
      id: 'charter-3',
      label: `03. ${t.charter3Title}`,
      content: t.charter3Desc,
    },
    {
      id: 'faq-payments',
      label:
        lang === 'kn'
          ? 'ಯಾವ ಪೇಮೆಂಟ್ ವಿಧಾನಗಳನ್ನು ಸ್ವೀಕರಿಸಲಾಗುತ್ತದೆ?'
          : 'Which payment methods are accepted?',
      content:
        lang === 'kn'
          ? 'ನಮ್ಮ ಗುಂಡ್ಲುಪೇಟೆ ಕಚೇರಿಯಲ್ಲಿ ನಗದು, UPI (GPay, PhonePe, Paytm QR), ಡೆಬಿಟ್/ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ (Visa, Mastercard, RuPay) ಹಾಗೂ Paytm ಸ್ವೈಪ್ ಮಷಿನ್ (POS) ಮೂಲಕ ಸುರಕ್ಷಿತವಾಗಿ ಪಾವತಿಸಬಹುದು.'
          : 'We accept Cash, UPI (GPay, PhonePe, Paytm QR), Debit/Credit Cards (Visa, Mastercard, RuPay), and instant counter payments on our Paytm Swipe Machine (EDC/POS).',
    },
    {
      id: 'faq-hours',
      label:
        lang === 'kn'
          ? 'ಕಚೇರಿ ತೆರೆಯುವ ಸಮಯ ಮತ್ತು ರಜಾ ದಿನಗಳು ಯಾವುವು?'
          : 'What are your office working hours?',
      content:
        lang === 'kn'
          ? 'ಸೋಮವಾರ–ಶನಿವಾರ: ಬೆಳಗ್ಗೆ 9:00 ರಿಂದ ರಾತ್ರಿ 8:30 | ಭಾನುವಾರ: ಬೆಳಗ್ಗೆ 9:00 ರಿಂದ ಮಧ್ಯಾಹ್ನ 2:00'
          : 'Monday to Saturday: 9:00 AM – 8:30 PM. Sunday: 9:00 AM – 2:00 PM.',
    },
    {
      id: 'faq-privacy',
      label:
        lang === 'kn'
          ? 'ನಾವು ಅಪ್‌ಲೋಡ್ ಮಾಡುವ ದಾಖಲೆಗಳು ಸುರಕ್ಷಿತವಾಗಿವೆಯೇ?'
          : 'Are uploaded citizen documents secure?',
      content:
        lang === 'kn'
          ? 'ಹೌದು. ಎಲ್ಲಾ ಅರ್ಜಿ ದಾಖಲೆಗಳನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ನಮ್ಮ ಅಧಿಕೃತ ಕಚೇರಿ ಪೋರ್ಟಲ್‌ಗೆ ಮಾತ್ರ ತಲುಪಿಸಲಾಗುತ್ತದೆ ಮತ್ತು ಅರ್ಜಿ ಪ್ರಕ್ರಿಯೆಗೆ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.'
          : 'Yes. All submitted documents go directly to our authorized center portal with restricted access and are used strictly for processing your requested application.',
    },
  ];

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? '' : id));
  };

  return (
    <section id="about" className="py-8 sm:py-10 bg-white border-b border-slate-200 scroll-mt-16">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* Left: Concise Official Center Overview */}
        <div className="lg:col-span-5 space-y-2.5">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight [text-wrap:balance]">
            {t.aboutTitle}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-slate-700 leading-relaxed">
            {t.aboutP1}
          </p>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {t.aboutP2}
          </p>
          <p className="pt-2 text-xs text-slate-500">
            {t.aboutBadge} · {t.aboutLoc}
          </p>
        </div>

        {/* Right: Clean Official Charter & FAQ Accordion */}
        <div className="lg:col-span-7 border border-slate-200 rounded-xl overflow-hidden bg-[#F8FAFC] divide-y divide-slate-200/90 shadow-[0_1px_3px_rgba(10,30,61,0.05)]">
          {items.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className={isOpen ? 'bg-white' : ''}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleItem(item.id)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-xs sm:text-[13px] font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <span className="leading-snug">{item.label}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#0B3C8C]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-3.5 pt-0 text-xs text-slate-600 leading-relaxed">
                    {item.content}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
