/**
 * @file src/components/catalog/CataloguePage.tsx
 * @description Trang danh sách Catalogue cho phép người dùng tải file PDF của từng hãng.
 * Bố cục lưới 2 cột tương tự ảnh mẫu: ảnh bìa bên trái, thông tin tiêu đề / Size / Ngày cập nhật / Ngôn ngữ,
 * nút icon PDF đỏ + "Download pdf" và logo thương hiệu bên dưới.
 */

import React, { useMemo, useState } from 'react';
import { Check, FileDown } from 'lucide-react';
import { FEATURED_8_BRANDS } from '../../data/categories';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { useLiveCatalog } from '../../data/liveCatalog';
import { triggerCatalogueDownload } from '../../utils/cataloguePdf';
import { normalizeVietnameseText } from '../../utils/formatters';
import { toSeoSlug } from '../../utils/seoUrls';
import { BrandLogoMark } from '../common/BrandThumb';
import { IndustrialPageBanner } from '../common/IndustrialPageBanner';

interface CatalogueEntry {
  id: string;
  brand: string;
  title: string;
  sizeLabel: string;
  updatedAt: string;
  language: string;
  coverImage?: string;
  productCount: number;
  accentBg: string;
  accentText: string;
}

const BRAND_COVER_STYLES: Record<string, { bg: string; text: string }> = {
  Milwaukee: { bg: 'linear-gradient(155deg, #991B1B 0%, #DC2626 55%, #18181B 100%)', text: '#FFFFFF' },
  Makita: { bg: 'linear-gradient(155deg, #005F66 0%, #00828C 60%, #0F172A 100%)', text: '#FFFFFF' },
  Bosch: { bg: 'linear-gradient(155deg, #073361 0%, #0B4B8C 60%, #1E293B 100%)', text: '#FFFFFF' },
  DeWalt: { bg: 'linear-gradient(155deg, #18181B 0%, #CA8A04 75%, #F5B700 100%)', text: '#FFFFFF' },
  Dekton: { bg: 'linear-gradient(155deg, #09090B 0%, #27272A 55%, #B91C1C 100%)', text: '#FFFFFF' },
  Total: { bg: 'linear-gradient(155deg, #0F766E 0%, #0D9488 60%, #1E293B 100%)', text: '#FFFFFF' },
  DCK: { bg: 'linear-gradient(155deg, #9A3412 0%, #EA580C 60%, #18181B 100%)', text: '#FFFFFF' },
  Hukan: { bg: 'linear-gradient(155deg, #854D0E 0%, #CA8A04 60%, #18181B 100%)', text: '#FFFFFF' },
  Jasic: { bg: 'linear-gradient(155deg, #7F1D1D 0%, #B91C1C 60%, #111827 100%)', text: '#FFFFFF' },
  Stanley: { bg: 'linear-gradient(155deg, #18181B 0%, #A16207 70%, #EAB308 100%)', text: '#FFFFFF' },
};

/** Biểu tượng file PDF đỏ sắc nét theo mẫu */
const PdfFileIcon: React.FC = () => (
  <span
    aria-hidden="true"
    className="inline-flex h-6 w-5 shrink-0 flex-col items-center justify-center rounded-[3px] bg-[#DC2626] text-[6.5px] font-black tracking-tighter text-white shadow-2xs"
  >
    <span className="leading-none">PDF</span>
  </span>
);

interface CataloguePageProps {
  onSelectBrand?: (brand: string) => void;
}

