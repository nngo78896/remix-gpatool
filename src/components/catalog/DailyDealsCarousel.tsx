/**
 * @file src/components/catalog/DailyDealsCarousel.tsx
 * @description Khối "Deal hời mỗi ngày" hiển thị 1 sản phẩm nổi bật trên nền đỏ chữ trắng, không đồng hồ đếm ngược.
 * [FE-12] Purpose: Displays a single featured Deal of the Day product in a bold red banner without countdown timer.
 * Related: App.tsx, data/liveCatalog.ts, SectionHeadingBar.tsx, ProductImage.tsx.
 */

import React, { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import { Product } from '../../types/store';
import { calcDiscountPercent, formatVND } from '../../utils/formatters';
import { getProductUrl } from '../../utils/seoUrls';
import { ProductImage } from '../common/ProductImage';
import { SectionHeadingBar } from '../common/SectionHeadingBar';

interface DailyDealsCarouselProps {
  favoriteIds: string[];
  extraViewsById: Record<string, number>;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
  onToggleFavorite: (productId: string) => void;
  onViewAllDeals: () => void;
}

export const DailyDealsCarousel: React.FC<DailyDealsCarouselProps> = ({
  onSelectProduct,
  onAddToCart,
  onViewAllDeals,
}) => {
  const { products: liveProducts, merchandisingZones } = useLiveCatalog();
  const [justAdded, setJustAdded] = useState(false);

  const featuredProduct = useMemo<Product | null>(() => {
    const promoZone = merchandisingZones.find((z) => z.key === 'home-promo');
    const nowMs = Date.now();
    const productById = new Map(liveProducts.map((p) => [p.id, p]));

    const isStillActive = (p: Product) => {
      if (!p.flashSaleEndsAt) return true;
      const endsMs = new Date(p.flashSaleEndsAt).getTime();
      return Number.isNaN(endsMs) || endsMs > nowMs;
    };

    // 1. Ưu tiên sản phẩm đầu tiên thuộc zone `home-promo` còn hạn
    if (promoZone && promoZone.isEnabled && promoZone.productIds.length > 0) {
      for (const id of promoZone.productIds) {
        const product = productById.get(id);
        if (product && isStillActive(product)) return product;
      }
    }

    // 2. Ưu tiên sản phẩm đang bật isFlashSale còn hạn
    const activeFlash = liveProducts.find((p) => p.isFlashSale && isStillActive(p));
    if (activeFlash) return activeFlash;

    // 3. Fallback: sản phẩm đang có mức giảm giá tốt nhất
    const discounted = [...liveProducts]
      .filter((p) => p.isDailyDeal || (p.originalPrice && p.originalPrice > p.price))
      .sort(
        (a, b) =>
          (calcDiscountPercent(b.price, b.originalPrice) ?? 0) -
          (calcDiscountPercent(a.price, a.originalPrice) ?? 0)
      );

    return discounted[0] ?? liveProducts[0] ?? null;
  }, [liveProducts, merchandisingZones]);

  const handleQuickAdd = () => {
    if (!featuredProduct || !featuredProduct.inStock) return;
    onAddToCart(featuredProduct, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  if (!featuredProduct) {
    return null;
  }

  const discount = calcDiscountPercent(featuredProduct.price, featuredProduct.originalPrice);
  const productUrl = getProductUrl(featuredProduct);
  const specSummary =
    featuredProduct.description ||
    [
      featuredProduct.highlights?.powerOrVoltage,
      featuredProduct.highlights?.performance,
      featuredProduct.highlights?.weight,
    ]
      .filter(Boolean)
      .join(' · ') ||
    (featuredProduct.specs?.length > 0
      ? featuredProduct.specs
          .slice(0, 3)
          .map((s) => `${s.label}: ${s.value}`)
          .join(' · ')
      : `Sản phẩm chính hãng ${featuredProduct.brand}, bảo hành đầy đủ và sẵn kho giao nhanh.`);

  return (
    <section
      id="flash-sale-hom-nay"
      aria-label="Deal hời mỗi ngày"
      className="w-full bg-gradient-to-r from-[#7F0909] via-[#B91C1C] to-[#7F0909] py-6 text-white sm:py-8"
    >
      <div className="mx-auto max-w-[1360px] px-3 sm:px-6 lg:px-8">
        <SectionHeadingBar
          title="Deal hời mỗi ngày"
          tone="dark"
          showRule={false}
          className="mb-4 sm:mb-5"
          rightSlot={
            <button
              type="button"
              onClick={onViewAllDeals}
              className="inline-flex min-h-[36px] items-center justify-center rounded-md border border-white/40 bg-white/10 px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white hover:text-[#991B1B] cursor-pointer sm:text-sm"
            >
              Xem tất cả ưu đãi
            </button>
          }
        />

        {/* 1 sản phẩm Deal nổi bật duy nhất trên nền đỏ chữ trắng (không đồng hồ đếm ngược) */}
        <article className="flex flex-col gap-5 rounded-2xl border border-white/25 bg-[#5C0808]/45 p-4 shadow-[0_12px_32px_rgba(0,0,0,0.22)] backdrop-blur-xs sm:p-6 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
          {/* Cột trái: Ảnh sản phẩm + Tên & mô tả ngắn */}
          <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
            <a
              href={productUrl}
              onClick={(e) => {
                e.preventDefault();
                onSelectProduct(featuredProduct);
              }}
              aria-label={`Xem chi tiết ${featuredProduct.name}`}
              className="mx-auto flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-2.5 shadow-md transition-transform hover:scale-[1.03] sm:mx-0 sm:h-32 sm:w-32"
            >
              <ProductImage
                src={featuredProduct.imageUrl}
                alt={featuredProduct.name}
                visualKind={featuredProduct.visualKind}
                brand={featuredProduct.brand}
                accentColor={featuredProduct.colorHex}
                surface="transparent"
                className="h-full w-full"
              />
            </a>

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <a
                href={productUrl}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectProduct(featuredProduct);
                }}
                className="block font-['Barlow_Condensed','Plus_Jakarta_Sans',sans-serif] text-2xl font-extrabold uppercase leading-tight tracking-[0.02em] text-white hover:underline sm:text-[28px]"
              >
                {featuredProduct.name}
              </a>
              <p className="mt-1.5 line-clamp-2 max-w-xl text-xs leading-relaxed text-white/90 sm:text-sm">
                {specSummary}
              </p>
            </div>
          </div>

          {/* Cột phải: Hộp giá ưu đãi + 2 nút thao tác */}
          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center lg:shrink-0 lg:gap-4">
            <div className="flex min-w-[190px] flex-col items-center justify-center rounded-xl border border-white/40 bg-[#4A0505]/70 px-5 py-3 text-center">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FECACA]">
                Giá ưu đãi
              </span>
              <span className="mt-0.5 font-['Barlow_Condensed','Plus_Jakarta_Sans',sans-serif] text-3xl font-extrabold leading-none tracking-tight text-white tabular-nums sm:text-[40px]">
                {formatVND(featuredProduct.price)}
              </span>
              {featuredProduct.originalPrice &&
                featuredProduct.originalPrice > featuredProduct.price && (
                  <div className="mt-1.5 flex items-center justify-center gap-2">
                    <span className="text-xs font-medium text-white/70 line-through tabular-nums sm:text-sm">
                      {formatVND(featuredProduct.originalPrice)}
                    </span>
                    {discount && discount > 0 && (
                      <span className="rounded bg-white px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide text-[#B91C1C] tabular-nums">
                        Giảm {discount}%
                      </span>
                    )}
                  </div>
                )}
            </div>

            <div className="flex flex-col gap-2 sm:min-w-[172px]">
              <button
                type="button"
                onClick={() => onSelectProduct(featuredProduct)}
                className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-white/50 bg-[#DC2626] px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition-colors hover:bg-[#EF4444] cursor-pointer sm:text-[13px]"
              >
                Xem ưu đãi
              </button>
              <button
                type="button"
                disabled={!featuredProduct.inStock}
                onClick={handleQuickAdd}
                className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-5 py-2 text-xs font-extrabold uppercase tracking-wider transition-colors sm:text-[13px] ${
                  !featuredProduct.inStock
                    ? 'bg-white/60 text-[#71717A] cursor-not-allowed'
                    : justAdded
                      ? 'bg-[#15803D] text-white cursor-pointer'
                      : 'bg-white text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Đã thêm giỏ</span>
                  </>
                ) : (
                  <span>{featuredProduct.inStock ? 'Thêm vào giỏ' : 'Tạm hết hàng'}</span>
                )}
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
};
