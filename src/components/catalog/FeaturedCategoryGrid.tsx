/**
 * @file src/components/catalog/FeaturedCategoryGrid.tsx
 * @description Dải danh mục kiểu mới dạng thẻ tròn (theo bố cục mẫu ảnh 1 với khung ảnh hình tròn),
 * đặt ngay bên dưới khung Flash Sale trên trang chủ Storefront.
 * [FE-14] Purpose: Displays circular category tiles in a multi-column showcase strip.
 * Related: App.tsx, data/storeShowcase.ts, types/store.ts, utils/categoryHierarchy.ts.
 */

import React, { useMemo } from 'react';
import { LayoutGrid } from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import { FEATURED_CATEGORIES_16 } from '../../data/storeShowcase';
import { FeaturedCategoryItem } from '../../types/store';
import { buildMergedFeaturedCategories } from '../../utils/categoryHierarchy';
import { getFeaturedCategoryUrl } from '../../utils/seoUrls';
import { ProductImage } from '../common/ProductImage';

interface FeaturedCategoryGridProps {
  onSelectFeaturedCategory: (category: FeaturedCategoryItem) => void;
}

export const FeaturedCategoryGrid: React.FC<FeaturedCategoryGridProps> = ({
  onSelectFeaturedCategory,
}) => {
  const {
    categories: liveCategories,
    products: liveProducts,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();

  const visibleCircularCategories = useMemo(() => {
    const merged = buildMergedFeaturedCategories(liveCategories, liveCatalogLoaded);
    const seenIds = new Set(merged.map((c) => c.id));
    const extras = FEATURED_CATEGORIES_16.filter((cat) => !seenIds.has(cat.id));
    const combined = [...merged, ...extras];

    // Bổ sung ảnh đại diện thực tế từ sản phẩm cùng nhóm nếu danh mục chưa gắn imageUrl
    return combined.map((cat) => {
      if (cat.imageUrl) return cat;
      const sampleProduct = liveProducts.find(
        (p) =>
          Boolean(p.imageUrl) &&
          (p.featuredGroup === cat.id ||
            p.categoryId === cat.categoryId ||
            (p.categoryIds ?? []).includes(cat.categoryId || '') ||
            p.visualKind === cat.visualKind)
      );
      return sampleProduct?.imageUrl ? { ...cat, imageUrl: sampleProduct.imageUrl } : cat;
    });
  }, [liveCategories, liveCatalogLoaded, liveProducts]);

  return (
    <section
      id="kham-pha-danh-muc"
      aria-label="Danh mục sản phẩm"
      className="scroll-mt-[100px] sm:scroll-mt-[124px] mx-auto max-w-[1360px] px-3 py-2 sm:px-6 sm:py-3 lg:px-8"
    >
      {/* Khối danh mục nền sáng gọn gàng với từng danh mục hiển thị thuần logo hình tròn */}
      <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3.5 shadow-xs sm:p-5">
        <div className="mb-3.5 flex items-center justify-between gap-2 px-1 sm:mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#DC2626] text-white">
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-bold text-[#0A0A0A] sm:text-base">
              Danh mục sản phẩm
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[#52525B] sm:text-xs">
            {visibleCircularCategories.length} ngành hàng nổi bật
          </span>
        </div>

        <div className="grid grid-cols-3 gap-x-2.5 gap-y-4 min-[480px]:grid-cols-4 sm:grid-cols-6 sm:gap-x-4 sm:gap-y-5 lg:grid-cols-8">
          {visibleCircularCategories.map((cat) => (
            <a
              key={cat.id}
              href={getFeaturedCategoryUrl(cat)}
              onClick={(e) => {
                e.preventDefault();
                onSelectFeaturedCategory(cat);
              }}
              className="group flex flex-col items-center text-center opacity-55 grayscale-[38%] transition-all duration-200 ease-out hover:z-10 hover:-translate-y-1.5 hover:scale-105 hover:opacity-100 hover:grayscale-0 cursor-pointer"
            >
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E4E4E7] bg-white p-2 shadow-xs transition-all duration-200 group-hover:border-[#DC2626] group-hover:shadow-[0_0_18px_rgba(220,38,38,0.28),0_10px_22px_-6px_rgba(0,0,0,0.16)] group-hover:brightness-105 sm:h-20 sm:w-20">
                <ProductImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  visualKind={cat.visualKind}
                  accentColor={cat.accentColor}
                  compact
                  surface="transparent"
                  loading="lazy"
                  className="h-full w-full rounded-full"
                />
              </div>

              <span className="mt-2 line-clamp-2 text-[11px] font-semibold leading-tight text-[#3F3F46] transition-colors group-hover:text-[#DC2626] sm:text-xs">
                {cat.name}
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};
