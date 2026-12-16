# GPA E-Commerce — Backend API v1 & Admin Architecture Guide

## 1. System Architecture

GPA E-Commerce follows a **Single Product Master – Multiple Brands – Multi-Level Categories – Multiple Display Locations** architecture without duplicating product records across categories or merchandising zones.

```
                         +----------------------------------+
                         |     PRODUCT MASTER (products)    |
                         |   Single Source of Truth (SKU)   |
                         +-----------------+----------------+
                                           |
          +--------------------------------+--------------------------------+
          |                                |                                |
          v                                v                                v
+--------------------+         +-----------------------+        +------------------------+
|    BRAND ENGINE    |         |    CATEGORY ENGINE    |        |  MERCHANDISING ENGINE  |
|   product_brands   |         |  product_categories   |        | merchandising_zone_    |
|  (M:N + is_primary)|         |  (M:N, direct only)   |        | items (position, UTC   |
+--------------------+         |  + WITH RECURSIVE CTE  |        | start_at / end_at)     |
          |                    +-----------------------+        +------------------------+
          |                                |                                |
          +--------------------------------+--------------------------------+
                                           |
                                           v
                       +---------------------------------------+
                       |   Express API v1 + Validation + RBAC  |
                       |  (/server/v1/routes, services, repo)  |
                       +-------------------+-------------------+
                                           |
                            +--------------+--------------+
                            |                             |
                            v                             v
             +-----------------------------+   +-------------------------+
             |   Redis Cache (`ioredis`)   |   |  MySQL 8 / Snapshot DB  |
             |  + Schedule-Aware TTL +     |   |  Zero N+1 Batch Queries |
             |    In-Memory Fallback       |   +-------------------------+
             +-----------------------------+
                            |
          +-----------------+-----------------+
          |                                   |
          v                                   v
+-------------------+               +--------------------+
| Storefront UI     |               | Admin Management   |
| (/, /brands/:id,  |               | (/admin — Product, |
|  /categories/:id) |               |  Merchandising API |
+-------------------+               |  v1 Monitor)       |
                                    +--------------------+
```

---

## 2. Environment Variables (`.env`)

Configure these variables before running in production (never commit `.env` with real secrets):

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `PORT` | Optional (`3000`) | HTTP port for Express + Vite server |
| `DATABASE_URL` or `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | Optional (uses `.data/gpa-admin-db.json` fallback when unset) | MySQL 8 connection pool settings |
| `REDIS_URL` | Optional (uses in-memory TTL store when unset) | Redis connection URI (e.g. `redis://127.0.0.1:6379`) |
| `SESSION_SECRET` / `ADMIN_SESSION_SECRET` | Recommended in Prod | >=16-char HMAC-SHA256 secret signing Admin session tokens |
| `ADMIN_BOOTSTRAP_PASSCODE` | Recommended in Prod | Break-glass super admin passcode |

---

## 3. Non-Destructive Database Migration Strategy

All schema upgrades in `server/database/schema.sql` and `server/database/connection.ts` (`ensureMysqlSchema()`) are **additive and idempotent**:
- **Existing tables preserved**: `products`, `categories`, `product_brands`, `product_categories`, `merchandising_zones`, and `merchandising_zone_items` are never dropped or recreated.
- **New `brands` table**: Created via `CREATE TABLE IF NOT EXISTS brands (...)` and backfilled from existing `product_brands` records (`syncAllToMysql()`).
- **Additive columns & indexes**:
  - `products`: `status` (`active` / `inactive`), `sale_price`, composite index `idx_products_status_sales_id (status, sales_count, id)`, `idx_products_status_price_id (status, price, id)`, `idx_products_status_stock (status, stock_quantity, id)`.
  - `product_brands`: `brand_id` column + `UNIQUE KEY uq_product_brand_id (product_id, brand_id)` + `idx_product_brands_brand_id`.
  - `merchandising_zones`: `code` (`UNIQUE KEY uq_mz_code`), `description`, `status`, `created_at`. Standardized API codes:
    - `home-featured` -> `featured_products`
    - `home-bestseller` -> `best_sellers`
    - `home-new-arrivals` -> `new_arrivals`
    - `home-promo` -> `special_offers`
    - `home-campaign` -> `campaign_products`
    - `home-recommended` -> `recommended_products`
  - `merchandising_zone_items`: surrogate `id BIGINT AUTO_INCREMENT UNIQUE`, `status`, `created_at`, `updated_at`, and covering index `idx_mzi_zone_status_schedule_pos (zone_id, status, start_at, end_at, position, id)`.

### Direct-Only Category Assignment & v5 Inferred Parent Cleanup

When assigning child categories (e.g., `may-mai-goc`), **parent categories (`may-mai`, `dung-cu-dung-dien`) are NEVER auto-inserted** into `product_categories` / `product.categoryIds`.
- `adminSeed.ts` runs `cleanVerifiedInferredParentCategories()` once during migration `version < 5` to remove verified auto-inferred ancestor links while preserving direct category links and `primaryCategoryId`.
- When a user browses a parent category (`GET /api/v1/categories/:id/products?include_descendants=true`), descendants are resolved dynamically via MySQL 8 Recursive CTE.
- To verify direct-only links in MySQL after migration:
  ```sql
  SELECT pc.product_id, c.id AS category_id, c.parent_id, pc.is_primary
  FROM product_categories pc
  JOIN categories c ON c.id = pc.category_id
  WHERE EXISTS (
    SELECT 1 FROM product_categories pc_child
    JOIN categories c_child ON c_child.id = pc_child.category_id
    WHERE pc_child.product_id = pc.product_id AND c_child.parent_id = c.id
  );
  ```

