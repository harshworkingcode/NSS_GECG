import React, { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { isSafeUrl } from '../utils/validation';
import { buildResponsiveImageSources } from '../utils/performance';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  priority?: boolean;
  sizes?: string;
}

export const SafeImage: React.FC<SafeImageProps> = React.memo(
  ({
    src,
    alt,
    className = 'w-full h-48 object-cover',
    fallbackLabel,
    priority = false,
    sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  }) => {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
      setFailed(false);
    }, [src]);

    if (!src || !src.trim() || !isSafeUrl(src) || failed) {
      return (
        <div
          className={`${className} bg-[#F3F5F7] border border-slate-200 flex flex-col items-center justify-center text-center p-4`}
          role="img"
          aria-label={alt}
        >
          <ImageIcon className="w-7 h-7 text-[#14213D]/40 mb-2" aria-hidden="true" />
          <span className="text-xs font-medium text-[#6B7280] line-clamp-2 max-w-[220px]">
            {fallbackLabel || alt}
          </span>
        </div>
      );
    }

    const responsive = buildResponsiveImageSources(src);
    const loadingAttr = priority ? 'eager' : 'lazy';
    const decodingAttr = priority ? 'sync' : 'async';

    if (responsive.isOptimizedLocalAsset && responsive.webpSrcSet && responsive.jpegSrcSet) {
      return (
        <picture className="block w-full h-full">
          <source type="image/webp" srcSet={responsive.webpSrcSet} sizes={sizes} />
          <source type="image/jpeg" srcSet={responsive.jpegSrcSet} sizes={sizes} />
          <img
            src={responsive.fallbackSrc}
            alt={alt}
            loading={loadingAttr}
            decoding={decodingAttr}
            fetchPriority={priority ? 'high' : 'auto'}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={className}
          />
        </picture>
      );
    }

    return (
      <img
        src={responsive.fallbackSrc}
        alt={alt}
        loading={loadingAttr}
        decoding={decodingAttr}
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }
);

SafeImage.displayName = 'SafeImage';
