/**
 * @file src/components/catalog/HeroShowcase.tsx
 * @description Bố cục phần đầu trang 2 cột + Dải thương hiệu:
 * - Cột trái: 12 danh mục sản phẩm (CategoryMegaMenu) với hiệu ứng xổ menu con có icon & thumbnail
 * - Cột giữa: Hero Banner chính
 * - Ngay bên dưới: Dải 8 thương hiệu tự động cuộn từ phải sang trái
 * [FE-16] Purpose: Combines the mega-menu, hero banner, and brand strip.
 * Related: App.tsx, CategoryMegaMenu.tsx, BrandMarqueeStrip.tsx, data/products.ts.
*/

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
} from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../../data/products';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { PublicBannerItem, useLiveCatalog } from '../../data/liveCatalog';
import { FilterState, Product } from '../../types/store';
import { getCategoryUrl } from '../../utils/seoUrls';
import { BrandMarqueeStrip } from './BrandMarqueeStrip';
import { CategoryMegaMenu } from './CategoryMegaMenu';

/**
 * [FE-16-S01] Purpose: Defines the props contract for hero showcase.
 * Related: App.tsx, CategoryMegaMenu.tsx, BrandMarqueeStrip.tsx, data/products.ts.
 * File: src/components/catalog/HeroShowcase.tsx.
 */
interface HeroShowcaseProps {
  activeCategoryId: string;
  activeBrand: string;
  suppressCategoryHover: boolean;
  onCategoryHoverSuppressionEnd: () => void;
  onSelectFilter: (partial: Partial<FilterState>) => void;
  onSelectProduct: (product: Product) => void;
  onSelectBrand: (brand: string) => void;
  onOpenAdvisor: () => void;
  onScrollToCatalog: (targetCategoryId?: string) => void;
}

/**
 * [FE-16-S03] Purpose: Defines hero slide imagery, copy, and related catalog destinations.
 * Related: HeroShowcase and category routes in App.tsx.
 * File: src/components/catalog/HeroShowcase.tsx.
 */
interface HeroBanner {
  image: string;
  alt: string;
  eyebrow: string;
  title: string;
  description: string;
  action: string;
  targetCategoryId?: string;
  linkUrl?: string;
}

function isBannerWithinSchedule(banner: PublicBannerItem): boolean {
  const now = Date.now();
  if (banner.startAt) {
    const startMs = new Date(banner.startAt).getTime();
    if (!Number.isNaN(startMs) && startMs > now) return false;
  }
  if (banner.endAt) {
    const endMs = new Date(banner.endAt).getTime();
    if (!Number.isNaN(endMs) && endMs < now) return false;
  }
  return true;
}

function toHeroBanner(b: PublicBannerItem): HeroBanner {
  return {
    image: b.imageUrl || HERO_BANNER_IMAGE,
    alt: b.title || b.eyebrow || 'Banner GPA Tools',
    eyebrow: b.eyebrow || 'Công cụ chính hãng',
    title: b.title,
    description: b.subtitle,
    action: b.actionLabel || 'Khám phá ngay',
    targetCategoryId: b.targetCategoryId,
    linkUrl: b.linkUrl,
  };
}

const HERO_BANNERS: HeroBanner[] = [
  {
    image: HERO_BANNER_IMAGE,
    alt: 'Bộ dụng cụ dùng pin trong xưởng làm việc',
    eyebrow: 'Công cụ chính hãng',
    title: 'Công cụ & thiết bị kỹ thuật cho mọi công việc',
    description:
      'Đầy đủ dụng cụ dùng pin, dùng điện, đồ nghề cầm tay và thiết bị kỹ thuật cho thợ và gia đình.',
    action: 'Khám phá sản phẩm',
  },
  {
    image: PUBLIC_IMAGES.cordlessDrill,
    alt: 'Máy khoan pin dùng cho công việc thi công',
    eyebrow: 'Dụng cụ dùng pin',
    title: 'Mạnh mẽ, linh hoạt, sẵn sàng thi công',
    description:
      'Khám phá các dòng máy khoan pin và phụ kiện chính hãng phù hợp cho xưởng, công trình và gia đình.',
    action: 'Xem máy dùng pin',
    targetCategoryId: 'dung-cu-dung-pin',
  },
  {
    image: PUBLIC_IMAGES.laserLevel,
    alt: 'Máy cân bằng laser hỗ trợ đo đạc công trình',
    eyebrow: 'Thiết bị đo lường',
    title: 'Đo chính xác, thi công chuẩn từng milimet',
    description:
      'Tìm thiết bị đo lường và máy cân bằng laser hỗ trợ căn chỉnh nhanh, rõ và chính xác.',
    action: 'Khám phá thiết bị đo',
    targetCategoryId: 'thiet-bi-kiem-tra-do-luong',
  },
  {
    image: PUBLIC_IMAGES.pressureWasher,
    alt: 'Máy rửa xe áp lực cao cho gia đình và xưởng dịch vụ',
    eyebrow: 'Máy rửa áp lực',
    title: 'Làm sạch nhanh với thiết bị phù hợp',
    description:
      'Chọn máy rửa xe và thiết bị vệ sinh áp lực cho nhu cầu gia đình, gara và xưởng dịch vụ.',
    action: 'Xem máy rửa áp lực',
    targetCategoryId: 'may-rua-ap-luc',
  },
];

