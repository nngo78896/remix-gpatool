/**
 * @file src/components/catalog/CategoryMegaMenu.tsx
 * @description Cột danh mục 12 nhóm ngành hàng chuẩn + Mega-Menu trực quan:
 * - Rê chuột vào "Mua sắm theo thương hiệu": hiển thị lưới ảnh logo thương hiệu nổi bật theo mẫu Brand Card.
 * - Rê chuột vào "Máy hàn & Phụ kiện": hiển thị 6 mục chính (Máy hàn que, Máy hàn TIG, Máy hàn MIG, Máy cắt Plasma, Phụ kiện máy hàn, Dây hàn) kèm ảnh thumbnail sản phẩm đại diện.
 * - Các danh mục khác: hiển thị trực tiếp các nhóm sản phẩm con toàn chiều rộng (đã bỏ cột Thương hiệu nổi bật và Chọn theo mức giá).
 * [FE-10] Purpose: Displays the category tree, subcategories, brand logo cards, and related products.
 * Related: HeroShowcase.tsx, data/categories.ts, data/products.ts, BrandThumb.tsx.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Disc,
  Droplets,
  Flame,
  Gauge,
  Hammer,
  HardHat,
  Layers,
  Ruler,
  Store,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { PublicCategoryNode, useLiveCatalog } from '../../data/liveCatalog';
import { CategoryNode, FilterState, Product, VisualKind } from '../../types/store';
import {
  buildMergedStoreCategories,
  hasCategoryMembership,
} from '../../utils/categoryHierarchy';
import { formatVND, normalizeVietnameseText } from '../../utils/formatters';
import { getCategoryUrl, getProductUrl } from '../../utils/seoUrls';
import { BrandLogoMark, MEGA_MENU_SHOWCASE_BRANDS } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';
import { SplitPrice } from '../common/SplitPrice';

interface CategoryMegaMenuProps {
  activeCategoryId: string;
  onSelectFilter: (partial: Partial<FilterState>) => void;
  onSelectProduct: (product: Product) => void;
  onSelectBrand: (brand: string) => void;
  suppressHoverUntilExit: boolean;
  onHoverSuppressionEnd: () => void;
  desktopOnly?: boolean;
}

/** Ánh xạ icon đặc trưng cho từng trong 12 nhóm danh mục & menu con */
export function CategoryIcon({
  kind,
  categoryId,
  className = 'h-4 w-4',
}: {
  kind: VisualKind;
  categoryId?: string;
  className?: string;
}) {
  if (categoryId === 'mua-sam-theo-thuong-hieu' || kind === 'brand') {
    return <Store className={className} aria-hidden="true" />;
  }
  if (categoryId === 'dung-cu-dung-dien') {
    return <Zap className={className} aria-hidden="true" />;
  }
  if (categoryId === 'may-can-bang-laser') {
    return <Crosshair className={className} aria-hidden="true" />;
  }
  switch (kind) {
    case 'drill':
      return <Hammer className={className} aria-hidden="true" />;
    case 'grinder':
      return <Disc className={className} aria-hidden="true" />;
    case 'saw':
      return <Disc className={className} aria-hidden="true" />;
    case 'laser':
      return <Ruler className={className} aria-hidden="true" />;
    case 'washer':
      return <Droplets className={className} aria-hidden="true" />;
    case 'compressor':
      return <Wind className={className} aria-hidden="true" />;
    case 'handtools':
      return <Wrench className={className} aria-hidden="true" />;
    case 'welder':
      return <Flame className={className} aria-hidden="true" />;
    case 'generator':
      return <Gauge className={className} aria-hidden="true" />;
    case 'ladder':
      return <Layers className={className} aria-hidden="true" />;
    case 'safety':
      return <HardHat className={className} aria-hidden="true" />;
    default:
      return <BatteryCharging className={className} aria-hidden="true" />;
  }
}

