import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMerchandiseTotals,
  estimateReadingTimeMinutes,
  filterAndSearchBlogPosts,
  filterAndSearchFaqs,
  formatINR,
  generateOrderNumber,
  resolveVariantStock,
  slugifyText,
  validateCheckoutAddress,
  variantStockKey,
} from './store.ts';
import type { BlogPost, FaqItem, MerchandiseProduct, StoreSettings } from '../types/nss.ts';

const BASE_SETTINGS: StoreSettings = {
  storeEnabled: true,
  testMode: true,
  codEnabled: true,
  shippingFeeINR: 60,
  freeShippingThresholdINR: 999,
  supportEmail: 'nss@gecgodda.ac.in',
  supportPhone: '+91 9876543210',
};

const SAMPLE_PRODUCT: MerchandiseProduct = {
  id: 'prod-tee-01',
  slug: 'nss-gec-godda-official-tee',
  name: 'NSS Official Navy Volunteer T-Shirt',
  category: 'Apparel',
  description: 'Breathable cotton polo with official NSS emblem.',
  images: ['/assets/aistudio/image_603871f0.png'],
  priceINR: 450,
  sizes: ['S', 'M', 'L', 'XL'],
  colors: ['Navy', 'White'],
  variantStock: {
    [variantStockKey('M', 'Navy')]: 8,
    [variantStockKey('L', 'White')]: 0,
  },
  totalStock: 10,
  active: true,
  featured: true,
  allowCod: true,
};

test('slugifyText, estimateReadingTimeMinutes, and formatINR produce normalized values', () => {
  assert.equal(slugifyText('Mega Campus Plantation Drive 2026!'), 'mega-campus-plantation-drive-2026');
  assert.equal(formatINR(1250), '₹1,250');
  assert.equal(estimateReadingTimeMinutes('one two three'), 1);
  assert.equal(estimateReadingTimeMinutes(Array(450).fill('service').join(' ')), 3);
  assert.match(generateOrderNumber(2026), /^NSS-ORD-2026-[A-Z0-9]+$/);
});

test('resolveVariantStock falls back cleanly and detects out-of-stock variants', () => {
  assert.equal(resolveVariantStock(SAMPLE_PRODUCT, 'M', 'Navy'), 8);
  assert.equal(resolveVariantStock(SAMPLE_PRODUCT, 'L', 'White'), 0);
  assert.equal(resolveVariantStock(SAMPLE_PRODUCT, 'XL', 'Navy'), 10);
});

test('calculateMerchandiseTotals enforces stock, computes INR totals, and applies free shipping threshold', () => {
  const order1 = calculateMerchandiseTotals(
    [{ product: SAMPLE_PRODUCT, size: 'M', color: 'Navy', quantity: 2 }],
    BASE_SETTINGS
  );
  assert.equal(order1.subtotalINR, 900);
  assert.equal(order1.shippingINR, 60);
  assert.equal(order1.totalINR, 960);
  assert.equal(order1.codAllowed, true);

  const order2 = calculateMerchandiseTotals(
    [{ product: SAMPLE_PRODUCT, size: 'M', color: 'Navy', quantity: 3 }],
    BASE_SETTINGS
  );
  assert.equal(order2.subtotalINR, 1350);
  assert.equal(order2.shippingINR, 0);
  assert.equal(order2.totalINR, 1350);

  assert.throws(() => {
    calculateMerchandiseTotals(
      [{ product: SAMPLE_PRODUCT, size: 'L', color: 'White', quantity: 1 }],
      BASE_SETTINGS
    );
  }, /out of stock/i);
});

test('validateCheckoutAddress validates Indian 6-digit PIN code and required delivery fields', () => {
  const bad = validateCheckoutAddress({
    customerName: 'A',
    customerEmail: 'invalid-email',
    customerPhone: '123',
    addressLine: '12',
    city: '',
    state: 'JH',
    pinCode: '8141',
  });
  assert.ok(bad.customerName);
  assert.ok(bad.customerEmail);
  assert.ok(bad.customerPhone);
  assert.ok(bad.addressLine);
  assert.ok(bad.city);
  assert.ok(bad.pinCode);

  const good = validateCheckoutAddress({
    customerName: 'Aman Kumar',
    customerEmail: 'aman@example.com',
    customerPhone: '9876543210',
    addressLine: 'Boys Hostel 2, GEC Godda Campus',
    city: 'Godda',
    state: 'Jharkhand',
    pinCode: '814133',
  });
  assert.deepEqual(good, {});
});

test('filterAndSearchBlogPosts and filterAndSearchFaqs filter accurately', () => {
  const posts: BlogPost[] = [
    {
      id: '1',
      slug: 'blood-camp-report',
      title: 'Annual Blood Donation Camp',
      excerpt: 'Voluntary drive with District Hospital',
      content: 'Full story content',
      category: 'Health',
      authorName: 'NSS Team',
      publishedDate: '2026-10-02',
      readingTimeMinutes: 3,
      publishStatus: 'Published',
      featured: true,
    },
  ];
  assert.equal(filterAndSearchBlogPosts(posts, { category: 'Health', search: 'blood' }).length, 1);
  assert.equal(filterAndSearchBlogPosts(posts, { category: 'Environment', search: '' }).length, 0);

  const faqs: FaqItem[] = [
    {
      id: 'f1',
      question: 'How do I verify an NSS certificate?',
      answer: 'Enter your official certificate ID on the Certificate Verification page.',
      category: 'Certificates',
      displayOrder: 1,
      publishStatus: 'Published',
    },
  ];
  assert.equal(filterAndSearchFaqs(faqs, { category: 'Certificates', search: 'verify' }).length, 1);
  assert.equal(filterAndSearchFaqs(faqs, { category: 'Merchandise', search: '' }).length, 0);
});
