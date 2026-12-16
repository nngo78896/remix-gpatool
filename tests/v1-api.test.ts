/**
 * @file tests/v1-api.test.ts
 * @description 22-scenario automated integration test suite for GPA E-Commerce RESTful API v1 (`/api/v1/*`).
 * Uses an ephemeral HTTP server wrapping `getApiApp()` and restores the DB snapshot cleanly after completion.
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test, { after, before, describe } from 'node:test';
import type { AdminDatabaseSchema } from '../admin_page/server/adminSeed';
import type { AdminProduct, MerchandisingZone } from '../admin_page/types/admin';
import { getApiApp } from '../server/app';
import { signAdminToken } from '../server/middleware/auth';
import { getDb, mutateDb, restoreDbFromBackup } from '../server/repositories/storeRepository';
import { productCacheService } from '../server/v1/cache/productCacheService';

interface JsonApiResult {
  status: number;
  body: {
    success: boolean;
    data?: Record<string, any>;
    meta?: Record<string, any>;
    error_code?: string;
    message?: string;
    errors?: Array<{ field?: string; message: string }>;
  };
}

let server: http.Server;
let baseUrl = '';
let originalDbBackup: AdminDatabaseSchema;
let superAdminToken = '';
let noMerchToken = '';

const TEST_IDS = {
  emptyBrand: 'test-empty-brand-v1',
  parentCat: 'test-cat-parent-v1',
  childCatA: 'test-cat-child-a-v1',
  childCatB: 'test-cat-child-b-v1',
  directParentProd: 'test-prod-direct-parent-v1',
  multiChildProd: 'test-prod-multi-child-v1',
  inactiveProd: 'test-prod-inactive-v1',
  outOfStockProd: 'test-prod-oos-v1',
  scheduledProd: 'test-prod-scheduled-v1',
  expiredProd: 'test-prod-expired-v1',
  sectionId: 'test-section-v1',
  sectionCode: 'test_section_v1',
  noMerchEmployeeId: 'test-emp-nomerch-v1',
} as const;

async function apiGet(path: string, headers: Record<string, string> = {}): Promise<JsonApiResult> {
  const res = await fetch(`${baseUrl}${path}`, { headers });
  const body = (await res.json()) as JsonApiResult['body'];
  return { status: res.status, body };
}

function makeSeoFields(title: string, slug: string, schemaType: 'Product' | 'CollectionPage' = 'Product') {
  return {
    seoTitle: title,
    metaDescription: title,
    slug,
    canonicalUrl: `/${slug}`,
    metaRobots: 'index,follow' as const,
    focusKeywords: [title],
    ogTitle: title,
    ogDescription: title,
    ogImage: '',
    imageAlt: title,
    schemaType,
  };
}

function makeTestProduct(overrides: Partial<AdminProduct> & { id: string; sku: string; name: string }): AdminProduct {
  const now = new Date().toISOString();
  return {
    id: overrides.id,
    slug: overrides.id,
    sku: overrides.sku,
    barcode: overrides.sku,
    name: overrides.name,
    brand: overrides.brand ?? 'Makita',
    brands: overrides.brands ?? ['Makita'],
    categoryId: overrides.categoryId ?? TEST_IDS.childCatA,
    primaryCategoryId: overrides.primaryCategoryId ?? TEST_IDS.childCatA,
    categoryIds: overrides.categoryIds ?? [TEST_IDS.childCatA],
    subCategory: overrides.subCategory ?? 'Danh mục test',
    powerSource: 'dien',
    costPrice: 900000,
    price: overrides.price ?? 1500000,
    promoPrice: overrides.promoPrice,
    originalPrice: overrides.originalPrice,
    stockQuantity: overrides.stockQuantity ?? 12,
    minStockThreshold: 3,
    isPublished: overrides.isPublished ?? true,
    imageUrl: '/assets/aistudio/image_3cdff437.png',
    galleryImages: [],
    shortSummary: 'Sản phẩm kiểm thử API v1',
    description: 'Chi tiết nội bộ không trả về ở ProductListDTO',
    specs: [],
    origin: 'Nhật Bản',
    warrantyMonths: 12,
    weightKg: 1.8,
    dimensionsCm: '25x10x10',
    relatedProductIds: [],
    suggestedProductIds: [],
    salesCount: overrides.salesCount ?? 40,
    rating: 4.8,
    reviewCount: 15,
    variants: [],
    seo: makeSeoFields(overrides.name, overrides.id, 'Product'),
    createdAt: now,
    updatedAt: now,
  };
}

describe('GPA E-Commerce API v1 — 22-Scenario Suite', () => {
  before(async () => {
    originalDbBackup = structuredClone(await getDb());

    const nowMs = Date.now();
    const pastIso = new Date(nowMs - 86_400_000).toISOString();
    const futureIso = new Date(nowMs + 86_400_000).toISOString();
    const expiredStartIso = new Date(nowMs - 172_800_000).toISOString();
    const expiredEndIso = new Date(nowMs - 3_600_000).toISOString();
    const futureStartIso = new Date(nowMs + 3_600_000).toISOString();
    const futureEndIso = new Date(nowMs + 172_800_000).toISOString();
    const nowIso = new Date(nowMs).toISOString();

    await mutateDb((db) => {
      // 1. Empty brand
      db.brands.push({
        id: TEST_IDS.emptyBrand,
        name: 'TestEmptyBrandV1',
        slug: TEST_IDS.emptyBrand,
        manufacturer: 'TestEmptyBrandV1',
        origin: 'Đức',
        collections: [],
        productGroups: [],
        description: 'Thương hiệu test không có sản phẩm',
        logoUrl: '',
        isFeatured: false,
        sortOrder: 999,
        seo: makeSeoFields('TestEmptyBrandV1', TEST_IDS.emptyBrand, 'CollectionPage'),
        updatedAt: nowIso,
      });

      // 2. Multi-level test categories (Parent -> Child A & Child B)
      db.categories.push(
        {
          id: TEST_IDS.parentCat,
          name: 'Danh mục Cha Test v1',
          slug: TEST_IDS.parentCat,
          parentId: null,
          level: 1,
          sortOrder: 990,
          imageUrl: '',
          description: '',
          attributeFilters: [],
          isVisible: true,
          seo: makeSeoFields('Parent Test', TEST_IDS.parentCat, 'CollectionPage'),
          updatedAt: nowIso,
        },
        {
          id: TEST_IDS.childCatA,
          name: 'Danh mục Con A Test v1',
          slug: TEST_IDS.childCatA,
          parentId: TEST_IDS.parentCat,
          level: 2,
          sortOrder: 991,
          imageUrl: '',
          description: '',
          attributeFilters: [],
          isVisible: true,
          seo: makeSeoFields('Child A Test', TEST_IDS.childCatA, 'CollectionPage'),
          updatedAt: nowIso,
        },
        {
          id: TEST_IDS.childCatB,
          name: 'Danh mục Con B Test v1',
          slug: TEST_IDS.childCatB,
          parentId: TEST_IDS.parentCat,
          level: 2,
          sortOrder: 992,
          imageUrl: '',
          description: '',
          attributeFilters: [],
          isVisible: true,
          seo: makeSeoFields('Child B Test', TEST_IDS.childCatB, 'CollectionPage'),
          updatedAt: nowIso,
        }
      );

      // 3. Test products covering direct parent, multi-child M:N, inactive, OOS, scheduled, expired
      db.products.push(
        makeTestProduct({
          id: TEST_IDS.directParentProd,
          sku: 'TEST-PARENT-DIRECT',
          name: 'Sản phẩm gắn trực tiếp Cha V1',
          categoryId: TEST_IDS.parentCat,
          primaryCategoryId: TEST_IDS.parentCat,
          categoryIds: [TEST_IDS.parentCat],
          price: 2000000,
          stockQuantity: 10,
          salesCount: 999,
        }),
        makeTestProduct({
          id: TEST_IDS.multiChildProd,
          sku: 'TEST-MULTI-CHILD',
          name: 'Máy mài Makita TESTV1 Đa Danh Mục Con',
          categoryId: TEST_IDS.childCatA,
          primaryCategoryId: TEST_IDS.childCatA,
          categoryIds: [TEST_IDS.childCatA, TEST_IDS.childCatB], // Deliberately excludes parentCat!
          price: 1200000,
          stockQuantity: 25,
          salesCount: 950,
        }),
        makeTestProduct({
          id: TEST_IDS.inactiveProd,
          sku: 'TEST-INACTIVE-PROD',
          name: 'Sản phẩm Ẩn Ngừng Bán TESTV1',
          categoryId: TEST_IDS.childCatA,
          primaryCategoryId: TEST_IDS.childCatA,
          categoryIds: [TEST_IDS.childCatA],
          price: 1300000,
          stockQuantity: 15,
          isPublished: false,
        }),
        makeTestProduct({
          id: TEST_IDS.outOfStockProd,
          sku: 'TEST-OOS-PROD',
          name: 'Sản phẩm Hết Hàng TESTV1',
          categoryId: TEST_IDS.childCatB,
          primaryCategoryId: TEST_IDS.childCatB,
          categoryIds: [TEST_IDS.childCatB],
          price: 1800000,
          stockQuantity: 0,
          isPublished: true,
        }),
        makeTestProduct({
          id: TEST_IDS.scheduledProd,
          sku: 'TEST-SCHED-PROD',
          name: 'Sản phẩm Sắp Chạy Lịch TESTV1',
          categoryId: TEST_IDS.childCatA,
          primaryCategoryId: TEST_IDS.childCatA,
          categoryIds: [TEST_IDS.childCatA],
          price: 2500000,
          stockQuantity: 8,
          isPublished: true,
        }),
        makeTestProduct({
          id: TEST_IDS.expiredProd,
          sku: 'TEST-EXPIRED-PROD',
          name: 'Sản phẩm Hết Hạn Lịch TESTV1',
          categoryId: TEST_IDS.childCatB,
          primaryCategoryId: TEST_IDS.childCatB,
          categoryIds: [TEST_IDS.childCatB],
          price: 2600000,
          stockQuantity: 6,
          isPublished: true,
        })
      );

      // 4. Controlled test merchandising zone
      const testZone: MerchandisingZone = {
        id: TEST_IDS.sectionId,
        key: TEST_IDS.sectionCode,
        code: TEST_IDS.sectionCode,
        title: 'Khu vực kiểm thử V1',
        subtitle: 'Section test cho API v1',
        scope: 'homepage',
        mode: 'manual',
        autoRule: 'featured',
        maxItems: 12,
        sortOrder: 99,
        isEnabled: true,
        items: [
          // Active running placements (note: out of order sortOrder to verify ordering by position ASC, id ASC)
          { productId: TEST_IDS.directParentProd, sortOrder: 2, isEnabled: true, startAt: pastIso, endAt: futureIso },
          { productId: TEST_IDS.multiChildProd, sortOrder: 1, isEnabled: true, startAt: pastIso, endAt: futureIso },
          // Inactive placement
          { productId: TEST_IDS.outOfStockProd, sortOrder: 3, isEnabled: false },
          // Expired placement
          { productId: TEST_IDS.expiredProd, sortOrder: 4, isEnabled: true, startAt: expiredStartIso, endAt: expiredEndIso },
          // Scheduled future placement
          { productId: TEST_IDS.scheduledProd, sortOrder: 5, isEnabled: true, startAt: futureStartIso, endAt: futureEndIso },
          // Inactive product inside active placement
          { productId: TEST_IDS.inactiveProd, sortOrder: 6, isEnabled: true },
        ],
        updatedAt: nowIso,
        updatedBy: 'Test Runner',
      };
      db.merchandisingZones.push(testZone);

      // 5. Restricted employee without merchandising:view permission
      db.employees.push({
        id: TEST_IDS.noMerchEmployeeId,
        name: 'Restricted Tester',
        email: 'restricted-v1@gpatools.vn',
        phone: '0900000000',
        roleId: 'sales_staff',
        customPermissions: { merchandising: [] },
        isActive: true,
        createdAt: new Date().toISOString(),
        passwordHash: null,
      });
    });

    superAdminToken = signAdminToken({
      sub: 'env-super-admin',
      roleId: 'super_admin',
      isEnvSuperAdmin: true,
    }).token;

    noMerchToken = signAdminToken({
      sub: TEST_IDS.noMerchEmployeeId,
      roleId: 'sales_staff',
      isEnvSuperAdmin: false,
    }).token;

    productCacheService.resetForTests();

    const app = getApiApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (originalDbBackup) {
      await restoreDbFromBackup(originalDbBackup);
    }
    productCacheService.resetForTests();
  });

  test('01. Valid brand products returns active products linked to Makita', async () => {
    const res = await apiGet('/api/v1/brands/makita/products');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data?.brand?.slug, 'makita');
    const products = res.body.data?.products as Array<Record<string, any>>;
    assert.ok(products.length > 0);
    for (const p of products) {
      assert.equal(p.status, 'active');
      assert.equal(p.description, undefined, 'Lean ProductListDTO omits description');
      const brandSlugs = (p.brands as Array<{ slug: string }>).map((b) => b.slug);
      assert.ok(brandSlugs.includes('makita'));
    }
  });

  test('02. Non-existent brand returns 404 BRAND_NOT_FOUND', async () => {
    const res = await apiGet('/api/v1/brands/non-existent-brand-999/products');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error_code, 'BRAND_NOT_FOUND');
  });

  test('03. Brand with 0 products returns 200 with empty products array and total=0', async () => {
    const res = await apiGet(`/api/v1/brands/${TEST_IDS.emptyBrand}/products`);
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data?.products, []);
    assert.equal(res.body.meta?.total, 0);
  });

  test('04. Category products endpoint returns category summary and active products', async () => {
    const res = await apiGet(`/api/v1/categories/${TEST_IDS.childCatA}/products`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data?.category?.id, TEST_IDS.childCatA);
    const ids = (res.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.ok(ids.includes(TEST_IDS.multiChildProd));
    assert.ok(ids.includes(TEST_IDS.scheduledProd));
    assert.ok(!ids.includes(TEST_IDS.inactiveProd));
  });

  test('05. Parent category with include_descendants=true includes descendant category products', async () => {
    const res = await apiGet(`/api/v1/categories/${TEST_IDS.parentCat}/products?include_descendants=true`);
    assert.equal(res.status, 200);
    assert.equal(res.body.meta?.include_descendants, true);
    const ids = (res.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.ok(ids.includes(TEST_IDS.directParentProd));
    assert.ok(ids.includes(TEST_IDS.multiChildProd));
    assert.ok(ids.includes(TEST_IDS.outOfStockProd));
  });

  test('06. Parent category with include_descendants=false returns ONLY direct products (no inferred parent links)', async () => {
    const res = await apiGet(`/api/v1/categories/${TEST_IDS.parentCat}/products?include_descendants=false`);
    assert.equal(res.status, 200);
    assert.equal(res.body.meta?.include_descendants, false);
    const ids = (res.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.deepEqual(ids, [TEST_IDS.directParentProd]);
  });

  test('07. Product linked to multiple child categories appears ONLY ONCE in parent query', async () => {
    const res = await apiGet(`/api/v1/categories/${TEST_IDS.parentCat}/products?include_descendants=true`);
    assert.equal(res.status, 200);
    const occurrences = (res.body.data?.products as Array<{ id: string }>).filter(
      (p) => p.id === TEST_IDS.multiChildProd
    );
    assert.equal(occurrences.length, 1);
  });

  test('08. Homepage section products lookup works by section ID and semantic section code', async () => {
    const byId = await apiGet(`/api/v1/homepage-sections/${TEST_IDS.sectionId}/products`);
    const byCode = await apiGet(`/api/v1/homepage-sections/code/${TEST_IDS.sectionCode}/products`);
    const featuredByCode = await apiGet('/api/v1/homepage-sections/code/featured_products/products');

    assert.equal(byId.status, 200);
    assert.equal(byCode.status, 200);
    assert.equal(featuredByCode.status, 200);
    assert.equal(byId.body.data?.section?.code, TEST_IDS.sectionCode);
    assert.equal(byCode.body.data?.section?.id, TEST_IDS.sectionId);
    assert.equal(featuredByCode.body.data?.section?.code, 'featured_products');
  });

  test('09. Inactive placement (isEnabled=false) is excluded from public homepage section API', async () => {
    const res = await apiGet(`/api/v1/homepage-sections/code/${TEST_IDS.sectionCode}/products`);
    assert.equal(res.status, 200);
    const ids = (res.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.ok(!ids.includes(TEST_IDS.outOfStockProd));
  });

  test('10. Expired placement (end_at < now) is excluded from public homepage section API', async () => {
    const res = await apiGet(`/api/v1/homepage-sections/code/${TEST_IDS.sectionCode}/products`);
    assert.equal(res.status, 200);
    const ids = (res.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.ok(!ids.includes(TEST_IDS.expiredProd));
  });

  test('11. Scheduled future placement (start_at > now) is excluded from public homepage section API', async () => {
    const res = await apiGet(`/api/v1/homepage-sections/code/${TEST_IDS.sectionCode}/products`);
    assert.equal(res.status, 200);
    const ids = (res.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.ok(!ids.includes(TEST_IDS.scheduledProd));
  });

  test('12. Inactive product (isPublished=false) is excluded across ALL public v1 endpoints', async () => {
    const [brandRes, catRes, secRes, homeRes, searchRes] = await Promise.all([
      apiGet('/api/v1/brands/makita/products?limit=100'),
      apiGet(`/api/v1/categories/${TEST_IDS.parentCat}/products?include_descendants=true&limit=100`),
      apiGet(`/api/v1/homepage-sections/${TEST_IDS.sectionId}/products?limit=100`),
      apiGet('/api/v1/homepage?limit=50'),
      apiGet('/api/v1/products?keyword=TEST-INACTIVE-PROD'),
    ]);

    const extractIds = (items: Array<{ id: string }> = []) => items.map((i) => i.id);
    assert.ok(!extractIds(brandRes.body.data?.products).includes(TEST_IDS.inactiveProd));
    assert.ok(!extractIds(catRes.body.data?.products).includes(TEST_IDS.inactiveProd));
    assert.ok(!extractIds(secRes.body.data?.products).includes(TEST_IDS.inactiveProd));
    assert.ok(!extractIds(searchRes.body.data?.products).includes(TEST_IDS.inactiveProd));

    const homeAllIds = (homeRes.body.data?.sections as Array<{ products: Array<{ id: string }> }>).flatMap((s) =>
      extractIds(s.products)
    );
    assert.ok(!homeAllIds.includes(TEST_IDS.inactiveProd));
  });

  test('13. Admin section endpoint enforces 401/403 RBAC and exposes inactive, scheduled, expired, OOS placements', async () => {
    const unauthed = await apiGet(`/api/v1/admin/homepage-sections/${TEST_IDS.sectionId}/products`);
    assert.equal(unauthed.status, 401);
    assert.equal(unauthed.body.error_code, 'UNAUTHORIZED');

    const forbidden = await apiGet(`/api/v1/admin/homepage-sections/${TEST_IDS.sectionId}/products`, {
      Authorization: `Bearer ${noMerchToken}`,
    });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.body.error_code, 'FORBIDDEN');

    const authed = await apiGet(`/api/v1/admin/homepage-sections/${TEST_IDS.sectionId}/products`, {
      Authorization: `Bearer ${superAdminToken}`,
    });
    assert.equal(authed.status, 200);
    const items = authed.body.data?.items as Array<{
      product: { id: string; status: string };
      placement: { status: string; schedule_status: string; position: number };
    }>;
    assert.equal(items.length, 6);
    assert.ok(items.some((i) => i.product.id === TEST_IDS.outOfStockProd && i.placement.status === 'inactive'));
    assert.ok(items.some((i) => i.product.id === TEST_IDS.expiredProd && i.placement.schedule_status === 'expired'));
    assert.ok(items.some((i) => i.product.id === TEST_IDS.scheduledProd && i.placement.schedule_status === 'scheduled'));
    assert.ok(items.some((i) => i.product.id === TEST_IDS.inactiveProd && i.product.status === 'inactive'));
  });

  test('14. Offset pagination metadata and cursor pagination work accurately', async () => {
    const page1 = await apiGet('/api/v1/products?limit=2&page=1&sort_by=id&sort_order=asc');
    assert.equal(page1.status, 200);
    assert.equal(page1.body.meta?.page, 1);
    assert.equal(page1.body.meta?.limit, 2);
    assert.ok((page1.body.meta?.total as number) >= 4);
    assert.equal(page1.body.meta?.has_prev, false);
    assert.equal(page1.body.meta?.has_next, true);
    assert.ok(typeof page1.body.meta?.next_cursor === 'string');

    const cursorNext = await apiGet(
      `/api/v1/products?limit=2&sort_by=id&sort_order=asc&cursor=${encodeURIComponent(page1.body.meta!.next_cursor as string)}`
    );
    assert.equal(cursorNext.status, 200);
    const p1Ids = (page1.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    const cIds = (cursorNext.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.ok(cIds.length > 0);
    for (const id of cIds) {
      assert.ok(!p1Ids.includes(id), 'Cursor page must not repeat items from page 1');
    }
  });

  test('15. Price range filtering works and min_price > max_price returns 422 VALIDATION_ERROR', async () => {
    const valid = await apiGet(
      `/api/v1/categories/${TEST_IDS.parentCat}/products?min_price=1000000&max_price=1500000`
    );
    assert.equal(valid.status, 200);
    const ids = (valid.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.ok(ids.includes(TEST_IDS.multiChildProd));
    assert.ok(!ids.includes(TEST_IDS.directParentProd));

    const invalid = await apiGet('/api/v1/products?min_price=5000000&max_price=1000000');
    assert.equal(invalid.status, 422);
    assert.equal(invalid.body.error_code, 'VALIDATION_ERROR');
  });

  test('16. Stock filter (in_stock=true vs in_stock=false) filters accurately', async () => {
    const inStock = await apiGet(
      `/api/v1/categories/${TEST_IDS.parentCat}/products?in_stock=true`
    );
    const outStock = await apiGet(
      `/api/v1/categories/${TEST_IDS.parentCat}/products?in_stock=false`
    );
    assert.equal(inStock.status, 200);
    assert.equal(outStock.status, 200);

    const inIds = (inStock.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    const outIds = (outStock.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.ok(!inIds.includes(TEST_IDS.outOfStockProd));
    assert.deepEqual(outIds, [TEST_IDS.outOfStockProd]);
  });

  test('17. Combined Brand + Category + Keyword + Section filter on /api/v1/products', async () => {
    const res = await apiGet(
      `/api/v1/products?brand_id=makita&category_id=${TEST_IDS.parentCat}&section_code=${TEST_IDS.sectionCode}&keyword=TESTV1`
    );
    assert.equal(res.status, 200);
    const ids = (res.body.data?.products as Array<{ id: string }>).map((p) => p.id);
    assert.deepEqual(ids, [TEST_IDS.multiChildProd]);
  });

  test('18. Repeat identical query hits cache (cache_hit=true, query_count=0)', async () => {
    productCacheService.resetForTests();
    const first = await apiGet('/api/v1/brands/makita/products?limit=5&page=1');
    assert.equal(first.status, 200);
    assert.equal(first.body.meta?.cache_hit, false);

    const second = await apiGet('/api/v1/brands/makita/products?limit=5&page=1');
    assert.equal(second.status, 200);
    assert.equal(second.body.meta?.cache_hit, true);
    assert.equal(second.body.meta?.query_count, 0);
  });

  test('19. Cache invalidates after DB mutation & schedule-aware TTL clamps before upcoming end_at', async () => {
    // Seed cache first
    await apiGet(`/api/v1/homepage-sections/${TEST_IDS.sectionId}/products`);
    const beforeStats = productCacheService.getStats();
    assert.ok(beforeStats.entries > 0);

    // Trigger post-commit invalidation through mutateDb
    await mutateDb((db) => {
      const z = db.merchandisingZones.find((m) => m.id === TEST_IDS.sectionId);
      if (z) z.updatedAt = new Date().toISOString();
    });

    const afterMiss = await apiGet(`/api/v1/homepage-sections/${TEST_IDS.sectionId}/products`);
    assert.equal(afterMiss.body.meta?.cache_hit, false);

    // Schedule-aware TTL clamping check
    const nowMs = Date.now();
    const endsIn12Sec = new Date(nowMs + 12_000).toISOString();
    const clampedTtl = productCacheService.computeScheduleAwareTtlSeconds(300, [endsIn12Sec], nowMs);
    assert.equal(clampedTtl, 12);
  });

  test('20. Validation & SQL injection guard rejects unsafe inputs with 422 VALIDATION_ERROR', async () => {
    const sqliPath = await apiGet('/api/v1/brands/makita%20OR%201=1/products');
    const sqliDrop = await apiGet('/api/v1/products?keyword=test%3B%20DROP%20TABLE%20products');
    const badSort = await apiGet('/api/v1/products?sort_by=costPrice');
    const badLimit = await apiGet('/api/v1/products?limit=999');

    for (const r of [sqliPath, sqliDrop, badSort, badLimit]) {
      assert.equal(r.status, 422);
      assert.equal(r.body.success, false);
      assert.equal(r.body.error_code, 'VALIDATION_ERROR');
    }
  });

  test('21. Manual/scheduled placements return strictly ordered by position ASC, id ASC', async () => {
    const res = await apiGet(`/api/v1/homepage-sections/code/${TEST_IDS.sectionCode}/products`);
    assert.equal(res.status, 200);
    const products = res.body.data?.products as Array<{ id: string; placement: { position: number } }>;
    // multiChildProd has sortOrder=1, directParentProd has sortOrder=2
    assert.deepEqual(
      products.map((p) => p.id),
      [TEST_IDS.multiChildProd, TEST_IDS.directParentProd]
    );
    assert.equal(products[0].placement.position, 1);
    assert.equal(products[1].placement.position, 2);
  });

  test('22. Zero N+1 query count (query_count <= 4) & consolidated GET /api/v1/homepage bundle', async () => {
    productCacheService.resetForTests();
    const homeRes = await apiGet('/api/v1/homepage?limit=4');
    assert.equal(homeRes.status, 200);
    assert.equal(homeRes.body.success, true);
    assert.ok((homeRes.body.meta?.query_count as number) <= 4);
    const sections = homeRes.body.data?.sections as Array<{
      id: string;
      code: string;
      products: Array<Record<string, any>>;
    }>;
    assert.ok(sections.length >= 2);
    const testSec = sections.find((s) => s.id === TEST_IDS.sectionId);
    assert.ok(testSec, 'Active test section should appear in consolidated /api/v1/homepage');
    assert.deepEqual(
      testSec.products.map((p) => p.id),
      [TEST_IDS.multiChildProd, TEST_IDS.directParentProd]
    );
  });
});
