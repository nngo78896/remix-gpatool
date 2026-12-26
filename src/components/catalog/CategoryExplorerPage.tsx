/**
 * @file frontend/src/components/catalog/CategoryExplorerPage.tsx
 * Chức năng: Hiển thị trang chọn danh mục con khi nhóm hàng có nhiều nhánh, hoặc danh sách sản phẩm đã lọc.
 * - Danh mục con có sản phẩm thật được gom thành thẻ hình ảnh và số lượng.
 * - Danh sách sản phẩm tích hợp bộ lọc và phân trang tối đa 6 sản phẩm/trang.
 * Liên quan: frontend/src/App.tsx, frontend/src/components/catalog/FilterToolbar.tsx, frontend/src/components/catalog/ProductCard.tsx, frontend/src/data/products.ts.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import {
  fetchPublicProductsPage,
  PublicProductsPageResponse,
  useLiveCatalog,
} from '../../data/liveCatalog';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { CATALOG_MAX_PRICE } from '../../hooks/useStoreState';
import {
  FeaturedCategoryItem,
  FilterState,
  Product,
  ProductVariant,
  VisualKind,
} from '../../types/store';
import { normalizeVietnameseText } from '../../utils/formatters';
import { BrandTileGraphic } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';
import { CategoryLandingPage } from './CategoryLandingPage';
import { FilterToolbar } from './FilterToolbar';
import { ProductCard } from './ProductCard';
import {
  buildDirectoryItemsForCategory,
  doesProductMatchSubLabel,
  findMergedCategoryBySegment,
  getCategoryProducts,
  hasBrandMembership,
  hasCategoryMembership,
  isWeldingCategory,
} from '../../utils/categoryHierarchy';
import {
  computeProductFacets,
  getActiveBrandsList,
  getActivePowerSourcesList,
  getActiveSpecsList,
  getActiveSubCategoriesList,
  matchesMultiCriteriaFilters,
} from '../../utils/productFiltering';

/**
 * Chức năng: Số sản phẩm tối đa hiển thị trên mỗi trang ở trang danh mục (tối đa 6 sản phẩm/trang).
 * Liên quan: Hàm phân trang `paginatedProducts` và thanh điều hướng trang `< 1 2 3 4 5 ... >`.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
const ITEMS_PER_PAGE = 6;

/**
 * Chức năng: Danh sách cấu hình 3 nhóm trang chuyên mục đặc biệt (Deal hời, Combo giá tốt, Tất cả kết quả).
 * Liên quan: frontend/src/App.tsx và `CategoryExplorerPage`.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
export const SPECIAL_SHOWCASE_CATEGORIES: Record<string, FeaturedCategoryItem> = {
  'deal-hoi-hom-nay': {
    id: 'deal-hoi-hom-nay',
    name: 'Deal hời mỗi ngày — Ưu đãi hot hôm nay',
    tagline: 'Tổng hợp toàn bộ thiết bị & máy móc đang giảm giá sốc tại GPA Tools',
    visualKind: 'drill',
    accentColor: '#DC2626',
    imageUrl: PUBLIC_IMAGES.cordlessDrill,
    badgeText: 'Deal sốc',
  },
  'combo-gia-tot': {
    id: 'combo-gia-tot',
    name: 'Combo Giá tốt',
    tagline: 'Bộ 2 máy, vali kèm pin sạc & phụ kiện tiết kiệm hơn mua lẻ đến 20%',
    visualKind: 'battery',
    accentColor: '#0A0A0A',
    imageUrl: PUBLIC_IMAGES.cordlessDrill,
    badgeText: 'Combo tiết kiệm',
  },
  'tat-ca-ket-qua': {
    id: 'tat-ca-ket-qua',
    name: 'Kết quả tìm kiếm & Lọc thiết bị',
    tagline: 'Lọc nhanh theo danh mục con, thương hiệu, mức giá và sắp xếp theo nhu cầu',
    visualKind: 'drill',
    accentColor: '#DC2626',
    imageUrl: PUBLIC_IMAGES.cordlessDrill,
  },
};

/**
 * Chức năng: Định nghĩa cấu trúc một nút chọn danh mục con dạng icon thumbnail tròn trong trang danh mục.
 * Liên quan: `buildSubCategoryOptions` và thanh chọn danh mục con ở `FilterToolbar.quickFilterSlot`.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
interface CategorySubOption {
  id: string;
  label: string;
  matches: (product: Product) => boolean;
  imageUrl?: string;
  visualKind: VisualKind;
  accentColor: string;
}

/**
 * Chức năng: Gom văn bản thông số của sản phẩm để phục vụ lọc danh mục con chính xác.
 * Liên quan: `matchesQuickFilterText` và `matchesVoltage`.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
function getQuickFilterSearchText(product: Product): string {
  return normalizeVietnameseText(
    [
      product.name,
      product.subCategory,
      product.versionLabel,
      product.shortSummary,
      product.description,
      product.statusLabel,
      product.showcaseTag,
      product.highlights.powerOrVoltage,
      product.highlights.performance,
      ...product.specs.flatMap((spec) => [spec.label, spec.value]),
      ...product.variants.flatMap((variant) => [variant.label, variant.sku]),
    ]
      .filter(Boolean)
      .join(' ')
  );
}

/**
 * Chức năng: Kiểm tra sản phẩm có chứa một trong các từ khóa danh mục con hay không.
 * Liên quan: `CATEGORY_SUB_RULES`.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
function matchesQuickFilterText(product: Product, ...terms: string[]): boolean {
  const searchText = getQuickFilterSearchText(product);
  return terms.some((term) => searchText.includes(normalizeVietnameseText(term)));
}

/**
 * Chức năng: Kiểm tra chính xác mức điện áp pin (12V, 18V, 20V...) trên thông số sản phẩm.
 * Liên quan: `CATEGORY_SUB_RULES`.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
function matchesVoltage(product: Product, voltage: string): boolean {
  const escapedVoltage = voltage.replace('.', '\\.');
  return new RegExp(`(^|[^0-9])${escapedVoltage}v(?![0-9])`).test(
    getQuickFilterSearchText(product)
  );
}

/**
 * Chức năng: Quy tắc danh mục con riêng cho các chuyên mục máy móc nhiều biến thể (Máy hàn, Máy khoan pin, Máy siết bulong, Máy mài).
 * Liên quan: `buildSubCategoryOptions` bên dưới.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
const CATEGORY_SUB_RULES: Record<
  string,
  { id: string; label: string; matches: (product: Product) => boolean }[]
> = {
  'may-han': [
    {
      id: 'welding-stick',
      label: 'Máy hàn que',
      matches: (product) => matchesQuickFilterText(product, 'máy hàn que', 'hàn que'),
    },
    {
      id: 'welding-mig',
      label: 'Máy hàn MIG',
      matches: (product) => matchesQuickFilterText(product, 'mig'),
    },
    {
      id: 'welding-tig',
      label: 'Máy hàn TIG',
      matches: (product) => matchesQuickFilterText(product, 'tig'),
    },
    {
      id: 'welding-plasma',
      label: 'Máy cắt Plasma',
      matches: (product) => matchesQuickFilterText(product, 'plasma'),
    },
    {
      id: 'welding-transformer',
      label: 'Máy hàn cơ',
      matches: (product) => matchesQuickFilterText(product, 'biến thế hàn', 'máy hàn cơ'),
    },
    {
      id: 'welding-laser',
      label: 'Máy hàn Laser',
      matches: (product) => matchesQuickFilterText(product, 'máy hàn laser'),
    },
    {
      id: 'welding-wire',
      label: 'Dây hàn & Que hàn',
      matches: (product) => ['Dây hàn CO2', 'Que hàn', 'Que bù'].includes(product.subCategory),
    },
    {
      id: 'welding-accessories',
      label: 'Phụ kiện máy hàn',
      matches: (product) => product.featuredGroup === 'phu-kien-may-han',
    },
  ],
  'may-khoan-pin': [
    {
      id: 'voltage-12v',
      label: 'Khoan pin 12V',
      matches: (p) =>
        doesProductMatchSubLabel(p, 'Máy khoan pin 12V') || matchesVoltage(p, '12'),
    },
    {
      id: 'voltage-18v',
      label: 'Khoan pin 18V',
      matches: (p) =>
        doesProductMatchSubLabel(p, 'Máy khoan pin 18V') || matchesVoltage(p, '18'),
    },
    {
      id: 'voltage-20v',
      label: 'Khoan pin 20V',
      matches: (p) =>
        doesProductMatchSubLabel(p, 'Máy khoan pin 20V') || matchesVoltage(p, '20'),
    },
    {
      id: 'battery-hammer-drill',
      label: 'Khoan búa pin',
      matches: (product) =>
        doesProductMatchSubLabel(product, 'Máy khoan búa dùng pin') ||
        matchesQuickFilterText(product, 'máy khoan búa', 'khoan búa dùng pin'),
    },
  ],
  'may-siet-bulong': [
    {
      id: 'voltage-18v',
      label: 'Bulong 18V',
      matches: (p) =>
        doesProductMatchSubLabel(p, 'Máy siết bu lông pin 18V') || matchesVoltage(p, '18'),
    },
    {
      id: 'voltage-20v',
      label: 'Bulong 20V',
      matches: (p) =>
        doesProductMatchSubLabel(p, 'Máy siết bu lông pin 20V') || matchesVoltage(p, '20'),
    },
    {
      id: 'wrench-heavy',
      label: 'Lực siết lớn',
      matches: (p) =>
        p.subCategory === 'Máy siết bu lông' ||
        doesProductMatchSubLabel(p, 'Máy Vặn Bu Lông Dùng Pin'),
    },
  ],
  'may-mai': [
    {
      id: 'grinder-angle',
      label: 'Máy mài góc',
      matches: (product) => matchesQuickFilterText(product, 'mài góc'),
    },
    {
      id: 'grinder-combo',
      label: 'Combo máy mài',
      matches: (product) => product.isCombo || matchesQuickFilterText(product, 'combo'),
    },
  ],
};

/**
 * Chức năng: Tạo danh sách các mục chọn danh mục con kèm icon thumbnail sản phẩm đại diện cho mọi trang danh mục.
 * Liên quan: `CATEGORY_SUB_RULES`, `liveProducts`, `ProductImage`.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
function buildSubCategoryOptions(
  featuredCategory: FeaturedCategoryItem,
  categoryProducts: Product[],
  allProducts: Product[]
): CategorySubOption[] {
  const firstProduct = categoryProducts[0];
  const rootVisualKind = firstProduct?.visualKind ?? featuredCategory.visualKind;
  const rootAccent = firstProduct?.colorHex ?? featuredCategory.accentColor;

  const allOption: CategorySubOption = {
    id: '',
    label: 'Tất cả',
    matches: () => true,
    imageUrl: featuredCategory.imageUrl ?? firstProduct?.imageUrl,
    visualKind: rootVisualKind,
    accentColor: rootAccent,
  };

  const predefined =
    CATEGORY_SUB_RULES[
      isWeldingCategory(featuredCategory) ? 'may-han' : featuredCategory.id
    ];
  if (predefined) {
    const matchedOptions: CategorySubOption[] = [];
    predefined.forEach((rule) => {
      const pool =
        isWeldingCategory(featuredCategory) &&
        (rule.id === 'welding-accessories' || rule.id === 'welding-wire')
          ? allProducts.filter((p) => p.featuredGroup === 'phu-kien-may-han')
          : categoryProducts;
      const matchesList = pool.filter(rule.matches);
      if (matchesList.length === 0) return;
      const representative = matchesList.find((p) => Boolean(p.imageUrl)) ?? matchesList[0];
      matchedOptions.push({
        id: rule.id,
        label: rule.label,
        matches: rule.matches,
        imageUrl: representative.imageUrl,
        visualKind: representative.visualKind,
        accentColor: representative.colorHex ?? featuredCategory.accentColor,
      });
    });

    if (matchedOptions.length > 0) {
      return [allOption, ...matchedOptions];
    }
  }

  // Tự động gom danh mục con theo `showcaseTag` hoặc `subCategory` của các sản phẩm thuộc danh mục hiện tại
  const grouped = new Map<string, Product[]>();
  categoryProducts.forEach((p) => {
    const label = (p.showcaseTag || p.subCategory || p.brand).trim();
    if (!label) return;
    grouped.set(label, [...(grouped.get(label) ?? []), p]);
  });

  // Nếu mọi sản phẩm cùng 1 nhãn thì tách thêm theo thương hiệu để người dùng vẫn chọn nhanh bằng icon
  if (grouped.size <= 1 && categoryProducts.length > 1) {
    grouped.clear();
    categoryProducts.forEach((p) => {
      grouped.set(p.brand, [...(grouped.get(p.brand) ?? []), p]);
    });
  }

  const dynamicOptions: CategorySubOption[] = Array.from(grouped.entries())
    .slice(0, 7)
    .map(([label, items]) => {
      const representative = items.find((p) => Boolean(p.imageUrl)) ?? items[0];
      const useBrandMatch = grouped.size > 1 && items.every((p) => p.brand === label);
      return {
        id: `sub-${normalizeVietnameseText(label).replace(/\s+/g, '-')}`,
        label,
        matches: (product: Product) =>
          useBrandMatch
            ? product.brand === label
            : (product.showcaseTag || product.subCategory || product.brand).trim() === label,
        imageUrl: representative.imageUrl,
        visualKind: representative.visualKind,
        accentColor: representative.colorHex ?? featuredCategory.accentColor,
      };
    });

  return [allOption, ...dynamicOptions];
}

/**
 * Chức năng: Tính dãy số trang hiển thị kèm dấu `...` giống mẫu `< 1 2 3 4 5 ... >`.
 * Liên quan: Thanh phân trang ở cuối lưới sản phẩm trong `CategoryExplorerPage`.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
function buildPaginationSequence(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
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

/**
 * Chức năng: Khai báo kiểu props cho trang chuyên mục `CategoryExplorerPage` (đã loại bỏ prop cỡ chữ `easyReadMode`).
 * Liên quan: frontend/src/App.tsx và frontend/src/components/catalog/FilterToolbar.tsx.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
interface CategoryExplorerPageProps {
  featuredCategory: FeaturedCategoryItem;
  initialFilters?: Partial<FilterState>;
  favoriteIds: string[];
  extraViewsById: Record<string, number>;
  viewMode: 'grid' | 'list';
  onChangeViewMode: (mode: 'grid' | 'list') => void;
  onOpenFavorites: () => void;
  onSelectSubCategory: (subCategory: string) => void;
  onViewDetail: (product: Product) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onBuyNow: (product: Product, variant: ProductVariant, quantity: number) => void;
  onToggleFavorite: (productId: string) => void;
}

/**
 * Chức năng: Tạo bộ lọc mặc định ban đầu cho trang danh mục kết hợp các bộ lọc chuyển tiếp từ thanh tìm kiếm/menu.
 * Liên quan: `FilterState` trong frontend/src/types/store.ts.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
function createInitialCategoryFilters(overrides?: Partial<FilterState>): FilterState {
  const initialBrands =
    overrides?.selectedBrands && overrides.selectedBrands.length > 0
      ? overrides.selectedBrands
      : overrides?.brand && overrides.brand !== 'all'
        ? [overrides.brand]
        : [];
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
    selectedBrands: initialBrands,
    selectedSubCategories: [],
    selectedPowerSources: [],
    selectedSpecs: [],
    inStockOnly: false,
    onSaleOnly: false,
    minRating: undefined,
    sortBy: 'featured',
    ...overrides,
  };
}

/**
 * Chức năng: Render trang danh mục con hoặc trang sản phẩm với bộ lọc giá nhập tay và phân trang 6 sản phẩm/trang.
 * Liên quan: frontend/src/App.tsx, `FilterToolbar`, `ProductCard`, `buildSubCategoryOptions`, `buildPaginationSequence`.
 * Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
 */
