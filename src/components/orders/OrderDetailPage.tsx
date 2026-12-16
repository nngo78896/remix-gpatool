import React from 'react';
import { OrderRecord } from '../../types/store';
import { formatVND } from '../../utils/formatters';
import { useLiveCatalog } from '../../data/liveCatalog';
import { ProductImage } from '../common/ProductImage';

interface OrderDetailPageProps {
  order: OrderRecord;
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(value);
}

function getWarrantyExpiry(createdAt: string, warrantyMonths: number): string {
  const expiresAt = new Date(createdAt);
  expiresAt.setMonth(expiresAt.getMonth() + warrantyMonths);
  return formatDate(expiresAt);
}

export const OrderDetailPage: React.FC<OrderDetailPageProps> = ({ order }) => {
  const { products: liveProducts } = useLiveCatalog();
  return (
  <main className="mx-auto min-h-[60vh] w-full max-w-[1280px] flex-1 px-3 py-4 pb-16 sm:px-6 sm:py-6 md:pb-6 lg:px-8">
    <section className="rounded-xl bg-white p-3.5 shadow-sm sm:p-6">
      <h1 className="text-lg font-bold text-[#009B70] sm:text-2xl">Chi tiết đơn hàng</h1>
      <dl className="mt-2.5 space-y-1.5 text-xs text-[#172033] sm:mt-3 sm:text-sm">
        <div className="flex flex-wrap gap-x-2">
          <dt>Mã đơn hàng:</dt>
          <dd className="font-semibold">{order.orderCode}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt>Ngày:</dt>
          <dd>{formatDate(new Date(order.createdAt))}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt>Phương thức thanh toán:</dt>
          <dd className="font-semibold">
            {order.paymentMethod === 'bank-transfer' ? 'Chuyển khoản ngân hàng' : 'Thanh toán khi nhận hàng'}
          </dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt>Trạng thái:</dt>
          <dd>
            <span className="inline-flex rounded bg-[#ECFDF5] px-2 py-0.5 text-xs font-semibold text-[#00845F]">
              {order.status}
            </span>
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex items-center justify-between border-b border-[#E2E8F0] pb-2 text-xs font-medium text-[#526178] sm:text-sm">
        <span>Thông tin sản phẩm</span>
        <span>Thành tiền</span>
      </div>
      <ul className="divide-y divide-[#E2E8F0]">
        {order.items.map((item, index) => {
          const product = liveProducts.find((candidate) => candidate.id === item.productId);
          return (
            <li
              key={`${item.sku}-${index}`}
              className="flex items-center gap-3 py-3 sm:gap-4"
            >
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-[#F1F3F6] sm:h-14 sm:w-14">
                <ProductImage
                  src={product?.imageUrl}
                  alt={item.productName}
                  visualKind={product?.visualKind ?? 'drill'}
                  brand={product?.brand}
                  className="h-full w-full"
                />
                <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-bold text-white">
                  {item.quantity}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs font-medium text-[#172033] sm:text-sm">{item.productName}</p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {item.variantLabel} · Hạn bảo hành đến: {getWarrantyExpiry(order.createdAt, item.warrantyMonths)}
                </p>
              </div>
              <span className="shrink-0 whitespace-nowrap font-mono text-xs text-[#172033] tabular-nums sm:text-sm">
                {formatVND(item.unitPrice * item.quantity)}
              </span>
            </li>
          );
        })}
      </ul>

      <dl className="space-y-2 border-t border-[#E2E8F0] pt-3 text-xs sm:text-sm">
        <div className="flex items-center justify-between gap-3 text-[#64748B]">
          <dt>Tạm tính</dt>
          <dd className="font-mono text-[#172033] tabular-nums">{formatVND(order.subtotal)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 text-[#64748B]">
          <dt>Phí giao hàng</dt>
          <dd className="font-mono text-[#172033] tabular-nums">{formatVND(order.shippingFee)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3 text-sm sm:text-base">
          <dt className="text-[#526178]">Tổng cộng</dt>
          <dd className="font-mono font-bold text-[#009B70] tabular-nums">{formatVND(order.total)}</dd>
        </div>
      </dl>
    </section>
  </main>
  );
};
