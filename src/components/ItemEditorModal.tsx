import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { MenuCategory, MenuItem, PriceMap, PriceSizeKey } from '../types/menu';
import { LIMITS, sanitizeId } from '../lib/validation';

interface ItemEditorModalProps {
  categories: MenuCategory[];
  initialItem: MenuItem | null;
  defaultCategoryId: string;
  nextSortOrder: number;
  isSaving: boolean;
  onSave: (item: MenuItem, isNew: boolean) => Promise<void>;
  onClose: () => void;
}

const ALL_SIZE_LABELS: Record<PriceSizeKey, string> = {
  s: 'صغير (ص)',
  m: 'وسط (و)',
  l: 'كبير (ك)',
  xl: 'عائلي (ع)',
  single: 'السعر الموحد',
};

export function ItemEditorModal({
  categories,
  initialItem,
  defaultCategoryId,
  nextSortOrder,
  isSaving,
  onSave,
  onClose,
}: ItemEditorModalProps) {
  const isNew = initialItem === null;
  const [categoryId, setCategoryId] = useState(
    initialItem?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? '',
  );
  const [name, setName] = useState(initialItem?.name ?? '');
  const [description, setDescription] = useState(initialItem?.description ?? '');
  const [priceNote, setPriceNote] = useState(initialItem?.priceNote ?? '');
  const [available, setAvailable] = useState(initialItem?.available ?? true);
  const [featured, setFeatured] = useState(initialItem?.featured ?? false);
  const [sortOrder, setSortOrder] = useState(String(initialItem?.sortOrder ?? nextSortOrder));
  const [priceInputs, setPriceInputs] = useState<Record<PriceSizeKey, string>>({
    s: initialItem?.prices.s !== undefined ? String(initialItem.prices.s) : '',
    m: initialItem?.prices.m !== undefined ? String(initialItem.prices.m) : '',
    l: initialItem?.prices.l !== undefined ? String(initialItem.prices.l) : '',
    xl: initialItem?.prices.xl !== undefined ? String(initialItem.prices.xl) : '',
    single: initialItem?.prices.single !== undefined ? String(initialItem.prices.single) : '',
  });
  const [error, setError] = useState('');

  const activeCategory = categories.find((c) => c.id === categoryId) ?? categories[0];
  const activeSizeKeys: PriceSizeKey[] = activeCategory?.sizeKeys ?? ['single'];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('يرجى إدخال اسم الصنف.');
      return;
    }

    const prices: PriceMap = {};
    for (const key of activeSizeKeys) {
      const raw = priceInputs[key].trim();
      if (raw !== '') {
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > LIMITS.maxPrice) {
          setError(`السعر غير صالح في خانة ${ALL_SIZE_LABELS[key]}.`);
          return;
        }
        prices[key] = parsed;
      }
    }

    if (Object.keys(prices).length === 0 && !priceNote.trim()) {
      setError('يرجى إدخال سعر واحد على الأقل أو كتابة ملاحظة سعر (مثل: حسب سعر اليوم).');
      return;
    }

    const id = initialItem
      ? initialItem.id
      : sanitizeId(`item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

    const parsedOrder = Number(sortOrder);
    const payload: MenuItem = {
      id,
      categoryId: activeCategory?.id ?? categoryId,
      name: trimmedName.slice(0, LIMITS.itemName),
      description: description.trim().slice(0, LIMITS.itemDescription),
      prices,
      priceNote: priceNote.trim().slice(0, LIMITS.priceNote),
      available,
      featured,
      sortOrder: Number.isFinite(parsedOrder) && parsedOrder >= 0 ? Math.round(parsedOrder) : nextSortOrder,
    };

    try {
      await onSave(payload, isNew);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الصنف. حاول مرة أخرى.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-editor-title"
    >
      <div className="bg-[#fffdf7] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#1e1b18]/15 max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-[#fffdf7] border-b border-[#1e1b18]/10 px-6 py-4 flex items-center justify-between z-10">
          <h3 id="item-editor-title" className="font-display text-xl font-black text-[#1e1b18]">
            {isNew ? 'إضافة صنف جديد' : `تعديل: ${initialItem.name}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-full hover:bg-[#f2ead8] flex items-center justify-center text-[#1e1b18] transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-[#b81d18]/10 border border-[#b81d18]/30 text-[#941410] text-sm font-bold">
              {error}
            </div>
          )}

          <div>
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
              القسم
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-[#1e1b18] text-sm font-medium focus:outline-none focus:border-[#b81d18]"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
              اسم الصنف
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={LIMITS.itemName}
              placeholder="مثال: مارجريتا"
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-[#1e1b18] text-sm focus:outline-none focus:border-[#b81d18]"
              required
            />
          </div>

          <div>
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
              وصف مختصر (اختياري)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={LIMITS.itemDescription}
              placeholder="مكونات الصنف أو محتويات الوجبة"
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-[#1e1b18] text-sm focus:outline-none focus:border-[#b81d18]"
            />
          </div>

          <div>
            <p className="font-display text-sm font-bold text-[#1e1b18] mb-2">
              الأسعار (بالجنيه المصري)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {activeSizeKeys.map((key) => (
                <div key={key}>
                  <label className="block text-xs font-bold text-[#5a524a] mb-1">
                    {ALL_SIZE_LABELS[key]}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={LIMITS.maxPrice}
                    step="1"
                    inputMode="numeric"
                    value={priceInputs[key]}
                    onChange={(e) =>
                      setPriceInputs((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder="—"
                    className="w-full h-11 px-3 rounded-xl bg-white border border-[#1e1b18]/20 text-[#1e1b18] text-sm font-bold tabular-nums focus:outline-none focus:border-[#b81d18]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
                ملاحظة سعر بديلة (اختياري)
              </label>
              <input
                type="text"
                value={priceNote}
                onChange={(e) => setPriceNote(e.target.value)}
                maxLength={LIMITS.priceNote}
                placeholder="مثال: حسب سعر اليوم"
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-[#1e1b18] text-sm focus:outline-none focus:border-[#b81d18]"
              />
            </div>

            <div>
              <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
                ترتيب العرض
              </label>
              <input
                type="number"
                min="0"
                max="10000"
                step="1"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-[#1e1b18] text-sm tabular-nums focus:outline-none focus:border-[#b81d18]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
                className="w-4 h-4 accent-[#b81d18]"
              />
              <span className="text-sm font-bold text-[#1e1b18]">متاح للطلب حالياً</span>
            </label>
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#e8ad26]"
              />
              <span className="text-sm font-bold text-[#1e1b18]">تمييز كـ "اختيار الشيف"</span>
            </label>
          </div>

          <div className="flex items-center gap-3 pt-3 border-t border-[#1e1b18]/10">
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 h-12 rounded-full bg-[#b81d18] text-white font-display font-bold text-sm hover:bg-[#941410] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isSaving ? 'جارٍ الحفظ...' : isNew ? 'إضافة الصنف للمنيو' : 'حفظ التعديلات'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-12 px-6 rounded-full border border-[#1e1b18]/25 text-[#1e1b18] font-display font-bold text-sm hover:bg-[#f2ead8] transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
