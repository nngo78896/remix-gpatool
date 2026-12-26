import React from 'react';
import { getCategoryEditorialCopy } from '../../data/categoryGuides';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { FeaturedCategoryItem } from '../../types/store';
import { CategoryDirectoryItem } from '../../utils/categoryHierarchy';
import { getCategoryChildUrl } from '../../utils/seoUrls';
import { BrandTileGraphic } from '../common/BrandThumb';
import { IndustrialPageBanner } from '../common/IndustrialPageBanner';
import { ProductImage } from '../common/ProductImage';

function resolveCategoryBannerImage(category: FeaturedCategoryItem): string {
  const key = `${category.id} ${category.categoryId ?? ''} ${category.visualKind ?? ''}`.toLowerCase();
  if (key.includes('han') || key.includes('welder') || key.includes('plasma')) {
    return PUBLIC_IMAGES.bannerHeroWeldingCut;
  }
  if (key.includes('laser') || key.includes('do-luong') || key.includes('kiem-tra')) {
    return PUBLIC_IMAGES.bannerHeroLaserMeasure;
  }
  if (key.includes('rua') || key.includes('washer') || key.includes('ap-luc')) {
    return PUBLIC_IMAGES.bannerSubPressureClean;
  }
  if (key.includes('hut-bui') || key.includes('vacuum')) {
    return PUBLIC_IMAGES.bannerSubPressureClean;
  }
  if (key.includes('cam-tay') || key.includes('handtool') || key.includes('tuyp') || key.includes('co-le')) {
    return PUBLIC_IMAGES.bannerSubHandTools;
  }
  if (key.includes('pin') || key.includes('drill') || key.includes('khoan') || key.includes('battery')) {
    return PUBLIC_IMAGES.bannerHeroCordlessCombo;
  }
  return PUBLIC_IMAGES.bannerHeroPowerTools;
}

interface CategoryLandingPageProps {
  category: FeaturedCategoryItem;
  overview?: string;
  brands?: string[];
  brandOptions?: { brand: string; count: number }[];
  subCategories: CategoryDirectoryItem[];
  onSelectSubCategory: (subCategory: string) => void;
  onSelectBrand?: (brand: string) => void;
}

