/**
 * @file src/components/promotions/PromotionsPage.tsx
 * @description Trang Ưu đãi nổi bật & Chương trình khuyến mãi (đồng bộ trực tiếp với dữ liệu Quản trị Admin):
 * 1. Các chiến dịch khuyến mãi, banner promotion & khối nội dung ưu đãi đang bật trên Admin.
 * 2. Kho mã khuyến mãi & vé giảm giá (kèm ảnh vé/ảnh promotion, copy nhanh 1 chạm).
 * 3. Toàn bộ sản phẩm đang được ưu đãi, giảm giá đồng bộ giá & tồn kho từ Admin.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Flame,
  Percent,
  SlidersHorizontal,
  Sparkles,
  Tag,
  TicketPercent,
} from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { useLiveCatalog } from '../../data/liveCatalog';
import { CATALOG_MAX_PRICE } from '../../hooks/useStoreState';
import { fetchPublicPromotions } from '../../services/apiClient';
import {
  PublicDiscountedProduct,
  PublicPromotionsPayload,
} from '../../types/promotions';
import { FilterState, Product, ProductVariant, VisualKind } from '../../types/store';
import {
  findMergedCategoryBySegment,
  hasCategoryMembership,
} from '../../utils/categoryHierarchy';
import { formatVND } from '../../utils/formatters';
import {
  computeProductFacets,
  countActiveFilterCriteria,
  getActiveBrandsList,
  matchesMultiCriteriaFilters,
} from '../../utils/productFiltering';
import { ProductCard } from '../catalog/ProductCard';
import { ProductFilterDrawer } from '../catalog/ProductFilterDrawer';

interface PromotionsPageProps {
  compareIds: string[];
  favoriteIds: string[];
  extraViewsById: Record<string, number>;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onBuyNow: (product: Product, variant: ProductVariant, quantity: number) => void;
  onToggleCompare: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onSelectCategory?: (categoryId: string) => void;
  onSelectBrand?: (brand: string) => void;
}

const PROMO_ITEMS_PER_PAGE = 7;

function createPromoInitialDrawerFilters(): FilterState {
  return {
    searchQuery: '',
    categoryId: 'all',
    subCategory: '',
    brand: 'all',
    powerSource: 'all',
    priceRange: 'all',
    minPrice: 0,
    maxPrice: CATALOG_MAX_PRICE,
    specFilter: '',
    selectedBrands: [],
    selectedSubCategories: [],
    selectedPowerSources: [],
    selectedSpecs: [],
    inStockOnly: false,
    onSaleOnly: false,
    minRating: undefined,
    sortBy: 'featured',
  };
}

function buildPromoPaginationSequence(
  currentPage: number,
  totalPages: number
): (number | 'ellipsis')[] {
  if (totalPages <= 6) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis', totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [
      1,
      'ellipsis',
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }
  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages];
}

function formatDateShort(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatDiscountShort(discountType: 'percent' | 'fixed', value: number): string {
  if (discountType === 'percent') {
    return `${value}%`;
  }
  if (value >= 1000000) {
    const m = value / 1000000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}TR`;
  }
  if (value >= 1000) {
    return `${Math.round(value / 1000)}K`;
  }
  return formatVND(value);
}

function resolveVisualKind(categoryId: string): VisualKind {
  if (categoryId.includes('han')) return 'welder';
  if (categoryId.includes('pin') || categoryId.includes('dien')) return 'drill';
  if (categoryId.includes('rua')) return 'washer';
  if (categoryId.includes('do-luong') || categoryId.includes('laser')) return 'laser';
  if (categoryId.includes('thang')) return 'ladder';
  if (categoryId.includes('bao-ho')) return 'safety';
  return 'handtools';
}

function toStoreProduct(
  adminProd: PublicDiscountedProduct,
  fallbackStoreMap: Map<string, Product>
): Product {
  const existing = fallbackStoreMap.get(adminProd.id);
  if (existing) {
    const syncedVariants: ProductVariant[] =
      adminProd.variants && adminProd.variants.length > 0
        ? adminProd.variants.map((v, idx) => {
            const baseVar = existing.variants[idx];
            return {
              id: v.id,
              label: v.label,
              sku: v.sku,
              price: v.price,
              originalPrice: v.originalPrice ?? baseVar?.originalPrice,
              inStock: v.inStock,
              colorName: v.colorName ?? baseVar?.colorName,
              colorHex: v.colorHex ?? baseVar?.colorHex,
            };
          })
        : existing.variants;

    return {
      ...existing,
      name: adminProd.name || existing.name,
      brand: adminProd.brand || existing.brand,
      categoryId: adminProd.categoryId || existing.categoryId,
      subCategory: adminProd.subCategory || existing.subCategory,
      price: adminProd.price,
      originalPrice: adminProd.originalPrice ?? existing.originalPrice,
      imageUrl: adminProd.imageUrl || existing.imageUrl,
      inStock: adminProd.inStock,
      shortSummary: adminProd.shortSummary || existing.shortSummary,
      description: adminProd.description || existing.description,
      variants: syncedVariants,
      isDailyDeal: true,
    };
  }

  const defaultVariants: ProductVariant[] =
    adminProd.variants && adminProd.variants.length > 0
      ? adminProd.variants.map((v) => ({
          id: v.id,
          label: v.label,
          sku: v.sku,
          price: v.price,
          originalPrice: v.originalPrice,
          inStock: v.inStock,
          colorName: v.colorName,
          colorHex: v.colorHex,
        }))
      : [
          {
            id: `${adminProd.id}-std`,
            label: 'Bộ tiêu chuẩn chính hãng',
            sku: adminProd.sku,
            price: adminProd.price,
            originalPrice: adminProd.originalPrice,
            inStock: adminProd.inStock,
          },
        ];

  return {
    id: adminProd.id,
    slug: adminProd.slug,
    sku: adminProd.sku,
    name: adminProd.name,
    brand: adminProd.brand,
    categoryId: adminProd.categoryId || 'dung-cu-dung-pin',
    subCategory: adminProd.subCategory || 'Sản phẩm ưu đãi',
    powerSource: adminProd.powerSource || 'pin',
    imageUrl: adminProd.imageUrl || PUBLIC_IMAGES.cordlessDrill,
    visualKind: resolveVisualKind(adminProd.categoryId || ''),
    price: adminProd.price,
    originalPrice: adminProd.originalPrice,
    rating: adminProd.rating ?? 4.9,
    reviewCount: adminProd.reviewCount ?? 18,
    warrantyMonths: adminProd.warrantyMonths ?? 12,
    origin: adminProd.origin || 'Chính hãng GPA Tools',
    inStock: adminProd.inStock,
    statusLabel: adminProd.inStock ? 'Đang có hàng · Ưu đãi hot' : 'Tạm hết hàng',
    colorName: 'Tiêu chuẩn',
    colorHex: '#DC2626',
    versionLabel:
      adminProd.discountPercent > 0 ? `Giảm ${adminProd.discountPercent}%` : 'Giá ưu đãi',
    isDailyDeal: true,
    shortSummary: adminProd.shortSummary || adminProd.name,
    description: adminProd.description || adminProd.shortSummary || adminProd.name,
    highlights: {
      powerOrVoltage: 'Chính hãng GPA Tools',
      performance:
        adminProd.discountPercent > 0
          ? `Tiết kiệm ${adminProd.discountPercent}%`
          : 'Ưu đãi đặc biệt',
      weight: 'Đóng gói tiêu chuẩn',
    },
    specs:
      adminProd.specs && adminProd.specs.length > 0
        ? adminProd.specs
        : [
            { label: 'Thương hiệu', value: adminProd.brand },
            { label: 'Mã sản phẩm', value: adminProd.sku },
            {
              label: 'Bảo hành',
              value: `${adminProd.warrantyMonths ?? 12} tháng chính hãng`,
            },
          ],
    variants: defaultVariants,
    recommendedFor: 'Thợ công trình, xưởng cơ khí & gia đình sử dụng chính hãng',
  };
}

export const PromotionsPage: React.FC<PromotionsPageProps> = ({
  compareIds,
  favoriteIds,
  extraViewsById,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleCompare,
  onToggleFavorite,
  onSelectCategory,
  onSelectBrand,
}) => {
  const {
    products: liveProducts,
    categories: liveCategories,
    loaded: liveCatalogLoaded,
    version: liveCatalogVersion,
  } = useLiveCatalog();
  const [payload, setPayload] = useState<PublicPromotionsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAllCoupons, setShowAllCoupons] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [promoDrawerFilters, setPromoDrawerFilters] = useState<FilterState>(() =>
    createPromoInitialDrawerFilters()
  );
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'discount-desc' | 'savings-desc' | 'price-asc' | 'popular'>(
    'discount-desc'
  );
  const [currentPage, setCurrentPage] = useState(1);
  const promoGridRef = useRef<HTMLElement>(null);

  const loadPromotions = useCallback(async () => {
    try {
      const json = await fetchPublicPromotions();
      setPayload(json);
    } catch {
      // Giữ dữ liệu fallback cục bộ nếu ngoại tuyến
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPromotions();
    const handleFocus = () => {
      void loadPromotions();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [loadPromotions, liveCatalogVersion]);

  const campaigns = useMemo(() => payload?.campaigns ?? [], [payload]);
  const coupons = useMemo(() => payload?.coupons ?? [], [payload]);
  const promoBanners = useMemo(
    () => payload?.promoBanners ?? payload?.popupBanners ?? [],
    [payload]
  );
  const promoBlocks = useMemo(() => payload?.promoBlocks ?? [], [payload]);

  const promoProducts = useMemo<Product[]>(() => {
    const storeMap = new Map(liveProducts.map((p) => [p.id, p]));
    if (payload?.discountedProducts && payload.discountedProducts.length > 0) {
      return payload.discountedProducts.map((item) => toStoreProduct(item, storeMap));
    }
    return liveProducts.filter(
      (p) => p.isDailyDeal || (p.originalPrice && p.originalPrice > p.price)
    );
  }, [liveProducts, payload]);

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    promoProducts.forEach((p) => {
      const catIds = Array.from(new Set([p.categoryId, ...(p.categoryIds ?? [])].filter(Boolean)));
      catIds.forEach((catId) => {
        counts.set(catId, (counts.get(catId) ?? 0) + 1);
      });
    });
    return Array.from(counts.entries()).map(([catId, count]) => {
      const liveCat = liveCategories.find((c) => c.id === catId || c.slug === catId);
      const mergedCat = findMergedCategoryBySegment(catId, liveCategories, liveCatalogLoaded);
      return {
        id: catId,
        name: liveCat?.name || mergedCat?.shortName || mergedCat?.name || catId,
        count,
      };
    });
  }, [liveCatalogLoaded, liveCategories, promoProducts]);

  const availableBrands = useMemo(() => {
    return Array.from(new Set(promoProducts.map((p) => p.brand))).sort((a, b) =>
      a.localeCompare(b, 'vi')
    );
  }, [promoProducts]);

  const promoFacets = useMemo(() => computeProductFacets(promoProducts), [promoProducts]);

  const activeDrawerBrands = getActiveBrandsList(promoDrawerFilters);
  const singleSelectedBrand = activeDrawerBrands.length === 1 ? activeDrawerBrands[0] : 'all';
  const activePromoDrawerCount = countActiveFilterCriteria(promoDrawerFilters, {
    maxPriceLimit: CATALOG_MAX_PRICE,
  });

  const filteredProducts = useMemo(() => {
    const list = promoProducts.filter((p) => {
      if (
        selectedCategoryId !== 'all' &&
        !hasCategoryMembership(p, selectedCategoryId, liveCategories)
      ) {
        return false;
      }
      return matchesMultiCriteriaFilters(p, promoDrawerFilters, liveCategories);
    });

    const getDiscountPct = (p: Product) => {
      const v = p.variants[0];
      const price = v?.price ?? p.price;
      const orig = v?.originalPrice ?? p.originalPrice ?? price;
      return orig > price ? ((orig - price) / orig) * 100 : 0;
    };

    const getSavings = (p: Product) => {
      const v = p.variants[0];
      const price = v?.price ?? p.price;
      const orig = v?.originalPrice ?? p.originalPrice ?? price;
      return Math.max(0, orig - price);
    };

    return list.slice().sort((a, b) => {
      if (sortBy === 'discount-desc') {
        return getDiscountPct(b) - getDiscountPct(a);
      }
      if (sortBy === 'savings-desc') {
        return getSavings(b) - getSavings(a);
      }
      if (sortBy === 'price-asc') {
        return (a.variants[0]?.price ?? a.price) - (b.variants[0]?.price ?? b.price);
      }
      return b.reviewCount - a.reviewCount || b.rating - a.rating;
    });
  }, [liveCategories, promoDrawerFilters, promoProducts, selectedCategoryId, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [promoDrawerFilters, selectedCategoryId, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PROMO_ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedProducts = useMemo(() => {
    const startIdx = (safeCurrentPage - 1) * PROMO_ITEMS_PER_PAGE;
    return filteredProducts.slice(startIdx, startIdx + PROMO_ITEMS_PER_PAGE);
  }, [filteredProducts, safeCurrentPage]);

  const paginationTokens = useMemo(
    () => buildPromoPaginationSequence(safeCurrentPage, totalPages),
    [safeCurrentPage, totalPages]
  );

  const visibleCoupons = useMemo(() => {
    if (showAllCoupons || coupons.length <= 2) return coupons;
    return coupons.slice(0, 2);
  }, [coupons, showAllCoupons]);

  const handleGoToPage = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    setCurrentPage(clamped);
    promoGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyCode = async (couponId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(couponId);
    window.setTimeout(() => {
      setCopiedId((current) => (current === couponId ? null : current));
    }, 2200);
  };

  const scrollToProductsSection = (categoryId?: string, brand?: string) => {
    if (categoryId) setSelectedCategoryId(categoryId);
    if (brand) {
      setPromoDrawerFilters((prev) => ({
        ...prev,
        brand,
        selectedBrands: brand === 'all' ? [] : [brand],
      }));
    }
    const el = document.getElementById('promo-products-grid');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const hasProgramCards =
    campaigns.length > 0 || promoBanners.length > 0 || promoBlocks.length > 0;

  return (
    <div className="mx-auto max-w-[1360px] space-y-5 px-3 py-4 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8">
      {/* 1. Banner tiêu đề Trang Ưu đãi nổi bật */}
      <section className="relative overflow-hidden rounded-2xl border border-[#7F1D1D]/30 bg-gradient-to-br from-[#0A0A0A] via-[#2A0808] to-[#B91C1C] p-4 text-white shadow-sm sm:p-8">
        <div className="relative z-10 flex flex-col gap-4 sm:gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2 sm:space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-md bg-[#FACC15] px-2 py-0.5 text-[10px] font-black tracking-wider text-[#450A0A] uppercase sm:px-2.5 sm:py-1 sm:text-[11px]">
              <Flame className="h-3 w-3 shrink-0 fill-[#B91C1C] text-[#B91C1C] sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>TRUNG TÂM KHUYẾN MÃI GPA TOOLS</span>
            </div>
            <h1
              className="text-xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Ưu đãi nổi bật &amp; Chương trình khuyến mãi
            </h1>
            <p className="text-xs leading-relaxed text-[#F4F4F5] sm:text-[15px]">
              Tổng hợp toàn bộ chiến dịch giảm giá, mã voucher và các thiết bị đang có mức giá ưu đãi tốt nhất tại GPA Tools — Gia Phúc Ân.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:shrink-0">
            <div className="rounded-xl border border-white/15 bg-black/35 px-2 py-2.5 text-center backdrop-blur-xs sm:px-3.5 sm:py-3">
              <div className="font-mono text-lg font-black text-[#FDE047] tabular-nums sm:text-2xl">
                {campaigns.length + promoBanners.length}
              </div>
              <div className="mt-0.5 text-[10px] font-semibold leading-tight text-white/85 sm:text-[11px]">
                Chương trình
              </div>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/35 px-2 py-2.5 text-center backdrop-blur-xs sm:px-3.5 sm:py-3">
              <div className="font-mono text-lg font-black text-[#FDE047] tabular-nums sm:text-2xl">
                {coupons.length}
              </div>
              <div className="mt-0.5 text-[10px] font-semibold leading-tight text-white/85 sm:text-[11px]">
                Mã giảm giá
              </div>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/35 px-2 py-2.5 text-center backdrop-blur-xs sm:px-3.5 sm:py-3">
              <div className="font-mono text-lg font-black text-[#FDE047] tabular-nums sm:text-2xl">
                {promoProducts.length}
              </div>
              <div className="mt-0.5 text-[10px] font-semibold leading-tight text-white/85 sm:text-[11px]">
                Sản phẩm ưu đãi
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Chương trình khuyến mãi & Banner Promotion đồng bộ từ Quản trị */}
      {hasProgramCards && (
        <section aria-labelledby="promo-campaigns-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wider text-[#DC2626] uppercase">
                Chương trình đang diễn ra
              </p>
              <h2
                id="promo-campaigns-heading"
                className="mt-0.5 text-xl font-bold tracking-tight text-[#0A0A0A] sm:text-2xl"
              >
                Chiến dịch &amp; Promotion nổi bật
              </h2>
            </div>
            <button
              type="button"
              onClick={() => scrollToProductsSection('all', 'all')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
            >
              <span>Xem sản phẩm giảm giá bên dưới</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {campaigns.map((camp) => (
              <div
                key={camp.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-xs transition-shadow hover:shadow-md"
              >
                {camp.bannerImageUrl && (
                  <div className="relative flex h-48 w-full items-center justify-center overflow-hidden border-b border-[#E4E4E7] bg-[#18181B] p-2 sm:h-56">
                    <img
                      src={camp.bannerImageUrl}
                      alt={camp.bannerTitle || camp.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain object-center"
                    />
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[#DC2626]">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        <span>{camp.name}</span>
                      </span>
                      {camp.scopeLabel && (
                        <span className="rounded bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-semibold text-[#52525B]">
                          {camp.scopeLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-extrabold leading-snug text-[#0A0A0A]">
                      {camp.bannerTitle || camp.name}
                    </h3>
                    {(camp.startAt || camp.endAt) && (
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B]">
                        <Calendar className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                        <span>
                          Áp dụng: {formatDateShort(camp.startAt)} — {formatDateShort(camp.endAt)}
                        </span>
                      </p>
                    )}
                  </div>

                  {camp.ticketImageUrl && (
                    <div className="overflow-hidden rounded-xl border border-[#FDE047] bg-[#FEFCE8] p-1.5">
                      <img
                        src={camp.ticketImageUrl}
                        alt={`Vé khuyến mãi ${camp.name}`}
                        referrerPolicy="no-referrer"
                        className="max-h-28 w-full rounded-lg object-contain"
                      />
                    </div>
                  )}

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => scrollToProductsSection('all', 'all')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#B91C1C] cursor-pointer"
                    >
                      <span>Mua sắm theo ưu đãi này</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {promoBanners.map((banner) => (
              <div
                key={banner.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-xs transition-shadow hover:shadow-md"
              >
                {banner.imageUrl && (
                  <div className="relative flex h-48 w-full items-center justify-center overflow-hidden border-b border-[#E4E4E7] bg-[#F4F4F5] p-2 sm:h-56">
                    <img
                      src={banner.imageUrl}
                      alt={banner.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain object-center"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                  <div className="space-y-1.5">
                    {banner.eyebrow && (
                      <span className="inline-block rounded bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[#DC2626] uppercase">
                        {banner.eyebrow}
                      </span>
                    )}
                    <h3 className="text-lg font-extrabold leading-snug text-[#0A0A0A]">
                      {banner.title}
                    </h3>
                    {banner.subtitle && (
                      <p className="text-xs leading-relaxed text-[#52525B] sm:text-sm">
                        {banner.subtitle}
                      </p>
                    )}
                  </div>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (banner.targetCategoryId && onSelectCategory) {
                          onSelectCategory(banner.targetCategoryId);
                        } else {
                          scrollToProductsSection('all', 'all');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#DC2626] cursor-pointer"
                    >
                      <span>{banner.actionLabel || 'Khám phá ưu đãi'}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {promoBlocks.map((block) => (
              <div
                key={block.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#FECACA] bg-gradient-to-br from-[#FEF2F2] to-white p-5 shadow-xs"
              >
                <div className="flex items-start gap-4">
                  {block.imageUrl && (
                    <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white p-1">
                      <img
                        src={block.imageUrl}
                        alt={block.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="inline-flex items-center gap-1 rounded bg-[#DC2626] px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                      <Tag className="h-3 w-3" aria-hidden="true" />
                      <span>Thông báo khuyến mãi</span>
                    </span>
                    <h3 className="text-base font-extrabold text-[#0A0A0A]">{block.title}</h3>
                    <p className="text-xs leading-relaxed text-[#52525B]">
                      {block.bodyText || block.summary}
                    </p>
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => scrollToProductsSection('all', 'all')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DC2626] bg-white px-3.5 py-1.5 text-xs font-bold text-[#DC2626] transition-colors hover:bg-[#DC2626] hover:text-white cursor-pointer"
                  >
                    <span>{block.ctaLabel || 'Xem sản phẩm khuyến mãi'}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Kho Vé khuyến mãi & Mã giảm giá */}
      <section aria-labelledby="promo-coupons-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-wider text-[#DC2626] uppercase">
              Mã giảm giá &amp; Vé khuyến mãi
            </p>
            <h2
              id="promo-coupons-heading"
              className="mt-0.5 text-xl font-bold tracking-tight text-[#0A0A0A] sm:text-2xl"
            >
              Lưu mã ưu đãi áp dụng ngay khi đặt hàng
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowAllCoupons((prev) => !prev)}
            aria-expanded={showAllCoupons}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DC2626] bg-white px-3.5 py-1.5 text-xs font-bold text-[#DC2626] transition-colors hover:bg-[#DC2626] hover:text-white cursor-pointer"
          >
            <span>
              {showAllCoupons
                ? 'Thu gọn'
                : coupons.length > 2
                  ? `Xem tất cả mã ưu đãi (${coupons.length})`
                  : 'Xem tất cả mã ưu đãi'}
            </span>
            {showAllCoupons ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {loading && coupons.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="h-32 animate-pulse rounded-2xl border border-[#E4E4E7] bg-white"
              />
            ))}
          </div>
        ) : coupons.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {visibleCoupons.map((coupon) => {
                const remaining = Math.max(0, coupon.usageLimit - coupon.usedCount);
                const isCopied = copiedId === coupon.id;
                const targetCategory =
                  coupon.scope === 'category' && coupon.targetIds?.[0]
                    ? coupon.targetIds[0]
                    : undefined;
                const targetBrand =
                  coupon.scope === 'brand' && coupon.targetIds?.[0]
                    ? coupon.targetIds[0]
                    : undefined;

                return (
                  <div
                    key={coupon.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#FACC15] bg-gradient-to-r from-[#FEF9C3] via-[#FEF08A] to-[#FEF9C3] text-[#0A0A0A] shadow-xs"
                  >
                    {coupon.promoImageUrl && (
                      <div className="flex max-h-40 w-full items-center justify-center overflow-hidden border-b border-[#FACC15] bg-[#18181B] p-1.5">
                        <img
                          src={coupon.promoImageUrl}
                          alt={`Promotion ${coupon.code}`}
                          referrerPolicy="no-referrer"
                          className="max-h-36 w-full object-contain"
                        />
                      </div>
                    )}

                    <div className="flex flex-1 items-stretch">
                      {/* Cột trái: Ảnh vé hoặc giá trị giảm */}
                      <div className="flex w-[94px] shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-[#B91C1C]/35 bg-[#DC2626] p-2 text-center text-white sm:w-[144px] sm:p-3">
                        {coupon.ticketImageUrl ? (
                          <div className="h-14 w-full overflow-hidden rounded-lg border border-white/40 bg-white p-0.5 sm:h-16">
                            <img
                              src={coupon.ticketImageUrl}
                              alt={`Vé ${coupon.code}`}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain"
                            />
                          </div>
                        ) : (
                          <>
                            <TicketPercent className="h-4 w-4 text-[#FDE047] sm:h-5 sm:w-5" aria-hidden="true" />
                            <div className="mt-1 text-[9px] font-bold tracking-wider text-[#FEF08A] uppercase sm:text-[10px]">
                              GIẢM NGAY
                            </div>
                            <div className="font-mono text-lg font-black leading-none tracking-tight text-white tabular-nums sm:text-2xl">
                              {formatDiscountShort(coupon.discountType, coupon.discountValue)}
                            </div>
                          </>
                        )}
                        <div className="mt-1.5 max-w-full truncate rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-[#FEF08A] sm:mt-2 sm:px-2 sm:text-[11px]">
                          {coupon.code}
                        </div>
                      </div>

                      {/* Cột phải: Thông tin mã & nút lưu */}
                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-2.5 sm:gap-2.5 sm:p-4">
                        <div>
                          <div className="text-xs font-extrabold leading-snug text-[#7F1D1D] sm:text-[15px]">
                            {coupon.name}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#52525B]">
                            <span>
                              {coupon.minOrderValue > 0
                                ? `Đơn từ ${formatVND(coupon.minOrderValue)}`
                                : 'Áp dụng mọi đơn'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Còn {remaining} lượt</span>
                          </div>
                          {coupon.endAt && (
                            <div className="mt-1 text-[11px] font-semibold text-[#991B1B]">
                              Hạn sử dụng: {formatDateShort(coupon.endAt)}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(coupon.id, coupon.code)}
                            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-extrabold shadow-xs transition-all cursor-pointer ${
                              isCopied
                                ? 'bg-[#15803D] text-white'
                                : 'bg-[#0A0A0A] text-white hover:bg-[#DC2626]'
                            }`}
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Đã lưu mã {coupon.code}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Lưu mã {coupon.code}</span>
                              </>
                            )}
                          </button>

                          {(targetCategory || targetBrand) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (targetCategory) {
                                  scrollToProductsSection(targetCategory, 'all');
                                } else if (targetBrand && onSelectBrand) {
                                  onSelectBrand(targetBrand);
                                }
                              }}
                              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#B91C1C]/35 bg-white/80 px-2.5 text-xs font-bold text-[#7F1D1D] transition-colors hover:bg-white cursor-pointer"
                            >
                              <span>Xem SP áp dụng</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {showAllCoupons && coupons.length <= 2 && (
              <p className="text-center text-xs font-medium text-[#71717A]">
                Hiện tại đang hiển thị toàn bộ {coupons.length} mã ưu đãi có trên hệ thống.
              </p>
            )}

            {coupons.length > 2 && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setShowAllCoupons((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-4 py-2 text-xs font-bold text-[#0A0A0A] shadow-xs transition-colors hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                >
                  <span>
                    {showAllCoupons
                      ? 'Thu gọn danh sách mã'
                      : `Xem tất cả mã ưu đãi (${coupons.length})`}
                  </span>
                  {showAllCoupons ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 text-center text-sm text-[#52525B]">
            Hiện chưa có mã giảm giá riêng; quý khách vẫn được hưởng mức giá ưu đãi trực tiếp trên các sản phẩm bên dưới.
          </div>
        )}
      </section>

      {/* 4. Danh sách Sản phẩm đang được ưu đãi, khuyến mãi (tối đa 7 sản phẩm mỗi trang) */}
      <section
        id="promo-products-grid"
        ref={promoGridRef}
        aria-labelledby="promo-products-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-3 sm:p-5">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#DC2626] uppercase sm:text-xs">
                <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Giá ưu đãi chính hãng</span>
              </p>
              <h2
                id="promo-products-heading"
                className="mt-0.5 text-lg font-bold tracking-tight text-[#0A0A0A] sm:text-2xl"
              >
                Sản phẩm đang được ưu đãi &amp; khuyến mãi ({filteredProducts.length})
              </h2>
              {filteredProducts.length > 0 && (
                <p className="mt-0.5 text-[11px] font-medium text-[#52525B] sm:text-xs">
                  Trang <strong className="font-mono text-[#0A0A0A]">{safeCurrentPage}</strong>/
                  <strong className="font-mono text-[#0A0A0A]">{totalPages}</strong> · Hiển thị{' '}
                  {paginatedProducts.length} / {filteredProducts.length} sản phẩm
                </p>
              )}
            </div>

            <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
              <label className="sr-only" htmlFor="promo-brand-select">
                Lọc theo thương hiệu
              </label>
              <select
                id="promo-brand-select"
                value={singleSelectedBrand}
                onChange={(e) => {
                  const val = e.target.value;
                  setPromoDrawerFilters((prev) => ({
                    ...prev,
                    brand: val,
                    selectedBrands: val === 'all' ? [] : [val],
                  }));
                }}
                className="h-9 w-full min-w-0 rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-xs font-semibold text-[#0A0A0A] focus:border-[#DC2626] focus:outline-none sm:w-auto"
              >
                <option value="all">Tất cả thương hiệu ({availableBrands.length})</option>
                {availableBrands.map((brand) => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>

              {/* Cụm Sắp xếp + Bộ lọc (cạnh bên nút Sắp xếp theo kiểu Sydney Tools) */}
              <div className="flex min-w-0 items-center gap-2">
                <label className="sr-only" htmlFor="promo-sort-select">
                  Sắp xếp sản phẩm ưu đãi
                </label>
                <select
                  id="promo-sort-select"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as
                        | 'discount-desc'
                        | 'savings-desc'
                        | 'price-asc'
                        | 'popular'
                    )
                  }
                  className="h-9 min-w-0 flex-1 rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-xs font-semibold text-[#0A0A0A] focus:border-[#DC2626] focus:outline-none sm:flex-none"
                >
                  <option value="discount-desc">Giảm % sâu nhất</option>
                  <option value="savings-desc">Tiết kiệm nhiều tiền nhất</option>
                  <option value="price-asc">Giá ưu đãi thấp đến cao</option>
                  <option value="popular">Được quan tâm nhiều</option>
                </select>

                <button
                  id="promo-filter-drawer-trigger"
                  type="button"
                  onClick={() => setFilterDrawerOpen(true)}
                  aria-expanded={filterDrawerOpen}
                  aria-controls="gpa-filter-drawer"
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-bold transition-colors cursor-pointer ${
                    activePromoDrawerCount > 0
                      ? 'border-[#DC2626] bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                      : 'border-[#0A0A0A] bg-[#0A0A0A] text-white hover:bg-[#27272A]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Bộ lọc</span>
                  {activePromoDrawerCount > 0 && (
                    <span className="font-mono text-[11px] font-extrabold tabular-nums">
                      ({activePromoDrawerCount})
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Bộ lọc theo danh mục sản phẩm đang có khuyến mãi */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-[#F4F4F5] pt-2.5 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:pt-3">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer sm:px-3 sm:text-xs ${
                selectedCategoryId === 'all'
                  ? 'border-[#DC2626] bg-[#DC2626] text-white'
                  : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#27272A] hover:border-[#DC2626] hover:text-[#DC2626]'
              }`}
            >
              Tất cả ({promoProducts.length})
            </button>
            {availableCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer sm:px-3 sm:text-xs ${
                  selectedCategoryId === cat.id
                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                    : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#27272A] hover:border-[#DC2626] hover:text-[#DC2626]'
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            ))}
          </div>
        </div>

        {filteredProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {paginatedProducts.map((product) => {
                const baseViews = product.viewCount ?? product.reviewCount * 16 + 340;
                const liveViews = baseViews + (extraViewsById[product.id] ?? 0);
                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isCompared={compareIds.includes(product.id)}
                    isFavorite={favoriteIds.includes(product.id)}
                    viewCount={liveViews}
                    onViewDetail={onSelectProduct}
                    onAddToCart={(item, qty) => onAddToCart(item, item.variants[0], qty)}
                    onBuyNow={(item, qty) => onBuyNow(item, item.variants[0], qty)}
                    onToggleCompare={onToggleCompare}
                    onToggleFavorite={onToggleFavorite}
                  />
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Phân trang sản phẩm khuyến mãi"
                className="mt-6 flex items-center justify-center gap-1.5 sm:gap-2"
              >
                <button
                  type="button"
                  onClick={() => handleGoToPage(safeCurrentPage - 1)}
                  disabled={safeCurrentPage <= 1}
                  aria-label="Trang trước"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                {paginationTokens.map((token, idx) =>
                  token === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${idx}`}
                      aria-hidden="true"
                      className="inline-flex h-9 min-w-[28px] items-center justify-center text-sm font-semibold text-[#71717A]"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={token}
                      type="button"
                      onClick={() => handleGoToPage(token)}
                      aria-label={`Trang ${token}`}
                      aria-current={safeCurrentPage === token ? 'page' : undefined}
                      className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-full px-2 font-mono text-sm font-bold transition-all cursor-pointer ${
                        safeCurrentPage === token
                          ? 'bg-[#DC2626] text-white shadow-sm'
                          : 'border border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#DC2626] hover:text-[#DC2626]'
                      }`}
                    >
                      {token}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => handleGoToPage(safeCurrentPage + 1)}
                  disabled={safeCurrentPage >= totalPages}
                  aria-label="Trang tiếp theo"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-8 text-center">
            <p className="text-sm font-semibold text-[#0A0A0A]">
              Không có sản phẩm ưu đãi nào khớp với bộ lọc đang chọn.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('all');
                setPromoDrawerFilters(createPromoInitialDrawerFilters());
              }}
              className="mt-3 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              Xem tất cả sản phẩm ưu đãi
            </button>
          </div>
        )}
      </section>

      <ProductFilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        filters={promoDrawerFilters}
        facets={promoFacets}
        totalResults={filteredProducts.length}
        maxPriceLimit={CATALOG_MAX_PRICE}
        onChangeFilter={setPromoDrawerFilters}
        onResetFilters={() => {
          setSelectedCategoryId('all');
          setPromoDrawerFilters(createPromoInitialDrawerFilters());
        }}
      />
    </div>
  );
};
