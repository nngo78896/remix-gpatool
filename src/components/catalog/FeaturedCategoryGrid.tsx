/**
 * @file src/components/catalog/FeaturedCategoryGrid.tsx
 * @description Khu vực "Khám phá Danh mục nổi bật" (đồng bộ động danh mục nổi bật và danh mục mới từ trang Quản trị Admin).
 * [FE-14] Purpose: Displays featured category tiles and emits category selection events.
 * Related: App.tsx, data/storeShowcase.ts, types/store.ts, utils/categoryHierarchy.ts.
 */

import React, { useMemo } from 'react';
import { LayoutGrid } from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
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
  const { categories: liveCategories, loaded: liveCatalogLoaded } = useLiveCatalog();

  const visibleFeaturedCategories = useMemo(
    () => buildMergedFeaturedCategories(liveCategories, liveCatalogLoaded),
    [liveCategories, liveCatalogLoaded]
  );

  return (
    <section
      id="kham-pha-danh-muc"
      aria-label="Khám phá danh mục nổi bật"
      className="scroll-mt-[100px] sm:scroll-mt-[124px] mx-auto max-w-[1360px] px-3 py-4 sm:px-6 sm:py-5 lg:px-8"
    >
      <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3 sm:p-6">
        {/* Đầu mục */}
        <div className="mb-3.5 flex flex-col gap-1.5 border-b border-[#F4F4F5] pb-2.5 sm:mb-5 sm:flex-row sm:items-center sm:justify-between sm:pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0A] text-white">
              <LayoutGrid className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#0A0A0A] sm:text-xl">
                Khám phá Danh mục nổi bật
              </h2>
              <p className="text-[11px] text-[#52525B] sm:text-xs">
                Chọn ngành hàng, sau đó chọn danh mục con để xem sản phẩm phù hợp
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-[#DC2626] sm:text-xs">
            {visibleFeaturedCategories.length} nhóm công cụ chủ lực · Nhấp để mở trang riêng
          </span>
        </div>

        {/* Lưới danh mục */}
        <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3 sm:grid-cols-4 sm:gap-3 lg:grid-cols-7">
          {visibleFeaturedCategories.map((cat) => (
            <a
              key={cat.id}
              href={getFeaturedCategoryUrl(cat)}
              onClick={(e) => {
                e.preventDefault();
                onSelectFeaturedCategory(cat);
              }}
              className="group relative flex aspect-[1.15] min-h-[108px] flex-col items-center overflow-hidden rounded-xl border border-[#E4E4E7] bg-white p-2 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[#DC2626] hover:shadow-md cursor-pointer sm:aspect-[1.25] sm:min-h-[140px] sm:p-2.5"
            >
              {cat.badgeText && (
                <span className="absolute top-1.5 right-1.5 z-10 rounded bg-[#DC2626] px-1.5 py-0.5 text-[9px] font-bold text-white sm:text-[10px]">
                  {cat.badgeText}
                </span>
              )}

              <div className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
                <ProductImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  visualKind={cat.visualKind}
                  accentColor={cat.accentColor}
                  surface="white"
                  loading="lazy"
                  className="h-full w-full"
                />
              </div>

              <h3 className="mt-1 line-clamp-1 w-full text-center text-[11px] font-extrabold uppercase text-[#0A0A0A] transition-colors group-hover:text-[#DC2626] sm:mt-1.5 sm:text-sm">
                {cat.name}
              </h3>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};
