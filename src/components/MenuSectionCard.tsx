import { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import type { MenuCategory, MenuItem, PriceSizeKey } from '../types/menu';
import { formatPrice } from '../lib/validation';
import { CategoryVisual } from './CategoryVisual';

interface MenuSectionCardProps {
  category: MenuCategory;
  items: MenuItem[];
  showUnavailable?: boolean;
}

export function MenuSectionCard({
  category,
  items,
  showUnavailable = false,
}: MenuSectionCardProps) {
  const isMultiSize = category.sizeKeys.length > 1;
  // Default to first size on mobile dotted view for authentic single-price mockup rhythm,
  // or 'all' to view full comparison columns.
  const [selectedSize, setSelectedSize] = useState<'all' | PriceSizeKey>('all');

  const visibleItems = useMemo(() => {
    return items.filter((item) => showUnavailable || item.available);
  }, [items, showUnavailable]);

  if (visibleItems.length === 0) return null;

  const activeSizeKey: PriceSizeKey | null =
    selectedSize === 'all' ? null : selectedSize;
  const singleKey: PriceSizeKey = !isMultiSize ? category.sizeKeys[0] : 'single';

  return (
    <section
      id={`section-${category.slug}`}
      className="bg-[#fffdf7] border-[1.5px] border-[#1e1b18]/85 rounded-[28px] px-5 py-6 sm:px-9 sm:py-8 shadow-[0_8px_28px_rgba(30,27,24,0.045)]"
    >
      {/* Card Header matching attached identity mockup */}
      <div className="flex items-center justify-between gap-4 pb-5 mb-5 border-b border-[#1e1b18]/10">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl sm:text-4xl font-black text-[#1e1b18] leading-tight">
            {category.name}
          </h2>
          {category.description && (
            <p className="mt-1.5 text-sm text-[#5a524a] leading-relaxed">
              {category.description}
            </p>
          )}
        </div>
        <CategoryVisual imageKey={category.imageKey} categoryName={category.name} variant="card" />
      </div>

      {/* Interactive Size Selector for Multi-Size Categories */}
      {isMultiSize && (
        <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
          <div className="flex items-center gap-1.5 p-1 rounded-full bg-[#f2ead8] border border-[#1e1b18]/10">
            <button
              type="button"
              onClick={() => setSelectedSize('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-display font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedSize === 'all'
                  ? 'bg-[#b81d18] text-white'
                  : 'text-[#1e1b18] hover:bg-[#e8ad26]/25'
              }`}
            >
              كل الأحجام
            </button>
            {category.sizeKeys.map((key, idx) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedSize(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-display font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedSize === key
                    ? 'bg-[#e8ad26] text-[#1e1b18]'
                    : 'text-[#1e1b18] hover:bg-[#e8ad26]/25'
                }`}
              >
                {category.sizeLabels[idx]}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#5a524a] hidden sm:inline">
            الأسعار بالجنيه المصري
          </span>
        </div>
      )}

      {/* Case 1: Single Price OR Filtered Single Size — authentic dotted leader line from mockup */}
      {!isMultiSize || activeSizeKey ? (
        <ul className="space-y-4">
          {visibleItems.map((item) => {
            const key = activeSizeKey ?? singleKey;
            const amount = item.prices[key];
            const fallbackSingle =
              amount === undefined && item.priceNote
                ? item.priceNote
                : amount === undefined
                  ? firstAvailablePrice(item)
                  : formatPrice(amount);

            return (
              <li
                key={item.id}
                className={`transition-opacity ${!item.available ? 'opacity-50' : ''}`}
              >
                <div className="flex items-baseline gap-3">
                  <div className="flex items-center gap-2 shrink-0 max-w-[65%]">
                    <span className="font-display text-lg sm:text-xl font-bold text-[#1e1b18]">
                      {item.name}
                    </span>
                    {item.featured && (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-display font-bold text-[#b81d18] shrink-0"
                        title="اختيار الشيف"
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        <span className="hidden sm:inline">مميز</span>
                      </span>
                    )}
                  </div>
                  <span className="menu-dots" aria-hidden="true" />
                  <span
                    className={`font-display text-lg sm:text-xl font-extrabold tabular-nums whitespace-nowrap shrink-0 ${
                      item.priceNote && amount === undefined
                        ? 'text-[#b81d18] text-base sm:text-lg'
                        : 'text-[#1e1b18]'
                    }`}
                  >
                    {fallbackSingle}
                  </span>
                </div>
                {(item.description || !item.available) && (
                  <p className="mt-0.5 text-xs sm:text-sm text-[#5a524a]">
                    {item.description}
                    {!item.available && (
                      <span className="text-[#b81d18] font-bold">
                        {item.description ? ' · ' : ''}غير متاح حالياً
                      </span>
                    )}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        /* Case 2: All sizes comparison table with clean alignment */
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full border-collapse min-w-[320px]">
            <thead>
              <tr className="border-b-2 border-[#e8ad26]/70">
                <th className="text-right pb-3 font-display text-sm sm:text-base font-bold text-[#5a524a]">
                  الصنف
                </th>
                {category.sizeLabels.map((label, idx) => (
                  <th
                    key={category.sizeKeys[idx]}
                    className="text-center pb-3 px-1.5 sm:px-3 font-display text-sm sm:text-base font-extrabold text-[#b81d18] w-14 sm:w-20"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1b18]/10">
              {visibleItems.map((item) => (
                <tr
                  key={item.id}
                  className={`hover:bg-[#fdf2d1]/45 transition-colors ${
                    !item.available ? 'opacity-50' : ''
                  }`}
                >
                  <td className="py-3.5 pl-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-display text-base sm:text-lg font-bold text-[#1e1b18]">
                        {item.name}
                      </span>
                      {item.featured && (
                        <span className="inline-flex items-center gap-0.5 text-xs font-display font-bold text-[#b81d18]">
                          <Check size={12} aria-hidden="true" />
                          <span>مميز</span>
                        </span>
                      )}
                    </div>
                    {(item.description || !item.available) && (
                      <p className="text-xs sm:text-sm text-[#5a524a] mt-0.5 leading-snug">
                        {item.description}
                        {!item.available && (
                          <span className="text-[#b81d18] font-bold">
                            {item.description ? ' · ' : ''}غير متاح حالياً
                          </span>
                        )}
                      </p>
                    )}
                  </td>

                  {item.priceNote && Object.keys(item.prices).length === 0 ? (
                    <td
                      colSpan={category.sizeKeys.length}
                      className="py-3.5 text-center font-display text-sm sm:text-base font-bold text-[#b81d18] whitespace-nowrap"
                    >
                      {item.priceNote}
                    </td>
                  ) : (
                    category.sizeKeys.map((sizeKey) => {
                      const val = item.prices[sizeKey];
                      return (
                        <td
                          key={sizeKey}
                          className="py-3.5 px-1.5 sm:px-3 text-center font-display text-base sm:text-lg font-extrabold tabular-nums text-[#1e1b18] whitespace-nowrap"
                        >
                          {typeof val === 'number' ? val : '—'}
                        </td>
                      );
                    })
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function firstAvailablePrice(item: MenuItem): string {
  const order: PriceSizeKey[] = ['single', 's', 'm', 'l', 'xl'];
  for (const key of order) {
    const val = item.prices[key];
    if (typeof val === 'number') {
      return formatPrice(val);
    }
  }
  return item.priceNote || '—';
}
