/**
 * @file src/components/catalog/AllCategoriesPage.tsx
 * @description Trang tất cả các danh mục sản phẩm (dạng lưới 2 cột trên mobile, tương tự ảnh mẫu):
 * Mỗi ô gồm ảnh nền sáng, lớp phủ gradient tối phía dưới, tên danh mục chữ trắng in đậm bên trái
 * và nút tròn trắng mũi tên phải bên góc phải dưới.
 */

import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { useLiveCatalog } from '../../data/liveCatalog';
import { FEATURED_CATEGORIES_16 } from '../../data/storeShowcase';
import { FeaturedCategoryItem } from '../../types/store';
import { buildMergedFeaturedCategories } from '../../utils/categoryHierarchy';
import { getFeaturedCategoryUrl } from '../../utils/seoUrls';
import { IndustrialPageBanner } from '../common/IndustrialPageBanner';
import { ProductImage } from '../common/ProductImage';

interface AllCategoriesPageProps {
  onSelectCategory: (category: FeaturedCategoryItem) => void;
}

export const AllCategoriesPage: React.FC<AllCategoriesPageProps> = ({
  onSelectCategory,
}) => {
  const {
    categories: liveCategories,
    products: liveProducts,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();

  const allCategories = useMemo(() => {
    const merged = buildMergedFeaturedCategories(liveCategories, liveCatalogLoaded);
    const seenIds = new Set(merged.map((c) => c.id));
    const extras = FEATURED_CATEGORIES_16.filter((cat) => !seenIds.has(cat.id));
    const combined = [...merged, ...extras];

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
      aria-label="Tất cả danh mục sản phẩm"
      className="mx-auto max-w-[1360px] px-3 py-4 sm:px-6 sm:py-7 lg:px-8"
    >
      <IndustrialPageBanner
        imageUrl={PUBLIC_IMAGES.bannerHeroPowerTools}
        imageAlt="Danh mục thiết bị và dụng cụ kỹ thuật GPA Tools"
        eyebrow="Hệ thống danh mục chính hãng"
        title="Danh mục sản phẩm"
        description="Chọn nhóm thiết bị để xem nhanh máy dùng pin, máy điện, máy hàn, đo lường và đồ nghề cơ khí tại GPA Tools."
        accent="red"
        className="mb-5 sm:mb-6"
        rightSlot={
          <div className="inline-flex items-center gap-3 rounded-xl border border-white/20 bg-black/55 px-4 py-2.5 backdrop-blur-sm">
            <div className="font-mono text-2xl font-black leading-none text-[#FDE047] tabular-nums">
              {allCategories.length}
            </div>
            <div className="text-[10px] font-bold uppercase leading-tight tracking-wider text-[#E4E4E7]">
              Nhóm
              <br />
              sản phẩm
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 sm:gap-4">
        {allCategories.map((cat) => (
          <a
            key={cat.id}
            href={getFeaturedCategoryUrl(cat)}
            onClick={(e) => {
              e.preventDefault();
              onSelectCategory(cat);
            }}
            className="group relative flex aspect-[4/3] min-h-[144px] flex-col justify-end overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white opacity-60 grayscale-[35%] shadow-xs transition-all duration-200 ease-out hover:z-10 hover:-translate-y-1.5 hover:scale-[1.03] hover:border-[#DC2626] hover:opacity-100 hover:grayscale-0 hover:brightness-105 hover:shadow-[0_0_18px_rgba(220,38,38,0.32),0_10px_22px_-6px_rgba(0,0,0,0.18)] cursor-pointer"
          >
            {/* Ảnh danh mục xóa nền hòa với nền thẻ */}
            <div className="absolute inset-0 flex items-center justify-center bg-transparent p-2.5 sm:p-3.5">
              <ProductImage
                src={cat.imageUrl}
                alt={cat.name}
                visualKind={cat.visualKind}
                accentColor={cat.accentColor}
                compact
                surface="transparent"
                loading="lazy"
                className="h-full w-full transition-transform duration-300 group-hover:scale-105"
              />
            </div>

            {/* Lớp phủ gradient tối phía dưới giúp chữ trắng dễ đọc */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-black/80 via-black/42 to-transparent"
            />

            {/* Tên danh mục & nút mũi tên tròn trắng */}
            <div className="relative z-10 flex items-end justify-between gap-2 p-3 sm:p-3.5">
              <span className="line-clamp-2 text-[14px] font-bold leading-snug text-white drop-shadow-xs sm:text-[15px]">
                {cat.name}
              </span>
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0A0A0A] shadow-sm transition-transform duration-200 group-hover:translate-x-0.5 group-hover:bg-[#DC2626] group-hover:text-white sm:h-9 sm:w-9"
              >
                <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
};
