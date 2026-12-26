/**
 * @file frontend/admin_page/server/storefrontSeo.ts
 * @description Bộ máy SEO phía server cho Storefront GPA Tools:
 * - Tự động nhận diện route (Trang chủ, Danh mục, Chuyên mục nổi bật, Thương hiệu, Chi tiết sản phẩm, Bài viết)
 * - Kết hợp cấu hình SEO tinh chỉnh từ Admin DB với dữ liệu thực tế của sản phẩm/danh mục
 * - Sinh Meta Tags chuẩn Google (Title, Description, Canonical, Robots, OpenGraph, Twitter Card)
 * - Sinh Schema.org JSON-LD phong phú (HardwareStore, WebSite + SearchAction, FAQPage, Product + Offer + AggregateRating, CollectionPage + ItemList, BreadcrumbList, Article)
 * - Chèn thẻ <noscript> chứa liên kết danh mục & sản phẩm giúp trình thu thập dữ liệu khám phá 100% URL
 */

import type { Request } from 'express';
import { FEATURED_8_BRANDS, STORE_CATEGORIES } from '../../src/data/categories';
import { STORE_FAQ_ITEMS } from '../../src/data/faqData';
import { HERO_BANNER_IMAGE, STORE_PRODUCTS } from '../../src/data/products';
import { FEATURED_CATEGORIES_16, FEATURED_NEWS, KNOWLEDGE_GUIDES } from '../../src/data/storeShowcase';
import {
  getArticleUrl,
  getBrandUrl,
  getCategoryUrl,
  getFeaturedCategoryUrl,
  getProductUrl,
  toSeoSlug,
} from '../../src/utils/seoUrls';
import type { AdminArticleItem, SeoFields } from '../types/admin';
import type { AdminDatabaseSchema } from './adminSeed';
import { buildArticleFallbackSeo } from './seoAnalyzer';

export interface PublicSeoOverride {
  seoTitle?: string;
  metaDescription?: string;
  focusKeywords?: string[];
  canonicalUrl?: string;
  metaRobots?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  imageAlt?: string;
}

export interface PublicSeoPayload {
  siteName: string;
  siteUrl: string;
  titleTemplate: string;
  defaultDescription: string;
  defaultOgImage: string;
  twitterHandle: string;
  googleSiteVerification: string;
  organizationSchema: AdminDatabaseSchema['seoConfig']['organizationSchema'];
  savedKeywords: string[];
  productsBySlug: Record<string, PublicSeoOverride>;
  categoriesBySlug: Record<string, PublicSeoOverride>;
  brandsBySlug: Record<string, PublicSeoOverride>;
  articlesBySlug: Record<string, PublicSeoOverride>;
}

