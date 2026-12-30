import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_CATEGORIES, DEFAULT_ITEMS, DEFAULT_SITE_CONFIG } from '../data/defaultMenu';
import type { MenuCategory, MenuItem, SiteConfig, SiteMedia } from '../types/menu';
import { auth, db, handleFirestoreError, OperationType, PRIMARY_ADMIN_EMAIL } from './firebase';
import { clampText, isValidPhotoUrl, LIMITS, sanitizeId, sanitizePrices } from './validation';

const BRANDING_PATH = 'site_config/branding';
const MEDIA_PATH = 'site_media/chef_photo';

export async function checkIsUserAdmin(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (!uid || !emailVerified) return false;
  if (email && email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export function subscribeSiteConfig(
  onData: (config: SiteConfig | null) => void,
  onError?: (err: unknown) => void,
): () => void {
  return onSnapshot(
    doc(db, 'site_config', 'branding'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        restaurantName: String(d.restaurantName ?? DEFAULT_SITE_CONFIG.restaurantName),
        slogan: String(d.slogan ?? DEFAULT_SITE_CONFIG.slogan),
        deliveryPhone1: String(d.deliveryPhone1 ?? DEFAULT_SITE_CONFIG.deliveryPhone1),
        deliveryPhone2: String(d.deliveryPhone2 ?? DEFAULT_SITE_CONFIG.deliveryPhone2),
        complaintsPhone: String(d.complaintsPhone ?? DEFAULT_SITE_CONFIG.complaintsPhone),
        address: String(d.address ?? DEFAULT_SITE_CONFIG.address),
        chefNote: String(d.chefNote ?? DEFAULT_SITE_CONFIG.chefNote),
        chefPhotoUrl: String(d.chefPhotoUrl ?? DEFAULT_SITE_CONFIG.chefPhotoUrl),
        useUploadedPhoto: Boolean(d.useUploadedPhoto),
      });
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.GET, BRANDING_PATH);
      } catch {
        // Logged via handleFirestoreError; fallback to default branding gracefully
      }
    },
  );
}

export function subscribeChefPhoto(
  onData: (media: SiteMedia | null) => void,
  onError?: (err: unknown) => void,
): () => void {
  return onSnapshot(
    doc(db, 'site_media', 'chef_photo'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      if (typeof d.dataUrl === 'string' && d.dataUrl.startsWith('data:image/')) {
        onData({
          dataUrl: d.dataUrl,
          mimeType: (d.mimeType ?? 'image/jpeg') as SiteMedia['mimeType'],
        });
      } else {
        onData(null);
      }
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.GET, MEDIA_PATH);
      } catch {
        // Logged via handleFirestoreError
      }
    },
  );
}

export function subscribeCategories(
  onData: (categories: MenuCategory[], existsInDb: boolean) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(
    collection(db, 'menu_categories'),
    where('sortOrder', '>=', 0),
    orderBy('sortOrder'),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData([], false);
        return;
      }
      const rows: MenuCategory[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          slug: String(data.slug ?? d.id),
          description: String(data.description ?? ''),
          sizeLabels: Array.isArray(data.sizeLabels) ? data.sizeLabels.map(String) : ['السعر'],
          sizeKeys: Array.isArray(data.sizeKeys) ? data.sizeKeys : ['single'],
          sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
          imageKey: String(data.imageKey ?? 'pizza'),
        };
      });
      onData(rows, true);
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'menu_categories');
      } catch {
        // Logged via handleFirestoreError
      }
    },
  );
}

export function subscribeMenuItems(
  onData: (items: MenuItem[], existsInDb: boolean) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(
    collection(db, 'menu_items'),
    where('sortOrder', '>=', 0),
    orderBy('sortOrder'),
    limit(350),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData([], false);
        return;
      }
      const rows: MenuItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          categoryId: String(data.categoryId ?? ''),
          name: String(data.name ?? ''),
          description: String(data.description ?? ''),
          prices: typeof data.prices === 'object' && data.prices !== null ? data.prices : {},
          priceNote: String(data.priceNote ?? ''),
          available: typeof data.available === 'boolean' ? data.available : true,
          featured: typeof data.featured === 'boolean' ? data.featured : false,
          sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
        };
      });
      onData(rows, true);
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'menu_items');
      } catch {
        // Logged via handleFirestoreError
      }
    },
  );
}

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('يجب تسجيل الدخول بحساب المدير أولاً.');
  }
  return uid;
}

/**
 * Seeds the complete transcribed Chef El-Taher menu + branding into Firestore in one atomic batch.
 * Called only on an explicit manager action (never automatically on page mount).
 */
