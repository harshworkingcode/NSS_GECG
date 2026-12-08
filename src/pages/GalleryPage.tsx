import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublishedAlbums, fetchPublishedGalleryItems } from '../firebase/services';
import type { GalleryAlbum, GalleryItem } from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState, PaginationBar } from '../components/PageFeedback';
import { paginateList, resolveAdaptivePageSize, type NetworkConnectionLike } from '../utils/performance';
import { extractYouTubeEmbedUrl } from '../utils/validation';

export const GALLERY_CATEGORIES = [
  'Blood Donation',
  'Plantation',
  'Cleanliness',
  'Awareness',
  'Celebrations',
  'Workshops',
  'Community Service',
  'Other Activities',
];

export const GalleryPage: React.FC = () => {
  const { t, pickText } = useI18n();
  const pageStep = useMemo(() => {
    const conn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: NetworkConnectionLike }).connection
        : undefined;
    return resolveAdaptivePageSize(9, conn);
  }, []);

  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [itemsLoaded, setItemsLoaded] = useState(false);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState(false);
  const [selectedAlbum, setSelectedAlbum] = useState<GalleryAlbum | null>(null);
  const [mediaTab, setMediaTab] = useState<'photos' | 'videos'>('photos');
  const [category, setCategory] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [visibleAlbumsCount, setVisibleAlbumsCount] = useState(pageStep);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [albumsError, setAlbumsError] = useState(false);

  const loadAlbums = useCallback(async () => {
    setLoading(true);
    setAlbumsError(false);
    try {
      const alb = await fetchPublishedAlbums(60);
      setAlbums(alb);
    } catch {
      setAlbumsError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const ensureGalleryItemsLoaded = useCallback(async () => {
    if (itemsLoaded || itemsLoading) return;
    setItemsLoading(true);
    setItemsError(false);
    try {
      const itm = await fetchPublishedGalleryItems(180);
      setItems(itm);
      setItemsLoaded(true);
    } catch {
      setItemsError(true);
    } finally {
      setItemsLoading(false);
    }
  }, [itemsLoaded, itemsLoading]);

  useEffect(() => {
    void loadAlbums();
  }, [loadAlbums]);

  useEffect(() => {
    if (selectedAlbum || mediaTab === 'videos') {
      void ensureGalleryItemsLoaded();
    }
  }, [selectedAlbum, mediaTab, ensureGalleryItemsLoaded]);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem]);

  const filteredAlbums = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return albums.filter((a) => {
      if (category !== 'ALL' && a.category !== category) return false;
      if (q && !`${a.title} ${a.titleHi || ''} ${a.description || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [albums, category, searchTerm]);

  const albumPagination = useMemo(
    () => paginateList(filteredAlbums, visibleAlbumsCount),
    [filteredAlbums, visibleAlbumsCount]
  );

  const albumItems = useMemo(() => {
    if (!selectedAlbum) return [];
    return items.filter((i) => i.albumId === selectedAlbum.id && i.mediaType === 'image');
  }, [items, selectedAlbum]);

  const videoItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((i) => {
      if (i.mediaType !== 'video') return false;
      if (category !== 'ALL' && i.category !== category) return false;
      if (q && !`${i.caption} ${i.captionHi || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, category, searchTerm]);

  return (
    <div className="bg-white min-h-[75vh]">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.gallery.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.gallery.pageSubtitle}</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {/* Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="grid grid-cols-2 sm:inline-flex bg-[#F3F5F7] p-1.5 rounded-lg w-full md:w-auto gap-1" role="group" aria-label="Gallery media type">
            <button
              type="button"
              aria-pressed={mediaTab === 'photos'}
              onClick={() => {
                setMediaTab('photos');
                setSelectedAlbum(null);
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors min-h-[36px] cursor-pointer ${
                mediaTab === 'photos' ? 'bg-white text-[#14213D] shadow-xs' : 'text-[#4B5563] hover:text-[#14213D]'
              }`}
            >
              {t.gallery.photosTab}
            </button>
            <button
              type="button"
              aria-pressed={mediaTab === 'videos'}
              onClick={() => {
                setMediaTab('videos');
                setSelectedAlbum(null);
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors min-h-[36px] cursor-pointer ${
                mediaTab === 'videos' ? 'bg-white text-[#14213D] shadow-xs' : 'text-[#4B5563] hover:text-[#14213D]'
              }`}
            >
              {t.gallery.videosTab}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <label htmlFor="gallery-search" className="sr-only">
                {t.gallery.searchPlaceholder}
              </label>
              <input
                id="gallery-search"
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setVisibleAlbumsCount(pageStep);
                }}
                placeholder={t.gallery.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
              />
            </div>
            <label htmlFor="gallery-cat" className="sr-only">
              {t.common.filter}
            </label>
            <select
              id="gallery-cat"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setVisibleAlbumsCount(pageStep);
              }}
              className="px-3 py-2 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
            >
              <option value="ALL">{t.gallery.allCategories}</option>
              {GALLERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-52 bg-[#F3F5F7] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : albumsError && mediaTab === 'photos' && !selectedAlbum ? (
          <div className="mt-10">
            <DataErrorState onRetry={() => void loadAlbums()} />
          </div>
        ) : mediaTab === 'videos' ? (
          itemsLoading ? (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2].map((n) => (
                <div key={n} className="h-64 bg-[#F3F5F7] rounded-xl animate-pulse" />
              ))}
            </div>
          ) : itemsError ? (
            <div className="mt-10">
              <DataErrorState
                onRetry={() => {
                  setItemsLoaded(false);
                  void ensureGalleryItemsLoaded();
                }}
              />
            </div>
          ) : videoItems.length === 0 ? (
            <div className="mt-10 bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
              {t.gallery.emptyState}
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
              {videoItems.map((vid) => {
                const embed = extractYouTubeEmbedUrl(vid.url);
                return (
                  <div key={vid.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    {embed ? (
                      <iframe
                        src={embed}
                        title={pickText(vid.caption, vid.captionHi)}
                        loading="lazy"
                        className="w-full aspect-video"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <div className="aspect-video bg-[#F3F5F7] flex items-center justify-center p-6 text-xs text-[#6B7280]">
                        Video link unavailable for embed
                      </div>
                    )}
                    <div className="p-4">
                      <p className="text-xs text-[#D71920] font-medium">{vid.category}</p>
                      <p className="mt-1 text-sm font-medium text-[#14213D]">
                        {pickText(vid.caption, vid.captionHi)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : selectedAlbum ? (
          <div className="mt-8">
            <button
              type="button"
              onClick={() => setSelectedAlbum(null)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14213D] hover:text-[#D71920]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{t.gallery.backToAlbums}</span>
            </button>
            <div className="mt-4 pb-5 border-b border-slate-200">
              <p className="text-xs text-[#6B7280] tabular-nums">
                {selectedAlbum.category} · {selectedAlbum.eventDate}
              </p>
              <h2 className="mt-1 font-heading text-2xl font-bold text-[#14213D]">
                {pickText(selectedAlbum.title, selectedAlbum.titleHi)}
              </h2>
              {selectedAlbum.description && (
                <p className="mt-2 text-sm text-[#6B7280]">{selectedAlbum.description}</p>
              )}
            </div>

            {itemsLoading ? (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-52 bg-[#F3F5F7] rounded-lg animate-pulse" />
                ))}
              </div>
            ) : itemsError ? (
              <div className="mt-8">
                <DataErrorState
                  onRetry={() => {
                    setItemsLoaded(false);
                    void ensureGalleryItemsLoaded();
                  }}
                />
              </div>
            ) : albumItems.length === 0 ? (
              <div className="mt-8 bg-[#F3F5F7] border border-slate-200 rounded-xl p-8 text-center text-sm text-[#6B7280]">
                {t.gallery.emptyState}
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {albumItems.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setLightboxItem(photo)}
                    className="group text-left bg-white border border-slate-200 rounded-lg overflow-hidden focus-visible:ring-2 focus-visible:ring-[#14213D]"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-[#F3F5F7]">
                      <SafeImage
                        src={photo.url}
                        alt={pickText(photo.caption, photo.captionHi)}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      />
                    </div>
                    <p className="p-3 text-xs text-[#252525] line-clamp-2">
                      {pickText(photo.caption, photo.captionHi)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : albumPagination.visibleItems.length === 0 ? (
          <div className="mt-10 bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
            {t.gallery.emptyState}
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {albumPagination.visibleItems.map((album) => (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => setSelectedAlbum(album)}
                  className="text-left group bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#F3F5F7]">
                    <SafeImage
                      src={album.coverImage}
                      alt={pickText(album.title, album.titleHi)}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-[#6B7280] tabular-nums">
                      <span className="font-semibold text-[#D71920]">{album.category}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {album.eventDate}
                    </p>
                    <h2 className="mt-1.5 font-heading text-lg font-semibold text-[#14213D]">
                      {pickText(album.title, album.titleHi)}
                    </h2>
                  </div>
                </button>
              ))}
            </div>

            <PaginationBar
              visibleCount={albumPagination.visibleCount}
              totalItems={albumPagination.totalItems}
              hasMore={albumPagination.hasMore}
              onLoadMore={() => setVisibleAlbumsCount((prev) => prev + pageStep)}
            />
          </>
        )}
      </section>

      {/* Lightbox */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Full screen image viewer"
          onClick={() => setLightboxItem(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxItem(null)}
            aria-label={t.common.close}
            className="absolute top-4 right-4 p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-5xl w-full flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxItem.url}
              alt={pickText(lightboxItem.caption, lightboxItem.captionHi)}
              referrerPolicy="no-referrer"
              className="max-h-[80vh] w-auto object-contain rounded-lg"
            />
            <p className="mt-4 text-sm text-white text-center max-w-2xl">
              {pickText(lightboxItem.caption, lightboxItem.captionHi)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
