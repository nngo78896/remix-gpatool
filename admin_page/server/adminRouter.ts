/**
 * @file frontend/admin_page/server/adminRouter.ts
 * @description Bộ định tuyến Express REST API cho toàn bộ phân hệ Quản trị Admin (/api/admin/*).
 * Mọi route bảo vệ đều xác thực Bearer token và kiểm tra quyền RBAC phía server.
 */

import crypto from 'crypto';
import { Request, Response, Router } from 'express';
import { createReadStream } from 'fs';
import fs from 'fs/promises';
import path from 'path';
import {
  activateProductFlashSale,
  deactivateProductFlashSaleAndRevert,
} from '../../server/services/flashSaleService';
import {
  AdminArticleItem,
  AdminBannerItem,
  AdminBrand,
  AdminCategory,
  AdminCustomer,
  AdminEmployee,
  AdminOrder,
  AdminProduct,
  AdminRoleId,
  AdminVideoReviewItem,
  InventoryMovementType,
  MediaAssetItem,
  MerchandisingAutoRule,
  MerchandisingMode,
  MerchandisingPlacementItem,
  MerchandisingScope,
  MerchandisingZone,
  OrderStatus,
  SeoEntityType,
  SeoFields,
  SeoRedirectRule,
  WebsiteContentBlock,
} from '../types/admin';
import { isSafeMediaOrLinkUrl, maskPhone, toSlug } from '../utils/formatters';
import {
  ALL_PERMISSION_ACTIONS,
  ADMIN_MODULE_LABELS,
  hasPermission,
  resolveEffectivePermissions,
} from '../utils/permissions';
import {
  AdminAuthedRequest,
  getEnvBootstrapPasscode,
  hashPassword,
  requireAdminAuth,
  requirePermission,
  sanitizeEmployee,
  signAdminToken,
  timingSafeStringMatch,
  verifyPassword,
} from './adminAuth';
import { AdminDatabaseSchema } from './adminSeed';
import {
  appendActivityLog,
  getDb,
  mutateDb,
  restoreDbFromBackup,
  UPLOADS_DIR,
} from './adminStore';
import {
  handleAuthLogin,
  handleAuthLogout,
  handleAuthMe,
  handleAuthSetup,
  handleAuthStatus,
} from '../../server/services/adminAuthService';
import type { ApiRequest, ApiResponse } from '../../server/types/http';
import { getQueryParams, paginateList } from '../../server/utils/http';
import {
  analyzeSeoWithGoogleSearch,
  buildArticleFallbackSeo,
  buildFullSeoAudit,
  buildSitemapXml,
  evaluateSeoEntity,
} from './seoAnalyzer';

const MEDIA_MIME_EXT: Record<string, { ext: string; mime: string }> = {
  'image/png': { ext: 'png', mime: 'image/png' },
  'image/jpeg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/webp': { ext: 'webp', mime: 'image/webp' },
  'image/gif': { ext: 'gif', mime: 'image/gif' },
};

const VIDEO_MIME_EXT: Record<string, { ext: string; mime: string }> = {
  'video/mp4': { ext: 'mp4', mime: 'video/mp4' },
  'video/webm': { ext: 'webm', mime: 'video/webm' },
  'video/quicktime': { ext: 'mov', mime: 'video/quicktime' },
};

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024;

function matchesImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/gif') {
    return buf.subarray(0, 4).toString('ascii') === 'GIF8';
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function matchesVideoMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'video/mp4' || mimeType === 'video/quicktime') {
    return buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (mimeType === 'video/webm') {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  return false;
}

function sanitizeDisplayFilename(raw?: string): string {
  if (!raw) return '';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  return path.basename(decoded).replace(/[^\w.\- ()\u00C0-\u1EF9]/g, '').slice(0, 80);
}

function containsUnsafeScript(value?: string): boolean {
  if (!value) return false;
  return /<\s*script|on\w+\s*=|javascript\s*:/i.test(value);
}

function findRootCategoryId(
  catMap: Map<string, AdminCategory>,
  catId: string
): string | undefined {
  let curr = catMap.get(catId);
  const visited = new Set<string>();
  while (curr) {
    if (curr.parentId === null || curr.level === 1) return curr.id;
    if (visited.has(curr.id)) break;
    visited.add(curr.id);
    curr = catMap.get(curr.parentId);
  }
  return undefined;
}

function resolveProductCategoryAssignments(
  db: AdminDatabaseSchema,
  input: {
    categoryId?: string;
    primaryCategoryId?: string;
    categoryIds?: string[];
    subCategory?: string;
    subCategories?: string[];
  },
  fallback?: {
    categoryId?: string;
    primaryCategoryId?: string;
    categoryIds?: string[];
    subCategory?: string;
    subCategories?: string[];
  }
): {
  categoryId: string;
  primaryCategoryId: string;
  categoryIds: string[];
  subCategory: string;
  subCategories: string[];
} {
  const catMap = new Map(db.categories.map((c) => [c.id, c]));
  const catBySlug = new Map(db.categories.map((c) => [c.slug.toLowerCase(), c]));
  const catByName = new Map(db.categories.map((c) => [c.name.trim().toLowerCase(), c]));

  const resolveToken = (rawToken: string): AdminCategory | undefined => {
    const token = rawToken.trim();
    if (!token) return undefined;
    return (
      catMap.get(token) ??
      catBySlug.get(toSlug(token)) ??
      catByName.get(token.toLowerCase())
    );
  };

  const resolvedIds: string[] = [];
  const addId = (id: string) => {
    if (id && !resolvedIds.includes(id)) resolvedIds.push(id);
  };

  const rawList =
    Array.isArray(input.categoryIds) && input.categoryIds.length > 0
      ? input.categoryIds
      : Array.isArray(fallback?.categoryIds) &&
          fallback.categoryIds.length > 0 &&
          !input.categoryId &&
          !input.primaryCategoryId
        ? fallback.categoryIds
        : [];

  for (const token of rawList) {
    if (typeof token !== 'string') continue;
    const matched = resolveToken(token);
    if (matched) addId(matched.id);
  }

  let explicitPrimaryNode: AdminCategory | undefined;
  const rawPrimaryToken = input.primaryCategoryId?.trim() || fallback?.primaryCategoryId?.trim();
  if (rawPrimaryToken) {
    explicitPrimaryNode = resolveToken(rawPrimaryToken);
    if (explicitPrimaryNode) {
      addId(explicitPrimaryNode.id);
    }
  }

  if (input.categoryId?.trim()) {
    const matchedRoot = resolveToken(input.categoryId);
    if (matchedRoot) addId(matchedRoot.id);
    else if (resolvedIds.length === 0) addId(input.categoryId.trim());
  }

  if (resolvedIds.length === 0 && fallback?.categoryId) {
    addId(fallback.categoryId);
  }
  if (resolvedIds.length === 0) {
    addId('dung-cu-dung-pin');
  }

  // Tự động liên kết danh mục con & danh mục cha khi chọn danh mục cháu/con
  for (const id of [...resolvedIds]) {
    let curr = catMap.get(id);
    const visited = new Set<string>([id]);
    while (curr?.parentId) {
      if (visited.has(curr.parentId)) break;
      visited.add(curr.parentId);
      if (catMap.has(curr.parentId)) {
        addId(curr.parentId);
      }
      curr = catMap.get(curr.parentId);
    }
  }

  // Determine primary root (level 1) categoryId — prefer ancestor of chosen primaryCategoryId
  let rootCategoryId = explicitPrimaryNode
    ? explicitPrimaryNode.level === 1
      ? explicitPrimaryNode.id
      : findRootCategoryId(catMap, explicitPrimaryNode.id)
    : undefined;

  if (!rootCategoryId) {
    const explicitRoot = resolvedIds.find((id) => {
      const c = catMap.get(id);
      return c && c.level === 1;
    });
    rootCategoryId = explicitRoot;
  }
  if (!rootCategoryId) {
    for (const id of resolvedIds) {
      const rootId = findRootCategoryId(catMap, id);
      if (rootId) {
        rootCategoryId = rootId;
        break;
      }
    }
  }
  if (!rootCategoryId) {
    rootCategoryId =
      input.categoryId?.trim() || fallback?.categoryId || resolvedIds[0] || 'dung-cu-dung-pin';
  }
  if (resolvedIds.length === 0) {
    addId(rootCategoryId);
  }

  // Match any explicit subCategory string against category tree if not already present
  const explicitSubStr = (input.subCategory ?? fallback?.subCategory ?? '').trim();
  const childCatNames = resolvedIds
    .map((id) => catMap.get(id))
    .filter((c): c is AdminCategory => Boolean(c && c.level >= 2))
    .map((c) => c.name);

  if (explicitSubStr && childCatNames.length === 0) {
    const matchedSubCat =
      resolveToken(`${rootCategoryId}__${toSlug(explicitSubStr)}`) ?? resolveToken(explicitSubStr);
    if (matchedSubCat && matchedSubCat.level >= 2) {
      addId(matchedSubCat.id);
      childCatNames.push(matchedSubCat.name);
      if (!explicitPrimaryNode) {
        explicitPrimaryNode = matchedSubCat;
      }
    }
  }

  const chosenPrimaryNodeId =
    explicitPrimaryNode?.id ||
    resolvedIds.find((id) => {
      const c = catMap.get(id);
      return Boolean(c && c.level >= 2);
    }) ||
    rootCategoryId;

  const chosenPrimaryNode = catMap.get(chosenPrimaryNodeId);

  const subCategories = Array.from(
    new Set([
      ...childCatNames,
      ...(Array.isArray(input.subCategories)
        ? input.subCategories.map((s) => s.trim()).filter(Boolean)
        : []),
      ...(childCatNames.length === 0 && explicitSubStr ? [explicitSubStr] : []),
    ])
  );

  const primarySubCategory =
    (chosenPrimaryNode && chosenPrimaryNode.level >= 2 ? chosenPrimaryNode.name : '') ||
    childCatNames[0] ||
    explicitSubStr ||
    catMap.get(rootCategoryId)?.name ||
    'Thiết bị tiêu chuẩn';

  return {
    categoryId: rootCategoryId,
    primaryCategoryId: chosenPrimaryNodeId,
    categoryIds: resolvedIds,
    subCategory: primarySubCategory,
    subCategories,
  };
}

function normalizeProductBrands(
  primaryBrandInput?: string,
  brandsInput?: string[],
  fallback?: { brand?: string; brands?: string[] }
): { brand: string; brands: string[] } {
  const candidates = [
    primaryBrandInput,
    ...(Array.isArray(brandsInput) ? brandsInput : []),
    ...(primaryBrandInput === undefined && !Array.isArray(brandsInput)
      ? [fallback?.brand, ...(fallback?.brands ?? [])]
      : []),
  ]
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);

  const deduped = Array.from(new Set(candidates));
  const primary = deduped[0] || 'GPA Tools';
  return {
    brand: primary,
    brands: deduped.length > 0 ? deduped : [primary],
  };
}

function syncProductZones(
  db: AdminDatabaseSchema,
  productId: string,
  zoneIdsOrKeys: string[]
): void {
  if (!Array.isArray(db.merchandisingZones)) return;
  const selectedSet = new Set(zoneIdsOrKeys.map((z) => z.trim()).filter(Boolean));
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const product = db.products.find((p) => p.id === productId);

  for (const zone of db.merchandisingZones) {
    const shouldInclude = selectedSet.has(zone.id) || selectedSet.has(zone.key);
    const existingIdx = zone.items.findIndex((item) => item.productId === productId);
    if (shouldInclude && existingIdx === -1) {
      zone.items.push({
        productId,
        sortOrder: zone.items.length + 1,
        isEnabled: true,
      });
      if (zone.key === 'home-promo' && product) {
        activateProductFlashSale(product, { nowMs, syncPromoZone: zone });
      }
      zone.updatedAt = now;
    } else if (!shouldInclude && existingIdx !== -1) {
      zone.items.splice(existingIdx, 1);
      zone.items.forEach((item, idx) => {
        item.sortOrder = idx + 1;
      });
      if (zone.key === 'home-promo' && product && product.flashSaleActive) {
        deactivateProductFlashSaleAndRevert(product, zone, nowMs);
      }
      zone.updatedAt = now;
    }
  }
}

function getTimeRangeBounds(range: string, customFrom?: string, customTo?: string): {
  startMs: number;
  endMs: number;
} {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  switch (range) {
    case 'today':
      return { startMs: startOfToday.getTime(), endMs: endOfToday.getTime() };
    case 'yesterday': {
      const s = new Date(startOfToday.getTime() - 86400_000);
      const e = new Date(startOfToday.getTime() - 1);
      return { startMs: s.getTime(), endMs: e.getTime() };
    }
    case '7d':
      return { startMs: startOfToday.getTime() - 6 * 86400_000, endMs: endOfToday.getTime() };
    case '30d':
      return { startMs: startOfToday.getTime() - 29 * 86400_000, endMs: endOfToday.getTime() };
    case 'this_month': {
      const s = new Date(now.getFullYear(), now.getMonth(), 1);
      return { startMs: s.getTime(), endMs: endOfToday.getTime() };
    }
    case 'last_month': {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { startMs: s.getTime(), endMs: e.getTime() };
    }
    case 'quarter': {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      const s = new Date(now.getFullYear(), qMonth, 1);
      return { startMs: s.getTime(), endMs: endOfToday.getTime() };
    }
    case 'year': {
      const s = new Date(now.getFullYear(), 0, 1);
      return { startMs: s.getTime(), endMs: endOfToday.getTime() };
    }
    case 'custom': {
      const s = customFrom ? new Date(customFrom).getTime() : 0;
      const e = customTo ? new Date(`${customTo}T23:59:59.999Z`).getTime() : endOfToday.getTime();
      return {
        startMs: Number.isNaN(s) ? 0 : s,
        endMs: Number.isNaN(e) ? endOfToday.getTime() : e,
      };
    }
    default:
      return { startMs: startOfToday.getTime() - 29 * 86400_000, endMs: endOfToday.getTime() };
  }
}

function computeFinanceAndDashboard(
  db: AdminDatabaseSchema,
  range: string,
  from?: string,
  to?: string
) {
  const { startMs, endMs } = getTimeRangeBounds(range, from, to);
  const ordersInRange = db.orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= startMs && t <= endMs;
  });

  const nonCancelled = ordersInRange.filter((o) => o.orderStatus !== 'cancelled');
  const orderedRevenue = nonCancelled.reduce((s, o) => s + o.total, 0);
  const paidRevenue = nonCancelled
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((s, o) => s + o.total, 0);
  const unpaidRevenue = nonCancelled
    .filter((o) => o.paymentStatus === 'unpaid' || o.paymentStatus === 'pending_reconcile')
    .reduce((s, o) => s + o.total, 0);
  const refundTotal = ordersInRange
    .filter((o) => o.orderStatus === 'refunded' || o.paymentStatus === 'refunded')
    .reduce((s, o) => s + (o.refundAmount ?? o.total), 0);
  const discountTotal = nonCancelled.reduce((s, o) => s + o.discountAmount, 0);
  const shippingCollected = nonCancelled.reduce((s, o) => s + o.shippingFee, 0);
  const netRevenue = Math.max(0, orderedRevenue - refundTotal);

  // Giá vốn & lợi nhuận: chỉ tính trên các dòng hàng có giá vốn; báo rõ nếu thiếu giá vốn
  let cogsTotal = 0;
  let missingCostItemCount = 0;
  let totalOrderItemCount = 0;
  for (const ord of nonCancelled) {
    if (ord.orderStatus === 'refunded') continue;
    for (const item of ord.items) {
      totalOrderItemCount += 1;
      if (item.unitCost === null || item.unitCost === undefined) {
        missingCostItemCount += 1;
      } else {
        cogsTotal += item.unitCost * item.quantity;
      }
    }
  }

  const shippingBorneByStore = nonCancelled.reduce(
    (s, o) => s + (o.shippingCostByStore ?? 0),
    0
  );
  const expensesInRange = db.expenses.filter((e) => {
    const t = new Date(e.date).getTime();
    return t >= startMs && t <= endMs;
  });
  const adsExpense = expensesInRange
    .filter((e) => e.category === 'ads')
    .reduce((s, e) => s + e.amount, 0);
  const operatingExpense = expensesInRange
    .filter((e) => e.category === 'operating')
    .reduce((s, e) => s + e.amount, 0);
  const otherExpense = expensesInRange
    .filter((e) => e.category === 'other' || e.category === 'shipping_support')
    .reduce((s, e) => s + e.amount, 0);

  const hasCompleteCostData = missingCostItemCount === 0 && totalOrderItemCount > 0;
  const grossProfit = hasCompleteCostData
    ? netRevenue - shippingCollected - cogsTotal
    : null;
  const estimatedNetProfit =
    grossProfit !== null
      ? grossProfit - shippingBorneByStore - adsExpense - operatingExpense - otherExpense
      : null;
  const profitMarginPercent =
    estimatedNetProfit !== null && netRevenue > 0
      ? Number(((estimatedNetProfit / netRevenue) * 100).toFixed(1))
      : null;

  const hasDemoOrders = ordersInRange.some((o) => o.isDemoData);

  return {
    range,
    hasDemoData: hasDemoOrders || expensesInRange.some((e) => e.isDemoData),
    hasCompleteCostData,
    missingCostItemCount,
    ordersCount: ordersInRange.length,
    pendingOrdersCount: ordersInRange.filter((o) =>
      ['new', 'pending_confirm', 'confirmed', 'preparing', 'shipping'].includes(o.orderStatus)
    ).length,
    completedOrdersCount: ordersInRange.filter((o) => o.orderStatus === 'completed').length,
    cancelledOrdersCount: ordersInRange.filter((o) => o.orderStatus === 'cancelled').length,
    orderedRevenue,
    paidRevenue,
    unpaidRevenue,
    refundTotal,
    netRevenue,
    discountTotal,
    shippingCollected,
    cogsTotal: missingCostItemCount === 0 ? cogsTotal : null,
    partialCogsRecorded: cogsTotal,
    shippingBorneByStore,
    adsExpense,
    operatingExpense,
    otherExpense,
    grossProfit,
    estimatedNetProfit,
    profitMarginPercent,
    ordersInRange,
    expensesInRange,
  };
}

