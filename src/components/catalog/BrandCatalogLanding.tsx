/**
 * @file src/components/catalog/BrandCatalogLanding.tsx
 * @description Displays the brand directory, brand landing page (banner and brand categories), or compact brand-category header.
 */
import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { FEATURED_8_BRANDS } from '../../data/categories';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { useLiveCatalog } from '../../data/liveCatalog';
import { Product } from '../../types/store';
import {
  buildCategoryDirectoryItems,
  hasBrandMembership,
} from '../../utils/categoryHierarchy';
import { getBrandUrl, toSeoSlug } from '../../utils/seoUrls';
import { BrandLogoMark, BrandTileGraphic, getBrandMeta } from '../common/BrandThumb';
import { IndustrialPageBanner } from '../common/IndustrialPageBanner';
import { ProductImage } from '../common/ProductImage';
import { SectionHeadingBar } from '../common/SectionHeadingBar';
import { BrandPromoBanner } from './BrandPromoBanner';
import { BrandSeoArticle } from './BrandSeoArticle';

interface BrandCatalogLandingProps {
  brand?: string;
  selectedCategory?: string | null;
  favoriteIds?: string[];
  extraViewsById?: Record<string, number>;
  onSelectBrand: (brand: string) => void;
  onSelectBrandCategory?: (brand: string, subCategory: string) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart?: (product: Product, quantity: number) => void;
  onBuyNow?: (product: Product, quantity: number) => void;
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

export const BrandCatalogLanding: React.FC<BrandCatalogLandingProps> = ({
  brand,
  selectedCategory,
  onSelectBrand,
  onSelectBrandCategory,
  onSelectProduct,
}) => {
  const {
    products: liveProducts,
    brands: liveBrands,
  } = useLiveCatalog();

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

  if (!brand) {
    return (
      <section className="mx-auto max-w-[1360px] space-y-4 px-2.5 py-4 sm:space-y-5 sm:px-6 sm:py-8 lg:px-8">
        <IndustrialPageBanner
          imageUrl={PUBLIC_IMAGES.bannerPageBrands}
          imageAlt="Hệ thống thương hiệu dụng cụ chính hãng GPA Tools"
          eyebrow="GPA (Gia Phúc Ân) Tools · Phân phối chính hãng"
          title="Tất cả thương hiệu ủy quyền"
          description="Lựa chọn sản phẩm chính hãng từ các thương hiệu dụng cụ hàng đầu. Nhấn vào từng hãng để khám phá danh mục và ưu đãi."
          accent="amber"
        />

        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-2.5 sm:p-6">
          <div className="grid grid-cols-[1.65rem_minmax(0,1fr)] sm:grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-2 sm:gap-3">
            <nav
              aria-label="Điều hướng thương hiệu theo chữ cái"
              className="sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col overflow-y-auto no-scrollbar rounded-lg bg-[#F4F4F5] py-1 text-center sm:top-24 sm:max-h-[calc(100vh-7rem)] sm:p-1"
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
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
                    {(brandSections.get(letter) ?? []).map((brandName) => (
                      <a
                        key={brandName}
                        href={getBrandUrl(brandName)}
                        aria-label={brandName}
                        title={brandName}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectBrand(brandName);
                        }}
                        className="group flex h-20 items-center justify-center rounded-xl border border-[#E4E4E7] bg-white p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#DC2626] hover:shadow-md sm:h-24 sm:p-4"
                      >
                        <BrandTileGraphic brand={brandName} />
                      </a>
                    ))}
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
    <section className="w-full bg-white pb-16 pt-4 sm:pt-6">
      <div className="mx-auto max-w-[1360px] px-3 sm:px-6 lg:px-8">
        {/* Breadcrumb gọn gàng giống mẫu ảnh 4 */}
        <nav
          aria-label="Đường dẫn thương hiệu"
          className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-[#71717A]"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.history.pushState(null, '', '/');
              window.dispatchEvent(new PopStateEvent('popstate'));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="hover:text-[#DC2626] transition-colors"
          >
            Trang chủ
          </a>
          <span aria-hidden="true">›</span>
          <a
            href="/mua-sam-theo-thuong-hieu"
            onClick={(e) => {
              e.preventDefault();
              onSelectBrand('all');
            }}
            className="hover:text-[#DC2626] transition-colors"
          >
            Mua sắm theo thương hiệu
          </a>
          <span aria-hidden="true">›</span>
          <span className="font-semibold text-[#18181B]">{brand}</span>
        </nav>

        {/* Tiêu đề thương hiệu lớn rõ ràng */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 sm:pb-4">
          <div className="flex items-center gap-3">
            <BrandLogoMark brand={brand} size="md" />
            <div>
              <h1 className="text-2xl font-black tracking-tight text-[#0A0A0A] sm:text-4xl">
                {brand}
              </h1>
              <p className="text-xs font-medium text-[#52525B] sm:text-[13px]">
                {brandTagline} · {brandCategories.length} danh mục · {brandProducts.length} sản phẩm
              </p>
            </div>
          </div>
          {brandCollections.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {brandCollections.map((col) => (
                <span
                  key={col}
                  className="rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#3F3F46]"
                >
                  {col}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Nhiều banner nhỏ xếp chồng nổi bật (tương tự ảnh mẫu 4) */}
        <div className="space-y-2.5">
          <BrandPromoBanner
            brand={brand}
            products={brandProducts}
            customBannerUrl={safeBannerUrl}
            onExploreCategories={() => {
              document
                .getElementById('brand-categories-grid')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            onSelectProduct={onSelectProduct}
          />

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            <a
              href="/uu-dai"
              onClick={(e) => {
                e.preventDefault();
                window.history.pushState(null, '', '/uu-dai');
                window.dispatchEvent(new PopStateEvent('popstate'));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="group relative flex min-h-[88px] items-center justify-between gap-4 overflow-hidden rounded-xl bg-gradient-to-r from-[#8F0A0A] via-[#C81E1E] to-[#DC2626] px-4 py-3 text-white shadow-xs transition-opacity hover:opacity-95 sm:min-h-[98px] sm:px-6"
            >
              <div className="relative z-10 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FEE2E2]">
                  Ưu đãi &amp; Combo {brand}
                </p>
                <p className="mt-0.5 font-['Barlow_Condensed','Plus_Jakarta_Sans',sans-serif] text-xl font-extrabold uppercase leading-tight tracking-wide text-white sm:text-2xl">
                  Giảm sâu khi mua trọn bộ máy &amp; pin sạc
                </p>
                <p className="mt-0.5 text-[11px] text-white/90 sm:text-xs">
                  Áp dụng chiết khấu trực tiếp cho xưởng và đội thi công
                </p>
              </div>
              <span className="relative z-10 shrink-0 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wide text-[#B91C1C] transition-transform group-hover:scale-105">
                Xem ưu đãi
              </span>
            </a>

            <a
              href="/bao-gia"
              onClick={(e) => {
                e.preventDefault();
                window.history.pushState(null, '', '/bao-gia');
                window.dispatchEvent(new PopStateEvent('popstate'));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="group relative flex min-h-[88px] items-center justify-between gap-4 overflow-hidden rounded-xl bg-gradient-to-r from-[#111113] via-[#27272A] to-[#18181B] px-4 py-3 text-white shadow-xs transition-opacity hover:opacity-95 sm:min-h-[98px] sm:px-6"
            >
              <div className="relative z-10 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FDE047]">
                  Hỗ trợ nhà máy &amp; xuất VAT
                </p>
                <p className="mt-0.5 font-['Barlow_Condensed','Plus_Jakarta_Sans',sans-serif] text-xl font-extrabold uppercase leading-tight tracking-wide text-white sm:text-2xl">
                  Báo giá sỉ {brand} nhanh qua Email &amp; Zalo
                </p>
                <p className="mt-0.5 text-[11px] text-[#D4D4D8] sm:text-xs">
                  Xuất hóa đơn VAT đầy đủ · Giao hàng nhanh toàn quốc
                </p>
              </div>
              <span className="relative z-10 shrink-0 rounded-full bg-[#DC2626] px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wide text-white transition-transform group-hover:scale-105">
                Nhận báo giá
              </span>
            </a>
          </div>

          <a
            href="/catalogue"
            onClick={(e) => {
              e.preventDefault();
              window.history.pushState(null, '', '/catalogue');
              window.dispatchEvent(new PopStateEvent('popstate'));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="group flex flex-col justify-between gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0F172A] px-4 py-3 text-white sm:flex-row sm:items-center sm:px-6 sm:py-3.5"
          >
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FCA5A5]">
                Catalogue kỹ thuật · 100% chính hãng
              </span>
              <p className="mt-0.5 text-sm font-bold text-white sm:text-base">
                Tra cứu thông số, phụ kiện và vật tư thay thế chính hãng của {brand}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-white/30 bg-white/10 px-4 py-1.5 text-xs font-bold text-white transition-colors group-hover:bg-white group-hover:text-[#0A0A0A] sm:self-auto">
              <span>Mở Catalogue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </a>
        </div>

        {/* Bài viết ngắn giới thiệu về thương hiệu ngay dưới cụm banner (tương tự ảnh mẫu 4) */}
        <div className="mt-5 max-w-5xl space-y-2.5 text-[14.5px] leading-relaxed text-[#27272A] sm:mt-6 sm:text-[15px]">
          <p>{brandDescription}</p>
          <p>
            Tại <strong>GPA (Gia Phúc Ân) Tools</strong>, toàn bộ thiết bị và phụ kiện{' '}
            <strong>{brand}</strong> đều cam kết 100% chính hãng, đầy đủ tem bảo hành, hỗ trợ xuất
            hóa đơn VAT cho công ty và nhà máy, đồng thời tư vấn chọn đúng công suất phù hợp với
            nhu cầu thi công thực tế.
          </p>
        </div>

        {/* Danh mục sản phẩm của hãng — BỎ hoàn toàn ô vuông bao quanh, hòa vào nền web (tương tự ảnh mẫu 3) */}
        <div id="brand-categories-grid" className="mt-10 scroll-mt-24 sm:mt-12">
          <SectionHeadingBar
            title={`Danh mục sản phẩm ${brand}`}
            showRule={false}
            className="mb-6 sm:mb-8"
          />

          {brandCategories.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#52525B]">
              Hiện chưa có danh mục sản phẩm nào cho thương hiệu {brand}.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8">
              {brandCategories.map(
                ({ subCategory, productCount, representativeProduct, visualKind, thumbnailUrl }) => (
                  <a
                    key={subCategory}
                    href={getBrandUrl(brand, subCategory)}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectBrandCategory?.(brand, subCategory);
                    }}
                    className="group flex min-w-0 flex-col items-center text-center"
                  >
                    <div className="flex aspect-square w-full max-w-[132px] items-center justify-center bg-transparent p-1">
                      <ProductImage
                        src={thumbnailUrl ?? representativeProduct?.imageUrl}
                        alt={`${brand} ${subCategory}`}
                        visualKind={representativeProduct?.visualKind ?? visualKind ?? 'drill'}
                        surface="transparent"
                        loading="lazy"
                        compact
                        className="h-full w-full transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <span className="mt-2 line-clamp-2 text-[12.5px] font-semibold leading-snug text-[#18181B] transition-colors group-hover:text-[#DC2626] sm:text-[13px]">
                      {subCategory} <span className="font-normal text-[#71717A] tabular-nums">({productCount})</span>
                    </span>
                  </a>
                )
              )}
            </div>
          )}
        </div>

        {/* Bài viết dài chuẩn SEO + FAQ + JSON-LD Schema bên dưới danh mục sản phẩm của hãng */}
        <BrandSeoArticle
          brand={brand}
          brandOrigin={brandTagline}
          categories={brandCategories.map((c) => ({
            subCategory: c.subCategory,
            productCount: c.productCount,
          }))}
          onSelectBrandCategory={onSelectBrandCategory}
        />
      </div>
    </section>
  );
};
