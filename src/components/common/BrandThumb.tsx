/**
 * @file src/components/common/BrandThumb.tsx
 * @description Hiển thị thumbnail nhận diện thương hiệu (cả dạng thẻ nhỏ gọn BrandThumb và dạng card logo lớn BrandShowcaseCard giống mẫu Brands).
 * [FE-20] Purpose: Provides reusable brand identity and logo rendering.
 * Related: Header.tsx, CategoryMegaMenu.tsx, FilterToolbar.tsx, BrandCatalogLanding.tsx.
 */

import React from 'react';
import { PublicBrandItem, useLiveCatalog } from '../../data/liveCatalog';
import { getBrandUrl, toSeoSlug } from '../../utils/seoUrls';

interface BrandThumbProps {
  brand: string;
  onClick: () => void;
  compact?: boolean;
}

interface BrandShowcaseCardProps {
  brand: string;
  onClick: () => void;
}

interface BrandVisualMeta {
  shortCode: string;
  bgHex: string;
  bgSecondaryHex: string;
  textHex: string;
  accentHex: string;
  tagline: string;
}

export const MEGA_MENU_SHOWCASE_BRANDS = [
  'Milwaukee',
  'Makita',
  'Bosch',
  'DeWalt',
  'Jasic',
  'Total',
  'DCK',
  'Dekton',
  'Hukan',
  'Stanley',
  'Akuza',
  'Nikawa',
] as const;

const BRAND_META_MAP: Record<string, BrandVisualMeta> = {
  Milwaukee: {
    shortCode: 'MW',
    bgHex: '#CC001B',
    bgSecondaryHex: '#9E0014',
    textHex: '#FFFFFF',
    accentHex: '#FFFFFF',
    tagline: 'Công nghệ Mỹ',
  },
  Makita: {
    shortCode: 'MK',
    bgHex: '#00828C',
    bgSecondaryHex: '#005F66',
    textHex: '#FFFFFF',
    accentHex: '#EF4444',
    tagline: 'Chuẩn Nhật Bản',
  },
  Bosch: {
    shortCode: 'BS',
    bgHex: '#0B4B8C',
    bgSecondaryHex: '#073361',
    textHex: '#FFFFFF',
    accentHex: '#DC2626',
    tagline: 'Kỹ thuật Đức',
  },
  DeWalt: {
    shortCode: 'DW',
    bgHex: '#F5B700',
    bgSecondaryHex: '#D99E00',
    textHex: '#0A0A0A',
    accentHex: '#0A0A0A',
    tagline: 'Bền bỉ Mỹ',
  },
  Total: {
    shortCode: 'TT',
    bgHex: '#0D9488',
    bgSecondaryHex: '#0F766E',
    textHex: '#FFFFFF',
    accentHex: '#F97316',
    tagline: 'Đa dụng giá tốt',
  },
  Dekton: {
    shortCode: 'DK',
    bgHex: '#18181B',
    bgSecondaryHex: '#09090B',
    textHex: '#FFFFFF',
    accentHex: '#DC2626',
    tagline: 'Chuyên rửa xe & pin',
  },
  Akuza: {
    shortCode: 'AK',
    bgHex: '#15803D',
    bgSecondaryHex: '#14532D',
    textHex: '#FFFFFF',
    accentHex: '#86EFAC',
    tagline: 'Laser tia xanh',
  },
  Stanley: {
    shortCode: 'ST',
    bgHex: '#EAB308',
    bgSecondaryHex: '#CA8A04',
    textHex: '#0A0A0A',
    accentHex: '#0A0A0A',
    tagline: 'Đồ nghề Mỹ',
  },
  Jasic: {
    shortCode: 'JS',
    bgHex: '#B91C1C',
    bgSecondaryHex: '#7F1D1D',
    textHex: '#FFFFFF',
    accentHex: '#F97316',
    tagline: 'Máy hàn Inverter',
  },
  Nikawa: {
    shortCode: 'NK',
    bgHex: '#0F172A',
    bgSecondaryHex: '#020617',
    textHex: '#FFFFFF',
    accentHex: '#DC2626',
    tagline: 'Thang chuẩn EN131',
  },
  DCK: {
    shortCode: 'DCK',
    bgHex: '#EA580C',
    bgSecondaryHex: '#C2410C',
    textHex: '#FFFFFF',
    accentHex: '#0A0A0A',
    tagline: 'Chuyên công trình',
  },
  Hukan: {
    shortCode: 'HK',
    bgHex: '#CA8A04',
    bgSecondaryHex: '#A16207',
    textHex: '#0A0A0A',
    accentHex: '#DC2626',
    tagline: 'Pin khỏe giá tốt',
  },
  Yupai: {
    shortCode: 'YP',
    bgHex: '#991B1B',
    bgSecondaryHex: '#7F1D1D',
    textHex: '#FFFFFF',
    accentHex: '#0A0A0A',
    tagline: 'Siết bulong chuyên dụng',
  },
  DCA: {
    shortCode: 'DCA',
    bgHex: '#15803D',
    bgSecondaryHex: '#166534',
    textHex: '#FFFFFF',
    accentHex: '#0A0A0A',
    tagline: 'Máy công trình bền bỉ',
  },
};

