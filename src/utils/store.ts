import type {
  BlogPost,
  FaqItem,
  MerchandiseOrderItem,
  MerchandiseProduct,
  StoreSettings,
} from '../types/nss.js';
import { EMAIL_PATTERN, MOBILE_PATTERN } from './validation.js';

export function slugifyText(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned.slice(0, 120) || `item-${Date.now()}`;
}

export function estimateReadingTimeMinutes(text: string): number {
  const words = (text || '')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
  return Math.max(1, Math.min(120, Math.ceil(words / 200)));
}

export function formatINR(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `₹${safeAmount.toLocaleString('en-IN')}`;
}

export function variantStockKey(size: string, color: string): string {
  return `${size.trim()}__${color.trim()}`;
}

export function resolveVariantStock(
  product: Pick<MerchandiseProduct, 'totalStock' | 'variantStock'>,
  size: string,
  color: string
): number {
  const map = product.variantStock;
  if (map && typeof map === 'object') {
    const exactKey = variantStockKey(size, color);
    if (typeof map[exactKey] === 'number' && Number.isFinite(map[exactKey])) {
      return Math.max(0, Math.floor(map[exactKey]));
    }
  }
  return Math.max(0, Math.floor(Number(product.totalStock || 0)));
}

export interface CartValidationLineInput {
  product: MerchandiseProduct;
  size: string;
  color: string;
  quantity: number;
}

export interface MerchandiseCalculationResult {
  items: MerchandiseOrderItem[];
  subtotalINR: number;
  shippingINR: number;
  totalINR: number;
  codAllowed: boolean;
  totalQuantity: number;
}

export function calculateMerchandiseTotals(
  lines: CartValidationLineInput[],
  settings: StoreSettings
): MerchandiseCalculationResult {
  if (!settings.storeEnabled) {
    throw new Error('The official NSS merchandise store is currently paused by unit administration.');
  }
  if (!lines || lines.length === 0) {
    throw new Error('Your cart is empty.');
  }
  if (lines.length > 30) {
    throw new Error('Maximum 30 distinct line items are allowed per order.');
  }

  const normalizedItems: MerchandiseOrderItem[] = [];
  let subtotalINR = 0;
  let totalQuantity = 0;
  let codAllowed = Boolean(settings.codEnabled);

  for (const line of lines) {
    const { product, size, color } = line;
    const qty = Math.floor(Number(line.quantity));

    if (!product || !product.active) {
      throw new Error(`Product "${product?.name || 'Unknown'}" is unavailable.`);
    }
    if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
      throw new Error(`Invalid quantity for "${product.name}". Maximum 25 per item.`);
    }
    if (!product.sizes.includes(size)) {
      throw new Error(`Selected size "${size}" is not available for "${product.name}".`);
    }
    if (!product.colors.includes(color)) {
      throw new Error(`Selected color "${color}" is not available for "${product.name}".`);
    }

    const availableStock = resolveVariantStock(product, size, color);
    if (qty > availableStock) {
      throw new Error(
        availableStock === 0
          ? `"${product.name}" (${size} / ${color}) is out of stock.`
          : `Only ${availableStock} unit(s) remaining for "${product.name}" (${size} / ${color}).`
      );
    }

    const unitPriceINR = Math.max(1, Math.round(Number(product.priceINR)));
    const lineTotalINR = unitPriceINR * qty;

    if (!product.allowCod) {
      codAllowed = false;
    }

    subtotalINR += lineTotalINR;
    totalQuantity += qty;

    normalizedItems.push({
      productId: product.id,
      productName: product.name,
      size,
      color,
      quantity: qty,
      unitPriceINR,
      lineTotalINR,
      imageUrl: product.images?.[0] || '',
    });
  }

  const freeThreshold = Math.max(0, Math.round(Number(settings.freeShippingThresholdINR || 0)));
  const configuredFee = Math.max(0, Math.round(Number(settings.shippingFeeINR || 0)));
  const shippingINR = freeThreshold > 0 && subtotalINR >= freeThreshold ? 0 : configuredFee;
  const totalINR = subtotalINR + shippingINR;

  return {
    items: normalizedItems,
    subtotalINR,
    shippingINR,
    totalINR,
    codAllowed,
    totalQuantity,
  };
}

export interface CheckoutAddressInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
  notes?: string;
}

export function validateCheckoutAddress(input: CheckoutAddressInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.customerName || input.customerName.trim().length < 2 || input.customerName.trim().length > 120) {
    errors.customerName = 'Full name must be between 2 and 120 characters.';
  }
  if (!EMAIL_PATTERN.test((input.customerEmail || '').trim())) {
    errors.customerEmail = 'Enter a valid email address for your order confirmation.';
  }
  const cleanPhone = (input.customerPhone || '').trim();
  const digits = cleanPhone.replace(/\D/g, '');
  if (!MOBILE_PATTERN.test(cleanPhone) || digits.length < 10 || digits.length > 15) {
    errors.customerPhone = 'Enter a valid 10-digit mobile number.';
  }
  if (!input.addressLine || input.addressLine.trim().length < 5 || input.addressLine.trim().length > 300) {
    errors.addressLine = 'Enter a complete delivery address or campus hostel room (5–300 characters).';
  }
  if (!input.city || input.city.trim().length < 2 || input.city.trim().length > 80) {
    errors.city = 'City is required.';
  }
  if (!input.state || input.state.trim().length < 2 || input.state.trim().length > 80) {
    errors.state = 'State is required.';
  }
  if (!/^[0-9]{6}$/.test((input.pinCode || '').trim())) {
    errors.pinCode = 'Enter a valid 6-digit Indian PIN code.';
  }
  if (input.notes && input.notes.trim().length > 500) {
    errors.notes = 'Order notes must be 500 characters or fewer.';
  }
  return errors;
}

export function generateOrderNumber(year = new Date().getFullYear()): string {
  const token = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `NSS-ORD-${year}-${token}`;
}

export function isBlogPostVisiblePublicly(post: Pick<BlogPost, 'publishStatus' | 'scheduledPublishAt'>, nowIso = new Date().toISOString()): boolean {
  if (post.publishStatus === 'Published') return true;
  if (post.publishStatus === 'Scheduled' && post.scheduledPublishAt) {
    return post.scheduledPublishAt <= nowIso;
  }
  return false;
}

export function filterAndSearchBlogPosts(
  posts: BlogPost[],
  opts: { category?: string; search?: string }
): BlogPost[] {
  const cat = (opts.category || 'ALL').trim();
  const q = (opts.search || '').trim().toLowerCase();
  return posts.filter((p) => {
    if (cat !== 'ALL' && p.category !== cat) return false;
    if (q) {
      const hay = `${p.title} ${p.titleHi || ''} ${p.excerpt} ${p.excerptHi || ''} ${p.category} ${p.authorName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function filterAndSearchFaqs(
  faqs: FaqItem[],
  opts: { category?: string; search?: string }
): FaqItem[] {
  const cat = (opts.category || 'ALL').trim();
  const q = (opts.search || '').trim().toLowerCase();
  return faqs.filter((item) => {
    if (cat !== 'ALL' && item.category !== cat) return false;
    if (q) {
      const hay = `${item.question} ${item.questionHi || ''} ${item.answer} ${item.answerHi || ''} ${item.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
