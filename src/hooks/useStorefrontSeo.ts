/**
 * @file frontend/src/hooks/useStorefrontSeo.ts
 * Chức năng: Đồng bộ động thẻ <title>, Meta Tags, Canonical URL, OpenGraph, Twitter Card và Schema.org JSON-LD mỗi khi điều hướng trong Storefront SPA.
 * Liên quan: frontend/src/App.tsx, frontend/src/utils/seoUrls.ts, frontend/admin_page/server/storefrontSeo.ts (`/api/public/seo`).
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */

import { useEffect, useState } from 'react';
import { FEATURED_8_BRANDS } from '../data/categories';
import { STORE_FAQ_ITEMS } from '../data/faqData';
import { HERO_BANNER_IMAGE } from '../data/products';
import { useLiveCatalog } from '../data/liveCatalog';
import { fetchPublicSeo } from '../services/apiClient';
import { FeaturedCategoryItem, FilterState, Product } from '../types/store';
import { findMergedCategoryBySegment } from '../utils/categoryHierarchy';
import {
  getArticleUrl,
  getBrandUrl,
  getCategoryUrl,
  getProductUrl,
  toSeoSlug,
} from '../utils/seoUrls';

/**
 * Chức năng: Kiểu dữ liệu cấu hình SEO ghi đè từ Admin cho từng sản phẩm, danh mục, thương hiệu hoặc bài viết.
 * Liên quan: `PublicSeoPayload` bên dưới và `/api/public/seo` trong frontend/admin_page/server/adminRouter.ts.
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */
interface PublicSeoOverride {
  seoTitle?: string;
  metaDescription?: string;
  focusKeywords?: string[];
  canonicalUrl?: string;
  metaRobots?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
}

/**
 * Chức năng: Cấu trúc dữ liệu phản hồi từ endpoint `/api/public/seo`.
 * Liên quan: `useStorefrontSeo` bên dưới và `frontend/admin_page/server/storefrontSeo.ts`.
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */
interface PublicSeoPayload {
  siteName?: string;
  defaultDescription?: string;
  defaultOgImage?: string;
  twitterHandle?: string;
  savedKeywords?: string[];
  productsBySlug?: Record<string, PublicSeoOverride>;
  categoriesBySlug?: Record<string, PublicSeoOverride>;
  brandsBySlug?: Record<string, PublicSeoOverride>;
  articlesBySlug?: Record<string, PublicSeoOverride>;
}

/**
 * Chức năng: Kiểu bài viết đang xem để tạo metadata và JSON-LD Article tương ứng.
 * Liên quan: `UseStorefrontSeoArgs` bên dưới và `activeArticle` trong frontend/src/App.tsx.
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */
export interface ActiveSeoArticle {
  title: string;
  slug: string;
  categoryLabel: string;
  publishedAt?: string;
  summary: string;
  imageUrl?: string;
}

/**
 * Chức năng: Tập tham số đầu vào truyền vào hook `useStorefrontSeo` từ trạng thái điều hướng hiện tại của Storefront.
 * Liên quan: frontend/src/App.tsx (truyền `selectedProduct`, `activeBrandPage`, `activeFeaturedCategory`, `explorerInitialFilters`, `activeArticle`).
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */
interface UseStorefrontSeoArgs {
  selectedProduct: Product | null;
  activeBrandPage: string | null;
  activeBrandCategory?: string | null;
  activeFeaturedCategory: FeaturedCategoryItem | null;
  explorerInitialFilters?: Partial<FilterState>;
  activeArticle: ActiveSeoArticle | null;
  promotionsPageOpen?: boolean;
  accountPageOpen?: boolean;
}

