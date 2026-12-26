/**
 * @file frontend/admin_page/server/seoAnalyzer.ts
 * @description Bộ chấm điểm SEO On-page chuẩn Top 6, tạo Sitemap XML và phân tích từ khóa / đối thủ cùng ngách
 * sử dụng Google Search grounding thông qua `@google/genai` phía server.
 */

import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  AdminArticleItem,
  AdminBrand,
  AdminCategory,
  AdminProduct,
  SeoCompetitorInsight,
  SeoEntityAuditItem,
  SeoEntityType,
  SeoFields,
  SeoKeywordSuggestion,
  SeoTop6Plan,
} from '../types/admin';
import { normalizeTextVN, toSlug } from '../utils/formatters';
import { AdminDatabaseSchema } from './adminSeed';

export function buildArticleFallbackSeo(article: AdminArticleItem): SeoFields {
  return {
    seoTitle: `${article.title} | GPA Tools`.slice(0, 65),
    metaDescription: (article.summary || article.content[0] || article.title).slice(0, 160),
    slug: article.slug || toSlug(article.title),
    canonicalUrl: `/bai-viet/${article.slug || toSlug(article.title)}`,
    metaRobots: article.isPublished ? 'index,follow' : 'noindex,follow',
    focusKeywords: [article.tag || 'cẩm nang kỹ thuật', article.title.split(' ').slice(0, 4).join(' ')],
    ogTitle: article.title,
    ogDescription: (article.summary || article.title).slice(0, 160),
    ogImage: article.thumbnailUrl || '',
    imageAlt: article.title,
    schemaType: 'Article',
  };
}

export function evaluateSeoEntity(params: {
  entityType: SeoEntityType;
  id: string;
  name: string;
  subLabel: string;
  imageUrl?: string;
  urlPath: string;
  isPublished: boolean;
  seo: SeoFields;
  slugValue: string;
}): SeoEntityAuditItem {
  const { entityType, id, name, subLabel, imageUrl, urlPath, isPublished, seo, slugValue } = params;
  const title = (seo.seoTitle || '').trim();
  const desc = (seo.metaDescription || '').trim();
  const focusKeywords = Array.isArray(seo.focusKeywords)
    ? seo.focusKeywords.map((k) => k.trim()).filter(Boolean)
    : [];
  const mainKw = normalizeTextVN(focusKeywords[0] || '');
  const slug = (seo.slug || slugValue || '').trim();

  const titleLengthOk = title.length >= 30 && title.length <= 65;
  const metaDescLengthOk = desc.length >= 110 && desc.length <= 165;
  const hasFocusKeywords = focusKeywords.length >= 2;
  const keywordInTitle = mainKw ? normalizeTextVN(title).includes(mainKw) : false;
  const keywordInSlug =
    /^[a-z0-9-]+$/.test(slug) &&
    (mainKw ? slug.includes(toSlug(mainKw).slice(0, 12)) || slug.length >= 4 : true);
  const hasImageAlt = !imageUrl || Boolean((seo.imageAlt || '').trim());
  const hasOpenGraph = Boolean((seo.ogTitle || '').trim() && (seo.ogDescription || '').trim());

  let score = 0;
  if (titleLengthOk) score += 20;
  else if (title.length >= 15) score += 10;

  if (metaDescLengthOk) score += 20;
  else if (desc.length >= 50) score += 10;

  if (hasFocusKeywords) score += 15;
  else if (focusKeywords.length === 1) score += 8;

  if (keywordInTitle) score += 15;
  if (keywordInSlug) score += 10;
  if (hasImageAlt) score += 10;
  if (hasOpenGraph) score += 10;

  const issues: string[] = [];
  if (!title) issues.push('Thiếu SEO Title');
  else if (title.length < 30) issues.push(`SEO Title ngắn (${title.length}/30–60 ký tự)`);
  else if (title.length > 65) issues.push(`SEO Title dài (${title.length}/60 ký tự)`);

  if (!desc) issues.push('Thiếu Meta Description');
  else if (desc.length < 110) issues.push(`Meta Description ngắn (${desc.length}/120–160 ký tự)`);
  else if (desc.length > 165) issues.push(`Meta Description dài (${desc.length}/160 ký tự)`);

  if (!hasFocusKeywords) issues.push('Cần ít nhất 2 từ khóa mục tiêu');
  if (mainKw && !keywordInTitle) issues.push(`Từ khóa chính "${focusKeywords[0]}" chưa có trong Title`);
  if (!/^[a-z0-9-]+$/.test(slug)) issues.push('Slug chưa đúng chuẩn a-z, 0-9 và dấu "-"');
  if (!hasImageAlt) issues.push('Thiếu thẻ Alt ảnh');
  if (!hasOpenGraph) issues.push('Thiếu thẻ chia sẻ OpenGraph (OG Title/Description)');

  const top6Readiness: SeoEntityAuditItem['top6Readiness'] =
    score >= 85 ? 'Sẵn sàng Top 6' : score >= 60 ? 'Cần tinh chỉnh' : 'Yếu';

  return {
    entityType,
    id,
    name,
    subLabel,
    imageUrl,
    urlPath,
    isPublished,
    seo: {
      ...seo,
      slug,
      focusKeywords,
    },
    score,
    top6Readiness,
    issues,
    checks: {
      titleLengthOk,
      metaDescLengthOk,
      hasFocusKeywords,
      keywordInTitle,
      keywordInSlug,
      hasImageAlt,
      hasOpenGraph,
    },
  };
}