interface ResolvedRouteSeo {
  title: string;
  description: string;
  keywords: string;
  robots: string;
  canonicalUrl: string;
  ogType: 'website' | 'product' | 'article';
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterHandle: string;
  googleSiteVerification: string;
  productMeta?: {
    priceAmount: number;
    availability: 'in stock' | 'out of stock';
    brand: string;
  };
  jsonLd: Record<string, unknown>;
  noscriptHtml: string;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function toAbsoluteUrl(origin: string, urlOrPath?: string): string {
  const clean = (urlOrPath || '').trim();
  if (!clean) return `${origin}${HERO_BANNER_IMAGE}`;
  if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
  if (clean.startsWith('data:')) return `${origin}${HERO_BANNER_IMAGE}`;
  return `${origin}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

function formatPriceVndText(price: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(price)}đ`;
}

function clampText(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const sliced = clean.slice(0, max);
  const barIdx = sliced.lastIndexOf(' | ');
  if (barIdx >= Math.floor(max * 0.45)) {
    return sliced.slice(0, barIdx).replace(/[\s|—,-]+$/, '');
  }
  const lastSep = Math.max(sliced.lastIndexOf(' — '), sliced.lastIndexOf(' '));
  return (lastSep > Math.floor(max * 0.55) ? sliced.slice(0, lastSep) : sliced).replace(/[\s|—,-]+$/, '');
}

function stripSeoFields(seo?: SeoFields): PublicSeoOverride {
  if (!seo) return {};
  return {
    seoTitle: seo.seoTitle || undefined,
    metaDescription: seo.metaDescription || undefined,
    focusKeywords: Array.isArray(seo.focusKeywords) ? seo.focusKeywords.slice(0, 8) : undefined,
    canonicalUrl: seo.canonicalUrl || undefined,
    metaRobots: seo.metaRobots || undefined,
    ogTitle: seo.ogTitle || undefined,
    ogDescription: seo.ogDescription || undefined,
    ogImage: seo.ogImage || undefined,
    imageAlt: seo.imageAlt || undefined,
  };
}

export function buildPublicSeoPayload(db: AdminDatabaseSchema): PublicSeoPayload {
  const productsBySlug: Record<string, PublicSeoOverride> = {};
  for (const p of db.products) {
    if (p.isPublished) {
      productsBySlug[toSeoSlug(p.slug)] = stripSeoFields(p.seo);
    }
  }

  const categoriesBySlug: Record<string, PublicSeoOverride> = {};
  for (const c of db.categories) {
    if (c.isVisible) {
      categoriesBySlug[toSeoSlug(c.slug)] = stripSeoFields(c.seo);
    }
  }

  const brandsBySlug: Record<string, PublicSeoOverride> = {};
  for (const b of db.brands) {
    brandsBySlug[toSeoSlug(b.slug)] = stripSeoFields(b.seo);
  }

  const articlesBySlug: Record<string, PublicSeoOverride> = {};
  for (const a of db.articles) {
    if (a.isPublished) {
      const seo = (a as AdminArticleItem & { seo?: SeoFields }).seo ?? buildArticleFallbackSeo(a);
      articlesBySlug[toSeoSlug(a.slug)] = stripSeoFields(seo);
    }
  }

  return {
    siteName: db.seoConfig.siteName,
    siteUrl: db.seoConfig.siteUrl || 'https://gpa-tools-ecommerce.vercel.app',
    titleTemplate: db.seoConfig.titleTemplate,
    defaultDescription: db.seoConfig.defaultDescription,
    defaultOgImage: db.seoConfig.defaultOgImage || HERO_BANNER_IMAGE,
    twitterHandle: db.seoConfig.twitterHandle || '@gpatools_vn',
    googleSiteVerification: db.seoConfig.googleSiteVerification || '',
    organizationSchema: db.seoConfig.organizationSchema,
    savedKeywords: Array.isArray(db.seoConfig.savedKeywords) ? db.seoConfig.savedKeywords : [],
    productsBySlug,
    categoriesBySlug,
    brandsBySlug,
    articlesBySlug,
  };
}

export function resolveRequestOrigin(req: Request, db: AdminDatabaseSchema): string {
  const rawProto = String(req.get('x-forwarded-proto') || req.protocol || 'https')
    .split(',')[0]
    .trim();
  const rawHost = String(req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]
    .trim();

  if (rawHost) {
    return `${rawProto}://${rawHost}`.replace(/\/+$/, '');
  }
  return (db.seoConfig.siteUrl || 'https://gpa-tools-ecommerce.vercel.app').replace(/\/+$/, '');
}

export function normalizeRoutePath(rawPath: string): string {
  const withoutQuery = rawPath.split('?')[0].split('#')[0] || '/';
  if (withoutQuery.length > 1) {
    return withoutQuery.replace(/\/+$/, '');
  }
  return '/';
}

export function findMatchingRedirect(
  pathname: string,
  db: AdminDatabaseSchema
): { toPath: string; statusCode: 301 | 302 } | null {
  const clean = normalizeRoutePath(pathname);
  for (const rule of db.seoRedirects || []) {
    if (!rule.isActive) continue;
    const ruleFrom = normalizeRoutePath(rule.fromPath);
    const ruleTo = rule.toPath.trim();
    if (ruleFrom === clean && ruleTo && normalizeRoutePath(ruleTo) !== clean) {
      return {
        toPath: ruleTo,
        statusCode: rule.statusCode === 302 ? 302 : 301,
      };
    }
  }
  return null;
}

function buildNoscriptCatalogHtml(heading: string, summary: string): string {
  const categoryLinks = STORE_CATEGORIES.filter((c) => c.id !== 'mua-sam-theo-thuong-hieu')
    .map((c) => `<li><a href="${escapeHtmlAttr(getCategoryUrl(c.id))}">${escapeHtmlText(c.name)}</a></li>`)
    .join('');

  const featuredLinks = FEATURED_CATEGORIES_16.map(
    (fc) => `<li><a href="${escapeHtmlAttr(getFeaturedCategoryUrl(fc))}">${escapeHtmlText(fc.name)}</a></li>`
  ).join('');

  const brandLinks = FEATURED_8_BRANDS.map(
    (b) => `<li><a href="${escapeHtmlAttr(getBrandUrl(b))}">${escapeHtmlText(b)} chính hãng</a></li>`
  ).join('');

  const productLinks = STORE_PRODUCTS.slice(0, 24)
    .map(
      (p) =>
        `<li><a href="${escapeHtmlAttr(getProductUrl(p))}">${escapeHtmlText(p.name)} — ${escapeHtmlText(formatPriceVndText(p.price))}</a></li>`
    )
    .join('');

  const articleLinks = [...KNOWLEDGE_GUIDES, ...FEATURED_NEWS]
    .map(
      (a) =>
        `<li><a href="${escapeHtmlAttr(getArticleUrl(toSeoSlug(a.title)))}">${escapeHtmlText(a.title)}</a></li>`
    )
    .join('');

  return `<noscript id="gpa-seo-noscript"><main><h1>${escapeHtmlText(heading)}</h1><p>${escapeHtmlText(summary)}</p><section><h2>Danh mục sản phẩm chính</h2><ul><li><a href="/danh-muc">Tất cả danh mục</a></li>${categoryLinks}</ul></section><section><h2>Tiện ích &amp; Ưu đãi</h2><ul><li><a href="/deal-hoi-hom-nay">Ưu đãi nổi bật</a></li><li><a href="/combo-gia-tot">Combo giá tốt</a></li><li><a href="/catalogue">Catalogue</a></li><li><a href="/vi-tri-cua-hang">Vị trí cửa hàng</a></li>${featuredLinks}</ul></section><section><h2>Thương hiệu ủy quyền</h2><ul><li><a href="/mua-sam-theo-thuong-hieu">Tất cả thương hiệu</a></li>${brandLinks}</ul></section><section><h2>Sản phẩm tiêu biểu</h2><ul>${productLinks}</ul></section><section><h2>Kiến thức & Tin tức kỹ thuật</h2><ul>${articleLinks}</ul></section></main></noscript>`;
}

function buildOrganizationObject(origin: string, db: AdminDatabaseSchema) {
  const org = db.seoConfig.organizationSchema;
  return {
    '@type': ['HardwareStore', 'Organization'],
    '@id': `${origin}/#organization`,
    name: db.seoConfig.siteName || 'GPA Tools (Gia Phúc Ân)',
    legalName: org?.legalName || db.seoConfig.siteName || 'Công Ty TNHH Thiết Bị Kỹ Thuật Gia Phúc Ân',
    url: `${origin}/`,
    logo: toAbsoluteUrl(origin, db.seoConfig.defaultOgImage),
    image: toAbsoluteUrl(origin, db.seoConfig.defaultOgImage),
    telephone: org?.hotline || '1800-6868',
    priceRange: org?.priceRange || '250.000₫ - 25.000.000₫',
    address: [
      {
        '@type': 'PostalAddress',
        streetAddress: '268 Lý Thường Kiệt, Phường 14, Quận 10',
        addressLocality: 'TP. Hồ Chí Minh',
        addressCountry: 'VN',
      },
      {
        '@type': 'PostalAddress',
        streetAddress: '118 Trường Chinh, Phương Mai, Quận Đống Đa',
        addressLocality: 'Hà Nội',
        addressCountry: 'VN',
      },
    ],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: '07:30',
        closes: '21:00',
      },
    ],
  };
}

