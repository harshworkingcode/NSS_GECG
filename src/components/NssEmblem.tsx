import React from 'react';
import { isSafeUrl } from '../utils/validation';

export const OFFICIAL_NSS_LOGO = '/assets/aistudio/image_603871f0.png';
export const OFFICIAL_COLLEGE_LOGO = '/assets/aistudio/image_4b31e493.png';

interface NssEmblemProps {
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const NssEmblem: React.FC<NssEmblemProps> = ({ logoUrl, size = 'md' }) => {
  const dim = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-16 h-16' : 'w-11 h-11';
  const resolved = logoUrl && logoUrl.trim() && isSafeUrl(logoUrl) ? logoUrl.trim() : OFFICIAL_NSS_LOGO;

  return (
    <img
      src={resolved}
      alt="Official National Service Scheme (NSS) Logo"
      referrerPolicy="no-referrer"
      className={`${dim} object-contain rounded-full bg-white shrink-0`}
    />
  );
};

interface InstitutionalBrandLockupProps {
  nssLogoUrl?: string;
  collegeLogoUrl?: string;
  darkSurface?: boolean;
  compact?: boolean;
}

/**
 * Renders the mandatory dual institutional emblem lockup:
 * Official NSS Logo first -> translucent vertical divider -> College Logo,
 * paired with unstretched institutional typography.
 */
export const InstitutionalBrandLockup: React.FC<InstitutionalBrandLockupProps> = ({
  nssLogoUrl,
  collegeLogoUrl,
  darkSurface = false,
  compact = false,
}) => {
  const nssSrc =
    nssLogoUrl && nssLogoUrl.trim() && isSafeUrl(nssLogoUrl) ? nssLogoUrl.trim() : OFFICIAL_NSS_LOGO;
  const collegeSrc =
    collegeLogoUrl && collegeLogoUrl.trim() && isSafeUrl(collegeLogoUrl)
      ? collegeLogoUrl.trim()
      : OFFICIAL_COLLEGE_LOGO;

  const logoSize = compact ? 'w-8 h-8' : 'w-7 h-7 sm:w-10 sm:h-10';
  const dividerClass = darkSurface ? 'bg-white/30' : 'bg-slate-300/75';
  const primaryText = darkSurface ? 'text-white' : 'text-[#14213D]';
  const secondaryText = darkSurface ? 'text-slate-200' : 'text-[#D71920]';

  return (
    <div className="flex items-center gap-2 sm:gap-3 min-w-0 max-w-full">
      <div className="inline-flex items-center gap-1.5 sm:gap-2 shrink-0">
        <img
          src={nssSrc}
          alt="National Service Scheme (NSS) Emblem"
          referrerPolicy="no-referrer"
          className={`${logoSize} object-contain rounded-full bg-white p-0.5 shrink-0`}
        />
        <span className={`w-px h-6 sm:h-7 ${dividerClass} shrink-0`} aria-hidden="true" />
        <img
          src={collegeSrc}
          alt="Government Engineering College Godda Emblem"
          referrerPolicy="no-referrer"
          className={`${logoSize} object-contain rounded-full bg-white p-0.5 shrink-0`}
        />
      </div>

      <div className="min-w-0 flex-1 leading-[1.18]">
        <p
          className={`font-heading text-[10px] sm:text-xs font-bold tracking-tight break-words ${primaryText}`}
        >
          GOVERNMENT ENGINEERING COLLEGE GODDA
        </p>
        <p
          className={`text-[9.5px] sm:text-[11px] font-semibold tracking-wide break-words ${secondaryText}`}
        >
          NATIONAL SERVICE SCHEME (NSS)
        </p>
      </div>
    </div>
  );
};
