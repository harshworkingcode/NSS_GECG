import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Minus, Plus, ShoppingBag, Truck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useMerchandiseCart } from '../context/MerchandiseContext';
import { fetchMerchandiseProductBySlugOrId } from '../firebase/services';
import type { MerchandiseProduct } from '../types/nss';
import { formatINR, resolveVariantStock } from '../utils/store';
import { SafeImage } from '../components/SafeImage';
import { applyDocumentSeoOverrides } from '../components/SeoManager';

export const MerchandiseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { lang, t, pickText } = useI18n();
  const { addItem } = useMerchandiseCart();
  const [product, setProduct] = useState<MerchandiseProduct | null>(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProduct = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const found = await fetchMerchandiseProductBySlugOrId(id);
      setProduct(found);
      if (found) {
        setSelectedSize(found.sizes?.[0] || 'Free Size');
        setSelectedColor(found.colors?.[0] || 'Official Navy');
        setSelectedImageIdx(0);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  useEffect(() => {
    if (!product) return;
    applyDocumentSeoOverrides({
      pathname: `/merchandise/${product.slug || product.id}`,
      lang,
      title: pickText(product.name, product.nameHi),
      description: pickText(product.description, product.descriptionHi),
      image: product.images?.[0],
    });
  }, [product, lang, pickText]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-96 bg-[#F3F5F7] border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-heading text-2xl font-bold text-[#14213D]">Merchandise Not Found</h1>
        <Link
          to="/merchandise"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.store.backToStore}</span>
        </Link>
      </div>
    );
  }

  const availableStock = resolveVariantStock(product, selectedSize, selectedColor);

  const handleAdd = () => {
    const res = addItem(product, selectedSize, selectedColor, quantity);
    setFeedback(res.ok ? t.store.addedToCart : res.message || t.store.outOfStock);
    window.setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="bg-white py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <Link
          to="/merchandise"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:text-[#D71920]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.store.backToStore}</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Product Visuals */}
          <div className="lg:col-span-6 space-y-3">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-[#F3F5F7]">
              <SafeImage
                src={product.images?.[selectedImageIdx] || product.images?.[0]}
                alt={pickText(product.name, product.nameHi)}
                className="w-full h-full object-cover"
              />
            </div>
            {product.images && product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {product.images.map((imgUrl, idx) => (
                  <button
                    key={imgUrl + idx}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`aspect-[4/3] rounded-lg overflow-hidden border transition-colors ${
                      selectedImageIdx === idx ? 'border-[#D71920]' : 'border-slate-200'
                    }`}
                  >
                    <SafeImage
                      src={imgUrl}
                      alt={`${product.name} preview ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase Module */}
          <div className="lg:col-span-6 border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 bg-white">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                <span className="uppercase tracking-wider font-medium text-[#14213D]">
                  {product.category}
                </span>
                {product.badgeText && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{product.badgeText}</span>
                  </>
                )}
              </div>
              <h1 className="mt-2 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
                {pickText(product.name, product.nameHi)}
              </h1>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="font-heading text-2xl font-bold text-[#14213D] tabular-nums">
                  {formatINR(product.priceINR)}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    availableStock > 0 ? 'text-emerald-700' : 'text-[#D71920]'
                  }`}
                >
                  {availableStock > 0
                    ? `${t.store.inStock} (${availableStock})`
                    : t.store.outOfStock}
                </span>
              </div>
            </div>

            <p className="text-sm text-[#252525] leading-relaxed">
              {pickText(product.description, product.descriptionHi)}
            </p>

            {/* Size Selection */}
            {product.sizes && product.sizes.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[#14213D] mb-2">{t.store.sizeLabel}</p>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors ${
                        selectedSize === size
                          ? 'border-[#14213D] bg-[#14213D] text-white'
                          : 'border-slate-300 text-[#252525] hover:border-[#14213D]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Color Selection */}
            {product.colors && product.colors.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[#14213D] mb-2">{t.store.colorLabel}</p>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors ${
                        selectedColor === color
                          ? 'border-[#14213D] bg-[#14213D] text-white'
                          : 'border-slate-300 text-[#252525] hover:border-[#14213D]'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Add to Cart */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <div className="inline-flex items-center border border-slate-300 rounded-md">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 text-[#14213D] hover:bg-[#F3F5F7]"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="px-4 text-sm font-semibold tabular-nums text-[#14213D]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), 25, q + 1))}
                  aria-label="Increase quantity"
                  className="p-2.5 text-[#14213D] hover:bg-[#F3F5F7]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                disabled={availableStock <= 0}
                onClick={handleAdd}
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-45 transition-colors"
              >
                {feedback === t.store.addedToCart ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>{t.store.addedToCart}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    <span>{t.store.addToCart}</span>
                  </>
                )}
              </button>
            </div>

            {product.allowCod && (
              <div className="pt-4 border-t border-slate-100 flex items-center gap-2 text-xs text-[#6B7280]">
                <Truck className="w-4 h-4 text-[#14213D]" aria-hidden="true" />
                <span>{t.store.codAvailable}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
