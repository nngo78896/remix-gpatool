/**
 * @file src/components/catalog/ProductCard.tsx
 * @description Thẻ sản phẩm GPA Tools hỗ trợ cả 2 chế độ xem Lưới (grid) & Danh sách (list):
 * - Hiệu ứng hover zoom nhẹ + đổ bóng mượt mà, ảnh dùng loading="lazy"
 * - Hiển thị số lượt xem (view count) bên cạnh giá bán tạo hiệu ứng sản phẩm nổi bật
 * - Tích hợp đầy đủ: nút Thích (thêm vào mục yêu thích), bộ chọn số lượng + (số lượng) -,
 *   nút Thêm vào giỏ, nút Mua ngay và nút So sánh.
 * [FE-17] Purpose: Displays a product card and its view, favorite, compare, and purchase actions.
 * Related: CategoryExplorerPage.tsx, data/products.ts, ProductImage.tsx, types/store.ts.
*/

import React, { useState } from 'react';
import {
  Check,
  Eye,
  Flame,
  GitCompareArrows,
  Heart,
  Minus,
  Plus,
  ShoppingCart,
  Star,
} from 'lucide-react';
import { TRENDING_VIEW_THRESHOLD } from '../../data/products';
import { Product } from '../../types/store';
import { calcDiscountPercent, formatVND } from '../../utils/formatters';
import { getProductUrl } from '../../utils/seoUrls';
import { BrandLogoMark } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';

/**
 * [FE-17-S01] Purpose: Defines the props contract for product card.
 * Related: CategoryExplorerPage.tsx, data/products.ts, ProductImage.tsx, types/store.ts.
 * File: src/components/catalog/ProductCard.tsx.
 */
interface ProductCardProps {
  product: Product;
  viewMode?: 'grid' | 'list';
  isCompared: boolean;
  isFavorite: boolean;
  viewCount?: number;
  onViewDetail: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow?: (product: Product, quantity: number) => void;
  onToggleCompare: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
}

/**
 * [FE-17-S02] Purpose: Renders the product card interface and connects its props to storefront behavior.
 * Related: CategoryExplorerPage.tsx, data/products.ts, ProductImage.tsx, types/store.ts.
 * File: src/components/catalog/ProductCard.tsx.
 */
