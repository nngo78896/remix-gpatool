import React from 'react';
import { getCategoryEditorialCopy } from '../../data/categoryGuides';
import { FeaturedCategoryItem } from '../../types/store';
import { CategoryDirectoryItem } from '../../utils/categoryHierarchy';
import { getCategoryChildUrl } from '../../utils/seoUrls';
import { BrandTileGraphic } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';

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
      <header className="mb-4 sm:mb-6">
        <h1 className="text-xl font-bold text-[#172033] sm:text-3xl">
          {editorial.headingTitle}
        </h1>
        <div className="mt-2 max-w-4xl space-y-1.5 text-xs leading-5 text-[#334155] sm:mt-3 sm:space-y-2 sm:text-sm sm:leading-6">
          {editorial.introParagraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
          <p>
            Tất cả sản phẩm đến từ các thương hiệu uy tín như{' '}
            <span className="font-semibold text-[#172033]">{editorial.brandsHighlight}</span>{' '}
            với đầy đủ bảo hành chính hãng và giao hàng toàn quốc.
          </p>
        </div>
      </header>

      {/* Các ô thương hiệu dạng ô vuông lớn thuộc danh mục */}
      {brandOptions.length > 0 && onSelectBrand && (
        <section aria-label={`Thương hiệu ${editorial.headingTitle}`} className="mb-4 sm:mb-6">
          <div className="grid grid-cols-2 border-t border-l border-[#E2E8F0] bg-white sm:grid-cols-3 lg:grid-cols-6">
            {brandOptions.map(({ brand }) => (
              <button
                key={brand}
                type="button"
                onClick={() => onSelectBrand(brand)}
                className="group flex min-w-0 flex-col items-center justify-between border-r border-b border-[#E2E8F0] bg-white p-2.5 text-center transition-colors hover:bg-[#FEF2F2]/40 hover:text-[#DC2626] cursor-pointer sm:p-4"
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

      {/* Bảng 6 cột chứa đầy đủ các mục con của danh mục (bấm vào từng ô để lọc thẳng danh sách sản phẩm) */}
      <section aria-label={`Danh mục con ${editorial.headingTitle}`}>
        <div className="grid grid-cols-2 border-t border-l border-[#E2E8F0] bg-white sm:grid-cols-3 lg:grid-cols-6">
          {subCategories.map(
            ({ subCategory, productCount, representativeProduct, thumbnailUrl, visualKind }) => (
              <a
                key={subCategory}
                href={getCategoryChildUrl(category, subCategory)}
                onClick={(event) => {
                  event.preventDefault();
                  onSelectSubCategory(subCategory);
                }}
                className="group flex min-w-0 flex-col items-center justify-between border-r border-b border-[#E2E8F0] bg-white p-2.5 text-center transition-colors hover:bg-[#FEF2F2]/40 hover:text-[#DC2626] sm:p-4"
              >
                <div className="aspect-square w-full max-w-[88px] overflow-hidden bg-white p-0.5 sm:max-w-[124px] sm:p-1">
                  <ProductImage
                    src={thumbnailUrl ?? (productCount > 0 ? representativeProduct?.imageUrl : undefined)}
                    alt={subCategory}
                    visualKind={visualKind ?? representativeProduct?.visualKind ?? category.visualKind}
                    accentColor={representativeProduct?.colorHex ?? category.accentColor}
                    surface="white"
                    loading="lazy"
                    className="h-full w-full transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="mt-2 w-full sm:mt-3">
                  <span className="block text-xs font-semibold leading-snug text-[#172033] group-hover:text-[#DC2626] sm:text-[13px]">
                    {subCategory}{' '}
                    <span className="font-normal text-[#64748B]">({productCount})</span>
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
