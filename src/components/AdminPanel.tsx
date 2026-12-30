import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CloudUpload,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { MenuCategory, MenuItem, SiteConfig, SiteMedia } from '../types/menu';
import { formatPrice } from '../lib/validation';
import { ChefPhotoSettings } from './ChefPhotoSettings';
import { ItemEditorModal } from './ItemEditorModal';

interface AdminPanelProps {
  user: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  isDbSeeded: boolean;
  categories: MenuCategory[];
  items: MenuItem[];
  siteConfig: SiteConfig;
  activeChefPhoto: string;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSeedMenu: () => Promise<void>;
  onSaveItem: (item: MenuItem, isNew: boolean) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onSaveConfig: (config: SiteConfig) => Promise<void>;
  onUploadChefPhoto: (media: SiteMedia) => Promise<void>;
  onResetChefPhoto: () => Promise<void>;
  onBackToMenu: () => void;
}

export function AdminPanel({
  user,
  isAdmin,
  authLoading,
  isDbSeeded,
  categories,
  items,
  siteConfig,
  activeChefPhoto,
  onSignIn,
  onSignOut,
  onSeedMenu,
  onSaveItem,
  onDeleteItem,
  onSaveConfig,
  onUploadChefPhoto,
  onResetChefPhoto,
  onBackToMenu,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<'items' | 'brand'>('items');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(categories[0]?.id ?? 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategoryId !== 'all' && item.categoryId !== selectedCategoryId) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
      );
    });
  }, [items, selectedCategoryId, searchQuery]);

  const categoryById = useMemo(() => {
    const map = new Map<string, MenuCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const nextSortOrder = useMemo(() => {
    const scope =
      selectedCategoryId === 'all'
        ? items
        : items.filter((i) => i.categoryId === selectedCategoryId);
    const maxOrder = scope.reduce((max, i) => Math.max(max, i.sortOrder), 0);
    return maxOrder + 10;
  }, [items, selectedCategoryId]);

  async function handleSeed() {
    setIsBusy(true);
    setFeedback(null);
    try {
      await onSeedMenu();
      setFeedback({
        type: 'success',
        text: 'تم حفظ ونشر المنيو الكامل في قاعدة البيانات بنجاح. أي تعديل الآن يظهر فوراً للعملاء.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر نشر المنيو في قاعدة البيانات.',
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDelete(itemId: string) {
    setIsBusy(true);
    setFeedback(null);
    try {
      await onDeleteItem(itemId);
      setConfirmDeleteId(null);
      setFeedback({ type: 'success', text: 'تم حذف الصنف من المنيو.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر حذف الصنف.',
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSaveWithFeedback(item: MenuItem, isNew: boolean) {
    setIsBusy(true);
    setFeedback(null);
    try {
      await onSaveItem(item, isNew);
      setFeedback({
        type: 'success',
        text: isNew ? `تم إضافة "${item.name}" إلى المنيو.` : `تم تحديث "${item.name}" بنجاح.`,
      });
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf5ea] text-[#1e1b18] pb-16">
      {/* Top Admin Header */}
      <header className="bg-[#b81d18] text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToMenu}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-sm font-display font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ArrowRight size={17} />
              <span>العودة للمنيو</span>
            </button>
            <h1 className="font-display text-lg sm:text-xl font-black truncate">
              لوحة تحكم المدير
            </h1>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-[#e8ad26] text-[#1e1b18] text-xs sm:text-sm font-display font-bold hover:bg-[#d89c17] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogOut size={16} />
              <span>خروج</span>
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {authLoading ? (
          <div className="max-w-md mx-auto bg-[#fffdf7] border border-[#1e1b18]/15 rounded-3xl p-10 text-center">
            <p className="font-display font-bold text-[#5a524a]">جارٍ التحقق من الحساب...</p>
          </div>
        ) : !user ? (
          <div className="max-w-md mx-auto bg-[#fffdf7] border-[1.5px] border-[#1e1b18]/15 rounded-3xl p-8 text-center">
            <div className="w-24 h-24 rounded-full border-4 border-[#e8ad26] overflow-hidden mx-auto mb-5 bg-[#faf5ea]">
              <img
                src={activeChefPhoto}
                alt={siteConfig.restaurantName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.06]"
              />
            </div>
            <h2 className="font-display text-2xl font-black text-[#1e1b18] mb-2">
              دخول مدير المطعم
            </h2>
            <p className="text-sm text-[#5a524a] mb-6 leading-relaxed">
              سجل الدخول بحساب المدير لتعديل الأسعار وإضافة أو حذف الأصناف وتغيير صورة الشيف مباشرة.
            </p>
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="w-full inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-full bg-[#b81d18] text-white font-display font-bold text-sm hover:bg-[#941410] transition-colors cursor-pointer"
            >
              <LogIn size={18} />
              <span>تسجيل الدخول بحساب Google</span>
            </button>
          </div>
        ) : !isAdmin ? (
          <div className="max-w-md mx-auto bg-[#fffdf7] border border-[#b81d18]/30 rounded-3xl p-8 text-center">
            <h2 className="font-display text-2xl font-black text-[#b81d18] mb-2">
              الحساب غير مصرح له
            </h2>
            <p className="text-sm text-[#5a524a] mb-2 leading-relaxed">
              تم تسجيل الدخول باستخدام الحساب:
            </p>
            <p dir="ltr" className="text-sm font-bold text-[#1e1b18] mb-6 break-all">
              {user.email}
            </p>
            <p className="text-xs text-[#5a524a] mb-6">
              التعديل على المنيو متاح فقط لحساب المدير المعتمد. يمكنك تسجيل الخروج والتبديل لحساب المدير.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="h-11 px-6 rounded-full bg-[#b81d18] text-white font-display font-bold text-sm hover:bg-[#941410] transition-colors cursor-pointer"
              >
                تبديل الحساب
              </button>
              <button
                type="button"
                onClick={onBackToMenu}
                className="h-11 px-6 rounded-full border border-[#1e1b18]/20 text-[#1e1b18] font-display font-bold text-sm hover:bg-[#f2ead8] transition-colors cursor-pointer"
              >
                عرض المنيو
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Initial Database Seed Prompt */}
            {!isDbSeeded && (
              <div className="bg-[#fdf2d1] border border-[#c98f12]/50 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-black text-[#1e1b18]">
                    حفظ المنيو الكامل في قاعدة البيانات لأول مرة
                  </h2>
                  <p className="text-sm text-[#5a524a] mt-1">
                    البيانات الحالية معروضة من النسخة المبدئية. اضغط لنشر كل الأقسام والأصناف وحفظ أي تعديل تلقائياً للعملاء.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSeed()}
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#b81d18] text-white font-display font-bold text-sm hover:bg-[#941410] disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <CloudUpload size={18} />
                  <span>{isBusy ? 'جارٍ الحفظ...' : 'نشر المنيو الكامل الآن'}</span>
                </button>
              </div>
            )}

            {/* Admin Workspace Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 p-1 rounded-full bg-[#f2ead8] border border-[#1e1b18]/10">
                <button
                  type="button"
                  onClick={() => setActiveTab('items')}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-display text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeTab === 'items'
                      ? 'bg-[#e8ad26] text-[#1e1b18]'
                      : 'text-[#1e1b18] hover:bg-white/60'
                  }`}
                >
                  <UtensilsCrossed size={16} />
                  <span>الأصناف والأسعار</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('brand')}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-display text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeTab === 'brand'
                      ? 'bg-[#e8ad26] text-[#1e1b18]'
                      : 'text-[#1e1b18] hover:bg-white/60'
                  }`}
                >
                  <ImageIcon size={16} />
                  <span>صورة الشيف والهوية</span>
                </button>
              </div>

              {activeTab === 'items' && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#b81d18] text-white font-display font-bold text-sm hover:bg-[#941410] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Plus size={18} />
                  <span>إضافة صنف جديد</span>
                </button>
              )}
            </div>

            {feedback && (
              <div
                className={`p-4 rounded-2xl border text-sm font-bold ${
                  feedback.type === 'success'
                    ? 'bg-[#e8ad26]/20 border-[#c98f12]/40 text-[#1e1b18]'
                    : 'bg-[#b81d18]/10 border-[#b81d18]/30 text-[#941410]'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {activeTab === 'brand' ? (
              <ChefPhotoSettings
                config={siteConfig}
                activePhotoSrc={activeChefPhoto}
                onSaveConfig={onSaveConfig}
                onUploadPhoto={onUploadChefPhoto}
                onResetPhoto={onResetChefPhoto}
              />
            ) : (
              <div className="space-y-5">
                {/* Category filter pills + search */}
                <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId('all')}
                      className={`px-4 py-2 rounded-full text-xs sm:text-sm font-display font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedCategoryId === 'all'
                          ? 'bg-[#1e1b18] text-white'
                          : 'bg-[#fffdf7] border border-[#1e1b18]/20 text-[#1e1b18] hover:border-[#e8ad26]'
                      }`}
                    >
                      الكل ({items.length})
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className={`px-4 py-2 rounded-full text-xs sm:text-sm font-display font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          selectedCategoryId === cat.id
                            ? 'bg-[#1e1b18] text-white'
                            : 'bg-[#fffdf7] border border-[#1e1b18]/20 text-[#1e1b18] hover:border-[#e8ad26]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>

                  <div className="relative md:w-72 shrink-0">
                    <Search
                      size={17}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5a524a]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث عن صنف..."
                      className="w-full h-11 pr-10 pl-4 rounded-full bg-[#fffdf7] border border-[#1e1b18]/20 text-sm text-[#1e1b18] focus:outline-none focus:border-[#b81d18]"
                    />
                  </div>
                </div>

                {/* Items List Card */}
                <div className="bg-[#fffdf7] border border-[#1e1b18]/15 rounded-3xl overflow-hidden">
                  {filteredItems.length === 0 ? (
                    <div className="p-10 text-center text-[#5a524a]">
                      لا توجد أصناف مطابقة للبحث.
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#1e1b18]/10">
                      {filteredItems.map((item) => {
                        const cat = categoryById.get(item.categoryId);
                        const priceSummary = buildPriceSummary(item, cat);
                        const isConfirming = confirmDeleteId === item.id;

                        return (
                          <li
                            key={item.id}
                            className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#fdf2d1]/35 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-display text-base sm:text-lg font-bold text-[#1e1b18]">
                                  {item.name}
                                </span>
                                <span className="text-xs text-[#5a524a]">
                                  {cat?.name}
                                </span>
                                {!item.available && (
                                  <span className="text-xs font-bold text-[#b81d18]">
                                    · غير متاح
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-sm font-display font-bold text-[#b81d18] tabular-nums">
                                {priceSummary}
                              </p>
                              {item.description && (
                                <p className="mt-0.5 text-xs text-[#5a524a] truncate">
                                  {item.description}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingItem(item)}
                                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full border border-[#e8ad26] bg-[#fdf2d1]/70 text-[#1e1b18] text-xs font-display font-bold hover:bg-[#e8ad26] transition-colors cursor-pointer"
                              >
                                <Pencil size={14} />
                                <span>تعديل</span>
                              </button>

                              {isConfirming ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDelete(item.id)}
                                    className="h-10 px-3.5 rounded-full bg-[#b81d18] text-white text-xs font-display font-bold hover:bg-[#941410] transition-colors cursor-pointer"
                                  >
                                    تأكيد الحذف
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="h-10 px-3 rounded-full border border-[#1e1b18]/20 text-[#1e1b18] text-xs font-display font-bold hover:bg-[#f2ead8] transition-colors cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  aria-label={`حذف ${item.name}`}
                                  className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#b81d18]/30 text-[#b81d18] hover:bg-[#b81d18] hover:text-white transition-colors cursor-pointer"
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {(showAddModal || editingItem) && (
        <ItemEditorModal
          categories={categories}
          initialItem={editingItem}
          defaultCategoryId={
            selectedCategoryId === 'all' ? categories[0]?.id ?? '' : selectedCategoryId
          }
          nextSortOrder={nextSortOrder}
          isSaving={isBusy}
          onSave={handleSaveWithFeedback}
          onClose={() => {
            setShowAddModal(false);
            setEditingItem(null);
          }}
        />
      )}
    </div>
  );
}

function buildPriceSummary(item: MenuItem, category?: MenuCategory): string {
  if (item.priceNote && Object.keys(item.prices).length === 0) {
    return item.priceNote;
  }
  const keys = category?.sizeKeys ?? (['single', 's', 'm', 'l', 'xl'] as const);
  const labels = category?.sizeLabels ?? ['السعر', 'ص', 'و', 'ك', 'ع'];
  const parts: string[] = [];
  keys.forEach((key, idx) => {
    const val = item.prices[key];
    if (typeof val === 'number') {
      parts.push(keys.length === 1 ? formatPrice(val) : `${labels[idx]}: ${val} ج`);
    }
  });
  return parts.length > 0 ? parts.join(' · ') : item.priceNote || '—';
}
