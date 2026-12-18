/**
 * @file server/services/publicService.ts
 * @description Shared TypeScript REST handlers for public endpoints:
 * - GET  /api/health
 * - POST /api/advisor
 * - GET  /api/public/seo
 * - GET  /api/public/promotions
 */

import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { buildPublicSeoPayload } from '../../admin_page/server/storefrontSeo';
import type { AdminCategory, AdminProduct, MerchandisingZone } from '../../admin_page/types/admin';
import { toSlug } from '../../admin_page/utils/formatters';
import { STORE_PRODUCTS } from '../../src/data/products';
import type { Product, VisualKind } from '../../src/types/store';
import { normalizeVietnameseText } from '../../src/utils/formatters';
import { testMysqlConnection } from '../database/connection';
import { getDb, registerDbCacheInvalidator } from '../repositories/storeRepository';
import type { ApiRequest, ApiResponse } from '../types/http';
import { getQueryParams, paginateList, readJsonBody, sendJson } from '../utils/http';
import { getSoonestFlashSaleEndMs, isFlashSaleProductActive } from './flashSaleService';

interface CatalogSummaryItem {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  powerSource: string;
  keySpecs: string;
}

interface AdvisorRequestBody {
  query?: string;
  userLevel?: 'beginner' | 'diy' | 'pro';
  catalog?: CatalogSummaryItem[];
}

function createGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function handleHealth(_req: ApiRequest, res: ApiResponse): Promise<void> {
  const dbStatus = await testMysqlConnection();
  sendJson(
    res,
    200,
    {
      status: 'ok',
      service: 'gpa-tools-storefront',
      runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-express',
      timestamp: new Date().toISOString(),
      database: dbStatus,
    },
    { 'Cache-Control': 'no-store' }
  );
}