function buildProductOfferSchema(origin: string, price: number, inStock: boolean, url: string) {
  const validUntil = new Date(Date.now() + 365 * 86400_000).toISOString().slice(0, 10);
  return {
    '@type': 'Offer',
    url,
    priceCurrency: 'VND',
    price: Math.round(price),
    priceValidUntil: validUntil,
    itemCondition: 'https://schema.org/NewCondition',
    availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    seller: { '@id': `${origin}/#organization` },
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingRate: {
        '@type': 'MonetaryAmount',
        value: price >= 1500000 ? 0 : 35000,
        currency: 'VND',
      },
      shippingDestination: {
        '@type': 'DefinedRegion',
        addressCountry: 'VN',
      },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
        transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' },
      },
    },
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'VN',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 15,
      returnMethod: 'https://schema.org/ReturnByMail',
      returnFees: 'https://schema.org/FreeReturn',
    },
  };
}

function buildItemListSchema(
  origin: string,
  listName: string,
  products: typeof STORE_PRODUCTS
) {
  return {
    '@type': 'ItemList',
    name: listName,
    numberOfItems: products.length,
    itemListElement: products.slice(0, 12).map((p, index) => {
      const url = `${origin}${getProductUrl(p)}`;
      return {
        '@type': 'ListItem',
        position: index + 1,
        url,
        item: {
          '@type': 'Product',
          name: p.name,
          image: toAbsoluteUrl(origin, p.imageUrl),
          sku: p.sku,
          brand: { '@type': 'Brand', name: p.brand },
          offers: buildProductOfferSchema(origin, p.price, p.inStock, url),
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(p.rating.toFixed(1)),
            reviewCount: Math.max(1, p.reviewCount),
            bestRating: 5,
            worstRating: 1,
          },
        },
      };
    }),
  };
}

