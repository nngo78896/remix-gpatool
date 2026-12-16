import React, { useEffect, useMemo, useState } from 'react';
import { GitCompareArrows, Plus, Search, X } from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import { Product } from '../../types/store';
import { formatVND, normalizeVietnameseText } from '../../utils/formatters';
import { ProductImage } from '../common/ProductImage';

interface CompareSelectionBarProps {
  products: Product[];
  onAddProduct: (product: Product) => void;
  onRemoveProduct: (productId: string) => void;
  onClearAll: () => void;
  onCompare: () => void;
}

export const CompareSelectionBar: React.FC<CompareSelectionBarProps> = ({
  products,
  onAddProduct,
  onRemoveProduct,
  onClearAll,
  onCompare,
}) => {
  const { products: liveProducts } = useLiveCatalog();
  const [collapsed, setCollapsed] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const selectedIds = useMemo(() => new Set(products.map((product) => product.id)), [products]);
  const normalizedQuery = normalizeVietnameseText(searchQuery.trim());
  const availableProducts = useMemo(
    () =>
      liveProducts.filter((product) => {
        if (selectedIds.has(product.id)) return false;
        if (!normalizedQuery) return true;
        return normalizeVietnameseText(
          `${product.name} ${product.brand} ${product.subCategory} ${product.sku}`
        ).includes(normalizedQuery);
      }),
    [liveProducts, normalizedQuery, selectedIds]
  );

  useEffect(() => {
    if (!pickerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pickerOpen]);

  const openPicker = () => {
    if (products.length >= 3) return;
    setSearchQuery('');
    setPickerOpen(true);
  };

  if (products.length === 0) return null;

  return (
    <>
      <section
        aria-label="Sản phẩm đang chọn để so sánh"
        className="fixed right-2 bottom-[58px] left-2 z-40 mx-auto max-w-[1080px] rounded-xl border border-[#E4E4E7] bg-white shadow-[0_8px_32px_rgba(10,10,10,0.2)] md:right-3 md:bottom-4 md:left-3"
      >
        {collapsed ? (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 sm:px-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#27272A] sm:text-sm">
              <GitCompareArrows className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
              Đã chọn {products.length} sản phẩm
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="min-h-8 rounded-lg border border-[#D4D4D8] px-2.5 text-[11px] font-semibold text-[#3F3F46] hover:bg-[#F4F4F5] sm:min-h-9 sm:px-3 sm:text-xs"
              >
                Mở rộng
              </button>
              <button
                type="button"
                onClick={onCompare}
                className="min-h-8 rounded-lg bg-[#DC2626] px-2.5 text-[11px] font-semibold text-white hover:bg-[#B91C1C] sm:min-h-9 sm:px-3 sm:text-xs"
              >
                So sánh
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 p-2.5 sm:flex-row sm:items-center sm:gap-3 sm:p-4">
            <div className="flex min-w-0 flex-1 items-stretch gap-2 overflow-x-auto pb-0.5 no-scrollbar">
              {[0, 1, 2].map((slot) => {
                const product = products[slot];
                if (!product) {
                  return (
                    <button
                      key={`empty-${slot}`}
                      type="button"
                      onClick={openPicker}
                      disabled={products.length >= 3}
                      className="flex min-h-[58px] w-[124px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#D4D4D8] px-2.5 text-center text-[10.5px] font-medium text-[#52525B] transition-colors hover:border-[#DC2626] hover:bg-[#FEF2F2] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[72px] sm:w-[150px] sm:px-3 sm:text-[11px]"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#71717A] sm:h-4 sm:w-4" aria-hidden="true" />
                      Chọn so sánh
                    </button>
                  );
                }

                return (
                  <div
                    key={product.id}
                    className="relative flex min-h-[58px] w-[140px] shrink-0 items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white p-1.5 sm:min-h-[72px] sm:w-[165px] sm:gap-2 sm:p-2"
                  >
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      visualKind={product.visualKind}
                      brand={product.brand}
                      accentColor={product.colorHex}
                      compact
                      className="h-9 w-9 shrink-0 rounded-md bg-[#F4F4F5] sm:h-10 sm:w-10"
                    />
                    <div className="min-w-0 pr-3">
                      <p className="line-clamp-2 text-[10.5px] font-medium leading-snug text-[#27272A] sm:text-[11px]">
                        {product.name}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10.5px] font-bold text-[#DC2626] sm:mt-1 sm:text-[11px]">
                        {formatVND(product.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveProduct(product.id)}
                      aria-label={`Bỏ ${product.name} khỏi danh sách so sánh`}
                      className="absolute top-1 right-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#F4F4F5] text-[#52525B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 sm:justify-end sm:gap-2">
              <span className="text-[11px] font-medium text-[#27272A] sm:text-xs">
                Đã chọn {products.length} sản phẩm
              </span>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  className="min-h-8 rounded-lg border border-[#D4D4D8] px-2.5 text-[11px] font-semibold text-[#3F3F46] hover:bg-[#F4F4F5] sm:min-h-9 sm:px-3 sm:text-xs"
                >
                  Thu gọn
                </button>
                <button
                  type="button"
                  onClick={onCompare}
                  className="min-h-8 rounded-lg bg-[#DC2626] px-2.5 text-[11px] font-semibold text-white hover:bg-[#B91C1C] sm:min-h-9 sm:px-3 sm:text-xs"
                >
                  So sánh
                </button>
                <button
                  type="button"
                  onClick={onClearAll}
                  aria-label="Xóa các sản phẩm đã chọn"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#DC2626] sm:h-9 sm:w-9"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-picker-title"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-2.5 sm:p-6"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="flex max-h-[85dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="border-b border-[#E4E4E7] p-4">
              <h2 id="compare-picker-title" className="sr-only">
                Tìm sản phẩm muốn so sánh
              </h2>
              <label className="flex h-11 items-center gap-2 rounded-lg border border-[#D4D4D8] px-3 focus-within:border-[#DC2626] focus-within:ring-2 focus-within:ring-[#DC2626]/15">
                <Search className="h-4 w-4 shrink-0 text-[#71717A]" aria-hidden="true" />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Tìm sản phẩm muốn so sánh"
                  aria-label="Tìm sản phẩm muốn so sánh"
                  className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#A1A1AA]"
                />
              </label>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-3">
              {availableProducts.length > 0 ? (
                <ul className="divide-y divide-[#F4F4F5]">
                  {availableProducts.map((product) => (
                    <li
                      key={product.id}
                      className="flex items-center gap-3 px-2 py-2.5 hover:bg-[#FAFAFA]"
                    >
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.name}
                        visualKind={product.visualKind}
                        brand={product.brand}
                        accentColor={product.colorHex}
                        compact
                        className="h-12 w-12 shrink-0 rounded-md bg-[#F4F4F5]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-xs font-semibold text-[#27272A] sm:text-sm">
                          {product.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                          <span className="font-mono text-sm font-bold text-[#DC2626]">
                            {formatVND(product.price)}
                          </span>
                          {product.originalPrice && product.originalPrice > product.price && (
                            <span className="font-mono text-[10px] text-[#A1A1AA] line-through">
                              {formatVND(product.originalPrice)}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onAddProduct(product);
                          setPickerOpen(false);
                          setSearchQuery('');
                        }}
                        className="min-h-9 shrink-0 rounded-lg bg-[#FEF2F2] px-3 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#DC2626] hover:text-white"
                      >
                        Chọn
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-12 text-center text-sm text-[#71717A]">
                  Không tìm thấy sản phẩm phù hợp.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
