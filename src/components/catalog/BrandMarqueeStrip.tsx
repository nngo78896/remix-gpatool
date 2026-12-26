/**
 * @file src/components/catalog/BrandMarqueeStrip.tsx
 * @description Dải 8 thương hiệu nổi bật tự động chạy liên tục không ngừng từ phải sang trái bên dưới khu vực Hero:
 * Makita · Total · DCK · Dekton · Hukan · Bosch · Milwaukee · DeWalt
 * Sử dụng CSS GPU-accelerated marquee (brand-marquee-track) để chạy mượt 60fps không bị khựng hay dừng.
 * [FE-08] Purpose: Displays a scrollable brand logo strip linking to brand pages.
 * Related: HeroShowcase.tsx, data/categories.ts, BrandThumb.tsx, App.tsx.
*/

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { FEATURED_8_BRANDS } from '../../data/categories';
import { useLiveCatalog } from '../../data/liveCatalog';
import { BrandThumb } from '../common/BrandThumb';

/**
 * [FE-08-S01] Purpose: Defines the props contract for brand marquee strip.
 * Related: HeroShowcase.tsx, data/categories.ts, BrandThumb.tsx, App.tsx.
 * File: src/components/catalog/BrandMarqueeStrip.tsx.
 */
interface BrandMarqueeStripProps {
  activeBrand: string;
  onSelectBrand: (brand: string) => void;
}

/**
 * [FE-08-S02] Purpose: Renders the brand marquee strip interface and connects its props to storefront behavior.
 * Related: HeroShowcase.tsx, data/categories.ts, BrandThumb.tsx, App.tsx.
 * File: src/components/catalog/BrandMarqueeStrip.tsx.
 */
export const BrandMarqueeStrip: React.FC<BrandMarqueeStripProps> = ({
  activeBrand,
  onSelectBrand,
}) => {
  const { brands: liveBrands, loaded: liveCatalogLoaded } = useLiveCatalog();
  const [nudgeOffset, setNudgeOffset] = useState(0);

  const marqueeBrands = useMemo(() => {
    if (!liveCatalogLoaded || liveBrands.length === 0) {
      return [...FEATURED_8_BRANDS];
    }
    const featured = [...liveBrands]
      .filter((b) => b.isFeatured)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const pool =
      featured.length > 0
        ? featured
        : [...liveBrands].sort((a, b) => a.sortOrder - b.sortOrder);
    return pool.map((b) => b.name);
  }, [liveBrands, liveCatalogLoaded]);

  const handleManualScroll = (direction: 'left' | 'right') => {
    setNudgeOffset((prev) => {
      const next = direction === 'left' ? prev + 180 : prev - 180;
      // Giữ độ lệch trong khoảng hợp lý để dải vòng lặp luôn kín hai đầu
      if (next > 360 || next < -360) return 0;
      return next;
    });
  };

  return (
    <section
      id="thuong-hieu"
      aria-label="Mua sắm theo thương hiệu chính hãng"
      className="scroll-mt-[100px] sm:scroll-mt-[128px] mt-3 sm:mt-4 rounded-xl border border-[#E4E4E7] bg-white p-2.5 sm:p-4"
    >
      {/* Dải logo 8 thương hiệu tự động chạy không ngừng từ phải sang trái */}
      <div className="relative flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => handleManualScroll('left')}
          aria-label="Trượt sang trái xem thương hiệu"
          className="z-10 inline-flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0A] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
        </button>

        <div className="brand-marquee-wrapper relative min-w-0 flex-1 overflow-hidden py-3.5">
          {/* Hiệu ứng làm mờ nhẹ 2 mép giúp vòng lặp chạy từ phải sang trái mượt mắt */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-white to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-white to-transparent"
          />

          <div
            className="transition-transform duration-300 ease-out"
            style={{ transform: `translateX(${nudgeOffset}px)` }}
          >
            {/* Đường ray chạy vô hạn không ngừng từ phải sang trái, tự dừng khi trỏ chuột */}
            <div className="brand-marquee-track">
              {[0, 1].map((copyIndex) => (
                <div
                  key={copyIndex}
                  aria-hidden={copyIndex === 1}
                  className="flex shrink-0 items-center gap-3 pr-3"
                >
                  {marqueeBrands.map((brand) => {
                    const isSelected = activeBrand === brand;
                    return (
                      <div
                        key={`${copyIndex}-${brand}`}
                        className={`relative w-[136px] shrink-0 rounded-lg bg-white transition-all duration-200 hover:z-20 hover:-translate-y-1.5 hover:scale-[1.04] hover:shadow-[0_0_20px_rgba(220,38,38,0.4),0_10px_24px_-6px_rgba(0,0,0,0.2)] sm:w-[186px] ${
                          isSelected ? 'ring-2 ring-[#DC2626]' : ''
                        }`}
                      >
                        <BrandThumb brand={brand} onClick={() => onSelectBrand(brand)} />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleManualScroll('right')}
          aria-label="Trượt sang phải xem thương hiệu"
          className="z-10 inline-flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0A] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer"
        >
          <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
        </button>
      </div>

      {/* Dòng khẳng định uy tín & Nút tiêu đề "Mua sắm theo thương hiệu" ở chính giữa */}
      <div className="mt-3 sm:mt-4 flex flex-col items-center justify-center gap-2 sm:gap-2.5 border-t border-[#F4F4F5] pt-3 sm:pt-4 text-center">
        <p className="text-xs sm:text-sm font-medium text-[#52525B]">
          Đại lý ủy quyền đáng tin cậy của các thương hiệu dụng cụ hàng đầu
        </p>
        <a
          href="/mua-sam-theo-thuong-hieu"
          onClick={(e) => {
            e.preventDefault();
            onSelectBrand('all');
          }}
          className="inline-flex min-h-[36px] sm:min-h-[40px] items-center justify-center rounded-lg border border-[#0A0A0A] bg-[#0A0A0A] px-4 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#DC2626] hover:border-[#DC2626] transition-colors cursor-pointer"
        >
          Mua sắm theo thương hiệu
        </a>
      </div>
    </section>
  );
};
