/**
 * @file frontend/admin_page/components/charts/AdminCharts.tsx
 * @description Biểu đồ SVG thuần nhẹ theo nhận diện GPA Tools (Đỏ #DC2626 / Đen #0A0A0A / Xám #E4E4E7).
 */

import React from 'react';
import { usePagination } from '../../hooks/usePagination';
import { formatCurrencyVND } from '../../utils/formatters';
import { PaginationBar } from '../tables/DataTable';

export const DualBarChart: React.FC<{
  title: string;
  subtitle?: string;
  data: {
    label: string;
    primary: number;
    secondary?: number;
    countLabel?: string;
  }[];
  primaryLabel: string;
  secondaryLabel?: string;
}> = ({ title, subtitle, data, primaryLabel, secondaryLabel }) => {
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.primary, d.secondary ?? 0))
  );

  return (
    <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#0A0A0A]">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-[#71717A]">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3 sm:gap-4 text-[11px] sm:text-xs text-[#52525B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#DC2626]" />
            {primaryLabel}
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0A0A0A]" />
              {secondaryLabel}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 sm:mt-6 grid grid-cols-7 items-end gap-1 sm:gap-4 h-40 sm:h-48 border-b border-[#E4E4E7] pb-2">
        {data.map((d) => {
          const h1 = Math.max(4, Math.round((d.primary / maxVal) * 100));
          const h2 =
            d.secondary !== undefined
              ? Math.max(4, Math.round((d.secondary / maxVal) * 100))
              : null;
          return (
            <div key={d.label} className="group flex h-full flex-col items-center justify-end gap-1">
              <div className="flex w-full items-end justify-center gap-0.5 sm:gap-1 h-[85%]">
                <div
                  title={`${primaryLabel}: ${formatCurrencyVND(d.primary)}`}
                  style={{ height: `${d.primary > 0 ? h1 : 3}%` }}
                  className="w-2.5 sm:w-4 rounded-t bg-[#DC2626] transition-opacity group-hover:opacity-85"
                />
                {h2 !== null && (
                  <div
                    title={`${secondaryLabel}: ${formatCurrencyVND(d.secondary ?? 0)}`}
                    style={{ height: `${(d.secondary ?? 0) > 0 ? h2 : 3}%` }}
                    className="w-2.5 sm:w-4 rounded-t bg-[#0A0A0A] transition-opacity group-hover:opacity-85"
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 sm:gap-4 text-center">
        {data.map((d) => (
          <div key={d.label} className="text-[10px] sm:text-[11px] font-medium text-[#52525B] tabular-nums">
            <div className="truncate">{d.label}</div>
            {d.countLabel && <div className="text-[9px] sm:text-[10px] text-[#71717A]">{d.countLabel}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};

export const HorizontalShareList: React.FC<{
  title: string;
  subtitle?: string;
  items: { label: string; value: number; formattedValue: string }[];
  barColor?: string;
}> = ({ title, subtitle, items, barColor = 'bg-[#DC2626]' }) => {
  const maxVal = Math.max(1, ...items.map((i) => i.value));
  const { page, setPage, pageSize, totalItems, pagedItems } = usePagination(items);

  return (
    <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
      <div className="p-3.5 sm:p-5">
        <h3 className="text-sm font-semibold text-[#0A0A0A]">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-[#71717A]">{subtitle}</p>}
        <div className="mt-4 space-y-3">
          {pagedItems.map((item) => {
            const pct = Math.max(2, Math.round((item.value / maxVal) * 100));
            return (
              <div key={item.label}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[#0A0A0A]">{item.label}</span>
                  <span className="shrink-0 font-semibold text-[#52525B] tabular-nums">
                    {item.formattedValue}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                  <div style={{ width: `${pct}%` }} className={`h-full rounded-full ${barColor}`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <PaginationBar
        compact
        page={page}
        pageSize={pageSize}
        totalItems={totalItems}
        onPageChange={setPage}
        unitLabel="mục"
      />
    </div>
  );
};
