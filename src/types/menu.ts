export type PriceSizeKey = 's' | 'm' | 'l' | 'xl' | 'single';

export interface PriceMap {
  s?: number;
  m?: number;
  l?: number;
  xl?: number;
  single?: number;
}

export interface SiteConfig {
  restaurantName: string;
  slogan: string;
  deliveryPhone1: string;
  deliveryPhone2: string;
  complaintsPhone: string;
  address: string;
  chefNote: string;
  chefPhotoUrl: string;
  useUploadedPhoto: boolean;
}

export interface SiteMedia {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/jpg' | 'image/png' | 'image/webp';
}

export interface MenuCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  sizeLabels: string[];
  sizeKeys: PriceSizeKey[];
  sortOrder: number;
  imageKey: string;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  prices: PriceMap;
  priceNote: string;
  available: boolean;
  featured: boolean;
  sortOrder: number;
}
