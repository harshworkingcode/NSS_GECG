import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface DataErrorStateProps {
  message?: string | null;
  onRetry: () => void;
}

export const DataErrorState: React.FC<DataErrorStateProps> = ({ message, onRetry }) => {
  const { lang } = useI18n();
  const title = lang === 'hi' ? 'डेटा लोड करने में समस्या आई' : 'Unable to load records right now';
  const defaultBody =
    lang === 'hi'
      ? 'कृपया अपना इंटरनेट कनेक्शन जांचें और पुनः प्रयास करें।'
      : 'Please check your internet connection and try again.';
  const retryLabel = lang === 'hi' ? 'पुनः प्रयास करें' : 'Retry';

  return (
    <div
      role="alert"
      className="bg-red-50/70 border border-red-200 rounded-xl p-6 sm:p-8 text-center max-w-xl mx-auto"
    >
      <AlertCircle className="w-7 h-7 text-[#D71920] mx-auto mb-2.5" aria-hidden="true" />
      <h2 className="font-heading text-base font-bold text-[#14213D]">{title}</h2>
      <p className="mt-1.5 text-sm text-[#4B5563]">{message || defaultBody}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
      >
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{retryLabel}</span>
      </button>
    </div>
  );
};

interface PaginationBarProps {
  visibleCount: number;
  totalItems: number;
  hasMore: boolean;
  onLoadMore: () => void;
  loadMoreLabel?: string;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  visibleCount,
  totalItems,
  hasMore,
  onLoadMore,
  loadMoreLabel,
}) => {
  const { lang, t } = useI18n();
  if (totalItems === 0) return null;

  const summary =
    lang === 'hi'
      ? `${totalItems} में से ${visibleCount} प्रदर्शित`
      : `Showing ${visibleCount} of ${totalItems}`;

  return (
    <div className="mt-8 flex flex-col items-center gap-3">
      <p className="text-xs text-[#6B7280] tabular-nums">{summary}</p>
      {hasMore && (
        <button
          type="button"
          onClick={onLoadMore}
          className="px-6 py-2.5 border border-[#14213D] text-[#14213D] text-sm font-semibold rounded-md hover:bg-[#F3F5F7] transition-colors"
        >
          {loadMoreLabel || t.activities.loadMore}
        </button>
      )}
    </div>
  );
};

export const PageRouteSkeleton: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6" aria-busy="true" aria-label="Loading page">
    <div className="h-24 bg-[#F3F5F7] rounded-xl animate-pulse" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="h-56 bg-[#F3F5F7] rounded-lg animate-pulse" />
      <div className="h-56 bg-[#F3F5F7] rounded-lg animate-pulse" />
      <div className="h-56 bg-[#F3F5F7] rounded-lg animate-pulse" />
    </div>
  </div>
);
