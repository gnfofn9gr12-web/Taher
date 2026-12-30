import {
  ChefHat,
  Cookie,
  Flame,
  Pizza,
  Sandwich,
  Sparkles,
  Soup,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import { useState } from 'react';

interface CategoryVisualProps {
  imageKey: string;
  categoryName: string;
  variant?: 'card' | 'compact';
}

export function CategoryVisual({
  imageKey,
  categoryName,
  variant = 'card',
}: CategoryVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (imageKey === 'pizza' && !imgError) {
    return (
      <div
        className={
          variant === 'card'
            ? 'w-36 h-24 sm:w-44 sm:h-28 shrink-0 flex items-center justify-center'
            : 'w-12 h-10 shrink-0 flex items-center justify-center'
        }
      >
        <img
          src="/assets/italian-pizza.jpg"
          alt={categoryName}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain mix-blend-multiply select-none"
        />
      </div>
    );
  }

  const iconSize = variant === 'card' ? 32 : 18;
  const Icon = getCategoryIcon(imageKey);

  return (
    <div
      className={
        variant === 'card'
          ? 'w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#fdf2d1] border-2 border-[#e8ad26] text-[#b81d18] flex items-center justify-center shrink-0'
          : 'w-9 h-9 rounded-full bg-[#fdf2d1] border border-[#e8ad26]/70 text-[#b81d18] flex items-center justify-center shrink-0'
      }
      aria-hidden="true"
    >
      <Icon size={iconSize} strokeWidth={1.9} />
    </div>
  );
}

function getCategoryIcon(imageKey: string) {
  switch (imageKey) {
    case 'pizza':
      return Pizza;
    case 'feteer':
      return Flame;
    case 'sweet':
      return Cookie;
    case 'pasta':
      return Soup;
    case 'alex':
      return ChefHat;
    case 'meals':
      return UtensilsCrossed;
    case 'crepe':
      return Sandwich;
    case 'syrian':
      return Utensils;
    case 'extras':
    default:
      return Sparkles;
  }
}