/**
 * Chức năng: Tạo mới hoặc cập nhật thẻ `<meta>` theo `name` hoặc `property` trong `<head>`.
 * Liên quan: Các nhánh cập nhật SEO ở bên dưới và thẻ meta gốc trong frontend/index.html.
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */
function upsertMeta(attrName: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Chức năng: Tạo mới hoặc cập nhật thẻ `<link rel="canonical">` trong `<head>` cho trang đang mở.
 * Liên quan: frontend/index.html và các hàm tạo URL trong frontend/src/utils/seoUrls.ts.
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */
function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Chức năng: Chèn hoặc ghi đè khối Schema.org JSON-LD (`#gpa-structured-data`) trong `<head>`.
 * Liên quan: `orgSchema`, Product/Article/CollectionPage/WebSite/FAQPage JSON-LD bên dưới và frontend/admin_page/server/storefrontSeo.ts.
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */
function upsertJsonLd(data: Record<string, unknown>): void {
  if (typeof document === 'undefined') return;
  let script = document.getElementById('gpa-structured-data') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'gpa-structured-data';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

/**
 * Chức năng: Chuyển đường dẫn ảnh tương đối hoặc data URL về URL tuyệt đối hợp lệ cho thẻ OpenGraph/JSON-LD.
 * Liên quan: `HERO_BANNER_IMAGE` ở frontend/src/data/products.ts.
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */
function toAbsUrl(origin: string, pathOrUrl?: string): string {
  const v = (pathOrUrl || '').trim();
  if (!v || v.startsWith('data:')) return `${origin}${HERO_BANNER_IMAGE}`;
  if (v.startsWith('http://') || v.startsWith('https://')) return v;
  return `${origin}${v.startsWith('/') ? '' : '/'}${v}`;
}

/**
 * Chức năng: Định dạng giá tiền VNĐ dạng thuần văn bản dùng cho thẻ `<title>` và `<meta name="description">`.
 * Liên quan: `frontend/src/utils/formatters.ts` (`formatVND`).
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */
function formatVndPlain(price: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(price)}đ`;
}

/**
 * Chức năng: Hook chính tải cấu hình SEO từ server và đồng bộ toàn bộ metadata + JSON-LD theo trang đang hiển thị.
 * Liên quan: frontend/src/App.tsx, frontend/src/utils/seoUrls.ts, frontend/admin_page/server/storefrontSeo.ts.
 * Vị trí: frontend/src/hooks/useStorefrontSeo.ts
 */

export function useStorefrontSeo({
  selectedProduct,
  activeBrandPage,
  activeBrandCategory = null,
  activeFeaturedCategory,
  explorerInitialFilters,
  activeArticle,
  promotionsPageOpen = false,
  accountPageOpen = false,
}: UseStorefrontSeoArgs): void {
  // Chức năng: Lưu dữ liệu cấu hình SEO động tải về từ `/api/public/seo`.
  // Liên quan: Endpoint `/api/public/seo` ở frontend/admin_page/server/adminRouter.ts.
  // Vị trí: frontend/src/hooks/useStorefrontSeo.ts
  const {
    products: liveProducts,
    categories: liveCategories,
    brands: liveBrands,
    settings: liveSettings,
    version: liveCatalogVersion,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();
  const [seoData, setSeoData] = useState<PublicSeoPayload | null>(null);

  // Chức năng: Gọi API `/api/public/seo` khi khởi tạo và mỗi khi dữ liệu Admin thay đổi để lấy ghi đè SEO mới nhất.
  // Liên quan: `seoData` và `frontend/admin_page/pages/seo/SeoManagementPage.tsx`.
  // Vị trí: frontend/src/hooks/useStorefrontSeo.ts
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    fetchPublicSeo(controller.signal)
      .then((json) => {
        if (!cancelled && json) setSeoData(json);
      })
      .catch(() => {
        // Bỏ qua nếu ngoại tuyến; fallback dùng dữ liệu danh mục cục bộ
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [liveCatalogVersion]);

  // Chức năng: Cập nhật title, meta description, keywords, robots, canonical, OpenGraph và JSON-LD mỗi khi trang hiện tại hoặc `seoData` thay đổi.
  // Liên quan: 5 nhánh hiển thị (Sản phẩm, Bài viết, Thương hiệu, Danh mục/Tìm kiếm, Trang chủ) ở phía dưới.
  // Vị trí: frontend/src/hooks/useStorefrontSeo.ts
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname.startsWith('/admin')) return;

    const origin = window.location.origin;
    const pathname = window.location.pathname || '/';
    const searchQ = new URLSearchParams(window.location.search).get('q')?.trim() || '';
    const defaultImg = toAbsUrl(origin, seoData?.defaultOgImage || HERO_BANNER_IMAGE);

    const orgSchema = {
      '@type': ['HardwareStore', 'Organization'],
      '@id': `${origin}/#organization`,
      name: seoData?.siteName || liveSettings?.storeName || 'GPA Tools (Gia Phúc Ân)',
      url: `${origin}/`,
      telephone: liveSettings?.hotline || liveSettings?.phone || '1800-6868',
      image: defaultImg,
    };

    // 1. Chi tiết sản phẩm (PDP)
    if (selectedProduct) {
      const override = seoData?.productsBySlug?.[toSeoSlug(selectedProduct.slug)];
      const canonicalUrl = `${origin}${getProductUrl(selectedProduct)}`;
      const title =
        override?.seoTitle?.trim() ||
        `${selectedProduct.name} Chính Hãng | Giá ${formatVndPlain(selectedProduct.price)} — GPA Tools`;
      const description =
        override?.metaDescription?.trim() ||
        `Mua ${selectedProduct.name} (${selectedProduct.sku}) thương hiệu ${selectedProduct.brand} chính hãng tại GPA Tools giá ${formatVndPlain(selectedProduct.price)}. Bảo hành ${selectedProduct.warrantyMonths} tháng, đổi mới 15 ngày, giao nhanh 2h.`;
      const keywords = (
        override?.focusKeywords?.length
          ? override.focusKeywords
          : [selectedProduct.name, `${selectedProduct.brand} chính hãng`, selectedProduct.subCategory, selectedProduct.sku]
      ).join(', ');
      const ogImage = override?.ogImage
        ? toAbsUrl(origin, override.ogImage)
        : toAbsUrl(origin, selectedProduct.imageUrl);
      const catNode = findMergedCategoryBySegment(
        selectedProduct.categoryId,
        liveCategories,
        liveCatalogLoaded
      );

      document.title = title;
      upsertMeta('name', 'description', description.slice(0, 165));
      upsertMeta('name', 'keywords', keywords);
      upsertMeta('name', 'robots', override?.metaRobots || 'index,follow,max-image-preview:large');
      upsertCanonical(canonicalUrl);
      upsertMeta('property', 'og:type', 'product');
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('property', 'og:title', override?.ogTitle?.trim() || title);
      upsertMeta('property', 'og:description', override?.ogDescription?.trim() || description.slice(0, 165));
      upsertMeta('property', 'og:image', ogImage);
      upsertMeta('name', 'twitter:title', override?.ogTitle?.trim() || title);
      upsertMeta('name', 'twitter:description', override?.ogDescription?.trim() || description.slice(0, 165));
      upsertMeta('name', 'twitter:image', ogImage);

      upsertJsonLd({
        '@context': 'https://schema.org',
        '@graph': [
          orgSchema,
          {
            '@type': 'Product',
            name: selectedProduct.name,
            image: [ogImage],
            description,
            sku: selectedProduct.sku,
            brand: { '@type': 'Brand', name: selectedProduct.brand },
            offers: {
              '@type': 'Offer',
              url: canonicalUrl,
              priceCurrency: 'VND',
              price: Math.round(selectedProduct.price),
              availability: selectedProduct.inStock
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
              itemCondition: 'https://schema.org/NewCondition',
            },
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: Number(selectedProduct.rating.toFixed(1)),
              reviewCount: Math.max(1, selectedProduct.reviewCount),
              bestRating: 5,
              worstRating: 1,
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
              ...(catNode
                ? [
                    {
                      '@type': 'ListItem',
                      position: 2,
                      name: catNode.name,
                      item: `${origin}${getCategoryUrl(catNode.slug ?? catNode.id)}`,
                    },
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: selectedProduct.subCategory,
                      item: `${origin}${getCategoryUrl(catNode.slug ?? catNode.id, selectedProduct.subCategory)}`,
                    },
                    { '@type': 'ListItem', position: 4, name: selectedProduct.name, item: canonicalUrl },
                  ]
                : [{ '@type': 'ListItem', position: 2, name: selectedProduct.name, item: canonicalUrl }]),
            ],
          },
        ],
      });
      return;
    }

    // 2. Bài viết Kiến thức / Tin tức
    if (activeArticle) {
      const override = seoData?.articlesBySlug?.[toSeoSlug(activeArticle.slug)];
      const canonicalUrl = `${origin}${getArticleUrl(activeArticle.slug)}`;
      const title = override?.seoTitle?.trim() || `${activeArticle.title} | GPA Tools`;
      const description = (override?.metaDescription?.trim() || activeArticle.summary).slice(0, 165);
      const ogImage = override?.ogImage
        ? toAbsUrl(origin, override.ogImage)
        : toAbsUrl(origin, activeArticle.imageUrl);

      document.title = title;
      upsertMeta('name', 'description', description);
      upsertMeta('name', 'robots', 'index,follow,max-image-preview:large');
      upsertCanonical(canonicalUrl);
      upsertMeta('property', 'og:type', 'article');
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('property', 'og:title', title);
      upsertMeta('property', 'og:description', description);
      upsertMeta('property', 'og:image', ogImage);
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@graph': [
          orgSchema,
          {
            '@type': 'Article',
            headline: activeArticle.title,
            description,
            image: [ogImage],
            datePublished: activeArticle.publishedAt || new Date().toISOString().slice(0, 10),
            publisher: { '@id': `${origin}/#organization` },
            mainEntityOfPage: canonicalUrl,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: activeArticle.title, item: canonicalUrl },
            ],
          },
        ],
      });
      return;
    }

    // 2.5. Trang Ưu đãi nổi bật & Khuyến mãi
    if (promotionsPageOpen) {
      const canonicalUrl = `${origin}/uu-dai-noi-bat`;
      const title = 'Ưu Đãi Nổi Bật, Mã Giảm Giá & Chương Trình Khuyến Mãi | GPA Tools';
      const description =
        'Tổng hợp các chương trình khuyến mãi, mã giảm giá, vé ưu đãi và sản phẩm chính hãng đang giảm giá tại GPA Tools (Gia Phúc Ân).';
      document.title = title;
      upsertMeta('name', 'description', description.slice(0, 165));
      upsertMeta('name', 'robots', 'index,follow,max-image-preview:large');
      upsertCanonical(canonicalUrl);
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('property', 'og:title', title);
      upsertMeta('property', 'og:description', description.slice(0, 165));
      upsertMeta('property', 'og:image', defaultImg);
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@graph': [
          orgSchema,
          { '@type': 'CollectionPage', name: title, url: canonicalUrl, description },
        ],
      });
      return;
    }

    // 2.6. Trang Tài khoản khách hàng
    if (accountPageOpen) {
      const canonicalUrl = `${origin}/tai-khoan`;
      const title = 'Tài Khoản Khách Hàng | GPA Tools';
      const description =
        'Quản lý thông tin tài khoản, lịch sử mua hàng, tra cứu bảo hành điện tử và sản phẩm yêu thích tại GPA Tools (Gia Phúc Ân).';
      document.title = title;
      upsertMeta('name', 'description', description.slice(0, 165));
      upsertMeta('name', 'robots', 'noindex,nofollow');
      upsertCanonical(canonicalUrl);
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('property', 'og:title', title);
      upsertMeta('property', 'og:description', description.slice(0, 165));
      upsertMeta('property', 'og:image', defaultImg);
      return;
    }

    // 3. Trang Thương hiệu
    if (activeBrandPage) {
      if (activeBrandPage === 'all') {
        const canonicalUrl = `${origin}/mua-sam-theo-thuong-hieu`;
        const title = 'Mua Sắm Theo Thương Hiệu Chính Hãng | Makita, Bosch, Milwaukee, DeWalt — GPA Tools';
        const description =
          'Đại lý ủy quyền chính hãng Makita, Milwaukee, DeWalt, Bosch, Dekton, Hukan, Total, DCK tại GPA Tools. Bảo hành điện tử, giao hỏa tốc 2 giờ.';
        document.title = title;
        upsertMeta('name', 'description', description);
        const brandKeywords =
          liveBrands.length > 0 ? liveBrands.map((b) => `${b.name} chính hãng`) : FEATURED_8_BRANDS.map((b) => `${b} chính hãng`);
        upsertMeta('name', 'keywords', brandKeywords.join(', '));
        upsertMeta('name', 'robots', 'index,follow,max-image-preview:large');
        upsertCanonical(canonicalUrl);
        upsertMeta('property', 'og:type', 'website');
        upsertMeta('property', 'og:url', canonicalUrl);
        upsertMeta('property', 'og:title', title);
        upsertMeta('property', 'og:description', description);
        upsertMeta('property', 'og:image', defaultImg);
        upsertJsonLd({
          '@context': 'https://schema.org',
          '@graph': [
            orgSchema,
            { '@type': 'CollectionPage', name: title, url: canonicalUrl, description },
          ],
        });
        return;
      }

      const brandSlug = toSeoSlug(activeBrandPage);
      const override = seoData?.brandsBySlug?.[brandSlug];
      const liveBrandNode = liveBrands.find((b) => toSeoSlug(b.slug || b.name) === brandSlug);
      const canonicalUrl = `${origin}${getBrandUrl(activeBrandPage, activeBrandCategory ?? undefined)}`;
      const brandProducts = liveProducts.filter(
        (p) =>
          (toSeoSlug(p.brand) === brandSlug ||
            (p.brands ?? []).some((b) => toSeoSlug(b) === brandSlug)) &&
          (!activeBrandCategory ||
            p.subCategory === activeBrandCategory ||
            (p.subCategories ?? []).includes(activeBrandCategory))
      );
      const title = activeBrandCategory
        ? `${activeBrandPage} — ${activeBrandCategory} Chính Hãng (${brandProducts.length} Mẫu) | GPA Tools`
        : override?.seoTitle?.trim() ||
          `Danh Mục Sản Phẩm ${activeBrandPage} Chính Hãng (${brandProducts.length}+ Mẫu) | GPA Tools`;
      const description = activeBrandCategory
        ? `Mua ${activeBrandCategory} thương hiệu ${activeBrandPage} chính hãng 100% tại GPA Tools. Tem chống giả, bảo hành điện tử, đổi mới 15 ngày, giao nhanh 2h.`
        : override?.metaDescription?.trim() ||
          liveBrandNode?.description?.trim() ||
          `Khám phá danh mục máy khoan, máy mài, thiết bị ${activeBrandPage} chính hãng 100% tại GPA Tools. Tem chống giả, bảo hành điện tử, giao nhanh 2h.`;
      const brandOgImg = override?.ogImage
        ? toAbsUrl(origin, override.ogImage)
        : liveBrandNode?.bannerUrl
          ? toAbsUrl(origin, liveBrandNode.bannerUrl)
          : defaultImg;
      document.title = title;
      upsertMeta('name', 'description', description.slice(0, 165));
      upsertMeta(
        'name',
        'keywords',
        (
          override?.focusKeywords || [
            `${activeBrandPage} chính hãng`,
            ...(activeBrandCategory ? [`${activeBrandPage} ${activeBrandCategory}`] : []),
            `máy ${activeBrandPage}`,
            'GPA Tools',
          ]
        ).join(', ')
      );
      upsertMeta('name', 'robots', override?.metaRobots || 'index,follow,max-image-preview:large');
      upsertCanonical(canonicalUrl);
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('property', 'og:title', title);
      upsertMeta('property', 'og:description', description.slice(0, 165));
      upsertMeta('property', 'og:image', brandOgImg);
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@graph': [
          orgSchema,
          {
            '@type': 'CollectionPage',
            name: activeBrandCategory ? `${activeBrandPage} — ${activeBrandCategory}` : `Danh mục ${activeBrandPage}`,
            url: canonicalUrl,
            description,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Mua sắm theo thương hiệu',
                item: `${origin}/mua-sam-theo-thuong-hieu`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: activeBrandPage,
                item: `${origin}${getBrandUrl(activeBrandPage)}`,
              },
              ...(activeBrandCategory
                ? [{ '@type': 'ListItem', position: 4, name: activeBrandCategory, item: canonicalUrl }]
                : []),
            ],
          },
        ],
      });
      return;
    }

    // 4. Trang Chuyên mục / Danh mục / Tìm kiếm
    if (activeFeaturedCategory) {
      const catId = activeFeaturedCategory.categoryId || activeFeaturedCategory.id;
      const isSearchPage = activeFeaturedCategory.id === 'tat-ca-ket-qua' && Boolean(explorerInitialFilters?.searchQuery);
      const override = seoData?.categoriesBySlug?.[toSeoSlug(catId)];
      const canonicalUrl = isSearchPage ? `${origin}/` : `${origin}${pathname}`;
      const categoryTitle = explorerInitialFilters?.subCategory
        ? `${activeFeaturedCategory.name} / ${explorerInitialFilters.subCategory}`
        : activeFeaturedCategory.name;
      const title =
        (!explorerInitialFilters?.subCategory && override?.seoTitle?.trim()) ||
        `${categoryTitle} Chính Hãng Giá Tốt | GPA Tools`;
      const description =
        (!explorerInitialFilters?.subCategory && override?.metaDescription?.trim()) ||
        `${categoryTitle} chính hãng tại GPA Tools: ${activeFeaturedCategory.tagline} Giao nhanh 2h, đổi mới 15 ngày, đồng kiểm COD.`;

      document.title = title;
      upsertMeta('name', 'description', description.slice(0, 165));
      upsertMeta('name', 'robots', isSearchPage ? 'noindex,follow' : override?.metaRobots || 'index,follow,max-image-preview:large');
      upsertCanonical(canonicalUrl);
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('property', 'og:title', title);
      upsertMeta('property', 'og:description', description.slice(0, 165));
      upsertMeta('property', 'og:image', toAbsUrl(origin, activeFeaturedCategory.imageUrl));
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@graph': [
          orgSchema,
          { '@type': 'CollectionPage', name: categoryTitle, url: canonicalUrl, description },
        ],
      });
      return;
    }

    // 5. Trang chủ
    const homeTitle = searchQ
      ? `Tìm kiếm "${searchQ}" — Công Cụ & Thiết Bị Chính Hãng | GPA Tools`
      : 'GPA Tools — Máy Khoan Pin, Máy Hàn, Dụng Cụ Kỹ Thuật Chính Hãng';
    const homeDescription =
      seoData?.defaultDescription ||
      'GPA (Gia Phúc Ân) Tools phân phối chính hãng máy khoan pin, máy mài, máy hàn, laser, máy rửa xe & đồ nghề Makita, Milwaukee, Bosch, DeWalt. Giao 2h, đổi mới 15 ngày.';
    const homeUrl = `${origin}/`;

    document.title = homeTitle;
    upsertMeta('name', 'description', homeDescription.slice(0, 165));
    upsertMeta('name', 'robots', searchQ ? 'noindex,follow' : 'index,follow,max-image-preview:large');
    upsertCanonical(homeUrl);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:url', homeUrl);
    upsertMeta('property', 'og:title', homeTitle);
    upsertMeta('property', 'og:description', homeDescription.slice(0, 165));
    upsertMeta('property', 'og:image', defaultImg);

    upsertJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        orgSchema,
        {
          '@type': 'WebSite',
          '@id': `${origin}/#website`,
          url: homeUrl,
          name: seoData?.siteName || 'GPA Tools (Gia Phúc Ân)',
          potentialAction: {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${origin}/?q={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@type': 'FAQPage',
          mainEntity: STORE_FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        },
      ],
    });
  }, [
    seoData,
    liveProducts,
    liveCategories,
    liveBrands,
    liveSettings,
    liveCatalogLoaded,
    selectedProduct,
    activeBrandPage,
    activeBrandCategory,
    activeFeaturedCategory,
    explorerInitialFilters,
    activeArticle,
    promotionsPageOpen,
    accountPageOpen,
  ]);
}