export const CategoryExplorerPage: React.FC<CategoryExplorerPageProps> = ({
  featuredCategory,
  initialFilters,
  favoriteIds,
  extraViewsById,
  viewMode,
  onChangeViewMode,
  onOpenFavorites,
  onSelectSubCategory,
  onViewDetail,
  onAddToCart,
  onBuyNow,
  onToggleFavorite,
}) => {
  const {
    products: liveProducts,
    categories: liveCategories,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();
  const [localFilters, setLocalFilters] = useState<FilterState>(() =>
    createInitialCategoryFilters(initialFilters)
  );
  const [selectedQuickFilter, setSelectedQuickFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [serverPageData, setServerPageData] = useState<PublicProductsPageResponse | null>(null);
  const productGridAnchorRef = useRef<HTMLDivElement | null>(null);

  // Chức năng: Đặt lại bộ lọc và trang hiện tại về trang 1 mỗi khi đổi danh mục hoặc tiêu chí tìm kiếm mới.
  // Liên quan: `featuredCategory.id`, `initialFilters`.
  // Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
  useEffect(() => {
    setLocalFilters(createInitialCategoryFilters(initialFilters));
    setSelectedQuickFilter('');
    setCurrentPage(1);
    setServerPageData(null);
  }, [featuredCategory.id, initialFilters]);

  // Chức năng: Quay về trang 1 mỗi khi người dùng thay đổi điều kiện lọc hoặc danh mục con.
  // Liên quan: `localFilters`, `selectedQuickFilter`.
  // Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
  useEffect(() => {
    setCurrentPage(1);
  }, [localFilters, selectedQuickFilter]);

  // Chức năng: Lấy toàn bộ sản phẩm gốc thuộc chuyên mục đang xem.
  // Liên quan: `liveProducts`, `featuredCategory`, `selectedQuickFilter`.
  // Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
  const baseCategoryProducts = useMemo(() => {
    const products = getCategoryProducts(featuredCategory, liveProducts, liveCategories);
    if (
      featuredCategory.id === 'tat-ca-ket-qua' &&
      initialFilters?.brand &&
      initialFilters.brand !== 'all'
    ) {
      return products.filter((p) => hasBrandMembership(p, initialFilters.brand!));
    }
    return products;
  }, [featuredCategory, initialFilters?.brand, liveCategories, liveProducts]);

  // Chức năng: Chuyển đổi tập sản phẩm khi người dùng chọn mục con Phụ kiện hàn trong chuyên mục Máy hàn.
  // Liên quan: `baseCategoryProducts`, `selectedQuickFilter`.
  // Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
  const categoryProducts = useMemo(() => {
    if (
      isWeldingCategory(featuredCategory) &&
      (selectedQuickFilter === 'welding-accessories' || selectedQuickFilter === 'welding-wire')
    ) {
      return liveProducts.filter((product) => product.featuredGroup === 'phu-kien-may-han');
    }
    if (
      (featuredCategory.id === 'dung-cu-cam-tay' || featuredCategory.id === 'do-nghe') &&
      (localFilters.subCategory === 'Bao Tay' || localFilters.subCategory === 'Khẩu Trang, Mặt Nạ')
    ) {
      return liveProducts.filter(
        (product) =>
          hasCategoryMembership(product, 'dung-cu-cam-tay', liveCategories) ||
          hasCategoryMembership(product, 'bao-ho-lao-dong', liveCategories)
      );
    }
    if (
      (featuredCategory.id === 'may-can-bang-laser' || featuredCategory.id === 'may-laser') &&
      localFilters.subCategory === 'Máy đo khoảng cách bằng laser'
    ) {
      return liveProducts.filter(
        (product) =>
          hasCategoryMembership(product, 'may-can-bang-laser', liveCategories) ||
          hasCategoryMembership(product, 'thiet-bi-kiem-tra-do-luong', liveCategories)
      );
    }
    return baseCategoryProducts;
  }, [
    baseCategoryProducts,
    featuredCategory,
    liveCategories,
    liveProducts,
    localFilters.subCategory,
    selectedQuickFilter,
  ]);

  // Chức năng: Danh sách các nút icon thumbnail tròn chọn danh mục con (như ảnh 1) cho chuyên mục đang xem.
  // Liên quan: `buildSubCategoryOptions` ở trên và `FilterToolbar.quickFilterSlot`.
  // Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
  const subCategoryOptions = useMemo(
    () => buildSubCategoryOptions(featuredCategory, baseCategoryProducts, liveProducts),
    [featuredCategory, baseCategoryProducts, liveProducts]
  );
  const categoryDirectoryItems = useMemo(
    () =>
      buildDirectoryItemsForCategory(
        featuredCategory,
        baseCategoryProducts,
        liveProducts,
        liveCategories
      ),
    [baseCategoryProducts, featuredCategory, liveCategories, liveProducts]
  );
  const activeSelectedBrands = getActiveBrandsList(localFilters);

  const showCategoryLanding =
    !initialFilters?.subCategory &&
    !initialFilters?.searchQuery &&
    !(initialFilters?.brand && initialFilters.brand !== 'all') &&
    activeSelectedBrands.length === 0 &&
    !(initialFilters?.priceRange && initialFilters.priceRange !== 'all') &&
    !['deal-hoi-hom-nay', 'combo-gia-tot', 'tat-ca-ket-qua'].includes(featuredCategory.id) &&
    categoryDirectoryItems.length >= 1;

  const selectedQuickFilterOption = subCategoryOptions.find(
    (option) => option.id === selectedQuickFilter && option.id !== ''
  );

  // Tổng hợp thương hiệu và số lượng sản phẩm có trong danh mục
  const brandsWithCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of categoryProducts) {
      const names = Array.from(new Set([p.brand, ...(p.brands ?? [])].filter(Boolean)));
      for (const name of names) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([brand, count]) => ({ brand, count }));
  }, [categoryProducts]);

  const brandsInCategory = useMemo(
    () => brandsWithCounts.map((item) => item.brand).sort(),
    [brandsWithCounts]
  );

  // Tổng hợp nhóm thông số kỹ thuật phổ biến trong danh mục đang xem
  const localSpecGroups = useMemo(() => {
    const byLabel = new Map<string, { displayLabel: string; counts: Map<string, number> }>();
    for (const p of categoryProducts) {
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
  }, [categoryProducts]);

  const computedFacets = useMemo(
    () =>
      computeProductFacets(
        categoryProducts,
        serverPageData?.facets.specs?.length ? serverPageData.facets.specs : localSpecGroups
      ),
    [categoryProducts, localSpecGroups, serverPageData?.facets.specs]
  );

  // Chức năng: Lọc sản phẩm theo danh mục con, thương hiệu, nguồn năng lượng, khoảng giá, thông số kỹ thuật, đánh giá, tình trạng và sắp xếp.
  // Liên quan: `FilterToolbar`, `ProductFilterDrawer`, `subCategoryOptions`, `localFilters`.
  // Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
  const visibleProducts = useMemo(() => {
    const matched = categoryProducts.filter((p) => {
      if (selectedQuickFilterOption && !selectedQuickFilterOption.matches(p)) return false;
      return matchesMultiCriteriaFilters(p, localFilters, liveCategories);
    });

    const sorted = [...matched];
    if (localFilters.sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (localFilters.sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else if (localFilters.sortBy === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    }
    return sorted;
  }, [categoryProducts, liveCategories, localFilters, selectedQuickFilterOption]);

  const canUseServerPagination =
    !showCategoryLanding &&
    selectedQuickFilter === '' &&
    featuredCategory.id !== 'do-nghe' &&
    featuredCategory.id !== 'may-han' &&
    (featuredCategory.id === 'tat-ca-ket-qua' ||
      featuredCategory.id === 'deal-hoi-hom-nay' ||
      featuredCategory.id === 'combo-gia-tot' ||
      Boolean(featuredCategory.categoryId && featuredCategory.id === featuredCategory.categoryId));

  useEffect(() => {
    if (!canUseServerPagination) {
      setServerPageData(null);
      return;
    }

    let cancelled = false;
    const priceBounds =
      localFilters.priceRange === 'custom'
        ? { minPrice: localFilters.minPrice, maxPrice: localFilters.maxPrice }
        : localFilters.priceRange === 'under-1m'
          ? { minPrice: 0, maxPrice: 999999 }
          : localFilters.priceRange === '1m-3m'
            ? { minPrice: 1000000, maxPrice: 3000000 }
            : localFilters.priceRange === '3m-6m'
              ? { minPrice: 3000001, maxPrice: 6000000 }
              : localFilters.priceRange === 'over-6m'
                ? { minPrice: 6000001, maxPrice: undefined }
                : { minPrice: undefined, maxPrice: undefined };

    const categoryForQuery =
      featuredCategory.categoryId && featuredCategory.id === featuredCategory.categoryId
        ? featuredCategory.categoryId
        : localFilters.categoryId !== 'all'
          ? localFilters.categoryId
          : undefined;

    const activeBrands = getActiveBrandsList(localFilters);
    const activeSubs = getActiveSubCategoriesList(localFilters, false);
    const activePowerSources = getActivePowerSourcesList(localFilters);
    const activeSpecs = getActiveSpecsList(localFilters);

    void fetchPublicProductsPage({
      q: localFilters.searchQuery.trim() || undefined,
      category: categoryForQuery,
      subCategory: activeSubs.length > 0 ? activeSubs.join('|') : undefined,
      brand: activeBrands.length > 0 ? activeBrands.join('|') : undefined,
      powerSource: activePowerSources.length > 0 ? activePowerSources.join('|') : undefined,
      spec: activeSpecs.length > 0 ? activeSpecs.join('|') : undefined,
      deal: featuredCategory.id === 'deal-hoi-hom-nay',
      combo: featuredCategory.id === 'combo-gia-tot',
      inStock: localFilters.inStockOnly ? true : undefined,
      onSale: localFilters.onSaleOnly ? true : undefined,
      minRating: localFilters.minRating && localFilters.minRating > 0 ? localFilters.minRating : undefined,
      minPrice: priceBounds.minPrice,
      maxPrice: priceBounds.maxPrice,
      sort: localFilters.sortBy,
      page: currentPage,
      limit: ITEMS_PER_PAGE,
    }).then((res) => {
      if (!cancelled && res) {
        setServerPageData(res);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canUseServerPagination,
    currentPage,
    featuredCategory.categoryId,
    featuredCategory.id,
    liveCatalogLoaded,
    localFilters,
  ]);

  // Chức năng: Ưu tiên dùng phân trang phía máy chủ (/api/public/products), dự phòng mượt bằng dữ liệu client.
  // Liên quan: `ITEMS_PER_PAGE`, `currentPage`, `buildPaginationSequence`, `serverPageData`.
  // Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
  const effectiveTotalResults = serverPageData
    ? serverPageData.pagination.total
    : visibleProducts.length;
  const totalPages = Math.max(
    1,
    serverPageData
      ? serverPageData.pagination.totalPages
      : Math.ceil(visibleProducts.length / ITEMS_PER_PAGE)
  );
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedProducts = useMemo(() => {
    if (serverPageData && serverPageData.pagination.page === safeCurrentPage) {
      return serverPageData.items;
    }
    const startIdx = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
    return visibleProducts.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  }, [safeCurrentPage, serverPageData, visibleProducts]);

  const paginationTokens = useMemo(
    () => buildPaginationSequence(safeCurrentPage, totalPages),
    [safeCurrentPage, totalPages]
  );

  // Chức năng: Chuyển sang trang mới và cuộn nhẹ về đầu lưới sản phẩm để người dùng dễ theo dõi.
  // Liên quan: `productGridAnchorRef`, `setCurrentPage`.
  // Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx
  const handleGoToPage = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    setCurrentPage(clamped);
    productGridAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleResetCategoryFilters = () => {
    setLocalFilters(
      createInitialCategoryFilters(
        initialFilters?.subCategory || (initialFilters?.brand && initialFilters.brand !== 'all')
          ? {
              categoryId: initialFilters?.categoryId ?? 'all',
              subCategory: initialFilters?.subCategory ?? '',
              brand: initialFilters?.brand ?? 'all',
            }
          : undefined
      )
    );
    setSelectedQuickFilter('');
    setCurrentPage(1);
  };

  const categoryOverview = findMergedCategoryBySegment(
    featuredCategory.categoryId ?? featuredCategory.id,
    liveCategories,
    liveCatalogLoaded
  )?.description;

  if (showCategoryLanding) {
    return (
      <CategoryLandingPage
        category={featuredCategory}
        overview={
          categoryOverview && categoryOverview !== featuredCategory.tagline
            ? categoryOverview
            : undefined
        }
        brands={brandsInCategory}
        brandOptions={brandsWithCounts}
        subCategories={categoryDirectoryItems}
        onSelectSubCategory={onSelectSubCategory}
        onSelectBrand={(brand) => {
          setLocalFilters((prev) => ({
            ...prev,
            brand,
            selectedBrands: [brand],
          }));
          setCurrentPage(1);
        }}
      />
    );
  }

  const pageTitle = initialFilters?.subCategory
    ? `${featuredCategory.name} / ${initialFilters.subCategory}`
    : featuredCategory.name;

  return (
    <section
      aria-label={`Trang sản phẩm ${featuredCategory.name}`}
      className="mx-auto max-w-[1360px] px-3 py-4 sm:px-6 sm:py-6 lg:px-8"
    >
      {/* Chức năng: Thanh bộ lọc tích hợp mục chọn danh mục con bằng icon thumbnail tròn, các ô thương hiệu và ô tự nhập số tiền. */}
      {/* Liên quan: `FilterToolbar`, `subCategoryOptions`, `selectedQuickFilter`. */}
      {/* Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx */}
      <FilterToolbar
        filters={localFilters}
        availableBrands={serverPageData?.facets.brands.length ? serverPageData.facets.brands : brandsInCategory}
        totalResults={effectiveTotalResults}
        viewMode={viewMode}
        favoriteCount={favoriteIds.length}
        headingTitle={pageTitle}
        sectionIdOverride={`explorer-${featuredCategory.id}`}
        maxPriceLimit={CATALOG_MAX_PRICE}
        hasExtraActiveFilters={selectedQuickFilter !== ''}
        ignoreSubCategoryFilter={Boolean(initialFilters?.subCategory)}
        availableSubCategories={categoryDirectoryItems.map((item) => item.subCategory)}
        availableSpecGroups={serverPageData?.facets.specs?.length ? serverPageData.facets.specs : localSpecGroups}
        facets={computedFacets}
        selectedSubCategory={initialFilters?.subCategory}
        onSelectSubCategory={onSelectSubCategory}
        quickFilterSlot={
          !initialFilters?.subCategory || brandsWithCounts.length > 0 ? (
            <div className="space-y-3 sm:space-y-4">
              {!initialFilters?.subCategory && (
                <div
                  role="tablist"
                  aria-label={`Chọn danh mục con trong ${featuredCategory.name}`}
                  className="flex flex-nowrap overflow-x-auto no-scrollbar items-start justify-start pb-1 sm:flex-wrap sm:justify-center gap-2.5 sm:gap-7"
                >
                  {subCategoryOptions.map((option) => {
                    const selected =
                      option.id === '' ? selectedQuickFilter === '' : selectedQuickFilter === option.id;
                    return (
                      <button
                        key={option.id || 'all-sub'}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() =>
                          setSelectedQuickFilter((current) =>
                            option.id === '' || current === option.id ? '' : option.id
                          )
                        }
                        className={`group relative flex w-[68px] shrink-0 sm:w-[92px] flex-col items-center text-center transition-all duration-200 ease-out cursor-pointer ${
                          selected
                            ? 'opacity-100 grayscale-0'
                            : 'opacity-55 grayscale-[38%] hover:z-10 hover:-translate-y-1.5 hover:scale-105 hover:opacity-100 hover:grayscale-0'
                        }`}
                      >
                        <span
                          className={`flex h-14 w-14 sm:h-[76px] sm:w-[76px] items-center justify-center overflow-hidden bg-transparent p-1 transition-all duration-200 ${
                            selected
                              ? 'scale-105 drop-shadow-[0_6px_12px_rgba(220,38,38,0.28)]'
                              : 'group-hover:brightness-105'
                          }`}
                        >
                          <ProductImage
                            src={option.imageUrl}
                            alt={option.label}
                            visualKind={option.visualKind}
                            accentColor={option.accentColor}
                            compact
                            surface="transparent"
                            loading="lazy"
                            className="h-full w-full"
                          />
                        </span>
                        <span
                          className={`mt-1.5 sm:mt-2 line-clamp-2 text-[11px] sm:text-xs leading-snug transition-colors ${
                            selected
                              ? 'font-bold text-[#DC2626]'
                              : 'font-medium text-[#27272A] group-hover:text-[#0A0A0A]'
                          }`}
                        >
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {brandsWithCounts.length > 0 && (
                <div className={!initialFilters?.subCategory ? 'border-t border-[#F4F4F5] pt-3 sm:pt-4' : ''}>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#18181B] sm:text-sm">
                      Thương hiệu trong danh mục
                    </span>
                    {activeSelectedBrands.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setLocalFilters((prev) => ({
                            ...prev,
                            brand: 'all',
                            selectedBrands: [],
                          }))
                        }
                        className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Xem tất cả hãng
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 border-t border-l border-[#E2E8F0] bg-white sm:grid-cols-3 lg:grid-cols-6">
                    {brandsWithCounts.map(({ brand, count }) => {
                      const isSelected = activeSelectedBrands.includes(brand);
                      return (
                        <button
                          key={brand}
                          type="button"
                          onClick={() =>
                            setLocalFilters((prev) => {
                              const current = getActiveBrandsList(prev);
                              const next = current.includes(brand)
                                ? current.filter((b) => b !== brand)
                                : [brand];
                              return {
                                ...prev,
                                brand: next.length === 1 ? next[0] : 'all',
                                selectedBrands: next,
                              };
                            })
                          }
                          aria-pressed={isSelected}
                          className={`group relative flex min-w-0 flex-col items-center justify-between border-r border-b border-[#E2E8F0] p-2.5 text-center transition-all duration-200 ease-out cursor-pointer sm:p-4 ${
                            isSelected
                              ? 'z-10 bg-[#FEF2F2] text-[#DC2626] opacity-100 grayscale-0 ring-1 ring-inset ring-[#DC2626] shadow-[0_0_14px_rgba(220,38,38,0.2)]'
                              : 'bg-[#FAFAFA] text-[#172033] opacity-55 grayscale-[38%] hover:z-20 hover:-translate-y-1.5 hover:scale-[1.03] hover:border-[#DC2626] hover:bg-white hover:text-[#DC2626] hover:opacity-100 hover:grayscale-0 hover:brightness-105 hover:shadow-[0_0_18px_rgba(220,38,38,0.32),0_10px_22px_-6px_rgba(0,0,0,0.18)]'
                          }`}
                        >
                          <div className="flex aspect-square w-full max-w-[84px] items-center justify-center overflow-hidden bg-white p-1 sm:max-w-[116px] sm:p-2">
                            <BrandTileGraphic brand={brand} />
                          </div>
                          <div className="mt-2 w-full sm:mt-2.5">
                            <span className="block truncate text-xs font-semibold leading-snug sm:text-[13px]">
                              {brand}{' '}
                              <span className="font-normal text-[#64748B] tabular-nums">({count})</span>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : undefined
        }
        onChangeViewMode={onChangeViewMode}
        onOpenFavorites={onOpenFavorites}
        onChangeFilter={setLocalFilters}
        onResetFilters={handleResetCategoryFilters}
        extraFilterSlot={
          localFilters.searchQuery.trim() !== '' ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#52525B]">
                <Search className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                <span>Đang lọc theo từ khóa:</span>
              </span>
              <button
                type="button"
                onClick={() => setLocalFilters((prev) => ({ ...prev, searchQuery: '' }))}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1 font-semibold text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
              >
                <span>“{localFilters.searchQuery.trim()}”</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : undefined
        }
      />

      {effectiveTotalResults === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-[#D4D4D8] bg-white p-10 text-center">
          <h2 className="text-lg font-bold text-[#0A0A0A]">
            Chưa có sản phẩm khớp với điều kiện lọc hiện tại
          </h2>
          <p className="mt-1.5 text-sm text-[#52525B]">
            Bạn hãy thử mở rộng khoảng giá lọc nhanh hoặc nhấn nút xóa lọc để xem lại toàn bộ sản
            phẩm trong mục này.
          </p>
          <button
            type="button"
            onClick={handleResetCategoryFilters}
            className="mt-4 min-h-[44px] rounded-lg bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#DC2626] cursor-pointer"
          >
            Hiển thị tất cả trong mục này
          </button>
        </div>
      ) : (
        <>
          {/* Chức năng: Lưới sản phẩm phân trang tự động tối đa 6 sản phẩm mỗi trang kèm chỉ số trang hiện tại. */}
          {/* Liên quan: `paginatedProducts`, `safeCurrentPage`, `totalPages`, `ProductCard`. */}
          {/* Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx */}
          <div ref={productGridAnchorRef} className="mt-4 sm:mt-6 scroll-mt-[100px] sm:scroll-mt-[132px]">
            <div className="mb-3 sm:mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#0A0A0A]">
                Sản phẩm liên quan ({effectiveTotalResults})
              </h2>
              <span className="text-[11px] sm:text-xs font-medium text-[#52525B]">
                Trang <strong className="font-mono text-[#0A0A0A]">{safeCurrentPage}</strong>/
                <strong className="font-mono text-[#0A0A0A]">{totalPages}</strong> · Hiển thị{' '}
                {paginatedProducts.length} / {effectiveTotalResults} sản phẩm
              </span>
            </div>

            <div
              className={
                viewMode === 'list'
                  ? 'grid grid-cols-1 gap-3 sm:gap-4'
                  : 'grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 sm:gap-5 md:grid-cols-3'
              }
            >
              {paginatedProducts.map((product) => {
                const baseViews = product.viewCount ?? product.reviewCount * 16 + 340;
                const liveViews = baseViews + (extraViewsById[product.id] ?? 0);
                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    viewMode={viewMode}
                    isFavorite={favoriteIds.includes(product.id)}
                    viewCount={liveViews}
                    onViewDetail={onViewDetail}
                    onAddToCart={(item, qty) => onAddToCart(item, item.variants[0], qty)}
                    onBuyNow={(item, qty) => onBuyNow(item, item.variants[0], qty)}
                    onToggleFavorite={onToggleFavorite}
                  />
                );
              })}
            </div>

            {/* Chức năng: Thanh phân trang dạng `< 1 2 3 4 5 ... >` giống ảnh mẫu thứ 3 để chuyển trang sản phẩm. */}
            {/* Liên quan: `paginationTokens`, `safeCurrentPage`, `totalPages`, `handleGoToPage`. */}
            {/* Vị trí: frontend/src/components/catalog/CategoryExplorerPage.tsx */}
            <nav
              aria-label="Phân trang danh sách sản phẩm"
              className="mt-5 sm:mt-7 flex flex-wrap items-center justify-center gap-1 sm:gap-2"
            >
              <button
                type="button"
                onClick={() => handleGoToPage(safeCurrentPage - 1)}
                disabled={safeCurrentPage <= 1}
                aria-label="Trang trước"
                className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              {paginationTokens.map((token, idx) =>
                token === 'ellipsis' ? (
                  <span
                    key={`ellipsis-${idx}`}
                    aria-hidden="true"
                    className="inline-flex h-8 sm:h-9 min-w-[24px] items-center justify-center text-xs sm:text-sm font-semibold text-[#71717A]"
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
                    className={`inline-flex h-8 min-w-[32px] sm:h-9 sm:min-w-[36px] items-center justify-center rounded-full px-2 font-mono text-xs sm:text-sm font-bold transition-all cursor-pointer ${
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
                className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          </div>

        </>
      )}
    </section>
  );
};