export const CataloguePage: React.FC<CataloguePageProps> = ({ onSelectBrand }) => {
  const { brands: liveBrands, products: liveProducts, settings: liveSettings } = useLiveCatalog();
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  const catalogueItems: CatalogueEntry[] = useMemo(() => {
    const brandNames: string[] = [];
    const seen = new Set<string>();

    const pushBrand = (raw: string) => {
      const name = raw.trim();
      const key = normalizeVietnameseText(name);
      if (!name || seen.has(key)) return;
      seen.add(key);
      brandNames.push(name);
    };

    liveBrands
      .slice()
      .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.sortOrder - b.sortOrder)
      .forEach((b) => pushBrand(b.name));
    FEATURED_8_BRANDS.forEach(pushBrand);
    liveProducts.forEach((p) => {
      if (p.brand) pushBrand(p.brand);
    });

    const todayLabel = '16/12/2026';
    const sizes = ['12.4 MB', '18.6 MB', '24.2 MB', '15.8 MB', '9.5 MB', '21.0 MB', '14.3 MB', '19.7 MB'];

    return brandNames.map((brand, index) => {
      const brandKey = normalizeVietnameseText(brand);
      const matchedProducts = liveProducts.filter(
        (p) =>
          normalizeVietnameseText(p.brand) === brandKey ||
          (p.brands ?? []).some((b) => normalizeVietnameseText(b) === brandKey)
      );
      const coverProduct = matchedProducts.find((p) => Boolean(p.imageUrl));
      const coverStyle = BRAND_COVER_STYLES[brand] ?? {
        bg: 'linear-gradient(155deg, #18181B 0%, #3F3F46 60%, #DC2626 100%)',
        text: '#FFFFFF',
      };
      const day = String(Math.max(1, 16 - (index % 12))).padStart(2, '0');

      return {
        id: `catalogue-${toSeoSlug(brand)}`,
        brand,
        title: `Catalogue Thiết Bị ${brand} 2026`,
        sizeLabel: sizes[index % sizes.length],
        updatedAt: index === 0 ? todayLabel : `${day}/12/2026`,
        language: 'Tiếng Việt',
        coverImage: coverProduct?.imageUrl,
        productCount: matchedProducts.length,
        accentBg: coverStyle.bg,
        accentText: coverStyle.text,
      };
    });
  }, [liveBrands, liveProducts]);

  const handleDownload = (item: CatalogueEntry) => {
    const brandKey = normalizeVietnameseText(item.brand);
    const matchedProducts = liveProducts.filter(
      (p) =>
        normalizeVietnameseText(p.brand) === brandKey ||
        (p.brands ?? []).some((b) => normalizeVietnameseText(b) === brandKey)
    );

    const fileName = `catalogue-${toSeoSlug(item.brand)}-2026-gpa-tools.pdf`;
    triggerCatalogueDownload(
      {
        brand: item.brand,
        title: item.title,
        updatedAt: item.updatedAt,
        language: item.language,
        companyName: liveSettings?.storeName || 'Công Ty TNHH Gia Phúc Ân - GPA Tools',
        hotline: liveSettings?.hotline || liveSettings?.phone || '0977446556',
        address:
          liveSettings?.address || '352 Độc Lập (QL 51), Phường Phú Mỹ, TX Phú Mỹ',
        products: matchedProducts,
      },
      fileName
    );

    setDownloadedId(item.id);
    window.setTimeout(() => {
      setDownloadedId((current) => (current === item.id ? null : current));
    }, 2400);
  };

  return (
    <section
      aria-label="Catalogue Thiết Bị và Dụng Cụ"
      className="mx-auto max-w-[1360px] px-3 py-5 sm:px-6 sm:py-8 lg:px-8"
    >
      <IndustrialPageBanner
        imageUrl={PUBLIC_IMAGES.bannerPageCatalogue}
        imageAlt="Thư viện catalogue PDF thiết bị và dụng cụ kỹ thuật 2026"
        eyebrow="Thư viện tài liệu kỹ thuật 2026"
        title="Catalogue thiết bị & dụng cụ"
        description="Chọn thương hiệu bên dưới để tải nhanh catalogue PDF đầy đủ thông số kỹ thuật và mã sản phẩm chính hãng."
        accent="red"
        className="mb-5 sm:mb-6"
        rightSlot={
          <div className="inline-flex items-center gap-3 rounded-xl border border-white/20 bg-black/55 px-4 py-2.5 backdrop-blur-sm">
            <div className="font-mono text-2xl font-black leading-none text-[#FDE047] tabular-nums">
              {catalogueItems.length}
            </div>
            <div className="text-[10px] font-bold uppercase leading-tight tracking-wider text-[#E4E4E7]">
              Catalogue
              <br />
              sẵn tải PDF
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:gap-5">
        {catalogueItems.map((item) => {
          const isDone = downloadedId === item.id;
          return (
            <article
              key={item.id}
              className="group flex flex-col gap-2.5 rounded-xl border border-[#E4E4E7] bg-white p-2.5 shadow-xs transition-all duration-200 hover:border-[#DC2626]/60 hover:shadow-md sm:flex-row sm:items-start sm:gap-4 sm:p-5"
            >
              {/* Ảnh bìa catalogue bên trái */}
              <button
                type="button"
                onClick={() => handleDownload(item)}
                style={{ background: item.accentBg, color: item.accentText }}
                aria-label={`Tải ${item.title}`}
                className="relative flex h-[128px] w-full shrink-0 flex-col justify-between overflow-hidden rounded-lg p-2 text-left shadow-xs transition-transform duration-200 group-hover:scale-[1.02] sm:h-[168px] sm:w-[126px] sm:p-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-1">
                  <span className="rounded bg-white/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider backdrop-blur-xs">
                    2026
                  </span>
                  <span className="text-[8px] font-bold uppercase tracking-wider opacity-85">
                    GPA
                  </span>
                </div>

                {item.coverImage ? (
                  <div className="my-1 flex h-[56px] w-full items-center justify-center rounded-md bg-white/95 p-1 shadow-inner sm:my-1.5 sm:h-[80px] sm:p-1.5">
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="my-1.5 flex flex-1 items-center justify-center rounded-md border border-white/20 bg-white/10 px-1.5 text-center sm:my-2 sm:px-2">
                    <span className="text-xs font-black uppercase tracking-tight sm:text-sm">
                      {item.brand}
                    </span>
                  </div>
                )}

                <div className="border-t border-white/25 pt-1 sm:pt-1.5">
                  <span className="block truncate text-[9.5px] font-extrabold uppercase tracking-wide sm:text-[10px]">
                    {item.brand}
                  </span>
                  <span className="block truncate text-[8px] opacity-85 sm:text-[8.5px]">
                    {item.productCount > 0
                      ? `${item.productCount} sản phẩm`
                      : 'Tài liệu chính hãng'}
                  </span>
                </div>
              </button>

              {/* Thông tin + nút Download pdf + logo hãng bên phải */}
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:gap-3">
                <div>
                  <h2 className="line-clamp-2 text-xs font-bold leading-snug text-[#0A0A0A] sm:text-[17px]">
                    {item.title}
                  </h2>

                  <dl className="mt-2 grid grid-cols-1 gap-1 text-[11px] sm:mt-2.5 sm:grid-cols-3 sm:gap-2 sm:text-xs">
                    <div className="flex items-center justify-between gap-1 sm:block">
                      <dt className="text-[10px] font-medium text-[#71717A] sm:text-[11px]">Size</dt>
                      <dd className="font-semibold text-[#18181B] tabular-nums sm:mt-0.5">
                        {item.sizeLabel}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-1 sm:block">
                      <dt className="text-[10px] font-medium text-[#71717A] sm:text-[11px]">Cập nhật</dt>
                      <dd className="font-semibold text-[#18181B] tabular-nums sm:mt-0.5">
                        {item.updatedAt}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-1 sm:block">
                      <dt className="text-[10px] font-medium text-[#71717A] sm:text-[11px]">Ngôn ngữ</dt>
                      <dd className="truncate font-semibold text-[#18181B] sm:mt-0.5">
                        {item.language}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-col items-start gap-2 pt-0.5 sm:gap-3 sm:pt-1">
                  <button
                    type="button"
                    onClick={() => handleDownload(item)}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold transition-all sm:gap-2 sm:px-2.5 sm:py-1.5 sm:text-sm cursor-pointer ${
                      isDone
                        ? 'bg-[#ECFDF5] text-[#047857]'
                        : 'text-[#52525B] hover:bg-[#FEF2F2] hover:text-[#DC2626]'
                    }`}
                  >
                    {isDone ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#059669] sm:h-4 sm:w-4" aria-hidden="true" />
                        <span className="truncate">Đã tải PDF</span>
                      </>
                    ) : (
                      <>
                        <PdfFileIcon />
                        <span className="truncate">Download pdf</span>
                        <FileDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                      </>
                    )}
                  </button>

                  {/* Logo thương hiệu đặt phía dưới nút tải theo mẫu ảnh 3 */}
                  <button
                    type="button"
                    onClick={() => onSelectBrand?.(item.brand)}
                    title={`Xem sản phẩm ${item.brand}`}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#F4F4F5] bg-[#FAFAFA] px-2 py-1 transition-colors hover:border-[#DC2626]/40 hover:bg-white sm:gap-2.5 sm:px-2.5 sm:py-1.5 cursor-pointer"
                  >
                    <BrandLogoMark brand={item.brand} size="sm" />
                    <span className="truncate text-[11px] font-extrabold uppercase tracking-tight text-[#18181B] sm:text-xs">
                      {item.brand}
                    </span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
