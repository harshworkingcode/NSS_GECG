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
  variant?: 'header' | 'footer';
}

/**
 * Renders the official dual institutional lockup:
 * [ NSS LOGO ] [ COLLEGE LOGO ] | National Service Scheme / Government Engineering College Godda
 */
export const InstitutionalBrandLockup: React.FC<InstitutionalBrandLockupProps> = ({
  nssLogoUrl,
  collegeLogoUrl,
  darkSurface = false,
  compact = false,
  variant = 'header',
}) => {
  const nssSrc =
    nssLogoUrl && nssLogoUrl.trim() && isSafeUrl(nssLogoUrl) ? nssLogoUrl.trim() : OFFICIAL_NSS_LOGO;
  const collegeSrc =
    collegeLogoUrl && collegeLogoUrl.trim() && isSafeUrl(collegeLogoUrl)
      ? collegeLogoUrl.trim()
      : OFFICIAL_COLLEGE_LOGO;

  const isHeader = variant === 'header';
  const logoSize = isHeader
    ? 'w-9 h-9 sm:w-10 sm:h-10 md:w-9 md:h-9 lg:w-11 lg:h-11'
    : compact
    ? 'w-9 h-9'
    : 'w-9 h-9 sm:w-10 sm:h-10';
  const dividerClass = darkSurface ? 'bg-white/30' : 'bg-slate-300';
  const primaryText = darkSurface ? 'text-white' : 'text-[#14213D]';
  const secondaryText = darkSurface ? 'text-slate-300' : 'text-[#4B5563]';

  return (
    <div className="flex items-center gap-2 sm:gap-2.5 lg:gap-3 min-w-0 max-w-full">
      <div className="inline-flex items-center gap-1.5 sm:gap-2 shrink-0">
        <img
          src={nssSrc}
          alt="National Service Scheme (NSS) Logo"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`${logoSize} object-contain rounded-full bg-white p-0.5 shrink-0`}
        />
        <img
          src={collegeSrc}
          alt="Government Engineering College Godda Logo"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`${logoSize} object-contain rounded-full bg-white p-0.5 shrink-0`}
        />
      </div>

      <span
        className={`w-px ${isHeader ? 'h-8 sm:h-9 lg:h-10' : 'h-8'} ${dividerClass} shrink-0`}
        aria-hidden="true"
      />

      <div className="min-w-0 flex-1 leading-tight">
        <p
          className={`font-heading ${
            isHeader
              ? 'text-[15px] sm:text-base md:text-[15px] lg:text-[19px] xl:text-[20px] font-bold'
              : 'text-sm font-semibold'
          } tracking-tight ${primaryText} truncate sm:whitespace-normal`}
        >
          National Service Scheme
        </p>
        <p
          className={`${
            isHeader
              ? 'text-[11px] sm:text-xs md:text-[11px] lg:text-[13px]'
              : 'text-xs'
          } font-medium ${secondaryText} truncate sm:whitespace-normal`}
        >
          Government Engineering College Godda
        </p>
      </div>
    </div>
  );
};
