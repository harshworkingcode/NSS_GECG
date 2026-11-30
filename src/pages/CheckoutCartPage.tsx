import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Minus,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../firebase/AuthContext';
import { useMerchandiseCart } from '../context/MerchandiseContext';
import {
  DEFAULT_STORE_SETTINGS,
  getSiteContentDoc,
  submitMerchandiseOrder,
  trackMerchandiseOrderByNumber,
} from '../firebase/services';
import type { MerchandiseOrderTracker, MerchandiseOrderItem, StoreSettings } from '../types/nss';
import { formatINR, validateCheckoutAddress } from '../utils/store';
import { SafeImage } from '../components/SafeImage';

interface CheckoutCartPageProps {
  mode: 'cart' | 'checkout' | 'orders';
  embedded?: boolean;
  onModeChange?: (nextMode: 'shop' | 'cart' | 'checkout' | 'orders') => void;
}

interface ServerValidatedTotals {
  items: MerchandiseOrderItem[];
  subtotalINR: number;
  shippingINR: number;
  totalINR: number;
  codAllowed: boolean;
  testMode: boolean;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const CheckoutCartPage: React.FC<CheckoutCartPageProps> = ({
  mode,
  embedded = false,
  onModeChange,
}) => {
  const { t, pickText } = useI18n();
  const { user } = useAuth();
  const { items, subtotalINR, updateQuantity, removeItem, clearCart } = useMerchandiseCart();

  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [gatewayStatus, setGatewayStatus] = useState<{ razorpayConfigured: boolean; keyId: string | null }>({
    razorpayConfigured: false,
    keyId: null,
  });
  const [serverTotals, setServerTotals] = useState<ServerValidatedTotals | null>(null);
  const [validatingCart, setValidatingCart] = useState(false);

  // Checkout address form
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('Godda');
  const [state, setState] = useState('Jharkhand');
  const [pinCode, setPinCode] = useState('814133');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrderNumber, setConfirmedOrderNumber] = useState<string | null>(null);

  // Order Tracker state
  const [trackQuery, setTrackQuery] = useState('');
  const [trackResult, setTrackResult] = useState<MerchandiseOrderTracker | null>(null);
  const [trackSearched, setTrackSearched] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const loadCheckoutMeta = useCallback(async () => {
    try {
      const [cfg, gwResp] = await Promise.all([
        getSiteContentDoc<StoreSettings>('storeSettings', DEFAULT_STORE_SETTINGS),
        fetch('/api/merchandise/gateway-status').then((r) => (r.ok ? r.json() : { razorpayConfigured: false, keyId: null })),
      ]);
      setStoreSettings(cfg);
      setGatewayStatus(gwResp as { razorpayConfigured: boolean; keyId: string | null });
    } catch {
      // Fallback defaults preserved
    }
  }, []);

