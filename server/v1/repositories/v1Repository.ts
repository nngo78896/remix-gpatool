/**
 * @file server/v1/repositories/v1Repository.ts
 * @description Dual-engine data access layer for `/api/v1/*`:
 * - Uses parameterized MySQL 8+ queries (`WITH RECURSIVE` CTE + `EXISTS` M:N filters + batch `IN` eager loading) when MySQL is configured.
 * - Uses identically structured batch in-memory/file queries via `getDb()` when MySQL is unconfigured.
 * Guarantees 0 duplicate products and 0 N+1 queries.
 */

import type { RowDataPacket } from 'mysql2/promise';
import { resolveSectionCode } from '../../../admin_page/server/adminSeed';
import type {
  AdminBrand,
  AdminCategory,
  AdminProduct,
  MerchandisingPlacementItem,
  MerchandisingZone,
} from '../../../admin_page/types/admin';
import { toSlug } from '../../../admin_page/utils/formatters';
import { getMysqlPool, isMysqlConfigured } from '../../database/connection';
import { getDb } from '../../repositories/storeRepository';
import type {
  AdminSectionProductsQuery,
  AllowedSortBy,
  BrandSummaryDTO,
  CategorySummaryDTO,
  HomepageSectionDTO,
  PlacementDTO,
  ProductListDTO,
  SortOrder,
} from '../types/v1';
import { computeScheduleStatus, formatUtcIso, isWithinUtcWindow } from '../utils/response';
import { mapBrandToSummaryDto, mapCategoryToSummaryDto, mapPlacementToDto, mapProductToListDto } from '../mappers/productDtoMapper';

export interface QueryInstrumentation {
  queryCount: number;
}

export interface ProductFilterCriteria {
  brandIdOrSlug?: string;
  categoryIds?: string[];
  sectionId?: string;
  sectionCode?: string;
  onlyActiveProduct?: boolean;
  statusFilter?: 'active' | 'inactive';
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  keyword?: string;
  sortBy: AllowedSortBy;
  sortOrder: SortOrder;
  page: number;
  limit: number;
  cursor?: string;
}

export interface ProductQueryResult {
  items: ProductListDTO[];
  total: number;
  nextCursor: string | null;
  queryCount: number;
}

export interface SectionPlacementRow {
  product: ProductListDTO;
  placement: PlacementDTO;
}

export interface AdminSectionProductsResult {
  section: HomepageSectionDTO;
  items: SectionPlacementRow[];
  total: number;
  queryCount: number;
}

export interface CatalogSnapshot {
  products: AdminProduct[];
  categories: AdminCategory[];
  brands: AdminBrand[];
  zones: MerchandisingZone[];
  brandsBySlug: Map<string, AdminBrand>;
  brandsById: Map<string, AdminBrand>;
  categoriesById: Map<string, AdminCategory>;
  categoriesBySlug: Map<string, AdminCategory>;
}

const MYSQL_SORT_COLUMN_MAP: Record<AllowedSortBy, string> = {
  id: 'p.id',
  name: 'p.name',
  price: 'COALESCE(NULLIF(p.sale_price, 0), NULLIF(p.promo_price, 0), p.price)',
  sale_price: 'COALESCE(NULLIF(p.sale_price, 0), NULLIF(p.promo_price, 0), p.price)',
  stock_quantity: 'p.stock_quantity',
  created_at: 'p.created_at',
  sales_count: 'p.sales_count',
  rating: 'p.rating',
  position: 'p.sales_count',
};

function encodeCursor(sortValue: string | number, id: string): string {
  return Buffer.from(JSON.stringify({ v: sortValue, id }), 'utf8').toString('base64url');
}

function decodeCursor(cursor?: string): { v: string | number; id: string } | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      v?: unknown;
      id?: unknown;
    };
    if (
      parsed &&
      (typeof parsed.v === 'string' || typeof parsed.v === 'number') &&
      typeof parsed.id === 'string' &&
      parsed.id.length > 0
    ) {
      return { v: parsed.v, id: parsed.id };
    }
    return null;
  } catch {
    return null;
  }
}

function effectivePrice(p: AdminProduct): number {
  if (typeof p.promoPrice === 'number' && p.promoPrice > 0 && p.promoPrice < p.price) {
    return p.promoPrice;
  }
  return p.price;
}

function getSortValue(p: AdminProduct, sortBy: AllowedSortBy): string | number {
  switch (sortBy) {
    case 'id':
      return p.id;
    case 'name':
      return p.name.toLowerCase();
    case 'price':
    case 'sale_price':
      return effectivePrice(p);
    case 'stock_quantity':
      return p.stockQuantity;
    case 'created_at':
      return new Date(p.createdAt).getTime() || 0;
    case 'rating':
      return p.rating;
    case 'sales_count':
    case 'position':
    default:
      return p.salesCount;
  }
}

function compareSortTuple(
  aVal: string | number,
  aId: string,
  bVal: string | number,
  bId: string,
  order: SortOrder
): number {
  let cmp = 0;
  if (typeof aVal === 'number' && typeof bVal === 'number') {
    cmp = aVal - bVal;
  } else {
    cmp = String(aVal).localeCompare(String(bVal), 'vi');
  }
  if (cmp !== 0) {
    return order === 'asc' ? cmp : -cmp;
  }
  return order === 'asc' ? aId.localeCompare(bId) : bId.localeCompare(aId);
}

