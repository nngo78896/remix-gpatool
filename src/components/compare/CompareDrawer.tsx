/**
 * @file src/components/compare/CompareDrawer.tsx
 * @description Hộp thoại so sánh song song tối đa 3 thiết bị (lấy cảm hứng từ Acme Tools & CellphoneS),
 * giúp người dùng dễ dàng đối chiếu công suất, lực siết, trọng lượng, thời hạn bảo hành và giá bán.
 * [FE-22] Purpose: Compares product specifications and provides remove and purchase actions.
 * Related: App.tsx, useStoreState.ts, types/store.ts.
*/

import React, { useEffect } from 'react';
import { GitCompareArrows, ShoppingCart, Trash2, X } from 'lucide-react';
import { Product } from '../../types/store';
import { getPowerSourceLabel } from '../../utils/formatters';
import { ProductImage } from '../common/ProductImage';
import { SplitPrice } from '../common/SplitPrice';

/**
 * [FE-22-S01] Purpose: Defines the props contract for compare drawer.
 * Related: App.tsx, useStoreState.ts, types/store.ts.
 * File: src/components/compare/CompareDrawer.tsx.
 */
interface CompareDrawerProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onRemoveProduct: (productId: string) => void;
  onClearAll: () => void;
  onAddToCart: (product: Product) => void;
}

/**
 * [FE-22-S02] Purpose: Renders the compare drawer interface and connects its props to storefront behavior.
 * Related: App.tsx, useStoreState.ts, types/store.ts.
 * File: src/components/compare/CompareDrawer.tsx.
 */
export const CompareDrawer: React.FC<CompareDrawerProps> = ({
  open,
  products,
  onClose,
  onRemoveProduct,
  onClearAll,
  onAddToCart,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-6"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#E4E4E7] bg-white px-3 py-3 sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <GitCompareArrows className="h-4 w-4 shrink-0 text-[#DC2626] sm:h-5 sm:w-5" aria-hidden="true" />
            <h2 id="compare-title" className="truncate text-sm font-bold text-[#0A0A0A] sm:text-lg">
              So sánh thiết bị ({products.length}/3)
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {products.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="min-h-[34px] rounded-lg border border-[#D4D4D8] px-2.5 py-1 text-[11px] font-semibold text-[#52525B] hover:bg-[#F4F4F5] cursor-pointer sm:min-h-[40px] sm:px-3 sm:py-1.5 sm:text-xs"
              >
                Xóa tất cả
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng so sánh"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#27272A] hover:bg-[#F4F4F5] cursor-pointer sm:h-10 sm:w-10"
            >
              <X className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-6">
          {products.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA] p-6 text-center sm:p-10">
              <p className="text-sm font-semibold text-[#0A0A0A] sm:text-base">
                Chưa có thiết bị nào được chọn để so sánh
              </p>
              <p className="mt-1.5 text-xs text-[#52525B] sm:text-sm">
                Nhấn nút &ldquo;So sánh&rdquo; trên tối đa 3 thẻ sản phẩm để đặt cạnh nhau và đối
                chiếu thông số trước khi mua.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 min-h-[40px] rounded-lg bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#DC2626] cursor-pointer sm:mt-5 sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:text-sm"
              >
                Quay lại chọn sản phẩm
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:min-w-[640px] sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E4E4E7]">
                    <th className="w-28 p-2 align-top text-[11px] font-semibold uppercase tracking-wider text-[#52525B] sm:w-44 sm:p-3 sm:text-xs">
                      Tiêu chí đối chiếu
                    </th>
                    {products.map((product) => (
                      <th key={product.id} className="w-44 p-2 align-top sm:w-64 sm:p-3">
                        <div className="relative rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                          <button
                            type="button"
                            onClick={() => onRemoveProduct(product.id)}
                            aria-label={`Bỏ ${product.name} khỏi so sánh`}
                            className="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#52525B] shadow-sm hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                          <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#F4F4F5]">
                            <ProductImage
                              src={product.imageUrl}
                              alt={product.name}
                              visualKind={product.visualKind}
                              brand={product.brand}
                              className="h-full w-full"
                            />
                          </div>
                          <div className="mt-3 text-xs font-semibold uppercase text-[#52525B]">
                            {product.brand}
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-sm font-bold text-[#0A0A0A]">
                            {product.name}
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  <tr>
                    <th className="bg-[#FAFAFA] p-3 font-medium text-[#52525B]">Giá bán hiện tại</th>
                    {products.map((p) => (
                      <td key={p.id} className="p-3">
                        <SplitPrice amount={p.price} size="md" className="text-[#DC2626]" />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="bg-[#FAFAFA] p-3 font-medium text-[#52525B]">Nguồn năng lượng</th>
                    {products.map((p) => (
                      <td key={p.id} className="p-3 font-medium text-[#0A0A0A]">
                        {getPowerSourceLabel(p.powerSource)} ({p.highlights.powerOrVoltage})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="bg-[#FAFAFA] p-3 font-medium text-[#52525B]">Hiệu năng chính</th>
                    {products.map((p) => (
                      <td key={p.id} className="p-3 font-medium text-[#0A0A0A] tabular-nums">
                        {p.highlights.performance}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="bg-[#FAFAFA] p-3 font-medium text-[#52525B]">Trọng lượng</th>
                    {products.map((p) => (
                      <td key={p.id} className="p-3 text-[#0A0A0A] tabular-nums">
                        {p.highlights.weight}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="bg-[#FAFAFA] p-3 font-medium text-[#52525B]">Bảo hành chính hãng</th>
                    {products.map((p) => (
                      <td key={p.id} className="p-3 font-semibold text-[#15803D] tabular-nums">
                        {p.warrantyMonths} tháng
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="bg-[#FAFAFA] p-3 font-medium text-[#52525B]">Phù hợp nhất cho</th>
                    {products.map((p) => (
                      <td key={p.id} className="p-3 text-[#27272A]">
                        {p.recommendedFor}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="bg-[#FAFAFA] p-3 font-medium text-[#52525B]">Thao tác</th>
                    {products.map((p) => (
                      <td key={p.id} className="p-3">
                        <button
                          type="button"
                          onClick={() => {
                            onAddToCart(p);
                            onClose();
                          }}
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#0A0A0A] px-3 py-2 text-sm font-semibold text-white hover:bg-[#DC2626] transition-colors cursor-pointer"
                        >
                          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                          <span>Chọn mua máy này</span>
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
