import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageSearch, Search, ShoppingBag } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useMerchandiseCart } from '../context/MerchandiseContext';
import {
  DEFAULT_STORE_SETTINGS,
  fetchActiveMerchandiseProducts,
  getSiteContentDoc,
} from '../firebase/services';
import type { MerchandiseProduct, StoreSettings } from '../types/nss';
import { formatINR } from '../utils/store';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState } from '../components/PageFeedback';

export const STORE_CATEGORIES = ['Apparel', 'Accessories', 'Volunteer Kit', 'Stationery'];

export const MerchandisePage: React.FC = () => {
  const { t, pickText } = useI18n();
  const { addItem } = useMerchandiseCart();
  const [products, setProducts] = useState<MerchandiseProduct[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadStore = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [prods, cfg] = await Promise.all([
        fetchActiveMerchandiseProducts(80),
        getSiteContentDoc<StoreSettings>('storeSettings', DEFAULT_STORE_SETTINGS),
      ]);
      setProducts(prods);
      setStoreSettings(cfg);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false;
      if (q) {
        const hay = `${p.name} ${p.nameHi || ''} ${p.category} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, category, search]);

  return (
    <div className="bg-white min-h-[70vh]">
      <section className="bg-[#14213D] text-white py-12 border-b border-[#1E3158]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D4A017]">
              {t.brand.institutionUpper}
            </p>
            <h1 className="mt-2 font-heading text-3xl sm:text-4xl font-bold text-white">
              {t.store.pageTitle}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-2xl">
              {t.store.pageSubtitle}
            </p>
          </div>
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/30 text-white text-xs font-semibold rounded-md hover:bg-white/10 transition-colors whitespace-nowrap self-start md:self-auto"
          >
            <PackageSearch className="w-4 h-4" aria-hidden="true" />
            <span>{t.nav.orders}</span>
          </Link>
        </div>
      </section>

      {storeSettings.testMode && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs text-center">
          {t.store.testModeBanner}
        </div>
      )}

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {!storeSettings.storeEnabled ? (
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
            The official NSS merchandise store is currently paused by unit administration.
          </div>
        ) : (
          <>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap gap-1.5 p-1 bg-[#F3F5F7] rounded-lg">
                <button
                  type="button"
                  onClick={() => setCategory('ALL')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    category === 'ALL'
                      ? 'bg-white text-[#14213D] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#14213D]'
                  }`}
                >
                  {t.store.allCategories}
                </button>
                {STORE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      category === cat
                        ? 'bg-white text-[#14213D] shadow-xs'
                        : 'text-[#6B7280] hover:text-[#14213D]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-72">
                <Search
                  className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.store.searchPlaceholder}
                  aria-label={t.store.searchPlaceholder}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#14213D]"
                />
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-80 bg-[#F3F5F7] border border-slate-200 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : error ? (
              <DataErrorState onRetry={() => void loadStore()} />
            ) : filtered.length === 0 ? (
              <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
                {t.store.emptyState}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filtered.map((product) => {
                  const defaultSize = product.sizes?.[0] || 'Free Size';
                  const defaultColor = product.colors?.[0] || 'Official Navy';
                  return (
                    <article
                      key={product.id}
                      className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                    >
                      <Link
                        to={`/merchandise/${product.slug || product.id}`}
                        className="aspect-[4/3] bg-[#F3F5F7] overflow-hidden block"
                      >
                        <SafeImage
                          src={product.images?.[0]}
                          alt={pickText(product.name, product.nameHi)}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                          sizes="(max-width: 768px) 100vw, 33vw"
                        />
                      </Link>
                      <div className="p-5 flex-1 flex flex-col">
                        <div className="flex items-center justify-between text-xs text-[#6B7280]">
                          <span className="uppercase tracking-wider">{product.category}</span>
                          <span
                            className={
                              product.totalStock > 0
                                ? 'text-emerald-700 font-medium'
                                : 'text-[#D71920] font-medium'
                            }
                          >
                            {product.totalStock > 0 ? t.store.inStock : t.store.outOfStock}
                          </span>
                        </div>
                        <Link
                          to={`/merchandise/${product.slug || product.id}`}
                          className="mt-1.5 font-heading text-base font-semibold text-[#14213D] hover:text-[#D71920]"
                        >
                          {pickText(product.name, product.nameHi)}
                        </Link>
                        <p className="mt-2 text-xs text-[#6B7280] line-clamp-2 flex-1">
                          {pickText(product.description, product.descriptionHi)}
                        </p>
                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                          <span className="font-heading text-base font-bold text-[#14213D] tabular-nums">
                            {formatINR(product.priceINR)}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={product.totalStock <= 0}
                              onClick={() => addItem(product, defaultSize, defaultColor, 1)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] disabled:opacity-45 transition-colors whitespace-nowrap"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.store.addToCart}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
