/**
 * @file src/components/layout/Header.tsx
 * @description Thanh đầu trang thiết kế theo cấu trúc Sydney Tools kết hợp thương hiệu GPA (Gia Phúc Ân) Tools:
 * 1. Thanh Promo Banner nhỏ gọn trên cùng: Thông báo khuyến mãi chớp nhoáng & miễn phí vận chuyển (có nút xem ưu đãi & nút đóng).
 * 2. Top Bar (nền đen #141414): 6 cam kết có icon trắng + chữ trắng căn giữa.
 * 3. Main Header (nền đỏ #CC0000, sticky):
 *    - Trái: Logo chữ (G) + chữ GPA TOOLS® in nghiêng đậm màu trắng.
 *    - Giữa: Thanh tìm kiếm nâng cao nền trắng rộng (nhập từ 1 ký tự xổ ngay danh sách gợi ý Thương hiệu, Danh mục, Sản phẩm kèm ảnh + hiệu ứng đổ bóng, bo góc mềm mại; không có kết quả hiển thị "Hiện tại chưa có sản phẩm").
 *    - Phải: Tài khoản + Giỏ hàng (icon xe đẩy trên, tổng tiền phía dưới).
 * 4. Sub-nav Bar (nền đen #0A0A0A): Điều hướng Danh mục, Thương hiệu, Ưu đãi, Tư vấn kỹ thuật, So sánh, Hotline.
 * [FE-26] Purpose: Displays navigation, live search suggestions, and global storefront actions.
 * Related: App.tsx, data/categories.ts, data/products.ts, BrandThumb.tsx, ProductImage.tsx.
*/

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  ChevronRight,
  Clock,
  FileCheck2,
  Flame,
  Home,
  Layers,
  LayoutGrid,
  Mail,
  MapPin,
  Menu,
  Newspaper,
  PackageSearch,
  Phone,
  PhoneCall,
  PlayCircle,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  X,
} from 'lucide-react';
import { FEATURED_8_BRANDS } from '../../data/categories';
import { useLiveCatalog } from '../../data/liveCatalog';
import { Product, VisualKind } from '../../types/store';
import {
  buildMergedFeaturedCategories,
  buildMergedStoreCategories,
} from '../../utils/categoryHierarchy';
import { formatVND, normalizeVietnameseText } from '../../utils/formatters';
import { BrandThumb } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';
import { SplitPrice } from '../common/SplitPrice';

/**
 * [FE-26-S01] Purpose: Defines the props contract for header.
 * Related: App.tsx, data/categories.ts, data/products.ts, BrandThumb.tsx, ProductImage.tsx.
 * File: src/components/layout/Header.tsx.
 */
interface HeaderProps {
  totalCartItems: number;
  cartSubtotal: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onSelectProduct: (product: Product) => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectBrand: (brand: string) => void;
  onOpenCart: () => void;
  onGoHome: () => void;
  onOpenGuides: () => void;
  onOpenAdvisor: () => void;
  onOpenCatalogue: () => void;
  onOpenStoreLocations: () => void;
  onOpenNews: () => void;
  onNavigateSection: (sectionId: string) => void;
  onQuickDeals: () => void;
}

/**
 * Đường dẫn logo tròn chính thức của thương hiệu GPA (Gia Phúc Ân) Tools.
 */
export const GPA_ROUND_LOGO_SRC = '/assets/aistudio/Thi_t_k__ch_a_c__t_n_08ed3828.png';

/**
 * Biểu tượng Logo tròn bánh răng chính thức của thương hiệu GPA (Gia Phúc Ân) Tools (nền ngoài trong suốt, không viền trắng bọc ngoài).
 */
export const GpaLogoMark: React.FC<{
  className?: string;
  variant?: 'default' | 'onRed';
  logoSrc?: string;
}> = ({ className = 'h-12 w-12', variant = 'default', logoSrc }) => (
  <img
    src={logoSrc || GPA_ROUND_LOGO_SRC}
    alt="Logo GPA Tools"
    width={1964}
    height={1964}
    loading="eager"
    decoding="sync"
    className={`${className} object-contain select-none ${
      variant === 'onRed'
        ? 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.28)]'
        : 'drop-shadow-[0_1px_3px_rgba(0,0,0,0.16)]'
    }`}
  />
);

/**
 * Chữ thương hiệu GPA TOOLS® (tiêu đề chính) với kiểu dáng chữ TOOLS® chuẩn 100% theo ảnh mẫu,
 * đi kèm dòng chữ phụ GIA PHÚC ÂN bên dưới.
 */
