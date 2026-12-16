/**
 * @file src/components/catalog/DailyDealsCarousel.tsx
 * @description Khối ưu đãi, xu hướng và hàng mới với bộ lọc danh mục và ProductCard chuẩn.
 * [FE-12] Purpose: Displays a deals carousel with quick actions for each product.
 * Related: App.tsx, data/products.ts, ProductCard.tsx.
*/

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { STORE_CATEGORIES } from '../../data/categories';
import { useLiveCatalog } from '../../data/liveCatalog';
import { Product } from '../../types/store';
import { hasCategoryMembership, matchesCategorySubFilter } from '../../utils/categoryHierarchy';
import { ProductImage } from '../common/ProductImage';
import { ProductCard } from './ProductCard';

type DealsTab = 'daily' | 'trending' | 'new';

const DEALS_TABS: { id: DealsTab; label: string }[] = [
  { id: 'daily', label: 'Deal hời mỗi ngày' },
  { id: 'trending', label: 'Sản phẩm hot trend' },
  { id: 'new', label: 'Hàng mới về' },
];

/**
 * [FE-12-S01] Purpose: Defines the props contract for daily deals carousel.
 * Related: App.tsx, data/products.ts, ProductCard.tsx.
 * File: src/components/catalog/DailyDealsCarousel.tsx.
 */
interface DailyDealsCarouselProps {
  compareIds: string[];
  favoriteIds: string[];
  extraViewsById: Record<string, number>;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
  onToggleCompare: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onViewAllDeals: () => void;
}

/**
 * [FE-12-S02] Purpose: Renders the daily deals carousel interface and connects its props to storefront behavior.
 * Related: App.tsx, data/products.ts, ProductCard.tsx.
 * File: src/components/catalog/DailyDealsCarousel.tsx.
 */
