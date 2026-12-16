/**
 * @file frontend/src/components/catalog/ProductShowcaseSections.tsx
 * Chức năng: Hiển thị các khối sản phẩm nổi bật, bộ lọc combo theo đối tượng/công việc và nhóm Máy hàn.
 * Liên quan: frontend/src/App.tsx, frontend/src/data/products.ts, frontend/src/data/storeShowcase.ts, frontend/src/components/common/ProductImage.tsx, frontend/src/components/catalog/ProductCard.tsx.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */

import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Layers, Zap } from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { isZoneScheduleActive, useLiveCatalog } from '../../data/liveCatalog';
import { FEATURED_CATEGORIES_16 } from '../../data/storeShowcase';
import { Product, VisualKind } from '../../types/store';
import {
  buildMergedFeaturedCategories,
  doesProductMatchSubLabel,
  hasBrandMembership,
  hasCategoryMembership,
} from '../../utils/categoryHierarchy';
import { getFeaturedCategoryUrl } from '../../utils/seoUrls';
import { ProductImage } from '../common/ProductImage';
import { ProductCard } from './ProductCard';

/**
 * Chức năng: Khai báo cấu trúc cấu hình cho một khối danh mục trưng bày (tiêu đề, nhóm nổi bật, các mục con và hàm lọc sản phẩm).
 * Liên quan: Mảng `SHOWCASE_BANDS` và component `ShowcaseBand` bên dưới.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */
interface ShowcaseConfig {
  id: string;
  title: string;
  featuredGroupId: string;
  tabs: string[];
  maxProducts?: number;
  matchProduct: (p: Product, activeTab: string) => boolean;
}

/**
 * Chức năng: Ánh xạ màu nhấn đại diện cho từng nhãn thương hiệu hoặc dòng máy để icon thumbnail tròn dễ phân biệt trực quan.
 * Liên quan: Hàm `resolveTabThumbnail` bên dưới.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */
const TAB_ACCENT_COLORS: Record<string, string> = {
  Makita: '#0D9488',
  DeWalt: '#EAB308',
  Milwaukee: '#DC2626',
  Bosch: '#2563EB',
  Dekton: '#0284C7',
  Hukan: '#EA580C',
  Total: '#0F766E',
  Stanley: '#D97706',
  Yupai: '#16A34A',
  DCA: '#059669',
  'Máy hàn Que': '#EA580C',
  'Máy hàn Mig': '#2563EB',
  'Máy hàn Tig': '#DC2626',
  'Máy cắt plasma': '#0EA5E9',
  'Biến thế hàn': '#0F766E',
  'Máy hàn laser': '#7C3AED',
  'Phụ kiện Que': '#EA580C',
  'Phụ kiện Tig': '#DC2626',
  'Phụ kiện Mig': '#2563EB',
  'Cắt Plasma': '#0EA5E9',
  'PK Laser': '#7C3AED',
  'Bộ tuýp cờ lê': '#0F766E',
  'Kìm & Tua vít': '#D97706',
  'Hộp đồ nghề': '#DC2626',
  'Đo lường & Thang': '#16A34A',
};

interface DrillQuickFilter {
  id: string;
  label: string;
  group: 'performance' | 'power' | 'type';
  voltage?: string;
  powerSource?: Product['powerSource'];
  keywords?: string[];
  popular?: boolean;
}

const DRILL_QUICK_FILTERS: DrillQuickFilter[] = [
  { id: 'performance-40v', label: 'Máy Khoan Pin 40V', group: 'performance', voltage: '40v' },
  { id: 'performance-10-8v', label: 'Máy Khoan Pin 10.8V', group: 'performance', voltage: '10.8v' },
  { id: 'performance-12v', label: 'Máy Khoan Pin 12V', group: 'performance', voltage: '12v' },
  { id: 'performance-14-4v', label: 'Máy Khoan Pin 14.4V', group: 'performance', voltage: '14.4v' },
  { id: 'performance-18v', label: 'Máy Khoan Pin 18V', group: 'performance', voltage: '18v' },
  { id: 'performance-20v', label: 'Máy Khoan Pin 20V', group: 'performance', voltage: '20v' },
  { id: 'power-battery', label: 'Dùng pin', group: 'power', powerSource: 'pin' },
  { id: 'power-electric', label: 'Dùng điện', group: 'power', powerSource: 'dien' },
  {
    id: 'type-battery-hammer',
    label: 'Máy Khoan Búa Dùng Pin',
    group: 'type',
    keywords: ['khoan búa'],
  },
  { id: 'type-steel', label: 'Máy khoan sắt', group: 'type', keywords: ['sắt'] },
  { id: 'type-popular', label: 'Máy Khoan Bán Chạy', group: 'type', popular: true },
  { id: 'type-wall', label: 'Máy khoan tường', group: 'type', keywords: ['khoan tường'] },
  { id: 'type-hammer', label: 'Máy Khoan Búa', group: 'type', keywords: ['khoan búa'] },
  { id: 'type-bench', label: 'Máy Khoan Bàn', group: 'type', keywords: ['khoan bàn'] },
  { id: 'type-rock', label: 'Máy khoan đá', group: 'type', keywords: ['khoan đá'] },
  { id: 'type-wood', label: 'Máy Khoan Gỗ', group: 'type', keywords: ['khoan gỗ', 'gỗ'] },
  { id: 'type-impact', label: 'Máy Khoan Động Lực', group: 'type', keywords: ['khoan động lực'] },
  { id: 'type-angle', label: 'Máy Khoan Góc', group: 'type', keywords: ['khoan góc'] },
  {
    id: 'type-concrete',
    label: 'Máy Khoan Bê Tông',
    group: 'type',
    keywords: ['khoan bê tông', 'bê tông'],
  },
  { id: 'type-kit', label: 'Bộ Máy Khoan', group: 'type', keywords: ['combo khoan', 'bộ khoan'] },
  { id: 'type-magnetic', label: 'Máy khoan từ', group: 'type', keywords: ['khoan từ'] },
];

