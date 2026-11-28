import React from 'react';
import { isSafeUrl } from '../utils/validation';

interface NssEmblemProps {
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  showPlaceholderCaption?: boolean;
}

export const NssEmblem: React.FC<NssEmblemProps> = ({
  logoUrl,
  size = 'md',
  showPlaceholderCaption = false,
}) => {
  const dim = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-20 h-20' : 'w-11 h-11';

  if (logoUrl && logoUrl.trim() && isSafeUrl(logoUrl)) {
    return (
      <img
        src={logoUrl}
        alt="Official NSS GEC Godda Emblem"
        referrerPolicy="no-referrer"
        className={`${dim} rounded-full object-contain bg-white border border-slate-200 shrink-0`}
      />
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <div
        className={`${dim} rounded-full border-2 border-[#14213D] bg-white flex items-center justify-center relative shrink-0`}
        title="NSS Logo Placeholder — Official NSS emblem to be uploaded in Admin Settings"
        role="img"
        aria-label="NSS Emblem Placeholder"
      >
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5" aria-hidden="true">
          <circle cx="32" cy="32" r="28" fill="none" stroke="#D71920" strokeWidth="3.5" />
          <circle cx="32" cy="32" r="19" fill="none" stroke="#14213D" strokeWidth="2.5" />
          <circle cx="32" cy="32" r="4" fill="#D71920" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <line
              key={angle}
              x1="32"
              y1="32"
              x2={32 + 18 * Math.cos((angle * Math.PI) / 180)}
              y2={32 + 18 * Math.sin((angle * Math.PI) / 180)}
              stroke="#14213D"
              strokeWidth="1.8"
            />
          ))}
        </svg>
      </div>
      {showPlaceholderCaption && (
        <span className="text-[11px] text-[#6B7280] leading-tight max-w-[160px]">
          Official NSS logo placeholder (upload in Admin Settings)
        </span>
      )}
    </div>
  );
};
