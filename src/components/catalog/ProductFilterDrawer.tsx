/**
 * @file src/components/catalog/ProductFilterDrawer.tsx
 * @description Sydney Tools-inspired right-side multi-criteria filter drawer/column
 * supporting multi-select brands, categories, power sources, technical specs, price range, stock, deals, and rating.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { CATALOG_MAX_PRICE, getPriceBoundsForRange } from '../../hooks/useStoreState';
import type { FilterState, PowerSource } from '../../types/store';
import { formatVND } from '../../utils/formatters';
import {
  type ComputedFilterFacets,
  countActiveFilterCriteria,
  getActiveBrandsList,
  getActivePowerSourcesList,
  getActiveSpecsList,
  getActiveSubCategoriesList,
  POWER_SOURCE_LABELS,
} from '../../utils/productFiltering';
import { BrandLogoMark } from '../common/BrandThumb';

interface ProductFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  filters: FilterState;
  facets: ComputedFilterFacets;
  totalResults: number;
  maxPriceLimit?: number;
  lockBrandFilter?: boolean;
  ignoreSingleSub?: boolean;
  onChangeFilter: (updater: (prev: FilterState) => FilterState) => void;
  onResetFilters: () => void;
}

const MAX_MANUAL_PRICE = 1_000_000_000;

function sanitizeDigits(raw: string): number | null {
  const digits = raw.replace(/\D+/g, '');
  if (!digits) return null;
  const parsed = Math.min(MAX_MANUAL_PRICE, Number.parseInt(digits, 10));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

interface FilterAccordionProps {
  title: string;
  activeCount?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const FilterAccordion: React.FC<FilterAccordionProps> = ({
  title,
  activeCount = 0,
  defaultOpen = true,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-[#E4E4E7]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex min-h-[42px] sm:min-h-[46px] w-full items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 text-left transition-colors hover:bg-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#DC2626] cursor-pointer"
      >
        <span className="flex min-w-0 items-center gap-2 text-xs sm:text-sm font-bold text-[#0A0A0A]">
          <span className="truncate">{title}</span>
          {activeCount > 0 && (
            <span className="font-mono text-xs font-bold text-[#DC2626] tabular-nums">
              ({activeCount})
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#52525B] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      {open && <div className="px-3.5 sm:px-5 pb-3 sm:pb-4 pt-1">{children}</div>}
    </div>
  );
};

export const ProductFilterDrawer: React.FC<ProductFilterDrawerProps> = ({
  isOpen,
  onClose,
  filters,
  facets,
  totalResults,
  maxPriceLimit = CATALOG_MAX_PRICE,
  lockBrandFilter = false,
  ignoreSingleSub = false,
  onChangeFilter,
  onResetFilters,
}) => {
  const effectiveMaxLimit = Math.max(maxPriceLimit, 1_000_000);
  const [brandSearch, setBrandSearch] = useState('');
  const [minPriceText, setMinPriceText] = useState(() =>
    filters.minPrice > 0 ? String(filters.minPrice) : ''
  );
  const [maxPriceText, setMaxPriceText] = useState(() =>
    filters.maxPrice < effectiveMaxLimit ? String(filters.maxPrice) : ''
  );
  const [priceError, setPriceError] = useState<string | null>(null);

  useEffect(() => {
    setMinPriceText(filters.minPrice > 0 ? String(filters.minPrice) : '');
    setMaxPriceText(
      filters.maxPrice < effectiveMaxLimit && filters.maxPrice > 0
        ? String(filters.maxPrice)
        : ''
    );
    setPriceError(null);
  }, [filters.minPrice, filters.maxPrice, effectiveMaxLimit, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  const activeBrands = getActiveBrandsList(filters);
  const activeSubCategories = getActiveSubCategoriesList(filters, ignoreSingleSub);
  const activePowerSources = getActivePowerSourcesList(filters);
  const activeSpecs = getActiveSpecsList(filters);
  const activeCount = countActiveFilterCriteria(filters, {
    ignoreSingleSub,
    ignoreSingleBrand: lockBrandFilter,
    maxPriceLimit: effectiveMaxLimit,
  });

  const filteredBrandOptions = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return facets.brands;
    return facets.brands.filter((b) => b.label.toLowerCase().includes(q));
  }, [brandSearch, facets.brands]);

  const toggleBrand = (brandName: string) => {
    onChangeFilter((prev) => {
      const current = getActiveBrandsList(prev);
      const next = current.includes(brandName)
        ? current.filter((b) => b !== brandName)
        : [...current, brandName];
      return {
        ...prev,
        selectedBrands: next,
        brand: next.length === 1 ? next[0] : 'all',
      };
    });
  };

  const toggleSubCategory = (subName: string) => {
    onChangeFilter((prev) => {
      const current = getActiveSubCategoriesList(prev, ignoreSingleSub);
      const next = current.includes(subName)
        ? current.filter((s) => s !== subName)
        : [...current, subName];
      return {
        ...prev,
        selectedSubCategories: next,
        subCategory: ignoreSingleSub ? prev.subCategory : next.length === 1 ? next[0] : '',
      };
    });
  };

  const togglePowerSource = (ps: PowerSource) => {
    onChangeFilter((prev) => {
      const current = getActivePowerSourcesList(prev);
      const next = current.includes(ps)
        ? current.filter((item) => item !== ps)
        : [...current, ps];
      return {
        ...prev,
        selectedPowerSources: next,
        powerSource: next.length === 1 ? next[0] : 'all',
      };
    });
  };

  const toggleSpec = (token: string) => {
    onChangeFilter((prev) => {
      const current = getActiveSpecsList(prev);
      const next = current.includes(token)
        ? current.filter((item) => item !== token)
        : [...current, token];
      return {
        ...prev,
        selectedSpecs: next,
        specFilter: next.join('|'),
      };
    });
  };

  const applyCustomPrice = () => {
    const parsedMin = sanitizeDigits(minPriceText) ?? 0;
    const parsedMax = sanitizeDigits(maxPriceText) ?? effectiveMaxLimit;
    if (parsedMin > parsedMax) {
      setPriceError('Giá từ không được lớn hơn giá đến.');
      return;
    }
    setPriceError(null);
    const isCleared = parsedMin === 0 && parsedMax >= effectiveMaxLimit;
    onChangeFilter((prev) => ({
      ...prev,
      priceRange: isCleared ? 'all' : 'custom',
      minPrice: parsedMin,
      maxPrice: parsedMax,
    }));
  };

  const selectPricePreset = (preset: FilterState['priceRange']) => {
    setPriceError(null);
    const bounds = getPriceBoundsForRange(preset);
    onChangeFilter((prev) => ({
      ...prev,
      priceRange: preset,
      ...bounds,
    }));
  };

  const activeTags = useMemo(() => {
    const tags: { key: string; label: string; onRemove: () => void }[] = [];

    if (filters.inStockOnly) {
      tags.push({
        key: 'inStock',
        label: 'Còn hàng sẵn',
        onRemove: () => onChangeFilter((prev) => ({ ...prev, inStockOnly: false })),
      });
    }
    if (filters.onSaleOnly) {
      tags.push({
        key: 'onSale',
        label: 'Đang giảm giá',
        onRemove: () => onChangeFilter((prev) => ({ ...prev, onSaleOnly: false })),
      });
    }
    if (!lockBrandFilter) {
      activeBrands.forEach((b) => {
        tags.push({
          key: `brand-${b}`,
          label: b,
          onRemove: () => toggleBrand(b),
        });
      });
    }
    activeSubCategories.forEach((sub) => {
      tags.push({
        key: `sub-${sub}`,
        label: sub,
        onRemove: () => toggleSubCategory(sub),
      });
    });
    activePowerSources.forEach((ps) => {
      tags.push({
        key: `ps-${ps}`,
        label: POWER_SOURCE_LABELS[ps],
        onRemove: () => togglePowerSource(ps),
      });
    });
    activeSpecs.forEach((spec) => {
      tags.push({
        key: `spec-${spec}`,
        label: spec.replace(':', ': '),
        onRemove: () => toggleSpec(spec),
      });
    });
    if (
      filters.priceRange !== 'all' &&
      !(
        filters.priceRange === 'custom' &&
        filters.minPrice <= 0 &&
        filters.maxPrice >= effectiveMaxLimit
      )
    ) {
      tags.push({
        key: 'price',
        label:
          filters.priceRange === 'under-1m'
            ? 'Dưới 1 triệu'
            : filters.priceRange === '1m-3m'
              ? '1 – 3 triệu'
              : filters.priceRange === '3m-6m'
                ? '3 – 6 triệu'
                : filters.priceRange === 'over-6m'
                  ? 'Trên 6 triệu'
                  : `${formatVND(filters.minPrice)} – ${formatVND(filters.maxPrice)}`,
        onRemove: () => selectPricePreset('all'),
      });
    }
    if (filters.minRating && filters.minRating > 0) {
      tags.push({
        key: 'rating',
        label: `Từ ${filters.minRating}★`,
        onRemove: () => onChangeFilter((prev) => ({ ...prev, minRating: undefined })),
      });
    }
    return tags;
  }, [
    activeBrands,
    activePowerSources,
    activeSpecs,
    activeSubCategories,
    effectiveMaxLimit,
    filters.inStockOnly,
    filters.maxPrice,
    filters.minPrice,
    filters.minRating,
    filters.onSaleOnly,
    filters.priceRange,
    lockBrandFilter,
  ]);

  if (!isOpen) return null;

  const priceActive =
    filters.priceRange !== 'all' &&
    !(
      filters.priceRange === 'custom' &&
      filters.minPrice <= 0 &&
      filters.maxPrice >= effectiveMaxLimit
    );

  return (
    <div
      id="gpa-filter-drawer"
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Bảng lọc sản phẩm nhiều tiêu chí"
    >
      {/* Nền mờ đóng bảng lọc khi nhấp */}
      <button
        type="button"
        aria-label="Đóng bảng bộ lọc"
        onClick={onClose}
        className="fixed inset-0 bg-black/45 transition-opacity cursor-pointer"
      />

      {/* Cột bảng lọc bên phải kiểu Sydney Tools */}
      <aside className="relative z-10 flex h-full w-full max-w-[calc(100vw-24px)] sm:max-w-[420px] flex-col border-l border-[#E4E4E7] bg-white shadow-[-16px_0_40px_rgba(10,10,10,0.16)]">
        {/* Header cố định */}
        <div className="flex items-center justify-between gap-2.5 sm:gap-3 border-b border-[#E4E4E7] px-3.5 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0A] text-white">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm sm:text-base font-bold text-[#0A0A0A]">
                Bộ lọc sản phẩm
              </h2>
              <p className="text-[11px] sm:text-xs text-[#52525B] tabular-nums">
                {activeCount > 0 ? `${activeCount} tiêu chí đang chọn · ` : ''}
                {totalResults} sản phẩm phù hợp
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng lọc"
            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#27272A] hover:border-[#0A0A0A] hover:text-[#0A0A0A] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Các tiêu chí đang áp dụng */}
        {activeTags.length > 0 && (
          <div className="border-b border-[#E4E4E7] bg-[#FAFAFA] px-3.5 sm:px-5 py-2.5 sm:py-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#27272A]">Đang lọc theo:</span>
              <button
                type="button"
                onClick={() => {
                  setPriceError(null);
                  onResetFilters();
                }}
                className="text-xs font-semibold text-[#DC2626] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Xóa tất cả
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeTags.map((tag) => (
                <button
                  key={tag.key}
                  type="button"
                  onClick={tag.onRemove}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D8] bg-white px-2.5 py-1 text-xs font-semibold text-[#0A0A0A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                >
                  <span className="max-w-[180px] truncate">{tag.label}</span>
                  <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Nội dung các nhóm tiêu chí cuộn dọc */}
        <div className="flex-1 overflow-y-auto">
          {/* 1. Tình trạng hàng & Khuyến mãi */}
          <FilterAccordion
            title="Tình trạng & Ưu đãi"
            activeCount={(filters.inStockOnly ? 1 : 0) + (filters.onSaleOnly ? 1 : 0)}
            defaultOpen
          >
            <div className="space-y-2">
              <label className="flex min-h-[38px] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-[#F4F4F5]">
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(filters.inStockOnly)}
                    onChange={(e) =>
                      onChangeFilter((prev) => ({ ...prev, inStockOnly: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-[#D4D4D8] accent-[#DC2626]"
                  />
                  <span className="text-sm font-medium text-[#18181B]">Chỉ lấy hàng có sẵn</span>
                </span>
                <span className="font-mono text-xs text-[#71717A] tabular-nums">
                  ({facets.inStockCount})
                </span>
              </label>

              <label className="flex min-h-[38px] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-[#F4F4F5]">
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(filters.onSaleOnly)}
                    onChange={(e) =>
                      onChangeFilter((prev) => ({ ...prev, onSaleOnly: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-[#D4D4D8] accent-[#DC2626]"
                  />
                  <span className="text-sm font-medium text-[#18181B]">
                    Đang giảm giá / Khuyến mãi
                  </span>
                </span>
                <span className="font-mono text-xs text-[#71717A] tabular-nums">
                  ({facets.onSaleCount})
                </span>
              </label>
            </div>
          </FilterAccordion>

          {/* 2. Danh mục con */}
          {facets.subCategories.length > 1 && (
            <FilterAccordion
              title="Danh mục sản phẩm"
              activeCount={activeSubCategories.length}
              defaultOpen
            >
              <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                {facets.subCategories.map((sub) => {
                  const checked = activeSubCategories.includes(sub.value);
                  return (
                    <label
                      key={sub.value}
                      className="flex min-h-[36px] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-[#F4F4F5]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSubCategory(sub.value)}
                          className="h-4 w-4 shrink-0 rounded border-[#D4D4D8] accent-[#DC2626]"
                        />
                        <span
                          className={`truncate text-sm ${
                            checked ? 'font-semibold text-[#DC2626]' : 'font-medium text-[#18181B]'
                          }`}
                        >
                          {sub.label}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-[#71717A] tabular-nums">
                        ({sub.count})
                      </span>
                    </label>
                  );
                })}
              </div>
            </FilterAccordion>
          )}

          {/* 3. Thương hiệu */}
          {!lockBrandFilter && facets.brands.length > 0 && (
            <FilterAccordion
              title="Thương hiệu"
              activeCount={activeBrands.length}
              defaultOpen
            >
              {facets.brands.length > 6 && (
                <div className="relative mb-2.5">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={brandSearch}
                    onChange={(e) => setBrandSearch(e.target.value)}
                    placeholder="Tìm nhanh thương hiệu..."
                    aria-label="Tìm nhanh thương hiệu"
                    className="h-9 w-full rounded-lg border border-[#D4D4D8] bg-[#FAFAFA] pl-8 pr-3 text-xs text-[#0A0A0A] focus:border-[#DC2626] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
                {filteredBrandOptions.map((b) => {
                  const checked = activeBrands.includes(b.value);
                  return (
                    <label
                      key={b.value}
                      className="flex min-h-[38px] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-[#F4F4F5]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleBrand(b.value)}
                          className="h-4 w-4 shrink-0 rounded border-[#D4D4D8] accent-[#DC2626]"
                        />
                        <BrandLogoMark brand={b.value} size="xs" />
                        <span
                          className={`truncate text-sm ${
                            checked ? 'font-semibold text-[#DC2626]' : 'font-medium text-[#18181B]'
                          }`}
                        >
                          {b.label}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-[#71717A] tabular-nums">
                        ({b.count})
                      </span>
                    </label>
                  );
                })}
                {filteredBrandOptions.length === 0 && (
                  <p className="py-2 text-xs text-[#71717A]">Không tìm thấy thương hiệu phù hợp.</p>
                )}
              </div>
            </FilterAccordion>
          )}

          {/* 4. Nguồn năng lượng */}
          {facets.powerSources.length > 1 && (
            <FilterAccordion
              title="Nguồn năng lượng"
              activeCount={activePowerSources.length}
              defaultOpen
            >
              <div className="space-y-1">
                {facets.powerSources.map((ps) => {
                  const val = ps.value as PowerSource;
                  const checked = activePowerSources.includes(val);
                  return (
                    <label
                      key={ps.value}
                      className="flex min-h-[36px] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-[#F4F4F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePowerSource(val)}
                          className="h-4 w-4 rounded border-[#D4D4D8] accent-[#DC2626]"
                        />
                        <span
                          className={`text-sm ${
                            checked ? 'font-semibold text-[#DC2626]' : 'font-medium text-[#18181B]'
                          }`}
                        >
                          {ps.label}
                        </span>
                      </span>
                      <span className="font-mono text-xs text-[#71717A] tabular-nums">
                        ({ps.count})
                      </span>
                    </label>
                  );
                })}
              </div>
            </FilterAccordion>
          )}

          {/* 5. Khoảng giá */}
          <FilterAccordion title="Khoảng giá" activeCount={priceActive ? 1 : 0} defaultOpen>
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Tất cả mức giá' },
                    { id: 'under-1m', label: 'Dưới 1.000.000₫' },
                    { id: '1m-3m', label: 'Từ 1.000.000₫ – 3.000.000₫' },
                    { id: '3m-6m', label: 'Từ 3.000.000₫ – 6.000.000₫' },
                    { id: 'over-6m', label: 'Trên 6.000.000₫' },
                  ] as const
                ).map((opt) => {
                  const selected = filters.priceRange === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => selectPricePreset(opt.id)}
                      className={`flex min-h-[38px] items-center justify-between rounded-lg border px-3 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                          : 'border-[#E4E4E7] bg-white text-[#27272A] hover:border-[#0A0A0A]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="mb-2 text-xs font-semibold text-[#27272A]">
                  Hoặc nhập khoảng giá (₫):
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="drawer-min-price" className="sr-only">
                      Giá tối thiểu
                    </label>
                    <input
                      id="drawer-min-price"
                      type="text"
                      inputMode="numeric"
                      value={minPriceText}
                      onChange={(e) => {
                        const val = sanitizeDigits(e.target.value);
                        setMinPriceText(val === null ? '' : String(val));
                        setPriceError(null);
                      }}
                      placeholder="Từ (₫)"
                      className="h-9 w-full rounded-md border border-[#D4D4D8] bg-white px-2.5 font-mono text-xs font-semibold text-[#0A0A0A] placeholder:font-sans placeholder:font-normal focus:border-[#DC2626] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="drawer-max-price" className="sr-only">
                      Giá tối đa
                    </label>
                    <input
                      id="drawer-max-price"
                      type="text"
                      inputMode="numeric"
                      value={maxPriceText}
                      onChange={(e) => {
                        const val = sanitizeDigits(e.target.value);
                        setMaxPriceText(val === null ? '' : String(val));
                        setPriceError(null);
                      }}
                      placeholder="Đến (₫)"
                      className="h-9 w-full rounded-md border border-[#D4D4D8] bg-white px-2.5 font-mono text-xs font-semibold text-[#0A0A0A] placeholder:font-sans placeholder:font-normal focus:border-[#DC2626] focus:outline-none"
                    />
                  </div>
                </div>
                {priceError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#DC2626]">
                    {priceError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={applyCustomPrice}
                  className="mt-2.5 min-h-[36px] w-full rounded-md bg-[#0A0A0A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#DC2626] transition-colors cursor-pointer"
                >
                  Áp dụng khoảng giá
                </button>
              </div>
            </div>
          </FilterAccordion>

          {/* 6. Thông số kỹ thuật động */}
          {facets.specGroups.map((group) => {
            const groupActiveCount = activeSpecs.filter((tok) =>
              tok.startsWith(`${group.label}:`)
            ).length;
            return (
              <FilterAccordion
                key={group.label}
                title={group.label}
                activeCount={groupActiveCount}
                defaultOpen={false}
              >
                <div className="space-y-1">
                  {group.values.map((item) => {
                    const token = `${group.label}:${item.value}`;
                    const checked = activeSpecs.includes(token);
                    return (
                      <label
                        key={token}
                        className="flex min-h-[36px] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-[#F4F4F5]"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSpec(token)}
                            className="h-4 w-4 shrink-0 rounded border-[#D4D4D8] accent-[#DC2626]"
                          />
                          <span
                            className={`truncate text-sm ${
                              checked ? 'font-semibold text-[#DC2626]' : 'font-medium text-[#18181B]'
                            }`}
                          >
                            {item.value}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs text-[#71717A] tabular-nums">
                          ({item.count})
                        </span>
                      </label>
                    );
                  })}
                </div>
              </FilterAccordion>
            );
          })}

          {/* 7. Đánh giá khách hàng */}
          <FilterAccordion
            title="Đánh giá khách hàng"
            activeCount={filters.minRating && filters.minRating > 0 ? 1 : 0}
            defaultOpen={false}
          >
            <div className="space-y-1.5">
              {[
                { value: 0, label: 'Tất cả đánh giá', count: null },
                { value: 4.5, label: 'Từ 4.5 sao trở lên', count: facets.rating45Count },
                { value: 4.0, label: 'Từ 4.0 sao trở lên', count: facets.rating40Count },
              ].map((opt) => {
                const selected = (filters.minRating ?? 0) === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onChangeFilter((prev) => ({
                        ...prev,
                        minRating: opt.value > 0 ? opt.value : undefined,
                      }))
                    }
                    className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                        : 'border-[#E4E4E7] bg-white text-[#27272A] hover:border-[#0A0A0A]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {opt.value > 0 && (
                        <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                      )}
                      <span>{opt.label}</span>
                    </span>
                    {opt.count !== null && (
                      <span className="font-mono text-xs text-[#71717A] tabular-nums">
                        ({opt.count})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </FilterAccordion>
        </div>

        {/* Footer cố định */}
        <div className="flex items-center gap-2 sm:gap-3 border-t border-[#E4E4E7] bg-white px-3.5 py-3 sm:px-5 sm:py-3.5">
          <button
            type="button"
            onClick={() => {
              setPriceError(null);
              onResetFilters();
            }}
            className="inline-flex min-h-[40px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-[#27272A] hover:bg-[#F4F4F5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <span>Xóa lọc</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] sm:min-h-[44px] flex-1 items-center justify-center rounded-lg bg-[#0A0A0A] px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#DC2626] transition-colors whitespace-nowrap tabular-nums cursor-pointer"
          >
            Xem {totalResults} sản phẩm
          </button>
        </div>
      </aside>
    </div>
  );
};
