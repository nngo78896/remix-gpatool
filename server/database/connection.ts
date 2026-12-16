/**
 * @file server/database/connection.ts
 * @description Unified MySQL connection pool & schema bootstrapper using mysql2/promise and environment variables.
 */

import mysql, { Pool, PoolOptions } from 'mysql2/promise';

let pool: Pool | null = null;
let schemaInitialized = false;
let schemaPromise: Promise<void> | null = null;

export interface MysqlConfigStatus {
  configured: boolean;
  connected: boolean;
  engine: 'mysql' | 'local-file';
  host?: string;
  database?: string;
  error?: string;
}

export function isMysqlConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  if (url && /^mysql2?:\/\//i.test(url)) return true;
  const host = process.env.DB_HOST?.trim();
  const db = process.env.DB_NAME?.trim();
  const user = process.env.DB_USER?.trim();
  return Boolean(host && db && user);
}

function buildPoolOptions(): PoolOptions {
  const url = process.env.DATABASE_URL?.trim();
  const enableSsl =
    process.env.DB_SSL === 'true' ||
    process.env.DB_SSL === '1' ||
    (url ? /ssl-mode=REQUIRED|ssl=true/i.test(url) : false);

  if (url && /^mysql2?:\/\//i.test(url)) {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 3306,
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, ''),
      waitForConnections: true,
      connectionLimit: 10,
      maxIdle: 5,
      idleTimeout: 60000,
      connectTimeout: 3000,
      enableKeepAlive: true,
      ...(enableSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    };
  }

  return {
    host: process.env.DB_HOST?.trim(),
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
    database: process.env.DB_NAME?.trim(),
    user: process.env.DB_USER?.trim(),
    password: process.env.DB_PASSWORD ?? '',
    waitForConnections: true,
    connectionLimit: 10,
    maxIdle: 5,
    idleTimeout: 60000,
    connectTimeout: 3000,
    enableKeepAlive: true,
    ...(enableSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

export function getMysqlPool(): Pool {
  if (!isMysqlConfigured()) {
    throw new Error('MYSQL_NOT_CONFIGURED');
  }
  if (!pool) {
    pool = mysql.createPool(buildPoolOptions());
  }
  return pool;
}

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS admins (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(191) NOT NULL UNIQUE,
    phone VARCHAR(40) NOT NULL DEFAULT '',
    role_id VARCHAR(40) NOT NULL DEFAULT 'super_admin',
    password_hash VARCHAR(255) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    last_login_at DATETIME NULL,
    created_at DATETIME NULL,
    updated_at DATETIME NULL,
    INDEX idx_admins_email (email),
    INDEX idx_admins_active (is_active)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS employees (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(191) NOT NULL UNIQUE,
    phone VARCHAR(40) NOT NULL DEFAULT '',
    role_id VARCHAR(40) NOT NULL DEFAULT 'sales_staff',
    password_hash VARCHAR(255) NULL,
    custom_permissions LONGTEXT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    last_login_at DATETIME NULL,
    created_at DATETIME NULL,
    updated_at DATETIME NULL,
    INDEX idx_employees_email (email),
    INDEX idx_employees_phone (phone),
    INDEX idx_employees_role (role_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS admin_sessions (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    admin_id VARCHAR(64) NOT NULL,
    role_id VARCHAR(40) NOT NULL,
    is_env_super_admin TINYINT(1) NOT NULL DEFAULT 0,
    revoked TINYINT(1) NOT NULL DEFAULT 0,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NULL,
    INDEX idx_sessions_admin (admin_id),
    INDEX idx_sessions_expires (expires_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(120) NOT NULL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(191) NOT NULL,
    parent_id VARCHAR(120) NULL,
    level INT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    image_url TEXT NULL,
    description TEXT NULL,
    attribute_filters LONGTEXT NULL,
    is_visible TINYINT(1) NOT NULL DEFAULT 1,
    status VARCHAR(24) NOT NULL DEFAULT 'active',
    seo_json LONGTEXT NULL,
    updated_at DATETIME NULL,
    INDEX idx_categories_slug (slug),
    INDEX idx_categories_parent (parent_id),
    INDEX idx_categories_parent_status (parent_id, status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS brands (
    id VARCHAR(120) NOT NULL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    manufacturer VARCHAR(191) NULL,
    origin VARCHAR(120) NULL,
    description TEXT NULL,
    logo_url TEXT NULL,
    banner_url TEXT NULL,
    collections_json LONGTEXT NULL,
    product_groups_json LONGTEXT NULL,
    recommended_product_ids LONGTEXT NULL,
    is_featured TINYINT(1) NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'active',
    seo_json LONGTEXT NULL,
    created_at DATETIME NULL,
    updated_at DATETIME NULL,
    INDEX idx_brands_slug (slug),
    INDEX idx_brands_status (status),
    INDEX idx_brands_sort (sort_order)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(120) NOT NULL PRIMARY KEY,
    slug VARCHAR(191) NOT NULL,
    sku VARCHAR(120) NOT NULL UNIQUE,
    barcode VARCHAR(64) NULL,
    name VARCHAR(255) NOT NULL,
    brand VARCHAR(120) NOT NULL DEFAULT 'GPA Tools',
    brands_json LONGTEXT NULL,
    category_id VARCHAR(120) NOT NULL,
    primary_category_id VARCHAR(120) NULL,
    category_ids LONGTEXT NULL,
    sub_category VARCHAR(150) NOT NULL DEFAULT '',
    sub_categories LONGTEXT NULL,
    power_source VARCHAR(40) NOT NULL DEFAULT 'pin',
    cost_price DECIMAL(15, 2) NULL,
    price DECIMAL(15, 2) NOT NULL DEFAULT 0,
    original_price DECIMAL(15, 2) NULL,
    promo_price DECIMAL(15, 2) NULL,
    sale_price DECIMAL(15, 2) NULL,
    discount_percent INT NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    min_stock_threshold INT NOT NULL DEFAULT 5,
    is_published TINYINT(1) NOT NULL DEFAULT 1,
    status VARCHAR(24) NOT NULL DEFAULT 'active',
    image_url TEXT NULL,
    gallery_images LONGTEXT NULL,
    video_url TEXT NULL,
    short_summary TEXT NULL,
    description MEDIUMTEXT NULL,
    specs_json LONGTEXT NULL,
    origin VARCHAR(120) NULL,
    warranty_months INT NOT NULL DEFAULT 12,
    weight_kg DECIMAL(8, 2) NULL,
    dimensions_cm VARCHAR(100) NULL,
    related_product_ids LONGTEXT NULL,
    suggested_product_ids LONGTEXT NULL,
    sales_count INT NOT NULL DEFAULT 0,
    rating DECIMAL(3, 2) NOT NULL DEFAULT 5.00,
    review_count INT NOT NULL DEFAULT 0,
    variants_json LONGTEXT NULL,
    seo_json LONGTEXT NULL,
    is_demo_data TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NULL,
    updated_at DATETIME NULL,
    INDEX idx_products_slug (slug),
    INDEX idx_products_sku (sku),
    INDEX idx_products_category (category_id),
    INDEX idx_products_brand (brand),
    INDEX idx_products_published (is_published),
    INDEX idx_products_status (status),
    INDEX idx_products_status_stock_price (status, stock_quantity, price),
    INDEX idx_products_status_created (status, created_at),
    INDEX idx_products_published_price (is_published, price),
    INDEX idx_products_sales (sales_count),
    INDEX idx_products_rating (rating)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS customers (
    id VARCHAR(120) NOT NULL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    email VARCHAR(191) NULL,
    address TEXT NULL,
    customer_group VARCHAR(40) NOT NULL DEFAULT 'retail',
    company_name VARCHAR(191) NULL,
    tax_code VARCHAR(64) NULL,
    total_orders INT NOT NULL DEFAULT 0,
    total_spent DECIMAL(15, 2) NOT NULL DEFAULT 0,
    avg_order_value DECIMAL(15, 2) NOT NULL DEFAULT 0,
    loyalty_points INT NOT NULL DEFAULT 0,
    care_logs LONGTEXT NULL,
    internal_note TEXT NULL,
    is_demo_data TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NULL,
    INDEX idx_customers_phone (phone),
    INDEX idx_customers_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(120) NOT NULL PRIMARY KEY,
    order_code VARCHAR(64) NOT NULL UNIQUE,
    customer_id VARCHAR(120) NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(40) NOT NULL,
    customer_email VARCHAR(191) NULL,
    shipping_address TEXT NOT NULL,
    coupon_code VARCHAR(64) NULL,
    discount_amount DECIMAL(15, 2) NOT NULL DEFAULT 0,
    shipping_fee DECIMAL(15, 2) NOT NULL DEFAULT 0,
    shipping_cost_by_store DECIMAL(15, 2) NULL,
    subtotal DECIMAL(15, 2) NOT NULL DEFAULT 0,
    total DECIMAL(15, 2) NOT NULL DEFAULT 0,
    refund_amount DECIMAL(15, 2) NULL,
    payment_method VARCHAR(40) NOT NULL DEFAULT 'cod',
    payment_status VARCHAR(40) NOT NULL DEFAULT 'unpaid',
    order_status VARCHAR(40) NOT NULL DEFAULT 'new',
    delivery_status VARCHAR(100) NULL,
    internal_note TEXT NULL,
    assigned_employee_id VARCHAR(64) NULL,
    history_json LONGTEXT NULL,
    is_demo_data TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NULL,
    updated_at DATETIME NULL,
    INDEX idx_orders_code (order_code),
    INDEX idx_orders_customer (customer_id),
    INDEX idx_orders_status (order_status),
    INDEX idx_orders_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS order_items (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    order_id VARCHAR(120) NOT NULL,
    product_id VARCHAR(120) NOT NULL,
    sku VARCHAR(120) NOT NULL,
    product_name VARCHAR(255) NOT NULL,
    variant_label VARCHAR(191) NOT NULL DEFAULT '',
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(15, 2) NOT NULL DEFAULT 0,
    unit_cost DECIMAL(15, 2) NULL,
    INDEX idx_order_items_order (order_id),
    INDEX idx_order_items_product (product_id),
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS settings (
    setting_key VARCHAR(120) NOT NULL PRIMARY KEY,
    value_json LONGTEXT NOT NULL,
    updated_at DATETIME NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS admin_collections (
    collection_key VARCHAR(80) NOT NULL PRIMARY KEY,
    payload_json LONGTEXT NOT NULL,
    updated_at DATETIME NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS product_categories (
    product_id VARCHAR(120) NOT NULL,
    category_id VARCHAR(120) NOT NULL,
    is_primary TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (product_id, category_id),
    INDEX idx_pc_category (category_id),
    INDEX idx_pc_category_product (category_id, product_id),
    INDEX idx_pc_product_category (product_id, category_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS product_brands (
    product_id VARCHAR(120) NOT NULL,
    brand_id VARCHAR(120) NULL,
    brand_slug VARCHAR(120) NOT NULL,
    brand_name VARCHAR(120) NOT NULL,
    is_primary TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (product_id, brand_slug),
    UNIQUE KEY uk_pb_product_brand (product_id, brand_id),
    INDEX idx_pb_brand (brand_slug),
    INDEX idx_pb_brand_product (brand_id, product_id),
    INDEX idx_pb_product_brand (product_id, brand_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS merchandising_zones (
    id VARCHAR(120) NOT NULL PRIMARY KEY,
    zone_key VARCHAR(120) NOT NULL UNIQUE,
    code VARCHAR(120) NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    subtitle TEXT NULL,
    description TEXT NULL,
    scope VARCHAR(40) NOT NULL DEFAULT 'homepage',
    target_brand_slug VARCHAR(120) NULL,
    target_category_id VARCHAR(120) NULL,
    mode VARCHAR(30) NOT NULL DEFAULT 'hybrid',
    auto_rule VARCHAR(40) NOT NULL DEFAULT 'featured',
    max_items INT NOT NULL DEFAULT 8,
    sort_order INT NOT NULL DEFAULT 0,
    is_enabled TINYINT(1) NOT NULL DEFAULT 1,
    status VARCHAR(24) NOT NULL DEFAULT 'active',
    start_at DATETIME NULL,
    end_at DATETIME NULL,
    created_at DATETIME NULL,
    updated_at DATETIME NULL,
    INDEX idx_mz_scope (scope),
    INDEX idx_mz_code (code),
    INDEX idx_mz_status (status),
    INDEX idx_mz_brand (target_brand_slug)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS merchandising_zone_items (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    zone_id VARCHAR(120) NOT NULL,
    product_id VARCHAR(120) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_enabled TINYINT(1) NOT NULL DEFAULT 1,
    status VARCHAR(24) NOT NULL DEFAULT 'active',
    start_at DATETIME NULL,
    end_at DATETIME NULL,
    created_at DATETIME NULL,
    updated_at DATETIME NULL,
    PRIMARY KEY (zone_id, product_id),
    UNIQUE KEY uk_mzi_id (id),
    INDEX idx_mzi_product (product_id),
    INDEX idx_mzi_section_order (zone_id, status, sort_order, id),
    INDEX idx_mzi_schedule (zone_id, status, start_at, end_at),
    INDEX idx_mzi_product_section (product_id, zone_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

export async function ensureMysqlSchema(): Promise<void> {
  if (schemaInitialized) return;
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const dbPool = getMysqlPool();
      for (const sql of SCHEMA_STATEMENTS) {
        await dbPool.execute(sql);
      }
      for (const alterSql of [
        'ALTER TABLE categories ADD COLUMN status VARCHAR(24) NOT NULL DEFAULT "active" AFTER is_visible',
        'ALTER TABLE categories ADD INDEX idx_categories_parent_status (parent_id, status)',
        'ALTER TABLE products ADD COLUMN category_ids LONGTEXT NULL AFTER category_id',
        'ALTER TABLE products ADD COLUMN sub_categories LONGTEXT NULL AFTER sub_category',
        'ALTER TABLE products ADD COLUMN brands_json LONGTEXT NULL AFTER brand',
        'ALTER TABLE products ADD COLUMN primary_category_id VARCHAR(120) NULL AFTER category_id',
        'ALTER TABLE products ADD COLUMN sale_price DECIMAL(15, 2) NULL AFTER promo_price',
        'ALTER TABLE products ADD COLUMN status VARCHAR(24) NOT NULL DEFAULT "active" AFTER is_published',
        'ALTER TABLE products ADD INDEX idx_products_status (status)',
        'ALTER TABLE products ADD INDEX idx_products_status_stock_price (status, stock_quantity, price)',
        'ALTER TABLE products ADD INDEX idx_products_status_created (status, created_at)',
        'ALTER TABLE products ADD INDEX idx_products_published_price (is_published, price)',
        'ALTER TABLE products ADD INDEX idx_products_sales (sales_count)',
        'ALTER TABLE products ADD INDEX idx_products_rating (rating)',
        'ALTER TABLE product_categories ADD INDEX idx_pc_category_product (category_id, product_id)',
        'ALTER TABLE product_categories ADD INDEX idx_pc_product_category (product_id, category_id)',
        'ALTER TABLE product_brands ADD COLUMN brand_id VARCHAR(120) NULL AFTER product_id',
        'ALTER TABLE product_brands ADD UNIQUE KEY uk_pb_product_brand (product_id, brand_id)',
        'ALTER TABLE product_brands ADD INDEX idx_pb_brand_product (brand_id, product_id)',
        'ALTER TABLE product_brands ADD INDEX idx_pb_product_brand (product_id, brand_id)',
        'ALTER TABLE merchandising_zones ADD COLUMN code VARCHAR(120) NULL AFTER zone_key',
        'ALTER TABLE merchandising_zones ADD COLUMN description TEXT NULL AFTER subtitle',
        'ALTER TABLE merchandising_zones ADD COLUMN status VARCHAR(24) NOT NULL DEFAULT "active" AFTER is_enabled',
        'ALTER TABLE merchandising_zones ADD COLUMN created_at DATETIME NULL AFTER end_at',
        'ALTER TABLE merchandising_zones ADD UNIQUE KEY uk_mz_code (code)',
        'ALTER TABLE merchandising_zones ADD INDEX idx_mz_code (code)',
        'ALTER TABLE merchandising_zones ADD INDEX idx_mz_status (status)',
        'ALTER TABLE merchandising_zone_items ADD COLUMN id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE FIRST',
        'ALTER TABLE merchandising_zone_items ADD COLUMN status VARCHAR(24) NOT NULL DEFAULT "active" AFTER is_enabled',
        'ALTER TABLE merchandising_zone_items ADD COLUMN created_at DATETIME NULL AFTER end_at',
        'ALTER TABLE merchandising_zone_items ADD COLUMN updated_at DATETIME NULL AFTER created_at',
        'ALTER TABLE merchandising_zone_items ADD INDEX idx_mzi_section_order (zone_id, status, sort_order, id)',
        'ALTER TABLE merchandising_zone_items ADD INDEX idx_mzi_schedule (zone_id, status, start_at, end_at)',
        'ALTER TABLE merchandising_zone_items ADD INDEX idx_mzi_product_section (product_id, zone_id)',
        'UPDATE products SET status = IF(is_published = 1, "active", "inactive") WHERE status IS NULL OR status = ""',
        'UPDATE products SET sale_price = promo_price WHERE sale_price IS NULL AND promo_price IS NOT NULL',
        'UPDATE categories SET status = IF(is_visible = 1, "active", "inactive") WHERE status IS NULL OR status = ""',
        'UPDATE merchandising_zones SET status = IF(is_enabled = 1, "active", "inactive") WHERE status IS NULL OR status = ""',
        'UPDATE merchandising_zone_items SET status = IF(is_enabled = 1, "active", "inactive") WHERE status IS NULL OR status = ""',
      ]) {
        try {
          await dbPool.execute(alterSql);
        } catch {
          // Column, index, or constraint already exists
        }
      }
      schemaInitialized = true;
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  await schemaPromise;
}

export async function testMysqlConnection(): Promise<MysqlConfigStatus> {
  if (!isMysqlConfigured()) {
    return {
      configured: false,
      connected: false,
      engine: 'local-file',
    };
  }

  try {
    const dbPool = getMysqlPool();
    await dbPool.query('SELECT 1 AS ok');
    await ensureMysqlSchema();
    const opts = buildPoolOptions();
    return {
      configured: true,
      connected: true,
      engine: 'mysql',
      host: opts.host,
      database: opts.database,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      engine: 'mysql',
      error: err instanceof Error ? err.message : 'Unable to connect to MySQL database',
    };
  }
}
