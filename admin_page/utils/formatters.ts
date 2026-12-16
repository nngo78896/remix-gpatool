/**
 * @file frontend/admin_page/utils/formatters.ts
 * @description Các hàm định dạng tiền tệ VNĐ, ngày giờ, phần trăm, slug và bảo vệ URL an toàn cho Admin.
 */

import { AdminPaymentMethod, AdminPaymentStatus, OrderStatus } from '../types/admin';

export function formatCurrencyVND(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return 'Chưa có dữ liệu';
  }
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))} ₫`;
}

export function formatNumberVN(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value);
}

export function formatDateTimeVN(isoDate?: string): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateVN(isoDate?: string): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function toSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeTextVN(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/** Chỉ cho phép URL hợp lệ (http/https hoặc đường dẫn tương đối an toàn bắt đầu bằng /) */
export function isSafeMediaOrLinkUrl(raw?: string): boolean {
  if (!raw || !raw.trim()) return true;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function maskPhone(phone: string): string {
  const digits = phone.trim();
  if (digits.length < 7) return digits;
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  new: { label: 'Đơn mới', badgeClass: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' },
  pending_confirm: {
    label: 'Chờ xác nhận',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  confirmed: {
    label: 'Đã xác nhận',
    badgeClass: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  },
  preparing: {
    label: 'Đang chuẩn bị hàng',
    badgeClass: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  },
  shipping: {
    label: 'Đang giao',
    badgeClass: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  },
  delivered: {
    label: 'Đã giao',
    badgeClass: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  },
  completed: {
    label: 'Hoàn thành',
    badgeClass: 'bg-[#F0FDF4] text-[#15803D] border-[#86EFAC]',
  },
  cancelled: {
    label: 'Đã hủy',
    badgeClass: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
  },
  return_requested: {
    label: 'Yêu cầu đổi trả',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  refunded: {
    label: 'Đã hoàn tiền',
    badgeClass: 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8]',
  },
};

export const PAYMENT_METHOD_LABELS: Record<AdminPaymentMethod, string> = {
  cash: 'Tiền mặt tại quầy',
  bank_transfer: 'Chuyển khoản ngân hàng',
  cod: 'Thu hộ (COD)',
  gateway: 'Cổng thanh toán',
};

export const PAYMENT_STATUS_META: Record<
  AdminPaymentStatus,
  { label: string; badgeClass: string }
> = {
  unpaid: { label: 'Chưa thanh toán', badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]' },
  paid: { label: 'Đã thanh toán', badgeClass: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]' },
  partial: { label: 'Thanh toán một phần', badgeClass: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' },
  pending_reconcile: {
    label: 'Chờ đối soát',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  refunded: { label: 'Đã hoàn tiền', badgeClass: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]' },
};