const DRILL_FILTER_GROUP_LABELS: Record<DrillQuickFilter['group'], string> = {
  performance: 'Hiệu năng',
  power: 'Nguồn điện',
  type: 'Dòng máy',
};

function matchesDrillQuickFilter(product: Product, filter: DrillQuickFilter): boolean {
  if (filter.powerSource) return product.powerSource === filter.powerSource;
  if (filter.popular) return true;
  if (filter.voltage && doesProductMatchSubLabel(product, `Máy khoan pin ${filter.voltage}`)) {
    return true;
  }

  const searchText = [
    product.name,
    product.subCategory,
    ...(product.subCategories ?? []),
    product.showcaseTag,
    product.versionLabel,
    product.shortSummary,
    product.description,
    product.recommendedFor,
    product.highlights.powerOrVoltage,
    product.highlights.performance,
    ...product.variants.map((variant) => variant.label),
    ...product.specs.map((spec) => `${spec.label} ${spec.value}`),
  ]
    .join(' ')
    .toLowerCase();

  if (filter.voltage) return searchText.includes(filter.voltage);
  return filter.keywords?.some((keyword) => searchText.includes(keyword)) ?? false;
}

const WELDING_ACCESSORY_CONFIG: ShowcaseConfig = {
  id: 'phu-kien-han-tab',
  title: 'Phụ kiện hàn',
  featuredGroupId: 'phu-kien-may-han',
  tabs: ['Tất cả', 'Phụ kiện Que', 'Phụ kiện Tig', 'Phụ kiện Mig', 'Cắt Plasma', 'PK Laser'],
  matchProduct: (product, tab) => {
    if (product.featuredGroup !== 'phu-kien-may-han') return false;
    if (tab === 'Tất cả') return true;
    return (product.showcaseTag ?? '').toLowerCase() === tab.toLowerCase();
  },
};

/**
 * Chức năng: Chọn sản phẩm đại diện (ưu tiên sản phẩm có ảnh chụp thực tế) cho từng mục lọc để làm icon thumbnail tròn.
 * Liên quan: `liveProducts`, `FEATURED_CATEGORIES_16` (frontend/src/data/storeShowcase.ts), `ProductImage` (frontend/src/components/common/ProductImage.tsx).
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */
function resolveTabThumbnail(
  config: ShowcaseConfig,
  tab: string,
  productsPool: Product[],
  groupFallback?: { imageUrl?: string; visualKind: VisualKind; accentColor: string }
): {
  imageUrl?: string;
  visualKind: VisualKind;
  accentColor: string;
  alt: string;
} {
  const candidates = productsPool.filter((p) => config.matchProduct(p, tab));
  const preferred = candidates.find((p) => Boolean(p.imageUrl)) ?? candidates[0];
  const accentColor =
    TAB_ACCENT_COLORS[tab] ?? groupFallback?.accentColor ?? '#DC2626';

  if (preferred) {
    return {
      imageUrl: preferred.imageUrl ?? (tab === 'Tất cả' ? groupFallback?.imageUrl : undefined),
      visualKind: preferred.visualKind,
      accentColor,
      alt: preferred.name,
    };
  }

  return {
    imageUrl: groupFallback?.imageUrl,
    visualKind: groupFallback?.visualKind ?? 'drill',
    accentColor,
    alt: `${config.title} - ${tab}`,
  };
}

/**
 * Chức năng: Danh sách khối sản phẩm nổi bật hiển thị trên trang chủ Storefront.
 * Liên quan: `ProductShowcaseSections` và `ShowcaseBand` bên dưới; dữ liệu `STORE_PRODUCTS` ở frontend/src/data/products.ts.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */
const SHOWCASE_BANDS: ShowcaseConfig[] = [
  {
    id: 'combo-gia-tot',
    title: 'Combo Giá tốt',
    featuredGroupId: 'combo-gia-tot',
    tabs: ['Tất cả'],
    maxProducts: 4,
    matchProduct: (p, tab) => {
      const inComboPool =
        p.isCombo ||
        (hasCategoryMembership(p, 'dung-cu-dung-pin') &&
          p.variants.some(
            (v) =>
              v.label.toLowerCase().includes('bộ') || v.label.toLowerCase().includes('combo')
          ));
      return inComboPool && tab === 'Tất cả';
    },
  },
  {
    id: 'khu-may-han',
    title: 'Máy hàn',
    featuredGroupId: 'may-han',
    tabs: [
      'Tất cả',
      'Máy hàn Que',
      'Máy hàn Mig',
      'Máy hàn Tig',
      'Máy cắt plasma',
      'Biến thế hàn',
      'Máy hàn laser',
    ],
    matchProduct: (p, tab) => {
      const isWelder =
        p.featuredGroup === 'may-han' ||
        (hasCategoryMembership(p, 'may-han-phu-kien') && p.featuredGroup !== 'phu-kien-may-han');
      if (!isWelder) return false;
      if (tab === 'Tất cả') return true;
      return (
        (p.showcaseTag ?? '').toLowerCase() === tab.toLowerCase() ||
        doesProductMatchSubLabel(p, tab) ||
        p.subCategory.toLowerCase().includes(tab.replace('Máy ', '').toLowerCase())
      );
    },
  },
  {
    id: 'khu-may-khoan-pin',
    title: 'Máy khoan pin',
    featuredGroupId: 'may-khoan-pin',
    tabs: ['Tất cả', 'Makita', 'DeWalt', 'Dekton', 'Hukan', 'Total', 'Milwaukee', 'Bosch'],
    matchProduct: (p, tab) => {
      const isCordlessDrill =
        p.featuredGroup === 'may-khoan-pin' || doesProductMatchSubLabel(p, 'Máy Khoan Pin');
      const isElectricDrill =
        p.powerSource === 'dien' &&
        p.subCategory.toLowerCase().includes('khoan') &&
        p.name.toLowerCase().includes('máy khoan');
      if (!isCordlessDrill && !isElectricDrill) return false;
      if (tab === 'Tất cả') return true;
      return hasBrandMembership(p, tab);
    },
  },
  {
    id: 'khu-may-siet-bulong',
    title: 'Máy siết bulong',
    featuredGroupId: 'may-siet-bulong',
    tabs: ['Tất cả', 'Makita', 'Dekton', 'Hukan', 'Yupai', 'Milwaukee', 'DeWalt'],
    matchProduct: (p, tab) => {
      const isWrench =
        p.featuredGroup === 'may-siet-bulong' ||
        doesProductMatchSubLabel(p, 'Máy Vặn Bu Lông Dùng Pin');
      if (!isWrench) return false;
      if (tab === 'Tất cả') return true;
      return hasBrandMembership(p, tab);
    },
  },
  {
    id: 'khu-may-hut-bui',
    title: 'Máy hút bụi',
    featuredGroupId: 'may-hut-bui',
    tabs: ['Tất cả', 'Stanley', 'Dekton', 'DeWalt', 'Hukan', 'DCA'],
    maxProducts: 4,
    matchProduct: (p, tab) => {
      const isVacuum =
        p.featuredGroup === 'may-hut-bui' ||
        doesProductMatchSubLabel(p, 'Máy Hút Bụi Dùng Pin');
      if (!isVacuum) return false;
      if (tab === 'Tất cả') return true;
      return hasBrandMembership(p, tab);
    },
  },
  {
    id: 'khu-dung-cu-do-nghe',
    title: 'Dụng cụ, Đồ nghề',
    featuredGroupId: 'do-nghe',
    tabs: ['Tất cả', 'Bộ tuýp cờ lê', 'Kìm & Tua vít', 'Hộp đồ nghề', 'Đo lường & Thang'],
    matchProduct: (p, tab) => {
      const inPool =
        p.featuredGroup === 'do-nghe' ||
        p.featuredGroup === 'thang-nhom' ||
        hasCategoryMembership(p, 'dung-cu-cam-tay') ||
        hasCategoryMembership(p, 'thiet-bi-kiem-tra-do-luong');
      if (!inPool) return false;
      if (tab === 'Tất cả') return true;
      return (
        (p.showcaseTag ?? '').toLowerCase() === tab.toLowerCase() ||
        doesProductMatchSubLabel(p, tab)
      );
    },
  },
];

/**
 * Chức năng: Khai báo kiểu props truyền cho từng khối `ShowcaseBand`.
 * Liên quan: `ProductShowcaseSections` bên dưới và các callback xử lý giỏ hàng, so sánh, yêu thích trong `frontend/src/App.tsx`.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */
