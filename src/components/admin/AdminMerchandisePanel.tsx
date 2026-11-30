import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Package,
  Pencil,
  Plus,
  Settings,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_STORE_SETTINGS,
  deleteCollectionDoc,
  getSiteContentDoc,
  saveSiteContentDoc,
  updateMerchandiseOrderStatus,
  upsertDocument,
} from '../../firebase/services';
import { STORE_CATEGORIES } from '../../pages/MerchandisePage';
import type {
  MerchandiseOrder,
  MerchandiseOrderStatus,
  MerchandisePaymentStatus,
  MerchandiseProduct,
  StoreSettings,
} from '../../types/nss';
import { formatINR, slugifyText } from '../../utils/store';
import { buildCsvContent, isSafeUrl } from '../../utils/validation';

interface AdminMerchandisePanelProps {
  products: MerchandiseProduct[];
  orders: MerchandiseOrder[];
  updatedByUid: string;
  canExportSensitive: boolean;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

type StoreSubTab = 'products' | 'orders' | 'settings';

const ORDER_STATUSES: MerchandiseOrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const PAYMENT_STATUSES: MerchandisePaymentStatus[] = [
  'Unpaid',
  'Pending Verification',
  'Paid (Verified)',
  'COD Pending',
  'COD Collected',
  'Failed',
  'Refunded',
];

function downloadOrdersCsv(orders: MerchandiseOrder[]) {
  const csv = buildCsvContent(
    [
      'Order Number',
      'Date',
      'Customer Name',
      'Email',
      'Phone',
      'City',
      'PIN',
      'Payment Method',
      'Payment Status',
      'Order Status',
      'Total INR',
      'Items',
    ],
    orders.map((o) => [
      o.orderNumber,
      o.createdAt ? String(o.createdAt) : '',
      o.customerName,
      o.customerEmail,
      o.customerPhone,
      o.city,
      o.pinCode,
      o.paymentMethod,
      o.paymentStatus,
      o.orderStatus,
      o.totalINR,
      o.items.map((i) => `${i.productName} (${i.size}/${i.color}) x${i.quantity}`).join('; '),
    ])
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'nss-merchandise-orders.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export const AdminMerchandisePanel: React.FC<AdminMerchandisePanelProps> = ({
  products,
  orders,
  updatedByUid,
  canExportSensitive,
  onRefresh,
  onFeedback,
}) => {
  const [subTab, setSubTab] = useState<StoreSubTab>('products');

  // ---------------- PRODUCT FORM ----------------
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    nameHi: '',
    slug: '',
    category: STORE_CATEGORIES[0],
    description: '',
    descriptionHi: '',
    imagesRaw: '',
    priceINR: 399,
    sizesRaw: 'S, M, L, XL',
    colorsRaw: 'Navy Blue, Crisp White',
    totalStock: 25,
    active: true,
    featured: false,
    allowCod: true,
    badgeText: '',
  });
  const [savingProd, setSavingProd] = useState(false);
  const [deleteProdConfirm, setDeleteProdConfirm] = useState<MerchandiseProduct | null>(null);

  // ---------------- ORDERS ----------------
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [orderEdits, setOrderEdits] = useState<
    Record<
      string,
      {
        orderStatus: MerchandiseOrderStatus;
        paymentStatus: MerchandisePaymentStatus;
        trackingCarrier: string;
        trackingNote: string;
        deductInventoryOnConfirm: boolean;
      }
    >
  >({});

  // ---------------- STORE SETTINGS + GATEWAY ----------------
  const [storeCfg, setStoreCfg] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [savingCfg, setSavingCfg] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<{
    razorpayConfigured: boolean;
    keyId: string | null;
    testModeRecommended: boolean;
  } | null>(null);

  useEffect(() => {
    void getSiteContentDoc<StoreSettings>('storeSettings', DEFAULT_STORE_SETTINGS)
      .then((cfg) => setStoreCfg(cfg))
      .catch(() => {});

    void fetch('/api/merchandise/gateway-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setGatewayStatus(data);
      })
      .catch(() => {});
  }, []);

  const resetProdForm = () => {
    setEditingProdId(null);
    setProdForm({
      name: '',
      nameHi: '',
      slug: '',
      category: STORE_CATEGORIES[0],
      description: '',
      descriptionHi: '',
      imagesRaw: '',
      priceINR: 399,
      sizesRaw: 'S, M, L, XL',
      colorsRaw: 'Navy Blue, Crisp White',
      totalStock: 25,
      active: true,
      featured: false,
      allowCod: true,
      badgeText: '',
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim() || Number(prodForm.priceINR) < 1) {
      onFeedback('Product name and positive INR price are required.', true);
      return;
    }
    const imageList = prodForm.imagesRaw
      .split('\n')
      .map((u) => u.trim())
      .filter(Boolean);
    if (imageList.some((u) => !isSafeUrl(u))) {
      onFeedback('All product image URLs must use http://, https://, or /assets/.', true);
      return;
    }
    const sizes = prodForm.sizesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const colors = prodForm.colorsRaw
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (sizes.length === 0 || colors.length === 0) {
      onFeedback('Provide at least one size and one color option.', true);
      return;
    }

    setSavingProd(true);
    try {
      await upsertDocument('merchandiseProducts', editingProdId, {
        name: prodForm.name.trim(),
        nameHi: prodForm.nameHi.trim(),
        slug: slugifyText(prodForm.slug || prodForm.name),
        category: prodForm.category,
        description: prodForm.description.trim(),
        descriptionHi: prodForm.descriptionHi.trim(),
        images: imageList,
        priceINR: Math.round(Number(prodForm.priceINR)),
        sizes,
        colors,
        totalStock: Math.max(0, Math.floor(Number(prodForm.totalStock || 0))),
        active: prodForm.active,
        featured: prodForm.featured,
        allowCod: prodForm.allowCod,
        badgeText: prodForm.badgeText.trim(),
      });
      await onRefresh();
      resetProdForm();
      onFeedback(editingProdId ? 'Merchandise product updated.' : 'Merchandise product added.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save product.', true);
    } finally {
      setSavingProd(false);
    }
  };

  const getOrderDraft = (ord: MerchandiseOrder) =>
    orderEdits[ord.id] || {
      orderStatus: ord.orderStatus,
      paymentStatus: ord.paymentStatus,
      trackingCarrier: ord.trackingCarrier || '',
      trackingNote: ord.trackingNote || '',
      deductInventoryOnConfirm: ord.orderStatus === 'Pending',
    };

  const handleUpdateOrder = async (ord: MerchandiseOrder) => {
    const draft = getOrderDraft(ord);
    try {
      await updateMerchandiseOrderStatus({
        order: ord,
        orderStatus: draft.orderStatus,
        paymentStatus: draft.paymentStatus,
        trackingCarrier: draft.trackingCarrier,
        trackingNote: draft.trackingNote,
        deductInventoryOnConfirm: draft.deductInventoryOnConfirm,
      });
      await onRefresh();
      onFeedback(`Order ${ord.orderNumber} updated to ${draft.orderStatus}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update order.', true);
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await saveSiteContentDoc(
        'storeSettings',
        storeCfg as unknown as Record<string, unknown>,
        updatedByUid
      );
      onFeedback('Store settings saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save store settings.', true);
    } finally {
      setSavingCfg(false);
    }
  };

  const filteredOrders = orders.filter((o) =>
    statusFilter === 'ALL' ? true : o.orderStatus === statusFilter
  );

  return (
    <div className="space-y-6">
      {/* Sub-tabs */}
      <div className="inline-flex flex-wrap gap-1 p-1 bg-white border border-slate-200 rounded-lg">
        {(
          [
            { key: 'products', label: `Products (${products.length})`, icon: ShoppingBag },
            { key: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { key: 'settings', label: 'Store & Gateway Settings', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSubTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors ${
                active
                  ? 'bg-[#14213D] text-white'
                  : 'text-[#6B7280] hover:text-[#14213D] hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ---------------- PRODUCTS ---------------- */}
      {subTab === 'products' && (
        <>
          <form onSubmit={handleSaveProduct} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                {editingProdId ? 'Edit Merchandise Item' : 'Add Merchandise Product'}
              </h3>
              {editingProdId && (
                <button
                  type="button"
                  onClick={resetProdForm}
                  className="text-xs font-semibold text-[#6B7280] hover:underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={prodForm.name}
                onChange={(e) =>
                  setProdForm((prev) => ({
                    ...prev,
                    name: e.target.value,
                    slug: editingProdId ? prev.slug : slugifyText(e.target.value),
                  }))
                }
                placeholder="Product Name (English) *"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={prodForm.nameHi}
                onChange={(e) => setProdForm({ ...prodForm, nameHi: e.target.value })}
                placeholder="Product Name (Hindi)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={prodForm.slug}
                onChange={(e) => setProdForm({ ...prodForm, slug: slugifyText(e.target.value) })}
                placeholder="url-slug"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
              <select
                value={prodForm.category}
                onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {STORE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Unit Price (INR ₹)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={prodForm.priceINR}
                  onChange={(e) => setProdForm({ ...prodForm, priceINR: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Total Stock Units</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={prodForm.totalStock}
                  onChange={(e) => setProdForm({ ...prodForm, totalStock: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <input
                type="text"
                value={prodForm.sizesRaw}
                onChange={(e) => setProdForm({ ...prodForm, sizesRaw: e.target.value })}
                placeholder="Sizes (comma-separated, e.g. S, M, L, XL)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={prodForm.colorsRaw}
                onChange={(e) => setProdForm({ ...prodForm, colorsRaw: e.target.value })}
                placeholder="Colors (comma-separated, e.g. Navy Blue, White)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <textarea
                rows={3}
                value={prodForm.description}
                onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                placeholder="Description (English)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <textarea
                rows={3}
                value={prodForm.descriptionHi}
                onChange={(e) => setProdForm({ ...prodForm, descriptionHi: e.target.value })}
                placeholder="Description (Hindi)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <textarea
                rows={2}
                value={prodForm.imagesRaw}
                onChange={(e) => setProdForm({ ...prodForm, imagesRaw: e.target.value })}
                placeholder="Product image URLs (one URL per line)"
                className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-semibold text-[#14213D]">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={prodForm.active}
                  onChange={(e) => setProdForm({ ...prodForm, active: e.target.checked })}
                />
                Active in Storefront
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={prodForm.featured}
                  onChange={(e) => setProdForm({ ...prodForm, featured: e.target.checked })}
                />
                Featured Preview
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={prodForm.allowCod}
                  onChange={(e) => setProdForm({ ...prodForm, allowCod: e.target.checked })}
                />
                Eligible for Cash on Delivery
              </label>
            </div>

            <button
              type="submit"
              disabled={savingProd}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingProd ? 'Saving...' : editingProdId ? 'Update Product' : 'Add Product'}</span>
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              Catalog Inventory ({products.length})
            </h3>
            {products.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No merchandise products added yet.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#14213D]">{p.name}</p>
                      <p className="text-xs text-[#6B7280] tabular-nums">
                        {p.category} · {formatINR(p.priceINR)} · Stock: {p.totalStock} ·{' '}
                        {p.active ? 'Active' : 'Hidden'} · Sizes: {p.sizes.join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProdId(p.id);
                          setProdForm({
                            name: p.name,
                            nameHi: p.nameHi || '',
                            slug: p.slug,
                            category: p.category,
                            description: p.description,
                            descriptionHi: p.descriptionHi || '',
                            imagesRaw: (p.images || []).join('\n'),
                            priceINR: p.priceINR,
                            sizesRaw: (p.sizes || []).join(', '),
                            colorsRaw: (p.colors || []).join(', '),
                            totalStock: p.totalStock,
                            active: p.active,
                            featured: p.featured,
                            allowCod: p.allowCod,
                            badgeText: p.badgeText || '',
                          });
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:underline"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteProdConfirm(p)}
                        className="text-xs font-semibold text-[#D71920] hover:underline"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ---------------- ORDERS ---------------- */}
      {subTab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Merchandise Orders ({filteredOrders.length})
              </h3>
              <p className="text-xs text-[#6B7280]">
                Confirming a Pending order can atomically deduct inventory quantities.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="ALL">All Statuses</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {canExportSensitive ? (
                <button
                  type="button"
                  onClick={() => downloadOrdersCsv(filteredOrders)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#14213D] text-white text-xs font-semibold rounded-md"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
              ) : (
                <span className="text-[11px] font-semibold text-[#6B7280] bg-slate-100 px-2.5 py-1.5 rounded-md">
                  Bulk Export: Admin Only
                </span>
              )}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No merchandise orders match this filter.</p>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((ord) => {
                const draft = getOrderDraft(ord);
                return (
                  <div key={ord.id} className="border border-slate-200 rounded-lg p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-sm font-bold text-[#14213D]">
                          {ord.orderNumber} · {formatINR(ord.totalINR)}
                        </p>
                        <p className="text-xs text-[#6B7280] mt-0.5">
                          {ord.customerName} ({ord.customerEmail} · {ord.customerPhone})
                        </p>
                        <p className="text-xs text-[#6B7280]">
                          {ord.addressLine}, {ord.city}, {ord.state} — {ord.pinCode}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#14213D] uppercase">
                        {ord.paymentMethod} · {ord.paymentMode}
                      </span>
                    </div>

                    <div className="text-xs text-[#252525] bg-[#F3F5F7] rounded-md p-2.5">
                      {ord.items.map((item, i) => (
                        <div key={i} className="flex justify-between py-0.5">
                          <span>
                            {item.productName} ({item.size} / {item.color}) × {item.quantity}
                          </span>
                          <span className="font-semibold tabular-nums">{formatINR(item.lineTotalINR)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <select
                        value={draft.orderStatus}
                        onChange={(e) =>
                          setOrderEdits({
                            ...orderEdits,
                            [ord.id]: {
                              ...draft,
                              orderStatus: e.target.value as MerchandiseOrderStatus,
                            },
                          })
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <select
                        value={draft.paymentStatus}
                        onChange={(e) =>
                          setOrderEdits({
                            ...orderEdits,
                            [ord.id]: {
                              ...draft,
                              paymentStatus: e.target.value as MerchandisePaymentStatus,
                            },
                          })
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {PAYMENT_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={draft.trackingCarrier}
                        onChange={(e) =>
                          setOrderEdits({
                            ...orderEdits,
                            [ord.id]: { ...draft, trackingCarrier: e.target.value },
                          })
                        }
                        placeholder="Campus Pickup / Carrier"
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                      <input
                        type="text"
                        value={draft.trackingNote}
                        onChange={(e) =>
                          setOrderEdits({
                            ...orderEdits,
                            [ord.id]: { ...draft, trackingNote: e.target.value },
                          })
                        }
                        placeholder="Public tracking note"
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      {ord.orderStatus === 'Pending' && draft.orderStatus === 'Confirmed' ? (
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D]">
                          <input
                            type="checkbox"
                            checked={draft.deductInventoryOnConfirm}
                            onChange={(e) =>
                              setOrderEdits({
                                ...orderEdits,
                                [ord.id]: { ...draft, deductInventoryOnConfirm: e.target.checked },
                              })
                            }
                          />
                          Deduct product stock atomically on confirmation
                        </label>
                      ) : (
                        <span className="text-[11px] text-[#6B7280]">
                          Order record verified by backend pricing
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleUpdateOrder(ord)}
                        className="px-3.5 py-1.5 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158]"
                      >
                        Save Order Update
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- STORE SETTINGS ---------------- */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveStoreSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              Merchandise Storefront &amp; Payment Configuration
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Gateway secrets remain strictly in server environment variables (`RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`).
            </p>
          </div>

          <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2
                className={`w-4 h-4 ${gatewayStatus?.razorpayConfigured ? 'text-emerald-700' : 'text-amber-600'}`}
                aria-hidden="true"
              />
              <span className="font-semibold text-[#14213D]">
                Razorpay Server Gateway:{' '}
                {gatewayStatus
                  ? gatewayStatus.razorpayConfigured
                    ? `Configured (${gatewayStatus.keyId})`
                    : 'Not Configured on Server (Sandbox Test Mode & COD available)'
                  : 'Checking...'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Standard Shipping Fee (INR)</label>
              <input
                type="number"
                min={0}
                value={storeCfg.shippingFeeINR}
                onChange={(e) => setStoreCfg({ ...storeCfg, shippingFeeINR: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Free Shipping Threshold (INR)</label>
              <input
                type="number"
                min={0}
                value={storeCfg.freeShippingThresholdINR}
                onChange={(e) =>
                  setStoreCfg({ ...storeCfg, freeShippingThresholdINR: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Store Support Email</label>
              <input
                type="email"
                value={storeCfg.supportEmail}
                onChange={(e) => setStoreCfg({ ...storeCfg, supportEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Store Support Phone</label>
              <input
                type="text"
                value={storeCfg.supportPhone}
                onChange={(e) => setStoreCfg({ ...storeCfg, supportPhone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs font-semibold text-[#14213D]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={storeCfg.storeEnabled}
                onChange={(e) => setStoreCfg({ ...storeCfg, storeEnabled: e.target.checked })}
              />
              Enable Public Storefront
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={storeCfg.codEnabled}
                onChange={(e) => setStoreCfg({ ...storeCfg, codEnabled: e.target.checked })}
              />
              Allow Cash on Delivery (Campus Pickup)
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={storeCfg.testMode}
                onChange={(e) => setStoreCfg({ ...storeCfg, testMode: e.target.checked })}
              />
              Enable Sandbox Test Mode Checkout
            </label>
          </div>

          <button
            type="submit"
            disabled={savingCfg}
            className="px-5 py-2.5 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-60"
          >
            {savingCfg ? 'Saving Store Settings...' : 'Save Store Settings'}
          </button>
        </form>
      )}

      {deleteProdConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-prod-title"
        >
          <div className="bg-white rounded-xl max-w-sm w-full border border-slate-200 p-6 space-y-4">
            <h4 id="delete-prod-title" className="font-heading text-base font-bold text-[#14213D]">
              Delete Merchandise Item
            </h4>
            <p className="text-sm text-[#6B7280]">
              Remove <strong className="text-[#14213D]">{deleteProdConfirm.name}</strong> from the store catalog?
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteProdConfirm(null)}
                className="px-3.5 py-2 border border-slate-300 text-xs font-semibold text-[#14213D] rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteCollectionDoc('merchandiseProducts', deleteProdConfirm.id);
                  setDeleteProdConfirm(null);
                  await onRefresh();
                  onFeedback(`Removed product "${deleteProdConfirm.name}".`);
                }}
                className="px-3.5 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218]"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
