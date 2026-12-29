import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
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
  FeaturedNoticeItem,
  Language,
  NoticeCategory,
  SERVICE_POSTERS,
  WHATSAPP_NUMBER,
} from '../data/servicesData';
import { BhoomiLandPoster } from './BhoomiLandPoster';
import { PosterBrandStrip } from './PosterBrandStrip';
import { ProtectedPosterFrame } from './ProtectedPosterFrame';
import { RationEkycOfficialPoster } from './RationEkycOfficialPoster';
import { WhatsAppIcon } from './SocialLinks';
import { TravelServicesOfficialPoster } from './TravelServicesOfficialPoster';
import { InsuranceTravelAdPoster } from './InsuranceTravelAdPoster';

interface ServicePostersGalleryProps {
  lang: Language;
  embedded?: boolean;
  onRequestService: (serviceId: string) => void;
}

export function ServicePostersGallery({
  lang,
  embedded = false,
  onRequestService,
}: ServicePostersGalleryProps) {
  const t = COPY[lang];
  const [selectedCategory, setSelectedCategory] = useState<NoticeCategory>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [zoomedPoster, setZoomedPoster] = useState<FeaturedNoticeItem | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const filteredPosters = useMemo(() => {
    if (selectedCategory === 'all') return SERVICE_POSTERS;
    return SERVICE_POSTERS.filter((item) => item.noticeCategory === selectedCategory);
  }, [selectedCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<NoticeCategory, number> = {
      all: SERVICE_POSTERS.length,
      urgent: 0,
      land: 0,
      gov: 0,
      finance: 0,
    };
    for (const item of SERVICE_POSTERS) {
      counts[item.noticeCategory] += 1;
    }
    return counts;
  }, []);

  useEffect(() => {
    setSelectedIndex(0);
    if (stripRef.current) {
      stripRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  }, [selectedCategory]);

  useEffect(() => {
    if (selectedIndex >= filteredPosters.length) {
      setSelectedIndex(0);
    }
  }, [selectedIndex, filteredPosters.length]);

  useEffect(() => {
    if (!zoomedPoster) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedPoster(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedPoster]);

  const activeItem = filteredPosters[selectedIndex] || filteredPosters[0];
  if (!activeItem) return null;

  const activeTitle = lang === 'kn' ? activeItem.titleKn : activeItem.titleEn;
  const activeDesc = lang === 'kn' ? activeItem.descKn : activeItem.descEn;
  const activeHighlights =
    lang === 'kn' ? activeItem.highlightsKn : activeItem.highlightsEn;

  const scrollStripBy = (delta: number) => {
    stripRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const selectPosterAt = (index: number) => {
    setSelectedIndex(index);
    const thumbEl = stripRef.current?.children[index] as HTMLElement | undefined;
    thumbEl?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

  const goPrevPoster = () => {
    const nextIdx = (selectedIndex - 1 + filteredPosters.length) % filteredPosters.length;
    selectPosterAt(nextIdx);
  };

  const goNextPoster = () => {
    const nextIdx = (selectedIndex + 1) % filteredPosters.length;
    selectPosterAt(nextIdx);
  };

  const handleSharePoster = async (item: FeaturedNoticeItem) => {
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

  const renderPosterVisual = (
    item: FeaturedNoticeItem,
    title: string,
    mode: 'thumb' | 'stage' | 'modal'
  ) => {
    if (item.posterVariant === 'ration-ekyc') {
      return <RationEkycOfficialPoster zoomed={mode === 'modal'} />;
    }
    if (item.posterVariant === 'travel-services') {
      return <TravelServicesOfficialPoster zoomed={mode === 'modal'} />;
    }
    if (item.posterVariant === 'insurance-travel-ad') {
      return <InsuranceTravelAdPoster zoomed={mode === 'modal'} />;
    }
    if (item.posterVariant === 'rtc' || item.posterVariant === 'mr') {
      return (
        <BhoomiLandPoster
          variant={item.posterVariant}
          zoomed={mode === 'modal'}
        />
      );
    }

    const heightClass =
      mode === 'modal'
        ? 'max-h-[64vh]'
        : mode === 'stage'
        ? 'h-[260px] sm:h-[305px]'
        : 'h-32 sm:h-36';

    return (
      <div className="bg-white">
        <img
          src={item.imageSrc}
          alt={title}
          draggable={false}
          referrerPolicy="no-referrer"
          className={`w-full object-contain mx-auto bg-slate-950/5 pointer-events-none select-none ${heightClass}`}
        />
        {mode !== 'thumb' && (
          <PosterBrandStrip lang={lang} zoomed={mode === 'modal'} />
        )}
      </div>
    );
  };

  const categories: { id: NoticeCategory; label: string }[] = [
    { id: 'all', label: t.noticeCatAll },
    { id: 'land', label: t.noticeCatLand },
    { id: 'gov', label: t.noticeCatGov },
    { id: 'finance', label: t.noticeCatFinance },
  ];

  const isCustomActivePoster =
    activeItem.posterVariant === 'ration-ekyc' ||
    activeItem.posterVariant === 'travel-services' ||
    activeItem.posterVariant === 'insurance-travel-ad' ||
    activeItem.posterVariant === 'rtc' ||
    activeItem.posterVariant === 'mr';

  const Wrapper = embedded ? 'div' : 'section';

  return (
    <Wrapper
      id={embedded ? undefined : 'service-posters'}
      className={embedded ? '' : 'py-10 sm:py-12 bg-[#F7F9FC] border-b border-slate-200'}
    >
      <div className={embedded ? '' : 'max-w-6xl mx-auto px-4 sm:px-6'}>
        {/* Clean Section Header (hidden when embedded in ShowcaseTabs) */}
        {!embedded && (
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 mb-5">
            <div className="max-w-2xl">
              <p className="text-[11px] sm:text-xs font-semibold text-blue-900 tracking-wide mb-1">
                {t.posterGalleryTag}
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight mb-1 [text-wrap:balance]">
                {t.posterGalleryHeading}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {t.posterGallerySub}
              </p>
            </div>
          </div>
        )}

        {/* Category Filter Tabs & Watermark Note */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-1.5">
          {categories
            .filter((cat) => categoryCounts[cat.id] > 0)
            .map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {cat.label} ({categoryCounts[cat.id]})
                </button>
              );
            })}
          </div>
          <div className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 shrink-0">
            <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
            <span>{lang === 'kn' ? 'ವಾಟರ್‌ಮಾರ್ಕ್ ರಕ್ಷಿತ' : 'Protected'}</span>
          </div>
        </div>

        {/* Sleek Interactive Spotlight Stage */}
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="bg-white rounded-xl border border-slate-200 overflow-hidden mb-4 select-none shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left: Large Protected Poster Frame */}
            <div className="lg:col-span-6 bg-[#0A1E3D]/[0.025] border-b lg:border-b-0 lg:border-r border-slate-200 p-3.5 sm:p-5 flex flex-col justify-center">
              <button
                type="button"
                onClick={() => setZoomedPoster(activeItem)}
                className="group relative w-full rounded-xl overflow-hidden border border-slate-200 bg-white cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-800"
              >
                <ProtectedPosterFrame
                  className={isCustomActivePoster ? 'overflow-hidden' : ''}
                >
                  {renderPosterVisual(activeItem, activeTitle, 'stage')}
                </ProtectedPosterFrame>

                <span className="absolute bottom-3 right-3 z-30 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0A1E3D]/90 text-white text-xs font-semibold">
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.noticeZoomHint}</span>
                </span>
              </button>
            </div>

            {/* Right: Service Brief, Checklist Highlights & Instant Actions */}
            <div className="lg:col-span-6 p-4 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-mono font-semibold text-slate-500 tabular-nums">
                    {selectedIndex + 1} / {filteredPosters.length}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={goPrevPoster}
                      aria-label={lang === 'kn' ? 'ಹಿಂದಿನ ಪೋಸ್ಟರ್' : 'Previous poster'}
                      className="p-1.5 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={goNextPoster}
                      aria-label={lang === 'kn' ? 'ಮುಂದಿನ ಪೋಸ್ಟರ್' : 'Next poster'}
                      className="p-1.5 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 cursor-pointer transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  {(activeItem.lastDateKn || activeItem.lastDateEn) && (
                    <div className="text-[11px] font-semibold text-red-800 mb-1.5 tabular-nums">
                      {lang === 'kn' ? activeItem.lastDateKn : activeItem.lastDateEn}
                    </div>
                  )}
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                    {activeTitle}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 mt-1.5 leading-relaxed">
                    {activeDesc}
                  </p>
                </div>

                <ul className="space-y-1.5 text-xs text-slate-700 bg-slate-50/80 rounded-lg border border-slate-200 p-3.5">
                  {activeHighlights.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onRequestService(activeItem.serviceId)}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A1E3D] hover:bg-blue-950 rounded-md whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.noticeApplyBtn}</span>
                </button>
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    activeItem.waText
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md whitespace-nowrap transition-colors"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" />
                  <span>WhatsApp · 8971691220</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleSharePoster(activeItem)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.noticeShareBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Horizontal Filmstrip Selector Ribbon (Browse All Filtered Posters Smoothly) */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between gap-3 mb-3 px-1">
            <span className="text-xs font-bold text-slate-700">
              {lang === 'kn'
                ? `ಪೋಸ್ಟರ್ ಆಯ್ಕೆ ಪಟ್ಟಿ (${filteredPosters.length})`
                : `Browse All Service Posters (${filteredPosters.length})`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollStripBy(-320)}
                aria-label={lang === 'kn' ? 'ಎಡಕ್ಕೆ ಸ್ಕ್ರಾಲ್' : 'Scroll left'}
                className="p-1.5 rounded-lg bg-[#F3F6FA] hover:bg-slate-200 border border-slate-200 text-slate-700 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollStripBy(320)}
                aria-label={lang === 'kn' ? 'ಬಲಕ್ಕೆ ಸ್ಕ್ರಾಲ್' : 'Scroll right'}
                className="p-1.5 rounded-lg bg-[#F3F6FA] hover:bg-slate-200 border border-slate-200 text-slate-700 cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={stripRef}
            className="flex items-stretch gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
          >
            {filteredPosters.map((item, idx) => {
              const title = lang === 'kn' ? item.titleKn : item.titleEn;
              const isSelected = idx === selectedIndex;
              const isCustomThumb =
                item.posterVariant === 'ration-ekyc' ||
                item.posterVariant === 'travel-services' ||
                item.posterVariant === 'insurance-travel-ad' ||
                item.posterVariant === 'rtc' ||
                item.posterVariant === 'mr';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectPosterAt(idx)}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`w-40 sm:w-44 shrink-0 snap-start rounded-xl border text-left overflow-hidden flex flex-col cursor-pointer select-none transition-all ${
                    isSelected
                      ? 'border-[#0A1E3D] ring-2 ring-[#0A1E3D]/25 bg-[#0A1E3D] text-white'
                      : 'border-slate-200 bg-[#F3F6FA] text-slate-900 hover:border-blue-800/50'
                  }`}
                >
                  <div className="w-full bg-white overflow-hidden border-b border-slate-200">
                    <ProtectedPosterFrame
                      className={isCustomThumb ? 'h-32 sm:h-36 overflow-hidden' : ''}
                    >
                      {isCustomThumb ? (
                        <div className="origin-top-left scale-[0.38] w-[262%] pointer-events-none">
                          {renderPosterVisual(item, title, 'thumb')}
                        </div>
                      ) : (
                        renderPosterVisual(item, title, 'thumb')
                      )}
                    </ProtectedPosterFrame>
                  </div>
                  <div className="p-2.5 flex-1 flex items-center">
                    <span className="text-[11px] font-bold leading-snug line-clamp-2">
                      {title}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Protected Full-Size Lightbox */}
      {zoomedPoster && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'kn' ? zoomedPoster.titleKn : zoomedPoster.titleEn}
          onClick={() => setZoomedPoster(null)}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed inset-0 z-50 bg-[#0A1E3D]/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full max-h-[92vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 mb-4">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <ProtectedPosterFrame className="rounded-xl border border-slate-200">
                  {renderPosterVisual(
                    zoomedPoster,
                    lang === 'kn' ? zoomedPoster.titleKn : zoomedPoster.titleEn,
                    'modal'
                  )}
                </ProtectedPosterFrame>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  {lang === 'kn' ? zoomedPoster.descKn : zoomedPoster.descEn}
                </p>

                <ul className="space-y-2 text-xs sm:text-sm text-slate-700 bg-[#F3F6FA] rounded-xl border border-slate-200 p-4">
                  {(lang === 'kn'
                    ? zoomedPoster.highlightsKn
                    : zoomedPoster.highlightsEn
                  ).map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = zoomedPoster.serviceId;
                      setZoomedPoster(null);
                      onRequestService(targetId);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer transition-colors"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>{t.noticeApplyBtn}</span>
                  </button>
                  <a
                    href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                      zoomedPoster.waText
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
                  >
                    <WhatsAppIcon className="w-4 h-4" />
                    <span>{t.noticeWaBtn} · 8971691220</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleSharePoster(zoomedPoster)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer transition-colors"
                  >
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>{t.noticeShareBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Wrapper>
  );
}
