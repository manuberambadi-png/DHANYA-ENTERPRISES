import { SOCIAL_LINKS, SocialLinkItem } from '../data/servicesData';

export function WhatsAppIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} fill-current`}
      aria-hidden="true"
    >
      <path d="M12.04 2a9.94 9.94 0 0 0-8.57 14.98L2 22l5.17-1.36A9.94 9.94 0 1 0 12.04 2Zm0 18.17a8.21 8.21 0 0 1-4.19-1.15l-.3-.18-3.07.81.82-2.99-.2-.31a8.23 8.23 0 1 1 7.04 3.82Zm4.52-6.16c-.25-.12-1.47-.73-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.98-.14.17-.29.19-.54.06a6.75 6.75 0 0 1-1.99-1.23 7.45 7.45 0 0 1-1.38-1.71c-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.41-.56-.42h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.12.17 1.75 2.67 4.24 3.74.59.26 1.06.41 1.42.53.6.19 1.14.16 1.57.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.07-.1-.23-.17-.48-.29Z" />
    </svg>
  );
}

function SocialIcon({ id }: { id: SocialLinkItem['id'] }) {
  switch (id) {
    case 'whatsapp':
      return <WhatsAppIcon className="w-4 h-4" />;
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5H16.5V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.5v3h2.6V21h3.4z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg
          viewBox="0 0 24 24"
          className="w-4 h-4 stroke-current fill-none"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.2 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81ZM9.55 15.57V8.43L15.82 12l-6.27 3.57Z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
  }
}

interface SocialLinksProps {
  variant?: 'light' | 'dark';
}

const SOCIAL_ICON_STYLE: Record<
  SocialLinkItem['id'],
  { bg: string; depth: string }
> = {
  whatsapp: {
    bg: 'bg-gradient-to-br from-[#22C55E] to-[#15803D]',
    depth: '#0E4F26',
  },
  youtube: {
    bg: 'bg-gradient-to-br from-[#EF4444] to-[#B91C1C]',
    depth: '#7F1D1D',
  },
  facebook: {
    bg: 'bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8]',
    depth: '#1E3A8A',
  },
  instagram: {
    bg: 'bg-gradient-to-br from-[#EC4899] via-[#EA4B0E] to-[#F59E0B]',
    depth: '#9D174D',
  },
  linkedin: {
    bg: 'bg-gradient-to-br from-[#0EA5E9] to-[#0369A1]',
    depth: '#0C4A6E',
  },
  x: {
    bg: 'bg-gradient-to-br from-[#334155] to-[#0F172A]',
    depth: '#020617',
  },
};

export function SocialLinks({ variant = 'light' }: SocialLinksProps) {
  return (
    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
      {SOCIAL_LINKS.map((item, idx) => {
        const iconTheme = SOCIAL_ICON_STYLE[item.id];
        return (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${item.label} - ${item.handle}`}
            className={`group inline-flex items-center gap-2.5 pl-2 pr-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 social-btn-3d ${
              variant === 'dark'
                ? 'social-btn-3d-dark text-white hover:text-[#FBBF24]'
                : 'text-slate-900 hover:text-[#0B3C8C]'
            }`}
          >
            <span
              style={{ ['--social-depth' as string]: iconTheme.depth }}
              className={`social-icon-3d w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${iconTheme.bg}`}
            >
              <span
                style={{ animationDelay: `${idx * 0.22}s` }}
                className="icon-blink inline-flex items-center justify-center"
              >
                <SocialIcon id={item.id} />
              </span>
            </span>
            <span className="truncate">{item.label}</span>
          </a>
        );
      })}
    </div>
  );
}