export const GpaHeaderWordmark: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <span className={`inline-flex flex-col items-center leading-none select-none ${className}`}>
    <svg
      viewBox="0 0 286 35"
      className="h-[12px] w-auto min-[420px]:h-[15px] sm:h-[21px] lg:h-[23px]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="GPA TOOLS®"
    >
      <g transform="translate(6, 0) skewX(-13.5)">
        {/* Chữ GPA đồng bộ độ dày, độ nghiêng và bo góc với TOOLS */}
        {/* G */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 10 3 H 25 C 27.6 3 29 4.5 29 7.2 V 11.2 H 20.6 V 9.4 C 20.6 8.9 20.2 8.6 19.5 8.6 H 11.8 C 10.7 8.6 10.1 9.2 10.1 10.3 V 23.7 C 10.1 24.8 10.7 25.4 11.8 25.4 H 19.6 C 20.5 25.4 21.0 24.9 21.0 23.9 V 20.4 H 15.2 V 15.2 H 29 V 24.6 C 29 28.9 26.2 31 21.6 31 H 9.8 C 4.2 31 1.4 28.2 1.4 23.2 V 10.8 C 1.4 5.8 4.2 3 10 3 Z"
          fill="#FFFFFF"
        />
        {/* P */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 33.5 3 H 51.2 C 55.6 3 58.2 5.4 58.2 9.8 V 14.8 C 58.2 19.2 55.6 21.6 51.2 21.6 H 41.8 V 31 H 33.5 V 3 Z M 41.8 8.8 V 15.8 H 48.6 C 49.6 15.8 50.2 15.2 50.2 14.1 V 10.5 C 50.2 9.4 49.6 8.8 48.6 8.8 H 41.8 Z"
          fill="#FFFFFF"
        />
        {/* A */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 67.2 3 H 80.8 L 88.2 31 H 79.6 L 78.2 25.2 H 68.4 L 67.0 31 H 58.5 L 67.2 3 Z M 71.9 9.4 L 69.7 19.6 H 76.9 L 74.7 9.4 H 71.9 Z"
          fill="#FFFFFF"
        />

        {/* Chữ TOOLS thiết kế đúng 100% nét, tỷ lệ, bo góc và khe cắt L-S như ảnh mẫu */}
        {/* T */}
        <path
          d="M 100.5 3 H 131.5 V 9.1 H 120.7 V 31 H 111.5 V 9.1 H 100.5 V 3 Z"
          fill="#FFFFFF"
        />
        {/* O thứ 1 */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 142.8 3 H 153.2 C 159.4 3 163.0 6.5 163.0 12.6 V 21.4 C 163.0 27.5 159.4 31 153.2 31 H 142.8 C 136.6 31 133.0 27.5 133.0 21.4 V 12.6 C 133.0 6.5 136.6 3 142.8 3 Z M 145.6 9.3 C 143.3 9.3 142.2 10.6 142.2 13.0 V 21.0 C 142.2 23.4 143.3 24.7 145.6 24.7 H 150.4 C 152.7 24.7 153.8 23.4 153.8 21.0 V 13.0 C 153.8 10.6 152.7 9.3 150.4 9.3 H 145.6 Z"
          fill="#FFFFFF"
        />
        {/* O thứ 2 */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 174.8 3 H 185.2 C 191.4 3 195.0 6.5 195.0 12.6 V 21.4 C 195.0 27.5 191.4 31 185.2 31 H 174.8 C 168.6 31 165.0 27.5 165.0 21.4 V 12.6 C 165.0 6.5 168.6 3 174.8 3 Z M 177.6 9.3 C 175.3 9.3 174.2 10.6 174.2 13.0 V 21.0 C 174.2 23.4 175.3 24.7 177.6 24.7 H 182.4 C 184.7 24.7 185.8 23.4 185.8 21.0 V 13.0 C 185.8 10.6 184.7 9.3 182.4 9.3 H 177.6 Z"
          fill="#FFFFFF"
        />
        {/* L (chân ngang nối sát chừa khe hở nhỏ trước S giống ảnh mẫu) */}
        <path
          d="M 198.5 3 H 207.7 V 24.9 H 225.2 V 31 H 198.5 V 3 Z"
          fill="#FFFFFF"
        />
        {/* S (thanh ngang trên thẳng, bụng tròn và thanh đáy nối khít khe hở với L) */}
        <path
          d="M 259.5 3 H 236.5 C 230.8 3 227.6 6.4 227.6 11.2 C 227.6 15.6 230.3 18.2 235.8 19.3 L 245.5 21.1 C 248.4 21.7 249.4 22.5 249.4 23.5 C 249.4 24.5 248.4 25.0 246.2 25.0 H 227.5 V 31 H 248.4 C 254.6 31 258.2 27.6 258.2 22.3 C 258.2 17.8 255.3 15.2 249.8 14.1 L 240.0 12.2 C 237.2 11.6 236.2 10.9 236.2 10.0 C 236.2 9.2 237.2 8.8 239.2 8.8 H 259.5 V 3 Z"
          fill="#FFFFFF"
        />
      </g>

      {/* Ký hiệu ® góc trên bên phải chữ S */}
      <g transform="translate(269, 4)">
        <circle cx="6" cy="6" r="5" stroke="#FFFFFF" strokeWidth="1.25" />
        <text
          x="6"
          y="8.4"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Inter, system-ui, sans-serif"
          fontSize="6.6"
          fontWeight="800"
        >
          R
        </text>
      </g>
    </svg>
    <span className="mt-0.5 text-center text-[6px] font-bold tracking-[0.15em] text-white/95 uppercase min-[420px]:text-[7px] min-[420px]:tracking-[0.18em] sm:text-[8.5px] sm:tracking-[0.22em] lg:text-[9px]">
      GIA PHÚC ÂN
    </span>
  </span>
);

/**
 * [FE-26-S02] Purpose: Renders the header interface and connects its props to storefront behavior.
 * Related: App.tsx, data/categories.ts, data/products.ts, BrandThumb.tsx, ProductImage.tsx.
 * File: src/components/layout/Header.tsx.
 */
export const Header: React.FC<HeaderProps> = ({
  totalCartItems,
  cartSubtotal,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onSelectProduct,
  onSelectCategory,
  onSelectBrand,
  onOpenCart,
  onGoHome,
  onOpenGuides,
  onOpenAdvisor,
  onOpenCatalogue,
  onOpenStoreLocations,
  onOpenNews,
  onNavigateSection,
  onQuickDeals,
}) => {
  const {
    products: liveProducts,
    categories: liveCategories,
    brands: liveBrands,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hotlineOpen, setHotlineOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const searchWrapperRef = useRef<HTMLDivElement | null>(null);
  const hotlineWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleMenuKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleMenuKeyDown);
    return () => window.removeEventListener('keydown', handleMenuKeyDown);
  }, [mobileMenuOpen]);

  const trimmedQuery = searchQuery.trim();
  const normalizedQuery = normalizeVietnameseText(trimmedQuery);
  const hasQuery = trimmedQuery.length > 0;
  const isSingleCharacterQuery = Array.from(normalizedQuery).length === 1;
  const showSuggestions = searchFocused && hasQuery;

  // Tổng hợp danh sách thương hiệu chuẩn để gợi ý
  const allBrands = useMemo(() => {
    return Array.from(
      new Set([
        ...liveBrands.map((b) => b.name),
        ...FEATURED_8_BRANDS,
        ...liveProducts.map((p) => p.brand),
      ])
    );
  }, [liveBrands, liveProducts]);

  // Gợi ý Danh mục, Sản phẩm và Thương hiệu ngay từ ký tự đầu tiên theo bố cục ảnh mẫu 4
  const searchResults = useMemo(() => {
    if (!hasQuery) {
      return {
        products: [] as Product[],
        popularCategories: [] as {
          id: string;
          name: string;
          isFeatured: boolean;
          imageUrl?: string;
          visualKind: VisualKind;
          accentColor?: string;
        }[],
        brands: [] as string[],
      };
    }

    const matchesTokenOrSubstring = (text: string) => {
      const norm = normalizeVietnameseText(text);
      if (!isSingleCharacterQuery) return norm.includes(normalizedQuery);
      return norm.startsWith(normalizedQuery) || norm.split(/\s+/).some((w) => w.startsWith(normalizedQuery));
    };

    // 1. Danh mục gợi ý (hỗ trợ cả truy vấn 1 ký tự như 'm')
    const mergedFeatured = buildMergedFeaturedCategories(liveCategories, liveCatalogLoaded);
    const mergedStoreCats = buildMergedStoreCategories(liveCategories, liveCatalogLoaded);

    const resolveCategoryThumb = (catId: string, preferredImg?: string, fallbackKind: VisualKind = 'drill') => {
      if (preferredImg) return { imageUrl: preferredImg, visualKind: fallbackKind };
      const matchedProd = liveProducts.find(
        (p) =>
          Boolean(p.imageUrl) &&
          (p.categoryId === catId ||
            p.featuredGroup === catId ||
            (p.categoryIds ?? []).includes(catId) ||
            normalizeVietnameseText(p.subCategory) === normalizeVietnameseText(catId))
      );
      return {
        imageUrl: matchedProd?.imageUrl,
        visualKind: matchedProd?.visualKind ?? fallbackKind,
      };
    };

    const featuredMatches = mergedFeatured
      .filter((cat) => matchesTokenOrSubstring(`${cat.name} ${cat.tagline}`))
      .map((cat) => {
        const thumb = resolveCategoryThumb(cat.id, cat.imageUrl, cat.visualKind);
        return {
          id: cat.id,
          name: cat.name,
          isFeatured: true,
          imageUrl: thumb.imageUrl,
          visualKind: thumb.visualKind,
          accentColor: cat.accentColor,
          score: normalizeVietnameseText(cat.name).startsWith(normalizedQuery) ? 2 : 1,
        };
      });

    const storeCategoryMatches = mergedStoreCats
      .filter((cat) => {
        if (cat.id === 'mua-sam-theo-thuong-hieu') return false;
        return matchesTokenOrSubstring(`${cat.name} ${cat.shortName}`);
      })
      .map((cat) => {
        const thumb = resolveCategoryThumb(cat.id, undefined, cat.visualKind);
        return {
          id: cat.id,
          name: cat.shortName || cat.name,
          isFeatured: false,
          imageUrl: thumb.imageUrl,
          visualKind: thumb.visualKind,
          accentColor: undefined as string | undefined,
          score: normalizeVietnameseText(cat.shortName || cat.name).startsWith(normalizedQuery) ? 2 : 1,
        };
      });

    const subCategoryMatches = liveCategories
      .filter((cat) => {
        if (cat.level < 2) return false;
        return matchesTokenOrSubstring(cat.name);
      })
      .map((cat) => {
        const thumb = resolveCategoryThumb(cat.id, cat.imageUrl, 'drill');
        return {
          id: cat.id,
          name: cat.name,
          isFeatured: false,
          imageUrl: thumb.imageUrl,
          visualKind: thumb.visualKind,
          accentColor: undefined as string | undefined,
          score: normalizeVietnameseText(cat.name).startsWith(normalizedQuery) ? 2 : 1,
        };
      });

    const seenNames = new Set<string>();
    const popularCategories: {
      id: string;
      name: string;
      isFeatured: boolean;
      imageUrl?: string;
      visualKind: VisualKind;
      accentColor?: string;
      score: number;
    }[] = [...featuredMatches, ...storeCategoryMatches, ...subCategoryMatches]
      .sort((a, b) => b.score - a.score)
      .filter((item) => {
        const key = normalizeVietnameseText(item.name);
        if (seenNames.has(key)) return false;
        seenNames.add(key);
        return true;
      })
      .slice(0, 6);

    // 2. Sản phẩm gợi ý
    const products = liveProducts
      .map((product) => {
        const nameNorm = normalizeVietnameseText(product.name);
        const subNorm = normalizeVietnameseText(
          `${product.subCategory} ${(product.subCategories ?? []).join(' ')}`
        );
        const brandNorm = normalizeVietnameseText(product.brand);
        const skuText = normalizeVietnameseText(product.variants.map((v) => v.sku).join(' '));

        let priority = 0;
        if (nameNorm.startsWith(normalizedQuery)) priority = 4;
        else if (
          isSingleCharacterQuery
            ? nameNorm.split(/\s+/).some((w) => w.startsWith(normalizedQuery)) ||
              brandNorm.startsWith(normalizedQuery)
            : nameNorm.includes(normalizedQuery)
        ) {
          priority = 3;
        } else if (
          !isSingleCharacterQuery &&
          (subNorm.includes(normalizedQuery) || brandNorm.includes(normalizedQuery))
        ) {
          priority = 2;
        } else if (!isSingleCharacterQuery && skuText.includes(normalizedQuery)) {
          priority = 1;
        }

        return { product, priority };
      })
      .filter((entry) => entry.priority > 0)
      .sort((a, b) => b.priority - a.priority || b.product.reviewCount - a.product.reviewCount)
      .map((entry) => entry.product)
      .slice(0, 6);

    // 3. Thương hiệu gợi ý
    const brands = allBrands
      .filter((brand) =>
        isSingleCharacterQuery
          ? normalizeVietnameseText(brand).startsWith(normalizedQuery)
          : normalizeVietnameseText(brand).includes(normalizedQuery)
      )
      .slice(0, 4);

    return { products, popularCategories, brands };
  }, [
    allBrands,
    hasQuery,
    isSingleCharacterQuery,
    liveCatalogLoaded,
    liveCategories,
    liveProducts,
    normalizedQuery,
  ]);

  const totalMatches =
    searchResults.products.length +
    searchResults.popularCategories.length +
    searchResults.brands.length;

  // Đóng danh sách gợi ý khi click ra ngoài hoặc bấm phím Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(event.target as Node)
      ) {
        setSearchFocused(false);
      }
      if (
        hotlineWrapperRef.current &&
        !hotlineWrapperRef.current.contains(event.target as Node)
      ) {
        setHotlineOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchFocused(false);
        setHotlineOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLinkClick = (action: () => void) => {
    setMobileMenuOpen(false);
    action();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchFocused(false);
    onSearchSubmit(searchQuery);
  };

  return (
    <>
      {/* 1. Dải nền đỏ trơn trên cùng */}
      <div aria-hidden="true" className="h-2.5 bg-[#CC0000] sm:h-3" />

      {/* 2. Thanh Header chính màu đỏ (#CC0000) + Thanh điều hướng phụ phía dưới (cố định khi cuộn) */}
      <header className="sticky top-0 z-40 shadow-md">
        <div className="bg-[#CC0000] text-white">
          <div className="mx-auto flex min-h-[58px] max-w-[1360px] flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-2.5 py-1.5 sm:gap-3 sm:px-6 lg:min-h-[80px] lg:flex-nowrap lg:gap-5 lg:px-8">
            {/* Trái: Tên thương hiệu GPA TOOLS® (đã ẩn logo tròn) */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                onGoHome();
              }}
              aria-label="Trang chủ GPA Tools — Gia Phúc Ân"
              className="group inline-flex shrink-0 items-center transition-opacity hover:opacity-90"
            >
              <GpaHeaderWordmark />
            </a>

            {/* Giữa: Ô tìm kiếm nâng cao + Danh sách gợi ý tức thì (bo góc mềm mại & đổ bóng) */}
            <div
              ref={searchWrapperRef}
              className="relative order-3 w-full lg:order-2 lg:flex-1"
            >
              <form
                onSubmit={handleFormSubmit}
                role="search"
                aria-label="Tìm kiếm công cụ và thiết bị"
                className="flex w-full items-stretch"
              >
                <div className="flex h-9 w-full overflow-hidden rounded-lg bg-white shadow-sm focus-within:ring-2 focus-within:ring-[#0A0A0A] sm:h-11">
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => {
                      onSearchChange(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="Tìm kiếm sản phẩm, thương hiệu..."
                    aria-expanded={showSuggestions}
                    aria-autocomplete="list"
                    className="h-full min-w-0 w-full bg-white px-3 text-xs text-[#0A0A0A] placeholder:text-[#71717A] focus:outline-none sm:px-3.5 sm:text-sm"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label="Xóa từ khóa tìm kiếm"
                      className="flex h-full items-center justify-center px-2 text-[#71717A] hover:text-[#0A0A0A] cursor-pointer sm:px-2.5"
                    >
                      <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    aria-label="Tìm kiếm"
                    className="flex h-full w-10 shrink-0 items-center justify-center border-l border-[#E4E4E7] bg-white text-[#CC0000] hover:bg-[#FEF2F2] transition-colors cursor-pointer sm:w-12"
                  >
                    <Search className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.3} aria-hidden="true" />
                  </button>
                </div>
              </form>

              {/* Hộp gợi ý tìm kiếm tức thì (hiệu ứng đổ bóng + bo góc mềm mại) */}
              {showSuggestions && (
                <div
                  role="listbox"
                  aria-label="Gợi ý tìm kiếm sản phẩm và thương hiệu"
                  className="absolute right-0 left-0 top-[calc(100%+6px)] z-50 max-h-[70dvh] overflow-y-auto rounded-xl border border-[#E4E4E7] bg-white p-2.5 text-[#0A0A0A] shadow-[0_20px_48px_rgba(10,10,10,0.22)] sm:top-[calc(100%+8px)] sm:p-4"
                >
                  {totalMatches === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626]">
                        <PackageSearch className="h-6 w-6" aria-hidden="true" />
                      </div>
                      <p className="mt-3 text-base font-bold text-[#0A0A0A]">
                        Hiện tại chưa có sản phẩm
                      </p>
                      <p className="mt-1 text-xs text-[#52525B]">
                        Không tìm thấy thiết bị, thương hiệu hoặc danh mục khớp với “{searchQuery}”.
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSearchChange('')}
                          className="rounded-lg border border-[#D4D4D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
                        >
                          Xóa từ khóa
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            onOpenAdvisor();
                          }}
                          className="rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
                        >
                          Nhờ kỹ thuật viên tìm hộ
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* 1. Danh mục gợi ý (2 cột kèm ảnh thu nhỏ giống ảnh mẫu 4) */}
                      {searchResults.popularCategories.length > 0 && (
                        <div>
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#18181B]">
                            <LayoutGrid className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                            <span>Danh mục gợi ý</span>
                          </div>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {searchResults.popularCategories.map((cat) => (
                              <button
                                key={`${cat.isFeatured ? 'feat' : 'cat'}-${cat.id}`}
                                type="button"
                                onClick={() => {
                                  setSearchFocused(false);
                                  onSelectCategory(cat.id);
                                }}
                                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#FEF2F2] cursor-pointer"
                              >
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E4E4E7] bg-white p-0.5">
                                  <ProductImage
                                    src={cat.imageUrl}
                                    alt={cat.name}
                                    visualKind={cat.visualKind}
                                    accentColor={cat.accentColor}
                                    compact
                                    surface="white"
                                    className="h-full w-full"
                                  />
                                </div>
                                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#18181B]">
                                  {cat.name}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 2. Sản phẩm gợi ý (ảnh trái + tên trên + giá đỏ & giá gạch ngang bên dưới giống ảnh mẫu 4) */}
                      {searchResults.products.length > 0 && (
                        <div className="border-t border-[#F4F4F5] pt-3">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#18181B]">
                              <Flame className="h-4 w-4 fill-[#F97316] text-[#DC2626]" aria-hidden="true" />
                              <span>Sản phẩm gợi ý</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                onSearchSubmit(searchQuery);
                              }}
                              className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                            >
                              Xem tất cả →
                            </button>
                          </div>
                          <div className="divide-y divide-[#F4F4F5]">
                            {searchResults.products.map((product) => (
                              <button
                                key={product.id}
                                type="button"
                                onClick={() => {
                                  setSearchFocused(false);
                                  onSelectProduct(product);
                                }}
                                className="flex w-full items-center gap-3 bg-white px-1.5 py-2 text-left transition-colors hover:bg-[#FEF2F2] cursor-pointer"
                              >
                                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#F4F4F5] bg-white p-0.5 sm:h-13 sm:w-13">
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
                                  <div className="truncate text-[13px] font-medium text-[#18181B] sm:text-sm">
                                    {product.name}
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-baseline gap-2 tabular-nums">
                                    <SplitPrice
                                      amount={product.price || product.variants[0]?.price || 0}
                                      size="sm"
                                      className="text-[#DC2626]"
                                    />
                                    {product.originalPrice && product.originalPrice > product.price && (
                                      <span className="font-mono text-xs text-[#71717A] line-through">
                                        {formatVND(product.originalPrice)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 3. Thương hiệu gợi ý */}
                      {searchResults.brands.length > 0 && (
                        <div className="border-t border-[#F4F4F5] pt-3">
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#18181B]">
                            <Layers className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                            <span>Thương hiệu gợi ý</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {searchResults.brands.map((brand) => (
                              <BrandThumb
                                key={brand}
                                brand={brand}
                                compact
                                onClick={() => {
                                  setSearchFocused(false);
                                  onSelectBrand(brand);
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Phải: Giỏ hàng + Hotline (hover/click hiện thông tin) + Menu di động */}
            <div className="order-2 flex shrink-0 items-center gap-1 sm:gap-3 lg:order-3">
              {/* Nút Giỏ hàng kiểu stacked icon + tổng tiền */}
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Mở giỏ hàng, hiện có ${totalCartItems} sản phẩm, tạm tính ${formatVND(cartSubtotal)}`}
                className="relative flex min-h-[36px] min-w-[34px] flex-col items-center justify-center rounded px-1 py-1 text-white transition-colors hover:bg-black/15 cursor-pointer sm:min-h-[44px] sm:min-w-[68px] sm:px-2.5"
              >
                <div className="relative">
                  <ShoppingCart className="h-4.5 w-4.5 sm:h-6 sm:w-6" strokeWidth={2} aria-hidden="true" />
                  {totalCartItems > 0 && (
                    <span className="absolute -top-1.5 -right-2 inline-flex h-4 min-w-[15px] items-center justify-center rounded-full bg-[#0A0A0A] px-1 font-mono text-[9.5px] font-bold text-white tabular-nums sm:-right-2.5 sm:text-[10px]">
                      {totalCartItems}
                    </span>
                  )}
                </div>
                <span className="mt-0.5 hidden sm:block">
                  <SplitPrice amount={cartSubtotal} size="xs" className="text-white" />
                </span>
              </button>

              {/* Hotline kế bên giỏ hàng — trỏ chuột hoặc chạm để xem khung thông tin liên hệ */}
              <div
                ref={hotlineWrapperRef}
                onMouseEnter={() => setHotlineOpen(true)}
                onMouseLeave={() => setHotlineOpen(false)}
                className="relative"
              >
                <button
                  type="button"
                  onClick={() => setHotlineOpen((prev) => !prev)}
                  aria-expanded={hotlineOpen}
                  aria-label="Xem thông tin Hotline liên hệ GPA Tools"
                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded px-1.5 py-1 text-white transition-colors hover:bg-black/15 cursor-pointer sm:min-h-[44px] sm:px-2.5"
                >
                  <PhoneCall className="h-4.5 w-4.5 shrink-0 fill-white/15 sm:h-5 sm:w-5" aria-hidden="true" />
                  <span className="hidden text-sm font-semibold sm:inline">Hotline</span>
                </button>

                {hotlineOpen && (
                  <div className="absolute right-0 top-full z-50 w-[min(300px,88vw)] pt-2">
                    <div className="rounded-lg border border-[#D4D4D8] bg-[#F4F4F5] p-3.5 text-[#18181B] shadow-[0_14px_34px_rgba(10,10,10,0.22)]">
                      <ul className="space-y-2.5 text-[13.5px]">
                        <li className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-medium text-[#27272A]">
                            <Phone className="h-4 w-4 shrink-0 fill-[#3F3F46] text-[#3F3F46]" aria-hidden="true" />
                            <span>Hotline 1:</span>
                          </span>
                          <a
                            href="tel:0898666618"
                            className="font-mono font-extrabold text-[#B91C1C] hover:underline tabular-nums"
                          >
                            0898.6666.18
                          </a>
                        </li>
                        <li className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-medium text-[#27272A]">
                            <Phone className="h-4 w-4 shrink-0 fill-[#3F3F46] text-[#3F3F46]" aria-hidden="true" />
                            <span>Hotline 2:</span>
                          </span>
                          <a
                            href="tel:0977446556"
                            className="font-mono font-extrabold text-[#B91C1C] hover:underline tabular-nums"
                          >
                            0977446556
                          </a>
                        </li>
                        <li className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-medium text-[#27272A]">
                            <Clock className="h-4 w-4 shrink-0 text-[#3F3F46]" aria-hidden="true" />
                            <span>Thời gian:</span>
                          </span>
                          <span className="font-semibold text-[#18181B] tabular-nums">
                            7h30 - 17h00
                          </span>
                        </li>
                        <li className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-medium text-[#27272A]">
                            <Mail className="h-4 w-4 shrink-0 text-[#3F3F46]" aria-hidden="true" />
                            <span>Email:</span>
                          </span>
                          <a
                            href="mailto:gpatools@gmail.com"
                            className="font-semibold text-[#18181B] hover:text-[#B91C1C] hover:underline"
                          >
                            gpatools@gmail.com
                          </a>
                        </li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {/* Nút hamburger menu (Mobile / Tablet) */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-navigation-drawer"
                aria-label={mobileMenuOpen ? 'Đóng menu Danh mục' : 'Mở menu Danh mục'}
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded border border-white/30 bg-black/15 text-white hover:bg-black/30 sm:min-h-[44px] sm:min-w-[44px] lg:hidden cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="h-4.5 w-4.5 sm:h-5 sm:w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-4.5 w-4.5 sm:h-5 sm:w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* 3. Dải thanh điều hướng ngay bên dưới header đỏ (Desktop) */}
        <div className="hidden lg:block bg-[#0A0A0A] text-[#E4E4E7] border-b border-[#27272A]">
          <div className="mx-auto flex h-10 max-w-[1360px] items-center justify-center px-8 text-[13px] font-semibold">
            <nav aria-label="Điều hướng chính" className="flex items-center gap-7">
              <button
                type="button"
                onClick={onGoHome}
                className="inline-flex items-center gap-1.5 py-1.5 text-white hover:text-[#FCA5A5] transition-colors cursor-pointer"
              >
                <Home className="h-3.5 w-3.5 text-[#EF4444]" aria-hidden="true" />
                <span>Trang chủ</span>
              </button>

              <span className="inline-flex items-center gap-1.5 py-1.5 text-[#E4E4E7] select-none">
                <ShieldCheck className="h-3.5 w-3.5 text-[#EF4444]" aria-hidden="true" />
                <span>100% Chính hãng</span>
              </span>

              <span className="inline-flex items-center gap-1.5 py-1.5 text-[#E4E4E7] select-none">
                <FileCheck2 className="h-3.5 w-3.5 text-[#EF4444]" aria-hidden="true" />
                <span>Xuất VAT đầy đủ</span>
              </span>

              <button
                type="button"
                onClick={onOpenCatalogue}
                className="inline-flex items-center gap-1.5 py-1.5 hover:text-white transition-colors cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#EF4444]" aria-hidden="true" />
                <span>Catalogue</span>
              </button>

              <button
                type="button"
                onClick={onQuickDeals}
                className="inline-flex items-center gap-1.5 py-1.5 text-[#FCA5A5] hover:text-white transition-colors cursor-pointer"
              >
                <Flame className="h-3.5 w-3.5 text-[#EF4444]" aria-hidden="true" />
                <span>Ưu đãi nổi bật</span>
              </button>

              <button
                type="button"
                onClick={onOpenGuides}
                className="inline-flex items-center gap-1.5 py-1.5 hover:text-white transition-colors cursor-pointer"
              >
                <PlayCircle className="h-3.5 w-3.5 text-[#EF4444]" aria-hidden="true" />
                <span>Hướng dẫn sử dụng</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* Ngăn kéo menu "Danh mục" trượt từ trái sang phải (tương tự ảnh mẫu) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Danh mục"
        >
          <button
            type="button"
            aria-label="Đóng menu Danh mục"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px] cursor-pointer"
          />
          <aside
            id="mobile-navigation-drawer"
            className="relative z-10 flex h-full w-[min(272px,76vw)] flex-col overflow-hidden bg-white text-[#18181B] shadow-2xl sm:w-[300px]"
          >
            {/* Thanh tiêu đề đỏ gọn gàng với chữ Danh mục và nút X */}
            <div className="flex h-12 shrink-0 items-center justify-between bg-[#CC0000] px-3.5 text-white">
              <span className="text-[15px] font-extrabold tracking-tight">Danh mục</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>

            {/* Danh sách các mục điều hướng chiếm trọn chiều cao màn hình */}
            <nav
              aria-label="Điều hướng Danh mục"
              className="flex-1 overflow-y-auto divide-y divide-[#E4E4E7]"
            >
              {[
                {
                  label: 'Trang chủ',
                  Icon: Home,
                  onClick: onGoHome,
                },
                {
                  label: 'Catalogue',
                  Icon: BookOpen,
                  onClick: onOpenCatalogue,
                },
                {
                  label: 'Ưu đãi nổi bật',
                  Icon: Flame,
                  highlight: true,
                  onClick: onQuickDeals,
                },
                {
                  label: 'Hướng dẫn sử dụng',
                  Icon: PlayCircle,
                  onClick: onOpenGuides,
                },
                {
                  label: 'Vị trí cửa hàng',
                  Icon: MapPin,
                  onClick: onOpenStoreLocations,
                },
                {
                  label: 'Tin tức',
                  Icon: Newspaper,
                  onClick: onOpenNews,
                },
                {
                  label: 'Về công ty',
                  Icon: Building2,
                  onClick: () => onNavigateSection('about'),
                },
              ].map(({ label, Icon, highlight, onClick }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleLinkClick(onClick)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] active:bg-[#FEE2E2] cursor-pointer"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        highlight ? 'text-[#DC2626]' : 'text-[#52525B]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className={`truncate ${highlight ? 'text-[#DC2626]' : 'text-[#18181B]'}`}>
                      {label}
                    </span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                </button>
              ))}
            </nav>
          </aside>
        </div>
      )}
    </>
  );
};