const HERO_SECONDARY_BANNERS: HeroBanner[] = [
  {
    image: PUBLIC_IMAGES.angleGrinder,
    alt: 'Máy mài góc dùng điện cho công việc gia công',
    eyebrow: 'Dụng cụ dùng điện',
    title: 'Máy mài góc chính hãng',
    description: 'Gọn nhẹ, bền bỉ cho xưởng và công trình.',
    action: 'Tìm hiểu thêm',
    targetCategoryId: 'dung-cu-dung-dien',
  },
  {
    image: PUBLIC_IMAGES.handToolSet,
    alt: 'Bộ dụng cụ cầm tay và đồ nghề',
    eyebrow: 'Dụng cụ cầm tay',
    title: 'Đồ nghề cho mọi công việc',
    description: 'Bộ tuýp, kìm và dụng cụ thiết yếu.',
    action: 'Tìm hiểu thêm',
    targetCategoryId: 'dung-cu-cam-tay',
  },
];

/**
 * [FE-16-S02] Purpose: Provides the hero showcase configuration or data used by this module.
 * Related: App.tsx, CategoryMegaMenu.tsx, BrandMarqueeStrip.tsx, data/products.ts.
 * File: src/components/catalog/HeroShowcase.tsx.
 */
export const HeroShowcase: React.FC<HeroShowcaseProps> = ({
  activeCategoryId,
  activeBrand,
  suppressCategoryHover,
  onCategoryHoverSuppressionEnd,
  onSelectFilter,
  onSelectProduct,
  onSelectBrand,
  onOpenAdvisor,
  onScrollToCatalog,
}) => {
  const { banners: liveBanners } = useLiveCatalog();
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);

  const activeHeroBanners = useMemo(() => {
    const dynamic = [...liveBanners]
      .filter((b) => b.position === 'hero' && isBannerWithinSchedule(b))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(toHeroBanner);
    return dynamic.length > 0 ? dynamic : HERO_BANNERS;
  }, [liveBanners]);

  const activeSecondaryBanners = useMemo(() => {
    const dynamic = [...liveBanners]
      .filter((b) => b.position === 'sub_banner' && isBannerWithinSchedule(b))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(toHeroBanner);
    return dynamic.length > 0 ? dynamic : HERO_SECONDARY_BANNERS;
  }, [liveBanners]);

  const safeBannerIndex = activeBannerIndex % activeHeroBanners.length;
  const currentBanner = activeHeroBanners[safeBannerIndex];

  useEffect(() => {
    if (activeHeroBanners.length <= 1) return;
    const timerId = window.setInterval(() => {
      setActiveBannerIndex((current) => (current + 1) % activeHeroBanners.length);
    }, 5000);
    return () => window.clearInterval(timerId);
  }, [activeHeroBanners.length]);

  const handleBannerAction = (banner: HeroBanner) => {
    if (banner.targetCategoryId) {
      onScrollToCatalog(banner.targetCategoryId);
      return;
    }
    const rawLink = banner.linkUrl?.trim();
    if (rawLink && rawLink.startsWith('/')) {
      window.history.pushState(null, '', rawLink);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onScrollToCatalog(undefined);
  };

  return (
    <section
      aria-label="Danh mục, Hero Banner và Thương hiệu"
      className="mx-auto max-w-[1360px] px-3 pt-2.5 pb-3 sm:px-6 sm:pt-3.5 sm:pb-4 lg:px-8"
    >
      {/* Lưới 2 cột trên Desktop: Danh mục | Hero Banner chính */}
      <div className="grid grid-cols-1 gap-2.5 sm:gap-3.5 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)] lg:items-stretch">
        {/* Cột 1: Danh mục 12 nhóm */}
        <CategoryMegaMenu
          activeCategoryId={activeCategoryId}
          onSelectFilter={(partial) => {
            onSelectFilter(partial);
            onScrollToCatalog(partial.categoryId);
          }}
          onSelectProduct={onSelectProduct}
          onSelectBrand={onSelectBrand}
          suppressHoverUntilExit={suppressCategoryHover}
          onHoverSuppressionEnd={onCategoryHoverSuppressionEnd}
        />

        <div className="space-y-2.5 lg:col-start-2">
          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="flex items-center border-b border-[#E4E4E7]">
              <button
                type="button"
                onClick={() =>
                  setActiveBannerIndex(
                    (current) =>
                      (current - 1 + activeHeroBanners.length) % activeHeroBanners.length
                  )
                }
                aria-label="Xem banner trước"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#DC2626]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div
                role="tablist"
                aria-label="Chọn banner giới thiệu"
                className="flex min-w-0 flex-1 overflow-x-auto no-scrollbar"
              >
                {activeHeroBanners.map((banner, index) => (
              <button
                key={`${banner.eyebrow}-${index}`}
                id={`hero-banner-tab-${index}`}
                type="button"
                role="tab"
                aria-selected={safeBannerIndex === index}
                aria-controls="hero-banner-panel"
                onClick={() => setActiveBannerIndex(index)}
                className={`min-w-[100px] flex-1 border-b-2 px-1.5 py-1 text-center transition-colors sm:min-w-0 sm:px-2 sm:py-1.5 ${
                  safeBannerIndex === index
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-transparent text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#0A0A0A]'
                }`}
              >
                <span className="block truncate text-[10px] font-bold uppercase tracking-wide">
                  {banner.eyebrow}
                </span>
                <span className="mt-0.5 block truncate text-[9px]">
                  {banner.action}
                </span>
              </button>
              ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setActiveBannerIndex((current) => (current + 1) % activeHeroBanners.length)
                }
                aria-label="Xem banner tiếp theo"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#DC2626]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              role="region"
              aria-roledescription="carousel"
              aria-label="Banner giới thiệu sản phẩm"
              id="hero-banner-panel"
              aria-labelledby={`hero-banner-tab-${safeBannerIndex}`}
              className="group relative grid grid-cols-1 overflow-hidden bg-[#111113] md:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] md:items-stretch"
            >
              {/* Cột chữ & nút hành động bên trái (không đè lên ảnh sản phẩm) */}
              <div className="relative z-10 flex flex-col justify-between bg-gradient-to-br from-[#0A0A0A] via-[#18181B] to-[#3B0A0A] px-3.5 py-3.5 sm:px-7 sm:py-5">
                <div>
                  <span className="inline-block rounded-md bg-[#DC2626] px-2 py-0.5 text-[10px] font-semibold text-white sm:px-2.5 sm:text-[11px]">
                    {currentBanner.eyebrow}
                  </span>
                </div>

                <div className="mt-2 space-y-1.5 sm:mt-2.5 sm:space-y-2" aria-live="off">
                  <h1
                    className="text-lg font-bold leading-snug tracking-tight text-white sm:text-2xl xl:text-[28px] xl:leading-[1.18]"
                    style={{ textWrap: 'balance' }}
                  >
                    {currentBanner.title}
                  </h1>
                  <p className="line-clamp-2 text-xs leading-relaxed text-[#E4E4E7] sm:text-sm">
                    {currentBanner.description}
                  </p>

                  <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:pt-1.5">
                    <a
                      href={
                        currentBanner.targetCategoryId
                          ? getCategoryUrl(currentBanner.targetCategoryId)
                          : currentBanner.linkUrl || '/deal-hoi-hom-nay'
                      }
                      onClick={(e) => {
                        e.preventDefault();
                        handleBannerAction(currentBanner);
                      }}
                      className="group/cta inline-flex min-h-[36px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#DC2626] px-3.5 py-1.5 text-xs sm:min-h-[40px] sm:px-4 sm:py-2 sm:text-sm font-semibold text-white transition-all hover:bg-[#EF4444] hover:shadow-[0_0_22px_rgba(239,68,68,0.8)] hover:ring-2 hover:ring-white/70"
                    >
                      <span>{currentBanner.action}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={onOpenAdvisor}
                      className="inline-flex min-h-[36px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-white/35 bg-white/10 px-3.5 py-1.5 text-xs sm:min-h-[40px] sm:px-4 sm:py-2 sm:text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 cursor-pointer"
                    >
                      <Compass className="h-4 w-4" aria-hidden="true" />
                      <span>Tư vấn chọn máy</span>
                    </button>
                  </div>
                </div>

                {/* Dấu chấm chuyển slide gọn dưới góc trái */}
                <div className="mt-2.5 flex items-center gap-2 sm:mt-3.5">
                  {activeHeroBanners.map((banner, index) => (
                    <button
                      key={`${banner.eyebrow}-${index}`}
                      type="button"
                      onClick={() => setActiveBannerIndex(index)}
                      aria-label={`Chuyển đến banner ${index + 1}`}
                      aria-pressed={safeBannerIndex === index}
                      className={`h-2 rounded-full border border-white/80 transition-all cursor-pointer sm:h-2.5 ${
                        safeBannerIndex === index
                          ? 'w-5 bg-white sm:w-6'
                          : 'w-2 bg-white/35 hover:bg-white/70 sm:w-2.5'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Khung ảnh phải: Hiển thị trọn vẹn 100% ảnh (object-contain), không khuất góc hay mất chi tiết */}
              <div className="relative h-[168px] overflow-hidden bg-[#18181B] sm:h-[240px] md:h-[275px] lg:h-[290px]">
                {activeHeroBanners.map((banner, index) => (
                  <div
                    key={`${banner.eyebrow}-${index}`}
                    aria-hidden={safeBannerIndex !== index}
                    className={`absolute inset-0 flex items-center justify-center transition-opacity duration-700 ${
                      safeBannerIndex === index ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                  >
                    {/* Nền mờ dịu đồng màu giúp khung ảnh cân đối hài hòa */}
                    <img
                      src={banner.image}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-xl"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-r from-[#18181B]/75 via-transparent to-black/25"
                    />
                    <img
                      src={banner.image}
                      alt={safeBannerIndex === index ? banner.alt : ''}
                      className="relative z-10 h-full w-full object-contain object-center p-2 sm:p-3"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {activeSecondaryBanners.map((banner, idx) => (
              <a
                key={`${banner.eyebrow}-${idx}`}
                href={
                  banner.targetCategoryId
                    ? getCategoryUrl(banner.targetCategoryId)
                    : banner.linkUrl || '/deal-hoi-hom-nay'
                }
                onClick={(event) => {
                  event.preventDefault();
                  handleBannerAction(banner);
                }}
                className="group relative grid grid-cols-[minmax(0,1fr)_96px] items-stretch overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#141416] text-white transition-colors hover:border-[#DC2626]/60 sm:grid-cols-[minmax(0,1fr)_148px]"
              >
                <span className="flex flex-col items-start justify-between gap-1 p-2.5 sm:p-3">
                  <span className="space-y-0.5">
                    <span className="block text-[9px] font-bold uppercase tracking-wide text-[#FCA5A5] sm:text-[10px]">
                      {banner.eyebrow}
                    </span>
                    <span className="block line-clamp-1 text-xs font-bold leading-tight text-white sm:text-sm">
                      {banner.title}
                    </span>
                    <span className="block line-clamp-1 text-[10px] leading-snug text-white/80 sm:text-xs">
                      {banner.description}
                    </span>
                  </span>
                  <span className="mt-1 inline-flex min-h-7 items-center rounded-md bg-[#DC2626] px-2.5 py-0.5 text-[10px] font-bold text-white transition-all group-hover:bg-[#EF4444] sm:text-xs">
                    {banner.action}
                  </span>
                </span>
                <span className="relative flex h-[92px] items-center justify-center overflow-hidden bg-[#F4F4F5] p-1 sm:h-[112px]">
                  <img
                    src={banner.image}
                    alt={banner.alt}
                    loading="lazy"
                    className="h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-105"
                  />
                </span>
              </a>
            ))}
          </div>
        </div>

      </div>

      {/* Dải 8 Thương hiệu chạy tự động từ phải sang trái */}
      <BrandMarqueeStrip
        activeBrand={activeBrand}
        onSelectBrand={onSelectBrand}
      />
    </section>
  );
};