interface ShowcaseBandProps {
  config: ShowcaseConfig;
  compareIds: string[];
  favoriteIds: string[];
  extraViewsById: Record<string, number>;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
  onToggleCompare: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onExploreGroup: (featuredGroupId: string) => void;
}

/**
 * Chức năng: Render một khối sản phẩm kèm dải icon thumbnail tròn đại diện cho từng mục lọc và lưới thẻ `ProductCard`.
 * Liên quan: `resolveTabThumbnail`, `ProductImage`, `ProductCard`, `FEATURED_CATEGORIES_16`.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */
const ShowcaseBand: React.FC<ShowcaseBandProps> = ({
  config,
  compareIds,
  favoriteIds,
  extraViewsById,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleCompare,
  onToggleFavorite,
  onExploreGroup,
}) => {
  // Chức năng: Lưu mục lọc đang được chọn (mặc định là 'Tất cả').
  // Liên quan: Danh sách nút icon thumbnail tròn bên dưới và `items` được lọc qua `useMemo`.
  // Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
  const {
    products: liveProducts,
    categories: liveCategories,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();
  const [activeTab, setActiveTab] = useState<string>('Tất cả');
  const [selectedDrillFilterId, setSelectedDrillFilterId] = useState('all');
  const [activeWeldingSection, setActiveWeldingSection] = useState<'machines' | 'accessories'>(
    'machines'
  );
  const isComboBand = config.id === 'combo-gia-tot';
  const isDrillBand = config.id === 'khu-may-khoan-pin';
  const isWeldingBand = config.id === 'khu-may-han';
  const drillFilterTrackRef = useRef<HTMLDivElement | null>(null);
  const activeConfig =
    isWeldingBand && activeWeldingSection === 'accessories'
      ? WELDING_ACCESSORY_CONFIG
      : config;

  const selectedDrillFilter = DRILL_QUICK_FILTERS.find(
    (filter) => filter.id === selectedDrillFilterId
  );

  // Chức năng: Lọc tối đa 8 sản phẩm phù hợp với `activeTab` hiện tại.
  // Liên quan: `config.matchProduct` và `liveProducts`.
  // Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
  const items = useMemo(() => {
    let matched = liveProducts.filter(
      (product) =>
        activeConfig.matchProduct(product, activeTab) &&
        (!isDrillBand ||
          !selectedDrillFilter ||
          matchesDrillQuickFilter(product, selectedDrillFilter))
    );

    if (selectedDrillFilter?.popular) {
      matched = matched.sort(
        (left, right) =>
          (right.viewCount ?? right.reviewCount * 16 + 340) -
            (left.viewCount ?? left.reviewCount * 16 + 340) ||
          right.rating - left.rating
      );
    }

    return matched.slice(0, activeConfig.maxProducts ?? 8);
  }, [activeConfig, activeTab, isDrillBand, liveProducts, selectedDrillFilter]);

  // Chức năng: Lấy thông tin chuyên mục gốc để tạo đường dẫn "Xem tất cả" chuẩn SEO và thumbnail dự phòng.
  // Liên quan: `FEATURED_CATEGORIES_16` (frontend/src/data/storeShowcase.ts) và `getFeaturedCategoryUrl` (frontend/src/utils/seoUrls.ts).
  // Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
  const mergedFeatured = buildMergedFeaturedCategories(liveCategories, liveCatalogLoaded);
  const groupMeta =
    mergedFeatured.find((c) => c.id === activeConfig.featuredGroupId) ??
    FEATURED_CATEGORIES_16.find((c) => c.id === activeConfig.featuredGroupId);
  const groupUrl = groupMeta
    ? getFeaturedCategoryUrl(groupMeta)
    : `/${activeConfig.featuredGroupId}`;

  // Chức năng: Tính sẵn thumbnail đại diện cho từng mục con trong `config.tabs`.
  // Liên quan: Hàm `resolveTabThumbnail` ở trên.
  // Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
  const tabThumbnails = useMemo(
    () =>
      activeConfig.tabs.map((tab) => ({
        tab,
        thumb: resolveTabThumbnail(activeConfig, tab, liveProducts, groupMeta),
      })),
    [activeConfig, groupMeta, liveProducts]
  );

  const scrollDrillFilters = (direction: 'left' | 'right') => {
    const track = drillFilterTrackRef.current;
    if (!track) return;
    track.scrollBy({
      left: direction === 'left' ? -track.clientWidth * 0.75 : track.clientWidth * 0.75,
      behavior: 'smooth',
    });
  };

  const renderDrillFilter = (filter: DrillQuickFilter) => {
    const selected = selectedDrillFilterId === filter.id;
    return (
      <button
        key={filter.id}
        type="button"
        aria-pressed={selected}
        onClick={() =>
          setSelectedDrillFilterId((current) => (current === filter.id ? 'all' : filter.id))
        }
        className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
          selected
            ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
            : 'border-[#D4D4D8] bg-white text-[#3F3F46] hover:border-[#DC2626] hover:text-[#DC2626]'
        }`}
      >
        {filter.label}
      </button>
    );
  };

  const activeFilterLabel =
    isDrillBand && selectedDrillFilter ? selectedDrillFilter.label : activeTab;
  const isVacuumVerticalBand = config.id === 'khu-may-hut-bui';

  return (
    <section
      id={config.id}
      aria-label={config.title}
      className="scroll-mt-[100px] sm:scroll-mt-[124px] mx-auto max-w-[1360px] px-3 py-3 sm:px-6 sm:py-4 lg:px-8"
    >
      <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3 sm:p-5">
        {/* Chức năng: Bố cục linh hoạt hỗ trợ đặt banner dọc bên trái cho mục Máy hút bụi (tương tự ảnh mẫu 2). */}
        {/* Liên quan: `isVacuumVerticalBand`, nút MUA NGAY gọi `onExploreGroup('may-hut-bui')`. */}
        {/* Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx */}
        <div
          className={
            isVacuumVerticalBand
              ? 'flex flex-col gap-3.5 sm:gap-5 lg:flex-row lg:items-stretch'
              : undefined
          }
        >
          {/* Chức năng: Banner dọc bên trái chuyên mục Máy hút bụi (giống bố cục ảnh mẫu 2). */}
          {/* Liên quan: `onExploreGroup('may-hut-bui')`, `PUBLIC_IMAGES.pressureWasher` và sản phẩm máy hút bụi. */}
          {/* Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx */}
          {isVacuumVerticalBand && (
            <button
              type="button"
              onClick={() => onExploreGroup(config.featuredGroupId)}
              className="group relative flex w-full shrink-0 flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-b from-[#3E2716] via-[#26180E] to-[#111827] p-3.5 sm:p-4 text-center text-white shadow-sm transition-transform hover:-translate-y-0.5 lg:w-[235px] xl:w-[255px] cursor-pointer"
            >
              <div>
                <h3 className="text-lg sm:text-2xl font-extrabold leading-tight tracking-tight text-white">
                  Máy Hút Bụi
                  <span className="block">Công Nghiệp</span>
                </h3>

                <div className="mx-auto mt-2 sm:mt-3 inline-flex items-baseline gap-1 rounded-full bg-[#FEF9C3] px-3 sm:px-3.5 py-0.5 sm:py-1 text-[#0A0A0A] shadow-xs">
                  <span className="text-[10px] sm:text-[11px] font-bold">Chỉ từ</span>
                  <span className="font-mono text-base sm:text-xl font-black tracking-tight tabular-nums">
                    1.19
                  </span>
                  <span className="text-[11px] sm:text-xs font-extrabold">Triệu</span>
                </div>

                <div className="mt-2 space-y-0.5 text-[11px] sm:text-xs font-semibold text-white/95">
                  <div>Giao - Lắp tận nơi</div>
                  <div>Bảo hành 12–24 tháng</div>
                </div>
              </div>

              {/* Chức năng: Hình sản phẩm minh họa đặt giữa banner dọc. */}
              {/* Liên quan: `ProductImage` (loại `vacuum`) ở frontend/src/components/common/ProductImage.tsx. */}
              {/* Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx */}
              <div className="my-2.5 sm:my-4 flex flex-1 items-center justify-center">
                <div className="aspect-square w-24 sm:w-36 overflow-hidden rounded-2xl border border-white/15 bg-white p-1.5 sm:p-2 shadow-lg lg:w-44">
                  <ProductImage
                    alt="Máy hút bụi công nghiệp GPA Tools"
                    visualKind="vacuum"
                    accentColor="#0284C7"
                    surface="white"
                    className="h-full w-full"
                  />
                </div>
              </div>

              {/* Chức năng: Nút CTA "MUA NGAY" nổi bật ở đáy banner dọc theo ảnh mẫu 2. */}
              {/* Liên quan: `onExploreGroup('may-hut-bui')`. */}
              {/* Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx */}
              <div className="mx-auto border-y border-white/75 px-3.5 sm:px-4 py-1 text-xs sm:text-sm font-black tracking-wider text-white uppercase transition-colors group-hover:bg-white group-hover:text-[#0A0A0A]">
                MUA NGAY
              </div>
            </button>
          )}

          {/* Chức năng: Cột nội dung chính của khối (tiêu đề, dải thumbnail tròn và lưới ProductCard). */}
          {/* Liên quan: `ShowcaseBand` và `isVacuumVerticalBand`. */}
          {/* Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx */}
          <div className="min-w-0 flex-1">
            {/* Chức năng: Thanh đầu khối hiển thị tiêu đề danh mục và liên kết "Xem tất cả". */}
            {/* Liên quan: `config.title`, `groupUrl`, callback `onExploreGroup`. */}
            {/* Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx */}
            <div className="mb-3 sm:mb-4 flex items-center justify-between gap-2 sm:gap-3 border-b border-[#F4F4F5] pb-2.5 sm:pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-5 sm:h-6 w-1 sm:w-1.5 shrink-0 rounded-full bg-[#DC2626]" aria-hidden="true" />
                <h2 className="truncate text-base font-bold text-[#0A0A0A] sm:text-xl">{config.title}</h2>
              </div>

              <a
                href={groupUrl}
                onClick={(e) => {
                  e.preventDefault();
                  onExploreGroup(activeConfig.featuredGroupId);
                }}
                className="inline-flex shrink-0 items-center whitespace-nowrap text-xs sm:text-sm font-semibold text-[#DC2626] hover:underline cursor-pointer"
              >
                Xem tất cả →
              </a>
            </div>

            {isWeldingBand && (
              <div
                role="tablist"
                aria-label="Chọn Máy hàn hoặc Phụ kiện hàn"
                className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-[#F4F4F5] p-1"
              >
                {([
                  { id: 'machines', label: 'Máy hàn' },
                  { id: 'accessories', label: 'Phụ kiện hàn' },
                ] as const).map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    role="tab"
                    aria-selected={activeWeldingSection === section.id}
                    onClick={() => {
                      setActiveWeldingSection(section.id);
                      setActiveTab('Tất cả');
                    }}
                    className={`min-h-10 sm:min-h-11 rounded-lg px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-bold transition-colors ${
                      activeWeldingSection === section.id
                        ? 'bg-white text-[#DC2626] shadow-sm'
                        : 'text-[#52525B] hover:bg-white/70 hover:text-[#0A0A0A]'
                    }`}
                  >
                    {section.label}
                  </button>
                ))}
              </div>
            )}

            {isDrillBand && (
              <div
                role="group"
                aria-label="Lọc nhanh máy khoan"
                className="mb-4 flex min-w-0 items-center gap-1"
              >
                <button
                  type="button"
                  onClick={() => scrollDrillFilters('left')}
                  aria-label="Cuộn bộ lọc sang trái"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#DC2626]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <div
                  ref={drillFilterTrackRef}
                  className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1 no-scrollbar"
                >
                  <button
                    type="button"
                    aria-pressed={selectedDrillFilterId === 'all'}
                    onClick={() => setSelectedDrillFilterId('all')}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                      selectedDrillFilterId === 'all'
                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                        : 'border-[#D4D4D8] bg-white text-[#3F3F46] hover:border-[#DC2626] hover:text-[#DC2626]'
                    }`}
                  >
                    Tất cả
                  </button>
                  {(['performance', 'power', 'type'] as const).map((group) => (
                    <React.Fragment key={group}>
                      <span className="mx-1 h-5 w-px shrink-0 bg-[#E4E4E7]" aria-hidden="true" />
                      <span className="shrink-0 text-[10px] font-bold text-[#71717A]">
                        {DRILL_FILTER_GROUP_LABELS[group]}
                      </span>
                      {DRILL_QUICK_FILTERS.filter((filter) => filter.group === group).map(
                        renderDrillFilter
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => scrollDrillFilters('right')}
                  aria-label="Cuộn bộ lọc sang phải"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#DC2626]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {!isComboBand && (
              <div
                role="tablist"
                aria-label={`Chọn nhanh trong mục ${config.title}`}
                className="mb-4 sm:mb-5 flex flex-nowrap overflow-x-auto no-scrollbar items-start justify-start pb-1 sm:flex-wrap sm:justify-center gap-2.5 sm:gap-6"
              >
                {tabThumbnails.map(({ tab, thumb }) => {
                  const selected = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() =>
                        setActiveTab(selected && tab !== 'Tất cả' ? 'Tất cả' : tab)
                      }
                      className="group flex w-[66px] shrink-0 cursor-pointer flex-col items-center text-center sm:w-[88px]"
                    >
                      <span
                        className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 transition-all duration-200 sm:h-16 sm:w-16 ${
                          selected
                            ? 'border-2 border-[#DC2626] shadow-[0_6px_16px_rgba(220,38,38,0.18)] ring-4 ring-[#DC2626]/10'
                            : 'border border-[#E4E4E7] shadow-[0_2px_10px_rgba(10,10,10,0.07)] group-hover:-translate-y-0.5 group-hover:border-[#DC2626] group-hover:shadow-[0_6px_14px_rgba(10,10,10,0.12)]'
                        }`}
                      >
                        <ProductImage
                          src={thumb.imageUrl}
                          alt={thumb.alt}
                          visualKind={thumb.visualKind}
                          accentColor={thumb.accentColor}
                          compact
                          surface="white"
                          loading="lazy"
                          className="h-full w-full rounded-full"
                        />
                      </span>
                      <span
                        className={`mt-1.5 line-clamp-2 text-[10.5px] leading-tight transition-colors sm:text-xs ${
                          selected
                            ? 'font-bold text-[#DC2626]'
                            : 'font-medium text-[#27272A] group-hover:text-[#0A0A0A]'
                        }`}
                      >
                        {tab}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Chức năng: Lưới thẻ sản phẩm `ProductCard` khớp với mục thumbnail đang chọn (3 cột trên màn hình rộng khi có banner dọc). */}
            {/* Liên quan: `ProductCard` (frontend/src/components/catalog/ProductCard.tsx) và state `items`. */}
            {/* Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx */}
            {items.length === 0 ? (
              <div className="rounded-xl bg-[#FAFAFA] py-8 text-center text-sm text-[#52525B]">
                Hiện chưa có sản phẩm khớp với mục{' '}
                <strong className="text-[#0A0A0A]">{activeFilterLabel}</strong>.{' '}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('Tất cả');
                    setSelectedDrillFilterId('all');
                  }}
                  className="font-semibold text-[#DC2626] underline cursor-pointer"
                >
                  Xem tất cả trong {activeConfig.title}
                </button>
              </div>
            ) : (
              <div
                className={
                  isVacuumVerticalBand
                    ? 'grid grid-cols-2 gap-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4'
                    : 'grid grid-cols-2 gap-2 sm:gap-5 md:grid-cols-3 xl:grid-cols-4'
                }
              >
                {items.map((product) => {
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
                        onAddToCart={onAddToCart}
                        onBuyNow={onBuyNow}
                        onToggleCompare={onToggleCompare}
                        onToggleFavorite={onToggleFavorite}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

/**
 * Chức năng: Khai báo props cấp trang cho chuỗi danh mục trưng bày sản phẩm `ProductShowcaseSections`.
 * Liên quan: `ShowcaseBand` ở trên và `frontend/src/App.tsx`.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */
interface ProductShowcaseSectionsProps {
  compareIds: string[];
  favoriteIds: string[];
  extraViewsById: Record<string, number>;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
  onToggleCompare: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onExploreGroup: (featuredGroupId: string) => void;
}

/**
 * Chức năng: Render các khối `SHOWCASE_BANDS` theo thứ tự trang chủ; Máy hàn và Phụ kiện hàn dùng chung một khu vực chọn tab.
 * Liên quan: `SHOWCASE_BANDS`, `ShowcaseBand`, `PUBLIC_IMAGES`, `frontend/src/App.tsx`.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */
export const ProductShowcaseSections: React.FC<ProductShowcaseSectionsProps> = ({
  compareIds,
  favoriteIds,
  extraViewsById,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleCompare,
  onToggleFavorite,
  onExploreGroup,
}) => {
  const { products: liveProducts, merchandisingZones } = useLiveCatalog();
  const [selectedZoneKey, setSelectedZoneKey] = useState<string>('');

  const activeHomepageZones = useMemo(
    () =>
      merchandisingZones
        .filter(
          (zone) =>
            (zone.scope === 'homepage' || zone.scope === 'campaign') &&
            isZoneScheduleActive(zone) &&
            zone.productIds.length > 0
        )
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [merchandisingZones]
  );

  const activeZone = useMemo(() => {
    if (activeHomepageZones.length === 0) return null;
    return (
      activeHomepageZones.find((z) => z.key === selectedZoneKey) ?? activeHomepageZones[0]
    );
  }, [activeHomepageZones, selectedZoneKey]);

  const activeZoneProducts = useMemo(() => {
    if (!activeZone) return [];
    const byId = new Map(liveProducts.map((p) => [p.id, p]));
    return activeZone.productIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => Boolean(p))
      .slice(0, activeZone.maxItems || 8);
  }, [activeZone, liveProducts]);

  return (
    <div aria-label="Chuỗi danh mục máy móc nổi bật">
      {activeZone && activeZoneProducts.length > 0 && (
        <section
          id="khu-trung-bay-noi-bat"
          aria-label="Khu vực trưng bày sản phẩm trang chủ"
          className="scroll-mt-[100px] sm:scroll-mt-[124px] mx-auto max-w-[1360px] px-3 py-3 sm:px-6 sm:py-4 lg:px-8"
        >
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3 sm:p-5">
            <div className="mb-3 sm:mb-4 flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-[#F4F4F5] pb-2.5 sm:pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-5 sm:h-6 w-1 sm:w-1.5 shrink-0 rounded-full bg-[#DC2626]" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="flex items-center gap-1.5 sm:gap-2 text-base font-bold text-[#0A0A0A] sm:text-xl">
                    <Layers className="h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                    <span className="truncate">{activeZone.title}</span>
                  </h2>
                  {activeZone.subtitle && (
                    <p className="mt-0.5 text-[11px] sm:text-xs text-[#52525B]">{activeZone.subtitle}</p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onExploreGroup(
                    activeZone.targetCategoryId ||
                      (activeZone.autoRule === 'discounted'
                        ? 'deal-hoi-hom-nay'
                        : 'tat-ca-ket-qua')
                  )
                }
                className="inline-flex shrink-0 items-center whitespace-nowrap text-xs font-semibold text-[#DC2626] hover:underline sm:text-sm cursor-pointer"
              >
                Xem tất cả →
              </button>
            </div>

            {activeHomepageZones.length > 1 && (
              <div
                role="tablist"
                aria-label="Chọn khu vực trưng bày"
                className="mb-3.5 sm:mb-4 flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-2 pb-1 sm:pb-0"
              >
                {activeHomepageZones.map((zone) => {
                  const selected = zone.key === activeZone.key;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedZoneKey(zone.key)}
                      className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                          : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46] hover:border-[#DC2626] hover:text-[#DC2626]'
                      }`}
                    >
                      <span>{zone.title}</span>
                      <span className="ml-1.5 font-mono text-[11px] tabular-nums opacity-75">
                        ({zone.productIds.length})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
              {activeZoneProducts.map((product) => {
                const baseViews = product.viewCount ?? product.reviewCount * 16 + 340;
                const liveViews = baseViews + (extraViewsById[product.id] ?? 0);
                return (
                  <div key={`${activeZone.id}-${product.id}`} className="min-w-0">
                    <ProductCard
                      product={product}
                      isCompared={compareIds.includes(product.id)}
                      isFavorite={favoriteIds.includes(product.id)}
                      viewCount={liveViews}
                      onViewDetail={onSelectProduct}
                      onAddToCart={onAddToCart}
                      onBuyNow={onBuyNow}
                      onToggleCompare={onToggleCompare}
                      onToggleFavorite={onToggleFavorite}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
      {SHOWCASE_BANDS.map((band) => (
        <React.Fragment key={band.id}>
          {/* Chức năng: Chuyển banner quảng bá Máy khoan pin (ảnh 1) đặt ngay phía trên mục Máy siết bulong. */}
          {/* Liên quan: Khối `khu-may-siet-bulong`, nhóm `may-khoan-pin`, `PUBLIC_IMAGES.cordlessDrill`, callback `onExploreGroup('may-khoan-pin')`. */}
          {/* Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx */}
          {band.id === 'khu-may-siet-bulong' && (
            <section
              aria-label="Banner ưu đãi Máy khoan pin"
              className="mx-auto max-w-[1360px] px-3 py-2 sm:px-6 lg:px-8"
            >
              <button
                type="button"
                onClick={() => onExploreGroup('may-khoan-pin')}
                className="promo-banner-animate group relative mx-auto flex w-full max-w-[920px] flex-col items-start justify-between gap-2.5 sm:gap-3.5 rounded-2xl border border-[#FDE047]/45 bg-gradient-to-r from-[#0A0A0A] via-[#18181B] to-[#991B1B] px-3.5 py-2.5 text-left text-white shadow-sm transition-all hover:shadow-md sm:flex-row sm:items-center sm:px-6 sm:py-3 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="hidden h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-white sm:block">
                    <img
                      src={PUBLIC_IMAGES.cordlessDrill}
                      alt="Máy khoan pin không chổi than chính hãng"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="promo-badge-blink inline-flex items-center gap-1 rounded bg-[#DC2626] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase">
                      <Zap className="h-3 w-3 shrink-0 text-[#FDE047]" aria-hidden="true" />
                      <span>ĐỘNG CƠ KHÔNG CHỔI THAN 12V – 21V</span>
                    </div>
                    <h3 className="mt-1 text-xs sm:text-base font-extrabold tracking-tight text-white">
                      Siêu Sale Máy Khoan Pin Chính Hãng — Makita · DeWalt · Milwaukee · Dekton
                    </h3>
                    <p className="mt-0.5 text-[11px] text-white/80 sm:text-xs">
                      Tặng kèm mũi khoan đa năng · Bảo hành 12–36 tháng · Đổi mới 15 ngày nếu lỗi kỹ thuật
                    </p>
                  </div>
                </div>

                <span className="promo-badge-blink inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#FDE047] px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-extrabold text-[#7F1D1D] shadow-xs transition-colors group-hover:bg-white group-hover:text-[#DC2626]">
                  <span>Khám phá ngay</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            </section>
          )}

          <ShowcaseBand
            config={band}
            compareIds={compareIds}
            favoriteIds={favoriteIds}
            extraViewsById={extraViewsById}
            onSelectProduct={onSelectProduct}
            onAddToCart={onAddToCart}
            onBuyNow={onBuyNow}
            onToggleCompare={onToggleCompare}
            onToggleFavorite={onToggleFavorite}
            onExploreGroup={onExploreGroup}
          />

        </React.Fragment>
      ))}
    </div>
  );
};