export class V1Repository {
  private async getSnapshot(tracker?: QueryInstrumentation): Promise<CatalogSnapshot> {
    if (tracker) tracker.queryCount += 1;
    const db = await getDb();
    const brandsBySlug = new Map<string, AdminBrand>();
    const brandsById = new Map<string, AdminBrand>();
    for (const b of db.brands ?? []) {
      const slug = toSlug(b.slug || b.name);
      brandsBySlug.set(slug, b);
      brandsById.set(b.id, b);
    }

    const categoriesById = new Map<string, AdminCategory>();
    const categoriesBySlug = new Map<string, AdminCategory>();
    for (const c of db.categories ?? []) {
      categoriesById.set(c.id, c);
      categoriesBySlug.set(toSlug(c.slug || c.name), c);
    }

    const zones = (db.merchandisingZones ?? []).map((z) => ({
      ...z,
      code: z.code || resolveSectionCode(z.key),
    }));

    return {
      products: db.products ?? [],
      categories: db.categories ?? [],
      brands: db.brands ?? [],
      zones,
      brandsBySlug,
      brandsById,
      categoriesById,
      categoriesBySlug,
    };
  }

  public async findBrand(
    brandIdOrSlug: string,
    tracker?: QueryInstrumentation
  ): Promise<BrandSummaryDTO | null> {
    const token = brandIdOrSlug.trim();
    const slugToken = toSlug(token);

    if (isMysqlConfigured()) {
      try {
        const pool = getMysqlPool();
        if (tracker) tracker.queryCount += 1;
        const [rows] = await pool.query<RowDataPacket[]>(
          'SELECT id, name, slug, logo_url, origin, status FROM brands WHERE id = ? OR slug = ? LIMIT 1',
          [token, slugToken]
        );
        if (rows.length > 0) {
          const r = rows[0];
          return {
            id: String(r.id),
            name: String(r.name),
            slug: String(r.slug),
            logo_url: r.logo_url ? String(r.logo_url) : null,
            origin: r.origin ? String(r.origin) : undefined,
            status: r.status === 'inactive' ? 'inactive' : 'active',
          };
        }
      } catch {
        // Fallback to snapshot
      }
    }

    const snap = await this.getSnapshot(tracker);
    const matched = snap.brandsById.get(token) ?? snap.brandsBySlug.get(slugToken);
    return matched ? mapBrandToSummaryDto(matched) : null;
  }

  public async findCategory(
    categoryIdOrSlug: string,
    tracker?: QueryInstrumentation
  ): Promise<CategorySummaryDTO | null> {
    const token = categoryIdOrSlug.trim();
    const slugToken = toSlug(token);
    const snap = await this.getSnapshot(tracker);
    const matched = snap.categoriesById.get(token) ?? snap.categoriesBySlug.get(slugToken);
    return matched ? mapCategoryToSummaryDto(matched) : null;
  }

  public async getAllCategoriesFlat(tracker?: QueryInstrumentation): Promise<AdminCategory[]> {
    if (isMysqlConfigured()) {
      try {
        const pool = getMysqlPool();
        if (tracker) tracker.queryCount += 1;
        const [rows] = await pool.query<RowDataPacket[]>(
          'SELECT id, name, slug, parent_id, level, sort_order, image_url, description, is_visible, updated_at FROM categories ORDER BY sort_order ASC'
        );
        if (rows.length > 0) {
          return rows.map((r) => ({
            id: String(r.id),
            name: String(r.name),
            slug: String(r.slug),
            parentId: r.parent_id ? String(r.parent_id) : null,
            level: Number(r.level ?? 1),
            sortOrder: Number(r.sort_order ?? 0),
            imageUrl: r.image_url ? String(r.image_url) : undefined,
            description: String(r.description ?? ''),
            attributeFilters: [],
            isVisible: Boolean(r.is_visible),
            seo: {
              seoTitle: String(r.name),
              metaDescription: '',
              slug: String(r.slug),
              canonicalUrl: `/${String(r.slug)}`,
              metaRobots: 'index,follow',
              focusKeywords: [],
              ogTitle: String(r.name),
              ogDescription: '',
              ogImage: '',
              imageAlt: String(r.name),
              schemaType: 'CollectionPage',
            },
            updatedAt: r.updated_at ? new Date(String(r.updated_at)).toISOString() : new Date().toISOString(),
          }));
        }
      } catch {
        // Fallback to snapshot
      }
    }
    const snap = await this.getSnapshot(tracker);
    return snap.categories;
  }

