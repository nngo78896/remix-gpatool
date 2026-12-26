/**
 * @file frontend/src/components/catalog/ProductShowcaseSections.tsx
 * Chức năng: Hiển thị các khối sản phẩm nổi bật, bộ lọc combo theo đối tượng/công việc và nhóm Máy hàn.
 * Liên quan: frontend/src/App.tsx, frontend/src/data/products.ts, frontend/src/data/storeShowcase.ts, frontend/src/components/common/ProductImage.tsx, frontend/src/components/catalog/ProductCard.tsx.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */

import React, { useMemo, useState } from 'react';
import { ArrowRight, Zap } from 'lucide-react';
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
import { SectionHeadingBar } from '../common/SectionHeadingBar';
import { MemberPrivilegeBanner } from './MemberPrivilegeBanner';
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

function matchesDrillVoltage(product: Product, voltageLabel: string): boolean {
  const voltage = voltageLabel.trim().toLowerCase();
  if (doesProductMatchSubLabel(product, `Máy khoan pin ${voltage}`)) {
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

  return searchText.includes(voltage);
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
    tabs: ['Tất cả', '10.8V', '12V', '14.4V', '18V', '20V', '40V'],
    matchProduct: (p, tab) => {
      const isCordlessDrill =
        p.featuredGroup === 'may-khoan-pin' || doesProductMatchSubLabel(p, 'Máy Khoan Pin');
      const isElectricDrill =
        p.powerSource === 'dien' &&
        p.subCategory.toLowerCase().includes('khoan') &&
        p.name.toLowerCase().includes('máy khoan');
      if (!isCordlessDrill && !isElectricDrill) return false;
      if (tab === 'Tất cả') return true;
      return matchesDrillVoltage(p, tab);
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
  favoriteIds: string[];
  extraViewsById: Record<string, number>;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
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
  favoriteIds,
  extraViewsById,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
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
  const [activeWeldingSection, setActiveWeldingSection] = useState<'machines' | 'accessories'>(
    'machines'
  );
  const isComboBand = config.id === 'combo-gia-tot';
  const isDrillBand = config.id === 'khu-may-khoan-pin';
  const isWeldingBand = config.id === 'khu-may-han';
  const activeConfig =
    isWeldingBand && activeWeldingSection === 'accessories'
      ? WELDING_ACCESSORY_CONFIG
      : config;

  // Chức năng: Lọc tối đa 8 sản phẩm phù hợp với `activeTab` hiện tại.
  // Liên quan: `config.matchProduct` và `liveProducts`.
  // Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
  const items = useMemo(
    () =>
      liveProducts
        .filter((product) => activeConfig.matchProduct(product, activeTab))
        .slice(0, activeConfig.maxProducts ?? 8),
    [activeConfig, activeTab, liveProducts]
  );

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

  const activeFilterLabel = activeTab;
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
              className="group relative flex min-h-[280px] w-full shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#27272A] bg-[#101012] p-5 text-center text-white shadow-md transition-all hover:border-[#DC2626]/75 hover:shadow-lg lg:min-h-[380px] lg:w-[248px] xl:w-[264px] cursor-pointer"
            >
              <img
                src={PUBLIC_IMAGES.bannerPromoVacuum}
                alt="Máy hút bụi công nghiệp GPA Tools"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.05]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#101012]/92 via-[#101012]/20 to-[#101012]/92"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-[#DC2626] via-[#FBBF24] to-[#DC2626]"
              />

              <div className="relative z-10 flex flex-col items-center">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#FBBF24]">
                  Chuyên dụng nhà xưởng
                </span>
                <h3 className="mt-1 text-xl font-black uppercase leading-[1.08] tracking-tight text-white sm:text-2xl">
                  Máy hút bụi
                  <span className="block text-[#FDE047]">công nghiệp</span>
                </h3>

                <div className="mt-2.5 inline-flex items-baseline gap-1 rounded-full bg-[#FBBF24] px-3.5 py-1 text-[#111113] shadow-sm">
                  <span className="text-[10px] font-extrabold uppercase">Chỉ từ</span>
                  <span className="font-mono text-lg font-black leading-none tracking-tight tabular-nums">
                    1.19
                  </span>
                  <span className="text-[11px] font-black">TR</span>
                </div>
              </div>

              <div className="relative z-10 flex flex-col items-center gap-2 pt-20 sm:pt-28">
                <p className="text-[11px] font-semibold text-[#E4E4E7]">
                  Giao lắp tận nơi · Bảo hành 12–24 tháng
                </p>
                <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full bg-white py-1 pl-5 pr-1.5 text-xs font-black uppercase tracking-wide text-[#111113] shadow-sm transition-colors group-hover:bg-[#DC2626] group-hover:text-white">
                  <span>Mua ngay</span>
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DC2626] text-white transition-colors group-hover:bg-white group-hover:text-[#DC2626]">
                    <ArrowRight className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
                  </span>
                </span>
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
            <SectionHeadingBar
              title={config.title}
              className="mb-3 sm:mb-4"
              rightSlot={
                <a
                  href={groupUrl}
                  onClick={(e) => {
                    e.preventDefault();
                    onExploreGroup(activeConfig.featuredGroupId);
                  }}
                  className="inline-flex min-h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-[#D4D4D8] bg-white px-3.5 py-1.5 text-xs font-bold text-[#0A0A0A] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] sm:min-h-[38px] sm:px-4 sm:text-[13px]"
                >
                  Xem tất cả
                </a>
              }
            />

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

            {!isComboBand && (
              <div
                role="tablist"
                aria-label={
                  isDrillBand
                    ? 'Chọn hiệu năng điện áp máy khoan pin'
                    : `Chọn nhanh trong mục ${config.title}`
                }
                className="mb-4 sm:mb-5 flex flex-nowrap overflow-x-auto no-scrollbar items-start justify-start pb-1 sm:flex-wrap sm:justify-center gap-2.5 sm:gap-6"
              >
                {tabThumbnails.map(({ tab, thumb }) => {
                  const selected = activeTab === tab;
                  if (isDrillBand) {
                    const caption = tab === 'Tất cả' ? 'Tất cả' : `Khoan ${tab}`;
                    return (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() =>
                          setActiveTab(selected && tab !== 'Tất cả' ? 'Tất cả' : tab)
                        }
                        className="group flex w-[68px] shrink-0 cursor-pointer flex-col items-center text-center sm:w-[82px]"
                      >
                        <span
                          className={`flex h-14 w-14 items-center justify-center rounded-full border-2 font-['Barlow_Condensed','Plus_Jakarta_Sans',sans-serif] text-[18px] font-extrabold tracking-tight tabular-nums transition-all duration-200 sm:h-[68px] sm:w-[68px] sm:text-[21px] ${
                            selected
                              ? 'border-[#DC2626] bg-[#DC2626] text-white shadow-[0_6px_16px_rgba(220,38,38,0.28)] ring-4 ring-[#DC2626]/12'
                              : 'border-[#E4E4E7] bg-white text-[#18181B] shadow-2xs group-hover:-translate-y-0.5 group-hover:border-[#DC2626] group-hover:bg-[#FEF2F2] group-hover:text-[#DC2626]'
                          }`}
                        >
                          {tab === 'Tất cả' ? (
                            <span className="font-sans text-[11px] font-bold sm:text-xs">
                              Tất cả
                            </span>
                          ) : (
                            tab
                          )}
                        </span>
                        <span
                          className={`mt-1.5 line-clamp-1 text-[10.5px] leading-tight transition-colors sm:text-xs ${
                            selected
                              ? 'font-bold text-[#DC2626]'
                              : 'font-medium text-[#3F3F46] group-hover:text-[#0A0A0A]'
                          }`}
                        >
                          {caption}
                        </span>
                      </button>
                    );
                  }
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
                        className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 transition-all duration-200 sm:h-[68px] sm:w-[68px] ${
                          selected
                            ? 'border-2 border-[#DC2626] shadow-[0_6px_16px_rgba(220,38,38,0.20)] ring-4 ring-[#DC2626]/10'
                            : 'border border-[#E4E4E7] shadow-[0_2px_10px_rgba(10,10,10,0.06)] group-hover:-translate-y-0.5 group-hover:border-[#DC2626] group-hover:shadow-[0_6px_14px_rgba(10,10,10,0.12)]'
                        }`}
                      >
                        <ProductImage
                          src={thumb.imageUrl}
                          alt={thumb.alt}
                          visualKind={thumb.visualKind}
                          accentColor={thumb.accentColor}
                          compact
                          surface="transparent"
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
                        isFavorite={favoriteIds.includes(product.id)}
                        viewCount={liveViews}
                        onViewDetail={onSelectProduct}
                        onAddToCart={onAddToCart}
                        onBuyNow={onBuyNow}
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
  favoriteIds: string[];
  extraViewsById: Record<string, number>;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
  onToggleFavorite: (productId: string) => void;
  onExploreGroup: (featuredGroupId: string) => void;
}

/**
 * Chức năng: Render các khối `SHOWCASE_BANDS` theo thứ tự trang chủ; Máy hàn và Phụ kiện hàn dùng chung một khu vực chọn tab.
 * Liên quan: `SHOWCASE_BANDS`, `ShowcaseBand`, `PUBLIC_IMAGES`, `frontend/src/App.tsx`.
 * Vị trí: frontend/src/components/catalog/ProductShowcaseSections.tsx
 */
export const ProductShowcaseSections: React.FC<ProductShowcaseSectionsProps> = ({
  favoriteIds,
  extraViewsById,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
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

  const formatZoneDisplayTitle = (rawTitle: string): string => {
    const cleaned = rawTitle
      .replace(/^\s*trang\s+chủ\s*[-–—:|·•]?\s*/i, '')
      .trim();
    return cleaned || 'Sản phẩm nổi bật';
  };

  return (
    <div aria-label="Chuỗi danh mục máy móc nổi bật">
      {activeZone && activeZoneProducts.length > 0 && (
        <section
          id="khu-trung-bay-noi-bat"
          aria-label="Khu vực trưng bày sản phẩm trang chủ"
          className="scroll-mt-[100px] sm:scroll-mt-[124px] mx-auto max-w-[1360px] px-3 py-3 sm:px-6 sm:py-4 lg:px-8"
        >
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3 sm:p-5">
            <SectionHeadingBar
              title={formatZoneDisplayTitle(activeZone.title)}
              subtitle={activeZone.subtitle || undefined}
              className="mb-3 sm:mb-4"
              rightSlot={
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
                  className="inline-flex min-h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-[#D4D4D8] bg-white px-3.5 py-1.5 text-xs font-bold text-[#0A0A0A] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] sm:min-h-[38px] sm:px-4 sm:text-[13px] cursor-pointer"
                >
                  Xem tất cả
                </button>
              }
            />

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
                      <span>{formatZoneDisplayTitle(zone.title)}</span>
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
                      isFavorite={favoriteIds.includes(product.id)}
                      viewCount={liveViews}
                      onViewDetail={onSelectProduct}
                      onAddToCart={onAddToCart}
                      onBuyNow={onBuyNow}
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
                className="group relative flex min-h-[146px] w-full flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-[#27272A] bg-[#101012] px-5 py-5 text-left text-white shadow-md transition-all hover:border-[#DC2626]/75 hover:shadow-lg sm:min-h-[172px] sm:flex-row sm:items-center sm:px-9 sm:py-6 cursor-pointer"
              >
                <img
                  src={PUBLIC_IMAGES.bannerPromoDrillSale}
                  alt="Máy khoan pin không chổi than chính hãng"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-right transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#101012] via-[#101012]/92 via-48% to-[#101012]/20"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 h-full w-1.5 bg-[#DC2626]"
                />

                <div className="relative z-10 max-w-xl space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#FBBF24]">
                    <Zap className="h-3.5 w-3.5 fill-[#FBBF24] text-[#FBBF24]" aria-hidden="true" />
                    <span>Động cơ không chổi than 12V – 21V</span>
                  </div>

                  <div className="relative inline-block py-0.5 pr-3 sm:pr-4">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 left-0 h-3 w-3 border-t-2 border-l-2 border-white/60"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-0 bottom-0 h-3 w-3 border-r-2 border-b-2 border-[#DC2626]"
                    />
                    <h3 className="pl-2.5 text-lg font-black uppercase leading-[1.1] tracking-tight text-white sm:text-2xl">
                      Siêu sale máy khoan pin chính hãng
                    </h3>
                  </div>

                  <p className="text-xs font-medium text-[#E4E4E7] sm:text-sm">
                    Makita · DeWalt · Milwaukee · Dekton — Tặng kèm mũi khoan, bảo hành 12–36 tháng.
                  </p>
                </div>

                <span className="relative z-10 inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2.5 self-start rounded-full bg-[#DC2626] py-1.5 pl-5 pr-2 text-xs font-black uppercase tracking-wide text-white shadow-[0_6px_20px_rgba(220,38,38,0.4)] transition-all group-hover:bg-[#EF4444] sm:self-center">
                  <span>Khám phá ngay</span>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#DC2626] transition-transform duration-200 group-hover:translate-x-0.5">
                    <ArrowRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  </span>
                </span>
              </button>
            </section>
          )}

          <ShowcaseBand
            config={band}
            favoriteIds={favoriteIds}
            extraViewsById={extraViewsById}
            onSelectProduct={onSelectProduct}
            onAddToCart={onAddToCart}
            onBuyNow={onBuyNow}
            onToggleFavorite={onToggleFavorite}
            onExploreGroup={onExploreGroup}
          />

          {/* Banner quảng cáo đặt ngay bên dưới mục Combo Giá tốt */}
          {band.id === 'combo-gia-tot' && (
            <MemberPrivilegeBanner
              onViewDeals={() => onExploreGroup('deal-hoi-hom-nay')}
            />
          )}

        </React.Fragment>
      ))}
    </div>
  );
};