export function buildFullSeoAudit(db: AdminDatabaseSchema): {
  entities: SeoEntityAuditItem[];
  duplicateTitles: { title: string; targets: string[] }[];
  missingDescriptions: { id: string; name: string; type: string }[];
  missingImageAlt: { id: string; name: string }[];
  invalidSlugs: { id: string; name: string; slug: string }[];
  totalIndexedPages: number;
  summary: {
    avgScore: number;
    top6ReadyCount: number;
    needsTuningCount: number;
    weakCount: number;
  };
} {
  const entities: SeoEntityAuditItem[] = [];

  for (const p of db.products) {
    entities.push(
      evaluateSeoEntity({
        entityType: 'product',
        id: p.id,
        name: p.name,
        subLabel: `${p.brand} · ${p.sku}`,
        imageUrl: p.imageUrl,
        urlPath: `/${toSlug(p.categoryId)}/${toSlug(p.subCategory || 'san-pham')}/${toSlug(p.slug)}`,
        isPublished: p.isPublished,
        seo: p.seo,
        slugValue: p.slug,
      })
    );
  }

  for (const c of db.categories) {
    entities.push(
      evaluateSeoEntity({
        entityType: 'category',
        id: c.id,
        name: c.name,
        subLabel: `Danh mục cấp ${c.level}`,
        imageUrl: c.imageUrl,
        urlPath: `/${c.slug}`,
        isPublished: c.isVisible,
        seo: c.seo,
        slugValue: c.slug,
      })
    );
  }

  for (const b of db.brands) {
    entities.push(
      evaluateSeoEntity({
        entityType: 'brand',
        id: b.id,
        name: b.name,
        subLabel: `Thương hiệu · ${b.origin}`,
        imageUrl: b.logoUrl,
        urlPath: `/mua-sam-theo-thuong-hieu/${b.slug}`,
        isPublished: true,
        seo: b.seo,
        slugValue: b.slug,
      })
    );
  }

  for (const a of db.articles) {
    const articleSeo = (a as AdminArticleItem & { seo?: SeoFields }).seo ?? buildArticleFallbackSeo(a);
    entities.push(
      evaluateSeoEntity({
        entityType: 'article',
        id: a.id,
        name: a.title,
        subLabel: a.category === 'news' ? `Tin tức · ${a.tag}` : `Kiến thức · ${a.tag}`,
        imageUrl: a.thumbnailUrl,
        urlPath: `/bai-viet/${a.slug}`,
        isPublished: a.isPublished,
        seo: articleSeo,
        slugValue: a.slug,
      })
    );
  }

  const titleMap = new Map<string, string[]>();
  const duplicateTitles: { title: string; targets: string[] }[] = [];
  const missingDescriptions: { id: string; name: string; type: string }[] = [];
  const missingImageAlt: { id: string; name: string }[] = [];
  const invalidSlugs: { id: string; name: string; slug: string }[] = [];

  for (const item of entities) {
    const t = item.seo.seoTitle.trim();
    if (t) {
      const list = titleMap.get(t) ?? [];
      list.push(item.name);
      titleMap.set(t, list);
    }
    if (!item.seo.metaDescription.trim()) {
      const typeLabel =
        item.entityType === 'product'
          ? 'Sản phẩm'
          : item.entityType === 'category'
            ? 'Danh mục'
            : item.entityType === 'brand'
              ? 'Thương hiệu'
              : 'Bài viết';
      missingDescriptions.push({ id: item.id, name: item.name, type: typeLabel });
    }
    if (item.imageUrl && !item.seo.imageAlt.trim()) {
      missingImageAlt.push({ id: item.id, name: item.name });
    }
    if (!/^[a-z0-9-]+$/.test(item.seo.slug)) {
      invalidSlugs.push({ id: item.id, name: item.name, slug: item.seo.slug });
    }
  }

  for (const [title, targets] of titleMap.entries()) {
    if (targets.length > 1) {
      duplicateTitles.push({ title, targets });
    }
  }

  const totalScore = entities.reduce((acc, e) => acc + e.score, 0);
  const avgScore = entities.length > 0 ? Math.round(totalScore / entities.length) : 0;
  const top6ReadyCount = entities.filter((e) => e.score >= 85).length;
  const needsTuningCount = entities.filter((e) => e.score >= 60 && e.score < 85).length;
  const weakCount = entities.filter((e) => e.score < 60).length;

  return {
    entities,
    duplicateTitles,
    missingDescriptions,
    missingImageAlt,
    invalidSlugs,
    totalIndexedPages: entities.filter((e) => e.isPublished).length,
    summary: {
      avgScore,
      top6ReadyCount,
      needsTuningCount,
      weakCount,
    },
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(
  db: AdminDatabaseSchema,
  originOverride?: string
): { xml: string; urlCount: number } {
  const baseUrl = (originOverride || db.seoConfig.siteUrl || 'https://gpa-tools-ecommerce.vercel.app').replace(
    /\/+$/,
    ''
  );
  const today = new Date().toISOString().slice(0, 10);

  interface SitemapEntry {
    loc: string;
    lastmod: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
    imageLoc?: string;
    imageTitle?: string;
  }

  const entryMap = new Map<string, SitemapEntry>();
  const addEntry = (pathUrl: string, entry: Omit<SitemapEntry, 'loc'>) => {
    const cleanPath = pathUrl.startsWith('/') ? pathUrl : `/${pathUrl}`;
    const loc = cleanPath === '/' ? `${baseUrl}/` : `${baseUrl}${cleanPath}`;
    if (!entryMap.has(loc)) {
      entryMap.set(loc, {
        ...entry,
        loc,
        imageLoc:
          entry.imageLoc && !entry.imageLoc.startsWith('http') && !entry.imageLoc.startsWith('data:')
            ? `${baseUrl}${entry.imageLoc.startsWith('/') ? '' : '/'}${entry.imageLoc}`
            : entry.imageLoc && entry.imageLoc.startsWith('http')
              ? entry.imageLoc
              : undefined,
      });
    }
  };

  addEntry('/', {
    lastmod: today,
    changefreq: 'daily',
    priority: '1.0',
    imageLoc: db.seoConfig.defaultOgImage,
    imageTitle: db.seoConfig.siteName,
  });

  addEntry('/mua-sam-theo-thuong-hieu', {
    lastmod: today,
    changefreq: 'weekly',
    priority: '0.85',
  });

  for (const c of db.categories.filter((x) => x.isVisible)) {
    if (c.slug === 'mua-sam-theo-thuong-hieu') continue;
    addEntry(`/${c.slug}`, {
      lastmod: (c.updatedAt || today).slice(0, 10),
      changefreq: 'daily',
      priority: '0.9',
      imageLoc: c.imageUrl,
      imageTitle: c.name,
    });
  }

  // Các nhóm chuyên mục nổi bật, trang Deal / Combo / Catalogue / Vị trí cửa hàng (khớp 100% route storefront)
  addEntry('/danh-muc', { lastmod: today, changefreq: 'daily', priority: '0.9' });
  addEntry('/catalogue', { lastmod: today, changefreq: 'weekly', priority: '0.85' });
  addEntry('/vi-tri-cua-hang', { lastmod: today, changefreq: 'monthly', priority: '0.8' });
  addEntry('/deal-hoi-hom-nay', { lastmod: today, changefreq: 'daily', priority: '0.9' });
  addEntry('/combo-gia-tot', { lastmod: today, changefreq: 'daily', priority: '0.85' });

  for (const fc of FEATURED_CATEGORIES_16_SLUGS) {
    addEntry(fc.path, {
      lastmod: today,
      changefreq: 'daily',
      priority: '0.85',
      imageLoc: fc.imageUrl,
      imageTitle: fc.name,
    });
  }

  for (const b of db.brands) {
    addEntry(`/mua-sam-theo-thuong-hieu/${b.slug}`, {
      lastmod: (b.updatedAt || today).slice(0, 10),
      changefreq: 'weekly',
      priority: '0.85',
      imageLoc: b.logoUrl,
      imageTitle: b.name,
    });
  }

  for (const p of db.products.filter((x) => x.isPublished)) {
    const subSlug = toSlug(p.subCategory || 'san-pham');
    addEntry(`/${toSlug(p.categoryId)}/${subSlug}`, {
      lastmod: (p.updatedAt || today).slice(0, 10),
      changefreq: 'weekly',
      priority: '0.8',
    });

    const canonicalProductPath = `/${toSlug(p.categoryId)}/${subSlug}/${toSlug(p.slug)}`;
    addEntry(canonicalProductPath, {
      lastmod: (p.updatedAt || today).slice(0, 10),
      changefreq: 'daily',
      priority: '0.85',
      imageLoc: p.imageUrl,
      imageTitle: p.seo?.imageAlt || p.name,
    });
  }

  for (const a of db.articles.filter((x) => x.isPublished)) {
    addEntry(`/bai-viet/${toSlug(a.slug)}`, {
      lastmod: (a.updatedAt || a.publishedAt || today).slice(0, 10),
      changefreq: 'weekly',
      priority: '0.75',
      imageLoc: a.thumbnailUrl,
      imageTitle: a.title,
    });
  }

  const urls = Array.from(entryMap.values());
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urls.map((u) => {
      const imageXml = u.imageLoc
        ? `\n    <image:image>\n      <image:loc>${escapeXml(u.imageLoc)}</image:loc>${
            u.imageTitle ? `\n      <image:title>${escapeXml(u.imageTitle)}</image:title>` : ''
          }\n    </image:image>`
        : '';
      return `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>${imageXml}\n  </url>`;
    }),
    '</urlset>',
  ];

  return { xml: lines.join('\n'), urlCount: urls.length };
}

const FEATURED_CATEGORIES_16_SLUGS: { path: string; name: string; imageUrl?: string }[] = [
  { path: '/may-han-phu-kien/may-han', name: 'Máy hàn' },
  { path: '/dung-cu-dung-pin/may-khoan-pin', name: 'Máy khoan pin', imageUrl: '/assets/images/product_cordless_drill_1796048679613.jpg' },
  { path: '/dung-cu-dung-pin/may-siet-bu-long-pin', name: 'Máy siết bulong' },
  { path: '/dung-cu-dung-dien/may-mai', name: 'Máy mài', imageUrl: '/assets/images/product_angle_grinder_1796048679713.jpg' },
  { path: '/dung-cu-khi-nen/may-nen-khi', name: 'Máy nén khí' },
  { path: '/may-rua-ap-luc/may-rua-xe', name: 'Máy rửa xe', imageUrl: '/assets/images/product_pressure_washer_1796048680528.jpg' },
  { path: '/may-duc-be-tong', name: 'Máy đục bê tông' },
  { path: '/may-laser', name: 'Máy laser', imageUrl: '/assets/images/product_laser_level_1796048680399.jpg' },
  { path: '/may-cat-sat', name: 'Máy cắt sắt' },
  { path: '/thang-nhom', name: 'Thang nhôm' },
  { path: '/do-nghe', name: 'Đồ nghề', imageUrl: '/assets/images/product_hand_tool_set_1796048681253.jpg' },
  { path: '/phu-kien-may-han', name: 'Phụ kiện máy hàn' },
  { path: '/dung-cu-lam-vuon', name: 'Dụng cụ làm vườn' },
  { path: '/dung-cu-dung-pin/pin_va_sac', name: 'Pin & Sạc' },
  { path: '/may-hut-bui', name: 'Máy hút bụi' },
  { path: '/bao-ho-lao-dong', name: 'Bảo hộ lao động' },
];

function createSeoGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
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

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Không thể phân tích kết quả JSON từ công cụ nghiên cứu SEO.');
  }
}