  /**
   * Resolves a category node and all descendants using MySQL 8 `WITH RECURSIVE` CTE
   * (or BFS tree traversal on local store when MySQL is unavailable).
   */
  public async getCategoryAndDescendantIds(
    rootCategoryId: string,
    includeDescendants: boolean,
    tracker?: QueryInstrumentation
  ): Promise<string[]> {
    if (!includeDescendants) {
      return [rootCategoryId];
    }

    if (isMysqlConfigured()) {
      try {
        const pool = getMysqlPool();
        if (tracker) tracker.queryCount += 1;
        const [rows] = await pool.query<RowDataPacket[]>(
          `WITH RECURSIVE cat_tree AS (
             SELECT id FROM categories WHERE id = ?
             UNION ALL
             SELECT c.id FROM categories c
             INNER JOIN cat_tree ct ON c.parent_id = ct.id
           )
           SELECT id FROM cat_tree`,
          [rootCategoryId]
        );
        if (rows.length > 0) {
          return rows.map((r) => String(r.id));
        }
      } catch {
        // Fallback to BFS over categories
      }
    }

    const categories = await this.getAllCategoriesFlat(tracker);
    const childrenByParent = new Map<string, string[]>();
    for (const c of categories) {
      if (!c.parentId) continue;
      const list = childrenByParent.get(c.parentId) ?? [];
      list.push(c.id);
      childrenByParent.set(c.parentId, list);
    }

    const visited = new Set<string>([rootCategoryId]);
    const queue = [rootCategoryId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const kids = childrenByParent.get(curr) ?? [];
      for (const kid of kids) {
        if (!visited.has(kid)) {
          visited.add(kid);
          queue.push(kid);
        }
      }
    }
    return Array.from(visited);
  }

