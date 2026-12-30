import type { PriceMap, PriceSizeKey } from '../types/menu';

// Verbatim constraints synced with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  id: 128,
  restaurantName: 80,
  slogan: 120,
  phone: 25,
  address: 200,
  chefNote: 160,
  chefPhotoUrl: 1500,
  mediaDataUrl: 220000,
  categoryName: 80,
  categorySlug: 60,
  categoryDescription: 240,
  imageKey: 40,
  itemName: 100,
  itemDescription: 220,
  priceNote: 60,
  maxPrice: 50000,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const PHOTO_URL_PATTERN = /^(https:\/\/|\/assets\/).+$/;
export const DATA_URL_PATTERN = /^data:image\/(jpeg|jpg|png|webp);base64,.+$/;

export function sanitizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) {
    return `item_${Date.now()}`;
  }
  return cleaned.slice(0, LIMITS.id);
}

export function clampText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function sanitizePrices(prices: PriceMap, allowedKeys?: PriceSizeKey[]): PriceMap {
  const validKeys: PriceSizeKey[] = allowedKeys ?? ['s', 'm', 'l', 'xl', 'single'];
  const result: PriceMap = {};
  for (const key of validKeys) {
    const val = prices[key];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= LIMITS.maxPrice) {
      result[key] = Math.round(val * 100) / 100;
    }
  }
  return result;
}

export function isValidPhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.length >= 1 &&
    trimmed.length <= LIMITS.chefPhotoUrl &&
    PHOTO_URL_PATTERN.test(trimmed)
  );
}

export function formatPrice(amount?: number): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return `${amount} ج`;
}