/** Tìm ảnh đại diện cho mục con nếu cấu hình chưa gắn ảnh trực tiếp */
export function resolveSubItemImageUrl(
  categoryId: string,
  item: CategoryNode['subGroups'][number]['items'][number],
  products: Product[],
  categories: PublicCategoryNode[]
): string | undefined {
  if (item.imageUrl) return item.imageUrl;
  const matchedProduct = products.find((product) => {
    if (!hasCategoryMembership(product, categoryId, categories) || !product.imageUrl) return false;
    if (
      item.subCategory &&
      (normalizeVietnameseText(product.subCategory) === normalizeVietnameseText(item.subCategory) ||
        (product.subCategories ?? []).some(
          (sub) => normalizeVietnameseText(sub) === normalizeVietnameseText(item.subCategory!)
        ))
    ) {
      return true;
    }
    if (item.keyword) {
      const kw = normalizeVietnameseText(item.keyword);
      const hay = normalizeVietnameseText(`${product.name} ${product.subCategory}`);
      if (hay.includes(kw)) return true;
    }
    return false;
  });
  if (matchedProduct?.imageUrl) return matchedProduct.imageUrl;

  const sameKindProduct = products.find(
    (product) =>
      hasCategoryMembership(product, categoryId, categories) &&
      Boolean(product.imageUrl) &&
      (!item.visualKind || product.visualKind === item.visualKind)
  );
  return sameKindProduct?.imageUrl;
}

