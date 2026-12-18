/**
 * @file src/components/catalog/MobileCategoryDrawer.tsx
 * @description Bảng danh mục 2 cột (cột danh mục trái pastel + bảng chi tiết hãng, phân khúc giá, nhóm HOT bên phải)
 * hiển thị khi nhấn tab Danh mục trên thanh điều hướng di động.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Search, ShoppingCart, X, Zap } from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import { CATALOG_MAX_PRICE } from '../../hooks/useStoreState';
import { CategoryNode, FilterState, Product } from '../../types/store';
import {
  buildMergedStoreCategories,
  hasCategoryMembership,
} from '../../utils/categoryHierarchy';
import { formatVND, normalizeVietnameseText } from '../../utils/formatters';
import { BrandLogoMark, MEGA_MENU_SHOWCASE_BRANDS } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';
import { SplitPrice } from '../common/SplitPrice';
import { GpaLogoMark } from '../layout/Header';
import { CategoryIcon, resolveSubItemImageUrl } from './CategoryMegaMenu';

interface MobileCategoryDrawerProps {
  open: boolean;
  totalCartItems: number;
  onClose: () => void;
  onGoHome: () => void;
  onOpenCart: () => void;
  onSelectCategory: (categoryId: string, filterOverrides?: Partial<FilterState>) => void;
  onSelectBrand: (brand: string) => void;
  onSelectProduct: (product: Product) => void;
  onSearchSubmit: (query: string) => void;
}

const LEFT_RAIL_TINTS = [
  'bg-[#FFE4E6]',
  'bg-[#FEF3C7]',
  'bg-[#FCE7F3]',
  'bg-[#DCFCE7]',
  'bg-[#EDE9FE]',
  'bg-[#E0F2FE]',
  'bg-[#FFEDD5]',
  'bg-[#F1F5F9]',
  'bg-[#ECFDF5]',
  'bg-[#FEF9C3]',
  'bg-[#E0E7FF]',
  'bg-[#FEE2E2]',
] as const;

const DEFAULT_PRICE_BRACKETS = [
  { label: 'Dưới 1 triệu', min: 0, max: 1000000 },
  { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
  { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
  { label: 'Trên 6 triệu', min: 6000000, max: null },
] as const;

function mapPriceBracketToFilters(min: number, max: number | null): Partial<FilterState> {
  if (min === 0 && max === 1000000) {
    return { priceRange: 'under-1m', minPrice: 0, maxPrice: 1000000 };
  }
  if (min === 1000000 && max === 3000000) {
    return { priceRange: '1m-3m', minPrice: 1000000, maxPrice: 3000000 };
  }
  if (min === 3000000 && max === 6000000) {
    return { priceRange: '3m-6m', minPrice: 3000000, maxPrice: 6000000 };
  }
  if (min === 6000000 && max === null) {
    return { priceRange: 'over-6m', minPrice: 6000000, maxPrice: CATALOG_MAX_PRICE };
  }
  return {
    priceRange: 'custom',
    minPrice: min,
    maxPrice: max ?? CATALOG_MAX_PRICE,
  };
}

export const MobileCategoryDrawer: React.FC<MobileCategoryDrawerProps> = ({
  open,
  totalCartItems,
  onClose,
  onGoHome,
  onOpenCart,
  onSelectCategory,
  onSelectBrand,
  onSelectProduct,
  onSearchSubmit,
}) => {
  const {
    products: liveProducts,
    categories: liveCategories,
    brands: liveBrands,
    settings: liveSettings,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();

  const mergedCategories = useMemo(
    () => buildMergedStoreCategories(liveCategories, liveCatalogLoaded),
    [liveCategories, liveCatalogLoaded]
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [localSearch, setLocalSearch] = useState('');
  const rightPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (!selectedCategoryId || !mergedCategories.some((c) => c.id === selectedCategoryId)) {
      const preferred =
        mergedCategories.find((c) => c.id !== 'mua-sam-theo-thuong-hieu') ?? mergedCategories[0];
      if (preferred) setSelectedCategoryId(preferred.id);
    }
  }, [mergedCategories, open, selectedCategoryId]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (rightPanelRef.current) {
      rightPanelRef.current.scrollTop = 0;
    }
  }, [selectedCategoryId]);

  const activeCategory: CategoryNode | null = useMemo(
    () =>
      mergedCategories.find((c) => c.id === selectedCategoryId) ?? mergedCategories[0] ?? null,
    [mergedCategories, selectedCategoryId]
  );

  const showcaseBrands = useMemo(() => {
    if (liveBrands.length > 0) {
      const featured = liveBrands.filter((b) => b.isFeatured).map((b) => b.name);
      const others = liveBrands.filter((b) => !b.isFeatured).map((b) => b.name);
      return featured.length > 0
        ? [...featured, ...others].slice(0, 12)
        : liveBrands.map((b) => b.name).slice(0, 12);
    }
    return [...MEGA_MENU_SHOWCASE_BRANDS];
  }, [liveBrands]);

  const categoryProducts = useMemo(() => {
    if (!activeCategory) return [];
    if (activeCategory.id === 'mua-sam-theo-thuong-hieu') {
      return liveProducts.slice(0, 6);
    }
    return liveProducts.filter((product) =>
      hasCategoryMembership(product, activeCategory.id, liveCategories)
    );
  }, [activeCategory, liveCategories, liveProducts]);

  const categoryBrands = useMemo(() => {
    if (!activeCategory) return [];
    if (activeCategory.id === 'mua-sam-theo-thuong-hieu') {
      return showcaseBrands;
    }
    const collected = new Set<string>(activeCategory.featuredBrands ?? []);
    for (const product of categoryProducts) {
      if (product.brand) collected.add(product.brand);
      for (const extraBrand of product.brands ?? []) {
        if (extraBrand) collected.add(extraBrand);
      }
    }
    return Array.from(collected).slice(0, 9);
  }, [activeCategory, categoryProducts, showcaseBrands]);

  const categorySubItems = useMemo(() => {
    if (!activeCategory) return [];
    return activeCategory.subGroups.flatMap((group) => group.items);
  }, [activeCategory]);

  const priceBrackets = useMemo(() => {
    if (!activeCategory) return [...DEFAULT_PRICE_BRACKETS];
    return activeCategory.priceBrackets.length > 0
      ? activeCategory.priceBrackets
      : [...DEFAULT_PRICE_BRACKETS];
  }, [activeCategory]);

  const categoryThumbById = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of mergedCategories) {
      const liveCat = liveCategories.find((c) => c.id === cat.id);
      if (liveCat?.imageUrl) {
        map.set(cat.id, liveCat.imageUrl);
        continue;
      }
      const firstSubImg = cat.subGroups.flatMap((g) => g.items).find((i) => i.imageUrl)?.imageUrl;
      if (firstSubImg) {
        map.set(cat.id, firstSubImg);
        continue;
      }
      const matchedProd = liveProducts.find(
        (p) => Boolean(p.imageUrl) && hasCategoryMembership(p, cat.id, liveCategories)
      );
      if (matchedProd?.imageUrl) {
        map.set(cat.id, matchedProd.imageUrl);
      }
    }
    return map;
  }, [liveCategories, liveProducts, mergedCategories]);

  const normalizedSearch = normalizeVietnameseText(localSearch.trim());
  const quickSearchMatches = useMemo(() => {
    if (!normalizedSearch) return null;
    const matchedSubItems: {
      categoryId: string;
      categoryName: string;
      label: string;
      subCategory?: string;
      keyword?: string;
    }[] = [];

    for (const cat of mergedCategories) {
      for (const group of cat.subGroups) {
        for (const item of group.items) {
          if (
            normalizeVietnameseText(`${item.label} ${item.subtitle ?? ''}`).includes(
              normalizedSearch
            )
          ) {
            matchedSubItems.push({
              categoryId: cat.id,
              categoryName: cat.shortName || cat.name,
              label: item.label,
              subCategory: item.subCategory,
              keyword: item.keyword,
            });
          }
        }
      }
    }

    const matchedBrands = showcaseBrands.filter((brand) =>
      normalizeVietnameseText(brand).includes(normalizedSearch)
    );

    const matchedProducts = liveProducts
      .filter((product) =>
        normalizeVietnameseText(
          `${product.name} ${product.brand} ${product.subCategory} ${product.sku}`
        ).includes(normalizedSearch)
      )
      .slice(0, 6);

    return {
      subItems: matchedSubItems.slice(0, 8),
      brands: matchedBrands.slice(0, 6),
      products: matchedProducts,
    };
  }, [liveProducts, mergedCategories, normalizedSearch, showcaseBrands]);

  if (!open || !activeCategory) return null;

  const isBrandCategory = activeCategory.id === 'mua-sam-theo-thuong-hieu';
  const shortHeading = activeCategory.shortName || activeCategory.name;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Danh mục sản phẩm"
      className="fixed inset-x-0 top-0 bottom-[calc(49px+env(safe-area-inset-bottom))] z-[45] flex flex-col bg-[#F4F4F5] md:hidden"
    >
      {/* Thanh trên cùng màu đỏ đồng bộ Header di động */}
      <div className="flex shrink-0 items-center gap-2 bg-[#CC0000] px-2.5 py-2 text-white shadow-sm">
        <button
          type="button"
          onClick={() => {
            onClose();
            onGoHome();
          }}
          aria-label="Về trang chủ GPA Tools"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-white/20"
        >
          <GpaLogoMark variant="onRed" logoSrc={liveSettings?.logoUrl} className="h-7 w-7" />
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!localSearch.trim()) return;
            onClose();
            onSearchSubmit(localSearch.trim());
          }}
          className="flex h-9 min-w-0 flex-1 items-center overflow-hidden rounded-lg bg-white px-2.5 text-[#0A0A0A] shadow-2xs"
        >
          <Search className="h-4 w-4 shrink-0 text-[#71717A]" aria-hidden="true" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Bạn muốn tìm gì..."
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-xs text-[#0A0A0A] placeholder:text-[#71717A] focus:outline-none"
          />
          {localSearch && (
            <button
              type="button"
              onClick={() => setLocalSearch('')}
              aria-label="Xóa từ khóa"
              className="p-1 text-[#71717A] hover:text-[#0A0A0A]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </form>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenCart();
          }}
          aria-label={`Giỏ hàng (${totalCartItems} sản phẩm)`}
          className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
        >
          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
          {totalCartItems > 0 && (
            <span className="absolute -top-0.5 -right-0.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#0A0A0A] px-1 text-[9px] font-bold leading-4 text-white">
              {totalCartItems}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng danh mục"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Bố cục chia 2 cột: Cột danh mục trái + Bảng chi tiết bên phải */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Cột trái: Danh mục chính */}
        <aside
          aria-label="Nhóm danh mục chính"
          className="w-[82px] min-[375px]:w-[92px] shrink-0 overflow-y-auto no-scrollbar border-r border-[#E4E4E7] bg-white"
        >
          <ul className="flex flex-col pb-4">
            {mergedCategories.map((category, index) => {
              const isSelected = category.id === activeCategory.id;
              const tintClass = LEFT_RAIL_TINTS[index % LEFT_RAIL_TINTS.length];
              const thumbUrl = categoryThumbById.get(category.id);

              return (
                <li key={category.id}>
                  <button
                    type="button"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => {
                      setLocalSearch('');
                      setSelectedCategoryId(category.id);
                    }}
                    className={`relative flex w-full flex-col items-center justify-center gap-1 border-b border-white/80 px-1.5 py-2.5 text-center transition-colors ${tintClass} ${
                      isSelected ? 'ring-1 ring-inset ring-[#DC2626]/25' : 'opacity-90 hover:opacity-100'
                    }`}
                  >
                    {isSelected && (
                      <>
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-[#DC2626]"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute top-1/2 right-0 h-2.5 w-2.5 -translate-y-1/2 translate-x-1/2 rotate-45 border-b border-l border-[#E4E4E7] bg-[#F4F4F5]"
                        />
                      </>
                    )}

                    <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-white/85 p-1 shadow-2xs">
                      {category.id === 'mua-sam-theo-thuong-hieu' ? (
                        <GpaLogoMark logoSrc={liveSettings?.logoUrl} className="h-7 w-7" />
                      ) : thumbUrl ? (
                        <ProductImage
                          src={thumbUrl}
                          alt=""
                          visualKind={category.visualKind}
                          surface="white"
                          compact
                          className="h-full w-full"
                        />
                      ) : (
                        <CategoryIcon
                          kind={category.visualKind}
                          categoryId={category.id}
                          className={`h-5 w-5 ${isSelected ? 'text-[#DC2626]' : 'text-[#27272A]'}`}
                        />
                      )}
                    </span>

                    <span
                      className={`line-clamp-2 text-[10.5px] leading-[1.2] ${
                        isSelected ? 'font-bold text-[#DC2626]' : 'font-semibold text-[#18181B]'
                      }`}
                    >
                      {category.shortName || category.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Cột phải: Chi tiết hãng, phân khúc giá, nhóm sản phẩm & sản phẩm HOT */}
        <div
          ref={rightPanelRef}
          className="min-w-0 flex-1 overflow-y-auto bg-[#F4F4F5] p-2.5 pb-6 space-y-2.5"
        >
          {quickSearchMatches ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E4E7]/80 bg-white px-3 py-2.5 shadow-2xs">
                <span className="min-w-0 truncate text-xs font-bold text-[#0A0A0A]">
                  Kết quả cho “{localSearch.trim()}”
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSearchSubmit(localSearch.trim());
                  }}
                  className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[#DC2626]"
                >
                  <span>Tìm tất cả</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {quickSearchMatches.brands.length > 0 && (
                <section className="rounded-xl border border-[#E4E4E7]/80 bg-white p-2.5 shadow-2xs">
                  <h3 className="mb-2 text-xs font-bold text-[#0A0A0A]">Thương hiệu</h3>
                  <div className="grid grid-cols-2 gap-1.5 min-[380px]:grid-cols-3">
                    {quickSearchMatches.brands.map((brand) => (
                      <button
                        key={brand}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectBrand(brand);
                        }}
                        className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2 py-1.5 text-[11px] font-bold text-[#0A0A0A] active:border-[#DC2626] active:bg-[#FEF2F2]"
                      >
                        <BrandLogoMark brand={brand} size="xs" />
                        <span className="truncate">{brand}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {quickSearchMatches.subItems.length > 0 && (
                <section className="rounded-xl border border-[#E4E4E7]/80 bg-white p-2.5 shadow-2xs">
                  <h3 className="mb-2 text-xs font-bold text-[#0A0A0A]">Danh mục phù hợp</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {quickSearchMatches.subItems.map((item) => (
                      <button
                        key={`${item.categoryId}-${item.label}`}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectCategory(item.categoryId, {
                            subCategory: item.subCategory ?? '',
                            searchQuery: item.keyword ?? '',
                          });
                        }}
                        className="rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-[#18181B] active:border-[#DC2626] active:bg-[#FEF2F2]"
                      >
                        <span>{item.label}</span>
                        <span className="ml-1 text-[10px] font-normal text-[#71717A]">
                          ({item.categoryName})
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {quickSearchMatches.products.length > 0 && (
                <section className="rounded-xl border border-[#E4E4E7]/80 bg-white p-2.5 shadow-2xs">
                  <h3 className="mb-2 text-xs font-bold text-[#0A0A0A]">Sản phẩm gợi ý</h3>
                  <div className="space-y-1.5">
                    {quickSearchMatches.products.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(product);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-1.5 text-left active:border-[#DC2626]"
                      >
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md border border-[#E4E4E7] bg-white p-0.5">
                          <ProductImage
                            src={product.imageUrl}
                            alt=""
                            visualKind={product.visualKind}
                            brand={product.brand}
                            surface="white"
                            compact
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-1 text-[11px] font-semibold text-[#0A0A0A]">
                            {product.name}
                          </div>
                          <div className="mt-0.5">
                            <SplitPrice amount={product.price} size="xs" className="text-[#DC2626]" />
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {quickSearchMatches.brands.length === 0 &&
                quickSearchMatches.subItems.length === 0 &&
                quickSearchMatches.products.length === 0 && (
                  <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 text-center text-xs text-[#52525B]">
                    Không tìm thấy kết quả khớp với “{localSearch.trim()}”.
                  </div>
                )}
            </div>
          ) : (
            <>
              {/* 1. Thanh tiêu đề danh mục + Xem tất cả */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E4E7]/80 bg-white px-3 py-2.5 shadow-2xs">
                <h2 className="min-w-0 truncate text-sm font-bold text-[#0A0A0A]">
                  {activeCategory.name}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (isBrandCategory) {
                      onSelectBrand('all');
                    } else {
                      onSelectCategory(activeCategory.id);
                    }
                  }}
                  className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C]"
                >
                  <span>Xem tất cả</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* 2. Hãng thuộc danh mục */}
              {categoryBrands.length > 0 && (
                <section className="rounded-xl border border-[#E4E4E7]/80 bg-white p-2.5 shadow-2xs">
                  <h3 className="mb-2 text-xs font-bold text-[#0A0A0A]">
                    {isBrandCategory ? 'Thương hiệu nổi bật' : `Hãng ${shortHeading}`}
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5 min-[380px]:grid-cols-3">
                    {categoryBrands.map((brand) => (
                      <button
                        key={brand}
                        type="button"
                        onClick={() => {
                          onClose();
                          if (isBrandCategory) {
                            onSelectBrand(brand);
                          } else {
                            onSelectCategory(activeCategory.id, { brand });
                          }
                        }}
                        className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2 py-1.5 text-center transition-colors hover:border-[#DC2626] active:border-[#DC2626] active:bg-[#FEF2F2]"
                      >
                        <BrandLogoMark brand={brand} size="xs" />
                        <span className="truncate text-[11px] font-bold text-[#0A0A0A]">{brand}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* 3. Phân khúc giá */}
              <section className="rounded-xl border border-[#E4E4E7]/80 bg-white p-2.5 shadow-2xs">
                <h3 className="mb-2 text-xs font-bold text-[#0A0A0A]">Phân khúc giá</h3>
                <div className="flex flex-wrap gap-1.5">
                  {priceBrackets.map((bracket) => (
                    <button
                      key={bracket.label}
                      type="button"
                      onClick={() => {
                        onClose();
                        const priceFilter = mapPriceBracketToFilters(bracket.min, bracket.max);
                        onSelectCategory(
                          isBrandCategory ? 'tat-ca-ket-qua' : activeCategory.id,
                          priceFilter
                        );
                      }}
                      className="min-h-[34px] rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#18181B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] active:border-[#DC2626] active:bg-[#FEF2F2]"
                    >
                      {bracket.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* 4. Nhóm danh mục con / HOT */}
              {categorySubItems.length > 0 && (
                <section className="rounded-xl border border-[#E4E4E7]/80 bg-white p-2.5 shadow-2xs">
                  <h3 className="mb-2 inline-flex items-center gap-1 text-xs font-bold text-[#0A0A0A]">
                    <span>{shortHeading} HOT</span>
                    <Zap
                      className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]"
                      aria-hidden="true"
                    />
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {categorySubItems.map((item, idx) => {
                      const isHot = idx < 2;
                      const itemImageUrl = isBrandCategory
                        ? undefined
                        : resolveSubItemImageUrl(
                            activeCategory.id,
                            item,
                            liveProducts,
                            liveCategories
                          );
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            onClose();
                            if (isBrandCategory && item.keyword) {
                              onSelectBrand(item.keyword);
                            } else {
                              onSelectCategory(activeCategory.id, {
                                subCategory: item.subCategory ?? '',
                                searchQuery: item.keyword ?? '',
                              });
                            }
                          }}
                          className="relative flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-left transition-colors hover:border-[#DC2626] active:border-[#DC2626] active:bg-[#FEF2F2]"
                        >
                          {isHot && (
                            <span className="absolute -top-1.5 right-1 rounded bg-[#DC2626] px-1 py-[1px] text-[8.5px] font-extrabold leading-none tracking-wider text-white shadow-2xs">
                              HOT
                            </span>
                          )}
                          {itemImageUrl && (
                            <span className="h-6 w-6 shrink-0 overflow-hidden rounded border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
                              <ProductImage
                                src={itemImageUrl}
                                alt=""
                                visualKind={item.visualKind ?? activeCategory.visualKind}
                                surface="white"
                                compact
                                className="h-full w-full"
                              />
                            </span>
                          )}
                          <span className="text-[11px] font-semibold leading-tight text-[#18181B]">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 5. Sản phẩm tiêu biểu trong danh mục */}
              {categoryProducts.length > 0 && (
                <section className="rounded-xl border border-[#E4E4E7]/80 bg-white p-2.5 shadow-2xs">
                  <h3 className="mb-2 text-xs font-bold text-[#0A0A0A]">Sản phẩm bán chạy</h3>
                  <div className="grid grid-cols-1 gap-1.5">
                    {categoryProducts.slice(0, 4).map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(product);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-1.5 text-left transition-colors active:border-[#DC2626] active:bg-[#FEF2F2]"
                      >
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md border border-[#E4E4E7] bg-white p-0.5">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            visualKind={product.visualKind}
                            brand={product.brand}
                            surface="white"
                            compact
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-2 text-[11px] font-semibold leading-snug text-[#0A0A0A]">
                            {product.name}
                          </div>
                          <div className="mt-0.5">
                            <SplitPrice amount={product.price} size="xs" className="text-[#DC2626]" />
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
