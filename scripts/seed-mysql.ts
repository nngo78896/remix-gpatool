/**
 * @file scripts/seed-mysql.ts
 * @description Idempotent script to initialize the MySQL schema and seed initial GPA Tools data.
 * Usage: npm run db:seed
 */

import dotenv from 'dotenv';
import {
  ensureMysqlSchema,
  getMysqlPool,
  isMysqlConfigured,
  testMysqlConnection,
} from '../server/database/connection';
import { getDb } from '../server/repositories/storeRepository';

dotenv.config();

async function main(): Promise<void> {
  if (!isMysqlConfigured()) {
    console.error(
      'MySQL chưa được cấu hình. Vui lòng thiết lập DATABASE_URL hoặc DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD trong .env trước khi chạy db:seed.'
    );
    process.exit(1);
  }

  const status = await testMysqlConnection();
  if (!status.connected) {
    console.error(`Không thể kết nối MySQL: ${status.error || 'Unknown error'}`);
    process.exit(1);
  }

  await ensureMysqlSchema();
  const db = await getDb();

  console.log(
    `MySQL đã sẵn sàng (${status.host}/${status.database}): ` +
      `${db.categories.length} danh mục, ` +
      `${db.products.length} sản phẩm, ` +
      `${db.brands.length} thương hiệu, ` +
      `${db.employees.length} tài khoản quản trị.`
  );

  await getMysqlPool().end();
}

main().catch((err) => {
  console.error('Lỗi khi khởi tạo dữ liệu MySQL:', err);
  process.exit(1);
});
