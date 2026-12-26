/**
 * @file scripts/sync-giaphucan.ts
 * @description Đồng bộ toàn bộ danh mục sản phẩm Makita từ https://giaphucan.vn/
 * (đọc trực tiếp từ /assets/chi-muc.js chứa window.CAY và window.CHI_MUC)
 * vào cơ sở dữ liệu cửa hàng (.data/gpa-admin-db.json).
 *
 * Chạy lại an toàn (idempotent): npx tsx scripts/sync-giaphucan.ts
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AdminProduct } from '../admin_page/types/admin';
import type { AdminDatabaseSchema } from '../admin_page/server/adminSeed';
import { ensureCategoryTreeAndProductLinks } from '../admin_page/server/adminSeed';
import { toSlug } from '../admin_page/utils/formatters';
import { PUBLIC_IMAGES } from '../src/data/imageAssets';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DB_PATH = path.join(ROOT_DIR, '.data', 'gpa-admin-db.json');

const SOURCE_ORIGIN = 'https://giaphucan.vn';
const SOURCE_HOME_URL = `${SOURCE_ORIGIN}/`;
const SOURCE_FALLBACK_INDEX = '/assets/chi-muc.js';

interface SourceSubCategory {
  id: string;
  ten: string;
  slug: string;
  n: number;
}

interface SourceCategoryGroup {
  id: string;
  ten: string;
  icon: string;
  slug: string;
  con: SourceSubCategory[];
}

interface SourceProductItem {
  m: string; // SKU / model code
  t: string; // title / description
  g: number; // price VND (VAT included)
  c: string; // subcategory id
  n: string; // power system: 'lxt' | 'xgt' | 'cxt' | 'pin-khac' | 'dien' | ''
  b: string; // bundle flag: 'than-may' | 'ca-bo' | ''
  a?: string; // image code or leading-slash path
  x?: string; // optional short display code
  u?: string; // optional URL slug
}

type StorePowerSource = 'pin' | 'dien' | 'khinen' | 'thucong';

interface CategoryMapping {
  categoryId: string;
  subCategory: string;
  fallbackImage: string;
  warrantyMonths: number;
}

const SUBCAT_TO_STOREFRONT: Record<string, { categoryId: string; fallbackImage: string; warrantyMonths: number }> = {
  // Khoan - đục
  'khoan-duc-be-tong': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  'khoan-dong-luc': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  'khoan-bua': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  'khoan-vit': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  'khoan-goc-tu-sat': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  // Vặn vít - siết bu lông
  'siet-bu-long': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  'van-vit': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  // Mài - đánh bóng
  'mai-goc': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'mai-khuon': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'mai-ban': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'danh-bong': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  // Cắt - cưa
  'cua-da-goc': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'cua-dia': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'cat-sat': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'cat-da-be-tong': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'cua-kiem-long': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'cua-vong': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'cat-da-nang': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'cat-ton': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  // Bào - phay - chà nhám
  'cha-nham': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'bao': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'phay-danh-canh': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'ghep-mong': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  // Vệ sinh - xịt rửa
  'hut-bui': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.pressureWasher, warrantyMonths: 12 },
  'thoi-bui': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.pressureWasher, warrantyMonths: 12 },
  'thoi-nong': { categoryId: 'dung-cu-dung-dien', fallbackImage: PUBLIC_IMAGES.pressureWasher, warrantyMonths: 12 },
  'xit-rua': { categoryId: 'may-rua-ap-luc', fallbackImage: PUBLIC_IMAGES.pressureWasher, warrantyMonths: 12 },
  // Làm vườn
  'cat-co': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 12 },
  'tia-hang-rao': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 12 },
  'cua-xich-cat-canh': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 12 },
  'phun-thuoc': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.pressureWasher, warrantyMonths: 12 },
  'khoan-dat': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  // Xây dựng - chuyên dụng
  'ban-dinh': { categoryId: 'dung-cu-khi-nen', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 12 },
  'sat-be-tong': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 12 },
  'bom-nen-khi': { categoryId: 'dung-cu-khi-nen', fallbackImage: PUBLIC_IMAGES.pressureWasher, warrantyMonths: 12 },
  'dien-ong': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 12 },
  'do-laser': { categoryId: 'may-can-bang-laser', fallbackImage: PUBLIC_IMAGES.laserLevel, warrantyMonths: 12 },
  // Pin - sạc - đồ dùng pin
  'combo': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  'bo-pin-sac': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 6 },
  'pin': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 6 },
  'sac': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 6 },
  'den-quat-loa': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.cordlessDrill, warrantyMonths: 12 },
  'lam-mat-ao': { categoryId: 'bao-ho-lao-dong', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 6 },
  'xe-day': { categoryId: 'dung-cu-dung-pin', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 12 },
  // Phụ kiện Makita
  'pk-hop-thung': { categoryId: 'bao-ho-lao-dong', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 6 },
  'pk-hut-bui': { categoryId: 'may-rua-ap-luc', fallbackImage: PUBLIC_IMAGES.pressureWasher, warrantyMonths: 6 },
  'pk-da-cat-mai': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 0 },
  'pk-nham': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 0 },
  'pk-chi-cuoc': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 0 },
  'pk-luoi-cua': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.angleGrinder, warrantyMonths: 0 },
  'pk-mui-khoan': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 0 },
  'pk-mui-khoet': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 0 },
  'pk-mui-vit': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 0 },
  'pk-phay-bao': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 0 },
  'pk-vuon': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 0 },
  'pk-dinh': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 0 },
  'pk-bo': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 6 },
  'pk-dot': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 0 },
  'pk-gan-may': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 6 },
  'pk-khac': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 6 },
  // Phụ tùng sửa máy
  'pt-rotor-stator': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 3 },
  'pt-choi-than': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 0 },
  'pt-cong-tac': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 3 },
  'pt-nhong-bac-dan': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 3 },
  'pt-vo-linh-kien': { categoryId: 'dung-cu-cam-tay', fallbackImage: PUBLIC_IMAGES.handToolSet, warrantyMonths: 3 },
};

const POWER_LABEL_MAP: Record<string, string> = {
  lxt: 'Pin 18V LXT',
  xgt: 'Pin 40V Max XGT',
  cxt: 'Pin 12V Max CXT',
  'pin-khac': 'Dùng pin Makita',
  dien: 'Điện 220V',
};

const BUNDLE_LABEL_MAP: Record<string, string> = {
  'than-may': 'Chỉ thân máy (chưa kèm pin & sạc)',
  'ca-bo': 'Cả bộ (kèm pin & sạc chính hãng)',
};

// Map exact existing curated SKUs in GPA storefront to exact Makita model codes on giaphucan.vn
const EXISTING_SKU_TO_MODEL_CODE: Record<string, string> = {
  'MK-DHP486Z': 'DHP486Z',
  'MK-DTW300Z': 'DTW300Z',
  'MT-GA4030R': 'GA4030R',
  'MT-LW1401': 'LW1401',
};

function resolvePowerSource(item: SourceProductItem, catId: string): StorePowerSource {
  if (item.n === 'lxt' || item.n === 'xgt' || item.n === 'cxt' || item.n === 'pin-khac') {
    return 'pin';
  }
  if (item.n === 'dien') {
    return 'dien';
  }
  if (catId === 'dung-cu-khi-nen') {
    return 'khinen';
  }
  if (catId === 'dung-cu-dung-pin') {
    return 'pin';
  }
  if (catId === 'dung-cu-dung-dien') {
    return 'dien';
  }
  return 'thucong';
}

function resolveCategoryMapping(
  item: SourceProductItem,
  subMetaMap: Map<string, { subName: string; groupName: string }>
): CategoryMapping {
  const base = SUBCAT_TO_STOREFRONT[item.c] ?? {
    categoryId: 'dung-cu-cam-tay',
    fallbackImage: PUBLIC_IMAGES.handToolSet,
    warrantyMonths: 6,
  };
  const info = subMetaMap.get(item.c);
  // Adjust power-tool category dynamically when source explicitly states battery vs corded
  let categoryId = base.categoryId;
  if (
    (categoryId === 'dung-cu-dung-dien' || categoryId === 'dung-cu-dung-pin') &&
    !['pin', 'sac', 'bo-pin-sac', 'combo', 'den-quat-loa', 'xe-day'].includes(item.c)
  ) {
    if (item.n === 'lxt' || item.n === 'xgt' || item.n === 'cxt' || item.n === 'pin-khac') {
      categoryId = 'dung-cu-dung-pin';
    } else if (item.n === 'dien') {
      categoryId = 'dung-cu-dung-dien';
    }
  }
  return {
    categoryId,
    subCategory: info?.subName ?? 'Phụ kiện & Dụng cụ Makita',
    fallbackImage: base.fallbackImage,
    warrantyMonths: base.warrantyMonths,
  };
}

function resolveImageUrl(item: SourceProductItem, fallback: string): {
  imageUrl: string;
  galleryImages: string[];
  hasRealPhoto: boolean;
} {
  const raw = (item.a ?? '').trim();
  if (!raw) {
    return {
      imageUrl: fallback,
      galleryImages: [fallback],
      hasRealPhoto: false,
    };
  }
  if (raw.startsWith('/')) {
    const full = `${SOURCE_ORIGIN}${raw}`;
    return {
      imageUrl: full,
      galleryImages: [full],
      hasRealPhoto: true,
    };
  }
  const smallUrl = `${SOURCE_ORIGIN}/assets/anh/hang/${encodeURIComponent(raw)}-560.webp`;
  return {
    imageUrl: smallUrl,
    galleryImages: [smallUrl],
    hasRealPhoto: true,
  };
}

function buildProductSlug(item: SourceProductItem): string {
  const base = (item.u || item.m)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || toSlug(item.m);
}

function buildProductName(item: SourceProductItem): string {
  const title = (item.t || '').trim();
  const code = (item.m || '').trim();
  if (!title) return `Makita ${code}`;
  const lower = title.toLowerCase();
  const hasMakita = lower.includes('makita');
  const hasCode = code.length >= 3 && lower.includes(code.toLowerCase());
  if (hasMakita && hasCode) return title;
  if (hasMakita) return `${title} (${code})`;
  if (hasCode) return `${title} Makita`;
  return `${title} Makita ${code}`;
}

async function fetchIndexScript(): Promise<{ scriptText: string; indexUrl: string }> {
  let indexUrl = `${SOURCE_ORIGIN}${SOURCE_FALLBACK_INDEX}`;
  try {
    const homeRes = await fetch(SOURCE_HOME_URL, {
      headers: { 'User-Agent': 'GPA-Tools-Catalog-Sync/1.0' },
    });
    if (homeRes.ok) {
      const homeHtml = await homeRes.text();
      const match = homeHtml.match(/src="(\/assets\/chi-muc\.js[^"]*)"/);
      if (match?.[1]) {
        indexUrl = `${SOURCE_ORIGIN}${match[1]}`;
      }
    }
  } catch {
    // Fallback to unversioned URL
  }

  const res = await fetch(indexUrl, {
    headers: { 'User-Agent': 'GPA-Tools-Catalog-Sync/1.0' },
  });
  if (!res.ok) {
    throw new Error(`Không thể tải chỉ mục sản phẩm từ ${indexUrl} (HTTP ${res.status})`);
  }
  const scriptText = await res.text();
  return { scriptText, indexUrl };
}

function parseCatalogFromScript(scriptText: string): {
  cay: SourceCategoryGroup[];
  items: SourceProductItem[];
} {
  const cayMatch = scriptText.match(/window\.CAY\s*=\s*(\[.*?\]);\s*window\.CHI_MUC\s*=/s);
  const cmMatch = scriptText.match(/window\.CHI_MUC\s*=\s*(\[.*\]);?\s*$/s);
  if (!cayMatch?.[1] || !cmMatch?.[1]) {
    throw new Error('Không phân tích được window.CAY hoặc window.CHI_MUC từ giaphucan.vn');
  }
  const cay = JSON.parse(cayMatch[1]) as SourceCategoryGroup[];
  const items = JSON.parse(cmMatch[1].replace(/;\s*$/, '')) as SourceProductItem[];
  return { cay, items };
}

async function main(): Promise<void> {
  console.log('1. Đang tải toàn bộ danh mục sản phẩm từ https://giaphucan.vn/ ...');
  const { scriptText, indexUrl } = await fetchIndexScript();
  const { cay, items } = parseCatalogFromScript(scriptText);
  console.log(`   Nguồn: ${indexUrl}`);
  console.log(`   Nhận được: ${cay.length} nhóm danh mục, ${items.length} sản phẩm Makita.`);

  const subMetaMap = new Map<string, { subName: string; groupName: string }>();
  for (const group of cay) {
    for (const sub of group.con) {
      subMetaMap.set(sub.id, { subName: sub.ten, groupName: group.ten });
    }
  }

  console.log(`2. Đang đọc cơ sở dữ liệu hiện có: ${DB_PATH}`);
  const rawDb = await fs.readFile(DB_PATH, 'utf8');
  const db = JSON.parse(rawDb) as AdminDatabaseSchema;
  const nowIso = new Date().toISOString();

  // Build lookup of existing products by ID and by curated model code
  const existingById = new Map<string, AdminProduct>();
  const existingCuratedByModel = new Map<string, AdminProduct>();
  for (const p of db.products) {
    existingById.set(p.id, p);
    const mappedCode = EXISTING_SKU_TO_MODEL_CODE[p.sku.toUpperCase()];
    if (mappedCode) {
      existingCuratedByModel.set(mappedCode.toUpperCase(), p);
    }
  }

  const usedIds = new Set<string>(db.products.map((p) => p.id));
  const usedSlugs = new Set<string>(db.products.map((p) => p.slug));
  const usedSkus = new Set<string>(db.products.map((p) => p.sku.toUpperCase()));

  let updatedCurated = 0;
  let updatedSynced = 0;
  let addedCount = 0;
  let withPhotoCount = 0;
  let draftNoPriceCount = 0;

  const syncedSubCategories = new Set<string>();
  const nextProducts: AdminProduct[] = [...db.products];
  const productIndexById = new Map<string, number>();
  nextProducts.forEach((p, idx) => productIndexById.set(p.id, idx));

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const code = (item.m || '').trim();
    if (!code) continue;

    const codeUpper = code.toUpperCase();
    const mapping = resolveCategoryMapping(item, subMetaMap);
    const powerSource = resolvePowerSource(item, mapping.categoryId);
    const price = Number.isFinite(item.g) && item.g > 0 ? Math.round(item.g) : 0;
    const isPriced = price > 0;
    if (!isPriced) draftNoPriceCount += 1;

    const { imageUrl, galleryImages, hasRealPhoto } = resolveImageUrl(item, mapping.fallbackImage);
    if (hasRealPhoto) withPhotoCount += 1;

    const powerLabel = POWER_LABEL_MAP[item.n] || (powerSource === 'dien' ? 'Điện 220V' : powerSource === 'pin' ? 'Dùng pin' : 'Không dùng điện');
    const bundleLabel = BUNDLE_LABEL_MAP[item.b] || 'Tiêu chuẩn chính hãng';
    const sourceUrl = `${SOURCE_ORIGIN}/makita/${buildProductSlug(item)}/`;

    syncedSubCategories.add(mapping.subCategory);

    // Case A: Match curated existing Makita product (e.g. MK-DHP486Z <-> DHP486Z)
    const curated = existingCuratedByModel.get(codeUpper);
    if (curated) {
      const idx = productIndexById.get(curated.id);
      if (idx !== undefined) {
        const nextPrice = isPriced ? price : curated.price;
        const keepOriginal =
          typeof curated.originalPrice === 'number' && curated.originalPrice > nextPrice
            ? curated.originalPrice
            : undefined;
        const nextDiscount =
          keepOriginal && keepOriginal > nextPrice
            ? Math.round(((keepOriginal - nextPrice) / keepOriginal) * 100)
            : undefined;
        const updatedVariants = Array.isArray(curated.variants) && curated.variants.length > 0
          ? curated.variants.map((v, vIdx) =>
              vIdx === 0
                ? {
                    ...v,
                    price: nextPrice,
                    originalPrice: keepOriginal,
                  }
                : v
            )
          : curated.variants;

        const existingSpecs = Array.isArray(curated.specs) ? curated.specs : [];
        const hasSourceSpec = existingSpecs.some((s) => s.label === 'Nguồn đồng bộ');
        const nextSpecs = hasSourceSpec
          ? existingSpecs.map((s) =>
              s.label === 'Nguồn đồng bộ' ? { ...s, value: sourceUrl } : s
            )
          : [...existingSpecs, { label: 'Nguồn đồng bộ', value: sourceUrl }];

        nextProducts[idx] = {
          ...curated,
          price: nextPrice,
          originalPrice: keepOriginal,
          promoPrice: keepOriginal ? nextPrice : undefined,
          discountPercent: nextDiscount,
          imageUrl: hasRealPhoto ? imageUrl : curated.imageUrl,
          galleryImages: hasRealPhoto ? galleryImages : curated.galleryImages,
          variants: updatedVariants,
          specs: nextSpecs,
          isDemoData: false,
          updatedAt: nowIso,
        };
        updatedCurated += 1;
        continue;
      }
    }

    // Case B: Deterministic ID for giaphucan.vn synced product
    const codeSlug = buildProductSlug(item);
    const deterministicId = `gpa-mk-${codeSlug}`;
    const existingSynced = existingById.get(deterministicId);
    const sourceInfo = subMetaMap.get(item.c);
    const displayName = buildProductName(item);
    const summaryText = `${item.t || code} · ${powerLabel}${item.b ? ` · ${bundleLabel}` : ''}. Giá bán đã gồm VAT.`;

    const specs = [
      { label: 'Mã sản phẩm', value: code },
      { label: 'Thương hiệu', value: 'Makita (Nhật Bản)' },
      { label: 'Phân loại', value: `${sourceInfo?.groupName ?? 'Makita'} — ${mapping.subCategory}` },
      { label: 'Nguồn điện / Hệ pin', value: powerLabel },
      ...(item.b ? [{ label: 'Quy cách bán', value: bundleLabel }] : []),
      { label: 'Thuế VAT', value: 'Đã bao gồm VAT' },
      { label: 'Nguồn đồng bộ', value: sourceUrl },
    ];

    if (existingSynced) {
      const idx = productIndexById.get(existingSynced.id);
      if (idx !== undefined) {
        nextProducts[idx] = {
          ...existingSynced,
          name: displayName,
          categoryId: mapping.categoryId,
          primaryCategoryId: mapping.categoryId,
          categoryIds: [mapping.categoryId],
          subCategory: mapping.subCategory,
          subCategories: [mapping.subCategory],
          powerSource,
          price,
          isPublished: isPriced,
          stockQuantity: isPriced ? Math.max(existingSynced.stockQuantity, 10) : 0,
          imageUrl,
          galleryImages,
          shortSummary: summaryText,
          description: `${displayName} chính hãng Makita, phân phối bởi Gia Phúc Ân (GPA). ${bundleLabel}. ${isPriced ? 'Giá niêm yết đã gồm VAT, giao hàng tận xưởng và toàn quốc.' : 'Vui lòng liên hệ Zalo/Hotline để kiểm tra tồn kho và báo giá mới nhất.'}`,
          specs,
          warrantyMonths: mapping.warrantyMonths,
          variants: [
            {
              id: `${deterministicId}-std`,
              sku: code,
              label: item.b ? bundleLabel : 'Tiêu chuẩn (Chính hãng · VAT)',
              price,
              costPrice: null,
              stockQuantity: isPriced ? Math.max(existingSynced.stockQuantity, 10) : 0,
              inStock: isPriced,
            },
          ],
          isDemoData: false,
          updatedAt: nowIso,
        };
        updatedSynced += 1;
        continue;
      }
    }

    // Ensure unique slug / SKU / id on insert
    let finalId = deterministicId;
    if (usedIds.has(finalId)) {
      finalId = `${deterministicId}-${i}`;
    }
    let finalSlug = `makita-${codeSlug}`;
    if (usedSlugs.has(finalSlug)) {
      finalSlug = `makita-${codeSlug}-${i}`;
    }
    let finalSku = code;
    if (usedSkus.has(finalSku.toUpperCase())) {
      finalSku = `MK-${code}`;
    }
    usedIds.add(finalId);
    usedSlugs.add(finalSlug);
    usedSkus.add(finalSku.toUpperCase());

    const product: AdminProduct = {
      id: finalId,
      slug: finalSlug,
      sku: finalSku,
      barcode: '',
      name: displayName,
      brand: 'Makita',
      brands: ['Makita'],
      categoryId: mapping.categoryId,
      primaryCategoryId: mapping.categoryId,
      categoryIds: [mapping.categoryId],
      subCategory: mapping.subCategory,
      subCategories: [mapping.subCategory],
      powerSource,
      costPrice: null,
      price,
      stockQuantity: isPriced ? 10 : 0,
      minStockThreshold: 2,
      isPublished: isPriced,
      imageUrl,
      galleryImages,
      shortSummary: summaryText,
      description: `${displayName} chính hãng Makita, phân phối bởi Gia Phúc Ân (GPA). ${bundleLabel}. ${isPriced ? 'Giá niêm yết đã gồm VAT, giao hàng tận xưởng và toàn quốc.' : 'Vui lòng liên hệ Zalo/Hotline để kiểm tra tồn kho và báo giá mới nhất.'}`,
      specs,
      origin: 'Chính hãng Makita · Gia Phúc Ân',
      warrantyMonths: mapping.warrantyMonths,
      weightKg: 1.5,
      dimensionsCm: '',
      relatedProductIds: [],
      suggestedProductIds: [],
      salesCount: 0,
      rating: 5,
      reviewCount: 0,
      variants: [
        {
          id: `${finalId}-std`,
          sku: finalSku,
          label: item.b ? bundleLabel : 'Tiêu chuẩn (Chính hãng · VAT)',
          price,
          costPrice: null,
          stockQuantity: isPriced ? 10 : 0,
          inStock: isPriced,
        },
      ],
      seo: {
        seoTitle: `${displayName} | GPA Tools`,
        metaDescription: summaryText,
        slug: finalSlug,
        canonicalUrl: `/${mapping.categoryId}/${finalSlug}`,
        metaRobots: 'index,follow',
        focusKeywords: [code, `Makita ${code}`, mapping.subCategory],
        ogTitle: `${displayName} | GPA Tools`,
        ogDescription: summaryText,
        ogImage: hasRealPhoto ? imageUrl : '',
        imageAlt: displayName,
        schemaType: 'Product',
      },
      createdAt: nowIso,
      updatedAt: nowIso,
      isDemoData: false,
    };

    nextProducts.push(product);
    productIndexById.set(product.id, nextProducts.length - 1);
    existingById.set(product.id, product);
    addedCount += 1;
  }

  db.products = nextProducts;

  // Update Makita brand metadata to reflect real synced subcategories
  const makitaBrand = db.brands.find((b) => b.slug === 'makita' || b.name.toLowerCase() === 'makita');
  if (makitaBrand) {
    makitaBrand.productGroups = Array.from(
      new Set([...(makitaBrand.productGroups ?? []), ...syncedSubCategories])
    );
    makitaBrand.description =
      'Phân phối chính hãng hơn 3.200 mã máy, pin sạc, phụ kiện và phụ tùng Makita (Nhật Bản) đồng bộ từ giaphucan.vn. Giá đã gồm VAT.';
    makitaBrand.updatedAt = nowIso;
  }

  // Recompute category tree & product links
  ensureCategoryTreeAndProductLinks(db);

  // Atomic file write
  const tmpPath = `${DB_PATH}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db), 'utf8');
  await fs.rename(tmpPath, DB_PATH);

  const stat = await fs.stat(DB_PATH);
  console.log('\n=== HOÀN TẤT ĐỒNG BỘ ===');
  console.log(`- Tổng sản phẩm nguồn giaphucan.vn: ${items.length}`);
  console.log(`- Có ảnh thật từ giaphucan.vn:      ${withPhotoCount}`);
  console.log(`- Sản phẩm tạm ẩn (chưa có giá):    ${draftNoPriceCount}`);
  console.log(`- Cập nhật SP Makita hiện có:       ${updatedCurated}`);
  console.log(`- Cập nhật SP đồng bộ trước đó:     ${updatedSynced}`);
  console.log(`- Thêm mới SP Makita:               ${addedCount}`);
  console.log(`- Tổng SP toàn cửa hàng sau sync:   ${db.products.length}`);
  console.log(`- Tổng danh mục sau sync:           ${db.categories.length}`);
  console.log(`- Kích thước DB JSON:               ${(stat.size / (1024 * 1024)).toFixed(2)} MB`);
}

main().catch((err) => {
  console.error('Lỗi đồng bộ:', err);
  process.exit(1);
});