export const DailyDealsCarousel: React.FC<DailyDealsCarouselProps> = ({
  compareIds,
  favoriteIds,
  extraViewsById,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleCompare,
  onToggleFavorite,
  onViewAllDeals,
}) => {
  const { products: liveProducts, categories: liveCategories } = useLiveCatalog();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<DealsTab>('daily');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [selectedSubCategory, setSelectedSubCategory] = useState('all');

  const dealProducts = useMemo(() => {
    if (activeTab === 'trending') {
      const getViews = (product: Product) =>
        (product.viewCount ?? product.reviewCount * 16 + 340) +
        (extraViewsById[product.id] ?? 0);
      return [...liveProducts]
        .sort((left, right) => getViews(right) - getViews(left) || right.rating - left.rating);
    }

    if (activeTab === 'new') {
      return liveProducts.slice(-8).reverse();
    }

    return liveProducts.filter(
      (product) =>
        product.isDailyDeal || (product.originalPrice && product.originalPrice > product.price)
    );
  }, [activeTab, extraViewsById, liveProducts]);

  const categoryOptions = useMemo(
    () =>
      STORE_CATEGORIES.filter((category) =>
        dealProducts.some((product) =>
          hasCategoryMembership(product, category.id, liveCategories)
        )
      ),
    [dealProducts, liveCategories]
  );

  const subCategoryOptions = useMemo(() => {
    const productsInCategory =
      selectedCategoryId === 'all'
        ? dealProducts
        : dealProducts.filter((product) =>
            hasCategoryMembership(product, selectedCategoryId, liveCategories)
          );
    return [...new Set(productsInCategory.map((product) => product.subCategory).filter(Boolean))]
      .flatMap((subCategory) => {
        const representativeProduct = productsInCategory.find(
          (product) => product.subCategory === subCategory
        );
        return representativeProduct ? [{ name: subCategory, representativeProduct }] : [];
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [dealProducts, liveCategories, selectedCategoryId]);

  const visibleProducts = useMemo(
    () =>
      dealProducts
        .filter(
          (product) =>
            (selectedCategoryId === 'all' ||
              hasCategoryMembership(product, selectedCategoryId, liveCategories)) &&
            (selectedSubCategory === 'all' ||
              matchesCategorySubFilter(product, selectedSubCategory, liveCategories))
        )
        .slice(0, 8),
    [dealProducts, liveCategories, selectedCategoryId, selectedSubCategory]
  );

  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0 });
  }, [activeTab, selectedCategoryId, selectedSubCategory]);

  const handleScroll = (direction: 'left' | 'right') => {
    if (!trackRef.current) return;
    const step = Math.max(trackRef.current.clientWidth * 0.78, 300);
    trackRef.current.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  return (
    <section
      aria-label="Deal hời mỗi ngày, sản phẩm hot trend và hàng mới về"
      className="mx-auto max-w-[1360px] px-3 pt-1.5 pb-4 sm:px-6 lg:px-8"
    >
      <div className="mb-2 flex justify-end sm:mb-3">
        <a
          href="/deal-hoi-hom-nay"
          onClick={(e) => {
            e.preventDefault();
            onViewAllDeals();
          }}
          className="text-xs sm:text-sm font-semibold text-[#DC2626] hover:underline cursor-pointer"
        >
          Xem tất cả ưu đãi →
        </a>
      </div>

      {/* Khung ưu đãi, xu hướng và sản phẩm mới sử dụng ProductCard chuẩn */}
      <div className="relative rounded-2xl border-2 border-[#DC2626] bg-gradient-to-b from-[#FEF2F2] via-white to-white p-2.5 sm:p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-[#E4E4E7] sm:mb-4 sm:gap-3">
          <div
            role="tablist"
            aria-label="Danh sách sản phẩm nổi bật"
            className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto no-scrollbar"
          >
            {DEALS_TABS.map((tab) => (
              <button
                key={tab.id}
                id={`deals-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls="deals-tabpanel"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedCategoryId('all');
                  setSelectedSubCategory('all');
                }}
                className={`min-h-[40px] min-w-max flex-1 rounded-t-xl border px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wide transition-colors sm:min-h-[48px] sm:px-5 sm:py-2 sm:text-sm ${
                  activeTab === tab.id
                    ? 'border-[#DC2626] border-b-white bg-white text-[#DC2626]'
                    : 'border-transparent bg-[#FAFAFA] text-[#52525B] hover:bg-white hover:text-[#DC2626]'
                }`}
              >
                {tab.id === 'daily' && (
                  <Flame className="mr-1 inline h-3.5 w-3.5 fill-current sm:mr-1.5 sm:h-4 sm:w-4" aria-hidden="true" />
                )}
                {tab.label}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-1.5 md:flex">
            <button
              type="button"
              onClick={() => handleScroll('left')}
              aria-label="Xem sản phẩm trước"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4D4D8] bg-white text-[#0A0A0A] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll('right')}
              aria-label="Xem sản phẩm tiếp theo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4D4D8] bg-white text-[#0A0A0A] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mb-3 space-y-2">
          <div
            role="group"
            aria-label="Lọc theo danh mục"
            className="flex gap-1.5 overflow-x-auto py-0.5 no-scrollbar"
          >
            <button
              type="button"
              aria-pressed={selectedCategoryId === 'all'}
              onClick={() => {
                setSelectedCategoryId('all');
                setSelectedSubCategory('all');
              }}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                selectedCategoryId === 'all'
                  ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                  : 'border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626]'
              }`}
            >
              Tất cả danh mục
            </button>
            {categoryOptions.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={selectedCategoryId === category.id}
                onClick={() => {
                  setSelectedCategoryId(category.id);
                  setSelectedSubCategory('all');
                }}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  selectedCategoryId === category.id
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626]'
                }`}
              >
                {category.shortName}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Lọc theo danh mục con"
            className="flex gap-1.5 overflow-x-auto py-0.5 no-scrollbar"
          >
            <button
              type="button"
              aria-pressed={selectedSubCategory === 'all'}
              onClick={() => setSelectedSubCategory('all')}
              className={`shrink-0 rounded-md border px-2.5 py-1.5 text-[11px] transition-colors ${
                selectedSubCategory === 'all'
                  ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                  : 'border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626]'
              }`}
            >
              Tất cả
            </button>
            {subCategoryOptions.map(({ name, representativeProduct }) => (
              <button
                key={name}
                type="button"
                aria-pressed={selectedSubCategory === name}
                onClick={() => setSelectedSubCategory(name)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors ${
                  selectedSubCategory === name
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626]'
                }`}
              >
                <ProductImage
                  src={representativeProduct.imageUrl}
                  alt=""
                  visualKind={representativeProduct.visualKind}
                  compact
                  surface="white"
                  className="h-6 w-6 shrink-0 rounded-sm"
                />
                <span>{name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Hàng ProductCard cuộn ngang (hiển thị 4 thẻ chuẩn trên màn hình rộng) */}
        <div
          ref={trackRef}
          id="deals-tabpanel"
          role="tabpanel"
          aria-labelledby={`deals-tab-${activeTab}`}
          tabIndex={0}
          className="grid grid-cols-2 gap-2 sm:gap-3 md:flex md:gap-4 md:overflow-x-auto md:pb-2 md:snap-x md:snap-mandatory md:scroll-smooth md:no-scrollbar"
        >
          {visibleProducts.length > 0 ? (
            visibleProducts.map((product) => {
              const baseViews = product.viewCount ?? product.reviewCount * 16 + 340;
              const liveViews = baseViews + (extraViewsById[product.id] ?? 0);
              return (
                <div
                  key={product.id}
                  className="min-w-0 md:w-[48%] md:shrink-0 md:snap-start lg:w-[calc((100%-32px)/3)] xl:w-[calc((100%-48px)/4)]"
                >
                  <ProductCard
                    product={product}
                    isCompared={compareIds.includes(product.id)}
                    isFavorite={favoriteIds.includes(product.id)}
                    viewCount={liveViews}
                    onViewDetail={onSelectProduct}
                    onAddToCart={onAddToCart}
                    onBuyNow={onBuyNow}
                    onToggleCompare={onToggleCompare}
                    onToggleFavorite={onToggleFavorite}
                  />
                </div>
              );
            })
          ) : (
            <p className="col-span-full w-full py-10 text-center text-sm text-[#71717A]">
              Không có sản phẩm phù hợp với lựa chọn này.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
