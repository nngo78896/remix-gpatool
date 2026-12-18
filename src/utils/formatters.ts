/**
 * @file src/utils/formatters.ts
 * @description Các hàm tiện ích chuẩn hóa tiền tệ VNĐ, tìm kiếm tiếng Việt không dấu và nhãn nguồn điện.
 * [FE-36] Purpose: Formats currency, Vietnamese text, power labels, and order codes.
 * Related: Header.tsx, ProductCard.tsx, FilterToolbar.tsx, ProductDetailModal.tsx.
*/

import { PowerSource } from '../types/store';

/**
 * Định dạng số tiền sang chuẩn Việt Nam Đồng với dấu chấm phân cách hàng nghìn.
 * Ví dụ: 1890000 -> "1.890.000 ₫"
 */
export function formatVND(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
}

/**
 * Tách giá tiền VNĐ thành phần số chính (hàng chục -> 2 số, trăm -> 3 số, triệu -> 4 số,
 * chục triệu -> 5 số, trăm triệu -> 6 số), phần đuôi (.000) nhỏ nằm phía trên và đơn vị đ.
 */
export function splitVndPriceParts(amount: number): { main: string; sup: string; unit: string } {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  const formatted = new Intl.NumberFormat('vi-VN').format(safeAmount);
  const lastDotIndex = formatted.lastIndexOf('.');
  if (lastDotIndex > 0) {
    return {
      main: formatted.slice(0, lastDotIndex),
      sup: formatted.slice(lastDotIndex),
      unit: 'đ',
    };
  }
  return { main: formatted, sup: '', unit: 'đ' };
}

/**
 * Tính phần trăm tiết kiệm giữa giá gốc và giá bán hiện tại.
 */
export function calcDiscountPercent(price: number, originalPrice?: number): number | null {
  if (!originalPrice || originalPrice <= price) {
    return null;
  }
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

/**
 * Chuyển chuỗi tiếng Việt có dấu sang không dấu và viết thường để tìm kiếm thân thiện
 * (giúp người lớn tuổi gõ không dấu vẫn tìm đúng sản phẩm).
 */
export function normalizeVietnameseText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/**
 * Trả về nhãn tiếng Việt dễ hiểu cho loại nguồn năng lượng.
 */
export function getPowerSourceLabel(source: PowerSource): string {
  switch (source) {
    case 'pin':
      return 'Dùng Pin sạc';
    case 'dien':
      return 'Dùng Điện 220V';
    case 'khinen':
      return 'Khí nén';
    case 'thucong':
      return 'Dụng cụ cơ';
  }
}

/**
 * Tạo mã đơn hàng dễ đọc cho khách hàng tra cứu.
 */
export function generateOrderCode(): string {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `GPA-${randomDigits}`;
}
