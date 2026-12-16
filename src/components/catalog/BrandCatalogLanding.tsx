/**
 * @file src/components/catalog/BrandCatalogLanding.tsx
 * @description Displays the brand directory, brand landing page (banner, recommended products, categories, full product grid), or compact brand-category header.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Package,
  PackageSearch,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { FEATURED_8_BRANDS } from '../../data/categories';
import {
  fetchPublicProductsPage,
  isZoneScheduleActive,
  PublicProductsPageResponse,
  useLiveCatalog,
} from '../../data/liveCatalog';
import { CATALOG_MAX_PRICE, getPriceBoundsForRange } from '../../hooks/useStoreState';
import { FilterState, Product } from '../../types/store';
import {
  buildCategoryDirectoryItems,
  findMergedCategoryBySegment,
  hasBrandMembership,
} from '../../utils/categoryHierarchy';
import { normalizeVietnameseText } from '../../utils/formatters';
import {
  computeProductFacets,
  countActiveFilterCriteria,
  getActivePowerSourcesList,
  getActiveSpecsList,
  getActiveSubCategoriesList,
  matchesMultiCriteriaFilters,
} from '../../utils/productFiltering';
import { getBrandUrl, toSeoSlug } from '../../utils/seoUrls';
import { BrandLogoMark, getBrandMeta } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';
import { ProductCard } from './ProductCard';
import { ProductFilterDrawer } from './ProductFilterDrawer';

interface BrandCatalogLandingProps {
  brand?: string;
  selectedCategory?: string | null;
  compareIds?: string[];
  favoriteIds?: string[];
  extraViewsById?: Record<string, number>;
  onSelectBrand: (brand: string) => void;
  onSelectBrandCategory?: (brand: string, subCategory: string) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart?: (product: Product, quantity: number) => void;
  onBuyNow?: (product: Product, quantity: number) => void;
  onToggleCompare?: (productId: string) => void;
  onToggleFavorite?: (productId: string) => void;
}

const BRAND_DESCRIPTIONS: Record<string, string> = {
  Makita:
    'Thương hiệu dụng cụ điện Nhật Bản với danh mục máy pin, máy điện và phụ kiện phục vụ công việc chuyên nghiệp.',
  Total:
    'Thương hiệu dụng cụ đa dụng, cung cấp nhiều lựa chọn thiết thực cho gia đình và công trình với mức giá hợp lý.',
  DCK: 'Thương hiệu dụng cụ công trình nổi bật với các dòng máy khoan, máy mài và thiết bị phục vụ thi công.',
  Dekton:
    'Thương hiệu dụng cụ đa dạng, nổi bật với hệ máy pin, máy rửa xe và thiết bị cho xưởng dịch vụ.',
  Hukan:
    'Thương hiệu dụng cụ tập trung vào các dòng máy pin mạnh mẽ, linh hoạt cho công việc sửa chữa và thi công.',
  Bosch:
    'Thương hiệu công nghệ Đức với các dòng dụng cụ điện, thiết bị đo lường và giải pháp thi công chính xác.',
  Milwaukee:
    'Thương hiệu dụng cụ chuyên nghiệp đến từ Mỹ, nổi bật với hệ sinh thái máy pin và thiết bị công trường.',
  DeWalt:
    'Thương hiệu dụng cụ chuyên nghiệp của Mỹ với các dòng máy pin, máy điện và phụ kiện cho công trường.',
  Jasic:
    'Thương hiệu máy hàn Inverter công nghiệp hàng đầu với các dòng máy hàn Que, MIG và TIG bền bỉ.',
  Stanley:
    'Thương hiệu dụng cụ cầm tay & đồ nghề cơ khí lâu đời từ Mỹ với độ bền tiêu chuẩn xưởng.',
  Akuza:
    'Thương hiệu thiết bị đo lường và máy cân bằng Laser tia xanh siêu sáng chuẩn công trình.',
  Nikawa:
    'Thương hiệu thang nhôm rút gọn, thang chữ A và xe đẩy hàng đạt chuẩn an toàn EN131.',
  Yupai:
    'Thương hiệu thiết bị gia dụng công nghiệp và dụng cụ hỗ trợ thi công gọn nhẹ.',
  DCA: 'Thương hiệu dụng cụ điện công trình giá hợp lý, phụ tùng phổ biến dễ thay thế.',
};

const BRAND_ALPHABET = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const BRAND_PRODUCTS_PER_PAGE = 8;

function getBrandDescription(brand: string): string {
  return (
    BRAND_DESCRIPTIONS[brand] ??
    `Khám phá các sản phẩm ${brand} đang được phân phối tại GPA Tools cùng thông tin và lựa chọn phù hợp cho công việc của bạn.`
  );
}

function isSafeImageUrl(url?: string): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return /^(\/(?!\/)|https?:\/\/)/i.test(trimmed);
}

function createBrandInitialFilters(brand?: string): FilterState {
  return {
    searchQuery: '',
    categoryId: 'all',
    subCategory: '',
    brand: brand || 'all',
    powerSource: 'all',
    priceRange: 'all',
    minPrice: 0,
    maxPrice: CATALOG_MAX_PRICE,
    specFilter: '',
    selectedBrands: brand ? [brand] : [],
    selectedSubCategories: [],
    selectedPowerSources: [],
    selectedSpecs: [],
    inStockOnly: false,
    onSaleOnly: false,
    minRating: undefined,
    sortBy: 'featured',
  };
}

export const BrandCatalogLanding: React.FC<BrandCatalogLandingProps> = ({
  brand,
  selectedCategory,
  compareIds = [],
  favoriteIds = [],
  extraViewsById = {},
  onSelectBrand,
  onSelectBrandCategory,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleCompare,
  onToggleFavorite,
}) => {
  const {
    products: liveProducts,
    brands: liveBrands,
    categories: liveCategories,
    merchandisingZones,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();

  const [brandFilters, setBrandFilters] = useState<FilterState>(() =>
    createBrandInitialFilters(brand)
  );
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [serverBrandPage, setServerBrandPage] = useState<PublicProductsPageResponse | null>(null);

  useEffect(() => {
    setPage(1);
    setBrandFilters(createBrandInitialFilters(brand));
    setFilterDrawerOpen(false);
    setServerBrandPage(null);
  }, [brand, selectedCategory]);

  useEffect(() => {
    setPage(1);
  }, [brandFilters]);

  const liveBrandBySlug = useMemo(() => {
    const map = new Map<string, (typeof liveBrands)[number]>();
    liveBrands.forEach((b) => {
      map.set(toSeoSlug(b.slug || b.name), b);
    });
    return map;
  }, [liveBrands]);

  // Nhóm sản phẩm theo mọi thương hiệu liên kết (1-N / M:N) mà không nhân bản bản ghi
  const productsByBrandSlug = useMemo(() => {
    const grouped = new Map<string, Product[]>();
    const seenBySlug = new Map<string, Set<string>>();
    liveProducts.forEach((product) => {
      const assignedBrands = Array.from(
        new Set([product.brand, ...(product.brands ?? [])].map((b) => b.trim()).filter(Boolean))
      );
      assignedBrands.forEach((bName) => {
        const slug = toSeoSlug(bName);
        if (!slug) return;
        let seen = seenBySlug.get(slug);
        if (!seen) {
          seen = new Set<string>();
          seenBySlug.set(slug, seen);
        }
        if (!seen.has(product.id)) {
          seen.add(product.id);
          grouped.set(slug, [...(grouped.get(slug) ?? []), product]);
        }
      });
    });
    return grouped;
  }, [liveProducts]);

  const brandSections = useMemo(() => {
    const sections = new Map<string, string[]>();
    const bySlug = new Map<string, string>();
    [
      ...liveBrands.map((b) => b.name),
      ...FEATURED_8_BRANDS,
      ...liveProducts.flatMap((product) => [product.brand, ...(product.brands ?? [])]),
    ]
      .map((name) => name.trim())
      .filter(Boolean)
      .forEach((name) => {
        const slug = toSeoSlug(name);
        if (slug && !bySlug.has(slug)) {
          bySlug.set(slug, name);
        }
      });

    Array.from(bySlug.values())
      .sort((a, b) => a.localeCompare(b))
      .forEach((brandName) => {
        const firstCharacter = brandName.trim().charAt(0).toUpperCase();
        const letter = /^[A-Z]$/.test(firstCharacter) ? firstCharacter : '#';
        sections.set(letter, [...(sections.get(letter) ?? []), brandName]);
      });
    return sections;
  }, [liveBrands, liveProducts]);

  const brandProducts = useMemo(() => {
    if (!brand) return [];
    const fromMap = productsByBrandSlug.get(toSeoSlug(brand));
    if (fromMap) return fromMap;
    return liveProducts.filter((p) => hasBrandMembership(p, brand));
  }, [brand, liveProducts, productsByBrandSlug]);

  const brandCategories = useMemo(
    () => buildCategoryDirectoryItems(brandProducts),
    [brandProducts]
  );

  const currentLiveBrand = brand ? liveBrandBySlug.get(toSeoSlug(brand)) : undefined;

  const recommendedBrandProducts = useMemo(() => {
    if (!brand) return [];
    const targetSlug = toSeoSlug(brand);
    const productById = new Map(liveProducts.map((p) => [p.id, p]));
    const activeBrandZone = merchandisingZones.find(
      (z) =>
        z.scope === 'brand' &&
        isZoneScheduleActive(z) &&
        toSeoSlug(z.targetBrandSlug || '') === targetSlug
    );
    const idPool =
      activeBrandZone && activeBrandZone.productIds.length > 0
        ? activeBrandZone.productIds
        : currentLiveBrand?.recommendedProductIds ?? [];

    const resolved = idPool
      .map((id) => productById.get(id))
      .filter((p): p is Product => Boolean(p));
    if (resolved.length > 0) return resolved.slice(0, 4);
    return [];
  }, [brand, currentLiveBrand?.recommendedProductIds, liveProducts, merchandisingZones]);

  const brandSpecGroups = useMemo(() => {
    const byLabel = new Map<string, { displayLabel: string; counts: Map<string, number> }>();
    for (const p of brandProducts) {
      for (const spec of p.specs ?? []) {
        const label = spec.label?.trim();
        const value = spec.value?.trim();
        if (!label || !value || value.length > 42) continue;
        const key = normalizeVietnameseText(label);
        let entry = byLabel.get(key);
        if (!entry) {
          entry = { displayLabel: label, counts: new Map<string, number>() };
          byLabel.set(key, entry);
        }
        entry.counts.set(value, (entry.counts.get(value) ?? 0) + 1);
      }
    }
    return Array.from(byLabel.values())
      .map((entry) => ({
        label: entry.displayLabel,
        values: Array.from(entry.counts.entries())
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .slice(0, 6)
          .map(([value, count]) => ({ value, count })),
      }))
      .filter((group) => group.values.length >= 2)
      .sort((a, b) => {
        const sumB = b.values.reduce((acc, v) => acc + v.count, 0);
        const sumA = a.values.reduce((acc, v) => acc + v.count, 0);
        return sumB - sumA;
      })
      .slice(0, 4);
  }, [brandProducts]);

  const brandFacets = useMemo(
    () =>
      computeProductFacets(
        brandProducts,
        serverBrandPage?.facets.specs?.length ? serverBrandPage.facets.specs : brandSpecGroups
      ),
    [brandProducts, brandSpecGroups, serverBrandPage?.facets.specs]
  );

  const sortedBrandProducts = useMemo(() => {
    const brandMatchFilters: FilterState = {
      ...brandFilters,
      brand: 'all',
      selectedBrands: [],
    };
    const filtered = brandProducts.filter((p) =>
      matchesMultiCriteriaFilters(p, brandMatchFilters, liveCategories)
    );

    if (brandFilters.sortBy === 'price-asc') {
      filtered.sort((a, b) => a.price - b.price);
    } else if (brandFilters.sortBy === 'price-desc') {
      filtered.sort((a, b) => b.price - a.price);
    } else if (brandFilters.sortBy === 'rating') {
      filtered.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    }
    return filtered;
  }, [brandFilters, brandProducts, liveCategories]);

  useEffect(() => {
    if (!brand || selectedCategory) {
      setServerBrandPage(null);
      return;
    }
    let cancelled = false;
    const priceBounds =
      brandFilters.priceRange === 'custom'
        ? { minPrice: brandFilters.minPrice, maxPrice: brandFilters.maxPrice }
        : brandFilters.priceRange === 'under-1m'
          ? { minPrice: 0, maxPrice: 999999 }
          : brandFilters.priceRange === '1m-3m'
            ? { minPrice: 1000000, maxPrice: 3000000 }
            : brandFilters.priceRange === '3m-6m'
              ? { minPrice: 3000001, maxPrice: 6000000 }
              : brandFilters.priceRange === 'over-6m'
                ? { minPrice: 6000001, maxPrice: undefined }
                : { minPrice: undefined, maxPrice: undefined };

    const activeSubs = getActiveSubCategoriesList(brandFilters, false);
    const activePowerSources = getActivePowerSourcesList(brandFilters);
    const activeSpecs = getActiveSpecsList(brandFilters);

    void fetchPublicProductsPage({
      brand,
      subCategory: activeSubs.length > 0 ? activeSubs.join('|') : undefined,
      powerSource: activePowerSources.length > 0 ? activePowerSources.join('|') : undefined,
      spec: activeSpecs.length > 0 ? activeSpecs.join('|') : undefined,
      inStock: brandFilters.inStockOnly ? true : undefined,
      onSale: brandFilters.onSaleOnly ? true : undefined,
      minRating:
        brandFilters.minRating && brandFilters.minRating > 0 ? brandFilters.minRating : undefined,
      minPrice: priceBounds.minPrice,
      maxPrice: priceBounds.maxPrice,
      sort: brandFilters.sortBy,
      page,
      limit: BRAND_PRODUCTS_PER_PAGE,
    }).then((res) => {
      if (!cancelled && res) setServerBrandPage(res);
    });

    return () => {
      cancelled = true;
    };
  }, [brand, brandFilters, liveCatalogLoaded, page, selectedCategory]);

  const effectiveTotalBrandProducts = serverBrandPage
    ? serverBrandPage.pagination.total
    : sortedBrandProducts.length;
  const totalPages = Math.max(
    1,
    serverBrandPage
      ? serverBrandPage.pagination.totalPages
      : Math.ceil(sortedBrandProducts.length / BRAND_PRODUCTS_PER_PAGE)
  );
  const safePage = Math.min(page, totalPages);
  const pagedBrandProducts = useMemo(() => {
    if (serverBrandPage && serverBrandPage.pagination.page === safePage) {
      return serverBrandPage.items;
    }
    const start = (safePage - 1) * BRAND_PRODUCTS_PER_PAGE;
    return sortedBrandProducts.slice(start, start + BRAND_PRODUCTS_PER_PAGE);
  }, [safePage, serverBrandPage, sortedBrandProducts]);

  if (!brand) {
    return (
      <section className="mx-auto max-w-[1360px] px-3 py-4 sm:px-6 sm:py-8 lg:px-8">
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3.5 sm:p-8">
          <div className="flex items-start gap-2.5 sm:gap-3">
            <BadgeCheck className="mt-0.5 sm:mt-1 h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-[#15803D]" aria-hidden="true" />
            <div>
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#15803D]">
                GPA (Gia Phúc Ân) Tools
              </p>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
                Tất cả thương hiệu ủy quyền
              </h1>
              <p className="mt-1.5 sm:mt-2 max-w-3xl text-xs sm:text-sm leading-relaxed text-[#52525B]">
                Lựa chọn sản phẩm chính hãng từ các thương hiệu dụng cụ được GPA Tools phân phối.
                Nhấn vào thương hiệu để xem các danh mục và sản phẩm thuộc hãng đó.
              </p>
            </div>
          </div>

          <div className="mt-5 sm:mt-6 grid grid-cols-[1.75rem_minmax(0,1fr)] sm:grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-2 sm:gap-3">
            <nav
              aria-label="Điều hướng thương hiệu theo chữ cái"
              className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col overflow-y-auto rounded-lg bg-[#F4F4F5] p-1 text-center"
            >
              {BRAND_ALPHABET.map((letter) =>
                brandSections.has(letter) ? (
                  <a
                    key={letter}
                    href={`#brand-section-${letter}`}
                    aria-label={`Thương hiệu chữ ${letter}`}
                    className="flex h-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold text-[#27272A] hover:bg-white hover:text-[#DC2626]"
                  >
                    {letter}
                  </a>
                ) : (
                  <span
                    key={letter}
                    aria-disabled="true"
                    className="flex h-5 shrink-0 items-center justify-center text-[11px] text-[#A1A1AA]"
                  >
                    {letter}
                  </span>
                )
              )}
            </nav>

            <div className="min-w-0 space-y-5">
              {BRAND_ALPHABET.filter((letter) => brandSections.has(letter)).map((letter) => (
                <section
                  key={letter}
                  id={`brand-section-${letter}`}
                  className="scroll-mt-24"
                >
                  <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#27272A]">
                    <span>{letter}</span>
                    <span className="h-px flex-1 bg-[#E4E4E7]" />
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {(brandSections.get(letter) ?? []).map((brandName) => {
                      const items = productsByBrandSlug.get(toSeoSlug(brandName)) ?? [];
                      const categoryCount = buildCategoryDirectoryItems(items).length;
                      const meta = getBrandMeta(brandName);
                      const liveBrand = liveBrandBySlug.get(toSeoSlug(brandName));
                      return (
                        <a
                          key={brandName}
                          href={getBrandUrl(brandName)}
                          onClick={(e) => {
                            e.preventDefault();
                            onSelectBrand(brandName);
                          }}
                          className="group rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 sm:p-4 text-left transition-colors hover:border-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <span className="flex items-center gap-3">
                            <BrandLogoMark brand={brandName} />
                            <span className="min-w-0">
                              <span className="block font-semibold text-[#0A0A0A] group-hover:text-[#DC2626]">
                                {brandName}
                              </span>
                              <span className="block truncate text-xs text-[#52525B]">
                                {liveBrand?.origin || meta.tagline}
                              </span>
                            </span>
                            <ArrowRight
                              className="ml-auto h-4 w-4 shrink-0 text-[#A1A1AA] group-hover:text-[#DC2626]"
                              aria-hidden="true"
                            />
                          </span>
                          <span className="mt-3 flex items-center gap-1.5 text-xs tabular-nums text-[#52525B]">
                            <PackageSearch className="h-3.5 w-3.5" aria-hidden="true" />
                            {categoryCount} danh mục · {items.length} sản phẩm
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const brandMeta = getBrandMeta(brand);
  const brandTagline = currentLiveBrand?.origin || brandMeta.tagline;
  const brandDescription =
    (currentLiveBrand?.description && currentLiveBrand.description.trim()) ||
    getBrandDescription(brand);
  const safeBannerUrl = isSafeImageUrl(currentLiveBrand?.bannerUrl)
    ? currentLiveBrand.bannerUrl
    : undefined;
  const brandCollections = (currentLiveBrand?.collections ?? []).filter(Boolean);

  if (selectedCategory) {
    return (
      <section className="mx-auto max-w-[1360px] px-3 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3.5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <BrandLogoMark brand={brand} size="md" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={getBrandUrl(brand)}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectBrand(brand);
                    }}
                    className="text-xs font-semibold text-[#DC2626] hover:underline"
                  >
                    ← Tất cả danh mục {brand}
                  </a>
                  <span className="text-xs text-[#D4D4D8]">|</span>
                  <span className="text-xs font-medium text-[#71717A]">{brandTagline}</span>
                </div>
                <h1 className="mt-1 text-lg font-bold tracking-tight text-[#0A0A0A] sm:text-2xl">
                  {brand} — {selectedCategory}
                </h1>
              </div>
            </div>
          </div>

          {brandCategories.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F4F4F5] pt-3.5">
              <span className="text-xs font-semibold text-[#52525B]">
                Danh mục khác của {brand}:
              </span>
              {brandCategories.map(({ subCategory, productCount }) => {
                const isActive = subCategory === selectedCategory;
                return (
                  <a
                    key={subCategory}
                    href={getBrandUrl(brand, subCategory)}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectBrandCategory?.(brand, subCategory);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                        : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#27272A] hover:border-[#DC2626] hover:text-[#DC2626]'
                    }`}
                  >
                    <span>{subCategory}</span>
                    <span className="text-[11px] tabular-nums opacity-75">({productCount})</span>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto min-h-[60vh] max-w-[1360px] px-3 py-4 pb-14 sm:px-6 sm:py-8 md:pb-10 lg:px-8">
      <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3.5 sm:p-7">
        <a
          href="/mua-sam-theo-thuong-hieu"
          onClick={(e) => {
            e.preventDefault();
            onSelectBrand('all');
          }}
          className="mb-3 sm:mb-4 inline-block text-xs font-semibold text-[#DC2626] hover:underline"
        >
          ← Tất cả thương hiệu
        </a>

        {safeBannerUrl && (
          <div className="mb-4 sm:mb-5 overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#18181B]">
            <img
              src={safeBannerUrl}
              alt={`Banner thương hiệu ${brand}`}
              className="h-32 w-full object-cover sm:h-56"
              loading="eager"
              referrerPolicy="no-referrer"
            />
          </div>
        )}

        <div className="flex flex-col gap-3 sm:gap-4 border-b border-[#E4E4E7] pb-4 sm:pb-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3 sm:gap-3.5 sm:items-center min-w-0">
            <BrandLogoMark brand={brand} size="md" />
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                Thương hiệu chính hãng
              </p>
              <h1 className="text-xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
                {brand}
              </h1>
              <p className="mt-1 sm:mt-1.5 max-w-2xl text-xs sm:text-sm leading-relaxed text-[#52525B]">
                {brandDescription}
              </p>
              {brandCollections.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {brandCollections.map((col) => (
                    <span
                      key={col}
                      className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium text-[#3F3F46]"
                    >
                      {col}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[#F4F4F5] px-3 py-1.5 text-xs font-medium text-[#27272A]">
              {brandTagline}
            </span>
            <span className="rounded-lg bg-[#ECFDF5] px-3 py-1.5 text-xs font-semibold tabular-nums text-[#15803D]">
              {brandCategories.length} danh mục · {brandProducts.length} sản phẩm
            </span>
          </div>
        </div>

        {/* Sản phẩm đề xuất từ thương hiệu (Merchandising Zone hoặc Brand Config) */}
        {recommendedBrandProducts.length > 0 && (
          <div className="mt-6 border-b border-[#E4E4E7] pb-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#0A0A0A] sm:text-xl">
                  Sản phẩm đề xuất từ {brand}
                </h2>
              </div>
              <span className="text-xs font-medium text-[#52525B]">
                Chọn lọc theo hiệu năng & nhu cầu thợ
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
              {recommendedBrandProducts.map((product) => {
                const baseViews = product.viewCount ?? product.reviewCount * 16 + 340;
                const liveViews = baseViews + (extraViewsById[product.id] ?? 0);
                return (
                  <div key={`rec-${product.id}`} className="min-w-0">
                    <ProductCard
                      product={product}
                      isCompared={compareIds.includes(product.id)}
                      isFavorite={favoriteIds.includes(product.id)}
                      viewCount={liveViews}
                      onViewDetail={onSelectProduct}
                      onAddToCart={(item, qty) =>
                        onAddToCart ? onAddToCart(item, qty) : onSelectProduct(item)
                      }
                      onBuyNow={(item, qty) =>
                        onBuyNow ? onBuyNow(item, qty) : onSelectProduct(item)
                      }
                      onToggleCompare={onToggleCompare ?? (() => {})}
                      onToggleFavorite={onToggleFavorite ?? (() => {})}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LayoutGrid className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#0A0A0A] sm:text-xl">
                Danh mục sản phẩm {brand}
              </h2>
            </div>
            <span className="text-xs font-medium text-[#52525B]">
              Chọn danh mục để lọc nhanh sản phẩm của hãng {brand}
            </span>
          </div>

          {brandCategories.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA] p-8 text-center text-sm text-[#52525B]">
              Hiện chưa có danh mục sản phẩm nào cho thương hiệu {brand}.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
              {brandCategories.map(
                ({ subCategory, productCount, representativeProduct, visualKind, thumbnailUrl }) => {
                  const parentCategory = representativeProduct?.categoryId
                    ? findMergedCategoryBySegment(
                        representativeProduct.categoryId,
                        liveCategories,
                        liveCatalogLoaded
                      )?.name
                    : undefined;
                  return (
                    <a
                      key={subCategory}
                      href={getBrandUrl(brand, subCategory)}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectBrandCategory?.(brand, subCategory);
                      }}
                      className="group flex min-w-0 flex-col rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 sm:p-3.5 text-left transition-all hover:border-[#DC2626] hover:bg-white hover:shadow-sm"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#F4F4F5] bg-white p-2">
                        <ProductImage
                          src={thumbnailUrl ?? representativeProduct?.imageUrl}
                          alt={`${brand} ${subCategory}`}
                          visualKind={representativeProduct?.visualKind ?? visualKind ?? 'drill'}
                          brand={brand}
                          loading="lazy"
                          className="h-full w-full transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>
                      {parentCategory && (
                        <span className="mt-2.5 truncate text-[11px] font-medium text-[#71717A]">
                          {parentCategory}
                        </span>
                      )}
                      <span className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-[#0A0A0A] group-hover:text-[#DC2626]">
                        {subCategory}
                      </span>
                      <div className="mt-auto flex items-center justify-between gap-2 pt-2.5 text-xs">
                        <span className="font-medium tabular-nums text-[#52525B]">
                          {productCount} sản phẩm
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                          <span>Xem</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </a>
                  );
                }
              )}
            </div>
          )}
        </div>

        {/* Toàn bộ sản phẩm liên kết thương hiệu từ Product Master duy nhất */}
        {brandProducts.length > 0 && (
          <div className="mt-8 border-t border-[#E4E4E7] pt-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#0A0A0A] sm:text-xl">
                  Tất cả sản phẩm {brand}{' '}
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#52525B]">
                    ({effectiveTotalBrandProducts})
                  </span>
                </h2>
              </div>

              {(() => {
                const activeBrandFilterCount = countActiveFilterCriteria(brandFilters, {
                  ignoreSingleBrand: true,
                  maxPriceLimit: CATALOG_MAX_PRICE,
                });
                const selectedBrandSubs = getActiveSubCategoriesList(brandFilters, false);
                const selectedBrandSpecs = getActiveSpecsList(brandFilters);
                const singleSubSelectValue =
                  selectedBrandSubs.length === 1 ? selectedBrandSubs[0] : 'all';
                const singleSpecSelectValue =
                  selectedBrandSpecs.length === 1 ? selectedBrandSpecs[0] : '';

                return (
                  <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                    {brandCategories.length > 1 && (
                      <select
                        aria-label={`Lọc danh mục của ${brand}`}
                        value={singleSubSelectValue}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBrandFilters((prev) => ({
                            ...prev,
                            subCategory: val === 'all' ? '' : val,
                            selectedSubCategories: val === 'all' ? [] : [val],
                          }));
                        }}
                        className="h-9 w-full min-w-0 sm:w-auto rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-xs font-semibold text-[#18181B] focus:border-[#DC2626] focus:outline-none"
                      >
                        <option value="all">Tất cả danh mục</option>
                        {brandCategories.map((c) => (
                          <option key={c.subCategory} value={c.subCategory}>
                            {c.subCategory} ({c.productCount})
                          </option>
                        ))}
                      </select>
                    )}

                    <select
                      aria-label="Lọc khoảng giá"
                      value={brandFilters.priceRange === 'custom' ? 'all' : brandFilters.priceRange}
                      onChange={(e) => {
                        const val = e.target.value as FilterState['priceRange'];
                        const bounds = getPriceBoundsForRange(val);
                        setBrandFilters((prev) => ({
                          ...prev,
                          priceRange: val,
                          minPrice: bounds.minPrice,
                          maxPrice: bounds.maxPrice,
                        }));
                      }}
                      className="h-9 w-full min-w-0 sm:w-auto rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-xs font-semibold text-[#18181B] focus:border-[#DC2626] focus:outline-none"
                    >
                      <option value="all">Tất cả mức giá</option>
                      <option value="under-1m">Dưới 1 triệu</option>
                      <option value="1m-3m">1 – 3 triệu</option>
                      <option value="3m-6m">3 – 6 triệu</option>
                      <option value="over-6m">Trên 6 triệu</option>
                    </select>

                    {(serverBrandPage?.facets.specs?.length || brandSpecGroups.length) > 0 && (
                      <select
                        aria-label="Lọc thông số kỹ thuật"
                        value={singleSpecSelectValue}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBrandFilters((prev) => ({
                            ...prev,
                            specFilter: val,
                            selectedSpecs: val ? [val] : [],
                          }));
                        }}
                        className="h-9 w-full min-w-0 sm:w-auto sm:max-w-[210px] rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-xs font-semibold text-[#18181B] focus:border-[#DC2626] focus:outline-none"
                      >
                        <option value="">Thông số kỹ thuật: Tất cả</option>
                        {(serverBrandPage?.facets.specs?.length
                          ? serverBrandPage.facets.specs
                          : brandSpecGroups
                        ).map((group) => (
                          <optgroup key={group.label} label={group.label}>
                            {group.values.map((item) => {
                              const token = `${group.label}:${item.value}`;
                              return (
                                <option key={token} value={token}>
                                  {group.label}: {item.value} ({item.count})
                                </option>
                              );
                            })}
                          </optgroup>
                        ))}
                      </select>
                    )}

                    {/* Cụm Sắp xếp + Bộ lọc (cạnh bên nút Sắp xếp theo kiểu Sydney Tools) */}
                    <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
                      <select
                        id="brand-sort"
                        aria-label="Sắp xếp sản phẩm"
                        value={brandFilters.sortBy}
                        onChange={(e) => {
                          const nextSort = e.target.value as FilterState['sortBy'];
                          setBrandFilters((prev) => ({ ...prev, sortBy: nextSort }));
                        }}
                        className="h-9 min-w-0 flex-1 sm:flex-initial rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-xs font-semibold text-[#18181B] focus:border-[#DC2626] focus:outline-none"
                      >
                        <option value="featured">Sắp xếp: Nổi bật</option>
                        <option value="price-asc">Giá thấp đến cao</option>
                        <option value="price-desc">Giá cao đến thấp</option>
                        <option value="rating">Đánh giá cao nhất</option>
                      </select>

                      <button
                        id="brand-filter-drawer-trigger"
                        type="button"
                        onClick={() => setFilterDrawerOpen(true)}
                        aria-expanded={filterDrawerOpen}
                        aria-controls="gpa-filter-drawer"
                        className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-bold transition-colors cursor-pointer ${
                          activeBrandFilterCount > 0
                            ? 'border-[#DC2626] bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                            : 'border-[#0A0A0A] bg-[#0A0A0A] text-white hover:bg-[#27272A]'
                        }`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Bộ lọc</span>
                        {activeBrandFilterCount > 0 && (
                          <span className="font-mono text-[11px] font-extrabold tabular-nums">
                            ({activeBrandFilterCount})
                          </span>
                        )}
                      </button>
                    </div>

                    {activeBrandFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setBrandFilters(createBrandInitialFilters(brand))}
                        className="h-9 w-full sm:w-auto whitespace-nowrap rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        Xóa lọc
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {pagedBrandProducts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA] p-8 text-center text-sm text-[#52525B]">
                Chưa có sản phẩm {brand} khớp với điều kiện lọc hiện tại.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
              {pagedBrandProducts.map((product) => {
                const baseViews = product.viewCount ?? product.reviewCount * 16 + 340;
                const liveViews = baseViews + (extraViewsById[product.id] ?? 0);
                return (
                  <div key={product.id} className="min-w-0">
                    <ProductCard
                      product={product}
                      isCompared={compareIds.includes(product.id)}
                      isFavorite={favoriteIds.includes(product.id)}
                      viewCount={liveViews}
                      onViewDetail={onSelectProduct}
                      onAddToCart={(item, qty) =>
                        onAddToCart ? onAddToCart(item, qty) : onSelectProduct(item)
                      }
                      onBuyNow={(item, qty) =>
                        onBuyNow ? onBuyNow(item, qty) : onSelectProduct(item)
                      }
                      onToggleCompare={onToggleCompare ?? (() => {})}
                      onToggleFavorite={onToggleFavorite ?? (() => {})}
                    />
                  </div>
                );
              })}
            </div>
            )}

            {totalPages > 1 && (
              <nav
                aria-label={`Phân trang sản phẩm ${brand}`}
                className="mt-6 flex items-center justify-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  disabled={safePage <= 1}
                  aria-label="Trang trước"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="px-2 font-mono text-xs font-semibold tabular-nums text-[#3F3F46]">
                  Trang {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Trang tiếp theo"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            )}
          </div>
        )}
      </div>

      <ProductFilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        filters={brandFilters}
        facets={brandFacets}
        totalResults={effectiveTotalBrandProducts}
        maxPriceLimit={CATALOG_MAX_PRICE}
        lockBrandFilter={true}
        onChangeFilter={setBrandFilters}
        onResetFilters={() => setBrandFilters(createBrandInitialFilters(brand))}
      />
    </section>
  );
};