function findLiveBrand(brand: string, liveBrands: PublicBrandItem[]): PublicBrandItem | undefined {
  const target = toSeoSlug(brand);
  return liveBrands.find(
    (b) => b.name.toLowerCase() === brand.toLowerCase() || toSeoSlug(b.slug || b.name) === target
  );
}

export function getBrandMeta(brand: string): BrandVisualMeta {
  return (
    BRAND_META_MAP[brand] ?? {
      shortCode: brand.slice(0, 2).toUpperCase(),
      bgHex: '#0A0A0A',
      bgSecondaryHex: '#18181B',
      textHex: '#FFFFFF',
      accentHex: '#DC2626',
      tagline: 'Chính hãng',
    }
  );
}

/**
 * Hình thumbnail logo thu gọn của từng thương hiệu (dùng trên ProductCard, PDP, FilterToolbar).
 */
export const BrandLogoMark: React.FC<{
  brand: string;
  size?: 'xs' | 'sm' | 'md';
}> = ({ brand, size = 'md' }) => {
  const { brands: liveBrands } = useLiveCatalog();
  const liveBrand = findLiveBrand(brand, liveBrands);
  const meta = getBrandMeta(brand);

  const sizeClass =
    size === 'xs'
      ? 'h-5 w-5 text-[9px] rounded'
      : size === 'sm'
      ? 'h-7 w-7 text-[10px] rounded-md'
      : 'h-9 w-9 text-xs rounded-md';

  if (liveBrand?.logoUrl) {
    return (
      <span
        aria-hidden="true"
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-[#E4E4E7] bg-white p-0.5 shadow-xs select-none ${sizeClass}`}
      >
        <img
          src={liveBrand.logoUrl}
          alt=""
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden font-mono font-extrabold tracking-tight shadow-xs select-none ${sizeClass}`}
      style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
    >
      <span
        className="absolute top-0 right-0 h-1.5 w-1.5 opacity-80"
        style={{ backgroundColor: meta.accentHex }}
      />
      <span className="relative z-10 leading-none">{meta.shortCode}</span>
      <span
        className="absolute right-0 bottom-0 left-0 h-[3px]"
        style={{ backgroundColor: meta.accentHex }}
      />
    </span>
  );
};

/**
 * Logo thương hiệu cỡ lớn dùng trong các ô vuông lớn tại trang danh mục.
 */
export const BrandTileGraphic: React.FC<{ brand: string }> = ({ brand }) => {
  const { brands: liveBrands } = useLiveCatalog();
  const liveBrand = findLiveBrand(brand, liveBrands);
  const meta = getBrandMeta(brand);

  if (liveBrand?.logoUrl) {
    return (
      <img
        src={liveBrand.logoUrl}
        alt=""
        loading="lazy"
        className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
      />
    );
  }

  const isYellowBadge = brand === 'DeWalt' || brand === 'Stanley';
  const upperBrand = brand.toUpperCase();

  return (
    <div
      aria-hidden="true"
      className="flex h-full w-full items-center justify-center px-1.5 transition-transform duration-200 group-hover:scale-105 select-none"
    >
      {isYellowBadge ? (
        <span
          className="inline-flex w-full max-w-[168px] flex-col items-stretch justify-center rounded-sm px-2.5 py-1.5 text-center font-sans font-black tracking-wider uppercase shadow-2xs sm:px-3.5 sm:py-2"
          style={{ backgroundColor: meta.bgHex, color: '#0A0A0A' }}
        >
          <span className="h-[2px] w-full bg-[#0A0A0A]" />
          <span className="py-0.5 text-base leading-none tracking-[0.04em] sm:text-[22px]">
            {upperBrand}
          </span>
          <span className="h-[2px] w-full bg-[#0A0A0A]" />
        </span>
      ) : (
        <div className="flex max-w-full flex-col items-center">
          <span
            className={`block max-w-full truncate font-sans font-black leading-none tracking-tight ${
              brand === 'Milwaukee'
                ? 'text-lg italic sm:text-[22px]'
                : upperBrand.length > 7
                  ? 'text-sm uppercase sm:text-lg'
                  : 'text-base uppercase sm:text-[21px]'
            }`}
            style={{ color: meta.bgHex }}
          >
            {brand === 'Milwaukee' ? 'Milwaukee' : upperBrand}
          </span>
          {brand === 'Milwaukee' ? (
            <svg viewBox="0 0 120 12" className="mt-1 h-2.5 w-20 sm:w-24" fill="none">
              <path d="M2 9L52 2L47 6.5L116 3L64 10L68 6L2 9Z" fill={meta.bgHex} />
            </svg>
          ) : (
            <span
              className="mt-1.5 h-1 w-12 rounded-full sm:w-16"
              style={{ backgroundColor: meta.accentHex === '#FFFFFF' ? meta.bgHex : meta.accentHex }}
            />
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Thẻ ảnh logo thương hiệu nổi bật theo mẫu Brand Card (nền màu đặc trưng + wordmark sắc nét + hình khối dụng cụ).
 */
export const BrandShowcaseCard: React.FC<BrandShowcaseCardProps> = ({ brand, onClick }) => {
  const { brands: liveBrands } = useLiveCatalog();
  const liveBrand = findLiveBrand(brand, liveBrands);
  const meta = getBrandMeta(brand);
  const displayTagline = liveBrand?.origin || meta.tagline;
  const isLightText = meta.textHex === '#FFFFFF';
  const wordmarkStyle = brand.toUpperCase();

  return (
    <a
      href={getBrandUrl(brand)}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      style={{
        background: `linear-gradient(135deg, ${meta.bgHex} 0%, ${meta.bgSecondaryHex} 100%)`,
        color: meta.textHex,
      }}
      className="group relative flex h-[106px] w-full flex-col justify-between overflow-hidden rounded-xl border border-black/10 p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] cursor-pointer"
    >
      {/* Hình khối dụng cụ cách điệu góc phải dưới giống card Brands mẫu */}
      <svg
        viewBox="0 0 120 90"
        aria-hidden="true"
        className="pointer-events-none absolute -right-2 -bottom-2 h-[84px] w-[110px] opacity-25 transition-transform duration-300 group-hover:scale-105"
        fill="none"
      >
        <path
          d="M20 26h58c4 0 8 3 8 7v14c0 4-4 7-8 7H20v-28Z"
          fill="currentColor"
        />
        <rect x="78" y="33" width="16" height="14" rx="2" fill="currentColor" />
        <rect x="94" y="37" width="18" height="6" rx="1.5" fill="currentColor" />
        <path d="M36 54l-7 28h19l7-28H36Z" fill="currentColor" />
        <rect x="22" y="79" width="36" height="9" rx="2" fill="currentColor" />
      </svg>

      {/* Đường nhấn công nghiệp phía trên */}
      <span
        aria-hidden="true"
        className="absolute top-0 right-0 left-0 h-1 opacity-90"
        style={{ backgroundColor: meta.accentHex }}
      />

      {/* Wordmark thương hiệu cỡ lớn + gạch tia đặc trưng */}
      <div className="relative z-10 max-w-[85%]">
        {brand === 'DeWalt' || brand === 'Stanley' ? (
          <span className="inline-block rounded-sm bg-[#0A0A0A] px-2 py-0.5 font-extrabold tracking-wider text-[#FACC15] text-[15px] leading-tight">
            {wordmarkStyle}
          </span>
        ) : (
          <span
            className={`block font-black tracking-tight leading-none ${
              brand === 'Milwaukee'
                ? 'italic text-[21px]'
                : 'text-[19px] uppercase'
            }`}
          >
            {brand === 'Milwaukee' ? 'Milwaukee' : wordmarkStyle}
          </span>
        )}

        {/* Tia sét / vạch nhấn bên dưới logo giống Milwaukee & các hãng công nghiệp */}
        <svg
          viewBox="0 0 120 12"
          aria-hidden="true"
          className="mt-1 h-2.5 w-24"
          fill="none"
        >
          {brand === 'Milwaukee' ? (
            <path
              d="M2 9L52 2L47 6.5L116 3L64 10L68 6L2 9Z"
              fill={meta.textHex}
            />
          ) : (
            <rect
              x="0"
              y="3"
              width="58"
              height="3.5"
              rx="1.5"
              fill={meta.accentHex}
            />
          )}
        </svg>
      </div>

      {/* Nhãn ngắn gọn đáy thẻ */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className={`truncate text-[11px] font-semibold ${
            isLightText ? 'text-white/90' : 'text-[#0A0A0A]/85'
          }`}
        >
          {displayTagline}
        </span>
        <span
          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
            isLightText
              ? 'bg-black/25 text-white'
              : 'bg-black/15 text-[#0A0A0A]'
          }`}
        >
          Hãng
        </span>
      </div>
    </a>
  );
};

export const BrandThumb: React.FC<BrandThumbProps> = ({ brand, onClick, compact = false }) => {
  const { brands: liveBrands } = useLiveCatalog();
  const liveBrand = findLiveBrand(brand, liveBrands);
  const meta = getBrandMeta(brand);
  const displayTagline = liveBrand?.origin || meta.tagline;

  return (
    <a
      href={getBrandUrl(brand)}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className={`group flex w-full items-center gap-2.5 rounded-lg border border-[#E4E4E7] bg-white text-left transition-all hover:border-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer ${
        compact ? 'min-h-[40px] px-2.5 py-1.5' : 'min-h-[48px] p-2'
      }`}
    >
      <BrandLogoMark brand={brand} size={compact ? 'sm' : 'md'} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold text-[#0A0A0A] group-hover:text-[#DC2626]">
          {brand}
        </span>
        {!compact && (
          <span className="block truncate text-[11px] text-[#52525B]">{displayTagline}</span>
        )}
      </span>
    </a>
  );
};
