import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { useMerchandiseCart } from '../context/MerchandiseContext';
import { useI18n } from '../i18n/I18nContext';
import { formatINR } from '../utils/store';
import { SafeImage } from './SafeImage';

export const CartDrawer: React.FC = () => {
  const { items, itemCount, subtotalINR, drawerOpen, setDrawerOpen, updateQuantity, removeItem } =
    useMerchandiseCart();
  const { t, pickText } = useI18n();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#14213D]/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.store.cartTitle}
    >
      <div
        className="flex-1"
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#14213D]" aria-hidden="true" />
            <h2 className="font-heading text-base font-bold text-[#14213D]">
              {t.store.cartTitle} ({itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label={t.common.close}
            className="p-2 rounded-md text-[#6B7280] hover:text-[#14213D] hover:bg-[#F3F5F7] min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-slate-300 mb-3" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#14213D]">{t.store.emptyCartTitle}</p>
              <p className="text-xs text-[#6B7280] mt-1 max-w-xs">{t.store.emptyCartBody}</p>
              <Link
                to="/merchandise"
                onClick={() => setDrawerOpen(false)}
                className="mt-5 px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
              >
                {t.store.browseStore}
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {items.map((item) => (
                <div key={item.key} className="py-4 flex gap-3.5">
                  <div className="w-16 h-16 rounded-md overflow-hidden border border-slate-200 bg-[#F3F5F7] shrink-0">
                    <SafeImage
                      src={item.imageUrl}
                      alt={pickText(item.name, item.nameHi)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-heading text-sm font-semibold text-[#14213D] truncate">
                      {pickText(item.name, item.nameHi)}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      {item.size} · {item.color}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-slate-200 rounded-md">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.key, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="p-1.5 text-[#14213D] hover:bg-[#F3F5F7]"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold tabular-nums text-[#14213D]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.key, item.quantity + 1)}
                          disabled={item.quantity >= item.maxStock}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="p-1.5 text-[#14213D] hover:bg-[#F3F5F7] disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#14213D] tabular-nums">
                          {formatINR(item.priceINR * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(item.key)}
                          aria-label={`Remove ${item.name}`}
                          className="p-1 text-[#6B7280] hover:text-[#D71920]"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-5 border-t border-slate-200 bg-[#F3F5F7] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-[#6B7280]">{t.store.subtotal}</span>
              <span className="font-heading text-base font-bold text-[#14213D] tabular-nums">
                {formatINR(subtotalINR)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/merchandise?tab=cart"
                onClick={() => setDrawerOpen(false)}
                className="px-4 py-2.5 text-center border border-[#14213D] text-[#14213D] bg-white text-xs font-semibold rounded-md hover:bg-slate-50 transition-colors"
              >
                {t.store.viewCart}
              </Link>
              <Link
                to="/merchandise?tab=checkout"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] transition-colors"
              >
                <span>{t.store.checkout}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
