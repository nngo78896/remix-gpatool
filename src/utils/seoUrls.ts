/**
 * @file frontend/src/utils/seoUrls.ts
 * Chức năng: Chuẩn hóa slug và đường dẫn URL thân thiện SEO (Canonical URLs) dùng chung giữa Storefront React và Engine SSR/Sitemap.
 * Liên quan: frontend/src/hooks/useStorefrontSeo.ts, frontend/src/App.tsx, frontend/admin_page/server/storefrontSeo.ts.
 * Vị trí: frontend/src/utils/seoUrls.ts
 */

/**
 * Chức năng: Chuyển chuỗi tiếng Việt có dấu thành slug không dấu chỉ gồm chữ thường, số và dấu gạch ngang.
 * Liên quan: Các hàm getProductUrl, getCategoryUrl, getFeaturedCategoryUrl, getBrandUrl, getArticleUrl bên dưới và frontend/admin_page/server/storefrontSeo.ts.
 * Vị trí: frontend/src/utils/seoUrls.ts
 */
export function toSeoSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Chức năng: Tạo URL chuẩn 3 cấp `/{categoryId}/{subCategory}/{slug}` cho trang chi tiết sản phẩm.
 * Liên quan: frontend/src/App.tsx, frontend/src/components/catalog/ProductCard.tsx, frontend/src/hooks/useStorefrontSeo.ts.
 * Vị trí: frontend/src/utils/seoUrls.ts
 */
export function getProductUrl(product: {
  categoryId: string;
  subCategory: string;
  slug: string;
}): string {
  return `/${toSeoSlug(product.categoryId)}/${toSeoSlug(product.subCategory)}/${toSeoSlug(product.slug)}`;
}

/**
 * Chức năng: Tạo URL danh mục cấp 1 hoặc danh mục con cấp 2 cho trang liệt kê sản phẩm và breadcrumbs.
 * Liên quan: frontend/src/App.tsx, frontend/src/components/layout/Header.tsx, frontend/src/hooks/useStorefrontSeo.ts.
 * Vị trí: frontend/src/utils/seoUrls.ts
 */
export function getCategoryUrl(categoryId: string, subCategory?: string): string {
  const base = `/${toSeoSlug(categoryId)}`;
  if (subCategory && subCategory.trim()) {
    return `${base}/${toSeoSlug(subCategory)}`;
  }
  return base;
}

/** Keeps featured parent routes in the URL while adding the selected product subcategory. */
export function getCategoryChildUrl(
  category: { id: string; slug?: string; categoryId?: string; routeSegment?: string },
  subCategory: string
): string {
  const categorySlug = category.slug ?? category.categoryId ?? category.id;
  const categoryId = category.categoryId ?? category.id;
  if (categoryId === category.id && !category.routeSegment) {
    return getCategoryUrl(categorySlug, subCategory);
  }
  return `/${toSeoSlug(categorySlug)}/${toSeoSlug(category.routeSegment ?? category.id)}/${toSeoSlug(subCategory)}`;
}

/**
 * Chức năng: Tạo URL cho nhóm chuyên mục nổi bật (deal hời, combo giá tốt hoặc nhánh chuyên mục có `routeSegment`).
 * Liên quan: frontend/src/components/catalog/FeaturedCategoryGrid.tsx, frontend/src/components/catalog/CategoryExplorerPage.tsx.
 * Vị trí: frontend/src/utils/seoUrls.ts
 */
export function getFeaturedCategoryUrl(category: {
  id: string;
  slug?: string;
  categoryId?: string;
  routeSegment?: string;
}): string {
  if (category.id === 'deal-hoi-hom-nay' || category.id === 'combo-gia-tot') {
    return `/${category.id}`;
  }
  if (category.routeSegment) {
    const parent = toSeoSlug(category.slug ?? category.categoryId ?? category.id);
    return `/${parent}/${category.routeSegment}`;
  }
  return `/${toSeoSlug(category.slug ?? category.id)}`;
}

/**
 * Chức năng: Tạo URL trang tổng hợp thương hiệu hoặc trang sản phẩm riêng từng thương hiệu.
 * Liên quan: frontend/src/components/catalog/BrandCatalogLanding.tsx, frontend/src/components/catalog/BrandMarqueeStrip.tsx.
 * Vị trí: frontend/src/utils/seoUrls.ts
 */
export function getBrandUrl(brand?: string, subCategory?: string): string {
  if (!brand || brand === 'all') {
    return '/mua-sam-theo-thuong-hieu';
  }
  const base = `/mua-sam-theo-thuong-hieu/${toSeoSlug(brand)}`;
  if (subCategory && subCategory.trim()) {
    return `${base}/${toSeoSlug(subCategory)}`;
  }
  return base;
}

/**
 * Chức năng: Tạo URL bài viết kiến thức / tin tức `/bai-viet/{slug}`.
 * Liên quan: frontend/src/components/catalog/CommunityMediaSection.tsx, frontend/src/App.tsx, frontend/src/hooks/useStorefrontSeo.ts.
 * Vị trí: frontend/src/utils/seoUrls.ts
 */
export function getArticleUrl(slug: string): string {
  return `/bai-viet/${toSeoSlug(slug)}`;
}