export async function analyzeSeoWithGoogleSearch(params: {
  keyword: string;
  niche: string;
  targetType: 'global' | SeoEntityType;
  targetId?: string;
  targetName?: string;
  currentTitle?: string;
  currentDescription?: string;
  currentSlug?: string;
  analyzedBy: string;
}): Promise<SeoTop6Plan> {
  const ai = createSeoGenAIClient();
  if (!ai) {
    const err = new Error(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Không thể thực hiện nghiên cứu từ khóa và phân tích đối thủ từ Google Search.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const prompt = `
Hãy dùng Google Search để khảo sát kết quả tìm kiếm Google tại Việt Nam cho từ khóa mục tiêu:
- Từ khóa chính: "${params.keyword}"
- Ngách kinh doanh: "${params.niche}"
- Trang đang tối ưu cho website GPA Tools (Gia Phúc Ân): ${params.targetName || 'Trang chủ / Danh mục thiết bị công nghiệp & dụng cụ cầm tay'}
- SEO Title hiện tại: "${params.currentTitle || 'Chưa thiết lập'}"
- Meta Description hiện tại: "${params.currentDescription || 'Chưa thiết lập'}"
- Slug hiện tại: "${params.currentSlug || '/'}"

Mục tiêu: Đưa trang của GPA Tools lên vị trí số 6 trở lên (Top 1–6 Google Việt Nam) bằng cách phân tích các đối thủ đang xếp hạng hàng đầu trong kết quả tìm kiếm vừa tra cứu và thiết kế bộ từ khóa + cấu trúc nội dung đánh bại họ.

Trả về DUY NHẤT một đối tượng JSON hợp lệ (không thêm giải thích ngoài JSON) theo cấu trúc sau:
{
  "primaryKeywords": [
    {
      "keyword": "từ khóa SEO chính xác bằng tiếng Việt",
      "intent": "transactional | commercial | informational",
      "priority": "high | medium",
      "difficulty": "Dễ lên Top 6 | Trung bình | Cạnh tranh cao",
      "searchAngle": "lý do người mua tìm kiếm & cách chèn vào trang",
      "suggestedTitle": "tiêu đề gợi ý 45-60 ký tự chứa từ khóa"
    }
  ],
  "longTailKeywords": ["từ khóa đuôi dài 1", "từ khóa đuôi dài 2", "... 6-8 từ khóa"],
  "competitors": [
    {
      "name": "Tên thương hiệu hoặc trang đối thủ thực tế trên Google Search",
      "domain": "domain.vn",
      "url": "https://...",
      "estimatedRank": 1,
      "strengths": ["điểm mạnh SEO 1", "điểm mạnh 2"],
      "contentGapToBeat": "khe hở cụ thể GPA Tools cần làm tốt hơn để vượt lên Top 6"
    }
  ],
  "recommendedTitle": "SEO Title tối ưu 45-60 ký tự chứa từ khóa chính ngay đầu",
  "recommendedMetaDescription": "Meta Description 125-158 ký tự có lợi ích rõ ràng & lời kêu gọi hành động",
  "recommendedH1": "Thẻ H1 chuẩn SEO cho trang",
  "recommendedSlug": "slug-khong-dau-chuan-seo",
  "actionChecklistForTop6": [
    "Bước hành động cụ thể 1 để lọt Top 1-6",
    "Bước 2...",
    "Bước 3...",
    "Bước 4...",
    "Bước 5..."
  ]
}
Yêu cầu:
- primaryKeywords: 5 đến 6 từ khóa có khả năng chuyển đổi đơn hàng cao và dễ vào Top 6.
- competitors: 4 đến 6 đối thủ cùng ngách thực sự xuất hiện trong Google Search (ưu tiên website bán dụng cụ điện/máy móc/công cụ tại Việt Nam).
- Mọi nội dung viết bằng tiếng Việt chuẩn, thực tế, không bịa số liệu traffic giả.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Bạn là Chuyên gia SEO Thương mại Điện tử tại Việt Nam chuyên ngành dụng cụ cầm tay, máy móc kỹ thuật và thiết bị công nghiệp. Luôn sử dụng dữ liệu từ Google Search grounding để xác định đối thủ thực tế cùng ngách và trả về JSON thuần hợp lệ.',
      tools: [{ googleSearch: {} }],
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.MEDIUM,
      },
    },
  });

  const rawText = response.text ?? '';
  if (!rawText.trim()) {
    throw new Error('Dịch vụ phân tích SEO không trả về nội dung.');
  }

  const parsed = extractJsonObject(rawText);
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const groundingSources: { title: string; uri: string }[] = [];
  const seenUris = new Set<string>();

  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title || uri || 'Nguồn Google Search';
    if (uri && !seenUris.has(uri)) {
      seenUris.add(uri);
      groundingSources.push({ title, uri });
    }
  }

  const rawPrimary = Array.isArray(parsed.primaryKeywords) ? parsed.primaryKeywords : [];
  const primaryKeywords: SeoKeywordSuggestion[] = rawPrimary.map((item) => {
    const row = (item || {}) as Record<string, unknown>;
    const intentRaw = String(row.intent || 'commercial');
    const intent: SeoKeywordSuggestion['intent'] =
      intentRaw === 'transactional' || intentRaw === 'informational' ? intentRaw : 'commercial';
    const priority: SeoKeywordSuggestion['priority'] =
      row.priority === 'medium' ? 'medium' : 'high';
    return {
      keyword: String(row.keyword || '').trim(),
      intent,
      priority,
      difficulty: String(row.difficulty || 'Trung bình').trim(),
      searchAngle: String(row.searchAngle || '').trim(),
      suggestedTitle: String(row.suggestedTitle || '').trim(),
    };
  }).filter((k) => k.keyword.length > 0);

  const rawCompetitors = Array.isArray(parsed.competitors) ? parsed.competitors : [];
  const competitors: SeoCompetitorInsight[] = rawCompetitors.map((item, idx) => {
    const row = (item || {}) as Record<string, unknown>;
    return {
      name: String(row.name || `Đối thủ #${idx + 1}`).trim(),
      domain: String(row.domain || '').trim(),
      url: typeof row.url === 'string' && row.url.startsWith('http') ? row.url : undefined,
      estimatedRank:
        typeof row.estimatedRank === 'number' && row.estimatedRank >= 1
          ? Math.min(10, Math.round(row.estimatedRank))
          : idx + 1,
      strengths: Array.isArray(row.strengths)
        ? row.strengths.map((s) => String(s).trim()).filter(Boolean)
        : [],
      contentGapToBeat: String(row.contentGapToBeat || '').trim(),
    };
  }).filter((c) => c.name.length > 0 || c.domain.length > 0);

  const longTailKeywords = Array.isArray(parsed.longTailKeywords)
    ? parsed.longTailKeywords.map((s) => String(s).trim()).filter(Boolean)
    : [];

  const actionChecklistForTop6 = Array.isArray(parsed.actionChecklistForTop6)
    ? parsed.actionChecklistForTop6.map((s) => String(s).trim()).filter(Boolean)
    : [];

  return {
    id: `seop-${Date.now()}`,
    targetKeyword: params.keyword,
    niche: params.niche,
    targetType: params.targetType,
    targetId: params.targetId,
    targetName: params.targetName,
    analyzedAt: new Date().toISOString(),
    analyzedBy: params.analyzedBy,
    primaryKeywords,
    longTailKeywords,
    competitors,
    recommendedTitle: String(parsed.recommendedTitle || `${params.keyword} Chính Hãng | GPA Tools`).trim(),
    recommendedMetaDescription: String(parsed.recommendedMetaDescription || '').trim(),
    recommendedH1: String(parsed.recommendedH1 || params.keyword).trim(),
    recommendedSlug: toSlug(String(parsed.recommendedSlug || params.keyword)),
    actionChecklistForTop6,
    groundingSources,
  };
}