  /**
   * Executes unified filtered product queries with zero N+1 queries and zero duplicate rows.
   */
  public async queryProducts(
    criteria: ProductFilterCriteria,
    tracker?: QueryInstrumentation
  ): Promise<ProductQueryResult> {
    if (isMysqlConfigured()) {
      try {
        return await this.queryProductsMysql(criteria, tracker);
      } catch {
        // Fallback seamlessly to snapshot engine if MySQL is unreachable
      }
    }

    const snap = await this.getSnapshot(tracker);
    const nowMs = Date.now();

    let resolvedSectionProductIds: Set<string> | null = null;
    if (criteria.sectionId || criteria.sectionCode) {
      const matchedZone = snap.zones.find((z) => {
        if (criteria.sectionId && (z.id === criteria.sectionId || z.key === criteria.sectionId)) {
          return true;
        }
        if (criteria.sectionCode) {
          return (
            z.code === criteria.sectionCode ||
            z.key === criteria.sectionCode ||
            z.key === criteria.sectionCode.replace(/_/g, '-')
          );
        }
        return false;
      });
      if (!matchedZone || !matchedZone.isEnabled || !isWithinUtcWindow(matchedZone.startAt, matchedZone.endAt, nowMs)) {
        return { items: [], total: 0, nextCursor: null, queryCount: tracker?.queryCount ?? 1 };
      }
      resolvedSectionProductIds = new Set(
        (matchedZone.items ?? [])
          .filter((it) => it.isEnabled && isWithinUtcWindow(it.startAt, it.endAt, nowMs))
          .map((it) => it.productId)
      );
    }

    let brandFilterSlug: string | undefined;
    let brandFilterNameLower: string | undefined;
    if (criteria.brandIdOrSlug) {
      const matchedBrand =
        snap.brandsById.get(criteria.brandIdOrSlug) ??
        snap.brandsBySlug.get(toSlug(criteria.brandIdOrSlug));
      brandFilterSlug = matchedBrand ? toSlug(matchedBrand.slug || matchedBrand.name) : toSlug(criteria.brandIdOrSlug);
      brandFilterNameLower = matchedBrand?.name.toLowerCase();
    }

    const categorySet = criteria.categoryIds ? new Set(criteria.categoryIds) : null;
    const kw = criteria.keyword?.trim().toLowerCase();

    const filtered = snap.products.filter((p) => {
      const pStatus = p.isPublished ? 'active' : 'inactive';
      if (criteria.onlyActiveProduct && pStatus !== 'active') return false;
      if (criteria.statusFilter && pStatus !== criteria.statusFilter) return false;

      if (brandFilterSlug) {
        const productBrands = Array.from(new Set([p.brand, ...(p.brands ?? [])].filter(Boolean)));
        const matchesBrand = productBrands.some(
          (b) => toSlug(b) === brandFilterSlug || (brandFilterNameLower && b.toLowerCase() === brandFilterNameLower)
        );
        if (!matchesBrand) return false;
      }

      if (categorySet) {
        const directCats =
          Array.isArray(p.categoryIds) && p.categoryIds.length > 0
            ? p.categoryIds
            : [p.primaryCategoryId || p.categoryId].filter(Boolean);
        if (!directCats.some((id) => categorySet.has(id))) return false;
      }

      if (resolvedSectionProductIds && !resolvedSectionProductIds.has(p.id)) {
        return false;
      }

      const price = effectivePrice(p);
      if (criteria.minPrice !== undefined && price < criteria.minPrice) return false;
      if (criteria.maxPrice !== undefined && price > criteria.maxPrice) return false;

      if (criteria.inStock === true && p.stockQuantity <= 0) return false;
      if (criteria.inStock === false && p.stockQuantity > 0) return false;

      if (kw) {
        const hay = `${p.name} ${p.sku} ${p.brand} ${(p.brands ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }

      return true;
    });

    filtered.sort((a, b) =>
      compareSortTuple(
        getSortValue(a, criteria.sortBy),
        a.id,
        getSortValue(b, criteria.sortBy),
        b.id,
        criteria.sortOrder
      )
    );

    const total = filtered.length;
    const parsedCursor = decodeCursor(criteria.cursor);
    let paged: AdminProduct[];
    let hasMoreAfterSlice = false;

    if (parsedCursor) {
      const afterCursor = filtered.filter((p) => {
        const cmp = compareSortTuple(
          getSortValue(p, criteria.sortBy),
          p.id,
          parsedCursor.v,
          parsedCursor.id,
          criteria.sortOrder
        );
        return cmp > 0;
      });
      paged = afterCursor.slice(0, criteria.limit);
      hasMoreAfterSlice = afterCursor.length > criteria.limit;
    } else {
      const offset = (criteria.page - 1) * criteria.limit;
      paged = filtered.slice(offset, offset + criteria.limit);
      hasMoreAfterSlice = offset + paged.length < total;
    }

    const lastItem = paged[paged.length - 1];
    const nextCursor =
      hasMoreAfterSlice && lastItem
        ? encodeCursor(getSortValue(lastItem, criteria.sortBy), lastItem.id)
        : null;

    const dtos = paged.map((p) =>
      mapProductToListDto(p, snap.brandsBySlug, snap.categoriesById)
    );

    return {
      items: dtos,
      total,
      nextCursor,
      queryCount: tracker?.queryCount ?? 1,
    };
  }

  private async queryProductsMysql(
    criteria: ProductFilterCriteria,
    tracker?: QueryInstrumentation
  ): Promise<ProductQueryResult> {
    const pool = getMysqlPool();
    const where: string[] = [];
    const params: unknown[] = [];

    if (criteria.onlyActiveProduct) {
      where.push(`p.status = 'active'`);
    } else if (criteria.statusFilter) {
      where.push('p.status = ?');
      params.push(criteria.statusFilter);
    }

    if (criteria.brandIdOrSlug) {
      const slug = toSlug(criteria.brandIdOrSlug);
      where.push(
        `EXISTS (SELECT 1 FROM product_brands pb WHERE pb.product_id = p.id AND (pb.brand_id = ? OR pb.brand_slug = ?))`
      );
      params.push(criteria.brandIdOrSlug, slug);
    }

    if (criteria.categoryIds && criteria.categoryIds.length > 0) {
      const placeholders = criteria.categoryIds.map(() => '?').join(',');
      where.push(
        `EXISTS (SELECT 1 FROM product_categories pc WHERE pc.product_id = p.id AND pc.category_id IN (${placeholders}))`
      );
      params.push(...criteria.categoryIds);
    }

    if (criteria.sectionId || criteria.sectionCode) {
      const sectionCond = criteria.sectionId
        ? '(mz.id = ? OR mz.zone_key = ?)'
        : '(mz.code = ? OR mz.zone_key = ?)';
      const sectionVal = criteria.sectionId ?? criteria.sectionCode!;
      where.push(
        `EXISTS (
           SELECT 1 FROM merchandising_zone_items mzi
           INNER JOIN merchandising_zones mz ON mz.id = mzi.zone_id
           WHERE mzi.product_id = p.id
             AND ${sectionCond}
             AND mz.status = 'active'
             AND mzi.status = 'active'
             AND (mz.start_at IS NULL OR mz.start_at <= UTC_TIMESTAMP())
             AND (mz.end_at IS NULL OR mz.end_at >= UTC_TIMESTAMP())
             AND (mzi.start_at IS NULL OR mzi.start_at <= UTC_TIMESTAMP())
             AND (mzi.end_at IS NULL OR mzi.end_at >= UTC_TIMESTAMP())
         )`
      );
      params.push(sectionVal, sectionVal);
    }

    const effectivePriceExpr =
      'COALESCE(NULLIF(p.sale_price, 0), NULLIF(p.promo_price, 0), p.price)';
    if (criteria.minPrice !== undefined) {
      where.push(`${effectivePriceExpr} >= ?`);
      params.push(criteria.minPrice);
    }
    if (criteria.maxPrice !== undefined) {
      where.push(`${effectivePriceExpr} <= ?`);
      params.push(criteria.maxPrice);
    }

    if (criteria.inStock === true) {
      where.push('p.stock_quantity > 0');
    } else if (criteria.inStock === false) {
      where.push('p.stock_quantity <= 0');
    }

    if (criteria.keyword) {
      where.push('(p.name LIKE ? OR p.sku LIKE ? OR p.brand LIKE ?)');
      const like = `%${criteria.keyword}%`;
      params.push(like, like, like);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const sortExpr = MYSQL_SORT_COLUMN_MAP[criteria.sortBy] ?? 'p.sales_count';
    const orderDir = criteria.sortOrder === 'asc' ? 'ASC' : 'DESC';

    if (tracker) tracker.queryCount += 1;
    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM products p ${whereSql}`,
      params
    );
    const total = Number(countRows[0]?.total ?? 0);
    if (total === 0) {
      return { items: [], total: 0, nextCursor: null, queryCount: tracker?.queryCount ?? 1 };
    }

    const parsedCursor = decodeCursor(criteria.cursor);
    const dataWhere = [...where];
    const dataParams = [...params];
    if (parsedCursor) {
      const op = orderDir === 'ASC' ? '>' : '<';
      dataWhere.push(`(${sortExpr} ${op} ? OR (${sortExpr} = ? AND p.id ${op} ?))`);
      dataParams.push(parsedCursor.v, parsedCursor.v, parsedCursor.id);
    }
    const dataWhereSql = dataWhere.length > 0 ? `WHERE ${dataWhere.join(' AND ')}` : '';
    const offset = parsedCursor ? 0 : (criteria.page - 1) * criteria.limit;

    if (tracker) tracker.queryCount += 1;
    const [prodRows] = await pool.query<RowDataPacket[]>(
      `SELECT p.id, p.sku, p.name, p.slug, p.price, p.sale_price, p.promo_price,
              p.image_url, p.status, p.stock_quantity, p.sales_count, p.rating,
              p.brand, p.primary_category_id, p.category_id, p.created_at
       FROM products p
       ${dataWhereSql}
       ORDER BY ${sortExpr} ${orderDir}, p.id ${orderDir}
       LIMIT ? OFFSET ?`,
      [...dataParams, criteria.limit, offset]
    );

    if (prodRows.length === 0) {
      return { items: [], total, nextCursor: null, queryCount: tracker?.queryCount ?? 2 };
    }

    const productIds = prodRows.map((r) => String(r.id));
    const inPlaceholders = productIds.map(() => '?').join(',');

    if (tracker) tracker.queryCount += 1;
    const [pbRows] = await pool.query<RowDataPacket[]>(
      `SELECT pb.product_id, pb.brand_id, pb.brand_slug, pb.brand_name, pb.is_primary,
              b.logo_url, b.origin, b.status AS brand_status
       FROM product_brands pb
       LEFT JOIN brands b ON b.id = pb.brand_id OR b.slug = pb.brand_slug
       WHERE pb.product_id IN (${inPlaceholders})`,
      productIds
    );

    if (tracker) tracker.queryCount += 1;
    const [pcRows] = await pool.query<RowDataPacket[]>(
      `SELECT pc.product_id, pc.is_primary, c.id, c.parent_id, c.name, c.slug, c.level, c.image_url, c.status
       FROM product_categories pc
       INNER JOIN categories c ON c.id = pc.category_id
       WHERE pc.product_id IN (${inPlaceholders})`,
      productIds
    );

    const brandsByProduct = new Map<string, BrandSummaryDTO[]>();
    for (const r of pbRows) {
      const pid = String(r.product_id);
      const list = brandsByProduct.get(pid) ?? [];
      list.push({
        id: String(r.brand_id || `brand-${String(r.brand_slug)}`),
        name: String(r.brand_name),
        slug: String(r.brand_slug),
        logo_url: r.logo_url ? String(r.logo_url) : null,
        origin: r.origin ? String(r.origin) : undefined,
        status: r.brand_status === 'inactive' ? 'inactive' : 'active',
      });
      brandsByProduct.set(pid, list);
    }

    const catsByProduct = new Map<string, CategorySummaryDTO[]>();
    for (const r of pcRows) {
      const pid = String(r.product_id);
      const list = catsByProduct.get(pid) ?? [];
      list.push({
        id: String(r.id),
        parent_id: r.parent_id ? String(r.parent_id) : null,
        name: String(r.name),
        slug: String(r.slug),
        level: Number(r.level ?? 1),
        image_url: r.image_url ? String(r.image_url) : null,
        status: r.status === 'inactive' ? 'inactive' : 'active',
        is_primary: Boolean(r.is_primary),
      });
      catsByProduct.set(pid, list);
    }

    const dtos: ProductListDTO[] = prodRows.map((r) => {
      const pid = String(r.id);
      const pBrands = brandsByProduct.get(pid) ?? [];
      const pCats = catsByProduct.get(pid) ?? [];
      const primaryCat =
        pCats.find((c) => c.is_primary) ??
        pCats.find((c) => c.id === String(r.primary_category_id || '')) ??
        pCats[0] ??
        null;
      const primaryBrand =
        pBrands.find((b) => b.slug === toSlug(String(r.brand || ''))) ?? pBrands[0] ?? null;
      const basePrice = Number(r.price ?? 0);
      const rawSale = r.sale_price ?? r.promo_price;
      const salePrice =
        rawSale !== null && rawSale !== undefined && Number(rawSale) > 0 && Number(rawSale) < basePrice
          ? Number(rawSale)
          : null;

      return {
        id: pid,
        sku: String(r.sku),
        name: String(r.name),
        slug: String(r.slug),
        price: basePrice,
        sale_price: salePrice,
        image_url: r.image_url ? String(r.image_url) : null,
        status: r.status === 'inactive' ? 'inactive' : 'active',
        stock_quantity: Number(r.stock_quantity ?? 0),
        sales_count: Number(r.sales_count ?? 0),
        rating: Number(r.rating ?? 5),
        brand: primaryBrand,
        brands: pBrands,
        categories: pCats,
        primary_category: primaryCat,
      };
    });

    const lastRow = prodRows[prodRows.length - 1];
    const hasMore = parsedCursor ? dtos.length === criteria.limit : offset + dtos.length < total;
    const nextCursor =
      hasMore && lastRow
        ? encodeCursor(
            criteria.sortBy === 'price' || criteria.sortBy === 'sale_price'
              ? Number(lastRow.sale_price || lastRow.promo_price || lastRow.price)
              : criteria.sortBy === 'name'
                ? String(lastRow.name)
                : criteria.sortBy === 'stock_quantity'
                  ? Number(lastRow.stock_quantity)
                  : criteria.sortBy === 'rating'
                    ? Number(lastRow.rating)
                    : criteria.sortBy === 'created_at'
                      ? String(lastRow.created_at)
                      : criteria.sortBy === 'id'
                        ? String(lastRow.id)
                        : Number(lastRow.sales_count),
            String(lastRow.id)
          )
        : null;

    return { items: dtos, total, nextCursor, queryCount: tracker?.queryCount ?? 4 };
  }

  public async findSectionByIdOrCode(
    opts: { sectionId?: string; sectionCode?: string },
    tracker?: QueryInstrumentation
  ): Promise<MerchandisingZone | null> {
    const snap = await this.getSnapshot(tracker);
    const matched = snap.zones.find((z) => {
      if (opts.sectionId && (z.id === opts.sectionId || z.key === opts.sectionId)) return true;
      if (opts.sectionCode) {
        const normalized = opts.sectionCode.toLowerCase();
        return (
          (z.code ?? '').toLowerCase() === normalized ||
          z.key.toLowerCase() === normalized ||
          z.key.toLowerCase() === normalized.replace(/_/g, '-')
        );
      }
      return false;
    });
    return matched ?? null;
  }

  public mapZoneToSectionDto(zone: MerchandisingZone): HomepageSectionDTO {
    return {
      id: zone.id,
      key: zone.key,
      code: zone.code || resolveSectionCode(zone.key),
      name: zone.title,
      description: zone.subtitle ?? '',
      scope: zone.scope,
      mode: zone.mode,
      status: zone.isEnabled ? 'active' : 'inactive',
      max_items: zone.maxItems,
      sort_order: zone.sortOrder,
      start_at: formatUtcIso(zone.startAt),
      end_at: formatUtcIso(zone.endAt),
    };
  }

  /**
   * Resolves public products for a homepage/merchandising section.
   * Honors `status=active`, UTC `start_at <= now <= end_at`, active product check,
   * exact `ORDER BY position ASC, id ASC`, and optional `brand_id`/`category_id` filters.
   */
  public async getPublicSectionProducts(
    zone: MerchandisingZone,
    filters: { brandId?: string; categoryIds?: string[]; page: number; limit: number },
    tracker?: QueryInstrumentation,
    nowMs = Date.now()
  ): Promise<{
    section: HomepageSectionDTO;
    items: ProductListDTO[];
    total: number;
    scheduleTimestamps: (string | null | undefined)[];
    queryCount: number;
  }> {
    const snap = await this.getSnapshot(tracker);
    const sectionDto = this.mapZoneToSectionDto(zone);
    const scheduleTimestamps: (string | null | undefined)[] = [zone.startAt, zone.endAt];

    if (!zone.isEnabled || !isWithinUtcWindow(zone.startAt, zone.endAt, nowMs)) {
      return {
        section: sectionDto,
        items: [],
        total: 0,
        scheduleTimestamps,
        queryCount: tracker?.queryCount ?? 1,
      };
    }

    const activeProductsById = new Map(
      snap.products.filter((p) => p.isPublished).map((p) => [p.id, p])
    );

    for (const it of zone.items ?? []) {
      scheduleTimestamps.push(it.startAt, it.endAt);
    }

    const orderedPlacements = [...(zone.items ?? [])]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.productId.localeCompare(b.productId))
      .filter((it) => {
        if (!it.isEnabled) return false;
        if (!isWithinUtcWindow(it.startAt, it.endAt, nowMs)) return false;
        return activeProductsById.has(it.productId);
      });

    const catSet = filters.categoryIds ? new Set(filters.categoryIds) : null;
    const brandSlugFilter = filters.brandId ? toSlug(filters.brandId) : undefined;

    const matchesFilter = (p: AdminProduct): boolean => {
      if (brandSlugFilter) {
        const allBrands = [p.brand, ...(p.brands ?? [])].filter(Boolean);
        if (!allBrands.some((b) => toSlug(b) === brandSlugFilter)) return false;
      }
      if (catSet) {
        const directCats =
          Array.isArray(p.categoryIds) && p.categoryIds.length > 0
            ? p.categoryIds
            : [p.primaryCategoryId || p.categoryId].filter(Boolean);
        if (!directCats.some((id) => catSet.has(id))) return false;
      }
      return true;
    };

    const resolvedRows: ProductListDTO[] = [];
    const seenIds = new Set<string>();
    const sectionCode = sectionDto.code;

    for (let idx = 0; idx < orderedPlacements.length; idx += 1) {
      const item = orderedPlacements[idx];
      const prod = activeProductsById.get(item.productId);
      if (!prod || seenIds.has(prod.id)) continue;
      if (!matchesFilter(prod)) continue;
      seenIds.add(prod.id);
      const placementDto = mapPlacementToDto(zone.id, sectionCode, item, idx + 1, nowMs);
      resolvedRows.push(
        mapProductToListDto(prod, snap.brandsBySlug, snap.categoriesById, placementDto)
      );
    }

    // For hybrid/auto zones without enough manual items, top up up to zone.maxItems using autoRule
    if (zone.mode !== 'manual' && resolvedRows.length < zone.maxItems) {
      const autoCandidates = this.selectAutoCandidates(zone, snap.products.filter((p) => p.isPublished), nowMs);
      let nextPos = resolvedRows.length + 1;
      for (const prod of autoCandidates) {
        if (resolvedRows.length >= zone.maxItems) break;
        if (seenIds.has(prod.id)) continue;
        if (!matchesFilter(prod)) continue;
        seenIds.add(prod.id);
        const virtualItem: MerchandisingPlacementItem = {
          productId: prod.id,
          sortOrder: nextPos,
          isEnabled: true,
        };
        const placementDto = mapPlacementToDto(zone.id, sectionCode, virtualItem, undefined, nowMs);
        resolvedRows.push(
          mapProductToListDto(prod, snap.brandsBySlug, snap.categoriesById, placementDto)
        );
        nextPos += 1;
      }
    }

    const total = resolvedRows.length;
    const offset = (filters.page - 1) * filters.limit;
    const paged = resolvedRows.slice(offset, offset + filters.limit);

    return {
      section: sectionDto,
      items: paged,
      total,
      scheduleTimestamps,
      queryCount: tracker?.queryCount ?? 1,
    };
  }

  private selectAutoCandidates(
    zone: MerchandisingZone,
    published: AdminProduct[],
    _nowMs: number
  ): AdminProduct[] {
    let pool = published;
    if (zone.scope === 'brand' && zone.targetBrandSlug) {
      const slug = toSlug(zone.targetBrandSlug);
      pool = pool.filter((p) =>
        [p.brand, ...(p.brands ?? [])].filter(Boolean).some((b) => toSlug(b) === slug)
      );
    } else if (zone.scope === 'category' && zone.targetCategoryId) {
      const cid = zone.targetCategoryId;
      pool = pool.filter(
        (p) => p.primaryCategoryId === cid || p.categoryId === cid || (p.categoryIds ?? []).includes(cid)
      );
    }

    switch (zone.autoRule) {
      case 'bestseller':
        return [...pool].sort((a, b) => b.salesCount - a.salesCount || a.id.localeCompare(b.id));
      case 'newest':
        return [...pool].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
            a.id.localeCompare(b.id)
        );
      case 'discounted':
        return [...pool]
          .filter(
            (p) =>
              (typeof p.originalPrice === 'number' && p.originalPrice > p.price) ||
              (typeof p.promoPrice === 'number' && p.promoPrice > 0 && p.promoPrice < p.price)
          )
          .sort((a, b) => b.salesCount - a.salesCount || a.id.localeCompare(b.id));
      case 'top_rated':
        return [...pool].sort(
          (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount || a.id.localeCompare(b.id)
        );
      case 'featured':
      case 'brand':
      case 'category':
      default:
        return [...pool].sort(
          (a, b) => b.rating - a.rating || b.salesCount - a.salesCount || a.id.localeCompare(b.id)
        );
    }
  }

  /**
   * Consolidates all active homepage sections in a single snapshot pass (0 N+1 queries).
   */
  public async getHomepageBundle(
    limitOverride?: number,
    tracker?: QueryInstrumentation,
    nowMs = Date.now()
  ): Promise<{
    sections: Array<HomepageSectionDTO & { products: ProductListDTO[]; total_items: number }>;
    scheduleTimestamps: (string | null | undefined)[];
    queryCount: number;
  }> {
    const snap = await this.getSnapshot(tracker);
    const activeProductsById = new Map(
      snap.products.filter((p) => p.isPublished).map((p) => [p.id, p])
    );

    const activeZones = snap.zones
      .filter(
        (z) =>
          z.scope === 'homepage' &&
          z.isEnabled &&
          isWithinUtcWindow(z.startAt, z.endAt, nowMs)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

    const scheduleTimestamps: (string | null | undefined)[] = [];
    const sections = activeZones.map((zone) => {
      const sectionDto = this.mapZoneToSectionDto(zone);
      scheduleTimestamps.push(zone.startAt, zone.endAt);
      const sectionLimit = limitOverride ?? Math.max(1, zone.maxItems || 8);

      const seen = new Set<string>();
      const products: ProductListDTO[] = [];
      const sortedManual = [...(zone.items ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.productId.localeCompare(b.productId)
      );

      for (let idx = 0; idx < sortedManual.length; idx += 1) {
        const it = sortedManual[idx];
        scheduleTimestamps.push(it.startAt, it.endAt);
        if (!it.isEnabled || !isWithinUtcWindow(it.startAt, it.endAt, nowMs)) continue;
        const prod = activeProductsById.get(it.productId);
        if (!prod || seen.has(prod.id)) continue;
        seen.add(prod.id);
        products.push(
          mapProductToListDto(
            prod,
            snap.brandsBySlug,
            snap.categoriesById,
            mapPlacementToDto(zone.id, sectionDto.code, it, idx + 1, nowMs)
          )
        );
        if (products.length >= sectionLimit) break;
      }

      if (zone.mode !== 'manual' && products.length < sectionLimit) {
        const autoPool = this.selectAutoCandidates(
          zone,
          Array.from(activeProductsById.values()),
          nowMs
        );
        let pos = products.length + 1;
        for (const prod of autoPool) {
          if (products.length >= sectionLimit) break;
          if (seen.has(prod.id)) continue;
          seen.add(prod.id);
          products.push(
            mapProductToListDto(
              prod,
              snap.brandsBySlug,
              snap.categoriesById,
              mapPlacementToDto(
                zone.id,
                sectionDto.code,
                { productId: prod.id, sortOrder: pos, isEnabled: true },
                undefined,
                nowMs
              )
            )
          );
          pos += 1;
        }
      }

      return {
        ...sectionDto,
        total_items: products.length,
        products,
      };
    });

    return {
      sections,
      scheduleTimestamps,
      queryCount: tracker?.queryCount ?? 1,
    };
  }

  /**
   * Admin view of all placements inside a section — includes inactive placements,
   * scheduled/running/expired windows, inactive products, and out-of-stock products.
   */
  public async getAdminSectionProducts(
    query: AdminSectionProductsQuery,
    categoryFilterIds?: string[],
    tracker?: QueryInstrumentation,
    nowMs = Date.now()
  ): Promise<AdminSectionProductsResult | null> {
    const snap = await this.getSnapshot(tracker);
    const zone = snap.zones.find(
      (z) =>
        z.id === query.sectionId ||
        z.key === query.sectionId ||
        (z.code ?? '') === query.sectionId
    );
    if (!zone) return null;

    const sectionDto = this.mapZoneToSectionDto(zone);
    const productById = new Map(snap.products.map((p) => [p.id, p]));
    const catSet = categoryFilterIds ? new Set(categoryFilterIds) : null;
    const kw = query.keyword?.trim().toLowerCase();
    const brandSlug = query.brandId ? toSlug(query.brandId) : undefined;

    const rows: SectionPlacementRow[] = [];
    const sortedItems = [...(zone.items ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.productId.localeCompare(b.productId)
    );

    sortedItems.forEach((item, idx) => {
      const prod = productById.get(item.productId);
      if (!prod) return;

      const placementStatus = item.isEnabled ? 'active' : 'inactive';
      const schedStatus = computeScheduleStatus(item.startAt, item.endAt, nowMs);
      const prodStatus = prod.isPublished ? 'active' : 'inactive';

      if (query.status && placementStatus !== query.status) return;
      if (query.scheduleStatus && schedStatus !== query.scheduleStatus) return;
      if (query.productStatus && prodStatus !== query.productStatus) return;

      if (brandSlug) {
        const pBrands = [prod.brand, ...(prod.brands ?? [])].filter(Boolean);
        if (!pBrands.some((b) => toSlug(b) === brandSlug)) return;
      }

      if (catSet) {
        const directCats =
          Array.isArray(prod.categoryIds) && prod.categoryIds.length > 0
            ? prod.categoryIds
            : [prod.primaryCategoryId || prod.categoryId].filter(Boolean);
        if (!directCats.some((id) => catSet.has(id))) return;
      }

      if (kw) {
        const hay = `${prod.name} ${prod.sku} ${prod.brand}`.toLowerCase();
        if (!hay.includes(kw)) return;
      }

      const placementDto = mapPlacementToDto(zone.id, sectionDto.code, item, idx + 1, nowMs);
      const prodDto = mapProductToListDto(prod, snap.brandsBySlug, snap.categoriesById, placementDto);
      rows.push({ product: prodDto, placement: placementDto });
    });

    rows.sort((a, b) => {
      let cmp = 0;
      switch (query.sortBy) {
        case 'id':
          cmp = a.product.id.localeCompare(b.product.id);
          break;
        case 'name':
          cmp = a.product.name.localeCompare(b.product.name, 'vi');
          break;
        case 'price':
          cmp = (a.product.sale_price ?? a.product.price) - (b.product.sale_price ?? b.product.price);
          break;
        case 'stock_quantity':
          cmp = a.product.stock_quantity - b.product.stock_quantity;
          break;
        case 'updated_at':
          cmp = String(a.placement.updated_at ?? '').localeCompare(String(b.placement.updated_at ?? ''));
          break;
        case 'position':
        default:
          cmp = a.placement.position - b.placement.position;
          break;
      }
      if (cmp !== 0) {
        return query.sortOrder === 'asc' ? cmp : -cmp;
      }
      return a.product.id.localeCompare(b.product.id);
    });

    const total = rows.length;
    const offset = (query.page - 1) * query.limit;
    const paged = rows.slice(offset, offset + query.limit);

    return {
      section: sectionDto,
      items: paged,
      total,
      queryCount: tracker?.queryCount ?? 1,
    };
  }
}

export const v1Repository = new V1Repository();