export function resolveRouteSeoMeta(
  pathname: string,
  queryQ: string,
  origin: string,
  db: AdminDatabaseSchema
): ResolvedRouteSeo {
  const cleanPath = normalizeRoutePath(pathname);
  const segments = cleanPath.split('/').filter(Boolean);
  const firstSegment = segments[0] || '';
  const twitterHandle = db.seoConfig.twitterHandle || '@gpatools_vn';
  const googleSiteVerification = db.seoConfig.googleSiteVerification || '';
  const defaultOgImg = toAbsoluteUrl(origin, db.seoConfig.defaultOgImage || HERO_BANNER_IMAGE);
  const organizationNode = buildOrganizationObject(origin, db);

  // 1. Trang Quản trị Admin không cho index lên Google
  if (firstSegment === 'admin') {
    return {
      title: 'Quản trị hệ thống | GPA Tools',
      description: 'Cổng quản trị nội bộ GPA Tools.',
      keywords: '',
      robots: 'noindex,nofollow',
      canonicalUrl: `${origin}/admin`,
      ogType: 'website',
      ogTitle: 'GPA Tools Admin',
      ogDescription: 'Cổng quản trị nội bộ GPA Tools.',
      ogImage: defaultOgImg,
      twitterHandle,
      googleSiteVerification,
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'GPA Tools Admin' },
      noscriptHtml: '',
    };
  }

  // 2. Trang Chi tiết Sản phẩm (PDP)
  const lastSegment = segments[segments.length - 1] || '';
  if (
    firstSegment &&
    firstSegment !== 'mua-sam-theo-thuong-hieu' &&
    firstSegment !== 'brands' &&
    firstSegment !== 'bai-viet'
  ) {
    const storeProduct = STORE_PRODUCTS.find((p) => toSeoSlug(p.slug) === toSeoSlug(lastSegment));
    const dbProduct = db.products.find(
      (p) => p.isPublished && toSeoSlug(p.slug) === toSeoSlug(lastSegment)
    );
    const product = storeProduct;

    if (product || dbProduct) {
      const name = dbProduct?.name || product!.name;
      const brand = dbProduct?.brand || product!.brand;
      const sku = dbProduct?.sku || product!.sku;
      const price = dbProduct?.price ?? product!.price;
      const warranty = dbProduct?.warrantyMonths ?? product!.warrantyMonths;
      const rating = dbProduct?.rating ?? product?.rating ?? 4.9;
      const reviewCount = Math.max(1, dbProduct?.reviewCount ?? product?.reviewCount ?? 18);
      const inStock = dbProduct ? dbProduct.stockQuantity > 0 : product!.inStock;
      const categoryId = dbProduct?.categoryId || product!.categoryId;
      const subCategory = dbProduct?.subCategory || product!.subCategory;
      const slug = dbProduct?.slug || product!.slug;
      const canonicalPath = getProductUrl({ categoryId, subCategory, slug });
      const canonicalUrl = `${origin}${canonicalPath}`;
      const imageUrl = toAbsoluteUrl(origin, dbProduct?.imageUrl || product?.imageUrl);
      const adminSeo = dbProduct?.seo;
      const categoryNode = STORE_CATEGORIES.find((c) => c.id === categoryId);

      // Xây dựng chuỗi phân cấp danh mục chính đầy đủ cho BreadcrumbList (cấp 1 -> cấp 2 -> cấp 3...)
      const dbCatById = new Map(db.categories.map((c) => [c.id, c]));
      const primaryChain: { name: string; path: string }[] = [];
      let currCat = dbProduct?.primaryCategoryId ? dbCatById.get(dbProduct.primaryCategoryId) : undefined;
      const visitedCats = new Set<string>();
      while (currCat) {
        if (visitedCats.has(currCat.id)) break;
        visitedCats.add(currCat.id);
        primaryChain.unshift({
          name: currCat.name,
          path:
            currCat.level === 1
              ? getCategoryUrl(currCat.slug || currCat.id)
              : getCategoryUrl(categoryId, currCat.name),
        });
        currCat = currCat.parentId ? dbCatById.get(currCat.parentId) : undefined;
      }
      if (primaryChain.length === 0 && categoryNode) {
        primaryChain.push({ name: categoryNode.name, path: getCategoryUrl(categoryNode.id) });
        if (subCategory) {
          primaryChain.push({ name: subCategory, path: getCategoryUrl(categoryNode.id, subCategory) });
        }
      }

      const title =
        adminSeo?.seoTitle?.trim() || `${name} Chính Hãng | Giá ${formatPriceVndText(price)} — GPA Tools`;
      const description =
        adminSeo?.metaDescription?.trim() ||
        `Mua ${name} (${sku}) thương hiệu ${brand} chính hãng tại GPA Tools chỉ ${formatPriceVndText(price)}. Bảo hành ${warranty} tháng, đổi mới 15 ngày, giao nhanh 2h, đồng kiểm COD.`;
      const keywords = (
        adminSeo?.focusKeywords?.length
          ? adminSeo.focusKeywords
          : [name, `${brand} chính hãng`, subCategory, sku, 'GPA Tools']
      ).join(', ');

      const productSchema = {
        '@type': 'Product',
        '@id': `${canonicalUrl}#product`,
        name,
        image: [imageUrl],
        description,
        sku,
        mpn: sku,
        brand: { '@type': 'Brand', name: brand },
        category: primaryChain.length > 0 ? primaryChain.map((c) => c.name).join(' > ') : subCategory,
        offers: buildProductOfferSchema(origin, price, inStock, canonicalUrl),
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: Number(rating.toFixed(1)),
          reviewCount,
          bestRating: 5,
          worstRating: 1,
        },
      };

      const breadcrumbSchema = {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
          ...primaryChain.map((step, idx) => ({
            '@type': 'ListItem',
            position: idx + 2,
            name: step.name,
            item: `${origin}${step.path}`,
          })),
          {
            '@type': 'ListItem',
            position: primaryChain.length + 2,
            name,
            item: canonicalUrl,
          },
        ],
      };

      const clampedTitle = clampText(title, 72);
      const clampedDescription = clampText(description, 165);
      return {
        title: clampedTitle,
        description: clampedDescription,
        keywords,
        robots: adminSeo?.metaRobots || 'index,follow,max-image-preview:large',
        canonicalUrl,
        ogType: 'product',
        ogTitle: adminSeo?.ogTitle?.trim() || clampedTitle,
        ogDescription: adminSeo?.ogDescription?.trim() || clampedDescription,
        ogImage: adminSeo?.ogImage ? toAbsoluteUrl(origin, adminSeo.ogImage) : imageUrl,
        twitterHandle,
        googleSiteVerification,
        productMeta: {
          priceAmount: Math.round(price),
          availability: inStock ? 'in stock' : 'out of stock',
          brand,
        },
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [organizationNode, productSchema, breadcrumbSchema],
        },
        noscriptHtml: buildNoscriptCatalogHtml(name, description),
      };
    }
  }

  // 3. Trang Thương hiệu (/mua-sam-theo-thuong-hieu, /brands & /brands/:brand)
  if (firstSegment === 'mua-sam-theo-thuong-hieu' || firstSegment === 'brands') {
    if (segments.length === 1) {
      const canonicalUrl = `${origin}/mua-sam-theo-thuong-hieu`;
      const title = 'Mua Sắm Theo Thương Hiệu Chính Hãng | Makita, Bosch, Milwaukee, DeWalt — GPA Tools';
      const description =
        'Đại lý ủy quyền chính hãng Makita, Milwaukee, DeWalt, Bosch, Dekton, Hukan, Total, DCK, Jasic tại GPA Tools. Bảo hành điện tử toàn quốc, giao hỏa tốc 2 giờ.';
      return {
        title,
        description,
        keywords: FEATURED_8_BRANDS.map((b) => `${b} chính hãng`).join(', '),
        robots: 'index,follow,max-image-preview:large',
        canonicalUrl,
        ogType: 'website',
        ogTitle: title,
        ogDescription: description,
        ogImage: defaultOgImg,
        twitterHandle,
        googleSiteVerification,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organizationNode,
            {
              '@type': 'CollectionPage',
              name: 'Thương hiệu dụng cụ chính hãng tại GPA Tools',
              url: canonicalUrl,
              description,
            },
            buildItemListSchema(origin, 'Thiết bị chính hãng đa thương hiệu', STORE_PRODUCTS.slice(0, 12)),
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
                { '@type': 'ListItem', position: 2, name: 'Mua sắm theo thương hiệu', item: canonicalUrl },
              ],
            },
          ],
        },
        noscriptHtml: buildNoscriptCatalogHtml('Thương hiệu dụng cụ chính hãng GPA Tools', description),
      };
    }

    const brandSlug = toSeoSlug(segments[1]);
    const dbBrand = db.brands.find(
      (b) => toSeoSlug(b.slug || b.name) === brandSlug
    );
    const matchedBrand =
      dbBrand?.name ||
      db.products.find(
        (p) =>
          p.isPublished &&
          (toSeoSlug(p.brand) === brandSlug ||
            (p.brands ?? []).some((item) => toSeoSlug(item) === brandSlug))
      )?.brand ||
      STORE_PRODUCTS.find((p) => toSeoSlug(p.brand) === brandSlug)?.brand;

    if (matchedBrand) {
      const brandProductsFromDb = db.products.filter(
        (p) =>
          p.isPublished &&
          (toSeoSlug(p.brand) === brandSlug ||
            (p.brands ?? []).some((item) => toSeoSlug(item) === brandSlug))
      );
      const brandStoreProducts = STORE_PRODUCTS.filter(
        (p) =>
          toSeoSlug(p.brand) === brandSlug ||
          brandProductsFromDb.some((dbP) => dbP.id === p.id)
      );
      const brandProductsCount = Math.max(brandProductsFromDb.length, brandStoreProducts.length);
      const canonicalUrl = `${origin}${getBrandUrl(matchedBrand)}`;
      const adminSeo = dbBrand?.seo;
      const title =
        adminSeo?.seoTitle?.trim() ||
        `Dụng Cụ ${matchedBrand} Chính Hãng Giá Tốt (${brandProductsCount}+ Mẫu) | GPA Tools`;
      const description =
        adminSeo?.metaDescription?.trim() ||
        dbBrand?.description?.trim() ||
        `Mua máy khoan, máy mài, thiết bị ${matchedBrand} chính hãng 100% tại GPA Tools. Tem chống giả, bảo hành điện tử chính hãng, đổi mới 15 ngày, giao nhanh 2h.`;
      const brandOgImage = adminSeo?.ogImage || dbBrand?.bannerUrl || dbBrand?.logoUrl;
      return {
        title,
        description: description.slice(0, 165),
        keywords: (
          adminSeo?.focusKeywords?.length
            ? adminSeo.focusKeywords
            : [`${matchedBrand} chính hãng`, `máy khoan ${matchedBrand}`, `giá máy ${matchedBrand}`, 'GPA Tools']
        ).join(', '),
        robots: adminSeo?.metaRobots || 'index,follow,max-image-preview:large',
        canonicalUrl,
        ogType: 'website',
        ogTitle: adminSeo?.ogTitle?.trim() || title,
        ogDescription: adminSeo?.ogDescription?.trim() || description,
        ogImage: brandOgImage ? toAbsoluteUrl(origin, brandOgImage) : defaultOgImg,
        twitterHandle,
        googleSiteVerification,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organizationNode,
            {
              '@type': 'CollectionPage',
              name: `Sản phẩm chính hãng ${matchedBrand}`,
              url: canonicalUrl,
              description,
            },
            buildItemListSchema(origin, `Sản phẩm ${matchedBrand}`, brandStoreProducts),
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
                { '@type': 'ListItem', position: 3, name: matchedBrand, item: canonicalUrl },
              ],
            },
          ],
        },
        noscriptHtml: buildNoscriptCatalogHtml(`Sản phẩm chính hãng ${matchedBrand}`, description),
      };
    }
  }

  // 4. Trang Bài viết Kiến thức & Tin tức (/bai-viet/:slug)
  if (firstSegment === 'bai-viet' && segments[1]) {
    const slug = toSeoSlug(segments[1]);
    const dbArticle = db.articles.find((a) => a.isPublished && toSeoSlug(a.slug) === slug);
    const guideFallback = KNOWLEDGE_GUIDES.find((g) => toSeoSlug(g.title) === slug);
    const newsFallback = FEATURED_NEWS.find((n) => toSeoSlug(n.title) === slug);

    const articleTitle = dbArticle?.title || guideFallback?.title || newsFallback?.title;
    if (articleTitle) {
      const canonicalUrl = `${origin}${getArticleUrl(slug)}`;
      const summary =
        dbArticle?.summary || guideFallback?.summary || newsFallback?.summary || articleTitle;
      const imageUrl = toAbsoluteUrl(
        origin,
        dbArticle?.thumbnailUrl || newsFallback?.imageUrl || defaultOgImg
      );
      const publishedAt = dbArticle?.publishedAt || new Date().toISOString().slice(0, 10);
      const title =
        articleTitle.length > 48
          ? clampText(`${articleTitle} | GPA Tools`, 68)
          : `${articleTitle} | Cẩm Nang Kỹ Thuật GPA Tools`;

      return {
        title,
        description: clampText(summary, 165),
        keywords: `${dbArticle?.tag || guideFallback?.tag || newsFallback?.category || 'kỹ thuật'}, GPA Tools`,
        robots: 'index,follow,max-image-preview:large',
        canonicalUrl,
        ogType: 'article',
        ogTitle: articleTitle,
        ogDescription: clampText(summary, 165),
        ogImage: imageUrl,
        twitterHandle,
        googleSiteVerification,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organizationNode,
            {
              '@type': 'Article',
              headline: articleTitle,
              description: summary,
              image: [imageUrl],
              datePublished: publishedAt,
              dateModified: (dbArticle?.updatedAt || publishedAt).slice(0, 10),
              author: {
                '@type': 'Organization',
                name: dbArticle?.authorName || 'Đội ngũ kỹ thuật GPA Tools',
              },
              publisher: { '@id': `${origin}/#organization` },
              mainEntityOfPage: canonicalUrl,
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
                { '@type': 'ListItem', position: 2, name: articleTitle, item: canonicalUrl },
              ],
            },
          ],
        },
        noscriptHtml: buildNoscriptCatalogHtml(articleTitle, summary),
      };
    }
  }

  // 5. Trang Chuyên mục / Danh mục nổi bật / Deal / Combo
  if (firstSegment) {
    const featuredItem =
      (firstSegment === 'deal-hoi-hom-nay'
        ? {
            id: 'deal-hoi-hom-nay',
            name: 'Deal Hời Mỗi Ngày — Máy Khoan, Máy Hàn Giảm Sốc',
            tagline: 'Tổng hợp thiết bị cơ khí, máy khoan pin, máy rửa xe giảm giá tốt nhất hôm nay tại GPA Tools.',
          }
        : firstSegment === 'combo-gia-tot'
          ? {
              id: 'combo-gia-tot',
              name: 'Combo Giá Tốt — Bộ Máy Pin & Phụ Kiện Tiết Kiệm 20%',
              tagline: 'Combo 2 máy, vali kèm pin sạc dung lượng cao chính hãng giá ưu đãi tại GPA Tools.',
            }
          : null) ||
      (segments.length === 2
        ? FEATURED_CATEGORIES_16.find(
            (item) =>
              toSeoSlug(item.categoryId ?? item.id) === firstSegment &&
              toSeoSlug(item.routeSegment ?? item.id) === toSeoSlug(segments[1])
          )
        : undefined) ||
      FEATURED_CATEGORIES_16.find((item) => item.id === firstSegment);

    const storeCat = STORE_CATEGORIES.find((c) => c.id === firstSegment);

    if (featuredItem || storeCat) {
      const catId = (featuredItem && 'categoryId' in featuredItem ? featuredItem.categoryId : undefined) || storeCat?.id || firstSegment;
      const dbCat = db.categories.find((c) => toSeoSlug(c.slug) === toSeoSlug(catId));
      const subCat =
        storeCat && segments[1] && !featuredItem
          ? STORE_PRODUCTS.find(
              (p) => p.categoryId === storeCat.id && toSeoSlug(p.subCategory) === toSeoSlug(segments[1])
            )?.subCategory
          : undefined;

      const matchingProducts = STORE_PRODUCTS.filter((p) => {
        if (firstSegment === 'deal-hoi-hom-nay') {
          return Boolean(p.isDailyDeal || (p.originalPrice && p.originalPrice > p.price));
        }
        if (firstSegment === 'combo-gia-tot') {
          return Boolean(p.isCombo);
        }
        if (featuredItem && 'id' in featuredItem && featuredItem.id !== storeCat?.id) {
          return p.featuredGroup === featuredItem.id || p.categoryId === catId;
        }
        if (subCat) {
          return p.categoryId === storeCat?.id && p.subCategory === subCat;
        }
        return p.categoryId === catId;
      });

      const minPrice =
        matchingProducts.length > 0
          ? Math.min(...matchingProducts.map((p) => p.price))
          : 450000;

      const displayName = subCat
        ? `${subCat} — ${storeCat?.name || ''}`
        : featuredItem?.name || storeCat!.name;
      const tagline =
        featuredItem?.tagline || storeCat?.description || dbCat?.description || displayName;
      const canonicalUrl = `${origin}${cleanPath}`;
      const adminSeo = !featuredItem && !subCat ? dbCat?.seo : undefined;

      const title =
        adminSeo?.seoTitle?.trim() ||
        `${displayName} Chính Hãng | Giá Từ ${formatPriceVndText(minPrice)} — GPA Tools`;
      const description =
        adminSeo?.metaDescription?.trim() ||
        `${displayName} chính hãng tại GPA Tools: ${tagline} Đa dạng thương hiệu Makita, Milwaukee, Bosch, Dekton. Giao nhanh 2h, đổi mới 15 ngày.`;

      const catImage = toAbsoluteUrl(
        origin,
        adminSeo?.ogImage || matchingProducts[0]?.imageUrl || dbCat?.imageUrl || defaultOgImg
      );

      const breadcrumbItems = [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
      ];
      if (storeCat && (featuredItem || subCat)) {
        breadcrumbItems.push({
          '@type': 'ListItem',
          position: 2,
          name: storeCat.name,
          item: `${origin}${getCategoryUrl(storeCat.id)}`,
        });
        breadcrumbItems.push({
          '@type': 'ListItem',
          position: 3,
          name: subCat || featuredItem!.name,
          item: canonicalUrl,
        });
      } else {
        breadcrumbItems.push({
          '@type': 'ListItem',
          position: 2,
          name: displayName,
          item: canonicalUrl,
        });
      }

      const clampedCatTitle = clampText(title, 72);
      const clampedCatDesc = clampText(description, 165);
      return {
        title: clampedCatTitle,
        description: clampedCatDesc,
        keywords: (
          adminSeo?.focusKeywords?.length
            ? adminSeo.focusKeywords
            : [displayName, `${displayName} chính hãng`, `mua ${displayName}`, 'GPA Tools']
        ).join(', '),
        robots: adminSeo?.metaRobots || 'index,follow,max-image-preview:large',
        canonicalUrl,
        ogType: 'website',
        ogTitle: adminSeo?.ogTitle?.trim() || title,
        ogDescription: adminSeo?.ogDescription?.trim() || description,
        ogImage: catImage,
        twitterHandle,
        googleSiteVerification,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organizationNode,
            {
              '@type': 'CollectionPage',
              name: displayName,
              url: canonicalUrl,
              description,
            },
            buildItemListSchema(origin, displayName, matchingProducts),
            {
              '@type': 'BreadcrumbList',
              itemListElement: breadcrumbItems,
            },
          ],
        },
        noscriptHtml: buildNoscriptCatalogHtml(displayName, description),
      };
    }
  }

  // 6. Trang chủ (Homepage) hoặc Tìm kiếm (?q=...)
  const cleanSearch = queryQ.trim();
  const isSearchQuery = cleanSearch.length > 0;
  const homeTitle = isSearchQuery
    ? `Tìm kiếm "${cleanSearch}" — Công Cụ & Thiết Bị Chính Hãng | GPA Tools`
    : 'GPA Tools — Máy Khoan Pin, Máy Hàn, Dụng Cụ Kỹ Thuật Chính Hãng';
  const homeDesc = isSearchQuery
    ? `Kết quả tìm kiếm "${cleanSearch}" tại GPA Tools. Hàng chính hãng Makita, Milwaukee, Bosch, DeWalt, Dekton. Giao nhanh 2h, đồng kiểm COD.`
    : db.seoConfig.defaultDescription ||
      'GPA (Gia Phúc Ân) Tools phân phối chính hãng máy khoan pin, máy mài, máy hàn, laser, máy rửa xe & đồ nghề Makita, Milwaukee, Bosch, DeWalt. Giao 2h, đổi mới 15 ngày.';
  const homeKeywords = [
    ...(db.seoConfig.savedKeywords || []),
    'GPA Tools',
    'Gia Phúc Ân Tools',
    'máy khoan pin',
    'máy hàn inverter',
    'dụng cụ cầm tay chính hãng',
  ].join(', ');

  const websiteSchema = {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    url: `${origin}/`,
    name: db.seoConfig.siteName || 'GPA Tools (Gia Phúc Ân)',
    publisher: { '@id': `${origin}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${origin}/?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };

  const faqSchema = {
    '@type': 'FAQPage',
    mainEntity: STORE_FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };

  return {
    title: homeTitle,
    description: clampText(homeDesc, 165),
    keywords: homeKeywords,
    robots: isSearchQuery ? 'noindex,follow' : 'index,follow,max-image-preview:large',
    canonicalUrl: `${origin}/`,
    ogType: 'website',
    ogTitle: homeTitle,
    ogDescription: clampText(homeDesc, 165),
    ogImage: defaultOgImg,
    twitterHandle,
    googleSiteVerification,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        organizationNode,
        websiteSchema,
        buildItemListSchema(origin, 'Sản phẩm công cụ & thiết bị nổi bật GPA Tools', STORE_PRODUCTS.slice(0, 12)),
        faqSchema,
      ],
    },
    noscriptHtml: buildNoscriptCatalogHtml(
      'GPA Tools (Gia Phúc Ân) — Công Cụ & Thiết Bị Kỹ Thuật Chính Hãng',
      homeDesc
    ),
  };
}

export function injectStorefrontSeoHtml(
  rawHtml: string,
  req: Request,
  db: AdminDatabaseSchema
): string {
  const origin = resolveRequestOrigin(req, db);
  const queryQ = typeof req.query.q === 'string' ? req.query.q : '';
  const seo = resolveRouteSeoMeta(req.path || '/', queryQ, origin, db);

  const safeJsonLd = JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c');
  const productMetaTags = seo.productMeta
    ? `\n    <meta property="product:price:amount" content="${seo.productMeta.priceAmount}" />\n    <meta property="product:price:currency" content="VND" />\n    <meta property="product:availability" content="${seo.productMeta.availability}" />\n    <meta property="product:brand" content="${escapeHtmlAttr(seo.productMeta.brand)}" />`
    : '';
  const verificationTag = seo.googleSiteVerification
    ? `\n    <meta name="google-site-verification" content="${escapeHtmlAttr(seo.googleSiteVerification)}" />`
    : '';

  const seoHeadBlock = `
    <title>${escapeHtmlText(seo.title)}</title>
    <meta name="description" content="${escapeHtmlAttr(seo.description)}" />
    <meta name="keywords" content="${escapeHtmlAttr(seo.keywords)}" />
    <meta name="robots" content="${escapeHtmlAttr(seo.robots)}" />
    <link rel="canonical" href="${escapeHtmlAttr(seo.canonicalUrl)}" />
    <meta property="og:site_name" content="${escapeHtmlAttr(db.seoConfig.siteName || 'GPA Tools')}" />
    <meta property="og:locale" content="vi_VN" />
    <meta property="og:type" content="${seo.ogType}" />
    <meta property="og:url" content="${escapeHtmlAttr(seo.canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtmlAttr(seo.ogTitle)}" />
    <meta property="og:description" content="${escapeHtmlAttr(seo.ogDescription)}" />
    <meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="${escapeHtmlAttr(seo.twitterHandle)}" />
    <meta name="twitter:title" content="${escapeHtmlAttr(seo.ogTitle)}" />
    <meta name="twitter:description" content="${escapeHtmlAttr(seo.ogDescription)}" />
    <meta name="twitter:image" content="${escapeHtmlAttr(seo.ogImage)}" />${productMetaTags}${verificationTag}
    <script id="gpa-structured-data" type="application/ld+json">${safeJsonLd}</script>`;

  // Loại bỏ các thẻ meta/title/canonical/og/twitter/jsonld mặc định cũ để tránh trùng lặp trong <head>
  let html = rawHtml
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\s+name="(?:description|keywords|robots|google-site-verification|twitter:[^"]+)"[^>]*\/?>/gi, '')
    .replace(/<meta\s+property="(?:og:[^"]+|product:[^"]+)"[^>]*\/?>/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*\/?>/gi, '')
    .replace(/<script\s+id="gpa-structured-data"[^>]*>[\s\S]*?<\/script>/gi, '');

  html = html.replace('</head>', `${seoHeadBlock}\n  </head>`);

  if (seo.noscriptHtml) {
    html = html.replace('</body>', `    ${seo.noscriptHtml}\n  </body>`);
  }

  return html;
}