  const validateCartOnServer = useCallback(async () => {
    if (items.length === 0) {
      setServerTotals(null);
      return;
    }
    setValidatingCart(true);
    setCheckoutError(null);
    try {
      const resp = await fetch('/api/merchandise/validate-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((it) => ({
            productId: it.productId,
            size: it.size,
            color: it.color,
            quantity: it.quantity,
          })),
        }),
      });
      const json = (await resp.json()) as ServerValidatedTotals & { valid?: boolean; error?: string };
      if (!resp.ok || !json.valid) {
        setCheckoutError(json.error || 'Unable to verify cart availability with store catalog.');
        setServerTotals(null);
      } else {
        setServerTotals(json);
        if (!json.codAllowed && paymentMethod === 'cod') {
          setPaymentMethod('razorpay');
        }
      }
    } catch {
      setCheckoutError('Unable to reach server checkout validation.');
    } finally {
      setValidatingCart(false);
    }
  }, [items, paymentMethod]);

  useEffect(() => {
    void loadCheckoutMeta();
  }, [loadCheckoutMeta]);

  useEffect(() => {
    if (mode === 'checkout') {
      void validateCartOnServer();
    }
  }, [mode, validateCartOnServer]);

  const handleTrackOrder = async (e: React.FormEvent, explicitOrderNo?: string) => {
    e.preventDefault();
    const num = (explicitOrderNo ?? trackQuery).trim().toUpperCase();
    if (!num) return;
    setTrackingLoading(true);
    setTrackError(null);
    setTrackSearched(false);
    try {
      const res = await trackMerchandiseOrderByNumber(num);
      setTrackResult(res);
      setTrackSearched(true);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setTrackingLoading(false);
    }
  };

  const finalizeOrderRecord = async (paymentDetails: {
    method: 'razorpay' | 'cod';
    paymentStatus: 'Paid (Verified)' | 'COD Pending';
    paymentMode: 'test' | 'live' | 'cod';
    paymentOrderId?: string;
    paymentId?: string;
    paymentSignature?: string;
  }) => {
    if (!serverTotals) throw new Error('Order totals not verified.');
    const ordNo = await submitMerchandiseOrder({
      customerUid: user?.uid || '',
      customerName,
      customerEmail,
      customerPhone,
      addressLine,
      city,
      state,
      pinCode,
      notes,
      items: serverTotals.items,
      subtotalINR: serverTotals.subtotalINR,
      shippingINR: serverTotals.shippingINR,
      totalINR: serverTotals.totalINR,
      paymentMethod: paymentDetails.method,
      paymentStatus: paymentDetails.paymentStatus,
      paymentMode: paymentDetails.paymentMode,
      paymentOrderId: paymentDetails.paymentOrderId,
      paymentId: paymentDetails.paymentId,
      paymentSignature: paymentDetails.paymentSignature,
    });
    clearCart();
    setConfirmedOrderNumber(ordNo);
    setTrackQuery(ordNo);
  };

  const handleCheckoutSubmit = async (outcome: 'default' | 'test_fail' = 'default') => {
    setCheckoutError(null);
    const errors = validateCheckoutAddress({
      customerName,
      customerEmail,
      customerPhone,
      addressLine,
      city,
      state,
      pinCode,
      notes,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (!serverTotals) {
      setCheckoutError('Wait for server price & stock verification before confirming your order.');
      return;
    }

    if (outcome === 'test_fail') {
      setCheckoutError('Simulated payment failed in Test Mode. No order was placed and your cart remains intact.');
      return;
    }

    setSubmitting(true);
    try {
      if (paymentMethod === 'cod') {
        if (!serverTotals.codAllowed) {
          throw new Error('Cash on Delivery is disabled for one or more items in your cart.');
        }
        await finalizeOrderRecord({
          method: 'cod',
          paymentStatus: 'COD Pending',
          paymentMode: 'cod',
        });
        return;
      }

      // Online payment flow
      const useLiveRazorpay = gatewayStatus.razorpayConfigured && !storeSettings.testMode;
      if (useLiveRazorpay) {
        const scriptReady = await loadRazorpayCheckoutScript();
        if (!scriptReady || !window.Razorpay) {
          throw new Error('Unable to load Razorpay Checkout script. Check your network or select Cash on Delivery.');
        }
        const createResp = await fetch('/api/merchandise/razorpay/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: items.map((it) => ({
              productId: it.productId,
              size: it.size,
              color: it.color,
              quantity: it.quantity,
            })),
          }),
        });
        const orderJson = (await createResp.json()) as {
          orderId?: string;
          amount?: number;
          currency?: string;
          keyId?: string;
          error?: string;
        };
        if (!createResp.ok || !orderJson.orderId) {
          throw new Error(orderJson.error || 'Could not initiate payment order.');
        }

        await new Promise<void>((resolve, reject) => {
          const rzp = new window.Razorpay!({
            key: orderJson.keyId,
            amount: orderJson.amount,
            currency: orderJson.currency || 'INR',
            name: 'NSS GEC Godda',
            description: 'Official NSS Merchandise Order',
            order_id: orderJson.orderId,
            prefill: {
              name: customerName,
              email: customerEmail,
              contact: customerPhone,
            },
            theme: { color: '#14213D' },
            handler: async (response: {
              razorpay_order_id: string;
              razorpay_payment_id: string;
              razorpay_signature: string;
            }) => {
              try {
                const verifyResp = await fetch('/api/merchandise/razorpay/verify', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(response),
                });
                const verifyJson = (await verifyResp.json()) as { verified?: boolean; error?: string };
                if (!verifyResp.ok || !verifyJson.verified) {
                  throw new Error(verifyJson.error || 'Payment verification failed.');
                }
                await finalizeOrderRecord({
                  method: 'razorpay',
                  paymentStatus: 'Paid (Verified)',
                  paymentMode: 'live',
                  paymentOrderId: response.razorpay_order_id,
                  paymentId: response.razorpay_payment_id,
                  paymentSignature: response.razorpay_signature,
                });
                resolve();
              } catch (err) {
                reject(err);
              }
            },
            modal: {
              ondismiss: () => reject(new Error('Payment modal dismissed before completion.')),
            },
          });
          rzp.open();
        });
        return;
      }

      // Sandbox Test Mode payment confirmation
      await finalizeOrderRecord({
        method: 'razorpay',
        paymentStatus: 'Paid (Verified)',
        paymentMode: 'test',
        paymentOrderId: `test_ord_${Date.now()}`,
        paymentId: `test_pay_${Date.now()}`,
        paymentSignature: `sandbox_verified_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      });
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to complete checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'orders' || confirmedOrderNumber) {
    return (
      <div className={embedded ? 'bg-white py-2' : 'bg-white min-h-[70vh] py-12'}>
        <div className={embedded ? 'max-w-3xl mx-auto space-y-8' : 'max-w-3xl mx-auto px-4 sm:px-6 space-y-8'}>
          {confirmedOrderNumber && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 sm:p-8 space-y-3">
              <div className="flex items-center gap-2.5 text-emerald-800">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                <h1 className="font-heading text-2xl font-bold">{t.store.orderConfirmedTitle}</h1>
              </div>
              <p className="text-sm text-emerald-900">
                Order Number:{' '}
                <span className="font-mono font-bold tracking-wide text-base">
                  {confirmedOrderNumber}
                </span>
              </p>
              <p className="text-xs text-emerald-800">{t.store.orderConfirmedNote}</p>
              <div className="pt-2 flex flex-wrap gap-3">
                {onModeChange ? (
                  <button
                    type="button"
                    onClick={() => onModeChange('shop')}
                    className="px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md"
                  >
                    {t.store.backToStore}
                  </button>
                ) : (
                  <Link
                    to="/merchandise"
                    className="px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md"
                  >
                    {t.store.backToStore}
                  </Link>
                )}
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="font-heading text-2xl font-bold text-[#14213D]">
                {t.store.orderTrackingTitle}
              </h2>
              <p className="text-sm text-[#6B7280] mt-1">{t.store.orderTrackingSubtitle}</p>
            </div>

            <form onSubmit={(e) => void handleTrackOrder(e)} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={trackQuery}
                  onChange={(e) => setTrackQuery(e.target.value)}
                  placeholder={t.store.orderNumberPlaceholder}
                  aria-label={t.store.orderNumberPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={trackingLoading}
                className="px-5 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] whitespace-nowrap"
              >
                {trackingLoading ? t.common.loading : t.store.trackOrderButton}
              </button>
            </form>

            {trackError && (
              <p className="text-xs font-semibold text-[#D71920]">{trackError}</p>
            )}

            {trackSearched && !trackResult && (
              <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-5 text-sm text-[#6B7280]">
                {t.store.orderNotFound}
              </div>
            )}

            {trackResult && (
              <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PackageCheck className="w-5 h-5 text-[#14213D]" aria-hidden="true" />
                    <span className="font-mono text-sm font-bold text-[#14213D]">
                      {trackResult.orderNumber}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#D71920]">
                    {trackResult.orderStatus}
                  </span>
                </div>
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-2 border-t border-slate-200">
                  <div>
                    <dt className="text-[#6B7280]">Recipient</dt>
                    <dd className="font-semibold text-[#14213D] mt-0.5">{trackResult.customerInitials}</dd>
                  </div>
                  <div>
                    <dt className="text-[#6B7280]">Payment Status</dt>
                    <dd className="font-semibold text-[#14213D] mt-0.5">{trackResult.paymentStatus}</dd>
                  </div>
                  <div>
                    <dt className="text-[#6B7280]">Order Total</dt>
                    <dd className="font-semibold text-[#14213D] tabular-nums mt-0.5">
                      {formatINR(trackResult.totalINR)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6B7280]">Submitted Date</dt>
                    <dd className="font-semibold text-[#14213D] tabular-nums mt-0.5">
                      {trackResult.submittedDate}
                    </dd>
                  </div>
                </dl>
                {trackResult.trackingNote && (
                  <p className="text-xs text-[#252525] pt-2 border-t border-slate-200">
                    {trackResult.trackingCarrier ? `${trackResult.trackingCarrier} · ` : ''}
                    {trackResult.trackingNote}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? 'bg-white py-2' : 'bg-[#F3F5F7] min-h-[70vh] py-10'}>
      <div className={embedded ? 'space-y-6' : 'max-w-7xl mx-auto px-4 sm:px-6 space-y-6'}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-heading text-2xl font-bold text-[#14213D]">
            {mode === 'cart' ? t.store.cartTitle : t.store.checkout}
          </h2>
          {onModeChange ? (
            <button
              type="button"
              onClick={() => onModeChange(mode === 'checkout' ? 'cart' : 'shop')}
              className="text-xs font-semibold text-[#14213D] hover:text-[#D71920] underline"
            >
              {mode === 'checkout' ? t.store.viewCart : t.store.backToStore}
            </button>
          ) : (
            <Link
              to="/merchandise"
              className="text-xs font-semibold text-[#14213D] hover:text-[#D71920] underline"
            >
              {t.store.backToStore}
            </Link>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-12 text-center space-y-4">
            <ShoppingBag className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
            <h3 className="font-heading text-lg font-bold text-[#14213D]">
              {t.store.emptyCartTitle}
            </h3>
            <p className="text-sm text-[#6B7280] max-w-md mx-auto">{t.store.emptyCartBody}</p>
            {onModeChange ? (
              <button
                type="button"
                onClick={() => onModeChange('shop')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md"
              >
                <span>{t.store.browseStore}</span>
              </button>
            ) : (
              <Link
                to="/merchandise"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md"
              >
                <span>{t.store.browseStore}</span>
              </Link>
            )}
          </div>
        ) : mode === 'cart' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {items.map((item) => (
                <div key={item.key} className="p-5 flex items-center gap-4">
                  <div className="w-20 h-20 rounded-md overflow-hidden border border-slate-200 bg-[#F3F5F7] shrink-0">
                    <SafeImage
                      src={item.imageUrl}
                      alt={pickText(item.name, item.nameHi)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/merchandise/${item.slug}`}
                      className="font-heading text-base font-semibold text-[#14213D] hover:text-[#D71920]"
                    >
                      {pickText(item.name, item.nameHi)}
                    </Link>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      {item.size} · {item.color} · {formatINR(item.priceINR)}
                    </p>
                  </div>
                  <div className="inline-flex items-center border border-slate-200 rounded-md">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.key, item.quantity - 1)}
                      aria-label={`Decrease quantity for ${item.name}`}
                      className="p-2 text-[#14213D] hover:bg-[#F3F5F7]"
                    >
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <span className="px-3 text-xs font-semibold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.key, item.quantity + 1)}
                      disabled={item.quantity >= item.maxStock}
                      aria-label={`Increase quantity for ${item.name}`}
                      className="p-2 text-[#14213D] hover:bg-[#F3F5F7] disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <span className="font-heading text-sm font-bold text-[#14213D] tabular-nums w-20 text-right">
                    {formatINR(item.priceINR * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeItem(item.key)}
                    aria-label={`Remove ${item.name}`}
                    className="p-1.5 text-[#6B7280] hover:text-[#D71920]"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-heading text-lg font-bold text-[#14213D]">Order Summary</h2>
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#6B7280]">{t.store.subtotal}</span>
                <span className="font-semibold text-[#14213D] tabular-nums">
                  {formatINR(subtotalINR)}
                </span>
              </div>
              <p className="text-xs text-[#6B7280]">
                Shipping and final catalog prices are verified on checkout.
              </p>
              {onModeChange ? (
                <button
                  type="button"
                  onClick={() => onModeChange('checkout')}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors"
                >
                  <span>{t.store.proceedToCheckout}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <Link
                  to="/checkout"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors"
                >
                  <span>{t.store.checkout}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
              {(storeSettings.testMode || !gatewayStatus.razorpayConfigured) && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{t.store.testModeBanner}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.store.customerName} *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  {fieldErrors.customerName && (
                    <p className="text-xs text-[#D71920] mt-1">{fieldErrors.customerName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.store.customerEmail} *
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  {fieldErrors.customerEmail && (
                    <p className="text-xs text-[#D71920] mt-1">{fieldErrors.customerEmail}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.store.customerPhone} *
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  {fieldErrors.customerPhone && (
                    <p className="text-xs text-[#D71920] mt-1">{fieldErrors.customerPhone}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.store.addressLine} *
                  </label>
                  <input
                    type="text"
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  {fieldErrors.addressLine && (
                    <p className="text-xs text-[#D71920] mt-1">{fieldErrors.addressLine}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.store.city} *
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  {fieldErrors.city && (
                    <p className="text-xs text-[#D71920] mt-1">{fieldErrors.city}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.store.state} *
                  </label>
                  <input
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  {fieldErrors.state && (
                    <p className="text-xs text-[#D71920] mt-1">{fieldErrors.state}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.store.pinCode} *
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  />
                  {fieldErrors.pinCode && (
                    <p className="text-xs text-[#D71920] mt-1">{fieldErrors.pinCode}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.store.orderNotes}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-3">
                <p className="text-xs font-semibold text-[#14213D]">{t.store.paymentMethodTitle}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('razorpay')}
                    className={`p-3.5 text-left border rounded-lg transition-colors ${
                      paymentMethod === 'razorpay'
                        ? 'border-[#14213D] bg-[#F3F5F7]'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#14213D]">{t.store.payOnline}</p>
                    <p className="text-[11px] text-[#6B7280] mt-0.5">
                      {gatewayStatus.razorpayConfigured && !storeSettings.testMode
                        ? 'UPI, Cards, NetBanking'
                        : 'Sandbox Test Simulation'}
                    </p>
                  </button>

                  {serverTotals?.codAllowed && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cod')}
                      className={`p-3.5 text-left border rounded-lg transition-colors ${
                        paymentMethod === 'cod'
                          ? 'border-[#14213D] bg-[#F3F5F7]'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#14213D]">{t.store.payCod}</p>
                      <p className="text-[11px] text-[#6B7280] mt-0.5">Pay upon delivery at campus</p>
                    </button>
                  )}
                </div>
              </div>

              {checkoutError && (
                <div className="bg-red-50 border border-red-200 text-[#D71920] text-xs font-semibold p-3 rounded-md">
                  {checkoutError}
                </div>
              )}

              {paymentMethod === 'razorpay' && (!gatewayStatus.razorpayConfigured || storeSettings.testMode) ? (
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="button"
                    disabled={submitting || validatingCart || !serverTotals}
                    onClick={() => void handleCheckoutSubmit('default')}
                    className="flex-1 py-3 px-5 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
                  >
                    {submitting ? t.common.loading : t.store.simulateSuccessPayment}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleCheckoutSubmit('test_fail')}
                    className="py-3 px-4 border border-slate-300 text-[#252525] text-xs font-semibold rounded-md hover:bg-slate-50"
                  >
                    {t.store.simulateFailedPayment}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={submitting || validatingCart || !serverTotals}
                  onClick={() => void handleCheckoutSubmit('default')}
                  className="w-full py-3 px-6 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
                >
                  {submitting ? t.common.loading : t.store.placeOrder}
                </button>
              )}
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-bold text-[#14213D]">
                  Verified Order Summary
                </h2>
                <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              </div>
              <div className="divide-y divide-slate-100">
                {(serverTotals?.items || items).map((it, idx) => (
                  <div key={idx} className="py-3 flex justify-between text-xs gap-3">
                    <div>
                      <p className="font-semibold text-[#14213D]">
                        {'productName' in it ? it.productName : it.name}
                      </p>
                      <p className="text-[#6B7280]">
                        {it.size} · {it.color} · Qty {it.quantity}
                      </p>
                    </div>
                    <span className="font-semibold text-[#14213D] tabular-nums">
                      {formatINR('lineTotalINR' in it ? it.lineTotalINR : it.priceINR * it.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-slate-200 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">{t.store.subtotal}</span>
                  <span className="tabular-nums font-medium">
                    {formatINR(serverTotals?.subtotalINR ?? subtotalINR)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">{t.store.shipping}</span>
                  <span className="tabular-nums font-medium">
                    {serverTotals
                      ? serverTotals.shippingINR === 0
                        ? t.store.freeShipping
                        : formatINR(serverTotals.shippingINR)
                      : 'Calculating...'}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-[#14213D]">
                  <span>{t.store.total}</span>
                  <span className="tabular-nums">
                    {formatINR(serverTotals?.totalINR ?? subtotalINR)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