export async function handleAdvisor(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Phương thức không được hỗ trợ. Vui lòng sử dụng POST.' });
    return;
  }

  try {
    const body = await readJsonBody<AdvisorRequestBody>(req);
    const query = typeof body.query === 'string' ? body.query.trim() : '';

    if (!query) {
      sendJson(res, 400, {
        error: 'Vui lòng nhập mô tả công việc hoặc yêu cầu kỹ thuật cần tư vấn.',
      });
      return;
    }

    const ai = createGenAIClient();
    if (!ai) {
      sendJson(res, 503, {
        error:
          'Dịch vụ tư vấn AI chưa được cấu hình khóa API trên máy chủ. Bạn vẫn có thể sử dụng bộ lọc thông minh hoặc gọi Hotline 1800-6868 để gặp kỹ thuật viên.',
      });
      return;
    }

    const catalog = Array.isArray(body.catalog) ? body.catalog.slice(0, 20) : [];
    const userLevelLabel =
      body.userLevel === 'pro'
        ? 'Thợ chuyên nghiệp / Nhà thầu công trình'
        : body.userLevel === 'diy'
          ? 'Người dùng gia đình / Tự sửa chữa (DIY)'
          : 'Người mới bắt đầu / Người lớn tuổi cần máy dễ dùng, an toàn';

    const prompt = `
Khách hàng thuộc nhóm: ${userLevelLabel}
Nhu cầu cần tư vấn: "${query}"

Danh mục thiết bị hiện có tại GPA (Gia Phúc Ân) Tools (chỉ gợi ý các mã ID có trong danh sách này nếu phù hợp):
${JSON.stringify(catalog, null, 2)}

Hãy phân tích kỹ bài toán thực tế của khách hàng (vật liệu làm việc, tần suất sử dụng, yêu cầu an toàn, cân nặng cầm nắm, nguồn pin hay điện 220V, ngân sách), sau đó đưa ra khuyến nghị rõ ràng, dễ hiểu cho mọi lứa tuổi bằng tiếng Việt chuẩn xác.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'Bạn là Kỹ sư trưởng tư vấn thiết bị cơ khí & dụng cụ điện cầm tay tại cửa hàng GPA (Gia Phúc Ân) Tools. Luôn trả lời bằng tiếng Việt rõ ràng, mạch lạc, không dùng biệt ngữ khó hiểu, ưu tiên an toàn lao động và tư vấn trung thực theo đúng thông số kỹ thuật.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.HIGH,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'Kết luận tư vấn ngắn gọn, dễ hiểu trong 2-3 câu dành cho khách hàng.',
            },
            technicalReasons: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 đến 4 luận điểm kỹ thuật giải thích lý do nên chọn loại máy/công suất này.',
            },
            safetyNotes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 lưu ý an toàn và phụ kiện bảo hộ cần thiết khi sử dụng.',
            },
            recommendedIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Danh sách tối đa 3 mã id sản phẩm phù hợp nhất lấy chính xác từ danh mục đầu vào.',
            },
          },
          required: ['summary', 'technicalReasons', 'safetyNotes', 'recommendedIds'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);

    sendJson(res, 200, {
      summary: parsed.summary || '',
      technicalReasons: Array.isArray(parsed.technicalReasons) ? parsed.technicalReasons : [],
      safetyNotes: Array.isArray(parsed.safetyNotes) ? parsed.safetyNotes : [],
      recommendedIds: Array.isArray(parsed.recommendedIds) ? parsed.recommendedIds : [],
    });
  } catch (error: unknown) {
    console.error('Lỗi khi gọi API tư vấn kỹ thuật:', error);
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể xử lý yêu cầu tư vấn vào lúc này.';
    sendJson(res, 500, {
      error: `Hệ thống tư vấn AI tạm thời gián đoạn (${message}). Vui lòng thử lại sau hoặc gọi kỹ thuật viên 1800-6868.`,
    });
  }
}

export async function handlePublicSeo(_req: ApiRequest, res: ApiResponse): Promise<void> {
  const db = await getDb();
  sendJson(res, 200, buildPublicSeoPayload(db), {
    'Cache-Control': 'no-store',
  });
}

export async function handlePublicPromotions(_req: ApiRequest, res: ApiResponse): Promise<void> {
  const db = await getDb();
  const activeCampaigns = db.campaigns.filter((c) => c.isActive);
  const activeCoupons = db.coupons.filter(
    (c) => c.isActive && c.usedCount < c.usageLimit
  );
  const popupBanners = db.banners
    .filter((b) => b.isVisible && b.position === 'popup')
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const promoBanners = db.banners
    .filter(
      (b) =>
        b.isVisible &&
        (b.position === 'popup' || b.position === 'sub_banner' || b.position === 'category_banner')
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const promoBlocks = db.contentBlocks
    .filter(
      (b) =>
        b.isVisible &&
        (b.type === 'promo_products' || b.type === 'popup' || b.type === 'header')
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const discountedProducts = db.products.filter((p) => {
    if (!p.isPublished) return false;
    const effectivePrice = p.promoPrice && p.promoPrice > 0 ? p.promoPrice : p.price;
    const compareBase = p.originalPrice ?? p.price;
    return (
      effectivePrice < compareBase ||
      (typeof p.discountPercent === 'number' && p.discountPercent > 0) ||
      (typeof p.promoPrice === 'number' && p.promoPrice > 0 && p.promoPrice < p.price)
    );
  });

  sendJson(
    res,
    200,
    {
      syncedAt: new Date().toISOString(),
      campaigns: activeCampaigns.map((c) => ({
        id: c.id,
        name: c.name,
        bannerTitle: c.bannerTitle,
        bannerImageUrl: c.bannerImageUrl,
        ticketImageUrl: c.ticketImageUrl,
        scopeLabel: c.scopeLabel,
        startAt: c.startAt,
        endAt: c.endAt,
      })),
      coupons: activeCoupons.map((cp) => ({
        id: cp.id,
        code: cp.code,
        name: cp.name,
        discountType: cp.discountType,
        discountValue: cp.discountValue,
        minOrderValue: cp.minOrderValue,
        usageLimit: cp.usageLimit,
        usedCount: cp.usedCount,
        scope: cp.scope,
        targetIds: cp.targetIds,
        ticketImageUrl: cp.ticketImageUrl,
        promoImageUrl: cp.promoImageUrl,
        startAt: cp.startAt,
        endAt: cp.endAt,
      })),
      popupBanners: popupBanners.map((b) => ({
        id: b.id,
        title: b.title,
        eyebrow: b.eyebrow,
        subtitle: b.subtitle,
        imageUrl: b.imageUrl,
        linkUrl: b.linkUrl,
        actionLabel: b.actionLabel,
        position: b.position,
        targetCategoryId: b.targetCategoryId,
        startAt: b.startAt,
        endAt: b.endAt,
      })),
      promoBanners: promoBanners.map((b) => ({
        id: b.id,
        title: b.title,
        eyebrow: b.eyebrow,
        subtitle: b.subtitle,
        imageUrl: b.imageUrl,
        linkUrl: b.linkUrl,
        actionLabel: b.actionLabel,
        position: b.position,
        targetCategoryId: b.targetCategoryId,
        startAt: b.startAt,
        endAt: b.endAt,
      })),
      promoBlocks: promoBlocks.map((bl) => ({
        id: bl.id,
        type: bl.type,
        title: bl.title,
        summary: bl.summary,
        bodyText: bl.bodyText,
        imageUrl: bl.imageUrl,
        ctaLabel: bl.ctaLabel,
        linkUrl: bl.linkUrl,
        startAt: bl.startAt,
        endAt: bl.endAt,
      })),
      discountedProducts: discountedProducts.map((p) => {
        const effectivePrice =
          p.promoPrice && p.promoPrice > 0 && p.promoPrice < (p.originalPrice ?? p.price)
            ? p.promoPrice
            : p.price;
        const baseOriginal =
          p.originalPrice && p.originalPrice > effectivePrice
            ? p.originalPrice
            : p.price > effectivePrice
              ? p.price
              : undefined;
        const discountPercent =
          p.discountPercent && p.discountPercent > 0
            ? p.discountPercent
            : baseOriginal && baseOriginal > effectivePrice
              ? Math.round(((baseOriginal - effectivePrice) / baseOriginal) * 100)
              : 0;

        return {
          id: p.id,
          slug: p.slug,
          sku: p.sku,
          name: p.name,
          brand: p.brand,
          categoryId: p.categoryId,
          subCategory: p.subCategory,
          powerSource: p.powerSource,
          price: effectivePrice,
          originalPrice: baseOriginal,
          promoPrice: p.promoPrice,
          discountPercent,
          imageUrl: p.imageUrl,
          inStock: p.stockQuantity > 0,
          shortSummary: p.shortSummary,
          description: p.description,
          origin: p.origin,
          warrantyMonths: p.warrantyMonths,
          rating: p.rating,
          reviewCount: p.reviewCount,
          specs: p.specs,
          variants: p.variants,
        };
      }),
    },
    { 'Cache-Control': 'no-store' }
  );
}

const STORE_PRODUCT_BY_ID = new Map(STORE_PRODUCTS.map((p) => [p.id, p]));

interface CachedEntry<T> {
  expiresAt: number;
  payload: T;
}

const CACHE_TTL_MS = 30_000;
const MAX_QUERY_CACHE_SIZE = 120;
let catalogCache: CachedEntry<Record<string, unknown>> | null = null;
const productsQueryCache = new Map<string, CachedEntry<Record<string, unknown>>>();

registerDbCacheInvalidator(() => {
  catalogCache = null;
  productsQueryCache.clear();
});

function isWithinScheduleWindow(startAt?: string, endAt?: string, nowMs = Date.now()): boolean {
  if (startAt) {
    const startMs = new Date(startAt).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (endAt) {
    const endMs = new Date(endAt).getTime();
    if (!Number.isNaN(endMs) && nowMs > endMs) return false;
  }
  return true;
}

function getEffectiveSalePrice(p: AdminProduct): number {
  return p.promoPrice && p.promoPrice > 0 && p.promoPrice < (p.originalPrice ?? p.price)
    ? p.promoPrice
    : p.price;
}

function matchesProductBrandSlug(p: Pick<AdminProduct, 'brand' | 'brands'>, targetSlug: string): boolean {
  const all = Array.from(new Set([p.brand, ...(p.brands ?? [])].filter(Boolean)));
  return all.some((b) => toSlug(b) === targetSlug);
}

function matchesProductCategoryTree(
  p: Pick<AdminProduct, 'categoryId' | 'primaryCategoryId' | 'categoryIds'>,
  targetCategoryIdOrSlug: string,
  categoriesById: Map<string, AdminCategory>,
  categoriesBySlug: Map<string, AdminCategory>
): boolean {
  const targetSlug = toSlug(targetCategoryIdOrSlug);
  const matchedNode = categoriesById.get(targetCategoryIdOrSlug) ?? categoriesBySlug.get(targetSlug);
  const targetIds = new Set<string>([targetCategoryIdOrSlug, targetSlug]);
  if (matchedNode) {
    targetIds.add(matchedNode.id);
    if (matchedNode.slug) targetIds.add(matchedNode.slug);
  }

  const assigned = [p.primaryCategoryId, p.categoryId, ...(p.categoryIds ?? [])].filter(
    (id): id is string => Boolean(id)
  );
  if (assigned.some((id) => targetIds.has(id) || targetIds.has(toSlug(id)))) return true;

  for (const id of assigned) {
    let curr = categoriesById.get(id);
    const visited = new Set<string>();
    while (curr?.parentId) {
      if (visited.has(curr.parentId)) break;
      visited.add(curr.parentId);
      if (targetIds.has(curr.parentId)) return true;
      curr = categoriesById.get(curr.parentId);
    }
  }
  return false;
}

function resolveMerchandisingZoneProductIds(
  zone: MerchandisingZone,
  publishedProducts: AdminProduct[],
  categoriesById: Map<string, AdminCategory>,
  categoriesBySlug: Map<string, AdminCategory>,
  nowMs = Date.now()
): string[] {
  if (!zone.isEnabled || !isWithinScheduleWindow(zone.startAt, zone.endAt, nowMs)) {
    return [];
  }

  const publishedMap = new Map(publishedProducts.map((p) => [p.id, p]));
  const maxItems = Math.max(1, zone.maxItems || 8);

  const manualIds = [...(zone.items ?? [])]
    .filter(
      (item) =>
        item.isEnabled &&
        publishedMap.has(item.productId) &&
        isWithinScheduleWindow(item.startAt, item.endAt, nowMs)
    )
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
    .map((item) => item.productId);

  if (zone.mode === 'manual') {
    return manualIds.slice(0, maxItems);
  }

  let pool = publishedProducts;
  if (zone.scope === 'brand' && zone.targetBrandSlug) {
    const slug = toSlug(zone.targetBrandSlug);
    pool = pool.filter((p) => matchesProductBrandSlug(p, slug));
  } else if (zone.scope === 'category' && zone.targetCategoryId) {
    pool = pool.filter((p) =>
      matchesProductCategoryTree(p, zone.targetCategoryId!, categoriesById, categoriesBySlug)
    );
  }

  let autoCandidates: AdminProduct[] = [];
  switch (zone.autoRule) {
    case 'bestseller':
      autoCandidates = [...pool].sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0));
      break;
    case 'newest':
      autoCandidates = [...pool].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
    case 'discounted':
      autoCandidates = [...pool]
        .filter((p) => {
          const eff = getEffectiveSalePrice(p);
          const orig = p.originalPrice ?? p.price;
          return orig > eff || (typeof p.discountPercent === 'number' && p.discountPercent > 0);
        })
        .sort((a, b) => {
          const discA = (a.originalPrice ?? a.price) - getEffectiveSalePrice(a);
          const discB = (b.originalPrice ?? b.price) - getEffectiveSalePrice(b);
          return discB - discA;
        });
      break;
    case 'top_rated':
      autoCandidates = [...pool].sort(
        (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
      );
      break;
    case 'brand':
    case 'category':
    case 'featured':
    default:
      autoCandidates = [...pool].sort(
        (a, b) =>
          (b.rating ?? 0) * 10 + (b.salesCount ?? 0) - ((a.rating ?? 0) * 10 + (a.salesCount ?? 0))
      );
      break;
  }

  const autoIds = autoCandidates.map((p) => p.id);
  if (zone.mode === 'auto') {
    return autoIds.slice(0, maxItems);
  }

  const combined = [...manualIds];
  const seen = new Set(combined);
  for (const id of autoIds) {
    if (combined.length >= maxItems) break;
    if (!seen.has(id)) {
      seen.add(id);
      combined.push(id);
    }
  }
  return combined.slice(0, maxItems);
}

function inferVisualKind(categoryId: string, subCategory: string, name: string): VisualKind {
  const hay = `${categoryId} ${subCategory} ${name}`.toLowerCase();
  if (categoryId === 'may-han-phu-kien') {
    if (hay.includes('phụ kiện') || hay.includes('dây hàn') || hay.includes('que hàn') || hay.includes('nón hàn')) {
      return 'welding-accessory';
    }
    return 'welder';
  }
  if (categoryId === 'may-rua-ap-luc' || hay.includes('rửa áp lực') || hay.includes('rửa xe')) return 'washer';
  if (categoryId === 'dung-cu-khi-nen' || hay.includes('nén khí')) return 'compressor';
  if (categoryId === 'may-phat-dien' || hay.includes('phát điện')) return 'generator';
  if (categoryId === 'may-can-bang-laser' || categoryId === 'thiet-bi-kiem-tra-do-luong' || hay.includes('laser')) {
    return 'laser';
  }
  if (categoryId === 'thang' || hay.includes('thang ')) return 'ladder';
  if (categoryId === 'bao-ho-lao-dong' || hay.includes('bảo hộ') || hay.includes('cách điện')) return 'safety';
  if (categoryId === 'dung-cu-cam-tay') return 'handtools';
  if (hay.includes('bu lông') || hay.includes('bulong')) return 'impact-wrench';
  if (hay.includes('mài') || hay.includes('chà nhám') || hay.includes('đánh bóng')) return 'grinder';
  if (hay.includes('cưa')) return 'saw';
  if (hay.includes('cắt sắt') || hay.includes('máy cắt')) return 'chop-saw';
  if (hay.includes('đục bê tông')) return 'demolition';
  if (hay.includes('hút bụi') || hay.includes('thổi bụi')) return 'vacuum';
  if (hay.includes('cắt cỏ') || hay.includes('tỉa') || hay.includes('cây cảnh')) return 'garden';
  if (hay.includes('pin & bộ sạc') || hay.includes('pin sạc')) return 'battery';
  return 'drill';
}

function inferFeaturedGroup(
  p: AdminProduct,
  categoryIds: string[],
  subCategories: string[]
): string | undefined {
  const hay = `${categoryIds.join(' ')} ${subCategories.join(' ')} ${p.name}`.toLowerCase();
  if (hay.includes('khoan pin') || (p.powerSource === 'pin' && hay.includes('máy khoan'))) {
    return 'may-khoan-pin';
  }
  if (hay.includes('bu lông') || hay.includes('bulong')) {
    return 'may-siet-bulong';
  }
  if (hay.includes('hút bụi')) {
    return 'may-hut-bui';
  }
  if (p.categoryId === 'may-han-phu-kien') {
    if (hay.includes('phụ kiện') || hay.includes('dây hàn') || hay.includes('que hàn') || hay.includes('nón hàn')) {
      return 'phu-kien-may-han';
    }
    return 'may-han';
  }
  if (hay.includes('máy mài')) return 'may-mai';
  if (p.categoryId === 'may-rua-ap-luc') return 'may-rua-xe';
  if (p.categoryId === 'dung-cu-khi-nen') return 'may-nen-khi';
  if (p.categoryId === 'may-can-bang-laser') return 'may-laser';
  if (p.categoryId === 'thang') return 'thang-nhom';
  if (p.categoryId === 'dung-cu-cam-tay') return 'do-nghe';
  if (p.categoryId === 'bao-ho-lao-dong') return 'bao-ho-lao-dong';
  return undefined;
}

function mapAdminProductToStorefront(
  p: AdminProduct,
  zoneIdsForProduct: string[] = [],
  nowMs = Date.now()
): Product {
  const staticMeta = STORE_PRODUCT_BY_ID.get(p.id);
  const effectivePrice =
    p.promoPrice && p.promoPrice > 0 && p.promoPrice < (p.originalPrice ?? p.price)
      ? p.promoPrice
      : p.price;
  const baseOriginal =
    p.originalPrice && p.originalPrice > effectivePrice
      ? p.originalPrice
      : p.price > effectivePrice
        ? p.price
        : staticMeta?.originalPrice;

  const categoryIds = Array.from(
    new Set([p.categoryId, ...(p.categoryIds ?? [])].filter(Boolean))
  );
  const subCategories = Array.from(
    new Set([p.subCategory, ...(p.subCategories ?? [])].filter(Boolean))
  );

  const variants =
    Array.isArray(p.variants) && p.variants.length > 0
      ? p.variants.map((v) => ({
          id: v.id,
          label: v.label,
          price: v.price,
          originalPrice: v.originalPrice,
          inStock: v.stockQuantity > 0,
          sku: v.sku,
          colorName: v.colorName,
          colorHex: v.colorHex,
        }))
      : [
          {
            id: `${p.id}-default`,
            label: 'Tiêu chuẩn (Chính hãng)',
            price: effectivePrice,
            originalPrice: baseOriginal,
            inStock: p.stockQuantity > 0,
            sku: p.sku,
          },
        ];

  const primarySpec = p.specs?.[0]?.value || (p.powerSource === 'pin' ? 'Dùng pin Li-Ion' : 'Chính hãng');
  const secondSpec = p.specs?.[1]?.value || p.subCategory || 'Hiệu suất ổn định';
  const weightText = p.weightKg ? `${p.weightKg} kg` : 'Tiêu chuẩn';

  const productBrands = Array.from(
    new Set([p.brand, ...(p.brands ?? [])].map((b) => b.trim()).filter(Boolean))
  );

  return {
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    brand: productBrands[0] || p.brand,
    brands: productBrands,
    categoryId: p.categoryId,
    primaryCategoryId: p.primaryCategoryId || p.categoryId,
    categoryIds,
    subCategory: p.subCategory,
    subCategories,
    merchandisingZoneIds: zoneIdsForProduct,
    powerSource: p.powerSource,
    imageUrl: p.imageUrl ?? staticMeta?.imageUrl,
    galleryImages:
      p.galleryImages && p.galleryImages.length > 0
        ? p.galleryImages
        : staticMeta?.galleryImages,
    videoUrl: p.videoUrl ?? staticMeta?.videoUrl,
    visualKind: staticMeta?.visualKind ?? inferVisualKind(p.categoryId, p.subCategory, p.name),
    price: effectivePrice,
    originalPrice: baseOriginal,
    rating: p.rating ?? staticMeta?.rating ?? 4.8,
    reviewCount: p.reviewCount ?? staticMeta?.reviewCount ?? 0,
    viewCount: staticMeta?.viewCount,
    warrantyMonths: p.warrantyMonths ?? staticMeta?.warrantyMonths ?? 12,
    origin: p.origin || staticMeta?.origin || 'Chính hãng',
    inStock: p.stockQuantity > 0,
    statusLabel:
      p.stockQuantity <= 0
        ? 'Tạm hết hàng'
        : baseOriginal && baseOriginal > effectivePrice
          ? `Giảm ${Math.round(((baseOriginal - effectivePrice) / baseOriginal) * 100)}%`
          : staticMeta?.statusLabel ?? 'Còn hàng',
    shortSummary: p.shortSummary || staticMeta?.shortSummary || p.name,
    description: p.description || staticMeta?.description || p.shortSummary || p.name,
    colorName: staticMeta?.colorName,
    colorHex: staticMeta?.colorHex,
    versionLabel: staticMeta?.versionLabel,
    featuredGroup:
      staticMeta?.featuredGroup ?? inferFeaturedGroup(p, categoryIds, subCategories),
    isCombo: staticMeta?.isCombo,
    isDailyDeal:
      staticMeta?.isDailyDeal ?? Boolean(baseOriginal && baseOriginal > effectivePrice),
    isFlashSale: Boolean(
      isFlashSaleProductActive(p, nowMs) || zoneIdsForProduct.includes('home-promo')
    ),
    flashSaleStartedAt: p.flashSaleStartedAt,
    flashSaleEndsAt: p.flashSaleEndsAt,
    showcaseTag: staticMeta?.showcaseTag,
    highlights: staticMeta?.highlights ?? {
      powerOrVoltage: primarySpec,
      performance: secondSpec,
      weight: weightText,
    },
    specs: p.specs && p.specs.length > 0 ? p.specs : staticMeta?.specs ?? [],
    variants,
    recommendedFor:
      staticMeta?.recommendedFor ??
      'Phù hợp cho thợ công trình, xưởng sửa chữa và gia đình',
  };
}

export async function handlePublicCatalog(_req: ApiRequest, res: ApiResponse): Promise<void> {
  const nowMs = Date.now();
  if (catalogCache && catalogCache.expiresAt > nowMs) {
    sendJson(res, 200, catalogCache.payload, { 'Cache-Control': 'no-store' });
    return;
  }

  const db = await getDb();
  const publishedAdminProducts = db.products.filter((p) => p.isPublished);
  const categoriesById = new Map(db.categories.map((c) => [c.id, c]));
  const categoriesBySlug = new Map(db.categories.map((c) => [toSlug(c.slug || c.name), c]));

  const zoneMembershipByProduct = new Map<string, string[]>();
  const resolvedZones = [...(db.merchandisingZones ?? [])]
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
    .map((zone) => {
      const productIds = resolveMerchandisingZoneProductIds(
        zone,
        publishedAdminProducts,
        categoriesById,
        categoriesBySlug,
        nowMs
      );
      productIds.forEach((pid) => {
        const current = zoneMembershipByProduct.get(pid) ?? [];
        if (!current.includes(zone.key)) current.push(zone.key);
        zoneMembershipByProduct.set(pid, current);
      });
      return {
        id: zone.id,
        key: zone.key,
        title: zone.title,
        subtitle: zone.subtitle,
        scope: zone.scope,
        targetBrandSlug: zone.targetBrandSlug,
        targetCategoryId: zone.targetCategoryId,
        mode: zone.mode,
        autoRule: zone.autoRule,
        maxItems: zone.maxItems,
        sortOrder: zone.sortOrder,
        isEnabled: zone.isEnabled,
        startAt: zone.startAt,
        endAt: zone.endAt,
        productIds,
      };
    });

  const products = publishedAdminProducts.map((p) =>
    mapAdminProductToStorefront(p, zoneMembershipByProduct.get(p.id) ?? [], nowMs)
  );

  const categories = db.categories
    .filter((c) => c.isVisible)
    .sort((a, b) => a.level - b.level || a.sortOrder - b.sortOrder)
    .map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      parentId: c.parentId,
      level: c.level,
      sortOrder: c.sortOrder,
      imageUrl: c.imageUrl,
      bannerUrl: c.bannerUrl,
      description: c.description,
      attributeFilters: c.attributeFilters,
      seo: c.seo,
    }));

  const brands = [...db.brands]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      manufacturer: b.manufacturer,
      origin: b.origin,
      description: b.description,
      logoUrl: b.logoUrl,
      bannerUrl: b.bannerUrl,
      recommendedProductIds: b.recommendedProductIds ?? [],
      collections: b.collections ?? [],
      productGroups: b.productGroups ?? [],
      isFeatured: b.isFeatured,
      sortOrder: b.sortOrder,
      seo: b.seo,
    }));

  const banners = db.banners
    .filter((b) => b.isVisible && isWithinScheduleWindow(b.startAt, b.endAt, nowMs))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((b) => ({
      id: b.id,
      title: b.title,
      eyebrow: b.eyebrow,
      subtitle: b.subtitle,
      imageUrl: b.imageUrl,
      mobileImageUrl: b.mobileImageUrl,
      linkUrl: b.linkUrl,
      actionLabel: b.actionLabel,
      position: b.position,
      targetCategoryId: b.targetCategoryId,
      sortOrder: b.sortOrder,
      startAt: b.startAt,
      endAt: b.endAt,
    }));

  const articles = db.articles
    .filter((a) => {
      if (!a.isPublished) return false;
      if (a.scheduledAt) {
        const schedMs = new Date(a.scheduledAt).getTime();
        if (!Number.isNaN(schedMs) && schedMs > nowMs) return false;
      }
      return true;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((a) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      category: a.category,
      tag: a.tag,
      readTime: a.readTime,
      summary: a.summary,
      content: a.content,
      thumbnailUrl: a.thumbnailUrl,
      authorName: a.authorName,
      relatedProductId: a.relatedProductId,
      relatedProductIds: a.relatedProductIds ?? (a.relatedProductId ? [a.relatedProductId] : []),
      relatedBrandSlugs: a.relatedBrandSlugs ?? [],
      relatedCategoryIds: a.relatedCategoryIds ?? [],
      relatedArticleIds: a.relatedArticleIds ?? [],
      keywords: a.keywords ?? [],
      publishedAt: a.publishedAt,
      sortOrder: a.sortOrder,
    }));

  const videoReviews = db.videoReviews
    .filter((v) => v.isPublished)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((v) => ({
      id: v.id,
      title: v.title,
      platform: v.platform,
      reviewer: v.reviewer,
      videoUrl: v.videoUrl,
      thumbnailUrl: v.thumbnailUrl,
      duration: v.duration,
      viewsLabel: v.viewsLabel,
      likesLabel: v.likesLabel,
      productId: v.productId,
      productName: v.productName,
      highlights: v.highlights,
      sortOrder: v.sortOrder,
    }));

  const contentBlocks = db.contentBlocks
    .filter((bl) => bl.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((bl) => ({
      id: bl.id,
      type: bl.type,
      title: bl.title,
      position: bl.position,
      sortOrder: bl.sortOrder,
      summary: bl.summary,
      bodyText: bl.bodyText,
      linkUrl: bl.linkUrl,
      imageUrl: bl.imageUrl,
      ctaLabel: bl.ctaLabel,
      startAt: bl.startAt,
      endAt: bl.endAt,
    }));

  const settings = {
    storeName: db.settings.storeName,
    tagline: db.settings.tagline,
    logoUrl: db.settings.logoUrl,
    address: db.settings.address,
    phone: db.settings.phone,
    email: db.settings.email,
    hotline: db.settings.hotline,
    socialFacebook: db.settings.socialFacebook,
    socialZalo: db.settings.socialZalo,
    socialTiktok: db.settings.socialTiktok,
    socialYoutube: db.settings.socialYoutube,
    freeShippingThreshold: db.settings.freeShippingThreshold,
    defaultShippingFee: db.settings.defaultShippingFee,
    warrantyPolicySummary: db.settings.warrantyPolicySummary,
    returnPolicyDays: db.settings.returnPolicyDays,
    maintenanceMode: db.settings.maintenanceMode,
  };

  const payload = {
    syncedAt: new Date().toISOString(),
    products,
    categories,
    brands,
    merchandisingZones: resolvedZones,
    banners,
    articles,
    videoReviews,
    contentBlocks,
    settings,
  };

  const soonestFlashSaleEnd = getSoonestFlashSaleEndMs(db, nowMs);
  const catalogExpiresAt = soonestFlashSaleEnd
    ? Math.min(nowMs + CACHE_TTL_MS, soonestFlashSaleEnd)
    : nowMs + CACHE_TTL_MS;

  catalogCache = { expiresAt: catalogExpiresAt, payload };
  sendJson(res, 200, payload, { 'Cache-Control': 'no-store' });
}

function matchesSpecQuery(p: AdminProduct, rawSpecs: string[]): boolean {
  if (rawSpecs.length === 0) return true;
  const specsList = Array.isArray(p.specs) ? p.specs : [];
  const staticSpecs = STORE_PRODUCT_BY_ID.get(p.id)?.specs ?? [];
  const mergedSpecs = specsList.length > 0 ? specsList : staticSpecs;
  const specText = normalizeVietnameseText(
    `${mergedSpecs.map((s) => `${s.label} ${s.value}`).join(' ')} ${p.name} ${p.powerSource}`
  );

  // Group tokens by attribute label so multiple values in the same group match with OR,
  // while selections across different groups match with AND.
  const groupedByLabel = new Map<string, string[]>();
  const ungrouped: string[] = [];

  for (const rawToken of rawSpecs) {
    const cleaned = rawToken.trim();
    if (!cleaned) continue;
    const colonIdx = cleaned.indexOf(':');
    if (colonIdx > 0) {
      const targetLabel = normalizeVietnameseText(cleaned.slice(0, colonIdx));
      const targetVal = normalizeVietnameseText(cleaned.slice(colonIdx + 1));
      if (targetLabel && targetVal) {
        groupedByLabel.set(targetLabel, [...(groupedByLabel.get(targetLabel) ?? []), targetVal]);
        continue;
      }
    }
    ungrouped.push(normalizeVietnameseText(cleaned));
  }

  for (const [targetLabel, values] of groupedByLabel.entries()) {
    const matchesGroup = values.some((targetVal) => {
      const directMatch = mergedSpecs.some(
        (s) =>
          normalizeVietnameseText(s.label).includes(targetLabel) &&
          normalizeVietnameseText(s.value).includes(targetVal)
      );
      return directMatch || specText.includes(targetVal);
    });
    if (!matchesGroup) return false;
  }

  return ungrouped.every((val) => specText.includes(val));
}

function buildSpecFacets(
  products: AdminProduct[]
): { label: string; values: { value: string; count: number }[] }[] {
  const byLabel = new Map<string, { displayLabel: string; counts: Map<string, number> }>();

  for (const p of products) {
    const specsList =
      p.specs && p.specs.length > 0 ? p.specs : STORE_PRODUCT_BY_ID.get(p.id)?.specs ?? [];
    for (const spec of specsList) {
      const label = spec.label?.trim();
      const value = spec.value?.trim();
      if (!label || !value || value.length > 42) continue;
      const key = normalizeVietnameseText(label);
      let entry = byLabel.get(key);
      if (!entry) {
        entry = { displayLabel: label, counts: new Map<string, number>() };
        byLabel.set(key, entry);
      }
      entry.counts.set(value, (entry.counts.get(value) ?? 0) + 1);
    }
  }

  return Array.from(byLabel.values())
    .map((entry) => ({
      label: entry.displayLabel,
      values: Array.from(entry.counts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 6)
        .map(([value, count]) => ({ value, count })),
    }))
    .filter((group) => group.values.length >= 2)
    .sort((a, b) => {
      const sumB = b.values.reduce((acc, v) => acc + v.count, 0);
      const sumA = a.values.reduce((acc, v) => acc + v.count, 0);
      return sumB - sumA;
    })
    .slice(0, 4);
}

export async function handlePublicProducts(req: ApiRequest, res: ApiResponse): Promise<void> {
  const qs = getQueryParams(req);
  const cacheKey = qs.toString();
  const nowMs = Date.now();
  const cached = productsQueryCache.get(cacheKey);
  if (cached && cached.expiresAt > nowMs) {
    sendJson(res, 200, cached.payload, { 'Cache-Control': 'no-store' });
    return;
  }

  const db = await getDb();
  const publishedAdminProducts = db.products.filter((p) => p.isPublished);
  const categoriesById = new Map(db.categories.map((c) => [c.id, c]));
  const categoriesBySlug = new Map(db.categories.map((c) => [toSlug(c.slug || c.name), c]));

  const zoneMembershipByProduct = new Map<string, string[]>();
  for (const zone of db.merchandisingZones ?? []) {
    const pids = resolveMerchandisingZoneProductIds(
      zone,
      publishedAdminProducts,
      categoriesById,
      categoriesBySlug,
      nowMs
    );
    for (const pid of pids) {
      const cur = zoneMembershipByProduct.get(pid) ?? [];
      if (!cur.includes(zone.key)) cur.push(zone.key);
      zoneMembershipByProduct.set(pid, cur);
    }
  }

  const qRaw = (qs.get('q') || '').trim();
  const qNorm = qRaw ? normalizeVietnameseText(qRaw) : '';
  const categoryParam = (qs.get('category') || '').trim();
  const subCategoryRaw = (qs.get('subCategory') || '').trim();
  const subCategoryTokens = subCategoryRaw
    ? subCategoryRaw.split('|').map((s) => s.trim()).filter(Boolean)
    : [];
  const brandRaw = (qs.get('brand') || '').trim();
  const brandTokens =
    brandRaw && brandRaw !== 'all'
      ? brandRaw.split(/[|,]/).map((s) => s.trim()).filter((s) => s && s !== 'all')
      : [];
  const powerSourceRaw = (qs.get('powerSource') || '').trim();
  const powerSourceTokens =
    powerSourceRaw && powerSourceRaw !== 'all'
      ? powerSourceRaw.split(/[|,]/).map((s) => s.trim()).filter((s) => s && s !== 'all')
      : [];
  const zoneParam = (qs.get('zone') || '').trim();
  const specRaw = (qs.get('spec') || qs.get('specs') || '').trim();
  const specFilters = specRaw
    ? specRaw
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const dealParam = qs.get('deal');
  const onSaleParam = qs.get('onSale');
  const comboParam = qs.get('combo');
  const inStockParam = qs.get('inStock');
  const minRatingParam = Number(qs.get('minRating') || '0');
  const minPriceParam = Number(qs.get('minPrice') || '0');
  const maxPriceParam = Number(qs.get('maxPrice') || '0');
  const sortParam = (qs.get('sort') || 'featured').trim();
  const pageRaw = qs.get('page') || '1';
  const limitRaw = qs.get('limit') || '24';

  let allowedZoneIds: Set<string> | null = null;
  if (zoneParam) {
    const zoneSlug = toSlug(zoneParam);
    const zone = (db.merchandisingZones ?? []).find(
      (z) => z.id === zoneParam || z.key === zoneParam || toSlug(z.key) === zoneSlug
    );
    if (zone) {
      allowedZoneIds = new Set(
        resolveMerchandisingZoneProductIds(
          zone,
          publishedAdminProducts,
          categoriesById,
          categoriesBySlug,
          nowMs
        )
      );
    } else {
      allowedZoneIds = new Set<string>();
    }
  }

  const baseFiltered = publishedAdminProducts.filter((p) => {
    if (allowedZoneIds && !allowedZoneIds.has(p.id)) {
      return false;
    }
    if (categoryParam && categoryParam !== 'all') {
      if (!matchesProductCategoryTree(p, categoryParam, categoriesById, categoriesBySlug)) {
        return false;
      }
    }
    if (subCategoryTokens.length > 0) {
      const subs = [p.subCategory, ...(p.subCategories ?? [])].filter(Boolean);
      const matchesAnySub = subCategoryTokens.some((token) => {
        const subSlug = toSlug(token);
        return (
          subs.some((s) => toSlug(s) === subSlug) ||
          matchesProductCategoryTree(p, token, categoriesById, categoriesBySlug)
        );
      });
      if (!matchesAnySub) return false;
    }
    if (brandTokens.length > 0) {
      const matchesAnyBrand = brandTokens.some((b) => matchesProductBrandSlug(p, toSlug(b)));
      if (!matchesAnyBrand) return false;
    }
    if (powerSourceTokens.length > 0 && !powerSourceTokens.includes(p.powerSource)) {
      return false;
    }
    if (dealParam === 'true' || dealParam === '1' || onSaleParam === 'true' || onSaleParam === '1') {
      const eff = getEffectiveSalePrice(p);
      const orig = p.originalPrice ?? p.price;
      const staticDeal = STORE_PRODUCT_BY_ID.get(p.id)?.isDailyDeal;
      if (!(orig > eff || staticDeal)) return false;
    }
    if (comboParam === 'true' || comboParam === '1') {
      const staticCombo = STORE_PRODUCT_BY_ID.get(p.id)?.isCombo;
      const hasComboText =
        p.name.toLowerCase().includes('combo') ||
        (p.variants ?? []).some((v) => v.label.toLowerCase().includes('combo'));
      if (!(staticCombo || hasComboText)) return false;
    }
    if (inStockParam === 'true' || inStockParam === '1') {
      if (p.stockQuantity <= 0) return false;
    }
    if (!Number.isNaN(minRatingParam) && minRatingParam > 0 && (p.rating ?? 0) < minRatingParam) {
      return false;
    }
    const effectivePrice = getEffectiveSalePrice(p);
    if (!Number.isNaN(minPriceParam) && minPriceParam > 0 && effectivePrice < minPriceParam) {
      return false;
    }
    if (!Number.isNaN(maxPriceParam) && maxPriceParam > 0 && effectivePrice > maxPriceParam) {
      return false;
    }
    if (qNorm) {
      const variantSkus = (p.variants ?? []).map((v) => v.sku).join(' ');
      const hay = normalizeVietnameseText(
        `${p.name} ${p.sku} ${variantSkus} ${p.brand} ${(p.brands ?? []).join(' ')} ${p.subCategory} ${(p.subCategories ?? []).join(' ')} ${p.shortSummary}`
      );
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });

  const filteredAdmin =
    specFilters.length > 0
      ? baseFiltered.filter((p) => matchesSpecQuery(p, specFilters))
      : baseFiltered;

  if (sortParam === 'price-asc') {
    filteredAdmin.sort((a, b) => getEffectiveSalePrice(a) - getEffectiveSalePrice(b));
  } else if (sortParam === 'price-desc') {
    filteredAdmin.sort((a, b) => getEffectiveSalePrice(b) - getEffectiveSalePrice(a));
  } else if (sortParam === 'rating') {
    filteredAdmin.sort(
      (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
    );
  } else if (sortParam === 'newest') {
    filteredAdmin.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } else if (sortParam === 'bestseller') {
    filteredAdmin.sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0));
  } else {
    filteredAdmin.sort(
      (a, b) =>
        (b.rating ?? 0) * 10 + (b.salesCount ?? 0) - ((a.rating ?? 0) * 10 + (a.salesCount ?? 0))
    );
  }

  const facetBrands = Array.from(
    new Set(baseFiltered.flatMap((p) => [p.brand, ...(p.brands ?? [])]).filter(Boolean))
  ).sort();
  const facetPowerSources = Array.from(new Set(baseFiltered.map((p) => p.powerSource)));
  const facetSpecs = buildSpecFacets(baseFiltered);
  const prices = baseFiltered.map((p) => getEffectiveSalePrice(p));

  const paged = paginateList(filteredAdmin, pageRaw, limitRaw);
  const payload = {
    items: paged.items.map((p) =>
      mapAdminProductToStorefront(p, zoneMembershipByProduct.get(p.id) ?? [], nowMs)
    ),
    pagination: paged.pagination,
    facets: {
      brands: facetBrands,
      powerSources: facetPowerSources,
      specs: facetSpecs,
      minPrice: prices.length > 0 ? Math.min(...prices) : 0,
      maxPrice: prices.length > 0 ? Math.max(...prices) : 0,
    },
  };

  if (productsQueryCache.size >= MAX_QUERY_CACHE_SIZE) {
    const oldestKey = productsQueryCache.keys().next().value;
    if (oldestKey !== undefined) productsQueryCache.delete(oldestKey);
  }
  const soonestFlashSaleEnd = getSoonestFlashSaleEndMs(db, nowMs);
  const queryExpiresAt = soonestFlashSaleEnd
    ? Math.min(nowMs + CACHE_TTL_MS, soonestFlashSaleEnd)
    : nowMs + CACHE_TTL_MS;
  productsQueryCache.set(cacheKey, { expiresAt: queryExpiresAt, payload });
  sendJson(res, 200, payload, { 'Cache-Control': 'no-store' });
}
