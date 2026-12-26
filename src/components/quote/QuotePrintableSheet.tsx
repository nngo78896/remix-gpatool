/**
 * @file src/components/quote/QuotePrintableSheet.tsx
 * @description Bản mẫu A4 chính thức cho Phiếu yêu cầu báo giá dùng để in trực tiếp (window.print)
 * và xuất tệp PDF tiếng Việt sắc nét (html-to-image + jsPDF).
 */

import React from 'react';
import { formatVND } from '../../utils/formatters';

export interface PrintableQuoteRow {
  name: string;
  sku: string;
  variantLabel?: string;
  quantity: number;
  unitPrice?: number;
}

export interface PrintableQuoteData {
  code: string;
  createdAt: string;
  mode: 'standard' | 'factory';
  customerName: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  deliveryLocation: string;
  customerType?: string;
  cordlessOption?: 'body_only' | 'full_kit';
  vatOption?: 'yes' | 'no';
  taxCode?: string;
  neededByDate?: string;
  attachedFileNames?: string[];
  note: string;
  brandContext?: string;
  rows: PrintableQuoteRow[];
}

interface QuotePrintableSheetProps {
  id?: string;
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  data: PrintableQuoteData;
}

function formatDateVN(isoOrDate: string): string {
  if (!isoOrDate) return '—';
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) {
    const parts = isoOrDate.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return isoOrDate;
  }
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export const QuotePrintableSheet: React.FC<QuotePrintableSheetProps> = ({
  id = 'gpa-quote-print-sheet',
  companyName,
  companyAddress,
  companyPhone,
  companyEmail,
  data,
}) => {
  const hasAnyPrice = data.rows.some(
    (row) => typeof row.unitPrice === 'number' && row.unitPrice > 0
  );
  const estimatedTotal = data.rows.reduce(
    (sum, row) => sum + (row.unitPrice && row.unitPrice > 0 ? row.unitPrice * row.quantity : 0),
    0
  );

  return (
    <article
      id={id}
      className="mx-auto w-[794px] max-w-full bg-[#FFFFFF] p-7 text-[#0A0A0A] border border-[#E4E4E7] rounded-xl font-sans"
    >
      {/* Đầu trang công ty */}
      <header className="flex items-start justify-between gap-6 border-b-2 border-[#DC2626] pb-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-[17px] font-extrabold uppercase tracking-tight text-[#DC2626]">
            {companyName}
          </div>
          <p className="text-[11px] leading-snug text-[#3F3F46]">
            Địa chỉ: {companyAddress}
          </p>
          <p className="text-[11px] text-[#3F3F46]">
            Hotline / Zalo: <span className="font-semibold text-[#0A0A0A]">{companyPhone}</span> · Email:{' '}
            <span className="font-semibold text-[#0A0A0A]">{companyEmail}</span>
          </p>
        </div>

        <div className="shrink-0 text-right space-y-0.5">
          <h2 className="text-[16px] font-black uppercase tracking-tight text-[#0A0A0A]">
            {data.mode === 'factory' ? 'YÊU CẦU BÁO GIÁ NHÀ MÁY' : 'PHIẾU YÊU CẦU BÁO GIÁ'}
          </h2>
          <p className="text-[11px] text-[#52525B]">
            Mã phiếu: <span className="font-bold text-[#DC2626]">{data.code}</span>
          </p>
          <p className="text-[11px] text-[#52525B]">Ngày lập: {formatDateVN(data.createdAt)}</p>
        </div>
      </header>

      {/* Thông tin khách hàng / nhà máy */}
      <section className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 text-[11.5px]">
        <div>
          <span className="text-[#52525B]">
            {data.mode === 'factory' ? 'Tên công ty / nhà máy: ' : 'Khách hàng / xưởng: '}
          </span>
          <span className="font-bold text-[#0A0A0A]">{data.customerName || '—'}</span>
        </div>
        <div>
          <span className="text-[#52525B]">Số điện thoại / Zalo: </span>
          <span className="font-bold text-[#0A0A0A]">{data.phone || '—'}</span>
        </div>
        {data.contactPerson && (
          <div>
            <span className="text-[#52525B]">Người liên hệ / bộ phận: </span>
            <span className="font-semibold text-[#0A0A0A]">{data.contactPerson}</span>
          </div>
        )}
        <div>
          <span className="text-[#52525B]">Email nhận báo giá: </span>
          <span className="font-semibold text-[#0A0A0A]">{data.email || '—'}</span>
        </div>
        <div className="col-span-2">
          <span className="text-[#52525B]">
            {data.mode === 'factory' ? 'Địa điểm giao (KCN, phường, tỉnh): ' : 'Giao tới: '}
          </span>
          <span className="font-semibold text-[#0A0A0A]">{data.deliveryLocation || '—'}</span>
        </div>
        {data.mode === 'standard' && data.customerType && (
          <div>
            <span className="text-[#52525B]">Nhóm khách hàng: </span>
            <span className="font-semibold text-[#0A0A0A]">{data.customerType}</span>
          </div>
        )}
        {data.mode === 'standard' && data.cordlessOption && (
          <div>
            <span className="text-[#52525B]">Máy pin: </span>
            <span className="font-semibold text-[#0A0A0A]">
              {data.cordlessOption === 'body_only' ? 'Thân máy (đã có pin)' : 'Cả bộ pin sạc'}
            </span>
          </div>
        )}
        {data.mode === 'factory' && data.vatOption && (
          <div>
            <span className="text-[#52525B]">Xuất hoá đơn VAT: </span>
            <span className="font-semibold text-[#0A0A0A]">
              {data.vatOption === 'yes' ? 'Có, xuất cho công ty' : 'Không cần'}
            </span>
          </div>
        )}
        {data.taxCode && (
          <div>
            <span className="text-[#52525B]">Mã số thuế: </span>
            <span className="font-bold text-[#0A0A0A]">{data.taxCode}</span>
          </div>
        )}
        {data.neededByDate && (
          <div>
            <span className="text-[#52525B]">Cần hàng trước ngày: </span>
            <span className="font-semibold text-[#0A0A0A]">{formatDateVN(data.neededByDate)}</span>
          </div>
        )}
        {data.brandContext && (
          <div>
            <span className="text-[#52525B]">Thương hiệu quan tâm: </span>
            <span className="font-semibold text-[#0A0A0A]">{data.brandContext}</span>
          </div>
        )}
      </section>

      {/* Bảng danh mục thiết bị */}
      <section className="mt-4">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-[#0A0A0A] text-[#FFFFFF]">
              <th className="w-10 border border-[#0A0A0A] px-2 py-2 text-center font-semibold">STT</th>
              <th className="border border-[#0A0A0A] px-2.5 py-2 text-left font-semibold">
                {data.mode === 'factory' ? 'Mã máy / Thiết bị' : 'Tên sản phẩm / Mã máy'}
              </th>
              <th className="w-28 border border-[#0A0A0A] px-2 py-2 text-left font-semibold">Quy cách</th>
              <th className="w-12 border border-[#0A0A0A] px-2 py-2 text-center font-semibold">SL</th>
              <th className="w-28 border border-[#0A0A0A] px-2 py-2 text-right font-semibold">
                Đơn giá TK
              </th>
              <th className="w-28 border border-[#0A0A0A] px-2 py-2 text-right font-semibold">
                Thành tiền TK
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="border border-[#D4D4D8] px-3 py-4 text-center text-[#71717A]"
                >
                  Chưa có sản phẩm / mã máy nào trong phiếu.
                </td>
              </tr>
            ) : (
              data.rows.map((row, idx) => {
                const lineTotal =
                  row.unitPrice && row.unitPrice > 0 ? row.unitPrice * row.quantity : 0;
                return (
                  <tr key={`${row.sku}-${idx}`} className={idx % 2 === 1 ? 'bg-[#FAFAFA]' : 'bg-[#FFFFFF]'}>
                    <td className="border border-[#D4D4D8] px-2 py-2 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-[#D4D4D8] px-2.5 py-2">
                      <div className="font-semibold text-[#0A0A0A]">{row.name}</div>
                      {row.sku && row.sku !== row.name && (
                        <div className="text-[10px] text-[#52525B]">Mã: {row.sku}</div>
                      )}
                    </td>
                    <td className="border border-[#D4D4D8] px-2 py-2 text-[#3F3F46]">
                      {row.variantLabel || '—'}
                    </td>
                    <td className="border border-[#D4D4D8] px-2 py-2 text-center font-bold tabular-nums">
                      {row.quantity}
                    </td>
                    <td className="border border-[#D4D4D8] px-2 py-2 text-right tabular-nums text-[#3F3F46]">
                      {row.unitPrice && row.unitPrice > 0 ? formatVND(row.unitPrice) : 'Báo giá sau'}
                    </td>
                    <td className="border border-[#D4D4D8] px-2 py-2 text-right font-semibold tabular-nums text-[#0A0A0A]">
                      {lineTotal > 0 ? formatVND(lineTotal) : '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {hasAnyPrice && (
            <tfoot>
              <tr className="bg-[#FEF2F2]">
                <td
                  colSpan={5}
                  className="border border-[#D4D4D8] px-2.5 py-2 text-right text-[11.5px] font-bold text-[#0A0A0A]"
                >
                  Tổng giá trị tham khảo (chưa bao gồm ưu đãi chiết khấu / phí vận chuyển)
                </td>
                <td className="border border-[#D4D4D8] px-2 py-2 text-right text-[12px] font-black tabular-nums text-[#DC2626]">
                  {formatVND(estimatedTotal)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </section>

      {/* Ghi chú & file đính kèm */}
      {(data.note || (data.attachedFileNames && data.attachedFileNames.length > 0)) && (
        <section className="mt-4 space-y-1.5 rounded-lg border border-[#E4E4E7] bg-[#FFFFFF] p-3 text-[11px] text-[#3F3F46]">
          {data.note && (
            <p>
              <span className="font-bold text-[#0A0A0A]">Ghi chú yêu cầu: </span>
              {data.note}
            </p>
          )}
          {data.attachedFileNames && data.attachedFileNames.length > 0 && (
            <p>
              <span className="font-bold text-[#0A0A0A]">File danh sách kèm theo (gửi qua Zalo): </span>
              {data.attachedFileNames.join(', ')}
            </p>
          )}
        </section>
      )}

      {/* Lưu ý báo giá */}
      <p className="mt-3 text-[10.5px] italic text-[#52525B]">
        * Lưu ý: Đơn giá hiển thị trên phiếu (nếu có) là giá tham khảo trên website. GPA Tools sẽ gửi bảng báo giá chính thức (đã gồm VAT, chiết khấu số lượng &amp; chứng từ CO/CQ nếu yêu cầu) qua Zalo hoặc email.
      </p>

      {/* Chữ ký */}
      <footer className="mt-8 grid grid-cols-2 gap-6 text-center text-[11.5px]">
        <div>
          <div className="font-bold uppercase text-[#0A0A0A]">Người yêu cầu báo giá</div>
          <div className="mt-0.5 text-[10.5px] italic text-[#71717A]">(Ký và ghi rõ họ tên)</div>
          <div className="mt-12 font-semibold text-[#0A0A0A]">
            {data.contactPerson || data.customerName || ''}
          </div>
        </div>
        <div>
          <div className="font-bold uppercase text-[#0A0A0A]">Đại diện {companyName}</div>
          <div className="mt-0.5 text-[10.5px] italic text-[#71717A]">(Bộ phận kinh doanh / thu mua)</div>
          <div className="mt-12 text-[10.5px] text-[#52525B]">Hotline: {companyPhone}</div>
        </div>
      </footer>
    </article>
  );
};
