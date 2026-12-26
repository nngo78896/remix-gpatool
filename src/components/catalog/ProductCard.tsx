/**
 * @file src/components/catalog/ProductCard.tsx
 * @description Thẻ sản phẩm GPA Tools hỗ trợ cả 2 chế độ xem Lưới (grid) & Danh sách (list):
 * - Ảnh sản phẩm lớn sắc nét trên nền trắng sạch sẽ (tương tự ảnh mẫu)
 * - Logo thương hiệu gọn gàng góc trái dưới ảnh, không có nút tim yêu thích
 * - Giá bán nổi bật cỡ lớn hơn
 * - Hàng thao tác gọn 1 dòng duy nhất: bộ chọn (- số lượng +) và nút Thêm vào giỏ
 * [FE-17] Purpose: Displays a product card with large white-background photo, brand badge, larger price, and single-row quantity + add-to-cart action.
 * Related: CategoryExplorerPage.tsx, data/products.ts, ProductImage.tsx, types/store.ts.
 */

import React, { useState } from 'react';
import {
  Check,
  Eye,
  Flame,
  Minus,
  Plus,
  ShoppingCart,
} from 'lucide-react';
import { TRENDING_VIEW_THRESHOLD } from '../../data/products';
import { Product } from '../../types/store';
import { calcDiscountPercent, formatVND } from '../../utils/formatters';
import { getProductUrl } from '../../utils/seoUrls';
import { BrandLogoMark } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';
import { SplitPrice } from '../common/SplitPrice';

/**
 * [FE-17-S01] Purpose: Defines the props contract for product card.
 * Related: CategoryExplorerPage.tsx, data/products.ts, ProductImage.tsx, types/store.ts.
 * File: src/components/catalog/ProductCard.tsx.
 */
interface ProductCardProps {
  product: Product;
  viewMode?: 'grid' | 'list';
  isFavorite?: boolean;
  viewCount?: number;
  onViewDetail: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow?: (product: Product, quantity: number) => void;
  onToggleFavorite?: (productId: string) => void;
}

/**
 * [FE-17-S02] Purpose: Renders the product card interface and connects its props to storefront behavior.
 * Related: CategoryExplorerPage.tsx, data/products.ts, ProductImage.tsx, types/store.ts.
 * File: src/components/catalog/ProductCard.tsx.
 */
