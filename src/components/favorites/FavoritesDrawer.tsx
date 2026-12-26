/**
 * @file src/components/favorites/FavoritesDrawer.tsx
 * @description Ngăn kéo "Mục yêu thích" hiển thị các công cụ & thiết bị mà khách hàng đã nhấn Thích (Heart),
 * cho phép xem nhanh chi tiết, thêm trực tiếp vào giỏ hàng hoặc bỏ thích.
 * [FE-23] Purpose: Displays favorites with view, purchase, and remove actions.
 * Related: App.tsx, useStoreState.ts, ProductImage.tsx.
*/

import React, { useEffect } from 'react';
import { Heart, ShoppingCart, Trash2, X } from 'lucide-react';
import { Product } from '../../types/store';
import { calcDiscountPercent, formatVND } from '../../utils/formatters';
import { BrandLogoMark } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';

/**
 * [FE-23-S01] Purpose: Defines the props contract for favorites drawer.
 * Related: App.tsx, useStoreState.ts, ProductImage.tsx.
 * File: src/components/favorites/FavoritesDrawer.tsx.
 */
interface FavoritesDrawerProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onRemoveFavorite: (productId: string) => void;
}

/**
 * [FE-23-S02] Purpose: Renders the favorites drawer interface and connects its props to storefront behavior.
 * Related: App.tsx, useStoreState.ts, ProductImage.tsx.
 * File: src/components/favorites/FavoritesDrawer.tsx.
 */
export const FavoritesDrawer: React.FC<FavoritesDrawerProps> = ({
  open,
  products,
  onClose,
  onSelectProduct,
  onAddToCart,
  onRemoveFavorite,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Danh sách sản phẩm yêu thích"
      className="fixed inset-0 z-50 flex justify-end bg-black/55"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-[calc(100vw-16px)] flex-col bg-white shadow-2xl sm:max-w-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Đầu ngăn kéo */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-3.5 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <Heart className="h-4 w-4 shrink-0 fill-[#DC2626] text-[#DC2626] sm:h-5 sm:w-5" aria-hidden="true" />
            <h2 className="truncate text-base font-bold text-[#0A0A0A] sm:text-lg">
              Mục yêu thích ({products.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng mục yêu thích"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#27272A] hover:bg-[#F4F4F5] cursor-pointer sm:h-10 sm:w-10"
          >
            <X className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>

        {/* Danh sách sản phẩm yêu thích */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5">
          {products.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center sm:py-12">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626] sm:h-14 sm:w-14">
                <Heart className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#0A0A0A] sm:mt-4 sm:text-base">
                Chưa có sản phẩm nào trong mục yêu thích
              </p>
              <p className="mt-1.5 max-w-xs text-xs text-[#52525B] sm:text-sm">
                Hãy nhấn biểu tượng trái tim trên các sản phẩm bạn quan tâm để lưu lại xem sau hoặc đặt mua nhanh.
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {products.map((product) => {
                const discount = calcDiscountPercent(product.price, product.originalPrice);
                return (
                  <li
                    key={product.id}
                    className="flex flex-col rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2 sm:p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectProduct(product);
                      }}
                      className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-white cursor-pointer"
                    >
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.name}
                        visualKind={product.visualKind}
                        brand={product.brand}
                        loading="lazy"
                        className="h-full w-full"
                      />
                    </button>

                    <div className="mt-2 flex min-w-0 flex-1 flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#52525B] sm:text-[11px]">
                          <BrandLogoMark brand={product.brand} size="xs" />
                          <span className="truncate">{product.brand}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProduct(product);
                          }}
                          className="mt-1 line-clamp-2 min-h-[2.25rem] text-left text-xs font-semibold leading-snug text-[#0A0A0A] hover:text-[#DC2626] cursor-pointer sm:min-h-[2.5rem] sm:text-[13px]"
                        >
                          {product.name}
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                          <span className="font-mono text-xs font-bold text-[#DC2626] tabular-nums sm:text-sm">
                            {formatVND(product.price)}
                          </span>
                          {discount && (
                            <span className="text-[10px] font-semibold text-[#15803D] sm:text-[11px]">
                              -{discount}%
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onAddToCart(product)}
                            aria-label={`Thêm ${product.name} vào giỏ hàng`}
                            className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-[#0A0A0A] px-2 text-[11px] font-semibold text-white hover:bg-[#DC2626] transition-colors cursor-pointer sm:h-9 sm:text-xs"
                          >
                            <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Thêm</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveFavorite(product.id)}
                            aria-label={`Bỏ ${product.name} khỏi mục yêu thích`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer sm:h-9 sm:w-9"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