export const CategoryMegaMenu: React.FC<CategoryMegaMenuProps> = ({
  activeCategoryId,
  onSelectFilter,
  onSelectProduct,
  onSelectBrand,
  suppressHoverUntilExit,
  onHoverSuppressionEnd,
  desktopOnly = false,
}) => {
  const {
    products: liveProducts,
    categories: liveCategories,
    brands: liveBrands,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();
  const [hoveredCategory, setHoveredCategory] = useState<CategoryNode | null>(null);
  const [pinnedCategory, setPinnedCategory] = useState<CategoryNode | null>(null);
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);
  const [hoverSuppressed, setHoverSuppressed] = useState(suppressHoverUntilExit);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const mergedCategories = useMemo(
    () => buildMergedStoreCategories(liveCategories, liveCatalogLoaded),
    [liveCategories, liveCatalogLoaded]
  );

  const showcaseBrands = useMemo(() => {
    if (liveBrands.length > 0) {
      const featured = liveBrands.filter((b) => b.isFeatured).map((b) => b.name);
      const others = liveBrands.filter((b) => !b.isFeatured).map((b) => b.name);
      return featured.length > 0 ? [...featured, ...others].slice(0, 16) : liveBrands.map((b) => b.name);
    }
    return [...MEGA_MENU_SHOWCASE_BRANDS];
  }, [liveBrands]);

  useEffect(() => {
    if (suppressHoverUntilExit) setHoverSuppressed(true);
  }, [suppressHoverUntilExit]);

  useEffect(
    () => () => {
      if (hoverCloseTimerRef.current !== null) {
        window.clearTimeout(hoverCloseTimerRef.current);
      }
    },
    []
  );

  const cancelHoverClose = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const scheduleHoverClose = () => {
    cancelHoverClose();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setHoveredCategory(null);
      setPinnedCategory(null);
      if (hoverSuppressed) {
        setHoverSuppressed(false);
        onHoverSuppressionEnd();
      }
      hoverCloseTimerRef.current = null;
    }, 350);
  };

  const visiblePanelCategory = useMemo(() => {
    const target = pinnedCategory ?? hoveredCategory;
    if (!target) return null;
    return mergedCategories.find((c) => c.id === target.id) ?? target;
  }, [hoveredCategory, mergedCategories, pinnedCategory]);

  const handleAction = (partial: Partial<FilterState>) => {
    setHoveredCategory(null);
    setPinnedCategory(null);
    setMobileExpandedId(null);
    onSelectFilter(partial);
  };

  const handlePickProduct = (product: Product) => {
    setHoveredCategory(null);
    setPinnedCategory(null);
    setMobileExpandedId(null);
    onSelectProduct(product);
  };

  const handlePickBrand = (brand: string) => {
    setHoveredCategory(null);
    setPinnedCategory(null);
    setMobileExpandedId(null);
    onSelectBrand(brand);
  };

  const mobileActiveCategory = mergedCategories.find((c) => c.id === mobileExpandedId) ?? null;

  const relatedProducts = useMemo(() => {
    if (!visiblePanelCategory || visiblePanelCategory.id === 'mua-sam-theo-thuong-hieu') return [];
    return liveProducts
      .filter((product) =>
        hasCategoryMembership(product, visiblePanelCategory.id, liveCategories)
      )
      .slice(0, 3);
  }, [liveCategories, liveProducts, visiblePanelCategory]);

  const mobileRelatedProducts = useMemo(() => {
    if (!mobileActiveCategory || mobileActiveCategory.id === 'mua-sam-theo-thuong-hieu') return [];
    return liveProducts
      .filter((product) =>
        hasCategoryMembership(product, mobileActiveCategory.id, liveCategories)
      )
      .slice(0, 3);
  }, [liveCategories, liveProducts, mobileActiveCategory]);

  const desktopMenuItems = useMemo(() => {
    if (!visiblePanelCategory || visiblePanelCategory.id === 'mua-sam-theo-thuong-hieu') return [];
    return visiblePanelCategory.subGroups.flatMap((group) => group.items);
  }, [visiblePanelCategory]);

  const mobileMenuItems = useMemo(() => {
    if (!mobileActiveCategory || mobileActiveCategory.id === 'mua-sam-theo-thuong-hieu') return [];
    return mobileActiveCategory.subGroups.flatMap((group) => group.items);
  }, [mobileActiveCategory]);

  return (
    <div
      id="danh-muc"
      className="relative h-full"
      onMouseEnter={cancelHoverClose}
      onMouseLeave={scheduleHoverClose}
    >
      {/* Phiên bản Desktop: Cột danh mục bên trái */}
      <div className="hidden h-full flex-col rounded-xl border border-[#E4E4E7] bg-white shadow-xs lg:flex">
        <div className="border-b border-[#E4E4E7] px-3.5 py-2.5">
          <span className="text-[13px] font-extrabold uppercase tracking-wide text-[#DC2626]">
            Danh mục sản phẩm
          </span>
        </div>
        <ul className="flex flex-1 flex-col p-1.5" role="menu" aria-label="Danh mục sản phẩm">
          {mergedCategories.map((category) => {
            const isHovered = visiblePanelCategory?.id === category.id;
            const isSelected = activeCategoryId === category.id;
            return (
              <li
                key={category.id}
                className="flex-1"
                onMouseEnter={() => {
                  cancelHoverClose();
                  if (hoverSuppressed) return;
                  if (!pinnedCategory) {
                    setHoveredCategory(category);
                  } else {
                    setPinnedCategory(category);
                  }
                }}
                role="none"
              >
                <button
                  type="button"
                  role="menuitem"
                  aria-expanded={isHovered}
                  onFocus={() => {
                    cancelHoverClose();
                    if (!hoverSuppressed) setHoveredCategory(category);
                  }}
                  onClick={() => {
                    if (category.id === 'mua-sam-theo-thuong-hieu') {
                      handlePickBrand('all');
                      return;
                    }
                    handleAction({ categoryId: category.id });
                  }}
                  className={`flex h-full w-full min-h-[32px] items-center justify-between gap-2 rounded-lg px-2.5 py-1 text-left text-[13px] font-medium transition-colors cursor-pointer ${
                    isHovered || isSelected
                      ? 'bg-[#FEF2F2] text-[#DC2626]'
                      : 'text-[#171717] hover:bg-[#FEF2F2] hover:text-[#DC2626]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <CategoryIcon
                      kind={category.visualKind}
                      categoryId={category.id}
                      className={`h-4 w-4 shrink-0 ${
                        isHovered || isSelected ? 'text-[#DC2626]' : 'text-[#52525B]'
                      }`}
                    />
                    <span className="truncate">{category.name}</span>
                  </span>
                  <ChevronRight
                    className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                      isHovered ? 'translate-x-0.5 text-[#DC2626]' : 'text-[#A1A1AA]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Bảng Mega-Menu xổ ngang trên Desktop */}
      {visiblePanelCategory && (
        <div
          role="region"
          aria-label={`Chi tiết danh mục ${visiblePanelCategory.name}`}
          className="absolute inset-y-0 left-full z-30 hidden pl-3 transition-opacity duration-200 lg:block"
          onMouseEnter={cancelHoverClose}
          onMouseLeave={scheduleHoverClose}
        >
          <div className="h-full w-[700px] overflow-y-auto rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-2xl xl:w-[960px] xl:p-6">
            {/* Tiêu đề danh mục + Nút Xem tất cả & Đóng */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E4E4E7] pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <CategoryIcon
                    kind={visiblePanelCategory.visualKind}
                    categoryId={visiblePanelCategory.id}
                    className="h-5 w-5 text-[#DC2626]"
                  />
                  <h3 className="text-lg font-bold text-[#0A0A0A]">
                    {visiblePanelCategory.name}
                  </h3>
                </div>
                <p className="mt-0.5 text-sm text-[#52525B]">{visiblePanelCategory.description}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={
                    visiblePanelCategory.id === 'mua-sam-theo-thuong-hieu'
                      ? '/mua-sam-theo-thuong-hieu'
                      : getCategoryUrl(visiblePanelCategory.slug ?? visiblePanelCategory.id)
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    if (visiblePanelCategory.id === 'mua-sam-theo-thuong-hieu') {
                      handlePickBrand('all');
                    } else {
                      handleAction({ categoryId: visiblePanelCategory.id });
                    }
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
                >
                  <span>
                    {visiblePanelCategory.id === 'mua-sam-theo-thuong-hieu'
                      ? 'Xem tất cả thương hiệu'
                      : 'Xem tất cả sản phẩm'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                {pinnedCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setPinnedCategory(null);
                      setHoveredCategory(null);
                    }}
                    aria-label="Đóng bảng danh mục"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#27272A] hover:bg-[#F4F4F5] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Thân bảng Mega-Menu theo từng loại danh mục */}
            {visiblePanelCategory.id === 'mua-sam-theo-thuong-hieu' ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                    Thương hiệu chính hãng tại GPA Tools
                  </h4>
                  <span className="text-xs font-medium text-[#71717A]">
                    {showcaseBrands.length} thương hiệu nổi bật
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 xl:grid-cols-4">
                  {showcaseBrands.map((brand) => {
                    const liveBrand = liveBrands.find(
                      (b) => normalizeVietnameseText(b.name) === normalizeVietnameseText(brand)
                    );
                    return (
                      <a
                        key={brand}
                        href={`/mua-sam-theo-thuong-hieu/${encodeURIComponent(
                          normalizeVietnameseText(brand).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
                        )}`}
                        onClick={(e) => {
                          e.preventDefault();
                          handlePickBrand(brand);
                        }}
                        className="group relative flex items-center gap-2.5 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-3 py-2.5 text-left opacity-55 grayscale-[38%] transition-all duration-200 ease-out hover:z-10 hover:-translate-y-1.5 hover:scale-[1.03] hover:border-[#DC2626] hover:bg-white hover:opacity-100 hover:grayscale-0 hover:brightness-105 hover:shadow-[0_0_18px_rgba(220,38,38,0.32),0_10px_22px_-6px_rgba(0,0,0,0.18)] cursor-pointer"
                      >
                        <BrandLogoMark brand={brand} size="sm" />
                        <div className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-[#0A0A0A] group-hover:text-[#DC2626]">
                            {brand}
                          </span>
                          {liveBrand?.origin && (
                            <span className="block truncate text-[11px] text-[#71717A]">
                              {liveBrand.origin}
                            </span>
                          )}
                        </div>
                        <ChevronRight
                          className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#DC2626]"
                          aria-hidden="true"
                        />
                      </a>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                  Nhóm sản phẩm {visiblePanelCategory.name}
                </h4>
                {desktopMenuItems.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] p-4 text-sm text-[#52525B]">
                    Bấm &ldquo;Xem tất cả sản phẩm&rdquo; để duyệt các thiết bị thuộc danh mục {visiblePanelCategory.name}.
                  </p>
                ) : (
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                  {desktopMenuItems.map((item) => {
                    const thumbSrc = resolveSubItemImageUrl(
                      visiblePanelCategory.id,
                      item,
                      liveProducts,
                      liveCategories
                    );
                    return (
                      <a
                        key={item.label}
                        href={getCategoryUrl(visiblePanelCategory.slug ?? visiblePanelCategory.id, item.subCategory)}
                        onClick={(e) => {
                          e.preventDefault();
                          handleAction({
                            categoryId: visiblePanelCategory.id,
                            subCategory: item.subCategory ?? '',
                            searchQuery: item.keyword ?? '',
                          });
                        }}
                        className="group relative flex items-center gap-3 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-2.5 text-left opacity-55 grayscale-[38%] transition-all duration-200 ease-out hover:z-10 hover:-translate-y-1.5 hover:scale-[1.03] hover:border-[#DC2626] hover:bg-white hover:opacity-100 hover:grayscale-0 hover:brightness-105 hover:shadow-[0_0_18px_rgba(220,38,38,0.32),0_10px_22px_-6px_rgba(0,0,0,0.18)] cursor-pointer"
                      >
                        <div className="h-16 w-16 shrink-0 overflow-hidden bg-transparent p-0.5">
                          <ProductImage
                            src={thumbSrc}
                            alt={item.label}
                            visualKind={item.visualKind ?? visiblePanelCategory.visualKind}
                            surface="transparent"
                            compact
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-[#0A0A0A] group-hover:text-[#DC2626]">
                            {item.label}
                          </span>
                          {item.subtitle && (
                            <span className="mt-0.5 line-clamp-2 block text-xs text-[#52525B]">
                              {item.subtitle}
                            </span>
                          )}
                        </div>
                      </a>
                    );
                  })}
                </div>
                )}
              </div>
            )}

            {visiblePanelCategory.id !== 'mua-sam-theo-thuong-hieu' &&
              relatedProducts.length > 0 && (
                <div className="mt-5 border-t border-[#E4E4E7] pt-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                      Sản phẩm liên quan trong nhóm {visiblePanelCategory.shortName}
                    </h4>
                    <a
                      href={getCategoryUrl(visiblePanelCategory.slug ?? visiblePanelCategory.id)}
                      onClick={(event) => {
                        event.preventDefault();
                        handleAction({ categoryId: visiblePanelCategory.id });
                      }}
                      className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                    >
                      Xem tất cả →
                    </a>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {relatedProducts.map((product) => (
                      <a
                        key={product.id}
                        href={getProductUrl(product)}
                        onClick={(event) => {
                          event.preventDefault();
                          handlePickProduct(product);
                        }}
                        className="group relative flex items-center gap-3 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-2.5 text-left opacity-55 grayscale-[38%] transition-all duration-200 ease-out hover:z-10 hover:-translate-y-1.5 hover:scale-[1.03] hover:border-[#DC2626] hover:bg-white hover:opacity-100 hover:grayscale-0 hover:brightness-105 hover:shadow-[0_0_18px_rgba(220,38,38,0.32),0_10px_22px_-6px_rgba(0,0,0,0.18)] cursor-pointer"
                      >
                        <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-white">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            visualKind={product.visualKind}
                            brand={product.brand}
                            surface="white"
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold uppercase text-[#52525B]">
                            {product.brand}
                          </div>
                          <div className="line-clamp-2 text-xs font-semibold leading-snug text-[#0A0A0A] group-hover:text-[#DC2626]">
                            {product.name}
                          </div>
                          <div className="mt-1">
                            <SplitPrice amount={product.price} size="xs" className="text-[#DC2626]" />
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
          </div>
        </div>
      )}

      {/* Phiên bản Mobile & Tablet (< lg) */}
      {!desktopOnly && (
      <div className="space-y-2 lg:hidden">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => handleAction({ categoryId: 'all' })}
            className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
              activeCategoryId === 'all' && !mobileExpandedId
                ? 'border-[#DC2626] bg-[#DC2626] text-white'
                : 'border-[#E4E4E7] bg-white text-[#0A0A0A]'
            }`}
          >
            Tất cả
          </button>
          {mergedCategories.map((category) => {
            const isActive = activeCategoryId === category.id || mobileExpandedId === category.id;
            return (
              <button
                key={category.id}
                type="button"
                aria-expanded={mobileExpandedId === category.id}
                onClick={() =>
                  setMobileExpandedId((prev) => (prev === category.id ? null : category.id))
                }
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-[#E4E4E7] bg-white text-[#0A0A0A]'
                }`}
              >
                <CategoryIcon
                  kind={category.visualKind}
                  categoryId={category.id}
                  className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"
                />
                <span>{category.shortName}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    mobileExpandedId === category.id ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        {/* Bảng con trực quan cho Mobile/Tablet */}
        {mobileActiveCategory && (
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-3 sm:p-4 shadow-sm space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-2.5 sm:pb-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-[#0A0A0A]">{mobileActiveCategory.name}</h3>
                <p className="text-[11px] sm:text-xs text-[#52525B]">{mobileActiveCategory.description}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (mobileActiveCategory.id === 'mua-sam-theo-thuong-hieu') {
                    handlePickBrand('all');
                  } else {
                    handleAction({ categoryId: mobileActiveCategory.id });
                  }
                }}
                className="min-h-[36px] sm:min-h-[40px] rounded-lg bg-[#DC2626] px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                {mobileActiveCategory.id === 'mua-sam-theo-thuong-hieu'
                  ? 'Xem tất cả thương hiệu'
                  : 'Xem tất cả'}
              </button>
            </div>

            {mobileActiveCategory.id === 'mua-sam-theo-thuong-hieu' ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
                {showcaseBrands.map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => handlePickBrand(brand)}
                    className="flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2 text-left transition-colors hover:border-[#DC2626] hover:bg-[#FEF2F2]"
                  >
                    <BrandLogoMark brand={brand} size="sm" />
                    <span className="truncate text-xs font-bold text-[#0A0A0A]">{brand}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
                {mobileMenuItems.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() =>
                      handleAction({
                        categoryId: mobileActiveCategory.id,
                        subCategory: item.subCategory ?? '',
                        searchQuery: item.keyword ?? '',
                      })
                    }
                    className="flex items-center gap-2.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2 text-left"
                  >
                    <div className="h-11 w-11 sm:h-14 sm:w-14 shrink-0 overflow-hidden bg-transparent p-0.5">
                      <ProductImage
                        src={resolveSubItemImageUrl(
                          mobileActiveCategory.id,
                          item,
                          liveProducts,
                          liveCategories
                        )}
                        alt={item.label}
                        visualKind={item.visualKind ?? mobileActiveCategory.visualKind}
                        surface="transparent"
                        compact
                        className="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-bold text-[#0A0A0A]">{item.label}</div>
                      {item.subtitle && (
                        <div className="mt-0.5 text-[11px] sm:text-xs text-[#52525B]">{item.subtitle}</div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {mobileActiveCategory.id !== 'mua-sam-theo-thuong-hieu' &&
              mobileRelatedProducts.length > 0 && (
                <div className="space-y-2 border-t border-[#E4E4E7] pt-3">
                  <div className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                    Sản phẩm liên quan
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {mobileRelatedProducts.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handlePickProduct(product)}
                        className="flex items-center gap-2.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2 text-left"
                      >
                        <div className="h-12 w-14 sm:h-14 sm:w-18 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-white">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            visualKind={product.visualKind}
                            brand={product.brand}
                            surface="white"
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-2 text-xs font-semibold text-[#0A0A0A]">
                            {product.name}
                          </div>
                          <div className="mt-0.5">
                            <SplitPrice amount={product.price} size="xs" className="text-[#DC2626]" />
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}
      </div>
      )}
    </div>
  );
};
