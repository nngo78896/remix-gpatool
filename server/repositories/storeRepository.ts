/**
 * @file server/repositories/storeRepository.ts
 * @description Unified persistence repository supporting MySQL (primary) and local JSON file fallback
 * when MySQL environment variables are not yet configured in local preview.
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import {
  AdminDatabaseSchema,
  createInitialAdminDatabase,
  createInitialArticles,
  createInitialBanners,
  createInitialVideoReviews,
  ensureCategoryTreeAndProductLinks,
  ensureMerchandisingZones,
  resolveSectionCode,
} from '../../admin_page/server/adminSeed';
import { toSlug } from '../../admin_page/utils/formatters';
import type {
  ActivityLogEntry,
  AdminBrand,
  AdminCategory,
  AdminCustomer,
  AdminEmployee,
  AdminModuleId,
  AdminOrder,
  AdminProduct,
  AdminRoleId,
  SeoFields,
  StoreSettings,
} from '../../admin_page/types/admin';
import { ensureMysqlSchema, getMysqlPool, isMysqlConfigured } from '../database/connection';
import { reconcileFlashSaleLifecycle } from '../services/flashSaleService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOCAL_DATA_DIR = path.resolve(__dirname, '../../.data');
const TMP_DATA_DIR = path.join(os.tmpdir(), 'gpa-tools-data');

let activeDataDir = LOCAL_DATA_DIR;
let fileMemoryDb: AdminDatabaseSchema | null = null;
let writeQueue: Promise<void> = Promise.resolve();
const revokedSessionIds = new Set<string>();
const cacheInvalidators = new Set<() => void>();

export function registerDbCacheInvalidator(fn: () => void): void {
  cacheInvalidators.add(fn);
}

function notifyDbCacheInvalidated(): void {
  cacheInvalidators.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore cache invalidator errors
    }
  });
}

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production';
}

function createSeedDatabaseForEnvironment(): AdminDatabaseSchema {
  const base = createInitialAdminDatabase();
  if (!isProductionEnv()) {
    return base;
  }
  // In production, preserve catalog/categories/brands/SEO/CMS defaults without seeding fake orders/customers/expenses
  return {
    ...base,
    superAdminClaimed: false,
    employees: [],
    orders: [],
    customers: [],
    suppliers: [],
    inventorySlips: [],
    coupons: [],
    campaigns: [],
    reviews: [],
    expenses: [],
    activityLogs: [],
  };
}

function toMysqlDateTime(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function fromMysqlDateTime(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  const s = String(val);
  if (s.includes('T')) return s;
  return new Date(`${s.replace(' ', 'T')}Z`).toISOString();
}

function parseJsonColumn<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'object') return raw as T;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

const COLLECTION_KEYS = [
  'brands',
  'merchandisingZones',
  'suppliers',
  'inventorySlips',
  'coupons',
  'campaigns',
  'reviews',
  'contentBlocks',
  'banners',
  'articles',
  'videoReviews',
  'seoConfig',
  'seoRedirects',
  'seoPlans',
  'expenses',
  'analyticsConfig',
  'activityLogs',
  'systemMeta',
] as const;

async function syncAllToMysql(conn: PoolConnection, db: AdminDatabaseSchema): Promise<void> {
  // 1. Admins & Employees
  await conn.execute('DELETE FROM employees');
  await conn.execute('DELETE FROM admins');
  const nowMysql = toMysqlDateTime(new Date().toISOString());
  for (const emp of db.employees) {
    const createdSql = toMysqlDateTime(emp.createdAt) ?? nowMysql;
    await conn.execute(
      `INSERT INTO employees (id, name, email, phone, role_id, password_hash, custom_permissions, is_active, last_login_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        emp.id,
        emp.name,
        emp.email,
        emp.phone || '',
        emp.roleId,
        emp.passwordHash ?? null,
        emp.customPermissions ? JSON.stringify(emp.customPermissions) : null,
        emp.isActive ? 1 : 0,
        toMysqlDateTime(emp.lastLoginAt),
        createdSql,
        nowMysql,
      ]
    );
    if (emp.roleId === 'super_admin' || emp.roleId === 'store_owner') {
      await conn.execute(
        `INSERT INTO admins (id, name, email, phone, role_id, password_hash, is_active, last_login_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          emp.id,
          emp.name,
          emp.email,
          emp.phone || '',
          emp.roleId,
          emp.passwordHash ?? null,
          emp.isActive ? 1 : 0,
          toMysqlDateTime(emp.lastLoginAt),
          createdSql,
          nowMysql,
        ]
      );
    }
  }

  // 2. Categories
  await conn.execute('SET FOREIGN_KEY_CHECKS = 0');
  await conn.execute('DELETE FROM categories');
  for (const cat of db.categories) {
    await conn.execute(
      `INSERT INTO categories (id, name, slug, parent_id, level, sort_order, image_url, description, attribute_filters, is_visible, status, seo_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cat.id,
        cat.name,
        cat.slug,
        cat.parentId ?? null,
        cat.level,
        cat.sortOrder,
        cat.imageUrl ?? null,
        cat.description ?? '',
        JSON.stringify(cat.attributeFilters ?? []),
        cat.isVisible ? 1 : 0,
        cat.isVisible ? 'active' : 'inactive',
        JSON.stringify({
          ...(cat.seo ?? {}),
          ...(cat.bannerUrl ? { categoryBannerUrl: cat.bannerUrl } : {}),
        }),
        toMysqlDateTime(cat.updatedAt) ?? nowMysql,
      ]
    );
  }

  // 2b. Brands
  await conn.execute('DELETE FROM brands');
  const brandIdBySlug = new Map<string, string>();
  for (const b of db.brands ?? []) {
    const slug = toSlug(b.slug || b.name);
    brandIdBySlug.set(slug, b.id);
    await conn.execute(
      `INSERT INTO brands (
        id, name, slug, manufacturer, origin, description, logo_url, banner_url,
        collections_json, product_groups_json, recommended_product_ids, is_featured,
        sort_order, status, seo_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        b.id,
        b.name,
        slug,
        b.manufacturer ?? '',
        b.origin ?? '',
        b.description ?? '',
        b.logoUrl ?? null,
        b.bannerUrl ?? null,
        JSON.stringify(b.collections ?? []),
        JSON.stringify(b.productGroups ?? []),
        JSON.stringify(b.recommendedProductIds ?? []),
        b.isFeatured ? 1 : 0,
        b.sortOrder ?? 0,
        'active',
        JSON.stringify(b.seo ?? {}),
        toMysqlDateTime(b.updatedAt) ?? nowMysql,
        toMysqlDateTime(b.updatedAt) ?? nowMysql,
      ]
    );
  }
  await conn.execute('SET FOREIGN_KEY_CHECKS = 1');

  // 3. Products + M:N Product-Category & Product-Brand tables
  await conn.execute('DELETE FROM product_categories');
  await conn.execute('DELETE FROM product_brands');
  await conn.execute('DELETE FROM products');
  for (const p of db.products) {
    const productBrands = Array.from(
      new Set(
        [p.brand, ...(Array.isArray(p.brands) ? p.brands : [])]
          .map((item) => item.trim())
          .filter(Boolean)
      )
    );
    const directCats = Array.isArray(p.categoryIds) && p.categoryIds.length > 0 ? p.categoryIds : [];
    const assignedCategories = Array.from(
      new Set(
        [
          ...(p.primaryCategoryId ? [p.primaryCategoryId] : []),
          ...directCats,
          ...(directCats.length === 0 && !p.primaryCategoryId && p.categoryId ? [p.categoryId] : []),
        ].filter((item): item is string => Boolean(item))
      )
    );
    const primaryCategoryId = p.primaryCategoryId || assignedCategories[0] || p.categoryId;
    const effectiveSalePrice =
      typeof p.promoPrice === 'number' && p.promoPrice > 0 ? p.promoPrice : null;

    await conn.execute(
      `INSERT INTO products (
        id, slug, sku, barcode, name, brand, brands_json, category_id, primary_category_id, category_ids, sub_category, sub_categories, power_source,
        cost_price, price, original_price, promo_price, sale_price, discount_percent,
        stock_quantity, min_stock_threshold, is_published, status, image_url, gallery_images,
        video_url, short_summary, description, specs_json, origin, warranty_months,
        weight_kg, dimensions_cm, related_product_ids, suggested_product_ids,
        sales_count, rating, review_count, variants_json, seo_json, is_demo_data,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.id,
        p.slug,
        p.sku,
        p.barcode || '',
        p.name,
        p.brand || 'GPA Tools',
        JSON.stringify(productBrands),
        p.categoryId,
        primaryCategoryId,
        JSON.stringify(assignedCategories),
        p.subCategory || '',
        JSON.stringify(p.subCategories ?? (p.subCategory ? [p.subCategory] : [])),
        p.powerSource || 'pin',
        p.costPrice ?? null,
        p.price,
        p.originalPrice ?? null,
        p.promoPrice ?? null,
        effectiveSalePrice,
        p.discountPercent ?? null,
        p.stockQuantity,
        p.minStockThreshold,
        p.isPublished ? 1 : 0,
        p.isPublished ? 'active' : 'inactive',
        p.imageUrl ?? null,
        JSON.stringify(p.galleryImages ?? []),
        p.videoUrl ?? null,
        p.shortSummary ?? '',
        p.description ?? '',
        JSON.stringify(p.specs ?? []),
        p.origin ?? 'Chính hãng',
        p.warrantyMonths ?? 12,
        p.weightKg ?? 1.5,
        p.dimensionsCm ?? '',
        JSON.stringify(p.relatedProductIds ?? []),
        JSON.stringify(p.suggestedProductIds ?? []),
        p.salesCount ?? 0,
        p.rating ?? 5,
        p.reviewCount ?? 0,
        JSON.stringify(p.variants ?? []),
        JSON.stringify({
          ...(p.seo ?? {}),
          ...(p.flashSaleActive !== undefined || p.flashSaleStartedAt || p.flashSaleEndsAt
            ? {
                __flashSaleMeta: {
                  flashSaleActive: p.flashSaleActive,
                  flashSaleStartedAt: p.flashSaleStartedAt,
                  flashSaleEndsAt: p.flashSaleEndsAt,
                  flashSaleRegularPrice: p.flashSaleRegularPrice,
                  flashSaleRegularOriginalPrice: p.flashSaleRegularOriginalPrice,
                  flashSaleRegularPromoPrice: p.flashSaleRegularPromoPrice,
                  flashSaleRegularVariantPrices: p.flashSaleRegularVariantPrices,
                },
              }
            : {}),
        }),
        p.isDemoData ? 1 : 0,
        toMysqlDateTime(p.createdAt) ?? nowMysql,
        toMysqlDateTime(p.updatedAt) ?? nowMysql,
      ]
    );

    for (const catId of assignedCategories) {
      await conn.execute(
        `INSERT INTO product_categories (product_id, category_id, is_primary)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE is_primary = VALUES(is_primary)`,
        [p.id, catId, catId === primaryCategoryId ? 1 : 0]
      );
    }

    for (const brandName of productBrands) {
      const brandSlug = toSlug(brandName);
      if (!brandSlug) continue;
      const brandId = brandIdBySlug.get(brandSlug) ?? `brand-${brandSlug}`;
      await conn.execute(
        `INSERT INTO product_brands (product_id, brand_id, brand_slug, brand_name, is_primary)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE brand_id = VALUES(brand_id), brand_name = VALUES(brand_name), is_primary = VALUES(is_primary)`,
        [p.id, brandId, brandSlug, brandName, toSlug(p.brand) === brandSlug ? 1 : 0]
      );
    }
  }

  // 4. Customers
  await conn.execute('SET FOREIGN_KEY_CHECKS = 0');
  await conn.execute('DELETE FROM customers');
  for (const c of db.customers) {
    await conn.execute(
      `INSERT INTO customers (
        id, name, phone, email, address, customer_group, company_name, tax_code,
        total_orders, total_spent, avg_order_value, loyalty_points, care_logs,
        internal_note, is_demo_data, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        c.id,
        c.name,
        c.phone,
        c.email ?? null,
        c.address ?? '',
        c.group ?? 'retail',
        c.companyName ?? null,
        c.taxCode ?? null,
        c.totalOrders ?? 0,
        c.totalSpent ?? 0,
        c.avgOrderValue ?? 0,
        c.loyaltyPoints ?? 0,
        JSON.stringify(c.careLogs ?? []),
        c.internalNote ?? '',
        c.isDemoData ? 1 : 0,
        toMysqlDateTime(c.createdAt) ?? toMysqlDateTime(new Date().toISOString()),
      ]
    );
  }

  // 5. Orders & Order Items
  await conn.execute('DELETE FROM order_items');
  await conn.execute('DELETE FROM orders');
  for (const ord of db.orders) {
    await conn.execute(
      `INSERT INTO orders (
        id, order_code, customer_id, customer_name, customer_phone, customer_email,
        shipping_address, coupon_code, discount_amount, shipping_fee,
        shipping_cost_by_store, subtotal, total, refund_amount, payment_method,
        payment_status, order_status, delivery_status, internal_note,
        assigned_employee_id, history_json, is_demo_data, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ord.id,
        ord.orderCode,
        ord.customerId || null,
        ord.customerName,
        ord.customerPhone,
        ord.customerEmail ?? null,
        ord.shippingAddress,
        ord.couponCode ?? null,
        ord.discountAmount ?? 0,
        ord.shippingFee ?? 0,
        ord.shippingCostByStore ?? 0,
        ord.subtotal ?? 0,
        ord.total ?? 0,
        ord.refundAmount ?? null,
        ord.paymentMethod,
        ord.paymentStatus,
        ord.orderStatus,
        ord.deliveryStatus ?? '',
        ord.internalNote ?? '',
        ord.assignedEmployeeId ?? null,
        JSON.stringify(ord.history ?? []),
        ord.isDemoData ? 1 : 0,
        toMysqlDateTime(ord.createdAt) ?? toMysqlDateTime(new Date().toISOString()),
        toMysqlDateTime(ord.updatedAt) ?? toMysqlDateTime(new Date().toISOString()),
      ]
    );

    for (const item of ord.items) {
      await conn.execute(
        `INSERT INTO order_items (order_id, product_id, sku, product_name, variant_label, quantity, unit_price, unit_cost)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ord.id,
          item.productId,
          item.sku,
          item.productName,
          item.variantLabel ?? '',
          item.quantity,
          item.unitPrice,
          item.unitCost ?? null,
        ]
      );
    }
  }
  await conn.execute('SET FOREIGN_KEY_CHECKS = 1');

  // 6. Settings
  await conn.execute(
    `INSERT INTO settings (setting_key, value_json, updated_at) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE value_json = VALUES(value_json), updated_at = VALUES(updated_at)`,
    ['store_settings', JSON.stringify(db.settings), nowMysql]
  );

  // 7. Merchandising Zones + Items
  await conn.execute('DELETE FROM merchandising_zone_items');
  await conn.execute('DELETE FROM merchandising_zones');
  for (const zone of db.merchandisingZones ?? []) {
    const zoneCode = zone.code || resolveSectionCode(zone.key);
    const zoneUpdatedSql = toMysqlDateTime(zone.updatedAt) ?? nowMysql;
    await conn.execute(
      `INSERT INTO merchandising_zones (
        id, zone_key, code, title, subtitle, description, scope, target_brand_slug, target_category_id,
        mode, auto_rule, max_items, sort_order, is_enabled, status, start_at, end_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        zone.id,
        zone.key,
        zoneCode,
        zone.title,
        zone.subtitle ?? '',
        zone.subtitle ?? '',
        zone.scope,
        zone.targetBrandSlug ?? null,
        zone.targetCategoryId ?? null,
        zone.mode,
        zone.autoRule,
        zone.maxItems ?? 8,
        zone.sortOrder ?? 0,
        zone.isEnabled ? 1 : 0,
        zone.isEnabled ? 'active' : 'inactive',
        toMysqlDateTime(zone.startAt),
        toMysqlDateTime(zone.endAt),
        zoneUpdatedSql,
        zoneUpdatedSql,
      ]
    );
    for (const item of zone.items ?? []) {
      await conn.execute(
        `INSERT INTO merchandising_zone_items (zone_id, product_id, sort_order, is_enabled, status, start_at, end_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE sort_order = VALUES(sort_order), is_enabled = VALUES(is_enabled), status = VALUES(status), start_at = VALUES(start_at), end_at = VALUES(end_at), updated_at = VALUES(updated_at)`,
        [
          zone.id,
          item.productId,
          item.sortOrder ?? 0,
          item.isEnabled ? 1 : 0,
          item.isEnabled ? 'active' : 'inactive',
          toMysqlDateTime(item.startAt),
          toMysqlDateTime(item.endAt),
          nowMysql,
          nowMysql,
        ]
      );
    }
  }

  // 8. Auxiliary Admin Collections
  const collectionMap: Record<(typeof COLLECTION_KEYS)[number], unknown> = {
    brands: db.brands,
    merchandisingZones: db.merchandisingZones,
    suppliers: db.suppliers,
    inventorySlips: db.inventorySlips,
    coupons: db.coupons,
    campaigns: db.campaigns,
    reviews: db.reviews,
    contentBlocks: db.contentBlocks,
    banners: db.banners,
    articles: db.articles,
    videoReviews: db.videoReviews,
    seoConfig: db.seoConfig,
    seoRedirects: db.seoRedirects,
    seoPlans: db.seoPlans,
    expenses: db.expenses,
    analyticsConfig: db.analyticsConfig,
    activityLogs: db.activityLogs,
    systemMeta: {
      version: db.version,
      superAdminClaimed: db.superAdminClaimed,
    },
  };

  for (const key of COLLECTION_KEYS) {
    await conn.execute(
      `INSERT INTO admin_collections (collection_key, payload_json, updated_at) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE payload_json = VALUES(payload_json), updated_at = VALUES(updated_at)`,
      [key, JSON.stringify(collectionMap[key]), nowMysql]
    );
  }
}

async function loadFromMysql(): Promise<AdminDatabaseSchema> {
  await ensureMysqlSchema();
  const pool = getMysqlPool();

  const [metaRows] = await pool.query<RowDataPacket[]>(
    'SELECT collection_key, payload_json FROM admin_collections'
  );

  if (metaRows.length === 0) {
    const initial = createSeedDatabaseForEnvironment();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await syncAllToMysql(conn, initial);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
    return initial;
  }

  const collections = new Map<string, unknown>();
  for (const row of metaRows) {
    collections.set(
      String(row.collection_key),
      parseJsonColumn(row.payload_json, undefined)
    );
  }

  const [empRows] = await pool.query<RowDataPacket[]>(
    'SELECT * FROM employees ORDER BY created_at DESC'
  );
  const [catRows] = await pool.query<RowDataPacket[]>(
    'SELECT * FROM categories ORDER BY sort_order ASC'
  );
  const [brandRows] = await pool.query<RowDataPacket[]>(
    'SELECT * FROM brands ORDER BY sort_order ASC'
  );
  const [prodRows] = await pool.query<RowDataPacket[]>(
    'SELECT * FROM products ORDER BY created_at DESC'
  );
  const [custRows] = await pool.query<RowDataPacket[]>(
    'SELECT * FROM customers ORDER BY created_at DESC'
  );
  const [orderRows] = await pool.query<RowDataPacket[]>(
    'SELECT * FROM orders ORDER BY created_at DESC'
  );
  const [orderItemRows] = await pool.query<RowDataPacket[]>(
    'SELECT * FROM order_items ORDER BY id ASC'
  );
  const [settingsRows] = await pool.query<RowDataPacket[]>(
    'SELECT value_json FROM settings WHERE setting_key = ?',
    ['store_settings']
  );

  const itemsByOrderId = new Map<string, AdminOrder['items']>();
  for (const row of orderItemRows) {
    const orderId = String(row.order_id);
    const list = itemsByOrderId.get(orderId) ?? [];
    list.push({
      productId: String(row.product_id),
      productName: String(row.product_name),
      variantLabel: String(row.variant_label ?? ''),
      sku: String(row.sku),
      quantity: Number(row.quantity),
      unitPrice: Number(row.unit_price),
      unitCost: row.unit_cost !== null && row.unit_cost !== undefined ? Number(row.unit_cost) : null,
      warrantyMonths: 12,
    });
    itemsByOrderId.set(orderId, list);
  }

  const employees: (AdminEmployee & { passwordHash: string | null })[] = empRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone ?? ''),
    roleId: r.role_id as AdminRoleId,
    passwordHash: r.password_hash ? String(r.password_hash) : null,
    customPermissions: parseJsonColumn(r.custom_permissions, undefined),
    isActive: Boolean(r.is_active),
    lastLoginAt: r.last_login_at ? fromMysqlDateTime(r.last_login_at) : undefined,
    createdAt: fromMysqlDateTime(r.created_at),
  }));

  const categories: AdminCategory[] = catRows.map((r) => {
    const parsedSeo = parseJsonColumn<SeoFields & { categoryBannerUrl?: string }>(r.seo_json, {
      seoTitle: `${String(r.name)} | GPA Tools`,
      metaDescription: String(r.description ?? ''),
      slug: String(r.slug),
      canonicalUrl: `/${String(r.slug)}`,
      metaRobots: 'index,follow',
      focusKeywords: [String(r.name)],
      ogTitle: String(r.name),
      ogDescription: String(r.description ?? ''),
      ogImage: '',
      imageAlt: String(r.name),
      schemaType: 'CollectionPage',
    });
    const { categoryBannerUrl, ...cleanSeo } = parsedSeo;
    return {
      id: String(r.id),
      name: String(r.name),
      slug: String(r.slug),
      parentId: r.parent_id ? String(r.parent_id) : null,
      level: Number(r.level),
      sortOrder: Number(r.sort_order),
      imageUrl: r.image_url ? String(r.image_url) : undefined,
      bannerUrl: categoryBannerUrl ? String(categoryBannerUrl) : undefined,
      description: String(r.description ?? ''),
      attributeFilters: parseJsonColumn(r.attribute_filters, []),
      isVisible: Boolean(r.is_visible),
      seo: cleanSeo,
      updatedAt: fromMysqlDateTime(r.updated_at),
    };
  });

  const products: AdminProduct[] = prodRows.map((r) => {
    const primaryCat = String(r.category_id);
    const primaryCatNodeId = r.primary_category_id ? String(r.primary_category_id) : undefined;
    const parsedCatIds = parseJsonColumn<string[]>(r.category_ids, []);
    const subCat = String(r.sub_category ?? '');
    const parsedSubCats = parseJsonColumn<string[]>(r.sub_categories, []);
    const primaryBrand = String(r.brand ?? 'GPA Tools');
    const parsedBrands = parseJsonColumn<string[]>(r.brands_json, []);
    const rawSeo = parseJsonColumn<
      SeoFields & {
        __flashSaleMeta?: {
          flashSaleActive?: boolean;
          flashSaleStartedAt?: string;
          flashSaleEndsAt?: string;
          flashSaleRegularPrice?: number;
          flashSaleRegularOriginalPrice?: number;
          flashSaleRegularPromoPrice?: number;
          flashSaleRegularVariantPrices?: AdminProduct['flashSaleRegularVariantPrices'];
        };
      }
    >(r.seo_json, {
      seoTitle: `${String(r.name)} | GPA Tools`,
      metaDescription: String(r.short_summary ?? r.name),
      slug: String(r.slug),
      canonicalUrl: `/${String(r.category_id)}/${String(r.slug)}`,
      metaRobots: 'index,follow',
      focusKeywords: [String(r.name)],
      ogTitle: String(r.name),
      ogDescription: String(r.short_summary ?? r.name),
      ogImage: r.image_url ? String(r.image_url) : '',
      imageAlt: String(r.name),
      schemaType: 'Product',
    });
    const { __flashSaleMeta, ...cleanProductSeo } = rawSeo;
    return {
    id: String(r.id),
    slug: String(r.slug),
    sku: String(r.sku),
    barcode: String(r.barcode ?? ''),
    name: String(r.name),
    brand: primaryBrand,
    brands: parsedBrands.length > 0 ? parsedBrands : [primaryBrand],
    categoryId: primaryCat,
    primaryCategoryId: primaryCatNodeId ?? primaryCat,
    categoryIds: parsedCatIds.length > 0 ? parsedCatIds : [primaryCat],
    subCategory: subCat,
    subCategories: parsedSubCats.length > 0 ? parsedSubCats : subCat ? [subCat] : [],
    powerSource: (r.power_source as AdminProduct['powerSource']) || 'pin',
    costPrice: r.cost_price !== null && r.cost_price !== undefined ? Number(r.cost_price) : null,
    price: Number(r.price),
    originalPrice: r.original_price !== null && r.original_price !== undefined ? Number(r.original_price) : undefined,
    promoPrice: r.promo_price !== null && r.promo_price !== undefined ? Number(r.promo_price) : undefined,
    discountPercent: r.discount_percent !== null && r.discount_percent !== undefined ? Number(r.discount_percent) : undefined,
    flashSaleActive: __flashSaleMeta?.flashSaleActive,
    flashSaleStartedAt: __flashSaleMeta?.flashSaleStartedAt,
    flashSaleEndsAt: __flashSaleMeta?.flashSaleEndsAt,
    flashSaleRegularPrice: __flashSaleMeta?.flashSaleRegularPrice,
    flashSaleRegularOriginalPrice: __flashSaleMeta?.flashSaleRegularOriginalPrice,
    flashSaleRegularPromoPrice: __flashSaleMeta?.flashSaleRegularPromoPrice,
    flashSaleRegularVariantPrices: __flashSaleMeta?.flashSaleRegularVariantPrices,
    stockQuantity: Number(r.stock_quantity),
    minStockThreshold: Number(r.min_stock_threshold),
    isPublished: Boolean(r.is_published),
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    galleryImages: parseJsonColumn(r.gallery_images, []),
    videoUrl: r.video_url ? String(r.video_url) : undefined,
    shortSummary: String(r.short_summary ?? ''),
    description: String(r.description ?? ''),
    specs: parseJsonColumn(r.specs_json, []),
    origin: String(r.origin ?? 'Chính hãng'),
    warrantyMonths: Number(r.warranty_months ?? 12),
    weightKg: r.weight_kg !== null && r.weight_kg !== undefined ? Number(r.weight_kg) : 1.5,
    dimensionsCm: String(r.dimensions_cm ?? ''),
    relatedProductIds: parseJsonColumn(r.related_product_ids, []),
    suggestedProductIds: parseJsonColumn(r.suggested_product_ids, []),
    salesCount: Number(r.sales_count ?? 0),
    rating: Number(r.rating ?? 5),
    reviewCount: Number(r.review_count ?? 0),
    variants: parseJsonColumn(r.variants_json, []),
    seo: cleanProductSeo,
    createdAt: fromMysqlDateTime(r.created_at),
    updatedAt: fromMysqlDateTime(r.updated_at),
    isDemoData: Boolean(r.is_demo_data),
  };
  });

  const customers: AdminCustomer[] = custRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    phone: String(r.phone),
    email: r.email ? String(r.email) : undefined,
    address: String(r.address ?? ''),
    group: (r.customer_group as AdminCustomer['group']) || 'retail',
    companyName: r.company_name ? String(r.company_name) : undefined,
    taxCode: r.tax_code ? String(r.tax_code) : undefined,
    totalOrders: Number(r.total_orders ?? 0),
    totalSpent: Number(r.total_spent ?? 0),
    avgOrderValue: Number(r.avg_order_value ?? 0),
    loyaltyPoints: Number(r.loyalty_points ?? 0),
    careLogs: parseJsonColumn(r.care_logs, []),
    internalNote: String(r.internal_note ?? ''),
    createdAt: fromMysqlDateTime(r.created_at),
    isDemoData: Boolean(r.is_demo_data),
  }));

  const orders: AdminOrder[] = orderRows.map((r) => ({
    id: String(r.id),
    orderCode: String(r.order_code),
    createdAt: fromMysqlDateTime(r.created_at),
    updatedAt: fromMysqlDateTime(r.updated_at),
    customerId: String(r.customer_id ?? ''),
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone),
    customerEmail: r.customer_email ? String(r.customer_email) : undefined,
    shippingAddress: String(r.shipping_address),
    items: itemsByOrderId.get(String(r.id)) ?? [],
    couponCode: r.coupon_code ? String(r.coupon_code) : undefined,
    discountAmount: Number(r.discount_amount ?? 0),
    shippingFee: Number(r.shipping_fee ?? 0),
    shippingCostByStore: Number(r.shipping_cost_by_store ?? 0),
    subtotal: Number(r.subtotal ?? 0),
    total: Number(r.total ?? 0),
    refundAmount: r.refund_amount !== null && r.refund_amount !== undefined ? Number(r.refund_amount) : undefined,
    paymentMethod: r.payment_method as AdminOrder['paymentMethod'],
    paymentStatus: r.payment_status as AdminOrder['paymentStatus'],
    orderStatus: r.order_status as AdminOrder['orderStatus'],
    deliveryStatus: String(r.delivery_status ?? ''),
    internalNote: String(r.internal_note ?? ''),
    assignedEmployeeId: r.assigned_employee_id ? String(r.assigned_employee_id) : undefined,
    history: parseJsonColumn(r.history_json, []),
    isDemoData: Boolean(r.is_demo_data),
  }));

  const fallback = createSeedDatabaseForEnvironment();
  const systemMeta = (collections.get('systemMeta') as { version?: number; superAdminClaimed?: boolean } | undefined) ?? {};
  const settings: StoreSettings =
    settingsRows.length > 0
      ? parseJsonColumn(settingsRows[0].value_json, fallback.settings)
      : fallback.settings;

  const sqlBrands: AdminBrand[] = brandRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    manufacturer: String(r.manufacturer ?? ''),
    origin: String(r.origin ?? ''),
    description: String(r.description ?? ''),
    logoUrl: r.logo_url ? String(r.logo_url) : undefined,
    bannerUrl: r.banner_url ? String(r.banner_url) : undefined,
    collections: parseJsonColumn(r.collections_json, []),
    productGroups: parseJsonColumn(r.product_groups_json, []),
    recommendedProductIds: parseJsonColumn(r.recommended_product_ids, []),
    isFeatured: Boolean(r.is_featured),
    sortOrder: Number(r.sort_order ?? 0),
    seo: parseJsonColumn(r.seo_json, {
      seoTitle: `${String(r.name)} | GPA Tools`,
      metaDescription: String(r.description ?? ''),
      slug: String(r.slug),
      canonicalUrl: `/mua-sam-theo-thuong-hieu/${String(r.slug)}`,
      metaRobots: 'index,follow',
      focusKeywords: [String(r.name)],
      ogTitle: String(r.name),
      ogDescription: String(r.description ?? ''),
      ogImage: '',
      imageAlt: String(r.name),
      schemaType: 'CollectionPage',
    }),
    updatedAt: fromMysqlDateTime(r.updated_at),
  }));

  const assembled: AdminDatabaseSchema = {
    version: systemMeta.version ?? 1,
    superAdminClaimed: Boolean(systemMeta.superAdminClaimed) || employees.some((e) => e.roleId === 'super_admin' && Boolean(e.passwordHash)),
    employees,
    products: products.length > 0 ? products : fallback.products,
    categories: categories.length > 0 ? categories : fallback.categories,
    brands:
      sqlBrands.length > 0
        ? sqlBrands
        : ((collections.get('brands') as AdminDatabaseSchema['brands']) ?? fallback.brands),
    merchandisingZones:
      (collections.get('merchandisingZones') as AdminDatabaseSchema['merchandisingZones']) ??
      fallback.merchandisingZones,
    orders,
    customers,
    suppliers: (collections.get('suppliers') as AdminDatabaseSchema['suppliers']) ?? [],
    inventorySlips: (collections.get('inventorySlips') as AdminDatabaseSchema['inventorySlips']) ?? [],
    coupons: (collections.get('coupons') as AdminDatabaseSchema['coupons']) ?? [],
    campaigns: (collections.get('campaigns') as AdminDatabaseSchema['campaigns']) ?? [],
    reviews: (collections.get('reviews') as AdminDatabaseSchema['reviews']) ?? [],
    contentBlocks: (collections.get('contentBlocks') as AdminDatabaseSchema['contentBlocks']) ?? fallback.contentBlocks,
    banners: (collections.get('banners') as AdminDatabaseSchema['banners']) ?? fallback.banners,
    articles: (collections.get('articles') as AdminDatabaseSchema['articles']) ?? fallback.articles,
    videoReviews: (collections.get('videoReviews') as AdminDatabaseSchema['videoReviews']) ?? fallback.videoReviews,
    seoConfig: (collections.get('seoConfig') as AdminDatabaseSchema['seoConfig']) ?? fallback.seoConfig,
    seoRedirects: (collections.get('seoRedirects') as AdminDatabaseSchema['seoRedirects']) ?? fallback.seoRedirects,
    seoPlans: (collections.get('seoPlans') as AdminDatabaseSchema['seoPlans']) ?? [],
    expenses: (collections.get('expenses') as AdminDatabaseSchema['expenses']) ?? [],
    analyticsConfig: (collections.get('analyticsConfig') as AdminDatabaseSchema['analyticsConfig']) ?? fallback.analyticsConfig,
    activityLogs: (collections.get('activityLogs') as AdminDatabaseSchema['activityLogs']) ?? [],
    settings,
  };
  ensureCategoryTreeAndProductLinks(assembled);
  if (reconcileFlashSaleLifecycle(assembled)) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await syncAllToMysql(conn, assembled);
      await conn.commit();
      notifyDbCacheInvalidated();
    } catch {
      await conn.rollback();
    } finally {
      conn.release();
    }
  }
  return assembled;
}

function getFileDbPath(): string {
  return path.join(activeDataDir, 'gpa-admin-db.json');
}

export function getUploadsDir(): string {
  return path.join(activeDataDir, 'uploads');
}

async function persistToFile(db: AdminDatabaseSchema): Promise<void> {
  try {
    await fs.mkdir(activeDataDir, { recursive: true });
    const target = getFileDbPath();
    const tempPath = `${target}.${Date.now()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(db, null, 2), 'utf8');
    await fs.rename(tempPath, target);
  } catch {
    if (activeDataDir !== TMP_DATA_DIR) {
      activeDataDir = TMP_DATA_DIR;
      await fs.mkdir(activeDataDir, { recursive: true });
      const target = getFileDbPath();
      const tempPath = `${target}.${Date.now()}.tmp`;
      await fs.writeFile(tempPath, JSON.stringify(db, null, 2), 'utf8');
      await fs.rename(tempPath, target);
    }
  }
}

async function loadFromFile(): Promise<AdminDatabaseSchema> {
  if (fileMemoryDb) {
    if (reconcileFlashSaleLifecycle(fileMemoryDb)) {
      await persistToFile(fileMemoryDb);
      notifyDbCacheInvalidated();
    }
    return fileMemoryDb;
  }

  const candidates = [path.join(LOCAL_DATA_DIR, 'gpa-admin-db.json'), path.join(TMP_DATA_DIR, 'gpa-admin-db.json')];
  for (const candidate of candidates) {
    try {
      const raw = await fs.readFile(candidate, 'utf8');
      const parsed = JSON.parse(raw) as AdminDatabaseSchema;
      if (parsed && typeof parsed.version === 'number' && Array.isArray(parsed.products)) {
        let migrated = false;
        if (!Array.isArray(parsed.banners)) {
          parsed.banners = createInitialBanners();
          migrated = true;
        }
        if (!Array.isArray(parsed.articles)) {
          parsed.articles = createInitialArticles(parsed.products);
          migrated = true;
        }
        if (!Array.isArray(parsed.videoReviews)) {
          parsed.videoReviews = createInitialVideoReviews(parsed.products);
          migrated = true;
        }
        if (!Array.isArray(parsed.seoPlans)) {
          parsed.seoPlans = [];
          migrated = true;
        }
        if (!Array.isArray(parsed.merchandisingZones)) {
          parsed.merchandisingZones = [];
          migrated = true;
        }
        if (ensureCategoryTreeAndProductLinks(parsed)) {
          migrated = true;
        }
        if (ensureMerchandisingZones(parsed)) {
          migrated = true;
        }
        if (reconcileFlashSaleLifecycle(parsed)) {
          migrated = true;
        }
        fileMemoryDb = parsed;
        if (migrated) {
          await persistToFile(fileMemoryDb);
        }
        return fileMemoryDb;
      }
    } catch {
      // Try next path or seed initial DB
    }
  }

  fileMemoryDb = createSeedDatabaseForEnvironment();
  reconcileFlashSaleLifecycle(fileMemoryDb);
  await persistToFile(fileMemoryDb);
  return fileMemoryDb;
}

export async function getDb(): Promise<AdminDatabaseSchema> {
  if (isMysqlConfigured()) {
    try {
      return await loadFromMysql();
    } catch (err) {
      console.warn('[AI Studio] MySQL connection failed — using local/in-memory store fallback:', err instanceof Error ? err.message : err);
    }
  }
  return loadFromFile();
}

export async function mutateDb<T>(
  mutator: (db: AdminDatabaseSchema) => T | Promise<T>
): Promise<T> {
  let result!: T;
  writeQueue = writeQueue.then(async () => {
    if (isMysqlConfigured()) {
      try {
        const db = await loadFromMysql();
        result = await mutator(db);
        const pool = getMysqlPool();
        const conn = await pool.getConnection();
        try {
          await conn.beginTransaction();
          await syncAllToMysql(conn, db);
          await conn.commit();
        } catch (err) {
          await conn.rollback();
          throw err;
        } finally {
          conn.release();
        }
        notifyDbCacheInvalidated();
        return;
      } catch (err) {
        console.warn('[AI Studio] MySQL mutation failed — falling back to local/in-memory store:', err instanceof Error ? err.message : err);
      }
    }

    const db = await loadFromFile();
    result = await mutator(db);
    await persistToFile(db);
    notifyDbCacheInvalidated();
  });
  await writeQueue;
  return result;
}

export async function restoreDbFromBackup(backup: AdminDatabaseSchema): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    if (isMysqlConfigured()) {
      await ensureMysqlSchema();
      const pool = getMysqlPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await syncAllToMysql(conn, backup);
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      notifyDbCacheInvalidated();
      return;
    }

    fileMemoryDb = backup;
    await persistToFile(fileMemoryDb);
    notifyDbCacheInvalidated();
  });
  await writeQueue;
}

export async function recordAdminSession(
  sessionId: string,
  adminId: string,
  roleId: AdminRoleId,
  isEnvSuperAdmin: boolean,
  expiresAtMs: number
): Promise<void> {
  if (!isMysqlConfigured()) return;
  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    await pool.execute(
      `INSERT INTO admin_sessions (id, admin_id, role_id, is_env_super_admin, revoked, expires_at, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)
       ON DUPLICATE KEY UPDATE revoked = 0, expires_at = VALUES(expires_at)`,
      [
        sessionId,
        adminId,
        roleId,
        isEnvSuperAdmin ? 1 : 0,
        toMysqlDateTime(new Date(expiresAtMs).toISOString()),
        toMysqlDateTime(new Date().toISOString()),
      ]
    );
  } catch {
    // Do not block login if session tracking table insert fails on transient network hiccup
  }
}

export async function revokeAdminSession(sessionId: string): Promise<void> {
  revokedSessionIds.add(sessionId);
  if (!isMysqlConfigured()) return;
  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    await pool.execute('UPDATE admin_sessions SET revoked = 1 WHERE id = ?', [sessionId]);
  } catch {
    // Ignore transient failure; in-memory revocation still applies
  }
}

export async function isAdminSessionRevoked(sessionId: string): Promise<boolean> {
  if (revokedSessionIds.has(sessionId)) return true;
  if (!isMysqlConfigured()) return false;
  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT revoked, expires_at FROM admin_sessions WHERE id = ? LIMIT 1',
      [sessionId]
    );
    if (rows.length === 0) return false;
    const row = rows[0];
    if (Boolean(row.revoked)) return true;
    const exp = new Date(fromMysqlDateTime(row.expires_at)).getTime();
    return Number.isNaN(exp) || Date.now() > exp;
  } catch {
    return false;
  }
}

export function appendActivityLog(
  db: AdminDatabaseSchema,
  entry: {
    actorId: string;
    actorName: string;
    actorRole: AdminRoleId;
    action: string;
    module: AdminModuleId | 'auth';
    targetId?: string;
    targetLabel?: string;
    detail: string;
    severity?: ActivityLogEntry['severity'];
  }
): void {
  const logItem: ActivityLogEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    actorId: entry.actorId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    action: entry.action,
    module: entry.module,
    targetId: entry.targetId,
    targetLabel: entry.targetLabel,
    detail: entry.detail,
    severity: entry.severity ?? 'info',
  };
  db.activityLogs.unshift(logItem);
  if (db.activityLogs.length > 500) {
    db.activityLogs = db.activityLogs.slice(0, 500);
  }
}
