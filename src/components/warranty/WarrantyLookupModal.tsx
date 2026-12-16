/**
 * @file src/components/warranty/WarrantyLookupModal.tsx
 * @description Hộp thoại Tra cứu đơn hàng & Bảo hành điện tử theo Số điện thoại hoặc Mã đơn hàng.
 * Giúp khách hàng kiểm tra trạng thái giao hàng và thời hạn bảo hành chính hãng minh bạch.
 * [FE-28] Purpose: Looks up orders and warranty details using customer information.
 * Related: App.tsx, useStoreState.ts, types/store.ts.
*/

import React, { useEffect, useState } from 'react';
import { Search, ShieldCheck, X } from 'lucide-react';
import { OrderRecord } from '../../types/store';
import { formatVND } from '../../utils/formatters';

/**
 * [FE-28-S01] Purpose: Defines the props contract for warranty lookup modal.
 * Related: App.tsx, useStoreState.ts, types/store.ts.
 * File: src/components/warranty/WarrantyLookupModal.tsx.
 */
interface WarrantyLookupModalProps {
  open: boolean;
  orders: OrderRecord[];
  onClose: () => void;
}

/**
 * [FE-28-S02] Purpose: Renders the warranty lookup modal interface and connects its props to storefront behavior.
 * Related: App.tsx, useStoreState.ts, types/store.ts.
 * File: src/components/warranty/WarrantyLookupModal.tsx.
 */
export const WarrantyLookupModal: React.FC<WarrantyLookupModalProps> = ({
  open,
  orders,
  onClose,
}) => {
  const [lookupInput, setLookupInput] = useState('VL-260891');
  const [searched, setSearched] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const cleanInput = lookupInput.trim().toLowerCase();
  const matchedOrders = searched
    ? orders.filter(
        (order) =>
          order.orderCode.toLowerCase().includes(cleanInput) ||
          order.customerPhone.replace(/\s+/g, '').includes(cleanInput.replace(/\s+/g, ''))
      )
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="warranty-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-6"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-3.5 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#DC2626] sm:h-5 sm:w-5" aria-hidden="true" />
            <h2 id="warranty-title" className="truncate text-sm font-bold text-[#0F172A] sm:text-lg">
              Tra cứu đơn hàng & Bảo hành điện tử
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tra cứu"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer sm:h-10 sm:w-10"
          >
            <X className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>

        <div className="space-y-4 p-3.5 sm:space-y-5 sm:p-6">
          <p className="text-xs leading-relaxed text-[#475569] sm:text-sm">
            Nhập mã đơn hàng (ví dụ mẫu: <strong className="font-mono">VL-260891</strong>) hoặc số
            điện thoại đã dùng khi đặt hàng (<strong className="font-mono">0908123456</strong>).
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearched(true);
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => {
                  setLookupInput(e.target.value);
                  setSearched(true);
                }}
                placeholder="Nhập mã đơn hàng hoặc số điện thoại..."
                className="h-10 w-full rounded-xl border border-[#CBD5E1] pr-3 pl-9 text-sm text-[#0F172A] focus:border-[#DC2626] focus:outline-none sm:h-12 sm:pr-4 sm:pl-10"
              />
            </div>
            <button
              type="submit"
              className="h-10 shrink-0 rounded-xl bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-[#DC2626] transition-colors cursor-pointer sm:h-12 sm:px-5 sm:text-sm"
            >
              Tra cứu ngay
            </button>
          </form>

          {cleanInput === '' ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-center text-xs text-[#475569] sm:p-6 sm:text-sm">
              Vui lòng nhập mã đơn hàng hoặc số điện thoại để bắt đầu tra cứu.
            </div>
          ) : matchedOrders.length === 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-center text-xs text-[#475569] sm:p-6 sm:text-sm">
              Không tìm thấy đơn hàng khớp với <strong>&ldquo;{lookupInput}&rdquo;</strong>. Bạn có
              thể gọi tổng đài <strong>1800-6868</strong> để kiểm tra trực tiếp.
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {matchedOrders.map((order) => (
                <div
                  key={order.orderCode}
                  className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:space-y-3 sm:p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                    <div>
                      <span className="font-mono text-base font-bold text-[#0F172A]">
                        Đơn hàng #{order.orderCode}
                      </span>
                      <span className="ml-2 text-xs text-[#64748B]">
                        · Ngày đặt: {new Date(order.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-[#15803D]">{order.status}</span>
                  </div>

                  <div className="text-sm text-[#334155]">
                    Khách hàng: <strong>{order.customerName}</strong> ({order.customerPhone})
                  </div>

                  <ul className="space-y-2">
                    {order.items.map((item) => (
                      <li
                        key={item.sku}
                        className="flex flex-col justify-between gap-1 rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="font-semibold text-[#0F172A]">{item.productName}</div>
                          <div className="text-xs text-[#475569]">
                            {item.variantLabel} · SL: {item.quantity} · Bảo hành điện tử:{' '}
                            <strong className="text-[#15803D]">{item.warrantyMonths} tháng</strong>
                          </div>
                        </div>
                        <div className="font-mono font-bold text-[#DC2626] tabular-nums">
                          {formatVND(item.unitPrice * item.quantity)}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
