import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Lock,
  Maximize2,
  Share2,
  Upload,
  X,
} from 'lucide-react';
import {
  COPY,
  FEATURED_NOTICES,
  FeaturedNoticeItem,
  Language,
} from '../data/servicesData';
import { BeatForesterOfficialPoster } from './BeatForesterOfficialPoster';
import { PosterBrandStrip } from './PosterBrandStrip';
import { ProtectedPosterFrame } from './ProtectedPosterFrame';
import { RationEkycOfficialPoster } from './RationEkycOfficialPoster';

interface FeaturedNoticesSectionProps {
  lang: Language;
  embedded?: boolean;
  onRequestService: (serviceId: string) => void;
}

export function FeaturedNoticesSection({
  lang,
  embedded = false,
  onRequestService,
}: FeaturedNoticesSectionProps) {
  const t = COPY[lang];
  const shouldReduceMotion = useReducedMotion();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [zoomedPoster, setZoomedPoster] = useState<FeaturedNoticeItem | null>(null);

  // Re-check expiry every minute so expired date-bound notices disappear automatically
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeNotices = FEATURED_NOTICES.filter((item) => {
    if (!item.expiresAt) return true;
    const expiryMs = new Date(item.expiresAt).getTime();
    return Number.isNaN(expiryMs) || nowMs <= expiryMs;
  });

  useEffect(() => {
    if (activeIndex >= activeNotices.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, activeNotices.length]);

  // Automatic flash rotation across active flash posters
  useEffect(() => {
    if (shouldReduceMotion || isPaused || zoomedPoster || activeNotices.length <= 1) {
      return;
    }
    const interval = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activeNotices.length);
    }, 5500);
    return () => window.clearInterval(interval);
  }, [shouldReduceMotion, isPaused, zoomedPoster, activeNotices.length]);

  useEffect(() => {
    if (!zoomedPoster) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedPoster(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedPoster]);

  if (activeNotices.length === 0) return null;

  const current = activeNotices[activeIndex] || activeNotices[0];
  const currentTitle = lang === 'kn' ? current.titleKn : current.titleEn;
  const currentDesc = lang === 'kn' ? current.descKn : current.descEn;
  const currentHighlights = lang === 'kn' ? current.highlightsKn : current.highlightsEn;
  const currentLastDate = lang === 'kn' ? current.lastDateKn : current.lastDateEn;

  const goPrev = () =>
    setActiveIndex((prev) => (prev - 1 + activeNotices.length) % activeNotices.length);
  const goNext = () =>
    setActiveIndex((prev) => (prev + 1) % activeNotices.length);

  const handleShareNotice = async (item: FeaturedNoticeItem) => {
    const title = lang === 'kn' ? item.titleKn : item.titleEn;
    const text = `${title}\n${lang === 'kn' ? item.descKn : item.descEn}\nhttps://www.dhanyaenterprises.co.in`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text,
          url: 'https://www.dhanyaenterprises.co.in',
        });
        return;
      } catch {
        // fallback to WhatsApp share
      }
    }
    window.location.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  const Wrapper = embedded ? 'div' : 'section';

  return (
    <Wrapper
      id={embedded ? undefined : 'notices'}
      className={embedded ? '' : 'py-10 sm:py-12 bg-white border-b border-slate-200'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className={embedded ? '' : 'w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12'}>
        {!embedded && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
            <div className="max-w-2xl">
              <p className="text-[11px] sm:text-xs font-semibold text-[#EA4B0E] tracking-wide mb-1">{t.noticesTag}</p>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight mb-1 [text-wrap:balance]">
                {t.noticesHeading}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {t.noticesSub}
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-1.5 mb-3 print:hidden">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 mr-2">
            <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
            <span>{lang === 'kn' ? 'ಸುರಕ್ಷಿತ ಪ್ರದರ್ಶನ' : 'Protected'}</span>
          </span>
          {activeNotices.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label={lang === 'kn' ? 'ಹಿಂದಿನ ಪೋಸ್ಟರ್' : 'Previous poster'}
                className="w-8 h-8 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-mono text-[11px] font-semibold text-slate-600 px-1.5 tabular-nums">
                {activeIndex + 1} / {activeNotices.length}
              </span>
              <button
                type="button"
                onClick={goNext}
                aria-label={lang === 'kn' ? 'ಮುಂದಿನ ಪೋಸ್ಟರ್' : 'Next poster'}
                className="w-8 h-8 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* 3D Flashing Active Poster Showcase */}
        <div className="poster-stage-3d rounded-2xl p-4 sm:p-6 lg:p-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
            {/* Left: 3D Protected Flashing Image Frame */}
            <div className="lg:col-span-7 print:hidden">
              <div className="poster-frame-3d relative rounded-xl overflow-hidden bg-white">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={current.id}
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.99 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="relative"
                  >
                    <button
                      type="button"
                      onClick={() => setZoomedPoster(current)}
                      onContextMenu={(e) => e.preventDefault()}
                      className="group relative w-full block cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B3C8C]"
                    >
                      <ProtectedPosterFrame>
                        {current.posterVariant === 'beat-forester' ? (
                          <BeatForesterOfficialPoster />
                        ) : current.posterVariant === 'ration-ekyc' ? (
                          <RationEkycOfficialPoster />
                        ) : (
                          <div className="bg-white">
                            <img
                              src={current.imageSrc}
                              alt={currentTitle}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              className="w-full h-[300px] sm:h-[400px] object-contain mx-auto bg-white pointer-events-none select-none"
                            />
                            <PosterBrandStrip lang={lang} />
                          </div>
                        )}
                      </ProtectedPosterFrame>
                      <span className="absolute bottom-3 right-3 z-30 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#072257]/90 text-white text-[11px] font-semibold opacity-90 group-hover:opacity-100 transition-opacity">
                        <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.noticeZoomHint}</span>
                      </span>
                    </button>

                    {/* Specular flash sweep on poster entrance */}
                    {!shouldReduceMotion && (
                      <motion.div
                        aria-hidden="true"
                        initial={{ x: '-120%', opacity: 0 }}
                        animate={{ x: '220%', opacity: [0, 0.55, 0] }}
                        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                        className="pointer-events-none absolute inset-y-0 z-20 w-24 -skew-x-20 bg-gradient-to-r from-transparent via-white/65 to-transparent"
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Right: Official Notice Details & Actions */}
            <div className="lg:col-span-5 print:lg:col-span-12 flex flex-col justify-between gap-4">
              <div>
                {currentLastDate && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-800 mb-2 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
                    <span>{currentLastDate}</span>
                  </div>
                )}

                <h3 className="text-lg sm:text-xl font-extrabold text-[#072257] leading-snug mb-2.5 drop-shadow-[0_2px_0_rgba(11,60,140,0.14)]">
                  {currentTitle}
                </h3>

                <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mb-3">
                  {currentDesc}
                </p>

                <ul className="space-y-1.5 text-xs text-slate-700 bg-white rounded-lg border border-slate-200 p-3.5">
                  {currentHighlights.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <span className="text-[#EA4B0E] font-bold select-none" aria-hidden="true">
                        •
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden">
                <button
                  type="button"
                  onClick={() => onRequestService(current.serviceId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B3C8C] hover:bg-[#072257] rounded-md whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.noticeApplyBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleShareNotice(current)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.noticeShareBtn}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Selector Strip Across Active Flash Posters */}
          {activeNotices.length > 1 && (
            <div
              className={`mt-6 pt-5 border-t border-slate-200 grid grid-cols-1 gap-3 print:hidden ${
                activeNotices.length >= 5
                  ? 'sm:grid-cols-2 lg:grid-cols-5'
                  : activeNotices.length === 4
                    ? 'sm:grid-cols-2 lg:grid-cols-4'
                    : activeNotices.length === 3
                      ? 'sm:grid-cols-3'
                      : 'sm:grid-cols-2'
              }`}
            >
              {activeNotices.map((item, idx) => {
                const active = idx === activeIndex;
                const title = lang === 'kn' ? item.titleKn : item.titleEn;
                const dateLabel = lang === 'kn' ? item.lastDateKn : item.lastDateEn;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`text-left p-2.5 rounded-xl border flex items-center gap-3 cursor-pointer select-none ${
                      active
                        ? 'poster-thumb-3d-active bg-[#0B3C8C] border-[#F97316] text-white'
                        : 'poster-thumb-3d bg-white border-slate-200 text-slate-800 hover:border-[#0B3C8C]/50'
                    }`}
                  >
                    {item.posterVariant === 'beat-forester' ? (
                      <BeatForesterOfficialPoster compact />
                    ) : item.posterVariant === 'ration-ekyc' ? (
                      <RationEkycOfficialPoster compact />
                    ) : (
                      <img
                        src={item.imageSrc}
                        alt={title}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0 bg-white pointer-events-none select-none"
                      />
                    )}
                    <div className="min-w-0">
                      {dateLabel && (
                        <div
                          className={`text-[10px] font-bold truncate ${
                            active ? 'text-[#FBBF24]' : 'text-[#EA4B0E]'
                          }`}
                        >
                          {dateLabel}
                        </div>
                      )}
                      <div className="text-xs font-bold line-clamp-2 leading-snug">
                        {title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Full-size Protected Poster Lightbox */}
      {zoomedPoster && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'kn' ? zoomedPoster.titleKn : zoomedPoster.titleEn}
          onClick={() => setZoomedPoster(null)}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed inset-0 z-50 bg-[#072257]/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden border border-slate-200 p-3 sm:p-4"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-4 h-4 text-[#0B3C8C] shrink-0" aria-hidden="true" />
                <h4 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {lang === 'kn' ? zoomedPoster.titleKn : zoomedPoster.titleEn}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setZoomedPoster(null)}
                aria-label="Close"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ProtectedPosterFrame className="rounded-xl">
              {zoomedPoster.posterVariant === 'beat-forester' ? (
                <BeatForesterOfficialPoster zoomed />
              ) : zoomedPoster.posterVariant === 'ration-ekyc' ? (
                <RationEkycOfficialPoster zoomed />
              ) : (
                <div className="bg-white">
                  <img
                    src={zoomedPoster.imageSrc}
                    alt={lang === 'kn' ? zoomedPoster.titleKn : zoomedPoster.titleEn}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[72vh] object-contain mx-auto pointer-events-none select-none"
                  />
                  <PosterBrandStrip lang={lang} zoomed />
                </div>
              )}
            </ProtectedPosterFrame>
          </div>
        </div>
      )}
    </Wrapper>
  );
}