export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  viewMode = 'grid',
  viewCount,
  onViewDetail,
  onAddToCart,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const discount = calcDiscountPercent(product.price, product.originalPrice);
  const displayViews = viewCount ?? product.viewCount ?? product.reviewCount * 16 + 340;
  const isTrendingHot = displayViews >= TRENDING_VIEW_THRESHOLD;
  const isList = viewMode === 'list';
  const productUrl = getProductUrl(product);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    onAddToCart(product, quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('button, a, input, select, textarea')
        ) {
          return;
        }
        onViewDetail(product);
      }}
      className={`group flex h-full cursor-pointer overflow-hidden rounded-xl border border-[#E4E4E7] bg-white transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#DC2626]/40 hover:shadow-[0_14px_30px_-10px_rgba(10,10,10,0.16),0_6px_14px_-8px_rgba(220,38,38,0.14)] ${
        isList ? 'flex-col sm:flex-row' : 'flex-col'
      }`}
    >
      {/* Vùng hình ảnh sản phẩm xóa nền trong suốt hòa vào thẻ */}
      <div
        className={`relative shrink-0 overflow-hidden bg-transparent ${
          isList ? 'aspect-square w-full p-3 sm:aspect-auto sm:w-52 md:w-60' : 'aspect-square w-full p-2.5 sm:p-3'
        }`}
      >
        <a
          href={productUrl}
          onClick={(e) => {
            e.preventDefault();
            onViewDetail(product);
          }}
          aria-label={`Xem chi tiết ${product.name}`}
          className="block h-full w-full text-left cursor-pointer"
        >
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            visualKind={product.visualKind}
            brand={product.brand}
            accentColor={product.colorHex}
            surface="transparent"
            loading="lazy"
            className="h-full w-full"
          />
        </a>

        {/* Nhãn góc trên bên trái: ưu tiên 'Đang hot', nếu không hiển thị % giảm */}
        {isTrendingHot ? (
          <span
            title={`Sản phẩm đang hot với ${new Intl.NumberFormat('vi-VN').format(displayViews)} lượt xem`}
            className="pointer-events-none absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-white shadow-sm"
          >
            <Flame className="h-3 w-3 fill-white text-white" aria-hidden="true" />
            <span>Đang hot</span>
          </span>
        ) : discount && discount > 0 ? (
          <span className="pointer-events-none absolute top-2.5 left-2.5 z-10 rounded-full bg-[#DC2626] px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold text-white shadow-sm tabular-nums">
            -{discount}%
          </span>
        ) : null}

        {/* Logo thương hiệu gọn gàng ở góc dưới bên trái ảnh (giống ảnh mẫu 2) */}
        <span
          title={product.brand}
          className="pointer-events-none absolute bottom-2 left-2 z-10 inline-flex items-center justify-center rounded-md border border-[#E4E4E7] bg-white/95 p-0.5 shadow-xs"
        >
          <BrandLogoMark brand={product.brand} size="sm" />
        </span>
      </div>

      {/* Vùng thông tin và hành động */}
      <div
        className={`flex min-w-0 flex-1 flex-col justify-between p-2.5 pt-1 sm:p-3.5 sm:pt-1.5 ${
          isList ? 'sm:flex-row sm:gap-5 sm:pt-3.5' : ''
        }`}
      >
        <div className={`min-w-0 space-y-1.5 ${isList ? 'flex-1' : ''}`}>
          {/* Tên sản phẩm */}
          <h3
            className={`text-[13px] font-semibold leading-snug text-[#0A0A0A] sm:text-[14.5px] ${
              isList ? 'sm:text-base' : 'line-clamp-2 min-h-[35px] sm:min-h-[40px]'
            }`}
          >
            <a
              href={productUrl}
              onClick={(e) => {
                e.preventDefault();
                onViewDetail(product);
              }}
              className="block text-left hover:text-[#DC2626] transition-colors cursor-pointer"
            >
              {product.name}
            </a>
          </h3>

          {isList && (
            <p className="text-xs text-[#52525B]">
              <strong className="font-semibold text-[#0A0A0A]">Phù hợp:</strong>{' '}
              {product.recommendedFor}
            </p>
          )}
        </div>

        {/* Phần Giá lớn hơn + Lượt xem/BH + 1 hàng duy nhất (- số lượng +) và Thêm vào giỏ */}
        <div
          className={`flex flex-col justify-between gap-2.5 ${
            isList
              ? 'mt-3 border-t border-[#F4F4F5] pt-3 sm:mt-0 sm:w-64 lg:w-72 sm:shrink-0 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5'
              : 'mt-2 border-t border-[#F4F4F5] pt-2.5'
          }`}
        >
          {/* Giá bán nổi bật cỡ lớn hơn + Giá gốc + Lượt xem */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <SplitPrice amount={product.price} size="lg" className="text-[#DC2626]" />
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="whitespace-nowrap text-[11.5px] text-[#71717A] line-through tabular-nums sm:text-xs">
                  {formatVND(product.originalPrice)}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#52525B]">
              <span
                className={`truncate ${product.inStock ? 'font-medium text-[#15803D]' : 'font-semibold text-[#DC2626]'}`}
              >
                {product.inStock ? `BH ${product.warrantyMonths}T · Sẵn hàng` : 'Tạm hết hàng'}
              </span>
              <span
                title={`${new Intl.NumberFormat('vi-VN').format(displayViews)} lượt xem`}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono font-medium tabular-nums max-[380px]:hidden"
              >
                <Eye className="h-3 w-3 text-[#DC2626]" aria-hidden="true" />
                <span>{new Intl.NumberFormat('vi-VN').format(displayViews)}</span>
              </span>
            </div>
          </div>

          {/* 1 hàng thao tác duy nhất: (- số lượng +) và nút Thêm vào giỏ */}
          <div className="flex w-full items-center gap-1.5 sm:gap-2">
            <div
              aria-label="Chọn số lượng sản phẩm"
              className="inline-flex h-9 shrink-0 items-center rounded-lg border border-[#D4D4D8] bg-[#FAFAFA]"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuantity((q) => Math.max(1, q - 1));
                }}
                aria-label="Giảm số lượng"
                className="inline-flex h-full w-6 items-center justify-center rounded-l-lg text-[#0A0A0A] transition-colors hover:bg-[#E4E4E7] cursor-pointer sm:w-7"
              >
                <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </button>
              <span className="w-5 text-center font-mono text-xs font-bold text-[#0A0A0A] tabular-nums sm:w-6">
                {quantity}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuantity((q) => q + 1);
                }}
                aria-label="Tăng số lượng"
                className="inline-flex h-full w-6 items-center justify-center rounded-r-lg text-[#0A0A0A] transition-colors hover:bg-[#E4E4E7] cursor-pointer sm:w-7"
              >
                <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={!product.inStock}
              onClick={handleQuickAdd}
              aria-label={
                !product.inStock
                  ? `${product.name} đang tạm hết hàng`
                  : justAdded
                    ? `${product.name} đã được thêm vào giỏ`
                    : `Thêm ${product.name} vào giỏ`
              }
              title={
                !product.inStock
                  ? 'Tạm hết hàng'
                  : justAdded
                    ? 'Đã thêm vào giỏ'
                    : 'Thêm vào giỏ'
              }
              className={`inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11.5px] font-bold text-white transition-colors sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                !product.inStock
                  ? 'bg-[#A1A1AA] cursor-not-allowed'
                  : justAdded
                    ? 'bg-[#15803D] cursor-pointer'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C] cursor-pointer'
              }`}
            >
              {!product.inStock ? (
                <span className="truncate">Hết hàng</span>
              ) : justAdded ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Đã thêm</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Thêm vào giỏ</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
