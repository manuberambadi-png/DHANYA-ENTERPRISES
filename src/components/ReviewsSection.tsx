import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, MapPin, MessageSquarePlus, Star } from 'lucide-react';
import { Language, SERVICES } from '../data/servicesData';

interface ReviewsSectionProps {
  lang: Language;
}

interface ReviewItem {
  reviewId: string;
  reviewerName: string;
  village: string;
  serviceUsed: string;
  rating: number;
  comment: string;
  createdAt: string;
}

const GOOGLE_REVIEWS_URL =
  'https://www.google.com/maps/search/?api=1&query=Dhanya+Enterprises+Ooty+Mysore+Main+Road+Opposite+KSRTC+Bus+Stand+Gundlupet+571111';

export function ReviewsSection({ lang }: ReviewsSectionProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [averageRating, setAverageRating] = useState<number>(0);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const [reviewerName, setReviewerName] = useState('');
  const [village, setVillage] = useState('');
  const [serviceUsed, setServiceUsed] = useState<string>(
    lang === 'kn' ? SERVICES[0].nameKn : SERVICES[0].nameEn
  );
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadReviews = async () => {
      try {
        const res = await fetch('/api/reviews');
        if (!res.ok) return;
        const data = (await res.json()) as {
          reviews?: ReviewItem[];
          averageRating?: number;
          totalCount?: number;
        };
        if (!active) return;
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setAverageRating(typeof data.averageRating === 'number' ? data.averageRating : 0);
        setTotalCount(typeof data.totalCount === 'number' ? data.totalCount : 0);
      } catch {
        // leave empty cleanly
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadReviews();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (reviewerName.trim().length < 2) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.'
          : 'Please enter your name.'
      );
      return;
    }
    if (village.trim().length < 2) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಗ್ರಾಮ ಅಥವಾ ಪಟ್ಟಣದ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.'
          : 'Please enter your village or town name.'
      );
      return;
    }
    if (comment.trim().length < 8) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳ ಅಭಿಪ್ರಾಯ ಬರೆಯಿರಿ.'
          : 'Please write at least 8 characters in your review.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewerName: reviewerName.trim(),
          village: village.trim(),
          serviceUsed: serviceUsed.trim(),
          rating,
          comment: comment.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        review?: ReviewItem;
        averageRating?: number;
        totalCount?: number;
      };
      if (!res.ok || !data.review) {
        setErrorMsg(
          data.error ||
            (lang === 'kn'
              ? 'ಅಭಿಪ್ರಾಯ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
              : 'Unable to submit your review right now. Please try again.')
        );
        return;
      }

      setReviews((prev) => [data.review!, ...prev]);
      if (typeof data.averageRating === 'number') setAverageRating(data.averageRating);
      if (typeof data.totalCount === 'number') setTotalCount(data.totalCount);

      setReviewerName('');
      setVillage('');
      setRating(5);
      setComment('');
      setSuccessMsg(
        lang === 'kn'
          ? 'ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ಅಮೂಲ್ಯ ಅಭಿಪ್ರಾಯವನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಪ್ರಕಟಿಸಲಾಗಿದೆ.'
          : 'Thank you! Your review has been published.'
      );
    } catch {
      setErrorMsg(
        lang === 'kn'
          ? 'ನೆಟ್‌ವರ್ಕ್ ದೋಷ ಉಂಟಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'Network error while saving review. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formatReviewDate = (iso: string): string => {
    try {
      return new Intl.DateTimeFormat(lang === 'kn' ? 'kn-IN' : 'en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  return (
    <section id="reviews" className="py-10 sm:py-12 bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div className="max-w-2xl">
            <div className="text-[11px] sm:text-xs font-semibold text-blue-900 tracking-wide mb-1">
              {lang === 'kn'
                ? 'ಗುಂಡ್ಲುಪೇಟೆ ನಾಗರಿಕರ ವಿಶ್ವಾಸ'
                : 'Citizen Feedback · Gundlupet'}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight [text-wrap:balance]">
              {lang === 'kn'
                ? 'ಗ್ರಾಹಕರ ಅಭಿಪ್ರಾಯಗಳು (Customer Reviews)'
                : 'Citizen Reviews & Experience'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              {lang === 'kn'
                ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್‌ನಲ್ಲಿ ಸೇವೆ ಪಡೆದ ಗುಂಡ್ಲುಪೇಟೆ ಹಾಗೂ ಸುತ್ತಮುತ್ತಲಿನ ಗ್ರಾಮಗಳ ನಾಗರಿಕರ ನೈಜ ಅನುಭವಗಳು.'
                : 'Verified feedback submitted by citizens who visited Dhanya Enterprises in Gundlupet.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {totalCount > 0 && (
              <div className="px-3 py-1.5 rounded-md bg-amber-50 border border-amber-200 flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" aria-hidden="true" />
                <div className="tabular-nums text-xs">
                  <span className="text-sm font-bold text-slate-950">{averageRating}</span>
                  <span className="font-medium text-slate-600">
                    {' '}
                    / 5 ({totalCount}{' '}
                    {lang === 'kn' ? 'ಅಭಿಪ್ರಾಯಗಳು' : totalCount === 1 ? 'review' : 'reviews'})
                  </span>
                </div>
              </div>
            )}

            <a
              href={GOOGLE_REVIEWS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0A1E3D] hover:bg-blue-950 text-white text-xs font-semibold transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'kn' ? 'Google ನಲ್ಲಿ ವಿಮರ್ಶೆ ನೋಡಿ' : 'Rate on Google Maps'}
              </span>
              <ExternalLink className="w-3 h-3 text-slate-300 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Review Submission Form */}
          <div className="lg:col-span-5 bg-[#F7F9FC] rounded-xl border border-slate-200 p-4 sm:p-5">
            <div className="flex items-center gap-2.5 mb-3.5">
              <div className="w-8 h-8 rounded-md bg-[#0A1E3D] text-amber-300 flex items-center justify-center shrink-0">
                <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm sm:text-[15px] font-bold text-slate-900">
                  {lang === 'kn' ? 'ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ಬರೆಯಿರಿ' : 'Share Your Feedback'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lang === 'kn'
                    ? 'ನಮ್ಮ ಸೇವೆಯ ಬಗ್ಗೆ ನಿಮ್ಮ ಅನುಭವ ಹಂಚಿಕೊಳ್ಳಿ'
                    : 'Tell us about your visit to our center'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-800"
                >
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  {lang === 'kn' ? 'ನಕ್ಷತ್ರ ರೇಟಿಂಗ್ (Rating)' : 'Star Rating'}
                </label>
                <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setRating(starVal)}
                      aria-label={`${starVal} stars`}
                      className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                        starVal <= rating
                          ? 'bg-amber-50 border-amber-300 text-amber-500'
                          : 'bg-white border-slate-200 text-slate-300 hover:text-amber-400'
                      }`}
                    >
                      <Star
                        className={`w-5 h-5 ${starVal <= rating ? 'fill-amber-400' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-extrabold text-slate-800 tabular-nums">
                    {rating} / 5
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="revName"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    {lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು *' : 'Your Name *'}
                  </label>
                  <input
                    id="revName"
                    type="text"
                    required
                    maxLength={60}
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder={lang === 'kn' ? 'ಉದಾ: ಮಹೇಶ್ ಕುಮಾರ್' : 'e.g. Mahesh Kumar'}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  />
                </div>
                <div>
                  <label
                    htmlFor="revVillage"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    {lang === 'kn' ? 'ಗ್ರಾಮ / ಪಟ್ಟಣ *' : 'Village / Town *'}
                  </label>
                  <input
                    id="revVillage"
                    type="text"
                    required
                    maxLength={60}
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder={lang === 'kn' ? 'ಉದಾ: ಬೇಗೂರು / ಗುಂಡ್ಲುಪೇಟೆ' : 'e.g. Gundlupet'}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="revService"
                  className="block text-xs font-bold text-slate-800 mb-1"
                >
                  {lang === 'kn' ? 'ಪಡೆದ ಸೇವೆ' : 'Service Used'}
                </label>
                <select
                  id="revService"
                  value={serviceUsed}
                  onChange={(e) => setServiceUsed(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                >
                  {SERVICES.map((s) => {
                    const label = lang === 'kn' ? s.nameKn : s.nameEn;
                    return (
                      <option key={s.id} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label
                  htmlFor="revComment"
                  className="block text-xs font-bold text-slate-800 mb-1"
                >
                  {lang === 'kn' ? 'ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ *' : 'Your Review *'}
                </label>
                <textarea
                  id="revComment"
                  rows={3}
                  required
                  maxLength={400}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={
                    lang === 'kn'
                      ? 'ಕಚೇರಿ ಸೇವೆ, ವೇಗ ಮತ್ತು ಸಿಬ್ಬಂದಿಯ ಸಹಕಾರದ ಬಗ್ಗೆ ಬರೆಯಿರಿ...'
                      : 'Share how our service center helped with your application...'
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>
                  {lang === 'kn' ? 'ಅಭಿಪ್ರಾಯ ಪ್ರಕಟಿಸಿ' : 'Submit Review'}
                </span>
              </button>
            </form>
          </div>

          {/* Right: Submitted Reviews Grid */}
          <div className="lg:col-span-7">
            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-[#F3F6FA] p-10 flex items-center justify-center gap-2.5 text-sm font-bold text-slate-700">
                <Loader2 className="w-5 h-5 animate-spin text-blue-900" aria-hidden="true" />
                <span>
                  {lang === 'kn' ? 'ಅಭಿಪ್ರಾಯಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading citizen reviews...'}
                </span>
              </div>
            ) : reviews.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-[#F3F6FA] p-8 space-y-4">
                <h3 className="text-lg font-extrabold text-slate-950">
                  {lang === 'kn'
                    ? 'ನೀವೇ ಮೊದಲ ಅಭಿಪ್ರಾಯ ಬರೆಯಿರಿ!'
                    : 'Be the first citizen to leave a review'}
                </h3>
                <p className="text-sm font-medium text-slate-700 leading-relaxed">
                  {lang === 'kn'
                    ? 'ನಮ್ಮ ಗುಂಡ್ಲುಪೇಟೆ ಕೇಂದ್ರದಲ್ಲಿ ಪ್ಯಾನ್ ಕಾರ್ಡ್, ಪಹಣಿ, ಪಾಸ್‌ಪೋರ್ಟ್, ಬ್ಯಾಂಕಿಂಗ್ ಅಥವಾ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಸೇವೆ ಪಡೆದಿದ್ದರೆ, ಪಕ್ಕದ ಫಾರ್ಮ್ ಮೂಲಕ ನಿಮ್ಮ ನೈಜ ಅನುಭವವನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.'
                    : 'If you have visited Dhanya Enterprises in Gundlupet for PAN, RTC, Passport, Banking, or government application support, please share your genuine experience using the form.'}
                </p>
                <div className="pt-2">
                  <a
                    href={GOOGLE_REVIEWS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-extrabold text-blue-900 hover:underline"
                  >
                    <span>
                      {lang === 'kn'
                        ? 'Google Maps ನಲ್ಲಿ ಕಚೇರಿ ವಿಮರ್ಶೆಗಳನ್ನು ವೀಕ್ಷಿಸಿ →'
                        : 'View Google Maps reviews for Dhanya Enterprises →'}
                    </span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {reviews.slice(0, 6).map((rev) => (
                  <article
                    key={rev.reviewId}
                    className="rounded-lg border border-slate-200 bg-[#F7F9FC] p-4 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i <= rev.rating
                                  ? 'text-amber-500 fill-amber-400'
                                  : 'text-slate-300'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <span className="text-[10px] font-medium text-slate-500 tabular-nums">
                          {formatReviewDate(rev.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs sm:text-[13px] font-medium text-slate-800 leading-relaxed">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-slate-200/80">
                      <div className="text-xs font-bold text-slate-900">
                        {rev.reviewerName}
                      </div>
                      <div className="text-[11px] font-medium text-blue-900 mt-0.5">
                        {rev.village} · {rev.serviceUsed}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
