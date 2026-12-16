/**
 * @file frontend/admin_page/components/tables/DataTable.tsx
 * @description Bảng dữ liệu chuẩn công nghiệp: tiêu đề cố định, chọn hàng loạt, phân trang rõ ràng, responsive.
 */

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EmptyState } from '../common/AdminUi';

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  unitLabel?: string;
  compact?: boolean;
  className?: string;
}

function buildPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  pageSize,
  totalItems,
  onPageChange,
  unitLabel = 'mục',
  compact = false,
  className = '',
}) => {
  if (totalItems <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, totalItems);
  const pageNumbers = compact ? [] : buildPageNumbers(safePage, totalPages);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 sm:px-4 sm:py-2.5 text-[11px] sm:text-xs text-[#64748B] ${className}`}
    >
      <span className="tabular-nums">
        Hiển thị {startIdx}–{endIdx} trên <strong className="text-[#0F172A]">{totalItems}</strong>{' '}
        {unitLabel}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Trang trước"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        {compact || totalPages <= 1 ? (
          <span className="px-2 font-medium text-[#0F172A] tabular-nums">
            Trang {safePage} / {totalPages}
          </span>
        ) : (
          pageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`e-${idx}`} className="px-1 text-[#94A3B8]">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                className={`inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg border px-2 text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                  item === safePage
                    ? 'border-[#0F172A] bg-[#0F172A] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
              >
                {item}
              </button>
            )
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Trang sau"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T extends { id: string }> {
  rows: T[];
  columns: DataTableColumn<T>[];
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  selectedIds?: string[];
  onToggleSelect?: (id: string) => void;
  onToggleSelectAll?: () => void;
  emptyTitle?: string;
  emptySubtitle?: string;
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  page,
  pageSize,
  totalItems,
  onPageChange,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  emptyTitle = 'Không có dữ liệu phù hợp',
  emptySubtitle = 'Thử điều chỉnh từ khóa tìm kiếm hoặc bộ lọc hiện tại.',
}: DataTableProps<T>) {
  const selectable = Boolean(selectedIds && onToggleSelect && onToggleSelectAll);
  const allOnPageSelected =
    selectable && rows.length > 0 && rows.every((r) => selectedIds!.includes(r.id));

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} subtitle={emptySubtitle} />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs sm:text-sm">
          <thead className="sticky top-0 z-10 bg-[#F8FAFC] text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            <tr>
              {selectable && (
                <th className="w-9 sm:w-10 px-2.5 py-2.5 sm:px-4 sm:py-3">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả dòng trên trang"
                    checked={allOnPageSelected}
                    onChange={onToggleSelectAll}
                    className="h-4 w-4 rounded border-[#CBD5E1] accent-[#DC2626] cursor-pointer"
                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-2.5 py-2.5 sm:px-4 sm:py-3 whitespace-nowrap ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] bg-white">
            {rows.map((row) => {
              const isSelected = selectable && selectedIds!.includes(row.id);
              return (
                <tr
                  key={row.id}
                  className={`transition-colors hover:bg-[#F8FAFC] ${
                    isSelected ? 'bg-[#FEF2F2]/60' : ''
                  }`}
                >
                  {selectable && (
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3.5 align-middle">
                      <input
                        type="checkbox"
                        aria-label={`Chọn dòng ${row.id}`}
                        checked={isSelected}
                        onChange={() => onToggleSelect!(row.id)}
                        className="h-4 w-4 rounded border-[#CBD5E1] accent-[#DC2626] cursor-pointer"
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-2.5 py-2.5 sm:px-4 sm:py-3.5 align-middle ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={page}
        pageSize={pageSize}
        totalItems={totalItems}
        onPageChange={onPageChange}
        unitLabel="bản ghi"
      />
    </div>
  );
}