---

## 4. Core SQL Query Patterns & `EXPLAIN` Optimization

All `v1Repository.ts` MySQL queries avoid `JOIN` row multiplication (never producing duplicate products when a product belongs to multiple child categories or brands) and hydrate nested `brands` + `categories` via batched `IN (...)` lookups (zero N+1 queries; typically `<= 4` SQL queries per request).

### Query 1 — Brand Products (`EXISTS` + Covering Index)
```sql
EXPLAIN
SELECT p.*
FROM products p
WHERE p.status = 'active'
  AND EXISTS (
    SELECT 1 FROM product_brands pb
    WHERE pb.product_id = p.id AND pb.brand_id = ?
  )
ORDER BY p.sales_count DESC, p.id DESC
LIMIT 20 OFFSET 0;
```
- **Plan**: Uses `idx_products_status_sales_id` (`ref` on `p.status`, avoiding filesort on default sort) and `uq_product_brand_id` / `idx_product_brands_brand_id` semi-join (`FirstMatch`) with zero duplicate rows.

### Query 2 — Multi-Level Category Tree (`WITH RECURSIVE` CTE + `EXISTS`)
```sql
EXPLAIN
WITH RECURSIVE cat_tree AS (
  SELECT id FROM categories WHERE id = ?
  UNION ALL
  SELECT c.id FROM categories c
  INNER JOIN cat_tree ct ON c.parent_id = ct.id
)
SELECT p.*
FROM products p
WHERE p.status = 'active'
  AND EXISTS (
    SELECT 1 FROM product_categories pc
    WHERE pc.product_id = p.id
      AND pc.category_id IN (SELECT id FROM cat_tree)
  )
ORDER BY p.sales_count DESC, p.id DESC
LIMIT 20 OFFSET 0;
```
- **Plan**: `categories.parent_id` uses `idx_categories_parent` inside the recursive anchor/step; outer `EXISTS` stops at the first matching descendant category per product, guaranteeing a product linked to 3 sibling child categories appears **at most once**.

### Query 3 — Public Homepage Section Placement (`position ASC, id ASC`)
```sql
EXPLAIN
SELECT p.*, mzi.id AS placement_id, mzi.position, mzi.status AS placement_status,
       mzi.start_at, mzi.end_at, mzi.created_at AS placement_created_at, mzi.updated_at AS placement_updated_at
FROM merchandising_zone_items mzi
INNER JOIN products p ON p.id = mzi.product_id
WHERE mzi.zone_id = ?
  AND mzi.status = 'active'
  AND p.status = 'active'
  AND (mzi.start_at IS NULL OR mzi.start_at <= UTC_TIMESTAMP())
  AND (mzi.end_at IS NULL OR mzi.end_at >= UTC_TIMESTAMP())
ORDER BY mzi.position ASC, mzi.id ASC
LIMIT 12 OFFSET 0;
```
- **Plan**: Drives directly from `idx_mzi_zone_status_schedule_pos (zone_id, status, start_at, end_at, position, id)` with `PRIMARY` `eq_ref` lookup on `products(id)`.

### Query 4 — Unified Multi-Filter + Keyset Cursor Pagination (`GET /api/v1/products`)
- **Offset vs Cursor Trade-off**:
  - **Offset (`page` & `limit`)**: Ideal for storefront pagination bars (`total`, `total_pages`) up to page ~50.
  - **Keyset Cursor (`cursor`)**: Encodes `{ sortBy, sortOrder, v: sortValue, id }` in `base64url`, enabling constant-time `O(log N)` deep scrolling (`WHERE (sort_col, id) < (?, ?)`) without scanning skipped rows.
  - Cursor is returned in `meta.next_cursor` on `/api/v1/products`.

---

## 5. Redis Caching Strategy & Schedule-Aware TTL

Implemented in `server/v1/cache/productCacheService.ts`:

| Cache Key Pattern | Base TTL | Notes |
| :--- | :--- | :--- |
| `gpa:category:tree` | `1800s` (30m) | Cached category hierarchy |
| `gpa:brand:{brandId}:products:{filterHash}` | `300s` (5m) | Brand product pages + filters |
| `gpa:category:{categoryId}:products:{filterHash}` | `300s` (5m) | Category product pages + `include_descendants` |
| `gpa:homepage:section:{sectionCode}:products` | `60s` (1m) | Default code lookup (or `:{filterHash}`) |
| `gpa:homepage:all_sections` | `60s` (1m) | Consolidated `/api/v1/homepage` bundle |
| `gpa:products:query:{filterHash}` | `60s`–`300s` | Unified product search cache |

- **Schedule-Aware Clamping (`computeScheduleAwareTtlSeconds`)**: If a placement or section has an upcoming `start_at` or `end_at` sooner than the base TTL (e.g., expiring in 15 seconds), the cached entry TTL is automatically clamped to `15s` so expired promotions disappear on time without manual intervention.
- **Post-Commit Invalidation**: Every write through `mutateDb()` in `storeRepository.ts` triggers `invalidateAllCatalogCaches()` via `registerDbCacheInvalidator()`, immediately purging `gpa:*` keys in both Redis (`SCAN` + `DEL`) and the in-memory store.

---

## 6. Verification & Test Suite

Run the 22-scenario automated integration test suite (covering Brand/Category/Section/Homepage/Unified/Admin endpoints, `include_descendants`, zero duplicate products, schedule windows, inactive filtering, RBAC `401`/`403`, cache hit/invalidation, SQL injection guards, and zero N+1 query counts):

```bash
npx tsx --test tests/v1-api.test.ts
```

Run production build & lint checks:

```bash
npm run lint
npm run build
```