export async function seedFullMenuToFirestore(
  existingConfig?: SiteConfig,
): Promise<void> {
  const uid = requireUid();
  const cfg = existingConfig ?? DEFAULT_SITE_CONFIG;
  const batch = writeBatch(db);

  batch.set(doc(db, 'site_config', 'branding'), {
    restaurantName: clampText(cfg.restaurantName, LIMITS.restaurantName),
    slogan: clampText(cfg.slogan, LIMITS.slogan),
    deliveryPhone1: clampText(cfg.deliveryPhone1, LIMITS.phone),
    deliveryPhone2: clampText(cfg.deliveryPhone2, LIMITS.phone),
    complaintsPhone: clampText(cfg.complaintsPhone, LIMITS.phone),
    address: clampText(cfg.address, LIMITS.address),
    chefNote: clampText(cfg.chefNote, LIMITS.chefNote),
    chefPhotoUrl: isValidPhotoUrl(cfg.chefPhotoUrl) ? cfg.chefPhotoUrl.trim() : DEFAULT_SITE_CONFIG.chefPhotoUrl,
    useUploadedPhoto: Boolean(cfg.useUploadedPhoto),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

  for (const cat of DEFAULT_CATEGORIES) {
    batch.set(doc(db, 'menu_categories', cat.id), {
      name: clampText(cat.name, LIMITS.categoryName),
      slug: sanitizeId(cat.slug),
      description: clampText(cat.description, LIMITS.categoryDescription),
      sizeLabels: cat.sizeLabels.slice(0, 4),
      sizeKeys: cat.sizeKeys.slice(0, 4),
      sortOrder: cat.sortOrder,
      imageKey: sanitizeId(cat.imageKey).slice(0, LIMITS.imageKey),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  }

  for (const item of DEFAULT_ITEMS) {
    batch.set(doc(db, 'menu_items', item.id), {
      categoryId: item.categoryId,
      name: clampText(item.name, LIMITS.itemName),
      description: clampText(item.description, LIMITS.itemDescription),
      prices: sanitizePrices(item.prices),
      priceNote: clampText(item.priceNote, LIMITS.priceNote),
      available: Boolean(item.available),
      featured: Boolean(item.featured),
      sortOrder: item.sortOrder,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed_menu');
  }
}

export async function saveMenuItem(item: MenuItem, isNew: boolean): Promise<void> {
  const uid = requireUid();
  const id = sanitizeId(item.id);
  const path = `menu_items/${id}`;
  const payload = {
    categoryId: sanitizeId(item.categoryId),
    name: clampText(item.name, LIMITS.itemName),
    description: clampText(item.description, LIMITS.itemDescription),
    prices: sanitizePrices(item.prices),
    priceNote: clampText(item.priceNote, LIMITS.priceNote),
    available: Boolean(item.available),
    featured: Boolean(item.featured),
    sortOrder: Math.max(0, Math.min(10000, Math.round(item.sortOrder))),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'menu_items', id), payload);
    } else {
      await setDoc(doc(db, 'menu_items', id), payload, { merge: false });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteMenuItemById(itemId: string): Promise<void> {
  requireUid();
  const id = sanitizeId(itemId);
  const path = `menu_items/${id}`;
  try {
    await deleteDoc(doc(db, 'menu_items', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSiteConfig(config: SiteConfig): Promise<void> {
  const uid = requireUid();
  const safePhotoUrl = isValidPhotoUrl(config.chefPhotoUrl)
    ? config.chefPhotoUrl.trim()
    : DEFAULT_SITE_CONFIG.chefPhotoUrl;

  const payload = {
    restaurantName: clampText(config.restaurantName, LIMITS.restaurantName) || DEFAULT_SITE_CONFIG.restaurantName,
    slogan: clampText(config.slogan, LIMITS.slogan),
    deliveryPhone1: clampText(config.deliveryPhone1, LIMITS.phone),
    deliveryPhone2: clampText(config.deliveryPhone2, LIMITS.phone),
    complaintsPhone: clampText(config.complaintsPhone, LIMITS.phone),
    address: clampText(config.address, LIMITS.address),
    chefNote: clampText(config.chefNote, LIMITS.chefNote),
    chefPhotoUrl: safePhotoUrl,
    useUploadedPhoto: Boolean(config.useUploadedPhoto),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  try {
    await setDoc(doc(db, 'site_config', 'branding'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, BRANDING_PATH);
  }
}

export async function saveUploadedChefPhoto(
  media: SiteMedia,
  currentConfig: SiteConfig,
): Promise<void> {
  const uid = requireUid();
  const batch = writeBatch(db);

  batch.set(doc(db, 'site_media', 'chef_photo'), {
    dataUrl: media.dataUrl,
    mimeType: media.mimeType,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

  batch.set(doc(db, 'site_config', 'branding'), {
    restaurantName: clampText(currentConfig.restaurantName, LIMITS.restaurantName) || DEFAULT_SITE_CONFIG.restaurantName,
    slogan: clampText(currentConfig.slogan, LIMITS.slogan),
    deliveryPhone1: clampText(currentConfig.deliveryPhone1, LIMITS.phone),
    deliveryPhone2: clampText(currentConfig.deliveryPhone2, LIMITS.phone),
    complaintsPhone: clampText(currentConfig.complaintsPhone, LIMITS.phone),
    address: clampText(currentConfig.address, LIMITS.address),
    chefNote: clampText(currentConfig.chefNote, LIMITS.chefNote),
    chefPhotoUrl: isValidPhotoUrl(currentConfig.chefPhotoUrl)
      ? currentConfig.chefPhotoUrl.trim()
      : DEFAULT_SITE_CONFIG.chefPhotoUrl,
    useUploadedPhoto: true,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MEDIA_PATH);
  }
}

export async function resetChefPhotoToDefault(currentConfig: SiteConfig): Promise<void> {
  const uid = requireUid();
  try {
    await updateDoc(doc(db, 'site_config', 'branding'), {
      chefPhotoUrl: DEFAULT_SITE_CONFIG.chefPhotoUrl,
      useUploadedPhoto: false,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (error) {
    // If branding doc wasn't created yet, write it cleanly
    try {
      await saveSiteConfig({
        ...currentConfig,
        chefPhotoUrl: DEFAULT_SITE_CONFIG.chefPhotoUrl,
        useUploadedPhoto: false,
      });
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.WRITE, BRANDING_PATH);
    }
    void error;
  }
}
