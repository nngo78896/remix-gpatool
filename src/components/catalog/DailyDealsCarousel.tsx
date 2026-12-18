/**
 * @file src/components/catalog/DailyDealsCarousel.tsx
 * @description Khối Flash Sale 1 tab duy nhất (không đồng hồ đếm ngược).
 * - Hiển thị các sản phẩm Flash Sale đang trong chu kỳ ưu đãi 24 giờ
 * - Khi hết 24 giờ, hệ thống backend tự động hoàn giá sản phẩm về giá gốc ban đầu
 * [FE-12] Purpose: Displays the 1-tab Flash Sale showcase without countdown timer.
 * Related: App.tsx, data/products.ts, ProductImage.tsx.
 */

import React, { useMemo, useRef } from 'react';
import { Check, ChevronLeft, ChevronRight, Flame, Heart, Plus, ShoppingCart, Zap } from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import { Product } from '../../types/store';
import { calcDiscountPercent, formatVND } from '../../utils/formatters';
import { getProductUrl } from '../../utils/seoUrls';
import { ProductImage } from '../common/ProductImage';
import { SplitPrice } from '../common/SplitPrice';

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

export const DailyDealsCarousel: React.FC<DailyDealsCarouselProps> = ({
  favoriteIds,
  onSelectProduct,
  onAddToCart,
  onToggleFavorite,
  onViewAllDeals,
}) => {
  const { products: liveProducts, merchandisingZones, loaded } = useLiveCatalog();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [justAddedId, setJustAddedId] = React.useState<string | null>(null);

  const flashSaleProducts = useMemo(() => {
    const promoZone = merchandisingZones.find((z) => z.key === 'home-promo');
    const nowMs = Date.now();
    const productById = new Map(liveProducts.map((p) => [p.id, p]));

    const activeFlashItems: Product[] = [];
    const seenIds = new Set<string>();

    // 1. Ưu tiên sản phẩm thuộc zone `home-promo` còn trong chu kỳ 24h hoặc đang đánh dấu isFlashSale
    if (promoZone && promoZone.isEnabled && promoZone.productIds.length > 0) {
      for (const id of promoZone.productIds) {
        const product = productById.get(id);
        if (!product || seenIds.has(product.id)) continue;
        if (product.flashSaleEndsAt) {
          const endsMs = new Date(product.flashSaleEndsAt).getTime();
          if (!Number.isNaN(endsMs) && endsMs <= nowMs) continue;
        }
        seenIds.add(product.id);
        activeFlashItems.push(product);
      }
    }

    // 2. Bổ sung các sản phẩm được kích hoạt Flash Sale 24h trực tiếp từ trang Sản phẩm Admin
    for (const product of liveProducts) {
      if (seenIds.has(product.id)) continue;
      if (product.isFlashSale) {
        if (product.flashSaleEndsAt) {
          const endsMs = new Date(product.flashSaleEndsAt).getTime();
          if (!Number.isNaN(endsMs) && endsMs <= nowMs) continue;
        }
        seenIds.add(product.id);
        activeFlashItems.push(product);
      }
    }

    // 3. Nếu dữ liệu live chưa đồng bộ xong, tạm lấy sản phẩm ưu đãi tĩnh để tránh khung trống
    if (!loaded && activeFlashItems.length === 0) {
      return liveProducts
        .filter((p) => p.isDailyDeal || (p.originalPrice && p.originalPrice > p.price))
        .slice(0, 10);
    }

    return activeFlashItems.slice(0, 12);
  }, [liveProducts, merchandisingZones, loaded]);

  const handleScroll = (direction: 'left' | 'right') => {
    if (!trackRef.current) return;
    const step = Math.max(trackRef.current.clientWidth * 0.78, 300);
    trackRef.current.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  const handleQuickAdd = (event: React.MouseEvent, product: Product) => {
    event.stopPropagation();
    if (!product.inStock) return;
    onAddToCart(product, 1);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1100);
  };

  return (
    <section
      id="flash-sale-hom-nay"
      aria-label="Flash Sale 24 giờ GPA Tools"
      className="mx-auto max-w-[1360px] px-3 pt-2 pb-4 sm:px-6 lg:px-8"
    >
      {/* Tab đơn FLASHSALE nhô lên phía trên khung đỏ theo bố cục ảnh 3 (không tab phụ, không đồng hồ đếm ngược) */}
      <div className="flex items-end justify-between gap-3 px-2 sm:px-4">
        <div className="relative inline-flex items-center gap-2 rounded-t-2xl bg-gradient-to-b from-[#EF232A] to-[#DC1820] px-5 py-2.5 text-white shadow-[0_-4px_14px_rgba(220,38,38,0.18)] sm:px-8 sm:py-3">
          <Zap className="h-4 w-4 shrink-0 fill-[#FEF08A] text-[#FEF08A] sm:h-5 sm:w-5" aria-hidden="true" />
          <span className="text-sm font-black tracking-wide uppercase italic sm:text-lg">
            FLASHSALE
          </span>
        </div>

        <a
          href="/deal-hoi-hom-nay"
          onClick={(e) => {
            e.preventDefault();
            onViewAllDeals();
          }}
          className="pb-1.5 text-xs font-semibold text-[#DC2626] hover:underline sm:text-sm cursor-pointer"
        >
          Xem tất cả ưu đãi →
        </a>
      </div>

      {/* Khung Flash Sale đỏ nổi bật */}
      <div className="relative rounded-2xl bg-gradient-to-b from-[#EE1D23] via-[#DC1920] to-[#B91C1C] p-2.5 shadow-[0_10px_28px_rgba(185,28,28,0.22)] sm:p-4">
        {/* Hàng mô tả nhẹ nhàng & nút điều hướng trái/phải */}
        <div className="mb-2.5 flex items-center justify-between gap-2 px-1 text-white sm:mb-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/95 sm:text-xs">
            <Flame className="h-3.5 w-3.5 shrink-0 fill-[#FEF08A] text-[#FEF08A]" aria-hidden="true" />
            <span>Giá sốc áp dụng tự động trong 24 giờ · Tự hoàn về giá gốc khi hết phiên</span>
          </div>

          {flashSaleProducts.length > 0 && (
            <div className="hidden items-center gap-1.5 md:flex">
              <button
                type="button"
                onClick={() => handleScroll('left')}
                aria-label="Xem sản phẩm Flash Sale trước"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#DC2626] shadow-xs transition-colors hover:bg-white cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleScroll('right')}
                aria-label="Xem sản phẩm Flash Sale tiếp theo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#DC2626] shadow-xs transition-colors hover:bg-white cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Danh sách thẻ sản phẩm Flash Sale trắng gọn gàng giống ảnh 3 */}
        {flashSaleProducts.length === 0 ? (
          <div className="rounded-xl bg-white/95 px-4 py-8 text-center text-sm text-[#3F3F46]">
            Phiên Flash Sale 24 giờ hiện tại đã kết thúc và giá sản phẩm đã tự động hoàn về giá gốc.{' '}
            <button
              type="button"
              onClick={onViewAllDeals}
              className="font-bold text-[#DC2626] hover:underline cursor-pointer"
            >
              Xem toàn bộ sản phẩm →
            </button>
          </div>
        ) : (
          <div
            ref={trackRef}
            className="grid grid-cols-2 gap-2 sm:gap-3 md:flex md:gap-3 md:overflow-x-auto md:pb-1 md:snap-x md:snap-mandatory md:scroll-smooth md:no-scrollbar"
          >
            {flashSaleProducts.map((product) => {
              const discount = calcDiscountPercent(product.price, product.originalPrice);
              const isFavorite = favoriteIds.includes(product.id);
              const isAdded = justAddedId === product.id;
              const productUrl = getProductUrl(product);

              return (
                <article
                  key={product.id}
                  onClick={(event) => {
                    if (
                      event.target instanceof Element &&
                      event.target.closest('button, a')
                    ) {
                      return;
                    }
                    onSelectProduct(product);
                  }}
                  className="group flex flex-col justify-between rounded-xl bg-white p-2.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer sm:p-3 md:w-[31%] md:shrink-0 md:snap-start lg:w-[calc((100%-36px)/4)] xl:w-[calc((100%-48px)/5)]"
                >
                  <div>
                    {/* Ảnh sản phẩm nền trắng sạch sẽ */}
                    <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-white p-1.5 sm:aspect-[4/3]">
                      {discount && discount > 0 && (
                        <span className="pointer-events-none absolute top-1 left-1 z-10 rounded bg-[#DC2626] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white tabular-nums">
                          -{discount}%
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(product.id);
                        }}
                        aria-pressed={isFavorite}
                        aria-label={isFavorite ? 'Bỏ khỏi mục yêu thích' : 'Thêm vào mục yêu thích'}
                        className={`absolute top-1 right-1 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                          isFavorite
                            ? 'border-[#DC2626] bg-[#DC2626] text-white'
                            : 'border-[#E4E4E7] bg-white/90 text-[#71717A] hover:border-[#DC2626] hover:text-[#DC2626]'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${isFavorite ? 'fill-white text-white' : ''}`}
                          aria-hidden="true"
                        />
                      </button>

                      <a
                        href={productUrl}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectProduct(product);
                        }}
                        aria-label={`Xem chi tiết ${product.name}`}
                        className="block h-full w-full"
                      >
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          visualKind={product.visualKind}
                          brand={product.brand}
                          accentColor={product.colorHex}
                          surface="white"
                          loading="lazy"
                          className="h-full w-full"
                        />
                      </a>
                    </div>

                    {/* Tên sản phẩm */}
                    <h3 className="mt-2 line-clamp-2 min-h-[34px] text-[12.5px] font-semibold leading-snug text-[#18181B] sm:min-h-[38px] sm:text-[13.5px]">
                      <a
                        href={productUrl}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectProduct(product);
                        }}
                        className="hover:text-[#DC2626] transition-colors"
                      >
                        {product.name}
                      </a>
                    </h3>
                  </div>

                  {/* Giá bán Flash Sale + Giá gốc + Nút Giỏ hàng */}
                  <div className="mt-2 space-y-2">
                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 tabular-nums">
                      <SplitPrice amount={product.price} size="md" className="text-[#DC2626]" />
                      {product.originalPrice && product.originalPrice > product.price && (
                        <span className="font-mono text-[11px] text-[#71717A] line-through">
                          {formatVND(product.originalPrice)}
                        </span>
                      )}
                    </div>

                    {/* Thanh trạng thái Flash Sale 24h hồng dịu giống ảnh 3 + nút thêm giỏ */}
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex flex-1 items-center justify-center rounded-full bg-[#FFE4E6] px-2 py-1 text-[10.5px] font-bold text-[#9F1239]">
                        <Flame className="mr-1 h-3 w-3 shrink-0 fill-[#DC2626] text-[#DC2626]" aria-hidden="true" />
                        <span className="truncate">Flash Sale 24h</span>
                      </span>
                      <button
                        type="button"
                        disabled={!product.inStock}
                        onClick={(e) => handleQuickAdd(e, product)}
                        aria-label={`Thêm ${product.name} vào giỏ hàng`}
                        title={
                          !product.inStock
                            ? 'Tạm hết hàng'
                            : isAdded
                              ? 'Đã thêm vào giỏ'
                              : 'Thêm vào giỏ hàng'
                        }
                        className={`inline-flex h-7 w-8 shrink-0 items-center justify-center rounded-full text-white transition-colors ${
                          !product.inStock
                            ? 'bg-[#A1A1AA] cursor-not-allowed'
                            : isAdded
                              ? 'bg-[#15803D] cursor-pointer'
                              : 'bg-[#DC2626] hover:bg-[#B91C1C] cursor-pointer'
                        }`}
                      >
                        {isAdded ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <span className="relative inline-flex">
                            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                            <Plus className="absolute -right-1 -bottom-0.5 h-2 w-2 stroke-[3]" aria-hidden="true" />
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