export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  viewMode = 'grid',
  isCompared,
  isFavorite,
  viewCount,
  onViewDetail,
  onAddToCart,
  onToggleCompare,
  onToggleFavorite,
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
      className={`group flex h-full cursor-pointer overflow-hidden rounded-xl border border-[#E4E4E7] bg-white transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.01] hover:border-[#DC2626]/40 hover:shadow-[0_18px_38px_-10px_rgba(10,10,10,0.2),0_8px_18px_-8px_rgba(220,38,38,0.16)] ${
        isList ? 'flex-col sm:flex-row' : 'flex-col'
      }`}
    >
      {/* Vùng hình ảnh 16:10 gọn gàng */}
      <div
        className={`relative shrink-0 overflow-hidden bg-[#F4F4F5] ${
          isList ? 'aspect-[16/10] w-full sm:aspect-auto sm:w-52 md:w-60' : 'aspect-[16/10] w-full'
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
            loading="lazy"
            className="h-full w-full"
          />
        </a>

        {/* Nhãn 'Đang hot' (Trending) góc trên cùng bên trái khi lượt xem vượt ngưỡng */}
        {isTrendingHot && (
          <span
            title={`Sản phẩm đang hot với ${new Intl.NumberFormat('vi-VN').format(displayViews)} lượt xem`}
            className="pointer-events-none absolute top-2 left-2 z-10 inline-flex items-center gap-1 rounded-md bg-[#DC2626] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-white shadow-sm"
          >
            <Flame className="h-3 w-3 fill-white text-white" aria-hidden="true" />
            <span>Đang hot</span>
          </span>
        )}
      </div>

      {/* Vùng thông tin giữa */}
      <div
        className={`flex min-w-0 flex-1 flex-col justify-between p-2.5 sm:p-3.5 ${
          isList ? 'sm:flex-row sm:gap-5' : ''
        }`}
      >
        <div className={`min-w-0 space-y-1.5 ${isList ? 'flex-1' : ''}`}>
          {/* Dòng metadata gọn nhẹ kèm thumbnail thương hiệu */}
          <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#52525B] sm:gap-2 sm:text-xs">
            <span className="inline-flex min-w-0 items-center gap-1 font-semibold uppercase tracking-wider text-[#27272A] sm:gap-1.5">
              <BrandLogoMark brand={product.brand} size="xs" />
              <span className="truncate">
                {product.brand} · {product.subCategory}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-0.5 font-mono tabular-nums text-[#0A0A0A] sm:gap-1">
              <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B] sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              {product.rating.toFixed(1)}
            </span>
          </div>

          {/* Tên sản phẩm */}
          <h3
            className={`text-[13px] font-semibold leading-snug text-[#0A0A0A] sm:text-[14.5px] ${
              isList ? 'sm:text-base' : 'line-clamp-2 min-h-[34px] sm:min-h-[38px]'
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

          <p className="truncate font-mono text-[11.5px] text-[#27272A] tabular-nums max-[380px]:hidden">
            {product.highlights.powerOrVoltage} · {product.highlights.performance}
          </p>

          {isList && (
            <p className="text-xs text-[#52525B]">
              <strong className="font-semibold text-[#0A0A0A]">Phù hợp:</strong>{' '}
              {product.recommendedFor}
            </p>
          )}
        </div>

        {/* Phần Giá, Lượt xem, Bộ chọn + (số lượng) -, Nút Thêm vào giỏ, Nút tim Yêu thích, Mua ngay & So sánh */}
        <div
          className={`flex flex-col justify-between gap-2 ${
            isList
              ? 'mt-3 border-t border-[#F4F4F5] pt-3 sm:mt-0 sm:w-64 lg:w-72 sm:shrink-0 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5'
              : 'mt-2.5 border-t border-[#F4F4F5] pt-2.5'
          }`}
        >
          {/* Giá bán + Số lượt xem + Bảo hành */}
          <div className="min-w-0 text-center">
            <div className="font-mono text-base font-black text-[#DC2626] tabular-nums max-[380px]:text-[15px] sm:text-xl">
              {formatVND(product.price)}
            </div>
            <div className="mt-0.5 flex min-h-4 flex-wrap items-center justify-center gap-x-2 text-[11px] tabular-nums">
              {product.originalPrice && product.originalPrice > product.price ? (
                <>
                  <span className="whitespace-nowrap text-[#71717A] line-through">
                    {formatVND(product.originalPrice)}
                  </span>
                  {discount && (
                    <span className="whitespace-nowrap font-semibold text-[#15803D]">
                      Giảm {discount}%
                    </span>
                  )}
                </>
              ) : (
                <span className={`truncate ${product.inStock ? 'text-[#15803D]' : 'text-[#DC2626] font-semibold'}`}>
                  {product.inStock ? product.statusLabel : 'Tạm hết hàng'}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center justify-center gap-3 text-[11px] text-[#52525B]">
              <span
                title={`${new Intl.NumberFormat('vi-VN').format(displayViews)} lượt xem`}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono font-medium tabular-nums max-[420px]:hidden"
              >
                <Eye className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                <span>{new Intl.NumberFormat('vi-VN').format(displayViews)} xem</span>
              </span>
              <span className="whitespace-nowrap max-[380px]:hidden">
                BH {product.warrantyMonths}T
              </span>
            </div>
          </div>

          {/* Hàng thao tác 1: Số lượng + So sánh + Yêu thích | Hàng thao tác 2: Thêm vào giỏ hàng */}
          <div className={`mx-auto w-full space-y-1.5 ${isList ? '' : 'max-w-[244px]'}`}>
            <div className="flex items-center gap-1 sm:gap-1.5">
              <div
                aria-label="Chọn số lượng sản phẩm"
                className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[#D4D4D8] bg-[#FAFAFA] sm:h-9"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQuantity((q) => Math.max(1, q - 1));
                  }}
                  aria-label="Giảm số lượng"
                  className="inline-flex h-full w-5 items-center justify-center rounded-l-lg text-[#0A0A0A] transition-colors hover:bg-[#E4E4E7] cursor-pointer sm:w-6.5"
                >
                  <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
                <span className="w-4.5 text-center font-mono text-xs font-bold text-[#0A0A0A] tabular-nums sm:w-5.5">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQuantity((q) => q + 1);
                  }}
                  aria-label="Tăng số lượng"
                  className="inline-flex h-full w-5 items-center justify-center rounded-r-lg text-[#0A0A0A] transition-colors hover:bg-[#E4E4E7] cursor-pointer sm:w-6.5"
                >
                  <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCompare(product.id);
                }}
                aria-pressed={isCompared}
                aria-label={isCompared ? 'Bỏ khỏi bảng so sánh' : 'Thêm vào bảng so sánh'}
                title={isCompared ? 'Bỏ khỏi bảng so sánh' : 'Thêm vào bảng so sánh'}
                className={`inline-flex h-8 min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 text-xs font-semibold transition-colors cursor-pointer sm:h-9 sm:px-2.5 ${
                  isCompared
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-[#D4D4D8] bg-white text-[#27272A] hover:border-[#0A0A0A] hover:bg-[#F4F4F5]'
                }`}
              >
                <GitCompareArrows className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden truncate min-[380px]:inline">
                  {isCompared ? 'Đã chọn' : 'So sánh'}
                </span>
              </button>

              {/* Nút Thích chỉ hiển thị icon tim nằm ở hàng thao tác 1 */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(product.id);
                }}
                aria-pressed={isFavorite}
                aria-label={isFavorite ? 'Bỏ khỏi mục yêu thích' : 'Thêm vào mục yêu thích'}
                title={isFavorite ? 'Đã yêu thích · Nhấn để bỏ' : 'Thêm vào mục yêu thích'}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer sm:h-9 sm:w-9 ${
                  isFavorite
                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                    : 'border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626]'
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${isFavorite ? 'fill-white text-white' : ''}`}
                  aria-hidden="true"
                />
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
                    ? `${product.name} đã được thêm vào giỏ hàng`
                    : `Thêm ${product.name} vào giỏ hàng`
              }
              title={
                !product.inStock
                  ? 'Tạm hết hàng'
                  : justAdded
                    ? 'Đã thêm vào giỏ hàng'
                    : 'Thêm vào giỏ hàng'
              }
              className={`inline-flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-bold text-white transition-colors sm:h-9 sm:text-[13px] ${
                !product.inStock
                  ? 'bg-[#A1A1AA] cursor-not-allowed'
                  : justAdded
                    ? 'bg-[#15803D] cursor-pointer'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C] cursor-pointer'
              }`}
            >
              {!product.inStock ? (
                <span>Tạm hết hàng</span>
              ) : justAdded ? (
                <>
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Đã thêm vào giỏ</span>
                </>
              ) : (
                <>
                  <span className="relative inline-flex shrink-0">
                    <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    <Plus
                      className="absolute -right-1 -bottom-0.5 h-2.5 w-2.5 stroke-[3]"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="max-[380px]:hidden">Thêm vào giỏ hàng</span>
                  <span className="hidden max-[380px]:inline">Thêm vào giỏ</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