export function createAdminRouter(): Router {
  const router = Router();

  // ===========================================================================
  // 0. UPLOAD & PHỤC VỤ ẢNH NỘI BỘ ADMIN
  // ===========================================================================

  router.post(
    '/media/upload',
    requireAdminAuth,
    async (req: AdminAuthedRequest, res: Response) => {
      const actor = req.adminUser!;
      const canUpload =
        hasPermission(actor.effectivePermissions, 'products', 'create') ||
        hasPermission(actor.effectivePermissions, 'products', 'edit') ||
        hasPermission(actor.effectivePermissions, 'categories', 'edit') ||
        hasPermission(actor.effectivePermissions, 'brands', 'edit') ||
        hasPermission(actor.effectivePermissions, 'promotions', 'create') ||
        hasPermission(actor.effectivePermissions, 'promotions', 'edit') ||
        hasPermission(actor.effectivePermissions, 'content', 'create') ||
        hasPermission(actor.effectivePermissions, 'content', 'edit') ||
        hasPermission(actor.effectivePermissions, 'banners', 'create') ||
        hasPermission(actor.effectivePermissions, 'banners', 'edit') ||
        hasPermission(actor.effectivePermissions, 'articles', 'create') ||
        hasPermission(actor.effectivePermissions, 'articles', 'edit') ||
        hasPermission(actor.effectivePermissions, 'video_reviews', 'create') ||
        hasPermission(actor.effectivePermissions, 'video_reviews', 'edit') ||
        hasPermission(actor.effectivePermissions, 'settings', 'edit');

      if (!canUpload) {
        res.status(403).json({ error: 'Bạn không có quyền tải ảnh lên hệ thống.' });
        return;
      }

      const { mimeType, dataBase64, filename } = (req.body || {}) as {
        mimeType?: string;
        dataBase64?: string;
        filename?: string;
      };

      const spec = mimeType ? MEDIA_MIME_EXT[mimeType] : undefined;
      if (!spec || typeof dataBase64 !== 'string' || !dataBase64.trim()) {
        res.status(400).json({
          error: 'Chỉ hỗ trợ tải ảnh PNG, JPG, WEBP hoặc GIF.',
        });
        return;
      }

      const cleanBase64 = dataBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Dung lượng ảnh không hợp lệ (tối đa 3MB).' });
        return;
      }

      if (!matchesImageMagicBytes(buffer, spec.mime)) {
        res.status(400).json({ error: 'Nội dung tệp ảnh không khớp định dạng khai báo.' });
        return;
      }

      try {
        await fs.mkdir(UPLOADS_DIR, { recursive: true });
        const storedName = `img-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${spec.ext}`;
        await fs.writeFile(path.join(UPLOADS_DIR, storedName), buffer);

        await mutateDb((db) => {
          appendActivityLog(db, {
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.roleId,
            action: 'UPLOAD_MEDIA',
            module: 'content',
            targetLabel: storedName,
            detail: `Tải ảnh lên từ máy (${filename || storedName}, ${Math.round(buffer.length / 1024)} KB).`,
          });
        });

        res.status(201).json({ url: `/api/admin/media/${storedName}` });
      } catch {
        res.status(500).json({ error: 'Không thể lưu tệp ảnh lên máy chủ.' });
      }
    }
  );

  router.post(
    '/media/upload-video',
    requireAdminAuth,
    async (req: AdminAuthedRequest, res: Response) => {
      const actor = req.adminUser!;
      const canUpload =
        hasPermission(actor.effectivePermissions, 'video_reviews', 'create') ||
        hasPermission(actor.effectivePermissions, 'video_reviews', 'edit') ||
        hasPermission(actor.effectivePermissions, 'products', 'create') ||
        hasPermission(actor.effectivePermissions, 'products', 'edit') ||
        hasPermission(actor.effectivePermissions, 'content', 'create') ||
        hasPermission(actor.effectivePermissions, 'content', 'edit') ||
        hasPermission(actor.effectivePermissions, 'articles', 'create') ||
        hasPermission(actor.effectivePermissions, 'articles', 'edit') ||
        hasPermission(actor.effectivePermissions, 'banners', 'create') ||
        hasPermission(actor.effectivePermissions, 'banners', 'edit') ||
        hasPermission(actor.effectivePermissions, 'settings', 'edit');

      if (!canUpload) {
        res.status(403).json({ error: 'Bạn không có quyền tải video lên hệ thống.' });
        return;
      }

      const rawContentType = String(req.headers['content-type'] || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      const spec = VIDEO_MIME_EXT[rawContentType];
      if (!spec) {
        res.status(400).json({
          error: 'Chỉ hỗ trợ tải video định dạng MP4, WEBM hoặc MOV.',
        });
        return;
      }

      const contentLengthHeader = Number(req.headers['content-length'] || 0);
      if (Number.isFinite(contentLengthHeader) && contentLengthHeader > MAX_VIDEO_UPLOAD_BYTES) {
        res.status(413).json({ error: 'Dung lượng video tối đa là 50MB.' });
        return;
      }

      let buffer: Buffer;
      try {
        buffer = await new Promise<Buffer>((resolve, reject) => {
          const chunks: Buffer[] = [];
          let totalBytes = 0;
          let aborted = false;

          req.on('data', (chunk: Buffer | string) => {
            if (aborted) return;
            const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
            totalBytes += buf.length;
            if (totalBytes > MAX_VIDEO_UPLOAD_BYTES) {
              aborted = true;
              reject(new Error('VIDEO_TOO_LARGE'));
              req.destroy();
              return;
            }
            chunks.push(buf);
          });

          req.on('end', () => {
            if (!aborted) {
              resolve(Buffer.concat(chunks));
            }
          });

          req.on('error', (err) => {
            if (!aborted) {
              aborted = true;
              reject(err);
            }
          });
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'VIDEO_TOO_LARGE') {
          res.status(413).json({ error: 'Dung lượng video tối đa là 50MB.' });
          return;
        }
        res.status(400).json({ error: 'Không thể đọc dữ liệu video tải lên.' });
        return;
      }

      if (buffer.length === 0 || buffer.length > MAX_VIDEO_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Dung lượng video không hợp lệ (tối đa 50MB).' });
        return;
      }

      if (!matchesVideoMagicBytes(buffer, spec.mime)) {
        res.status(400).json({ error: 'Nội dung tệp video không khớp định dạng khai báo.' });
        return;
      }

      try {
        const resolvedBase = path.resolve(UPLOADS_DIR);
        await fs.mkdir(resolvedBase, { recursive: true });
        const storedName = `vid-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${spec.ext}`;
        const resolvedFile = path.resolve(resolvedBase, storedName);
        if (!resolvedFile.startsWith(resolvedBase + path.sep)) {
          res.status(400).json({ error: 'Đường dẫn lưu tệp không hợp lệ.' });
          return;
        }
        await fs.writeFile(resolvedFile, buffer);

        const displayName =
          sanitizeDisplayFilename(String(req.headers['x-upload-filename'] || '')) || storedName;

        await mutateDb((db) => {
          appendActivityLog(db, {
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.roleId,
            action: 'UPLOAD_MEDIA',
            module: 'video_reviews',
            targetLabel: storedName,
            detail: `Tải video lên từ máy (${displayName}, ${(buffer.length / (1024 * 1024)).toFixed(2)} MB).`,
          });
        });

        res.status(201).json({
          url: `/api/admin/media/${storedName}`,
          filename: storedName,
          mimeType: spec.mime,
          sizeBytes: buffer.length,
        });
      } catch {
        res.status(500).json({ error: 'Không thể lưu tệp video lên máy chủ.' });
      }
    }
  );

  router.get('/media/:filename', async (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    const isImage = /^img-\d+-[a-f0-9]+\.(png|jpg|webp|gif)$/.test(filename);
    const isVideo = /^vid-\d+-[a-f0-9]+\.(mp4|webm|mov)$/.test(filename);
    if (!isImage && !isVideo) {
      res.status(404).end();
      return;
    }

    const ext = path.extname(filename).slice(1);
    const mimeMap: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
      mp4: 'video/mp4',
      webm: 'video/webm',
      mov: 'video/quicktime',
    };
    const resolvedBase = path.resolve(UPLOADS_DIR);
    const filePath = path.resolve(resolvedBase, filename);
    if (!filePath.startsWith(resolvedBase + path.sep)) {
      res.status(404).end();
      return;
    }

    try {
      const stat = await fs.stat(filePath);
      if (!stat.isFile()) {
        res.status(404).end();
        return;
      }

      const contentType = mimeMap[ext] || 'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

      if (isVideo) {
        const totalSize = stat.size;
        const rangeHeader = req.headers.range;
        res.setHeader('Accept-Ranges', 'bytes');

        if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader.trim())) {
          const [startStr, endStr] = rangeHeader.trim().replace(/^bytes=/, '').split('-');
          let start = 0;
          let end = totalSize - 1;
          if (!startStr && endStr) {
            const suffixLength = Number.parseInt(endStr, 10);
            if (!Number.isNaN(suffixLength) && suffixLength > 0) {
              start = Math.max(0, totalSize - suffixLength);
            }
          } else {
            start = startStr ? Number.parseInt(startStr, 10) : 0;
            end = endStr ? Math.min(Number.parseInt(endStr, 10), totalSize - 1) : totalSize - 1;
          }
          if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start > end || start >= totalSize) {
            res.setHeader('Content-Range', `bytes */${totalSize}`);
            res.status(416).end();
            return;
          }
          const chunkSize = end - start + 1;
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
          res.setHeader('Content-Length', String(chunkSize));
          const stream = createReadStream(filePath, { start, end });
          stream.on('error', () => {
            if (!res.headersSent) res.status(404).end();
            else res.end();
          });
          stream.pipe(res);
          return;
        }

        res.setHeader('Content-Length', String(totalSize));
        const stream = createReadStream(filePath);
        stream.on('error', () => {
          if (!res.headersSent) res.status(404).end();
          else res.end();
        });
        stream.pipe(res);
        return;
      }

      const content = await fs.readFile(filePath);
      res.send(content);
    } catch {
      res.status(404).end();
    }
  });

  router.get(
    '/media',
    requireAdminAuth,
    async (req: AdminAuthedRequest, res: Response) => {
      const actor = req.adminUser!;
      const canViewMedia =
        hasPermission(actor.effectivePermissions, 'products', 'view') ||
        hasPermission(actor.effectivePermissions, 'categories', 'view') ||
        hasPermission(actor.effectivePermissions, 'brands', 'view') ||
        hasPermission(actor.effectivePermissions, 'content', 'view') ||
        hasPermission(actor.effectivePermissions, 'banners', 'view') ||
        hasPermission(actor.effectivePermissions, 'articles', 'view') ||
        hasPermission(actor.effectivePermissions, 'video_reviews', 'view') ||
        hasPermission(actor.effectivePermissions, 'settings', 'view');

      if (!canViewMedia) {
        res.status(403).json({ error: 'Bạn không có quyền truy cập thư viện media.' });
        return;
      }

      const db = await getDb();
      const usageByUrl = new Map<string, { type: string; id: string; name: string }[]>();
      const registerUsage = (url: string | undefined, type: string, id: string, name: string) => {
        if (!url || !url.trim()) return;
        const normalized = url.trim();
        const list = usageByUrl.get(normalized) ?? [];
        if (!list.some((x) => x.type === type && x.id === id)) {
          list.push({ type, id, name });
          usageByUrl.set(normalized, list);
        }
      };

      for (const p of db.products) {
        registerUsage(p.imageUrl, 'Sản phẩm', p.id, p.name);
        for (const g of p.galleryImages ?? []) {
          registerUsage(g, 'Sản phẩm', p.id, p.name);
        }
      }
      for (const c of db.categories) {
        registerUsage(c.imageUrl, 'Danh mục', c.id, c.name);
        registerUsage(c.bannerUrl, 'Danh mục', c.id, c.name);
      }
      for (const b of db.brands) {
        registerUsage(b.logoUrl, 'Thương hiệu', b.id, b.name);
        registerUsage(b.bannerUrl, 'Thương hiệu', b.id, b.name);
      }
      for (const bn of db.banners) {
        registerUsage(bn.imageUrl, 'Banner', bn.id, bn.title);
        registerUsage(bn.mobileImageUrl, 'Banner', bn.id, bn.title);
      }
      for (const art of db.articles) {
        registerUsage(art.thumbnailUrl, 'Bài viết', art.id, art.title);
      }
      for (const vr of db.videoReviews) {
        registerUsage(vr.thumbnailUrl, 'Video', vr.id, vr.title);
      }
      for (const blk of db.contentBlocks) {
        registerUsage(blk.imageUrl, 'Nội dung', blk.id, blk.title);
      }
      registerUsage(db.settings.logoUrl, 'Cài đặt', 'settings', 'Logo cửa hàng');

      const mimeByExt: Record<string, string> = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
      };

      const items: MediaAssetItem[] = [];

      // 1. Uploaded images in UPLOADS_DIR
      try {
        const resolvedUploads = path.resolve(UPLOADS_DIR);
        const entries = await fs.readdir(resolvedUploads, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isFile()) continue;
          if (!/^img-\d+-[a-f0-9]+\.(png|jpg|webp|gif)$/.test(entry.name)) continue;
          const full = path.resolve(resolvedUploads, entry.name);
          if (!full.startsWith(resolvedUploads + path.sep)) continue;
          const stat = await fs.stat(full);
          const ext = path.extname(entry.name).toLowerCase();
          const url = `/api/admin/media/${entry.name}`;
          items.push({
            id: `upload-${entry.name}`,
            filename: entry.name,
            url,
            source: 'upload',
            sizeBytes: stat.size,
            mimeType: mimeByExt[ext] || 'image/png',
            updatedAt: stat.mtime.toISOString(),
            usedIn: usageByUrl.get(url) ?? [],
          });
        }
      } catch {
        // Bỏ qua nếu thư mục uploads chưa tồn tại
      }

      // 2. Built-in public assets
      const assetDirs = [
        { dir: path.resolve(process.cwd(), 'public/assets/images'), prefix: '/assets/images' },
        { dir: path.resolve(process.cwd(), 'public/assets/aistudio'), prefix: '/assets/aistudio' },
      ];
      for (const { dir, prefix } of assetDirs) {
        try {
          const entries = await fs.readdir(dir, { withFileTypes: true });
          for (const entry of entries) {
            if (!entry.isFile()) continue;
            const ext = path.extname(entry.name).toLowerCase();
            if (!mimeByExt[ext]) continue;
            const full = path.resolve(dir, entry.name);
            if (!full.startsWith(dir + path.sep)) continue;
            const stat = await fs.stat(full);
            const url = `${prefix}/${entry.name}`;
            items.push({
              id: `asset-${prefix}-${entry.name}`,
              filename: entry.name,
              url,
              source: 'asset',
              sizeBytes: stat.size,
              mimeType: mimeByExt[ext] || 'image/jpeg',
              updatedAt: stat.mtime.toISOString(),
              usedIn: usageByUrl.get(url) ?? [],
            });
          }
        } catch {
          // Bỏ qua nếu thư mục không tồn tại
        }
      }

      items.sort((a, b) => {
        if (a.source !== b.source) return a.source === 'upload' ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });

      res.json({ items });
    }
  );

  router.delete(
    '/media/:filename',
    requireAdminAuth,
    async (req: AdminAuthedRequest, res: Response) => {
      const actor = req.adminUser!;
      const canDeleteMedia =
        hasPermission(actor.effectivePermissions, 'content', 'delete') ||
        hasPermission(actor.effectivePermissions, 'products', 'edit') ||
        hasPermission(actor.effectivePermissions, 'banners', 'delete') ||
        hasPermission(actor.effectivePermissions, 'articles', 'delete') ||
        hasPermission(actor.effectivePermissions, 'video_reviews', 'delete') ||
        hasPermission(actor.effectivePermissions, 'settings', 'edit');

      if (!canDeleteMedia) {
        res.status(403).json({ error: 'Bạn không có quyền xóa tệp trong thư viện.' });
        return;
      }

      const filename = String(req.params.filename || '');
      const validImage = /^img-\d+-[a-f0-9]+\.(png|jpg|webp|gif)$/.test(filename);
      const validVideo = /^vid-\d+-[a-f0-9]+\.(mp4|webm|mov)$/.test(filename);
      if (!validImage && !validVideo) {
        res.status(400).json({ error: 'Tên tệp không hợp lệ.' });
        return;
      }

      const resolvedBase = path.resolve(UPLOADS_DIR);
      const resolvedFile = path.resolve(resolvedBase, filename);
      if (!resolvedFile.startsWith(resolvedBase + path.sep)) {
        res.status(400).json({ error: 'Đường dẫn tệp không hợp lệ.' });
        return;
      }

      try {
        await fs.unlink(resolvedFile);
        await mutateDb((db) => {
          appendActivityLog(db, {
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.roleId,
            action: 'DELETE_MEDIA',
            module: 'content',
            targetLabel: filename,
            detail: `Xóa ảnh tải lên "${filename}" khỏi thư viện media.`,
            severity: 'warning',
          });
        });
        res.json({ ok: true });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy tệp ảnh tải lên để xóa.' });
      }
    }
  );

  // ===========================================================================
  // ===========================================================================
  // 1. AUTHENTICATION & FIRST-RUN BOOTSTRAP
  // ===========================================================================

  router.get('/auth/status', async (req: Request, res: Response) => {
    await handleAuthStatus(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  router.post('/auth/setup', async (req: Request, res: Response) => {
    await handleAuthSetup(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  router.post('/auth/login', async (req: Request, res: Response) => {
    await handleAuthLogin(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  router.get('/auth/me', async (req: Request, res: Response) => {
    await handleAuthMe(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  router.post('/auth/logout', async (req: Request, res: Response) => {
    await handleAuthLogout(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  // ===========================================================================
  // 2. DASHBOARD OVERVIEW
  // ===========================================================================

  router.get(
    '/dashboard',
    requireAdminAuth,
    requirePermission('dashboard', 'view'),
    async (req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const range = typeof req.query.range === 'string' ? req.query.range : '30d';
      const from = typeof req.query.from === 'string' ? req.query.from : undefined;
      const to = typeof req.query.to === 'string' ? req.query.to : undefined;

      const summary = computeFinanceAndDashboard(db, range, from, to);
      const todaySummary = computeFinanceAndDashboard(db, 'today');

      const activeProducts = db.products.filter((p) => p.isPublished);
      const lowStockProducts = db.products.filter(
        (p) => p.stockQuantity > 0 && p.stockQuantity <= p.minStockThreshold
      );
      const outOfStockProducts = db.products.filter((p) => p.stockQuantity <= 0);

      const newCustomersInRange = db.customers.filter((c) => {
        const { startMs, endMs } = getTimeRangeBounds(range, from, to);
        const t = new Date(c.createdAt).getTime();
        return t >= startMs && t <= endMs;
      }).length;

      const topProducts = [...db.products]
        .sort((a, b) => b.salesCount - a.salesCount)
        .slice(0, 6)
        .map((p) => ({
          id: p.id,
          sku: p.sku,
          name: p.name,
          brand: p.brand,
          imageUrl: p.imageUrl,
          price: p.price,
          salesCount: p.salesCount,
          stockQuantity: p.stockQuantity,
          estimatedRevenue: p.price * p.salesCount,
        }));

      const categoryMap = new Map<string, { id: string; name: string; revenue: number; count: number }>();
      for (const cat of db.categories.filter((c) => c.level === 1)) {
        categoryMap.set(cat.id, { id: cat.id, name: cat.name, revenue: 0, count: 0 });
      }
      for (const p of db.products) {
        const entry = categoryMap.get(p.categoryId);
        if (entry) {
          entry.revenue += p.price * p.salesCount;
          entry.count += p.salesCount;
        }
      }
      const topCategories = Array.from(categoryMap.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 6);

      const brandMap = new Map<string, number>();
      for (const p of db.products) {
        brandMap.set(p.brand, (brandMap.get(p.brand) ?? 0) + p.price * p.salesCount);
      }
      const revenueByBrand = Array.from(brandMap.entries())
        .map(([brand, revenue]) => ({ brand, revenue }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 8);

      // Chuỗi biểu đồ doanh thu & đơn hàng theo ngày (7 điểm gần nhất)
      const chartSeries = Array.from({ length: 7 }).map((_, idx) => {
        const dayOffset = 6 - idx;
        const d = new Date(Date.now() - dayOffset * 86400_000);
        const dateKey = d.toISOString().slice(0, 10);
        const dayOrders = db.orders.filter(
          (o) => o.createdAt.slice(0, 10) === dateKey && o.orderStatus !== 'cancelled'
        );
        return {
          label: `${d.getDate()}/${d.getMonth() + 1}`,
          dateKey,
          orderedRevenue: dayOrders.reduce((s, o) => s + o.total, 0),
          paidRevenue: dayOrders
            .filter((o) => o.paymentStatus === 'paid')
            .reduce((s, o) => s + o.total, 0),
          orderCount: dayOrders.length,
        };
      });

      const avgOrderValue =
        summary.ordersCount > 0 ? Math.round(summary.orderedRevenue / summary.ordersCount) : 0;

      const productsNeedingUpdate = db.products
        .map((p) => {
          const reasons: string[] = [];
          if (!p.imageUrl?.trim()) reasons.push('Thiếu ảnh đại diện');
          if (p.price <= 0) reasons.push('Giá bán chưa hợp lệ');
          if (p.costPrice === null || p.costPrice === undefined) reasons.push('Chưa nhập giá vốn');
          if (!p.description?.trim()) reasons.push('Chưa có mô tả chi tiết');
          if (!p.categoryId && (!p.categoryIds || p.categoryIds.length === 0)) {
            reasons.push('Chưa gắn danh mục');
          }
          return {
            id: p.id,
            sku: p.sku,
            name: p.name,
            imageUrl: p.imageUrl,
            reasons,
          };
        })
        .filter((item) => item.reasons.length > 0);

      const nowMs = Date.now();
      const pendingContent = [
        ...db.articles
          .filter(
            (a) =>
              !a.isPublished ||
              (a.scheduledAt && new Date(a.scheduledAt).getTime() > nowMs)
          )
          .map((a) => ({
            id: a.id,
            type: 'article' as const,
            title: a.title,
            statusLabel:
              a.isPublished && a.scheduledAt ? `Hẹn đăng ${a.scheduledAt.slice(0, 10)}` : 'Bản nháp',
            updatedAt: a.updatedAt,
          })),
        ...db.products
          .filter((p) => !p.isPublished)
          .map((p) => ({
            id: p.id,
            type: 'product' as const,
            title: `${p.name} (${p.sku})`,
            statusLabel: 'Sản phẩm đang ẩn',
            updatedAt: p.updatedAt,
          })),
        ...db.banners
          .filter((b) => !b.isVisible)
          .map((b) => ({
            id: b.id,
            type: 'banner' as const,
            title: b.title,
            statusLabel: 'Banner đang tắt',
            updatedAt: b.updatedAt,
          })),
      ].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

      res.json({
        summary,
        todayRevenue: todaySummary.orderedRevenue,
        activeProductsCount: activeProducts.length,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        totalCustomers: db.customers.length,
        newCustomersInRange,
        avgOrderValue,
        conversionRatePercent: db.analyticsConfig.ga4Connected ? 2.4 : null,
        topProducts,
        topCategories,
        revenueByBrand,
        chartSeries,
        lowStockAlerts: [...outOfStockProducts, ...lowStockProducts].slice(0, 8).map((p) => ({
          id: p.id,
          sku: p.sku,
          name: p.name,
          imageUrl: p.imageUrl,
          stockQuantity: p.stockQuantity,
          minStockThreshold: p.minStockThreshold,
        })),
        productsNeedingUpdateCount: productsNeedingUpdate.length,
        productsNeedingUpdate: productsNeedingUpdate.slice(0, 8),
        pendingContentCount: pendingContent.length,
        pendingContent: pendingContent.slice(0, 8),
      });
    }
  );

  // ===========================================================================
  // 3. PRODUCTS & IMPORT / EXPORT
  // ===========================================================================

  router.get(
    '/products',
    requireAdminAuth,
    requirePermission('products', 'view'),
    async (req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const qs = getQueryParams(req as unknown as ApiRequest);
      const result = paginateList(db.products, qs.get('page'), qs.get('limit'));
      res.json(result);
    }
  );

  router.post(
    '/products',
    requireAdminAuth,
    requirePermission('products', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminProduct> & { merchandisingZoneIds?: string[] };
      if (!body.name?.trim() || !body.sku?.trim() || typeof body.price !== 'number' || body.price < 0) {
        res.status(400).json({ error: 'Tên sản phẩm, SKU và giá bán hợp lệ là bắt buộc.' });
        return;
      }
      if (
        !isSafeMediaOrLinkUrl(body.imageUrl) ||
        !isSafeMediaOrLinkUrl(body.videoUrl) ||
        (Array.isArray(body.galleryImages) &&
          body.galleryImages.some((u) => !isSafeMediaOrLinkUrl(u)))
      ) {
        res.status(400).json({ error: 'Đường dẫn ảnh hoặc video không hợp lệ.' });
        return;
      }

      try {
        const created = await mutateDb((db) => {
          const dup = db.products.find(
            (p) => p.sku.toLowerCase() === body.sku!.trim().toLowerCase()
          );
          if (dup) throw new Error('DUPLICATE_SKU');

          const now = new Date().toISOString();
          const slug = body.slug?.trim() || toSlug(body.name!);
          const resolvedCats = resolveProductCategoryAssignments(db, {
            categoryId: body.categoryId,
            primaryCategoryId: body.primaryCategoryId,
            categoryIds: body.categoryIds,
            subCategory: body.subCategory,
            subCategories: body.subCategories,
          });
          const resolvedBrands = normalizeProductBrands(body.brand, body.brands);
          const newProduct: AdminProduct = {
            id: `prod-${Date.now()}`,
            slug,
            sku: body.sku!.trim().toUpperCase(),
            barcode: body.barcode?.trim() || `89360${Date.now().toString().slice(-7)}`,
            name: body.name!.trim(),
            brand: resolvedBrands.brand,
            brands: resolvedBrands.brands,
            categoryId: resolvedCats.categoryId,
            primaryCategoryId: resolvedCats.primaryCategoryId,
            categoryIds: resolvedCats.categoryIds,
            subCategory: resolvedCats.subCategory,
            subCategories: resolvedCats.subCategories,
            powerSource: body.powerSource || 'pin',
            costPrice: typeof body.costPrice === 'number' ? body.costPrice : null,
            price: body.price!,
            originalPrice: body.originalPrice,
            promoPrice: body.promoPrice,
            discountPercent: body.discountPercent,
            stockQuantity: typeof body.stockQuantity === 'number' ? Math.max(0, body.stockQuantity) : 0,
            minStockThreshold: typeof body.minStockThreshold === 'number' ? Math.max(0, body.minStockThreshold) : 5,
            isPublished: body.isPublished ?? true,
            imageUrl: body.imageUrl,
            galleryImages: Array.isArray(body.galleryImages) ? body.galleryImages : [],
            videoUrl: body.videoUrl,
            shortSummary: body.shortSummary?.trim() || body.name!.trim(),
            description: body.description?.trim() || '',
            specs: Array.isArray(body.specs) ? body.specs : [],
            origin: body.origin?.trim() || 'Chính hãng',
            warrantyMonths: typeof body.warrantyMonths === 'number' ? body.warrantyMonths : 12,
            weightKg: typeof body.weightKg === 'number' ? body.weightKg : 1.5,
            dimensionsCm: body.dimensionsCm?.trim() || '30 x 20 x 10 cm',
            relatedProductIds: Array.isArray(body.relatedProductIds) ? body.relatedProductIds : [],
            suggestedProductIds: Array.isArray(body.suggestedProductIds) ? body.suggestedProductIds : [],
            relatedArticleIds: Array.isArray(body.relatedArticleIds) ? body.relatedArticleIds : [],
            salesCount: 0,
            rating: 5,
            reviewCount: 0,
            variants:
              Array.isArray(body.variants) && body.variants.length > 0
                ? body.variants
                : [
                    {
                      id: `var-${Date.now()}`,
                      label: 'Phiên bản tiêu chuẩn',
                      sku: body.sku!.trim().toUpperCase(),
                      costPrice: typeof body.costPrice === 'number' ? body.costPrice : null,
                      price: body.price!,
                      originalPrice: body.originalPrice,
                      stockQuantity: typeof body.stockQuantity === 'number' ? Math.max(0, body.stockQuantity) : 0,
                      inStock: (body.stockQuantity ?? 0) > 0,
                    },
                  ],
            seo: body.seo ?? {
              seoTitle: `${body.name!.trim()} | GPA Tools`,
              metaDescription: body.shortSummary?.trim() || body.name!.trim(),
              slug,
              canonicalUrl: `/${resolvedCats.categoryId}/${toSlug(resolvedCats.subCategory)}/${slug}`,
              metaRobots: 'index,follow',
              focusKeywords: [body.name!.trim()],
              ogTitle: body.name!.trim(),
              ogDescription: body.shortSummary?.trim() || body.name!.trim(),
              ogImage: body.imageUrl ?? '',
              imageAlt: body.name!.trim(),
              schemaType: 'Product',
            },
            createdAt: now,
            updatedAt: now,
            isDemoData: false,
          };

          db.products.unshift(newProduct);
          if (Array.isArray(body.merchandisingZoneIds)) {
            syncProductZones(db, newProduct.id, body.merchandisingZoneIds);
          }
          const promoZone = (db.merchandisingZones ?? []).find((z) => z.key === 'home-promo');
          const hasPromoPrice =
            typeof newProduct.promoPrice === 'number' &&
            newProduct.promoPrice > 0 &&
            newProduct.promoPrice < (newProduct.originalPrice ?? newProduct.price);
          if (hasPromoPrice || newProduct.flashSaleActive) {
            activateProductFlashSale(newProduct, {
              flashSalePrice: hasPromoPrice ? newProduct.promoPrice : undefined,
              resetWindow: true,
              syncPromoZone: promoZone,
            });
          }
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'CREATE_PRODUCT',
            module: 'products',
            targetId: newProduct.id,
            targetLabel: newProduct.sku,
            detail: `Tạo sản phẩm mới "${newProduct.name}" (${newProduct.sku}).`,
          });
          return newProduct;
        });
        res.status(201).json({ item: created });
      } catch (err) {
        if (err instanceof Error && err.message === 'DUPLICATE_SKU') {
          res.status(409).json({ error: 'Mã SKU đã tồn tại trong hệ thống.' });
          return;
        }
        res.status(500).json({ error: 'Không thể tạo sản phẩm mới.' });
      }
    }
  );

  router.put(
    '/products/:id',
    requireAdminAuth,
    requirePermission('products', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { id } = req.params;
      const body = (req.body || {}) as Partial<AdminProduct> & { merchandisingZoneIds?: string[] };
      if (
        !isSafeMediaOrLinkUrl(body.imageUrl) ||
        !isSafeMediaOrLinkUrl(body.videoUrl) ||
        (Array.isArray(body.galleryImages) &&
          body.galleryImages.some((u) => !isSafeMediaOrLinkUrl(u)))
      ) {
        res.status(400).json({ error: 'Đường dẫn ảnh hoặc video không hợp lệ.' });
        return;
      }

      try {
        const updated = await mutateDb((db) => {
          const idx = db.products.findIndex((p) => p.id === id);
          if (idx === -1) throw new Error('NOT_FOUND');

          const prev = db.products[idx];
          const nextSku = (body.sku ?? prev.sku).trim().toUpperCase();
          const skuConflict = db.products.find(
            (p) => p.id !== id && p.sku.toLowerCase() === nextSku.toLowerCase()
          );
          if (skuConflict) throw new Error('DUPLICATE_SKU');

          const priceChanged = typeof body.price === 'number' && body.price !== prev.price;
          const hasCategoryPatch =
            Array.isArray(body.categoryIds) ||
            body.categoryId !== undefined ||
            body.primaryCategoryId !== undefined ||
            body.subCategory !== undefined ||
            Array.isArray(body.subCategories);
          const resolvedCats = hasCategoryPatch
            ? resolveProductCategoryAssignments(
                db,
                {
                  categoryId: body.categoryId,
                  primaryCategoryId: body.primaryCategoryId,
                  categoryIds: body.categoryIds,
                  subCategory: body.subCategory,
                  subCategories: body.subCategories,
                },
                prev
              )
            : {
                categoryId: prev.categoryId,
                primaryCategoryId: prev.primaryCategoryId ?? prev.categoryId,
                categoryIds: prev.categoryIds && prev.categoryIds.length > 0 ? prev.categoryIds : [prev.categoryId],
                subCategory: prev.subCategory,
                subCategories: prev.subCategories ?? (prev.subCategory ? [prev.subCategory] : []),
              };
          const resolvedBrands = normalizeProductBrands(body.brand, body.brands, prev);
          const { merchandisingZoneIds: nextZoneIds, ...productFields } = body;
          const nextProduct: AdminProduct = {
            ...prev,
            ...productFields,
            brand: resolvedBrands.brand,
            brands: resolvedBrands.brands,
            categoryId: resolvedCats.categoryId,
            primaryCategoryId: resolvedCats.primaryCategoryId,
            categoryIds: resolvedCats.categoryIds,
            subCategory: resolvedCats.subCategory,
            subCategories: resolvedCats.subCategories,
            id: prev.id,
            sku: nextSku,
            updatedAt: new Date().toISOString(),
          };
          db.products[idx] = nextProduct;
          const promoZone = (db.merchandisingZones ?? []).find((z) => z.key === 'home-promo');
          const promoExplicitlyCleared =
            (body as { promoPrice?: number | null }).promoPrice === null ||
            body.promoPrice === 0;
          const hasPromoInput =
            typeof body.promoPrice === 'number' &&
            body.promoPrice > 0 &&
            body.promoPrice < (nextProduct.originalPrice ?? nextProduct.price);
          const promoChanged =
            typeof body.promoPrice === 'number' && body.promoPrice !== prev.promoPrice;

          if ((body.flashSaleActive === false || promoExplicitlyCleared) && prev.flashSaleActive) {
            deactivateProductFlashSaleAndRevert(nextProduct, promoZone);
          } else if (
            (hasPromoInput && (promoChanged || !nextProduct.flashSaleActive)) ||
            (body.flashSaleActive === true && !prev.flashSaleActive)
          ) {
            activateProductFlashSale(nextProduct, {
              flashSalePrice: hasPromoInput ? nextProduct.promoPrice : undefined,
              resetWindow: promoChanged || body.flashSaleActive === true,
              syncPromoZone: promoZone,
            });
          }

          if (Array.isArray(nextZoneIds)) {
            syncProductZones(db, nextProduct.id, nextZoneIds);
          }

          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: priceChanged ? 'UPDATE_PRODUCT_PRICE' : 'UPDATE_PRODUCT',
            module: 'products',
            targetId: nextProduct.id,
            targetLabel: nextProduct.sku,
            detail: priceChanged
              ? `Cập nhật giá "${nextProduct.name}" từ ${prev.price}đ thành ${nextProduct.price}đ.`
              : `Cập nhật thông tin sản phẩm "${nextProduct.name}".`,
            severity: priceChanged ? 'warning' : 'info',
          });

          return nextProduct;
        });
        res.json({ item: updated });
      } catch (err) {
        if (err instanceof Error && err.message === 'NOT_FOUND') {
          res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
          return;
        }
        if (err instanceof Error && err.message === 'DUPLICATE_SKU') {
          res.status(409).json({ error: 'Mã SKU trùng với sản phẩm khác.' });
          return;
        }
        res.status(500).json({ error: 'Không thể cập nhật sản phẩm.' });
      }
    }
  );

  router.post(
    '/products/:id/duplicate',
    requireAdminAuth,
    requirePermission('products', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      try {
        const cloned = await mutateDb((db) => {
          const source = db.products.find((p) => p.id === req.params.id);
          if (!source) throw new Error('NOT_FOUND');
          const suffix = Date.now().toString().slice(-4);
          const now = new Date().toISOString();
          const copy: AdminProduct = {
            ...source,
            id: `prod-${Date.now()}`,
            sku: `${source.sku}-COPY-${suffix}`,
            slug: `${source.slug}-copy-${suffix}`,
            name: `${source.name} (Bản sao)`,
            isPublished: false,
            salesCount: 0,
            variants: source.variants.map((v, i) => ({
              ...v,
              id: `var-${Date.now()}-${i}`,
              sku: `${v.sku}-COPY-${suffix}`,
            })),
            createdAt: now,
            updatedAt: now,
          };
          db.products.unshift(copy);
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DUPLICATE_PRODUCT',
            module: 'products',
            targetId: copy.id,
            targetLabel: copy.sku,
            detail: `Nhân bản sản phẩm từ ${source.sku} sang ${copy.sku}.`,
          });
          return copy;
        });
        res.status(201).json({ item: cloned });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy sản phẩm nguồn để nhân bản.' });
      }
    }
  );

  router.post(
    '/products/bulk-status',
    requireAdminAuth,
    requirePermission('products', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { ids, isPublished } = (req.body || {}) as {
        ids?: string[];
        isPublished?: boolean;
      };
      if (!Array.isArray(ids) || ids.length === 0 || typeof isPublished !== 'boolean') {
        res.status(400).json({ error: 'Danh sách sản phẩm và trạng thái hiển thị không hợp lệ.' });
        return;
      }
      const count = await mutateDb((db) => {
        let updatedCount = 0;
        const now = new Date().toISOString();
        for (const p of db.products) {
          if (ids.includes(p.id)) {
            p.isPublished = isPublished;
            p.updatedAt = now;
            updatedCount += 1;
          }
        }
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'BULK_TOGGLE_PRODUCTS',
          module: 'products',
          detail: `${isPublished ? 'Hiển thị' : 'Ẩn'} hàng loạt ${updatedCount} sản phẩm.`,
        });
        return updatedCount;
      });
      res.json({ updatedCount: count });
    }
  );

  router.post(
    '/products/bulk-update',
    requireAdminAuth,
    requirePermission('products', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as {
        ids?: string[];
        isPublished?: boolean;
        brand?: string;
        categoryIds?: string[];
        categoryMode?: 'merge' | 'replace';
        addZoneIds?: string[];
        removeZoneIds?: string[];
      };
      if (!Array.isArray(body.ids) || body.ids.length === 0) {
        res.status(400).json({ error: 'Vui lòng chọn ít nhất một sản phẩm để cập nhật.' });
        return;
      }

      const updatedCount = await mutateDb((db) => {
        const targetIdSet = new Set(body.ids!);
        const now = new Date().toISOString();
        let count = 0;

        for (const p of db.products) {
          if (!targetIdSet.has(p.id)) continue;
          if (typeof body.isPublished === 'boolean') {
            p.isPublished = body.isPublished;
          }
          if (body.brand && body.brand.trim()) {
            const nextBrand = body.brand.trim();
            p.brand = nextBrand;
            p.brands = Array.from(new Set([nextBrand, ...(p.brands ?? [])]));
          }
          if (Array.isArray(body.categoryIds) && body.categoryIds.length > 0) {
            const nextIds =
              body.categoryMode === 'replace'
                ? body.categoryIds
                : Array.from(new Set([...(p.categoryIds ?? []), ...body.categoryIds]));
            const resolvedCats = resolveProductCategoryAssignments(
              db,
              {
                categoryId: p.categoryId,
                primaryCategoryId:
                  body.categoryMode === 'replace' ? nextIds[0] : p.primaryCategoryId ?? nextIds[0],
                categoryIds: nextIds,
              },
              p
            );
            p.categoryId = resolvedCats.categoryId;
            p.primaryCategoryId = resolvedCats.primaryCategoryId;
            p.categoryIds = resolvedCats.categoryIds;
            p.subCategory = resolvedCats.subCategory;
            p.subCategories = resolvedCats.subCategories;
          }
          p.updatedAt = now;
          count += 1;
        }

        if (Array.isArray(body.addZoneIds) && body.addZoneIds.length > 0) {
          for (const zone of db.merchandisingZones ?? []) {
            if (!body.addZoneIds.includes(zone.id)) continue;
            for (const pid of targetIdSet) {
              if (!zone.items.some((item) => item.productId === pid)) {
                zone.items.push({
                  productId: pid,
                  sortOrder: zone.items.length + 1,
                  isEnabled: true,
                });
              }
            }
          }
        }

        if (Array.isArray(body.removeZoneIds) && body.removeZoneIds.length > 0) {
          for (const zone of db.merchandisingZones ?? []) {
            if (!body.removeZoneIds.includes(zone.id)) continue;
            zone.items = zone.items.filter((item) => !targetIdSet.has(item.productId));
          }
        }

        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'BULK_UPDATE_PRODUCTS',
          module: 'products',
          detail: `Chỉnh sửa hàng loạt ${count} sản phẩm.`,
        });
        return count;
      });

      res.json({ updatedCount });
    }
  );

  router.delete(
    '/products/:id',
    requireAdminAuth,
    requirePermission('products', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      try {
        await mutateDb((db) => {
          const idx = db.products.findIndex((p) => p.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const [removed] = db.products.splice(idx, 1);
          for (const zone of db.merchandisingZones ?? []) {
            zone.items = zone.items.filter((item) => item.productId !== removed.id);
          }
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DELETE_PRODUCT',
            module: 'products',
            targetId: removed.id,
            targetLabel: removed.sku,
            detail: `Xóa sản phẩm "${removed.name}" (${removed.sku}).`,
            severity: 'warning',
          });
        });
        res.json({ ok: true });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy sản phẩm để xóa.' });
      }
    }
  );

  router.post(
    '/products/import',
    requireAdminAuth,
    requirePermission('products', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { rows, updateExistingBySku, confirmedOverwrite } = (req.body || {}) as {
        rows?: {
          sku?: string;
          name?: string;
          brand?: string;
          categoryId?: string;
          categoryIds?: string[];
          subCategory?: string;
          subCategories?: string[];
          price?: number;
          costPrice?: number | null;
          stockQuantity?: number;
        }[];
        updateExistingBySku?: boolean;
        confirmedOverwrite?: boolean;
      };

      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({ error: 'Không có dòng dữ liệu hợp lệ để nhập.' });
        return;
      }

      if (updateExistingBySku && !confirmedOverwrite) {
        res.status(400).json({
          error: 'Vui lòng xác nhận cho phép ghi đè dữ liệu theo SKU trước khi thực hiện.',
        });
        return;
      }

      const report = await mutateDb((db) => {
        let createdCount = 0;
        let updatedCount = 0;
        const errors: { rowIndex: number; sku: string; reason: string }[] = [];
        const seenInFile = new Set<string>();
        const now = new Date().toISOString();

        rows.forEach((row, index) => {
          const sku = (row.sku ?? '').trim().toUpperCase();
          const name = (row.name ?? '').trim();
          const price = Number(row.price);

          if (!sku || !name || Number.isNaN(price) || price < 0) {
            errors.push({
              rowIndex: index + 1,
              sku: sku || '(Trống)',
              reason: 'Thiếu SKU, tên sản phẩm hoặc giá bán không hợp lệ',
            });
            return;
          }

          if (seenInFile.has(sku)) {
            errors.push({
              rowIndex: index + 1,
              sku,
              reason: 'Trùng mã SKU ngay trong tệp tải lên',
            });
            return;
          }
          seenInFile.add(sku);

          const existing = db.products.find((p) => p.sku.toUpperCase() === sku);
          if (existing) {
            if (!updateExistingBySku) {
              errors.push({
                rowIndex: index + 1,
                sku,
                reason: 'SKU đã tồn tại (chưa bật chế độ cập nhật ghi đè)',
              });
              return;
            }
            if (!hasPermission(req.adminUser!.effectivePermissions, 'products', 'edit')) {
              errors.push({
                rowIndex: index + 1,
                sku,
                reason: 'Tài khoản không có quyền chỉnh sửa sản phẩm đã tồn tại',
              });
              return;
            }
            existing.name = name;
            if (row.brand?.trim()) {
              const resolvedBrands = normalizeProductBrands(row.brand, undefined, existing);
              existing.brand = resolvedBrands.brand;
              existing.brands = resolvedBrands.brands;
            }
            const hasRowCats =
              (Array.isArray(row.categoryIds) && row.categoryIds.length > 0) ||
              Boolean(row.categoryId?.trim()) ||
              Boolean(row.subCategory?.trim());
            if (hasRowCats) {
              const resolvedCats = resolveProductCategoryAssignments(
                db,
                {
                  categoryId: row.categoryId,
                  categoryIds: row.categoryIds,
                  subCategory: row.subCategory,
                  subCategories: row.subCategories,
                },
                existing
              );
              existing.categoryId = resolvedCats.categoryId;
              existing.primaryCategoryId = resolvedCats.primaryCategoryId;
              existing.categoryIds = resolvedCats.categoryIds;
              existing.subCategory = resolvedCats.subCategory;
              existing.subCategories = resolvedCats.subCategories;
            }
            existing.price = price;
            if (row.costPrice !== undefined && row.costPrice !== null && !Number.isNaN(Number(row.costPrice))) {
              existing.costPrice = Number(row.costPrice);
            }
            if (row.stockQuantity !== undefined && !Number.isNaN(Number(row.stockQuantity))) {
              existing.stockQuantity = Math.max(0, Number(row.stockQuantity));
            }
            existing.updatedAt = now;
            updatedCount += 1;
          } else {
            const slug = toSlug(name);
            const stockQty =
              row.stockQuantity !== undefined && !Number.isNaN(Number(row.stockQuantity))
                ? Math.max(0, Number(row.stockQuantity))
                : 10;
            const cost =
              row.costPrice !== undefined && row.costPrice !== null && !Number.isNaN(Number(row.costPrice))
                ? Number(row.costPrice)
                : null;
            const resolvedCats = resolveProductCategoryAssignments(db, {
              categoryId: row.categoryId,
              categoryIds: row.categoryIds,
              subCategory: row.subCategory,
              subCategories: row.subCategories,
            });
            const resolvedBrands = normalizeProductBrands(row.brand);
            db.products.unshift({
              id: `prod-imp-${Date.now()}-${index}`,
              slug,
              sku,
              barcode: `89360${Date.now().toString().slice(-6)}${index}`,
              name,
              brand: resolvedBrands.brand,
              brands: resolvedBrands.brands,
              categoryId: resolvedCats.categoryId,
              primaryCategoryId: resolvedCats.primaryCategoryId,
              categoryIds: resolvedCats.categoryIds,
              subCategory: resolvedCats.subCategory,
              subCategories: resolvedCats.subCategories,
              powerSource: resolvedCats.categoryId === 'dung-cu-dung-pin' ? 'pin' : resolvedCats.categoryId === 'dung-cu-dung-dien' ? 'dien' : resolvedCats.categoryId === 'dung-cu-khi-nen' ? 'khinen' : 'thucong',
              costPrice: cost,
              price,
              stockQuantity: stockQty,
              minStockThreshold: 5,
              isPublished: true,
              galleryImages: [],
              shortSummary: name,
              description: name,
              specs: [],
              origin: 'Chính hãng',
              warrantyMonths: 12,
              weightKg: 1.5,
              dimensionsCm: '30 x 20 x 10 cm',
              relatedProductIds: [],
              suggestedProductIds: [],
              salesCount: 0,
              rating: 5,
              reviewCount: 0,
              variants: [
                {
                  id: `var-imp-${Date.now()}-${index}`,
                  label: 'Phiên bản tiêu chuẩn',
                  sku,
                  costPrice: cost,
                  price,
                  stockQuantity: stockQty,
                  inStock: stockQty > 0,
                },
              ],
              seo: {
                seoTitle: `${name} | GPA Tools`,
                metaDescription: name,
                slug,
                canonicalUrl: `/${resolvedCats.categoryId}/${slug}`,
                metaRobots: 'index,follow',
                focusKeywords: [name],
                ogTitle: name,
                ogDescription: name,
                ogImage: '',
                imageAlt: name,
                schemaType: 'Product',
              },
              createdAt: now,
              updatedAt: now,
            });
            createdCount += 1;
          }
        });

        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'IMPORT_PRODUCTS',
          module: 'products',
          detail: `Import hàng loạt: tạo mới ${createdCount}, cập nhật ${updatedCount}, lỗi ${errors.length}.`,
          severity: updatedCount > 0 ? 'warning' : 'info',
        });

        return { createdCount, updatedCount, failedCount: errors.length, errors };
      });

      res.json(report);
    }
  );

  // ===========================================================================
  // 4. CATEGORIES & BRANDS
  // ===========================================================================

  router.get(
    '/categories',
    requireAdminAuth,
    requirePermission('categories', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({ items: db.categories });
    }
  );

  router.post(
    '/categories',
    requireAdminAuth,
    requirePermission('categories', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminCategory>;
      if (!body.name?.trim()) {
        res.status(400).json({ error: 'Tên danh mục là bắt buộc.' });
        return;
      }
      if (!isSafeMediaOrLinkUrl(body.imageUrl) || !isSafeMediaOrLinkUrl(body.bannerUrl)) {
        res.status(400).json({ error: 'Đường dẫn ảnh hoặc banner danh mục không hợp lệ.' });
        return;
      }
      const created = await mutateDb((db) => {
        const slug = body.slug?.trim() || toSlug(body.name!);
        const parent = body.parentId ? db.categories.find((c) => c.id === body.parentId) : null;
        const item: AdminCategory = {
          id: `cat-${Date.now()}`,
          name: body.name!.trim(),
          slug,
          parentId: parent ? parent.id : null,
          level: parent ? parent.level + 1 : 1,
          sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : db.categories.length + 1,
          imageUrl: isSafeMediaOrLinkUrl(body.imageUrl) ? body.imageUrl : undefined,
          bannerUrl: isSafeMediaOrLinkUrl(body.bannerUrl) ? body.bannerUrl : undefined,
          description: body.description?.trim() || '',
          attributeFilters: Array.isArray(body.attributeFilters) ? body.attributeFilters : [],
          isVisible: body.isVisible ?? true,
          seo: body.seo ?? {
            seoTitle: `${body.name!.trim()} | GPA Tools`,
            metaDescription: body.description?.trim() || body.name!.trim(),
            slug,
            canonicalUrl: `/${slug}`,
            metaRobots: 'index,follow',
            focusKeywords: [body.name!.trim()],
            ogTitle: body.name!.trim(),
            ogDescription: body.description?.trim() || '',
            ogImage: '',
            imageAlt: body.name!.trim(),
            schemaType: 'CollectionPage',
          },
          updatedAt: new Date().toISOString(),
        };
        db.categories.push(item);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'CREATE_CATEGORY',
          module: 'categories',
          targetId: item.id,
          targetLabel: item.name,
          detail: `Thêm danh mục "${item.name}" (cấp ${item.level}).`,
        });
        return item;
      });
      res.status(201).json({ item: created });
    }
  );

  router.patch(
    '/categories/reorder',
    requireAdminAuth,
    requirePermission('categories', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { orderedIds } = (req.body || {}) as { orderedIds?: string[] };
      if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
        res.status(400).json({ error: 'Danh sách sắp xếp danh mục không hợp lệ.' });
        return;
      }
      const items = await mutateDb((db) => {
        const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]));
        for (const c of db.categories) {
          const nextOrder = orderMap.get(c.id);
          if (nextOrder !== undefined) {
            c.sortOrder = nextOrder;
            c.updatedAt = new Date().toISOString();
          }
        }
        db.categories.sort((a, b) => a.sortOrder - b.sortOrder);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'REORDER_CATEGORIES',
          module: 'categories',
          detail: `Sắp xếp lại thứ tự ${orderedIds.length} danh mục.`,
        });
        return db.categories;
      });
      res.json({ items });
    }
  );

  router.put(
    '/categories/:id',
    requireAdminAuth,
    requirePermission('categories', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminCategory>;
      if (!isSafeMediaOrLinkUrl(body.imageUrl) || !isSafeMediaOrLinkUrl(body.bannerUrl)) {
        res.status(400).json({ error: 'Đường dẫn ảnh danh mục không hợp lệ.' });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const idx = db.categories.findIndex((c) => c.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const prevCat = db.categories[idx];
          const nextParentId =
            body.parentId !== undefined ? body.parentId || null : prevCat.parentId;
          if (nextParentId === prevCat.id) {
            throw new Error('CIRCULAR_PARENT');
          }
          // Check cycle
          if (nextParentId) {
            let cursor = db.categories.find((c) => c.id === nextParentId);
            const seen = new Set<string>([prevCat.id]);
            while (cursor) {
              if (seen.has(cursor.id)) throw new Error('CIRCULAR_PARENT');
              seen.add(cursor.id);
              cursor = cursor.parentId
                ? db.categories.find((c) => c.id === cursor!.parentId)
                : undefined;
            }
          }
          const parent = nextParentId
            ? db.categories.find((c) => c.id === nextParentId)
            : null;
          const next: AdminCategory = {
            ...prevCat,
            ...body,
            parentId: nextParentId,
            level: parent ? parent.level + 1 : 1,
            id: prevCat.id,
            updatedAt: new Date().toISOString(),
          };
          db.categories[idx] = next;

          // Recompute descendant levels cleanly so unlimited nesting always stays accurate
          const updateChildLevels = (parentId: string, parentLevel: number, visited: Set<string>) => {
            for (const c of db.categories) {
              if (c.parentId === parentId && !visited.has(c.id)) {
                visited.add(c.id);
                c.level = parentLevel + 1;
                updateChildLevels(c.id, c.level, visited);
              }
            }
          };
          updateChildLevels(next.id, next.level, new Set([next.id]));

          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_CATEGORY',
            module: 'categories',
            targetId: next.id,
            targetLabel: next.name,
            detail: `Cập nhật danh mục "${next.name}".`,
          });
          return next;
        });
        res.json({ item: updated });
      } catch (err) {
        if (err instanceof Error && err.message === 'CIRCULAR_PARENT') {
          res.status(400).json({ error: 'Không thể chọn danh mục con làm danh mục cha.' });
          return;
        }
        res.status(404).json({ error: 'Không tìm thấy danh mục.' });
      }
    }
  );

  router.delete(
    '/categories/:id',
    requireAdminAuth,
    requirePermission('categories', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      try {
        await mutateDb((db) => {
          const idx = db.categories.findIndex((c) => c.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const [removed] = db.categories.splice(idx, 1);
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DELETE_CATEGORY',
            module: 'categories',
            targetId: removed.id,
            targetLabel: removed.name,
            detail: `Xóa danh mục "${removed.name}".`,
            severity: 'warning',
          });
        });
        res.json({ ok: true });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy danh mục.' });
      }
    }
  );

  router.get(
    '/brands',
    requireAdminAuth,
    requirePermission('brands', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({ items: db.brands });
    }
  );

  router.post(
    '/brands',
    requireAdminAuth,
    requirePermission('brands', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminBrand>;
      if (!body.name?.trim()) {
        res.status(400).json({ error: 'Tên thương hiệu là bắt buộc.' });
        return;
      }
      if (!isSafeMediaOrLinkUrl(body.logoUrl) || !isSafeMediaOrLinkUrl(body.bannerUrl)) {
        res.status(400).json({ error: 'Đường dẫn logo hoặc banner thương hiệu không hợp lệ.' });
        return;
      }
      const created = await mutateDb((db) => {
        const slug = body.slug?.trim() || toSlug(body.name!);
        const item: AdminBrand = {
          id: `brand-${Date.now()}`,
          name: body.name!.trim(),
          slug,
          manufacturer: body.manufacturer?.trim() || body.name!.trim(),
          origin: body.origin?.trim() || 'Chính hãng',
          collections: Array.isArray(body.collections) ? body.collections : [],
          productGroups: Array.isArray(body.productGroups) ? body.productGroups : [],
          description: body.description?.trim() || '',
          logoUrl: isSafeMediaOrLinkUrl(body.logoUrl) ? body.logoUrl : undefined,
          bannerUrl: isSafeMediaOrLinkUrl(body.bannerUrl) ? body.bannerUrl : undefined,
          recommendedProductIds: Array.isArray(body.recommendedProductIds)
            ? body.recommendedProductIds
            : [],
          isFeatured: body.isFeatured ?? false,
          sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : db.brands.length + 1,
          seo: body.seo ?? {
            seoTitle: `${body.name!.trim()} | GPA Tools`,
            metaDescription: body.description?.trim() || '',
            slug,
            canonicalUrl: `/mua-sam-theo-thuong-hieu/${slug}`,
            metaRobots: 'index,follow',
            focusKeywords: [body.name!.trim()],
            ogTitle: body.name!.trim(),
            ogDescription: body.description?.trim() || '',
            ogImage: '',
            imageAlt: body.name!.trim(),
            schemaType: 'CollectionPage',
          },
          updatedAt: new Date().toISOString(),
        };
        db.brands.push(item);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'CREATE_BRAND',
          module: 'brands',
          targetId: item.id,
          targetLabel: item.name,
          detail: `Thêm thương hiệu "${item.name}".`,
        });
        return item;
      });
      res.status(201).json({ item: created });
    }
  );

  router.put(
    '/brands/:id',
    requireAdminAuth,
    requirePermission('brands', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminBrand>;
      if (!isSafeMediaOrLinkUrl(body.logoUrl) || !isSafeMediaOrLinkUrl(body.bannerUrl)) {
        res.status(400).json({ error: 'Đường dẫn logo hoặc banner thương hiệu không hợp lệ.' });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const idx = db.brands.findIndex((b) => b.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const next: AdminBrand = {
            ...db.brands[idx],
            ...body,
            id: db.brands[idx].id,
            updatedAt: new Date().toISOString(),
          };
          db.brands[idx] = next;
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_BRAND',
            module: 'brands',
            targetId: next.id,
            targetLabel: next.name,
            detail: `Cập nhật thương hiệu "${next.name}".`,
          });
          return next;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy thương hiệu.' });
      }
    }
  );

  router.delete(
    '/brands/:id',
    requireAdminAuth,
    requirePermission('brands', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      try {
        await mutateDb((db) => {
          const idx = db.brands.findIndex((b) => b.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const [removed] = db.brands.splice(idx, 1);
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DELETE_BRAND',
            module: 'brands',
            targetId: removed.id,
            targetLabel: removed.name,
            detail: `Xóa thương hiệu "${removed.name}".`,
            severity: 'warning',
          });
        });
        res.json({ ok: true });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy thương hiệu.' });
      }
    }
  );

  // ===========================================================================
  // 5. ORDERS
  // ===========================================================================

  router.get(
    '/orders',
    requireAdminAuth,
    requirePermission('orders', 'view'),
    async (req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const qs = getQueryParams(req as unknown as ApiRequest);
      const result = paginateList(db.orders, qs.get('page'), qs.get('limit'));
      res.json(result);
    }
  );

  router.post(
    '/orders',
    requireAdminAuth,
    requirePermission('orders', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminOrder>;
      if (!body.customerName?.trim() || !body.customerPhone?.trim() || !Array.isArray(body.items) || body.items.length === 0) {
        res.status(400).json({ error: 'Thông tin khách hàng và ít nhất 1 sản phẩm là bắt buộc.' });
        return;
      }

      const created = await mutateDb((db) => {
        const now = new Date().toISOString();
        const subtotal = body.items!.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
        const discount = Number(body.discountAmount ?? 0);
        const shippingFee = Number(body.shippingFee ?? 0);
        const total = Math.max(0, subtotal - discount + shippingFee);
        const orderCode = `GPA-${Math.floor(100000 + Math.random() * 900000)}`;

        const newOrder: AdminOrder = {
          id: `ord-${Date.now()}`,
          orderCode,
          createdAt: now,
          updatedAt: now,
          customerId: body.customerId || `cust-${Date.now()}`,
          customerName: body.customerName!.trim(),
          customerPhone: body.customerPhone!.trim(),
          customerEmail: body.customerEmail?.trim(),
          shippingAddress: body.shippingAddress?.trim() || 'Nhận tại cửa hàng GPA',
          items: body.items!,
          couponCode: body.couponCode,
          discountAmount: discount,
          shippingFee,
          shippingCostByStore: Number(body.shippingCostByStore ?? 0),
          subtotal,
          total,
          paymentMethod: body.paymentMethod ?? 'cod',
          paymentStatus: body.paymentStatus ?? 'unpaid',
          orderStatus: body.orderStatus ?? 'new',
          deliveryStatus: 'Chờ xử lý',
          internalNote: body.internalNote?.trim() ?? '',
          assignedEmployeeId: req.adminUser!.id,
          history: [
            {
              id: `oh-${Date.now()}`,
              at: now,
              actorName: req.adminUser!.name,
              toStatus: body.orderStatus ?? 'new',
              note: 'Tạo đơn hàng từ hệ thống Admin',
            },
          ],
          isDemoData: true,
        };
        db.orders.unshift(newOrder);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'CREATE_ORDER',
          module: 'orders',
          targetId: newOrder.id,
          targetLabel: newOrder.orderCode,
          detail: `Tạo đơn hàng mới #${newOrder.orderCode}.`,
        });
        return newOrder;
      });
      res.status(201).json({ item: created });
    }
  );

  router.patch(
    '/orders/:id/status',
    requireAdminAuth,
    requirePermission('orders', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { orderStatus, paymentStatus, deliveryStatus, note } = (req.body || {}) as {
        orderStatus?: OrderStatus;
        paymentStatus?: AdminOrder['paymentStatus'];
        deliveryStatus?: string;
        note?: string;
      };

      if (
        (orderStatus === 'refunded' || paymentStatus === 'refunded') &&
        !hasPermission(req.adminUser!.effectivePermissions, 'orders', 'approve')
      ) {
        res.status(403).json({
          error: 'Chỉ vai trò có quyền Phê duyệt (approve) mới được xác nhận hoàn tiền đơn hàng.',
        });
        return;
      }

      try {
        const updated = await mutateDb((db) => {
          const order = db.orders.find((o) => o.id === req.params.id);
          if (!order) throw new Error('NOT_FOUND');
          const prevStatus = order.orderStatus;
          const now = new Date().toISOString();

          if (orderStatus) order.orderStatus = orderStatus;
          if (paymentStatus) order.paymentStatus = paymentStatus;
          if (typeof deliveryStatus === 'string') order.deliveryStatus = deliveryStatus;
          if (orderStatus === 'refunded') {
            order.refundAmount = order.total;
            order.paymentStatus = 'refunded';
          }
          order.updatedAt = now;
          order.history.unshift({
            id: `oh-${Date.now()}`,
            at: now,
            actorName: req.adminUser!.name,
            fromStatus: prevStatus,
            toStatus: order.orderStatus,
            note: note?.trim() || 'Cập nhật trạng thái xử lý đơn hàng',
          });

          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_ORDER_STATUS',
            module: 'orders',
            targetId: order.id,
            targetLabel: order.orderCode,
            detail: `Đơn #${order.orderCode}: ${prevStatus} → ${order.orderStatus} (TT: ${order.paymentStatus}).`,
            severity: order.orderStatus === 'refunded' || order.orderStatus === 'cancelled' ? 'warning' : 'info',
          });
          return order;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      }
    }
  );

  router.patch(
    '/orders/:id/note',
    requireAdminAuth,
    requirePermission('orders', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { internalNote } = (req.body || {}) as { internalNote?: string };
      try {
        const updated = await mutateDb((db) => {
          const order = db.orders.find((o) => o.id === req.params.id);
          if (!order) throw new Error('NOT_FOUND');
          order.internalNote = (internalNote ?? '').trim();
          order.updatedAt = new Date().toISOString();
          return order;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      }
    }
  );

  // ===========================================================================
  // 6. CUSTOMERS (PII PROTECTION)
  // ===========================================================================

  router.get(
    '/customers',
    requireAdminAuth,
    requirePermission('customers', 'view'),
    async (req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const canSeeFullPii =
        hasPermission(req.adminUser!.effectivePermissions, 'customers', 'edit') ||
        req.adminUser!.roleId === 'accountant';

      const items = db.customers.map((c) =>
        canSeeFullPii
          ? c
          : {
              ...c,
              phone: maskPhone(c.phone),
              email: c.email ? `***@${c.email.split('@')[1] ?? '***'}` : undefined,
            }
      );
      const qs = getQueryParams(req as unknown as ApiRequest);
      const result = paginateList(items, qs.get('page'), qs.get('limit'));
      res.json({ ...result, piiMasked: !canSeeFullPii });
    }
  );

  router.post(
    '/customers',
    requireAdminAuth,
    requirePermission('customers', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminCustomer>;
      if (!body.name?.trim() || !body.phone?.trim()) {
        res.status(400).json({ error: 'Họ tên và số điện thoại khách hàng là bắt buộc.' });
        return;
      }
      const created = await mutateDb((db) => {
        const item: AdminCustomer = {
          id: `cust-${Date.now()}`,
          name: body.name!.trim(),
          phone: body.phone!.trim(),
          email: body.email?.trim(),
          address: body.address?.trim() || '',
          group: body.group ?? 'retail',
          companyName: body.companyName?.trim(),
          taxCode: body.taxCode?.trim(),
          totalOrders: 0,
          totalSpent: 0,
          avgOrderValue: 0,
          loyaltyPoints: 0,
          careLogs: [],
          internalNote: body.internalNote?.trim() ?? '',
          createdAt: new Date().toISOString(),
          isDemoData: true,
        };
        db.customers.unshift(item);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'CREATE_CUSTOMER',
          module: 'customers',
          targetId: item.id,
          targetLabel: item.name,
          detail: `Thêm khách hàng "${item.name}".`,
        });
        return item;
      });
      res.status(201).json({ item: created });
    }
  );

  router.put(
    '/customers/:id',
    requireAdminAuth,
    requirePermission('customers', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminCustomer>;
      try {
        const updated = await mutateDb((db) => {
          const idx = db.customers.findIndex((c) => c.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const next = { ...db.customers[idx], ...body, id: db.customers[idx].id };
          db.customers[idx] = next;
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_CUSTOMER',
            module: 'customers',
            targetId: next.id,
            targetLabel: next.name,
            detail: `Cập nhật hồ sơ khách hàng "${next.name}".`,
          });
          return next;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy khách hàng.' });
      }
    }
  );

  router.post(
    '/customers/:id/care-log',
    requireAdminAuth,
    requirePermission('customers', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { channel, summary } = (req.body || {}) as {
        channel?: 'phone' | 'zalo' | 'email' | 'store';
        summary?: string;
      };
      if (!summary?.trim()) {
        res.status(400).json({ error: 'Vui lòng nhập nội dung chăm sóc khách hàng.' });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const customer = db.customers.find((c) => c.id === req.params.id);
          if (!customer) throw new Error('NOT_FOUND');
          customer.careLogs.unshift({
            id: `care-${Date.now()}`,
            at: new Date().toISOString(),
            staffName: req.adminUser!.name,
            channel: channel ?? 'phone',
            summary: summary.trim(),
          });
          return customer;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy khách hàng.' });
      }
    }
  );

  // ===========================================================================
  // 7. INVENTORY
  // ===========================================================================

  router.get(
    '/inventory',
    requireAdminAuth,
    requirePermission('inventory', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({
        products: db.products,
        slips: db.inventorySlips,
      });
    }
  );

  router.post(
    '/inventory/slips',
    requireAdminAuth,
    requirePermission('inventory', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { type, productId, quantity, unitCost, reason } = (req.body || {}) as {
        type?: InventoryMovementType;
        productId?: string;
        quantity?: number;
        unitCost?: number | null;
        reason?: string;
      };

      if (!type || !productId || typeof quantity !== 'number' || Number.isNaN(quantity)) {
        res.status(400).json({ error: 'Loại phiếu, sản phẩm và số lượng hợp lệ là bắt buộc.' });
        return;
      }
      if (!reason || reason.trim().length < 3) {
        res.status(400).json({ error: 'Bắt buộc ghi rõ lý do điều chỉnh / nhập xuất kho.' });
        return;
      }

      try {
        const result = await mutateDb((db) => {
          const product = db.products.find((p) => p.id === productId);
          if (!product) throw new Error('PRODUCT_NOT_FOUND');

          const previousStock = product.stockQuantity;
          let newStock = previousStock;
          let quantityChange = quantity;

          if (type === 'stock_in') {
            quantityChange = Math.abs(quantity);
            newStock = previousStock + quantityChange;
          } else if (type === 'stock_out') {
            quantityChange = -Math.abs(quantity);
            newStock = Math.max(0, previousStock + quantityChange);
          } else if (type === 'stocktake') {
            newStock = Math.max(0, quantity);
            quantityChange = newStock - previousStock;
          } else {
            newStock = Math.max(0, previousStock + quantity);
            quantityChange = newStock - previousStock;
          }

          product.stockQuantity = newStock;
          if (typeof unitCost === 'number' && unitCost >= 0 && type === 'stock_in') {
            product.costPrice = unitCost;
          }
          product.updatedAt = new Date().toISOString();

          const prefix =
            type === 'stock_in' ? 'PN' : type === 'stock_out' ? 'PX' : type === 'stocktake' ? 'KK' : 'DC';

          const slip = {
            id: `slip-${Date.now()}`,
            slipCode: `${prefix}-${Date.now().toString().slice(-6)}`,
            type,
            productId: product.id,
            productName: product.name,
            sku: product.sku,
            quantityChange,
            previousStock,
            newStock,
            unitCost: typeof unitCost === 'number' ? unitCost : product.costPrice,
            reason: reason.trim(),
            performedBy: req.adminUser!.name,
            performedAt: new Date().toISOString(),
            isDemoData: false,
          };

          db.inventorySlips.unshift(slip);
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: `INVENTORY_${type.toUpperCase()}`,
            module: 'inventory',
            targetId: product.id,
            targetLabel: product.sku,
            detail: `${slip.slipCode}: ${product.sku} tồn ${previousStock} → ${newStock} (${reason.trim()}).`,
            severity: type === 'adjustment' || type === 'stocktake' ? 'warning' : 'info',
          });

          return { slip, product };
        });

        res.status(201).json(result);
      } catch {
        res.status(404).json({ error: 'Không tìm thấy sản phẩm trong kho.' });
      }
    }
  );

  // ===========================================================================
  // 8. PROMOTIONS & REVIEWS
  // ===========================================================================

  router.get(
    '/promotions',
    requireAdminAuth,
    requirePermission('promotions', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({
        coupons: db.coupons,
        campaigns: db.campaigns,
        reviews: db.reviews,
      });
    }
  );

  router.post(
    '/promotions/coupons',
    requireAdminAuth,
    requirePermission('promotions', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as {
        code?: string;
        name?: string;
        discountType?: 'percent' | 'fixed';
        discountValue?: number;
        minOrderValue?: number;
        usageLimit?: number;
        scope?: 'all' | 'product' | 'category' | 'brand';
        targetIds?: string[];
        ticketImageUrl?: string;
        promoImageUrl?: string;
        startAt?: string;
        endAt?: string;
      };
      if (!body.code?.trim() || !body.name?.trim() || typeof body.discountValue !== 'number' || body.discountValue <= 0) {
        res.status(400).json({ error: 'Mã giảm giá, tên chương trình và mức giảm hợp lệ là bắt buộc.' });
        return;
      }
      if (!isSafeMediaOrLinkUrl(body.ticketImageUrl) || !isSafeMediaOrLinkUrl(body.promoImageUrl)) {
        res.status(400).json({ error: 'Đường dẫn ảnh vé khuyến mãi hoặc ảnh promotion không hợp lệ.' });
        return;
      }
      try {
        const created = await mutateDb((db) => {
          const code = body.code!.trim().toUpperCase();
          if (db.coupons.some((c) => c.code === code)) throw new Error('DUP_CODE');
          const item = {
            id: `cp-${Date.now()}`,
            code,
            name: body.name!.trim(),
            discountType: body.discountType ?? 'fixed',
            discountValue: body.discountValue!,
            minOrderValue: Math.max(0, Number(body.minOrderValue ?? 0)),
            usageLimit: Math.max(1, Number(body.usageLimit ?? 100)),
            usedCount: 0,
            scope: body.scope ?? 'all',
            targetIds: Array.isArray(body.targetIds) ? body.targetIds : [],
            ticketImageUrl: body.ticketImageUrl?.trim() || undefined,
            promoImageUrl: body.promoImageUrl?.trim() || undefined,
            startAt: body.startAt || new Date().toISOString(),
            endAt: body.endAt || new Date(Date.now() + 30 * 86400_000).toISOString(),
            isActive: true,
            isDemoData: false,
          };
          db.coupons.unshift(item);
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'CREATE_COUPON',
            module: 'promotions',
            targetId: item.id,
            targetLabel: item.code,
            detail: `Tạo mã giảm giá ${item.code}.`,
          });
          return item;
        });
        res.status(201).json({ item: created });
      } catch {
        res.status(409).json({ error: 'Mã giảm giá đã tồn tại.' });
      }
    }
  );

  router.put(
    '/promotions/coupons/:id',
    requireAdminAuth,
    requirePermission('promotions', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as {
        code?: string;
        name?: string;
        discountType?: 'percent' | 'fixed';
        discountValue?: number;
        minOrderValue?: number;
        usageLimit?: number;
        scope?: 'all' | 'product' | 'category' | 'brand';
        ticketImageUrl?: string;
        promoImageUrl?: string;
        isActive?: boolean;
      };
      if (!isSafeMediaOrLinkUrl(body.ticketImageUrl) || !isSafeMediaOrLinkUrl(body.promoImageUrl)) {
        res.status(400).json({ error: 'Đường dẫn ảnh vé khuyến mãi hoặc ảnh promotion không hợp lệ.' });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const c = db.coupons.find((cp) => cp.id === req.params.id);
          if (!c) throw new Error('NOT_FOUND');
          if (body.code?.trim()) {
            const nextCode = body.code.trim().toUpperCase();
            if (db.coupons.some((other) => other.id !== c.id && other.code === nextCode)) {
              throw new Error('DUP_CODE');
            }
            c.code = nextCode;
          }
          if (body.name?.trim()) c.name = body.name.trim();
          if (body.discountType === 'percent' || body.discountType === 'fixed') {
            c.discountType = body.discountType;
          }
          if (typeof body.discountValue === 'number' && body.discountValue > 0) {
            c.discountValue = body.discountValue;
          }
          if (typeof body.minOrderValue === 'number' && body.minOrderValue >= 0) {
            c.minOrderValue = body.minOrderValue;
          }
          if (typeof body.usageLimit === 'number' && body.usageLimit >= 1) {
            c.usageLimit = body.usageLimit;
          }
          if (body.scope) c.scope = body.scope;
          if (body.ticketImageUrl !== undefined) {
            c.ticketImageUrl = body.ticketImageUrl.trim() || undefined;
          }
          if (body.promoImageUrl !== undefined) {
            c.promoImageUrl = body.promoImageUrl.trim() || undefined;
          }
          if (typeof body.isActive === 'boolean') c.isActive = body.isActive;
          return c;
        });
        res.json({ item: updated });
      } catch (err) {
        if (err instanceof Error && err.message === 'DUP_CODE') {
          res.status(409).json({ error: 'Mã giảm giá đã tồn tại.' });
          return;
        }
        res.status(404).json({ error: 'Không tìm thấy mã giảm giá.' });
      }
    }
  );

  router.patch(
    '/promotions/coupons/:id',
    requireAdminAuth,
    requirePermission('promotions', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      try {
        const updated = await mutateDb((db) => {
          const c = db.coupons.find((cp) => cp.id === req.params.id);
          if (!c) throw new Error('NOT_FOUND');
          if (typeof req.body?.isActive === 'boolean') c.isActive = req.body.isActive;
          return c;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy mã giảm giá.' });
      }
    }
  );

  router.delete(
    '/promotions/coupons/:id',
    requireAdminAuth,
    requirePermission('promotions', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      await mutateDb((db) => {
        db.coupons = db.coupons.filter((c) => c.id !== req.params.id);
      });
      res.json({ ok: true });
    }
  );

  router.post(
    '/promotions/campaigns',
    requireAdminAuth,
    requirePermission('promotions', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { name, bannerTitle, bannerImageUrl, ticketImageUrl, scopeLabel, startAt, endAt, isActive } = (req.body || {}) as {
        name?: string;
        bannerTitle?: string;
        bannerImageUrl?: string;
        ticketImageUrl?: string;
        scopeLabel?: string;
        startAt?: string;
        endAt?: string;
        isActive?: boolean;
      };
      if (!name?.trim() || !bannerTitle?.trim()) {
        res.status(400).json({ error: 'Tên chiến dịch và tiêu đề banner là bắt buộc.' });
        return;
      }
      if (!isSafeMediaOrLinkUrl(bannerImageUrl) || !isSafeMediaOrLinkUrl(ticketImageUrl)) {
        res.status(400).json({ error: 'Đường dẫn ảnh promotion hoặc ảnh vé khuyến mãi không hợp lệ.' });
        return;
      }
      const created = await mutateDb((db) => {
        const item = {
          id: `cmp-${Date.now()}`,
          name: name.trim(),
          bannerTitle: bannerTitle.trim(),
          bannerImageUrl: bannerImageUrl?.trim() || undefined,
          ticketImageUrl: ticketImageUrl?.trim() || undefined,
          scopeLabel: scopeLabel?.trim() || 'Toàn cửa hàng',
          startAt: startAt || new Date().toISOString(),
          endAt: endAt || new Date(Date.now() + 14 * 86400_000).toISOString(),
          isActive: isActive ?? true,
          isDemoData: false,
        };
        db.campaigns.unshift(item);
        return item;
      });
      res.status(201).json({ item: created });
    }
  );

  router.put(
    '/promotions/campaigns/:id',
    requireAdminAuth,
    requirePermission('promotions', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { name, bannerTitle, bannerImageUrl, ticketImageUrl, scopeLabel, startAt, endAt, isActive } = (req.body || {}) as {
        name?: string;
        bannerTitle?: string;
        bannerImageUrl?: string;
        ticketImageUrl?: string;
        scopeLabel?: string;
        startAt?: string;
        endAt?: string;
        isActive?: boolean;
      };
      if (!isSafeMediaOrLinkUrl(bannerImageUrl) || !isSafeMediaOrLinkUrl(ticketImageUrl)) {
        res.status(400).json({ error: 'Đường dẫn ảnh promotion hoặc ảnh vé khuyến mãi không hợp lệ.' });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const cmp = db.campaigns.find((c) => c.id === req.params.id);
          if (!cmp) throw new Error('NOT_FOUND');
          if (name?.trim()) cmp.name = name.trim();
          if (bannerTitle?.trim()) cmp.bannerTitle = bannerTitle.trim();
          if (bannerImageUrl !== undefined) {
            cmp.bannerImageUrl = bannerImageUrl.trim() || undefined;
          }
          if (ticketImageUrl !== undefined) {
            cmp.ticketImageUrl = ticketImageUrl.trim() || undefined;
          }
          if (scopeLabel !== undefined) cmp.scopeLabel = scopeLabel.trim() || 'Toàn cửa hàng';
          if (startAt) cmp.startAt = startAt;
          if (endAt) cmp.endAt = endAt;
          if (typeof isActive === 'boolean') cmp.isActive = isActive;
          return cmp;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy chiến dịch.' });
      }
    }
  );

  router.delete(
    '/promotions/campaigns/:id',
    requireAdminAuth,
    requirePermission('promotions', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      await mutateDb((db) => {
        db.campaigns = db.campaigns.filter((c) => c.id !== req.params.id);
      });
      res.json({ ok: true });
    }
  );

  router.patch(
    '/promotions/reviews/:id',
    requireAdminAuth,
    requirePermission('promotions', 'approve'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { status } = (req.body || {}) as { status?: 'pending' | 'approved' | 'hidden' };
      if (!status || !['pending', 'approved', 'hidden'].includes(status)) {
        res.status(400).json({ error: 'Trạng thái đánh giá không hợp lệ.' });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const rev = db.reviews.find((r) => r.id === req.params.id);
          if (!rev) throw new Error('NOT_FOUND');
          rev.status = status;
          return rev;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy đánh giá.' });
      }
    }
  );

  // ===========================================================================
  // 9. WEBSITE CONTENT MANAGEMENT (STRICT ANTI-SCRIPT SANITIZATION)
  // ===========================================================================

  router.get(
    '/content',
    requireAdminAuth,
    requirePermission('content', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({ items: [...db.contentBlocks].sort((a, b) => a.sortOrder - b.sortOrder) });
    }
  );

  router.post(
    '/content',
    requireAdminAuth,
    requirePermission('content', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<WebsiteContentBlock>;
      if (!body.title?.trim() || !body.type) {
        res.status(400).json({ error: 'Loại khối nội dung và tiêu đề là bắt buộc.' });
        return;
      }
      if (
        containsUnsafeScript(body.title) ||
        containsUnsafeScript(body.summary) ||
        containsUnsafeScript(body.bodyText) ||
        !isSafeMediaOrLinkUrl(body.linkUrl) ||
        !isSafeMediaOrLinkUrl(body.imageUrl)
      ) {
        res.status(400).json({
          error: 'Nội dung chứa mã kịch bản (<script> / javascript:) hoặc liên kết không được phép.',
        });
        return;
      }

      const created = await mutateDb((db) => {
        const item: WebsiteContentBlock = {
          id: `cnt-${Date.now()}`,
          type: body.type!,
          title: body.title!.trim(),
          position: body.position?.trim() || 'Trang chủ',
          sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : db.contentBlocks.length + 1,
          isVisible: body.isVisible ?? true,
          startAt: body.startAt,
          endAt: body.endAt,
          summary: body.summary?.trim() || '',
          bodyText: body.bodyText?.trim() || '',
          linkUrl: body.linkUrl?.trim(),
          imageUrl: body.imageUrl?.trim(),
          ctaLabel: body.ctaLabel?.trim(),
          updatedAt: new Date().toISOString(),
          updatedBy: req.adminUser!.name,
        };
        db.contentBlocks.push(item);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'CREATE_CONTENT_BLOCK',
          module: 'content',
          targetId: item.id,
          targetLabel: item.title,
          detail: `Thêm khối nội dung "${item.title}" (${item.type}).`,
        });
        return item;
      });
      res.status(201).json({ item: created });
    }
  );

  router.put(
    '/content/:id',
    requireAdminAuth,
    requirePermission('content', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<WebsiteContentBlock>;
      if (
        containsUnsafeScript(body.title) ||
        containsUnsafeScript(body.summary) ||
        containsUnsafeScript(body.bodyText) ||
        !isSafeMediaOrLinkUrl(body.linkUrl) ||
        !isSafeMediaOrLinkUrl(body.imageUrl)
      ) {
        res.status(400).json({
          error: 'Nội dung chứa mã kịch bản (<script> / javascript:) hoặc liên kết không được phép.',
        });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const idx = db.contentBlocks.findIndex((c) => c.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const next: WebsiteContentBlock = {
            ...db.contentBlocks[idx],
            ...body,
            id: db.contentBlocks[idx].id,
            updatedAt: new Date().toISOString(),
            updatedBy: req.adminUser!.name,
          };
          db.contentBlocks[idx] = next;
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_CONTENT_BLOCK',
            module: 'content',
            targetId: next.id,
            targetLabel: next.title,
            detail: `Cập nhật nội dung "${next.title}".`,
          });
          return next;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy khối nội dung.' });
      }
    }
  );

  router.delete(
    '/content/:id',
    requireAdminAuth,
    requirePermission('content', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      await mutateDb((db) => {
        db.contentBlocks = db.contentBlocks.filter((c) => c.id !== req.params.id);
      });
      res.json({ ok: true });
    }
  );

  // ===========================================================================
  // 9B. BANNERS, ARTICLES & VIDEO REVIEWS MANAGEMENT
  // ===========================================================================

  router.get(
    '/banners',
    requireAdminAuth,
    requirePermission('banners', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({ items: [...db.banners].sort((a, b) => a.sortOrder - b.sortOrder) });
    }
  );

  router.post(
    '/banners',
    requireAdminAuth,
    requirePermission('banners', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminBannerItem>;
      if (!body.title?.trim()) {
        res.status(400).json({ error: 'Tiêu đề banner là bắt buộc.' });
        return;
      }
      if (
        containsUnsafeScript(body.title) ||
        containsUnsafeScript(body.eyebrow) ||
        containsUnsafeScript(body.subtitle) ||
        !isSafeMediaOrLinkUrl(body.imageUrl) ||
        !isSafeMediaOrLinkUrl(body.mobileImageUrl) ||
        !isSafeMediaOrLinkUrl(body.linkUrl)
      ) {
        res.status(400).json({ error: 'Nội dung banner chứa dữ liệu hoặc đường dẫn không hợp lệ.' });
        return;
      }

      const created = await mutateDb((db) => {
        const item: AdminBannerItem = {
          id: `bn-${Date.now()}`,
          title: body.title!.trim(),
          eyebrow: body.eyebrow?.trim() || 'Ưu đãi GPA',
          subtitle: body.subtitle?.trim() || '',
          imageUrl: body.imageUrl?.trim() || '',
          mobileImageUrl: body.mobileImageUrl?.trim() || undefined,
          linkUrl: body.linkUrl?.trim() || '/',
          actionLabel: body.actionLabel?.trim() || 'Khám phá ngay',
          position: body.position ?? 'hero',
          targetCategoryId: body.targetCategoryId?.trim() || undefined,
          sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : db.banners.length + 1,
          isVisible: body.isVisible ?? true,
          startAt: body.startAt || undefined,
          endAt: body.endAt || undefined,
          updatedAt: new Date().toISOString(),
          updatedBy: req.adminUser!.name,
        };
        db.banners.push(item);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'CREATE_BANNER',
          module: 'banners',
          targetId: item.id,
          targetLabel: item.title,
          detail: `Thêm banner "${item.title}" (${item.position}).`,
        });
        return item;
      });
      res.status(201).json({ item: created });
    }
  );

  router.put(
    '/banners/:id',
    requireAdminAuth,
    requirePermission('banners', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminBannerItem>;
      if (
        containsUnsafeScript(body.title) ||
        containsUnsafeScript(body.eyebrow) ||
        containsUnsafeScript(body.subtitle) ||
        !isSafeMediaOrLinkUrl(body.imageUrl) ||
        !isSafeMediaOrLinkUrl(body.mobileImageUrl) ||
        !isSafeMediaOrLinkUrl(body.linkUrl)
      ) {
        res.status(400).json({ error: 'Nội dung banner chứa dữ liệu hoặc đường dẫn không hợp lệ.' });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const idx = db.banners.findIndex((b) => b.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const next: AdminBannerItem = {
            ...db.banners[idx],
            ...body,
            id: db.banners[idx].id,
            updatedAt: new Date().toISOString(),
            updatedBy: req.adminUser!.name,
          };
          db.banners[idx] = next;
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_BANNER',
            module: 'banners',
            targetId: next.id,
            targetLabel: next.title,
            detail: `Cập nhật banner "${next.title}".`,
          });
          return next;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy banner.' });
      }
    }
  );

  router.delete(
    '/banners/:id',
    requireAdminAuth,
    requirePermission('banners', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      await mutateDb((db) => {
        const removed = db.banners.find((b) => b.id === req.params.id);
        db.banners = db.banners.filter((b) => b.id !== req.params.id);
        if (removed) {
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DELETE_BANNER',
            module: 'banners',
            targetId: removed.id,
            targetLabel: removed.title,
            detail: `Xóa banner "${removed.title}".`,
            severity: 'warning',
          });
        }
      });
      res.json({ ok: true });
    }
  );

  router.get(
    '/articles',
    requireAdminAuth,
    requirePermission('articles', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({ items: [...db.articles].sort((a, b) => a.sortOrder - b.sortOrder) });
    }
  );

  router.post(
    '/articles',
    requireAdminAuth,
    requirePermission('articles', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminArticleItem>;
      if (!body.title?.trim()) {
        res.status(400).json({ error: 'Tiêu đề bài viết là bắt buộc.' });
        return;
      }
      const contentList = Array.isArray(body.content)
        ? body.content.map((s) => String(s).trim()).filter(Boolean)
        : [];
      if (
        containsUnsafeScript(body.title) ||
        containsUnsafeScript(body.summary) ||
        contentList.some((p) => containsUnsafeScript(p)) ||
        !isSafeMediaOrLinkUrl(body.thumbnailUrl)
      ) {
        res.status(400).json({ error: 'Nội dung bài viết hoặc đường dẫn ảnh không hợp lệ.' });
        return;
      }

      const created = await mutateDb((db) => {
        const title = body.title!.trim();
        const relatedProductIds = Array.isArray(body.relatedProductIds)
          ? Array.from(new Set(body.relatedProductIds.map((x) => String(x).trim()).filter(Boolean)))
          : body.relatedProductId?.trim()
            ? [body.relatedProductId.trim()]
            : [];
        const primaryProductId = body.relatedProductId?.trim() || relatedProductIds[0] || undefined;

        const item: AdminArticleItem = {
          id: `art-${Date.now()}`,
          title,
          slug: body.slug?.trim() || toSlug(title),
          category: body.category === 'news' ? 'news' : 'guide',
          tag: body.tag?.trim() || (body.category === 'news' ? 'Tin tức' : 'Kỹ thuật'),
          readTime: body.readTime?.trim() || '4 phút đọc',
          summary: body.summary?.trim() || '',
          content: contentList,
          thumbnailUrl: body.thumbnailUrl?.trim() || undefined,
          authorName: body.authorName?.trim() || req.adminUser!.name,
          relatedProductId: primaryProductId,
          relatedProductIds,
          relatedBrandSlugs: Array.isArray(body.relatedBrandSlugs) ? body.relatedBrandSlugs : [],
          relatedCategoryIds: Array.isArray(body.relatedCategoryIds) ? body.relatedCategoryIds : [],
          relatedArticleIds: Array.isArray(body.relatedArticleIds) ? body.relatedArticleIds : [],
          keywords: Array.isArray(body.keywords) ? body.keywords : [],
          scheduledAt: body.scheduledAt?.trim() || undefined,
          publishedAt: body.publishedAt?.trim() || new Date().toISOString().slice(0, 10),
          sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : db.articles.length + 1,
          isPublished: body.isPublished ?? true,
          seo: body.seo,
          updatedAt: new Date().toISOString(),
          updatedBy: req.adminUser!.name,
        };
        db.articles.unshift(item);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'CREATE_ARTICLE',
          module: 'articles',
          targetId: item.id,
          targetLabel: item.title,
          detail: `Tạo bài viết "${item.title}" (${item.category}).`,
        });
        return item;
      });
      res.status(201).json({ item: created });
    }
  );

  router.post(
    '/articles/:id/duplicate',
    requireAdminAuth,
    requirePermission('articles', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      try {
        const cloned = await mutateDb((db) => {
          const source = db.articles.find((a) => a.id === req.params.id);
          if (!source) throw new Error('NOT_FOUND');
          const suffix = Date.now().toString().slice(-4);
          const now = new Date().toISOString();
          const copy: AdminArticleItem = {
            ...source,
            id: `art-${Date.now()}`,
            title: `${source.title} (Bản sao)`,
            slug: `${source.slug}-copy-${suffix}`,
            isPublished: false,
            scheduledAt: undefined,
            updatedAt: now,
            updatedBy: req.adminUser!.name,
          };
          db.articles.unshift(copy);
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DUPLICATE_ARTICLE',
            module: 'articles',
            targetId: copy.id,
            targetLabel: copy.title,
            detail: `Nhân bản bài viết từ "${source.title}".`,
          });
          return copy;
        });
        res.status(201).json({ item: cloned });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy bài viết nguồn để nhân bản.' });
      }
    }
  );

  router.put(
    '/articles/:id',
    requireAdminAuth,
    requirePermission('articles', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminArticleItem>;
      const contentList = Array.isArray(body.content)
        ? body.content.map((s) => String(s).trim()).filter(Boolean)
        : undefined;
      if (
        containsUnsafeScript(body.title) ||
        containsUnsafeScript(body.summary) ||
        (contentList && contentList.some((p) => containsUnsafeScript(p))) ||
        !isSafeMediaOrLinkUrl(body.thumbnailUrl)
      ) {
        res.status(400).json({ error: 'Nội dung bài viết hoặc đường dẫn ảnh không hợp lệ.' });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const idx = db.articles.findIndex((a) => a.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const prev = db.articles[idx];
          const nextProductIds = Array.isArray(body.relatedProductIds)
            ? Array.from(new Set(body.relatedProductIds.map((x) => String(x).trim()).filter(Boolean)))
            : body.relatedProductId !== undefined
              ? body.relatedProductId
                ? [body.relatedProductId.trim()]
                : []
              : prev.relatedProductIds ?? (prev.relatedProductId ? [prev.relatedProductId] : []);

          const next: AdminArticleItem = {
            ...prev,
            ...body,
            relatedProductIds: nextProductIds,
            relatedProductId:
              body.relatedProductId !== undefined
                ? body.relatedProductId?.trim() || nextProductIds[0] || undefined
                : nextProductIds[0] || undefined,
            ...(contentList ? { content: contentList } : {}),
            id: prev.id,
            updatedAt: new Date().toISOString(),
            updatedBy: req.adminUser!.name,
          };
          db.articles[idx] = next;
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_ARTICLE',
            module: 'articles',
            targetId: next.id,
            targetLabel: next.title,
            detail: `Cập nhật bài viết "${next.title}".`,
          });
          return next;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      }
    }
  );

  router.delete(
    '/articles/:id',
    requireAdminAuth,
    requirePermission('articles', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      await mutateDb((db) => {
        const removed = db.articles.find((a) => a.id === req.params.id);
        db.articles = db.articles.filter((a) => a.id !== req.params.id);
        if (removed) {
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DELETE_ARTICLE',
            module: 'articles',
            targetId: removed.id,
            targetLabel: removed.title,
            detail: `Xóa bài viết "${removed.title}".`,
            severity: 'warning',
          });
        }
      });
      res.json({ ok: true });
    }
  );

  router.get(
    '/video-reviews',
    requireAdminAuth,
    requirePermission('video_reviews', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({ items: [...db.videoReviews].sort((a, b) => a.sortOrder - b.sortOrder) });
    }
  );

  router.post(
    '/video-reviews',
    requireAdminAuth,
    requirePermission('video_reviews', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminVideoReviewItem>;
      if (!body.title?.trim()) {
        res.status(400).json({ error: 'Tiêu đề video review là bắt buộc.' });
        return;
      }
      const highlightsList = Array.isArray(body.highlights)
        ? body.highlights.map((s) => String(s).trim()).filter(Boolean)
        : [];
      if (
        containsUnsafeScript(body.title) ||
        containsUnsafeScript(body.reviewer) ||
        highlightsList.some((h) => containsUnsafeScript(h)) ||
        !isSafeMediaOrLinkUrl(body.thumbnailUrl) ||
        !isSafeMediaOrLinkUrl(body.videoUrl)
      ) {
        res.status(400).json({ error: 'Thông tin video hoặc đường dẫn liên kết không hợp lệ.' });
        return;
      }

      const created = await mutateDb((db) => {
        const linkedProduct = body.productId
          ? db.products.find((p) => p.id === body.productId)
          : undefined;
        const item: AdminVideoReviewItem = {
          id: `vid-${Date.now()}`,
          title: body.title!.trim(),
          platform: body.platform ?? 'tiktok',
          reviewer: body.reviewer?.trim() || '@gpatools.review',
          videoUrl: body.videoUrl?.trim() || undefined,
          thumbnailUrl: body.thumbnailUrl?.trim() || linkedProduct?.imageUrl || undefined,
          duration: body.duration?.trim() || '01:00',
          viewsLabel: body.viewsLabel?.trim() || '0 lượt xem',
          likesLabel: body.likesLabel?.trim() || '0',
          productId: linkedProduct?.id || body.productId?.trim() || undefined,
          productName: linkedProduct?.name || body.productName?.trim() || undefined,
          highlights: highlightsList,
          sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : db.videoReviews.length + 1,
          isPublished: body.isPublished ?? true,
          updatedAt: new Date().toISOString(),
          updatedBy: req.adminUser!.name,
        };
        db.videoReviews.unshift(item);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'CREATE_VIDEO_REVIEW',
          module: 'video_reviews',
          targetId: item.id,
          targetLabel: item.title,
          detail: `Thêm video review "${item.title}" (${item.platform}).`,
        });
        return item;
      });
      res.status(201).json({ item: created });
    }
  );

  router.put(
    '/video-reviews/:id',
    requireAdminAuth,
    requirePermission('video_reviews', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminVideoReviewItem>;
      const highlightsList = Array.isArray(body.highlights)
        ? body.highlights.map((s) => String(s).trim()).filter(Boolean)
        : undefined;
      if (
        containsUnsafeScript(body.title) ||
        containsUnsafeScript(body.reviewer) ||
        (highlightsList && highlightsList.some((h) => containsUnsafeScript(h))) ||
        !isSafeMediaOrLinkUrl(body.thumbnailUrl) ||
        !isSafeMediaOrLinkUrl(body.videoUrl)
      ) {
        res.status(400).json({ error: 'Thông tin video hoặc đường dẫn liên kết không hợp lệ.' });
        return;
      }
      try {
        const updated = await mutateDb((db) => {
          const idx = db.videoReviews.findIndex((v) => v.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const linkedProduct =
            body.productId !== undefined
              ? db.products.find((p) => p.id === body.productId)
              : undefined;
          const next: AdminVideoReviewItem = {
            ...db.videoReviews[idx],
            ...body,
            ...(highlightsList ? { highlights: highlightsList } : {}),
            ...(body.productId !== undefined
              ? {
                  productId: linkedProduct?.id || body.productId?.trim() || undefined,
                  productName: linkedProduct?.name || undefined,
                }
              : {}),
            id: db.videoReviews[idx].id,
            updatedAt: new Date().toISOString(),
            updatedBy: req.adminUser!.name,
          };
          db.videoReviews[idx] = next;
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_VIDEO_REVIEW',
            module: 'video_reviews',
            targetId: next.id,
            targetLabel: next.title,
            detail: `Cập nhật video review "${next.title}".`,
          });
          return next;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy video review.' });
      }
    }
  );

  router.delete(
    '/video-reviews/:id',
    requireAdminAuth,
    requirePermission('video_reviews', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      await mutateDb((db) => {
        const removed = db.videoReviews.find((v) => v.id === req.params.id);
        db.videoReviews = db.videoReviews.filter((v) => v.id !== req.params.id);
        if (removed) {
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DELETE_VIDEO_REVIEW',
            module: 'video_reviews',
            targetId: removed.id,
            targetLabel: removed.title,
            detail: `Xóa video review "${removed.title}".`,
            severity: 'warning',
          });
        }
      });
      res.json({ ok: true });
    }
  );

  // ===========================================================================
  // 10. SEO MANAGEMENT, TOP-6 TUNING & COMPETITOR RESEARCH
  // ===========================================================================

  router.get(
    '/seo',
    requireAdminAuth,
    requirePermission('seo', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const fullAudit = buildFullSeoAudit(db);

      res.json({
        config: db.seoConfig,
        redirects: db.seoRedirects,
        entities: fullAudit.entities,
        savedPlans: db.seoPlans ?? [],
        audit: {
          duplicateTitles: fullAudit.duplicateTitles,
          missingDescriptions: fullAudit.missingDescriptions,
          missingImageAlt: fullAudit.missingImageAlt,
          invalidSlugs: fullAudit.invalidSlugs,
          totalIndexedPages: fullAudit.totalIndexedPages,
          summary: fullAudit.summary,
        },
      });
    }
  );

  router.put(
    '/seo/config',
    requireAdminAuth,
    requirePermission('seo', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<AdminDatabaseSchema['seoConfig']>;
      if (
        containsUnsafeScript(body.siteName) ||
        containsUnsafeScript(body.titleTemplate) ||
        containsUnsafeScript(body.defaultDescription) ||
        containsUnsafeScript(body.robotsTxt) ||
        !isSafeMediaOrLinkUrl(body.defaultOgImage) ||
        !isSafeMediaOrLinkUrl(body.siteUrl) ||
        !isSafeMediaOrLinkUrl(body.gscPropertyUrl)
      ) {
        res.status(400).json({ error: 'Cấu hình SEO chứa nội dung hoặc đường dẫn không hợp lệ.' });
        return;
      }

      const updated = await mutateDb((db) => {
        db.seoConfig = {
          ...db.seoConfig,
          ...body,
          savedKeywords: Array.isArray(body.savedKeywords)
            ? body.savedKeywords.map((k) => String(k).trim()).filter(Boolean)
            : db.seoConfig.savedKeywords,
          lastSitemapGeneratedAt: new Date().toISOString(),
        };
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'UPDATE_SEO_CONFIG',
          module: 'seo',
          detail: 'Cập nhật cấu hình SEO tổng thể, Schema.org, robots.txt & sitemap.',
        });
        return db.seoConfig;
      });
      res.json({ config: updated });
    }
  );

  router.put(
    '/seo/entity/:entityType/:id',
    requireAdminAuth,
    requirePermission('seo', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const entityType = req.params.entityType as SeoEntityType;
      const { id } = req.params;
      if (!['product', 'category', 'brand', 'article'].includes(entityType)) {
        res.status(400).json({ error: 'Loại trang SEO không hợp lệ.' });
        return;
      }

      const body = (req.body || {}) as Partial<SeoFields> & { slug?: string };
      if (
        containsUnsafeScript(body.seoTitle) ||
        containsUnsafeScript(body.metaDescription) ||
        containsUnsafeScript(body.ogTitle) ||
        containsUnsafeScript(body.ogDescription) ||
        containsUnsafeScript(body.imageAlt) ||
        !isSafeMediaOrLinkUrl(body.ogImage) ||
        !isSafeMediaOrLinkUrl(body.canonicalUrl)
      ) {
        res.status(400).json({ error: 'Dữ liệu SEO hoặc đường dẫn ảnh OG/Canonical không hợp lệ.' });
        return;
      }

      const normalizedSlug = body.slug !== undefined ? toSlug(body.slug) : undefined;
      if (normalizedSlug !== undefined && !/^[a-z0-9-]+$/.test(normalizedSlug)) {
        res.status(400).json({ error: 'Slug URL chỉ được chứa chữ thường không dấu, số và dấu "-".' });
        return;
      }

      try {
        const result = await mutateDb((db) => {
          const now = new Date().toISOString();
          const cleanKeywords = Array.isArray(body.focusKeywords)
            ? body.focusKeywords.map((k) => String(k).trim()).filter(Boolean)
            : undefined;

          if (entityType === 'product') {
            const idx = db.products.findIndex((p) => p.id === id);
            if (idx === -1) throw new Error('NOT_FOUND');
            const prev = db.products[idx];
            const nextSlug = normalizedSlug || prev.slug;
            const nextSeo: SeoFields = {
              ...prev.seo,
              ...body,
              slug: nextSlug,
              focusKeywords: cleanKeywords ?? prev.seo.focusKeywords,
            };
            db.products[idx] = { ...prev, slug: nextSlug, seo: nextSeo, updatedAt: now };
            appendActivityLog(db, {
              actorId: req.adminUser!.id,
              actorName: req.adminUser!.name,
              actorRole: req.adminUser!.roleId,
              action: 'TUNE_PRODUCT_SEO',
              module: 'seo',
              targetId: prev.id,
              targetLabel: prev.sku,
              detail: `Tinh chỉnh SEO sản phẩm "${prev.name}" (/${nextSlug}).`,
            });
            const p = db.products[idx];
            return {
              entity: evaluateSeoEntity({
                entityType: 'product',
                id: p.id,
                name: p.name,
                subLabel: `${p.brand} · ${p.sku}`,
                imageUrl: p.imageUrl,
                urlPath: `/${p.categoryId}/${p.slug}`,
                isPublished: p.isPublished,
                seo: p.seo,
                slugValue: p.slug,
              }),
              audit: buildFullSeoAudit(db),
            };
          }

          if (entityType === 'category') {
            const idx = db.categories.findIndex((c) => c.id === id);
            if (idx === -1) throw new Error('NOT_FOUND');
            const prev = db.categories[idx];
            const nextSlug = normalizedSlug || prev.slug;
            const nextSeo: SeoFields = {
              ...prev.seo,
              ...body,
              slug: nextSlug,
              focusKeywords: cleanKeywords ?? prev.seo.focusKeywords,
            };
            db.categories[idx] = { ...prev, slug: nextSlug, seo: nextSeo, updatedAt: now };
            appendActivityLog(db, {
              actorId: req.adminUser!.id,
              actorName: req.adminUser!.name,
              actorRole: req.adminUser!.roleId,
              action: 'TUNE_CATEGORY_SEO',
              module: 'seo',
              targetId: prev.id,
              targetLabel: prev.name,
              detail: `Tinh chỉnh SEO danh mục "${prev.name}" (/${nextSlug}).`,
            });
            const c = db.categories[idx];
            return {
              entity: evaluateSeoEntity({
                entityType: 'category',
                id: c.id,
                name: c.name,
                subLabel: `Danh mục cấp ${c.level}`,
                imageUrl: c.imageUrl,
                urlPath: `/${c.slug}`,
                isPublished: c.isVisible,
                seo: c.seo,
                slugValue: c.slug,
              }),
              audit: buildFullSeoAudit(db),
            };
          }

          if (entityType === 'brand') {
            const idx = db.brands.findIndex((b) => b.id === id);
            if (idx === -1) throw new Error('NOT_FOUND');
            const prev = db.brands[idx];
            const nextSlug = normalizedSlug || prev.slug;
            const nextSeo: SeoFields = {
              ...prev.seo,
              ...body,
              slug: nextSlug,
              focusKeywords: cleanKeywords ?? prev.seo.focusKeywords,
            };
            db.brands[idx] = { ...prev, slug: nextSlug, seo: nextSeo, updatedAt: now };
            appendActivityLog(db, {
              actorId: req.adminUser!.id,
              actorName: req.adminUser!.name,
              actorRole: req.adminUser!.roleId,
              action: 'TUNE_BRAND_SEO',
              module: 'seo',
              targetId: prev.id,
              targetLabel: prev.name,
              detail: `Tinh chỉnh SEO thương hiệu "${prev.name}" (/${nextSlug}).`,
            });
            const b = db.brands[idx];
            return {
              entity: evaluateSeoEntity({
                entityType: 'brand',
                id: b.id,
                name: b.name,
                subLabel: `Thương hiệu · ${b.origin}`,
                imageUrl: b.logoUrl,
                urlPath: `/mua-sam-theo-thuong-hieu/${b.slug}`,
                isPublished: true,
                seo: b.seo,
                slugValue: b.slug,
              }),
              audit: buildFullSeoAudit(db),
            };
          }

          // article
          const idx = db.articles.findIndex((a) => a.id === id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const prev = db.articles[idx];
          const prevSeo = prev.seo ?? buildArticleFallbackSeo(prev);
          const nextSlug = normalizedSlug || prev.slug;
          const nextSeo: SeoFields = {
            ...prevSeo,
            ...body,
            slug: nextSlug,
            focusKeywords: cleanKeywords ?? prevSeo.focusKeywords,
          };
          db.articles[idx] = {
            ...prev,
            slug: nextSlug,
            seo: nextSeo,
            updatedAt: now,
            updatedBy: req.adminUser!.name,
          };
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'TUNE_ARTICLE_SEO',
            module: 'seo',
            targetId: prev.id,
            targetLabel: prev.title,
            detail: `Tinh chỉnh SEO bài viết "${prev.title}" (/${nextSlug}).`,
          });
          const a = db.articles[idx];
          return {
            entity: evaluateSeoEntity({
              entityType: 'article',
              id: a.id,
              name: a.title,
              subLabel: a.category === 'news' ? `Tin tức · ${a.tag}` : `Kiến thức · ${a.tag}`,
              imageUrl: a.thumbnailUrl,
              urlPath: `/bai-viet/${a.slug}`,
              isPublished: a.isPublished,
              seo: a.seo ?? buildArticleFallbackSeo(a),
              slugValue: a.slug,
            }),
            audit: buildFullSeoAudit(db),
          };
        });

        res.json({
          entity: result.entity,
          audit: {
            duplicateTitles: result.audit.duplicateTitles,
            missingDescriptions: result.audit.missingDescriptions,
            missingImageAlt: result.audit.missingImageAlt,
            invalidSlugs: result.audit.invalidSlugs,
            totalIndexedPages: result.audit.totalIndexedPages,
            summary: result.audit.summary,
          },
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'NOT_FOUND') {
          res.status(404).json({ error: 'Không tìm thấy trang cần tinh chỉnh SEO.' });
          return;
        }
        res.status(500).json({ error: 'Không thể cập nhật cấu hình SEO cho trang này.' });
      }
    }
  );

  router.get(
    '/seo/sitemap-preview',
    requireAdminAuth,
    requirePermission('seo', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const { xml, urlCount } = buildSitemapXml(db);
      res.json({ xml, urlCount });
    }
  );

  router.post(
    '/seo/research',
    requireAdminAuth,
    requirePermission('seo', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { keyword, niche, targetType, targetId } = (req.body || {}) as {
        keyword?: string;
        niche?: string;
        targetType?: 'global' | SeoEntityType;
        targetId?: string;
      };

      const cleanKeyword = typeof keyword === 'string' ? keyword.trim() : '';
      if (!cleanKeyword) {
        res.status(400).json({ error: 'Vui lòng nhập từ khóa hoặc chủ đề cần nghiên cứu Top 6.' });
        return;
      }
      if (containsUnsafeScript(cleanKeyword) || containsUnsafeScript(niche)) {
        res.status(400).json({ error: 'Từ khóa hoặc mô tả ngách chứa ký tự không hợp lệ.' });
        return;
      }

      try {
        const db = await getDb();
        const resolvedTargetType: 'global' | SeoEntityType =
          targetType && ['product', 'category', 'brand', 'article'].includes(targetType)
            ? targetType
            : 'global';

        let targetName = 'Trang chủ GPA Tools';
        let currentTitle = db.seoConfig.titleTemplate.replace('%s', 'Trang chủ');
        let currentDescription = db.seoConfig.defaultDescription;
        let currentSlug = '/';

        if (resolvedTargetType === 'product' && targetId) {
          const found = db.products.find((p) => p.id === targetId);
          if (found) {
            targetName = found.name;
            currentTitle = found.seo.seoTitle;
            currentDescription = found.seo.metaDescription;
            currentSlug = `/${found.categoryId}/${found.slug}`;
          }
        } else if (resolvedTargetType === 'category' && targetId) {
          const found = db.categories.find((c) => c.id === targetId);
          if (found) {
            targetName = found.name;
            currentTitle = found.seo.seoTitle;
            currentDescription = found.seo.metaDescription;
            currentSlug = `/${found.slug}`;
          }
        } else if (resolvedTargetType === 'brand' && targetId) {
          const found = db.brands.find((b) => b.id === targetId);
          if (found) {
            targetName = found.name;
            currentTitle = found.seo.seoTitle;
            currentDescription = found.seo.metaDescription;
            currentSlug = `/mua-sam-theo-thuong-hieu/${found.slug}`;
          }
        } else if (resolvedTargetType === 'article' && targetId) {
          const found = db.articles.find((a) => a.id === targetId);
          if (found) {
            const artSeo = found.seo ?? buildArticleFallbackSeo(found);
            targetName = found.title;
            currentTitle = artSeo.seoTitle;
            currentDescription = artSeo.metaDescription;
            currentSlug = `/bai-viet/${found.slug}`;
          }
        }

        const plan = await analyzeSeoWithGoogleSearch({
          keyword: cleanKeyword,
          niche: niche?.trim() || 'Dụng cụ cầm tay, máy khoan, thiết bị kỹ thuật công nghiệp tại Việt Nam',
          targetType: resolvedTargetType,
          targetId: targetId?.trim() || undefined,
          targetName,
          currentTitle,
          currentDescription,
          currentSlug,
          analyzedBy: req.adminUser!.name,
        });

        const plans = await mutateDb((mutableDb) => {
          if (!Array.isArray(mutableDb.seoPlans)) mutableDb.seoPlans = [];
          mutableDb.seoPlans.unshift(plan);
          mutableDb.seoPlans = mutableDb.seoPlans.slice(0, 12);
          const tracked = new Set(mutableDb.seoConfig.savedKeywords ?? []);
          tracked.add(cleanKeyword);
          mutableDb.seoConfig.savedKeywords = Array.from(tracked).slice(0, 30);

          appendActivityLog(mutableDb, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'SEO_RESEARCH_TOP6',
            module: 'seo',
            targetId: plan.id,
            targetLabel: cleanKeyword,
            detail: `Phân tích từ khóa "${cleanKeyword}" & ${plan.competitors.length} đối thủ cùng ngách qua Google Search.`,
          });
          return mutableDb.seoPlans;
        });

        res.json({ plan, plans });
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode) || 500
            : 500;
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể phân tích từ khóa và đối thủ SEO vào lúc này.';
        res.status(statusCode).json({ error: message });
      }
    }
  );

  router.delete(
    '/seo/plans/:id',
    requireAdminAuth,
    requirePermission('seo', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      const plans = await mutateDb((db) => {
        db.seoPlans = (db.seoPlans ?? []).filter((p) => p.id !== req.params.id);
        return db.seoPlans;
      });
      res.json({ plans });
    }
  );

  router.post(
    '/seo/redirects',
    requireAdminAuth,
    requirePermission('seo', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { fromPath, toPath, statusCode } = (req.body || {}) as Partial<SeoRedirectRule>;
      if (!fromPath?.startsWith('/') || !toPath?.startsWith('/')) {
        res.status(400).json({ error: 'Đường dẫn nguồn và đích phải bắt đầu bằng ký tự "/".' });
        return;
      }
      const created = await mutateDb((db) => {
        const rule: SeoRedirectRule = {
          id: `red-${Date.now()}`,
          fromPath: fromPath.trim(),
          toPath: toPath.trim(),
          statusCode: statusCode === 302 ? 302 : 301,
          isActive: true,
          createdAt: new Date().toISOString(),
        };
        db.seoRedirects.unshift(rule);
        return rule;
      });
      res.status(201).json({ item: created });
    }
  );

  router.delete(
    '/seo/redirects/:id',
    requireAdminAuth,
    requirePermission('seo', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      await mutateDb((db) => {
        db.seoRedirects = db.seoRedirects.filter((r) => r.id !== req.params.id);
      });
      res.json({ ok: true });
    }
  );

  // ===========================================================================
  // 11. FINANCE, ACCOUNTING & REPORTS
  // ===========================================================================

  router.get(
    '/finance',
    requireAdminAuth,
    requirePermission('finance', 'view'),
    async (req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const range = typeof req.query.range === 'string' ? req.query.range : '30d';
      const from = typeof req.query.from === 'string' ? req.query.from : undefined;
      const to = typeof req.query.to === 'string' ? req.query.to : undefined;

      const summary = computeFinanceAndDashboard(db, range, from, to);

      const paymentBreakdown = (['cash', 'bank_transfer', 'cod', 'gateway'] as const).map((method) => {
        const matching = summary.ordersInRange.filter((o) => o.paymentMethod === method);
        return {
          method,
          count: matching.length,
          paidAmount: matching
            .filter((o) => o.paymentStatus === 'paid')
            .reduce((s, o) => s + o.total, 0),
          pendingAmount: matching
            .filter((o) => o.paymentStatus === 'unpaid' || o.paymentStatus === 'pending_reconcile')
            .reduce((s, o) => s + o.total, 0),
          refundedAmount: matching
            .filter((o) => o.paymentStatus === 'refunded')
            .reduce((s, o) => s + (o.refundAmount ?? o.total), 0),
        };
      });

      res.json({
        summary,
        paymentBreakdown,
        expenses: db.expenses,
      });
    }
  );

  router.post(
    '/finance/expenses',
    requireAdminAuth,
    requirePermission('finance', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { date, category, title, amount, note } = (req.body || {}) as {
        date?: string;
        category?: 'ads' | 'operating' | 'shipping_support' | 'other';
        title?: string;
        amount?: number;
        note?: string;
      };
      if (!title?.trim() || typeof amount !== 'number' || amount < 0) {
        res.status(400).json({ error: 'Tên khoản chi và số tiền hợp lệ là bắt buộc.' });
        return;
      }
      const created = await mutateDb((db) => {
        const entry = {
          id: `exp-${Date.now()}`,
          date: date || new Date().toISOString(),
          category: category ?? 'operating',
          title: title.trim(),
          amount,
          note: note?.trim(),
          createdBy: req.adminUser!.name,
          isDemoData: false,
        };
        db.expenses.unshift(entry);
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'CREATE_EXPENSE',
          module: 'finance',
          targetId: entry.id,
          targetLabel: entry.title,
          detail: `Ghi nhận chi phí "${entry.title}" (${entry.amount}đ).`,
        });
        return entry;
      });
      res.status(201).json({ item: created });
    }
  );

  router.delete(
    '/finance/expenses/:id',
    requireAdminAuth,
    requirePermission('finance', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      await mutateDb((db) => {
        db.expenses = db.expenses.filter((e) => e.id !== req.params.id);
      });
      res.json({ ok: true });
    }
  );

  router.get(
    '/reports',
    requireAdminAuth,
    requirePermission('reports', 'view'),
    async (req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const range = typeof req.query.range === 'string' ? req.query.range : '30d';
      const financeSummary = computeFinanceAndDashboard(db, range);

      const employeeStats = db.employees.map((e) => {
        const handledOrders = db.orders.filter((o) => o.assignedEmployeeId === e.id);
        return {
          id: e.id,
          name: e.name,
          roleId: e.roleId,
          ordersHandled: handledOrders.length,
          revenueHandled: handledOrders
            .filter((o) => o.orderStatus !== 'cancelled')
            .reduce((s, o) => s + o.total, 0),
        };
      });

      const inventoryValuation = db.products.reduce(
        (acc, p) => {
          acc.totalUnits += p.stockQuantity;
          acc.retailValue += p.stockQuantity * p.price;
          if (p.costPrice !== null) {
            acc.costValue += p.stockQuantity * p.costPrice;
          } else {
            acc.missingCostSkus += 1;
          }
          return acc;
        },
        { totalUnits: 0, retailValue: 0, costValue: 0, missingCostSkus: 0 }
      );

      res.json({
        financeSummary,
        employeeStats,
        inventoryValuation,
        topCustomers: [...db.customers].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 10),
        topSellingProducts: [...db.products].sort((a, b) => b.salesCount - a.salesCount).slice(0, 10),
      });
    }
  );

  // ===========================================================================
  // 12. ANALYTICS & TRAFFIC (HONEST INTEGRATION STATUS)
  // ===========================================================================

  router.get(
    '/analytics',
    requireAdminAuth,
    requirePermission('analytics', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const isConnected = db.analyticsConfig.ga4Connected;

      res.json({
        config: db.analyticsConfig,
        snapshot: {
          isConnected,
          dataSourceLabel: isConnected
            ? `Đã cấu hình GA4 (${db.analyticsConfig.ga4MeasurementId}) — cần kết nối Google Analytics Data API phía server để lấy số liệu thực tế.`
            : 'Chưa kết nối Google Analytics 4 / Search Console — không tạo số lượt truy cập giả.',
          visits: 0,
          uniqueUsers: 0,
          sessions: 0,
          pageViews: 0,
          bounceRatePercent: null,
          avgEngagementSeconds: 0,
          searchEvents: 0,
          addToCartEvents: 0,
          beginCheckoutEvents: 0,
          purchaseEvents: db.orders.filter((o) => o.orderStatus !== 'cancelled').length,
          topPages: [],
          trafficSources: [],
          devices: [],
          browsers: [],
          regions: [],
        },
      });
    }
  );

  router.put(
    '/analytics/config',
    requireAdminAuth,
    requirePermission('analytics', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { ga4MeasurementId, gtmContainerId, gscConnected } = (req.body || {}) as {
        ga4MeasurementId?: string;
        gtmContainerId?: string;
        gscConnected?: boolean;
      };
      const updated = await mutateDb((db) => {
        const ga4Id = (ga4MeasurementId ?? '').trim();
        const gtmId = (gtmContainerId ?? '').trim();
        db.analyticsConfig = {
          ga4MeasurementId: ga4Id,
          ga4Connected: Boolean(ga4Id && /^G-[A-Z0-9]+$/i.test(ga4Id)),
          gtmContainerId: gtmId,
          gtmConnected: Boolean(gtmId && /^GTM-[A-Z0-9]+$/i.test(gtmId)),
          gscConnected: Boolean(gscConnected),
        };
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'UPDATE_ANALYTICS_CONFIG',
          module: 'analytics',
          detail: 'Cập nhật cấu hình GA4 / GTM / Search Console.',
        });
        return db.analyticsConfig;
      });
      res.json({ config: updated });
    }
  );

  // ===========================================================================
  // 13. EMPLOYEES & RBAC
  // ===========================================================================

  router.get(
    '/employees',
    requireAdminAuth,
    requirePermission('employees', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({
        items: db.employees.map(sanitizeEmployee),
        modules: ADMIN_MODULE_LABELS,
        actions: ALL_PERMISSION_ACTIONS,
      });
    }
  );

  router.post(
    '/employees',
    requireAdminAuth,
    requirePermission('employees', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { name, email, phone, roleId, password, customPermissions } = (req.body || {}) as {
        name?: string;
        email?: string;
        phone?: string;
        roleId?: AdminRoleId;
        password?: string;
        customPermissions?: AdminEmployee['customPermissions'];
      };

      if (!name?.trim() || !email?.trim() || !roleId || !password || password.length < 8) {
        res.status(400).json({
          error: 'Họ tên, email, vai trò và mật khẩu tối thiểu 8 ký tự là bắt buộc.',
        });
        return;
      }

      if (roleId === 'super_admin' && req.adminUser!.roleId !== 'super_admin') {
        res.status(403).json({ error: 'Chỉ Super Admin mới được phép tạo tài khoản Super Admin.' });
        return;
      }

      try {
        const created = await mutateDb((db) => {
          const lowerEmail = email.trim().toLowerCase();
          if (db.employees.some((e) => e.email.toLowerCase() === lowerEmail)) {
            throw new Error('DUP_EMAIL');
          }
          const emp: AdminEmployee & { passwordHash: string } = {
            id: `emp-${Date.now()}`,
            name: name.trim(),
            email: lowerEmail,
            phone: phone?.trim() || '',
            roleId,
            customPermissions,
            isActive: true,
            createdAt: new Date().toISOString(),
            passwordHash: hashPassword(password),
          };
          db.employees.push(emp);
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'CREATE_EMPLOYEE',
            module: 'employees',
            targetId: emp.id,
            targetLabel: emp.email,
            detail: `Tạo tài khoản nhân viên "${emp.name}" với vai trò ${emp.roleId}.`,
            severity: 'warning',
          });
          return sanitizeEmployee(emp);
        });
        res.status(201).json({ item: created });
      } catch {
        res.status(409).json({ error: 'Email nhân viên đã tồn tại.' });
      }
    }
  );

  router.put(
    '/employees/:id',
    requireAdminAuth,
    requirePermission('employees', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { name, phone, roleId, isActive, customPermissions } = (req.body || {}) as Partial<AdminEmployee>;
      if (roleId === 'super_admin' && req.adminUser!.roleId !== 'super_admin') {
        res.status(403).json({ error: 'Chỉ Super Admin mới được phép gán vai trò Super Admin.' });
        return;
      }

      try {
        const updated = await mutateDb((db) => {
          const emp = db.employees.find((e) => e.id === req.params.id);
          if (!emp) throw new Error('NOT_FOUND');
          if (name?.trim()) emp.name = name.trim();
          if (typeof phone === 'string') emp.phone = phone.trim();
          if (roleId) emp.roleId = roleId;
          if (typeof isActive === 'boolean') emp.isActive = isActive;
          if (customPermissions !== undefined) emp.customPermissions = customPermissions;

          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_EMPLOYEE_RBAC',
            module: 'employees',
            targetId: emp.id,
            targetLabel: emp.email,
            detail: `Cập nhật quyền/trạng thái nhân viên "${emp.name}" (Role: ${emp.roleId}, Active: ${emp.isActive}).`,
            severity: 'warning',
          });
          return sanitizeEmployee(emp);
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy nhân viên.' });
      }
    }
  );

  router.patch(
    '/employees/:id/password',
    requireAdminAuth,
    requirePermission('employees', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { newPassword } = (req.body || {}) as { newPassword?: string };
      if (!newPassword || newPassword.length < 8) {
        res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' });
        return;
      }
      try {
        await mutateDb((db) => {
          const emp = db.employees.find((e) => e.id === req.params.id);
          if (!emp) throw new Error('NOT_FOUND');
          emp.passwordHash = hashPassword(newPassword);
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'RESET_EMPLOYEE_PASSWORD',
            module: 'employees',
            targetId: emp.id,
            targetLabel: emp.email,
            detail: `Đặt lại mật khẩu cho nhân viên "${emp.name}".`,
            severity: 'critical',
          });
        });
        res.json({ ok: true });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy nhân viên.' });
      }
    }
  );

  router.delete(
    '/employees/:id',
    requireAdminAuth,
    requirePermission('employees', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      if (req.params.id === req.adminUser!.id) {
        res.status(400).json({ error: 'Không thể tự xóa tài khoản đang đăng nhập.' });
        return;
      }
      try {
        await mutateDb((db) => {
          const idx = db.employees.findIndex((e) => e.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const [removed] = db.employees.splice(idx, 1);
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DELETE_EMPLOYEE',
            module: 'employees',
            targetId: removed.id,
            targetLabel: removed.email,
            detail: `Xóa tài khoản nhân viên "${removed.name}".`,
            severity: 'critical',
          });
        });
        res.json({ ok: true });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy nhân viên.' });
      }
    }
  );

  // ===========================================================================
  // 14. ACTIVITY LOGS, SETTINGS & BACKUP/RESTORE
  // ===========================================================================

  router.get(
    '/activity-logs',
    requireAdminAuth,
    requirePermission('activity_logs', 'view'),
    async (req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const qs = getQueryParams(req as unknown as ApiRequest);
      const result = paginateList(db.activityLogs, qs.get('page'), qs.get('limit'));
      res.json(result);
    }
  );

  router.get(
    '/settings',
    requireAdminAuth,
    requirePermission('settings', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      res.json({ settings: db.settings });
    }
  );

  router.put(
    '/settings',
    requireAdminAuth,
    requirePermission('settings', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Record<string, unknown>;
      if (
        typeof body.logoUrl === 'string' &&
        !isSafeMediaOrLinkUrl(body.logoUrl)
      ) {
        res.status(400).json({ error: 'Đường dẫn logo không hợp lệ.' });
        return;
      }
      const updated = await mutateDb((db) => {
        db.settings = {
          ...db.settings,
          ...body,
          updatedAt: new Date().toISOString(),
        };
        appendActivityLog(db, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'UPDATE_SETTINGS',
          module: 'settings',
          detail: 'Cập nhật cài đặt cấu hình hệ thống cửa hàng.',
          severity: 'warning',
        });
        return db.settings;
      });
      res.json({ settings: updated });
    }
  );

  router.get(
    '/system/backup',
    requireAdminAuth,
    requirePermission('activity_logs', 'export'),
    async (req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      // Loại bỏ passwordHash khỏi file backup tải về để bảo mật
      const safeSnapshot = {
        ...db,
        employees: db.employees.map(sanitizeEmployee),
      };
      await mutateDb((draft) => {
        appendActivityLog(draft, {
          actorId: req.adminUser!.id,
          actorName: req.adminUser!.name,
          actorRole: req.adminUser!.roleId,
          action: 'EXPORT_BACKUP',
          module: 'activity_logs',
          detail: 'Xuất bản sao lưu dữ liệu hệ thống (đã loại bỏ thông tin mật khẩu).',
          severity: 'warning',
        });
      });
      res.json({ exportedAt: new Date().toISOString(), snapshot: safeSnapshot });
    }
  );

  router.post(
    '/system/restore',
    requireAdminAuth,
    requirePermission('settings', 'approve'),
    async (req: AdminAuthedRequest, res: Response) => {
      if (req.adminUser!.roleId !== 'super_admin' && req.adminUser!.roleId !== 'store_owner') {
        res.status(403).json({
          error: 'Chỉ Super Admin hoặc Chủ cửa hàng mới được phép khôi phục dữ liệu.',
        });
        return;
      }
      const snapshot = (req.body || {}).snapshot as Partial<AdminDatabaseSchema> | undefined;
      if (!snapshot || !Array.isArray(snapshot.products) || !Array.isArray(snapshot.orders)) {
        res.status(400).json({ error: 'Tệp sao lưu không đúng định dạng cấu trúc GPA Admin.' });
        return;
      }

      const currentDb = await getDb();
      // Giữ nguyên danh sách tài khoản kèm passwordHash hiện tại để không bị mất quyền đăng nhập
      const merged: AdminDatabaseSchema = {
        ...currentDb,
        products: snapshot.products,
        categories: Array.isArray(snapshot.categories) ? snapshot.categories : currentDb.categories,
        brands: Array.isArray(snapshot.brands) ? snapshot.brands : currentDb.brands,
        merchandisingZones: Array.isArray(snapshot.merchandisingZones)
          ? snapshot.merchandisingZones
          : currentDb.merchandisingZones,
        orders: snapshot.orders,
        customers: Array.isArray(snapshot.customers) ? snapshot.customers : currentDb.customers,
        suppliers: Array.isArray(snapshot.suppliers) ? snapshot.suppliers : currentDb.suppliers,
        inventorySlips: Array.isArray(snapshot.inventorySlips)
          ? snapshot.inventorySlips
          : currentDb.inventorySlips,
        coupons: Array.isArray(snapshot.coupons) ? snapshot.coupons : currentDb.coupons,
        campaigns: Array.isArray(snapshot.campaigns) ? snapshot.campaigns : currentDb.campaigns,
        reviews: Array.isArray(snapshot.reviews) ? snapshot.reviews : currentDb.reviews,
        contentBlocks: Array.isArray(snapshot.contentBlocks)
          ? snapshot.contentBlocks
          : currentDb.contentBlocks,
        seoConfig: snapshot.seoConfig ?? currentDb.seoConfig,
        seoRedirects: Array.isArray(snapshot.seoRedirects)
          ? snapshot.seoRedirects
          : currentDb.seoRedirects,
        expenses: Array.isArray(snapshot.expenses) ? snapshot.expenses : currentDb.expenses,
        settings: snapshot.settings ?? currentDb.settings,
      };
      appendActivityLog(merged, {
        actorId: req.adminUser!.id,
        actorName: req.adminUser!.name,
        actorRole: req.adminUser!.roleId,
        action: 'RESTORE_BACKUP',
        module: 'activity_logs',
        detail: 'Khôi phục dữ liệu danh mục/đơn hàng/kho từ bản sao lưu JSON.',
        severity: 'critical',
      });
      await restoreDbFromBackup(merged);
      res.json({ ok: true });
    }
  );

  // ===========================================================================
  // 14. PRODUCT MERCHANDISING & PLACEMENT MANAGEMENT
  // ===========================================================================

  router.get(
    '/merchandising',
    requireAdminAuth,
    requirePermission('merchandising', 'view'),
    async (_req: AdminAuthedRequest, res: Response) => {
      const db = await getDb();
      const items = [...(db.merchandisingZones ?? [])].sort(
        (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)
      );
      res.json({ items });
    }
  );

  router.post(
    '/merchandising',
    requireAdminAuth,
    requirePermission('merchandising', 'create'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<MerchandisingZone>;
      if (!body.title?.trim()) {
        res.status(400).json({ error: 'Tên khu vực trưng bày là bắt buộc.' });
        return;
      }
      if (containsUnsafeScript(body.title) || containsUnsafeScript(body.subtitle)) {
        res.status(400).json({ error: 'Nội dung khu vực trưng bày chứa ký tự không hợp lệ.' });
        return;
      }

      try {
        const created = await mutateDb((db) => {
          const zones = db.merchandisingZones ?? [];
          const key = toSlug(body.key?.trim() || body.title!) || `zone-${Date.now()}`;
          if (zones.some((z) => z.key === key)) {
            throw new Error('DUPLICATE_KEY');
          }
          const validProductIds = new Set(db.products.map((p) => p.id));
          const items: MerchandisingPlacementItem[] = Array.isArray(body.items)
            ? body.items
                .filter((it) => it && typeof it.productId === 'string' && validProductIds.has(it.productId))
                .map((it, idx) => ({
                  productId: it.productId,
                  sortOrder: typeof it.sortOrder === 'number' ? it.sortOrder : idx + 1,
                  isEnabled: it.isEnabled ?? true,
                  startAt: it.startAt || undefined,
                  endAt: it.endAt || undefined,
                }))
            : [];

          const normalizedCode = (body.code?.trim() || key).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
          const zone: MerchandisingZone = {
            id: `zone-${Date.now()}`,
            key,
            code: normalizedCode || `zone_${Date.now()}`,
            title: body.title!.trim(),
            subtitle: body.subtitle?.trim() || '',
            scope: (body.scope as MerchandisingScope) || 'homepage',
            targetBrandSlug: body.targetBrandSlug?.trim() ? toSlug(body.targetBrandSlug) : undefined,
            targetCategoryId: body.targetCategoryId?.trim() || undefined,
            mode: (body.mode as MerchandisingMode) || 'hybrid',
            autoRule: (body.autoRule as MerchandisingAutoRule) || 'featured',
            items,
            maxItems: typeof body.maxItems === 'number' ? Math.max(1, Math.min(24, body.maxItems)) : 8,
            sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : zones.length + 1,
            isEnabled: body.isEnabled ?? true,
            startAt: body.startAt || undefined,
            endAt: body.endAt || undefined,
            updatedAt: new Date().toISOString(),
            updatedBy: req.adminUser!.name,
          };

          db.merchandisingZones = [...zones, zone];
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'CREATE_MERCHANDISING_ZONE',
            module: 'merchandising',
            targetId: zone.id,
            targetLabel: zone.title,
            detail: `Tạo khu vực trưng bày "${zone.title}" (${zone.key}).`,
          });
          return zone;
        });
        res.status(201).json({ item: created });
      } catch (err) {
        if (err instanceof Error && err.message === 'DUPLICATE_KEY') {
          res.status(409).json({ error: 'Mã khu vực trưng bày (key) đã tồn tại.' });
          return;
        }
        res.status(500).json({ error: 'Không thể tạo khu vực trưng bày mới.' });
      }
    }
  );

  router.put(
    '/merchandising/:id',
    requireAdminAuth,
    requirePermission('merchandising', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as Partial<MerchandisingZone>;
      if (containsUnsafeScript(body.title) || containsUnsafeScript(body.subtitle)) {
        res.status(400).json({ error: 'Nội dung khu vực trưng bày chứa ký tự không hợp lệ.' });
        return;
      }

      try {
        const updated = await mutateDb((db) => {
          const zones = db.merchandisingZones ?? [];
          const idx = zones.findIndex((z) => z.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const prev = zones[idx];
          const validProductIds = new Set(db.products.map((p) => p.id));

          let nextItems = prev.items;
          if (Array.isArray(body.items)) {
            const seenProducts = new Set<string>();
            nextItems = [];
            body.items.forEach((it) => {
              if (!it || typeof it.productId !== 'string' || !validProductIds.has(it.productId)) {
                return;
              }
              if (seenProducts.has(it.productId)) return;
              seenProducts.add(it.productId);
              nextItems.push({
                productId: it.productId,
                sortOrder: nextItems.length + 1,
                isEnabled: it.isEnabled ?? true,
                startAt: it.startAt || undefined,
                endAt: it.endAt || undefined,
              });
            });
          }

          const next: MerchandisingZone = {
            ...prev,
            code: body.code !== undefined
              ? body.code.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || prev.code
              : prev.code,
            title: body.title !== undefined ? body.title.trim() || prev.title : prev.title,
            subtitle: body.subtitle !== undefined ? body.subtitle.trim() : prev.subtitle,
            scope: (body.scope as MerchandisingScope) ?? prev.scope,
            targetBrandSlug:
              body.targetBrandSlug !== undefined
                ? body.targetBrandSlug.trim()
                  ? toSlug(body.targetBrandSlug)
                  : undefined
                : prev.targetBrandSlug,
            targetCategoryId:
              body.targetCategoryId !== undefined
                ? body.targetCategoryId.trim() || undefined
                : prev.targetCategoryId,
            mode: (body.mode as MerchandisingMode) ?? prev.mode,
            autoRule: (body.autoRule as MerchandisingAutoRule) ?? prev.autoRule,
            items: nextItems,
            maxItems:
              typeof body.maxItems === 'number'
                ? Math.max(1, Math.min(24, body.maxItems))
                : prev.maxItems,
            sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : prev.sortOrder,
            isEnabled: typeof body.isEnabled === 'boolean' ? body.isEnabled : prev.isEnabled,
            startAt: body.startAt !== undefined ? body.startAt || undefined : prev.startAt,
            endAt: body.endAt !== undefined ? body.endAt || undefined : prev.endAt,
            updatedAt: new Date().toISOString(),
            updatedBy: req.adminUser!.name,
          };

          zones[idx] = next;
          db.merchandisingZones = zones;
          if (next.key === 'home-promo') {
            const nowMs = Date.now();
            const nextIds = new Set(next.items.filter((i) => i.isEnabled).map((i) => i.productId));
            const prevIds = new Set(prev.items.filter((i) => i.isEnabled).map((i) => i.productId));
            const productById = new Map(db.products.map((p) => [p.id, p]));
            for (const pid of nextIds) {
              const prod = productById.get(pid);
              if (prod && (!prevIds.has(pid) || !prod.flashSaleActive)) {
                activateProductFlashSale(prod, { nowMs, syncPromoZone: next });
              }
            }
            for (const pid of prevIds) {
              if (!nextIds.has(pid)) {
                const prod = productById.get(pid);
                if (prod && prod.flashSaleActive) {
                  deactivateProductFlashSaleAndRevert(prod, next, nowMs);
                }
              }
            }
          }
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_MERCHANDISING_ZONE',
            module: 'merchandising',
            targetId: next.id,
            targetLabel: next.title,
            detail: `Cập nhật khu vực trưng bày "${next.title}" (${next.items.length} sản phẩm gắn thủ công).`,
          });
          return next;
        });
        res.json({ item: updated });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy khu vực trưng bày.' });
      }
    }
  );

  router.patch(
    '/merchandising/reorder',
    requireAdminAuth,
    requirePermission('merchandising', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const { orderedIds } = (req.body || {}) as { orderedIds?: string[] };
      if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
        res.status(400).json({ error: 'Danh sách sắp xếp khu vực không hợp lệ.' });
        return;
      }

      const items = await mutateDb((db) => {
        const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]));
        const zones = db.merchandisingZones ?? [];
        zones.forEach((zone) => {
          const nextOrder = orderMap.get(zone.id);
          if (nextOrder !== undefined) {
            zone.sortOrder = nextOrder;
          }
        });
        zones.sort((a, b) => a.sortOrder - b.sortOrder);
        db.merchandisingZones = zones;
        return zones;
      });
      res.json({ items });
    }
  );

  router.delete(
    '/merchandising/:id',
    requireAdminAuth,
    requirePermission('merchandising', 'delete'),
    async (req: AdminAuthedRequest, res: Response) => {
      try {
        await mutateDb((db) => {
          const zones = db.merchandisingZones ?? [];
          const idx = zones.findIndex((z) => z.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const [removed] = zones.splice(idx, 1);
          db.merchandisingZones = zones;
          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'DELETE_MERCHANDISING_ZONE',
            module: 'merchandising',
            targetId: removed.id,
            targetLabel: removed.title,
            detail: `Xóa khu vực trưng bày "${removed.title}".`,
            severity: 'warning',
          });
        });
        res.json({ ok: true });
      } catch {
        res.status(404).json({ error: 'Không tìm thấy khu vực trưng bày.' });
      }
    }
  );

  router.patch(
    '/products/:id/placements',
    requireAdminAuth,
    requirePermission('products', 'edit'),
    async (req: AdminAuthedRequest, res: Response) => {
      const body = (req.body || {}) as {
        zoneIds?: string[];
        primaryCategoryId?: string;
        categoryIds?: string[];
        brand?: string;
        brands?: string[];
      };

      try {
        const result = await mutateDb((db) => {
          const idx = db.products.findIndex((p) => p.id === req.params.id);
          if (idx === -1) throw new Error('NOT_FOUND');
          const prev = db.products[idx];

          if (
            body.primaryCategoryId !== undefined ||
            Array.isArray(body.categoryIds)
          ) {
            const resolvedCats = resolveProductCategoryAssignments(
              db,
              {
                categoryId: prev.categoryId,
                primaryCategoryId: body.primaryCategoryId,
                categoryIds: body.categoryIds,
              },
              prev
            );
            prev.categoryId = resolvedCats.categoryId;
            prev.primaryCategoryId = resolvedCats.primaryCategoryId;
            prev.categoryIds = resolvedCats.categoryIds;
            prev.subCategory = resolvedCats.subCategory;
            prev.subCategories = resolvedCats.subCategories;
          }

          if (body.brand !== undefined || Array.isArray(body.brands)) {
            const resolvedBrands = normalizeProductBrands(body.brand, body.brands, prev);
            prev.brand = resolvedBrands.brand;
            prev.brands = resolvedBrands.brands;
          }

          prev.updatedAt = new Date().toISOString();

          if (Array.isArray(body.zoneIds)) {
            syncProductZones(db, prev.id, body.zoneIds);
          }

          appendActivityLog(db, {
            actorId: req.adminUser!.id,
            actorName: req.adminUser!.name,
            actorRole: req.adminUser!.roleId,
            action: 'UPDATE_PRODUCT_PLACEMENTS',
            module: 'products',
            targetId: prev.id,
            targetLabel: prev.sku,
            detail: `Cập nhật phân loại và vị trí hiển thị cho "${prev.name}" (${prev.sku}).`,
          });

          return {
            product: prev,
            zones: db.merchandisingZones ?? [],
          };
        });
        res.json(result);
      } catch {
        res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
      }
    }
  );

  return router;
}
