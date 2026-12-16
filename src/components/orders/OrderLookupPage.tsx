import React, { FormEvent, useState } from 'react';
import { PackageSearch, Search, UserRound } from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import { OrderRecord } from '../../types/store';
import { formatVND } from '../../utils/formatters';
import { ProductImage } from '../common/ProductImage';

interface OrderLookupPageProps {
  orders: OrderRecord[];
  initialPhone: string;
  verificationMessage?: string;
  onPhoneChange: (phone: string) => void;
  onSelectOrder: (order: OrderRecord) => void;
}

const PAGE_SIZE = 10;

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits.startsWith('84') ? `0${digits.slice(2)}` : digits;
}

function formatOrderDate(value: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(value));
}

export const OrderLookupPage: React.FC<OrderLookupPageProps> = ({
  orders,
  initialPhone,
  verificationMessage,
  onPhoneChange,
  onSelectOrder,
}) => {
  const { products: liveProducts } = useLiveCatalog();
  const [phone, setPhone] = useState(initialPhone);
  const [submittedPhone, setSubmittedPhone] = useState(initialPhone);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const normalizedSubmittedPhone = normalizePhone(submittedPhone);
  const matchedOrders = normalizedSubmittedPhone
    ? orders.filter((order) => normalizePhone(order.customerPhone) === normalizedSubmittedPhone)
    : [];
  const totalPages = Math.max(1, Math.ceil(matchedOrders.length / PAGE_SIZE));
  const visibleOrders = matchedOrders.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const firstOrder = matchedOrders[0];

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizePhone(phone);
    if (normalized.length < 9 || normalized.length > 12) {
      setError('Vui lòng nhập số điện thoại đã dùng khi đặt hàng.');
      setSubmittedPhone('');
      setPage(1);
      return;
    }
    setError('');
    setSubmittedPhone(phone);
    onPhoneChange(phone);
    setPage(1);
  };

  return (
    <main className="mx-auto min-h-[60vh] w-full max-w-[1280px] flex-1 px-3 py-4 pb-16 sm:px-6 sm:py-6 md:pb-6 lg:px-8">
      <div className="mb-3.5 flex items-center gap-2 sm:mb-5">
        <PackageSearch className="h-5 w-5 text-[#009B70] sm:h-6 sm:w-6" aria-hidden="true" />
        <h1 className="text-lg font-bold text-[#172033] sm:text-2xl">Tra cứu đơn hàng</h1>
      </div>

      <form
        onSubmit={handleSearch}
        className="mb-4 flex flex-col gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:mb-5 sm:flex-row sm:items-end sm:gap-3 sm:p-4"
      >
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-xs font-semibold text-[#334155] sm:mb-1.5 sm:text-sm">
            Số điện thoại đặt hàng
          </span>
          <span className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                onPhoneChange(event.target.value);
                setSubmittedPhone('');
                setPage(1);
                setError('');
              }}
              placeholder="Nhập số điện thoại đã dùng khi đặt hàng"
              aria-invalid={Boolean(error)}
              className="h-10 w-full rounded-lg border border-[#CBD5E1] pl-9 pr-3 text-sm text-[#172033] outline-none focus:border-[#009B70] focus:ring-2 focus:ring-[#009B70]/15 sm:h-11 sm:pl-10"
            />
          </span>
          {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
        </label>
        <button
          type="submit"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#009B70] px-4 text-xs font-semibold text-white hover:bg-[#00845F] sm:h-11 sm:px-5 sm:text-sm"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          Tra cứu
        </button>
      </form>

      {verificationMessage && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 sm:text-sm">
          {verificationMessage}
        </p>
      )}

      {normalizedSubmittedPhone && (
        matchedOrders.length > 0 ? (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#16A37A] bg-white px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F3F6] text-[#94A3B8] sm:h-10 sm:w-10">
                  <UserRound className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#172033] sm:text-sm">{firstOrder?.customerName}</p>
                  <p className="text-[11px] text-[#64748B] sm:text-xs">{firstOrder?.customerPhone}</p>
                </div>
              </div>
              <p className="text-xs font-bold text-[#172033] sm:text-sm">
                {matchedOrders.length} <span className="font-normal text-[#64748B]">đơn hàng</span>
              </p>
            </div>

            <div className="space-y-2">
              {visibleOrders.map((order) => {
                const firstItem = order.items[0];
                const product = firstItem
                  ? liveProducts.find((candidate) => candidate.id === firstItem.productId)
                  : undefined;
                const extraItemCount = Math.max(0, order.items.length - 1);
                return (
                  <button
                    key={order.orderCode}
                    type="button"
                    onClick={() => onSelectOrder(order)}
                    className="flex w-full items-center gap-2.5 rounded-lg bg-white p-2.5 text-left shadow-sm transition hover:shadow-md sm:gap-4 sm:px-4 sm:py-3"
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-[#F1F3F6] sm:h-12 sm:w-12">
                      {firstItem && (
                        <ProductImage
                          src={product?.imageUrl}
                          alt={firstItem.productName}
                          visualKind={product?.visualKind ?? 'drill'}
                          brand={product?.brand}
                          className="h-full w-full"
                        />
                      )}
                    </div>
                    <span className="min-w-0 flex-1">
                      <span className="block line-clamp-2 text-xs font-medium leading-snug text-[#172033] sm:text-sm sm:leading-relaxed">
                        {firstItem?.productName ?? `Đơn hàng #${order.orderCode}`}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#64748B]">
                        {extraItemCount > 0 ? `Và ${extraItemCount} sản phẩm khác · ` : ''}
                        {formatOrderDate(order.createdAt)}
                      </span>
                      <span className="mt-1 inline-flex rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-semibold text-[#00845F]">
                        {order.status}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1.5 sm:gap-2">
                      <span className="font-mono text-xs font-semibold text-[#009B70] tabular-nums sm:text-sm">
                        {formatVND(order.total)}
                      </span>
                      <span className="rounded border border-[#16A37A] px-2 py-0.5 text-[10px] font-semibold text-[#00845F] sm:py-1 sm:text-xs">
                        Xem chi tiết
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav className="mt-5 flex items-center justify-center gap-2" aria-label="Phân trang đơn hàng">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page === 1}
                  className="h-9 rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#475569] disabled:opacity-40"
                >
                  Trước
                </button>
                <span className="px-2 text-sm text-[#475569]">
                  Trang {page} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  disabled={page === totalPages}
                  className="h-9 rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#475569] disabled:opacity-40"
                >
                  Sau
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center">
            <PackageSearch className="mx-auto h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-[#334155]">Không tìm thấy đơn hàng</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Kiểm tra lại số điện thoại đã dùng khi đặt hàng.
            </p>
          </div>
        )
      )}
    </main>
  );
};
