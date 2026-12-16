import { WifiOff } from 'lucide-react';
import { Language } from '../data/servicesData';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  lang: Language;
}

export function OfflineIndicator({ lang }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#0A1E3D] border border-amber-400 px-3.5 py-2 text-xs font-extrabold text-amber-300 shadow-lg"
    >
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
      <span>
        {lang === 'kn'
          ? 'ಆಫ್‌ಲೈನ್ ಮೋಡ್ — ಉಳಿಸಿದ ಮಾಹಿತಿ ಲಭ್ಯವಿದೆ'
          : 'Offline Mode — Cached information available'}
      </span>
    </div>
  );
}
