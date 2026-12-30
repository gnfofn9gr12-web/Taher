import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Lock, MapPin, Phone, Search, X } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { MenuSectionCard } from './components/MenuSectionCard';
import { DEFAULT_CATEGORIES, DEFAULT_ITEMS, DEFAULT_SITE_CONFIG } from './data/defaultMenu';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  checkIsUserAdmin,
  deleteMenuItemById,
  resetChefPhotoToDefault,
  saveMenuItem,
  saveSiteConfig,
  saveUploadedChefPhoto,
  seedFullMenuToFirestore,
  subscribeCategories,
  subscribeChefPhoto,
  subscribeMenuItems,
  subscribeSiteConfig,
} from './lib/menuService';
import type { MenuCategory, MenuItem, SiteConfig, SiteMedia } from './types/menu';

export default function App() {
  const [view, setView] = useState<'menu' | 'admin'>('menu');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('cat_italian_pizza');
  const [searchQuery, setSearchQuery] = useState('');
  const [chefImgFailed, setChefImgFailed] = useState(false);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  // Live Firestore state (falls back seamlessly to authentic defaults until seeded)
  const [remoteConfig, setRemoteConfig] = useState<SiteConfig | null>(null);
  const [remoteChefMedia, setRemoteChefMedia] = useState<SiteMedia | null>(null);
  const [remoteCategories, setRemoteCategories] = useState<MenuCategory[]>([]);
  const [remoteItems, setRemoteItems] = useState<MenuItem[]>([]);
  const [hasDbCategories, setHasDbCategories] = useState(false);
  const [hasDbItems, setHasDbItems] = useState(false);

  const isDbSeeded = hasDbCategories && hasDbItems;
  const siteConfig = remoteConfig ?? DEFAULT_SITE_CONFIG;
  const categories = hasDbCategories ? remoteCategories : DEFAULT_CATEGORIES;
  const items = hasDbItems ? remoteItems : DEFAULT_ITEMS;

  const activeChefPhoto = useMemo(() => {
    if (chefImgFailed) return DEFAULT_SITE_CONFIG.chefPhotoUrl;
    if (siteConfig.useUploadedPhoto && remoteChefMedia?.dataUrl) {
      return remoteChefMedia.dataUrl;
    }
    return siteConfig.chefPhotoUrl || DEFAULT_SITE_CONFIG.chefPhotoUrl;
  }, [chefImgFailed, siteConfig.useUploadedPhoto, siteConfig.chefPhotoUrl, remoteChefMedia]);

  useEffect(() => {
    setChefImgFailed(false);
  }, [siteConfig.chefPhotoUrl, siteConfig.useUploadedPhoto, remoteChefMedia?.dataUrl]);

  // Boot connection check & auth listener
  useEffect(() => {
    void testConnection();
    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const adminFlag = await checkIsUserAdmin(
          nextUser.uid,
          nextUser.email,
          nextUser.emailVerified,
        );
        setIsAdmin(adminFlag);
      } else {
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });
    return () => unsubAuth();
  }, []);

  // Live public menu subscriptions
  useEffect(() => {
    const unsubConfig = subscribeSiteConfig((cfg) => setRemoteConfig(cfg));
    const unsubMedia = subscribeChefPhoto((media) => setRemoteChefMedia(media));
    const unsubCats = subscribeCategories((cats, exists) => {
      setRemoteCategories(cats);
      setHasDbCategories(exists);
    });
    const unsubItems = subscribeMenuItems((rows, exists) => {
      setRemoteItems(rows);
      setHasDbItems(exists);
    });

    return () => {
      unsubConfig();
      unsubMedia();
      unsubCats();
      unsubItems();
    };
  }, []);

  // Keep selected category valid when remote categories change
  useEffect(() => {
    if (activeCategoryId === 'all') return;
    if (!categories.some((c) => c.id === activeCategoryId)) {
      setActiveCategoryId(categories[0]?.id ?? 'all');
    }
  }, [categories, activeCategoryId]);

  const itemsByCategory = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    const q = searchQuery.trim().toLowerCase();

    for (const cat of categories) {
      map.set(cat.id, []);
    }

    for (const item of items) {
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = map.get(item.categoryId);
      if (list) list.push(item);
    }

    return map;
  }, [categories, items, searchQuery]);

  const visibleCategories = useMemo(() => {
    const hasSearch = searchQuery.trim().length > 0;
    if (hasSearch || activeCategoryId === 'all') {
      return categories.filter((c) => (itemsByCategory.get(c.id)?.length ?? 0) > 0);
    }
    return categories.filter((c) => c.id === activeCategoryId);
  }, [categories, activeCategoryId, searchQuery, itemsByCategory]);

  // Admin handlers (auto-seed first if Firestore is empty during an explicit manager save)
  async function ensureSeededBeforeWrite() {
    if (!isDbSeeded) {
      await seedFullMenuToFirestore(siteConfig);
    }
  }

  async function handleSignIn() {
    await signInWithPopup(auth, googleProvider);
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  async function handleSeedMenu() {
    await seedFullMenuToFirestore(siteConfig);
  }

  async function handleSaveItem(item: MenuItem, isNew: boolean) {
    await ensureSeededBeforeWrite();
    await saveMenuItem(item, isNew);
  }

  async function handleDeleteItem(itemId: string) {
    await ensureSeededBeforeWrite();
    await deleteMenuItemById(itemId);
  }

  async function handleSaveConfig(next: SiteConfig) {
    await ensureSeededBeforeWrite();
    await saveSiteConfig(next);
  }

  async function handleUploadChefPhoto(media: SiteMedia) {
    await ensureSeededBeforeWrite();
    await saveUploadedChefPhoto(media, siteConfig);
  }

  async function handleResetChefPhoto() {
    await ensureSeededBeforeWrite();
    await resetChefPhotoToDefault(siteConfig);
  }

  if (view === 'admin') {
    return (
      <AdminPanel
        user={user}
        isAdmin={isAdmin}
        authLoading={authLoading}
        isDbSeeded={isDbSeeded}
        categories={categories}
        items={items}
        siteConfig={siteConfig}
        activeChefPhoto={activeChefPhoto}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSeedMenu={handleSeedMenu}
        onSaveItem={handleSaveItem}
        onDeleteItem={handleDeleteItem}
        onSaveConfig={handleSaveConfig}
        onUploadChefPhoto={handleUploadChefPhoto}
        onResetChefPhoto={handleResetChefPhoto}
        onBackToMenu={() => setView('menu')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#faf5ea] text-[#1e1b18] flex flex-col pb-20">
      {/* Crimson Identity Hero Banner matching attached mockup */}
      <header className="bg-[#b81d18] text-white relative">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-8 sm:py-11">
          {/* Subtle top utility action for restaurant manager */}
          <div className="flex justify-end mb-3 sm:mb-2">
            <button
              type="button"
              onClick={() => setView('admin')}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white/12 hover:bg-white/22 text-white/95 text-xs font-display font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock size={13} />
              <span>لوحة المدير</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-5 sm:gap-10">
            {/* Right side (RTL): Brand Wordmark & Slogan */}
            <div className="min-w-0 flex-1">
              <h1
                className="font-display font-black text-white leading-[1.12] tracking-tight"
                style={{ fontSize: 'clamp(2.25rem, 6vw, 4.25rem)', textWrap: 'balance' }}
              >
                {siteConfig.restaurantName}
              </h1>
              {siteConfig.slogan && (
                <p className="mt-2 sm:mt-3 font-display font-bold text-[#f6c84c] text-base sm:text-2xl leading-snug">
                  {siteConfig.slogan}
                </p>
              )}
              {siteConfig.address && (
                <p className="hidden sm:flex items-center gap-1.5 mt-4 text-sm text-white/85 leading-relaxed">
                  <MapPin size={15} className="shrink-0 text-[#f6c84c]" aria-hidden="true" />
                  <span>{siteConfig.address}</span>
                </p>
              )}
            </div>

            {/* Left side (RTL): Circular Chef Portrait with Cream Border Ring */}
            <div className="w-28 h-28 sm:w-44 sm:h-44 lg:w-52 lg:h-52 rounded-full border-[5px] sm:border-[7px] border-[#faf5ea] bg-[#faf5ea] overflow-hidden shrink-0 shadow-[0_12px_32px_rgba(0,0,0,0.22)]">
              <img
                src={activeChefPhoto}
                alt={siteConfig.restaurantName}
                referrerPolicy="no-referrer"
                onError={() => setChefImgFailed(true)}
                className="w-full h-full object-cover scale-[1.06]"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Category Filter Tabs matching Golden Yellow mockup buttons */}
      <nav
        aria-label="أقسام المنيو"
        className="sticky top-0 z-20 bg-[#faf5ea]/95 backdrop-blur-sm border-b border-[#1e1b18]/8"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-3.5">
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center">
            {categories.map((cat) => {
              const isActive = activeCategoryId === cat.id && searchQuery.trim() === '';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategoryId(cat.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full font-display text-sm sm:text-base font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer min-h-[40px] ${
                    isActive
                      ? 'bg-[#e8ad26] text-[#1e1b18] border-[1.5px] border-[#e8ad26] shadow-xs'
                      : 'bg-[#fffdf7] text-[#1e1b18] border-[1.5px] border-[#e8ad26] hover:bg-[#fdf2d1]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategoryId('all');
              }}
              className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full font-display text-sm sm:text-base font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer min-h-[40px] ${
                activeCategoryId === 'all' && searchQuery.trim() === ''
                  ? 'bg-[#b81d18] text-white border-[1.5px] border-[#b81d18]'
                  : 'bg-[#fffdf7] text-[#b81d18] border-[1.5px] border-[#b81d18]/50 hover:bg-[#b81d18]/8'
              }`}
            >
              كل المنيو
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 pt-6 pb-10 space-y-6">
        {/* Compact live search bar */}
        <div className="relative max-w-md mx-auto">
          <Search
            size={18}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-[#5a524a]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن صنف... (مثال: مارجريتا، زينجر، جمبري)"
            className="w-full h-11 pr-11 pl-10 rounded-full bg-[#fffdf7] border border-[#1e1b18]/20 text-sm text-[#1e1b18] placeholder:text-[#5a524a]/75 focus:outline-none focus:border-[#b81d18]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-[#f2ead8] flex items-center justify-center text-[#5a524a] cursor-pointer"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Active Menu Section Cards */}
        {visibleCategories.length === 0 ? (
          <div className="bg-[#fffdf7] border-[1.5px] border-[#1e1b18]/20 rounded-[28px] p-10 text-center">
            <p className="font-display text-lg font-bold text-[#1e1b18]">
              لم نجد أصنافاً مطابقة لـ "{searchQuery}"
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 h-10 px-6 rounded-full bg-[#e8ad26] text-[#1e1b18] font-display font-bold text-sm hover:bg-[#d89c17] transition-colors cursor-pointer"
            >
              عرض المنيو بالكامل
            </button>
          </div>
        ) : (
          <div className="space-y-7">
            {visibleCategories.map((cat) => (
              <MenuSectionCard
                key={cat.id}
                category={cat}
                items={itemsByCategory.get(cat.id) ?? []}
              />
            ))}
          </div>
        )}

        {/* Restaurant Details Footer */}
        <footer className="pt-6 pb-4 text-center space-y-2.5 text-sm text-[#5a524a] border-t border-[#1e1b18]/12">
          {siteConfig.chefNote && (
            <p className="font-display font-bold text-[#1e1b18] text-base">
              {siteConfig.chefNote}
            </p>
          )}
          {siteConfig.address && (
            <p className="flex items-center justify-center gap-1.5 leading-relaxed">
              <MapPin size={15} className="text-[#b81d18] shrink-0" aria-hidden="true" />
              <span>{siteConfig.address}</span>
            </p>
          )}
          {siteConfig.complaintsPhone && (
            <p>
              للشكاوى والمقترحات:{' '}
              <a
                href={`tel:${siteConfig.complaintsPhone}`}
                dir="ltr"
                className="font-display font-bold text-[#b81d18] hover:underline tabular-nums inline-block"
              >
                {siteConfig.complaintsPhone}
              </a>
            </p>
          )}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setView('admin')}
              className="text-xs font-display font-bold text-[#5a524a] hover:text-[#b81d18] underline underline-offset-4 transition-colors cursor-pointer"
            >
              إدارة المنيو (للمدير)
            </button>
          </div>
        </footer>
      </main>

      {/* Fixed Bottom Crimson Delivery Bar matching mockup */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-[#b81d18] text-white shadow-[0_-4px_18px_rgba(0,0,0,0.14)]">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-center gap-2 sm:gap-4 text-sm sm:text-lg font-display font-extrabold">
          <span className="inline-flex items-center gap-1.5 text-[#f6c84c] whitespace-nowrap shrink-0">
            <Phone size={16} aria-hidden="true" />
            <span>التوصيل:</span>
          </span>
          <a
            href={`tel:${siteConfig.deliveryPhone1}`}
            dir="ltr"
            className="hover:text-[#f6c84c] transition-colors tabular-nums whitespace-nowrap shrink-0"
          >
            {siteConfig.deliveryPhone1}
          </a>
          {siteConfig.deliveryPhone2 && (
            <>
              <span className="text-white/60" aria-hidden="true">
                -
              </span>
              <a
                href={`tel:${siteConfig.deliveryPhone2}`}
                dir="ltr"
                className="hover:text-[#f6c84c] transition-colors tabular-nums whitespace-nowrap shrink-0"
              >
                {siteConfig.deliveryPhone2}
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