export const CategoryLandingPage: React.FC<CategoryLandingPageProps> = ({
  category,
  overview,
  brands = [],
  brandOptions = [],
  subCategories,
  onSelectSubCategory,
  onSelectBrand,
}) => {
  const editorial = getCategoryEditorialCopy(category, brands, overview);

  return (
    <section className="mx-auto min-h-[60vh] w-full max-w-[1360px] flex-1 px-3 py-4 pb-16 sm:px-6 sm:py-8 sm:pb-20 md:pb-12 lg:px-8">
      <IndustrialPageBanner
        imageUrl={resolveCategoryBannerImage(category)}
        imageAlt={`Danh mục ${editorial.headingTitle} chính hãng GPA Tools`}
        eyebrow="Danh mục chính hãng GPA Tools"
        title={editorial.headingTitle}
        description={
          editorial.introParagraphs[0] ||
          `Khám phá các dòng ${editorial.headingTitle} chính hãng từ ${editorial.brandsHighlight}.`
        }
        accent="red"
        className="mb-4 sm:mb-6"
        rightSlot={
          subCategories.length > 0 ? (
            <div className="inline-flex items-center gap-3 rounded-xl border border-white/20 bg-black/55 px-4 py-2.5 backdrop-blur-sm">
              <div className="font-mono text-2xl font-black leading-none text-[#FDE047] tabular-nums">
                {subCategories.length}
              </div>
              <div className="text-[10px] font-bold uppercase leading-tight tracking-wider text-[#E4E4E7]">
                Nhóm con
                <br />
                chính hãng
              </div>
            </div>
          ) : undefined
        }
      />

      {editorial.introParagraphs.length > 1 && (
        <div className="mb-4 max-w-4xl space-y-1.5 text-xs leading-5 text-[#334155] sm:mb-5 sm:space-y-2 sm:text-sm sm:leading-6">
          {editorial.introParagraphs.slice(1).map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
          <p>
            Tất cả sản phẩm đến từ các thương hiệu uy tín như{' '}
            <span className="font-semibold text-[#172033]">{editorial.brandsHighlight}</span>{' '}
            với đầy đủ bảo hành chính hãng và giao hàng toàn quốc.
          </p>
        </div>
      )}

      {/* Các ô thương hiệu dạng ô vuông lớn thuộc danh mục */}
      {brandOptions.length > 0 && onSelectBrand && (
        <section aria-label={`Thương hiệu ${editorial.headingTitle}`} className="mb-4 sm:mb-6">
          <div className="grid grid-cols-2 border-t border-l border-[#E2E8F0] bg-white sm:grid-cols-3 lg:grid-cols-6">
            {brandOptions.map(({ brand }) => (
              <button
                key={brand}
                type="button"
                onClick={() => onSelectBrand(brand)}
                className="group relative flex min-w-0 flex-col items-center justify-between border-r border-b border-[#E2E8F0] bg-[#FAFAFA] p-2.5 text-center opacity-55 grayscale-[38%] transition-all duration-200 ease-out hover:z-20 hover:-translate-y-1.5 hover:scale-[1.03] hover:border-[#DC2626] hover:bg-white hover:text-[#DC2626] hover:opacity-100 hover:grayscale-0 hover:brightness-105 hover:shadow-[0_0_18px_rgba(220,38,38,0.32),0_10px_22px_-6px_rgba(0,0,0,0.18)] cursor-pointer sm:p-4"
              >
                <div className="flex aspect-square w-full max-w-[88px] items-center justify-center overflow-hidden bg-white p-1 sm:max-w-[124px] sm:p-2">
                  <BrandTileGraphic brand={brand} />
                </div>
                <div className="mt-2 w-full sm:mt-3">
                  <span className="block truncate text-xs font-semibold leading-snug text-[#172033] group-hover:text-[#DC2626] sm:text-[13px]">
                    {brand}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Lưới danh mục con hòa thẳng vào nền web với ảnh xóa nền trong suốt */}
      <section aria-label={`Danh mục con ${editorial.headingTitle}`}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {subCategories.map(
            ({ subCategory, productCount, representativeProduct, thumbnailUrl, visualKind }) => (
              <a
                key={subCategory}
                href={getCategoryChildUrl(category, subCategory)}
                onClick={(event) => {
                  event.preventDefault();
                  onSelectSubCategory(subCategory);
                }}
                className="group relative flex min-w-0 flex-col items-center text-center cursor-pointer"
              >
                <div className="flex aspect-square w-full max-w-[132px] items-center justify-center bg-transparent p-1">
                  <ProductImage
                    src={thumbnailUrl ?? (productCount > 0 ? representativeProduct?.imageUrl : undefined)}
                    alt={subCategory}
                    visualKind={visualKind ?? representativeProduct?.visualKind ?? category.visualKind}
                    accentColor={representativeProduct?.colorHex ?? category.accentColor}
                    surface="transparent"
                    loading="lazy"
                    compact
                    className="h-full w-full transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="mt-2 w-full">
                  <span className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-[#18181B] transition-colors group-hover:text-[#DC2626] sm:text-[13px]">
                    {subCategory}{' '}
                    <span className="font-normal text-[#71717A] tabular-nums">({productCount})</span>
                  </span>
                </div>
                <span className="sr-only">
                  Xem {productCount} sản phẩm trong danh mục {subCategory}
                </span>
              </a>
            )
          )}
        </div>
      </section>

      {/* Bài viết ngắn về danh mục ở bên dưới */}
      <section
        aria-label={`Kiến thức chọn mua ${editorial.headingTitle}`}
        className="mt-6 border-t border-[#E2E8F0] pt-4 sm:mt-8 sm:pt-6"
      >
        <h2 className="text-base font-bold text-[#172033] sm:text-lg">
          {editorial.articleTitle}
        </h2>
        <div className="mt-2 max-w-4xl space-y-2 text-xs leading-5 text-[#475569] sm:mt-3 sm:space-y-2.5 sm:text-sm sm:leading-6">
          <p>{editorial.articleLead}</p>
          {editorial.articlePoints.map((point, index) => (
            <p key={index}>
              {point.lead && (
                <strong className="font-semibold text-[#172033]">{point.lead} </strong>
              )}
              {point.body}
            </p>
          ))}
        </div>
      </section>
    </section>
  );
};
