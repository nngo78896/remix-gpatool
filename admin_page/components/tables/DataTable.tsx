/**
 * @file frontend/admin_page/components/tables/DataTable.tsx
 * @description Bảng dữ liệu chuẩn quản trị: cột căn chỉnh đều, tùy chỉnh ẩn/hiện cột, chọn hàng loạt,
 * phân trang rõ ràng và hỗ trợ hiển thị responsive trên màn hình nhỏ.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Columns3, RotateCcw } from 'lucide-react';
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
      className={`flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 sm:px-4 text-xs text-[#64748B] ${className}`}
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
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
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
                className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg border px-2 text-xs font-medium tabular-nums cursor-pointer transition-colors ${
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
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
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
  /** Cho phép người dùng ẩn/hiện cột này qua menu "Tùy chỉnh cột" */
  optional?: boolean;
  /** Mặc định ẩn khi chưa cấu hình */
  defaultHidden?: boolean;
  widthClass?: string;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T extends { id: string }> {
  tableId?: string;
  rows: T[];
  columns: DataTableColumn<T>[];
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  unitLabel?: string;
  selectedIds?: string[];
  onToggleSelect?: (id: string) => void;
  onToggleSelectAll?: () => void;
  emptyTitle?: string;
  emptySubtitle?: string;
  toolbarLeft?: React.ReactNode;
  mobileCardRender?: (row: T, isSelected: boolean, toggleSelect?: () => void) => React.ReactNode;
}

export function DataTable<T extends { id: string }>({
  tableId,
  rows,
  columns,
  page,
  pageSize,
  totalItems,
  onPageChange,
  unitLabel = 'bản ghi',
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  emptyTitle = 'Không có dữ liệu phù hợp',
  emptySubtitle = 'Thử điều chỉnh từ khóa tìm kiếm hoặc bộ lọc hiện tại.',
  toolbarLeft,
  mobileCardRender,
}: DataTableProps<T>) {
  const selectable = Boolean(selectedIds && onToggleSelect && onToggleSelectAll);
  const allOnPageSelected =
    selectable && rows.length > 0 && rows.every((r) => selectedIds!.includes(r.id));

  const optionalColumns = useMemo(
    () => columns.filter((col) => col.optional || col.defaultHidden),
    [columns]
  );
  const hasColumnCustomization = optionalColumns.length > 0;
  const storageKey = tableId ? `gpa_admin_hidden_cols_${tableId}` : null;

  const defaultHiddenKeys = useMemo(
    () => columns.filter((c) => c.defaultHidden).map((c) => c.key),
    [columns]
  );

  const [hiddenKeys, setHiddenKeys] = useState<string[]>(() => {
    if (!storageKey || typeof window === 'undefined') return defaultHiddenKeys;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
      }
    } catch {
      // ignore storage parse failure
    }
    return defaultHiddenKeys;
  });

  const [colMenuOpen, setColMenuOpen] = useState(false);
  const colMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(hiddenKeys));
    } catch {
      // ignore storage quota errors
    }
  }, [storageKey, hiddenKeys]);

  useEffect(() => {
    if (!colMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) {
        setColMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [colMenuOpen]);

  const visibleColumns = useMemo(
    () =>
      columns.filter(
        (col) => !(col.optional || col.defaultHidden) || !hiddenKeys.includes(col.key)
      ),
    [columns, hiddenKeys]
  );

  const toggleColumn = (key: string) => {
    setHiddenKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} subtitle={emptySubtitle} />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
      {(toolbarLeft || hasColumnCustomization) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 sm:px-4">
          <div className="text-xs text-[#64748B]">{toolbarLeft}</div>
          {hasColumnCustomization && (
            <div ref={colMenuRef} className="relative ml-auto">
              <button
                type="button"
                onClick={() => setColMenuOpen((prev) => !prev)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap"
              >
                <Columns3 className="h-3.5 w-3.5 text-[#64748B]" />
                <span>Tùy chỉnh cột</span>
              </button>
              {colMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-56 rounded-xl border border-[#E2E8F0] bg-white p-2.5 shadow-md text-xs">
                  <div className="mb-2 flex items-center justify-between border-b border-[#F1F5F9] pb-1.5">
                    <span className="font-semibold text-[#0F172A]">Hiển thị cột phụ</span>
                    <button
                      type="button"
                      onClick={() => setHiddenKeys(defaultHiddenKeys)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Mặc định</span>
                    </button>
                  </div>
                  <div className="space-y-1">
                    {optionalColumns.map((col) => {
                      const visible = !hiddenKeys.includes(col.key);
                      return (
                        <label
                          key={col.key}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-[#F8FAFC] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={visible}
                            onChange={() => toggleColumn(col.key)}
                            className="h-3.5 w-3.5 rounded accent-[#DC2626]"
                          />
                          <span className="text-[#0F172A]">{col.header}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile card list (optional) */}
      {mobileCardRender && (
        <div className="divide-y divide-[#E2E8F0] md:hidden">
          {selectable && (
            <div className="flex items-center justify-between bg-[#F8FAFC] px-3 py-2 text-xs">
              <label className="inline-flex items-center gap-2 font-medium text-[#475569] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={onToggleSelectAll}
                  className="h-4 w-4 rounded border-[#CBD5E1] accent-[#DC2626]"
                />
                <span>Chọn tất cả trên trang</span>
              </label>
              <span className="tabular-nums text-[#64748B]">{rows.length} dòng</span>
            </div>
          )}
          {rows.map((row) => {
            const isSelected = selectable && selectedIds!.includes(row.id);
            return (
              <div key={row.id} className={isSelected ? 'bg-[#FEF2F2]/50' : 'bg-white'}>
                {mobileCardRender(
                  row,
                  Boolean(isSelected),
                  selectable ? () => onToggleSelect!(row.id) : undefined
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Desktop & Tablet table */}
      <div className={`overflow-x-auto ${mobileCardRender ? 'hidden md:block' : ''}`}>
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs sm:text-[13px]">
          <thead className="sticky top-0 z-10 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            <tr>
              {selectable && (
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả dòng trên trang"
                    checked={allOnPageSelected}
                    onChange={onToggleSelectAll}
                    className="h-4 w-4 rounded border-[#CBD5E1] accent-[#DC2626] cursor-pointer"
                  />
                </th>
              )}
              {visibleColumns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 whitespace-nowrap ${col.widthClass ?? ''} ${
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
                  className={`min-h-[58px] transition-colors hover:bg-[#F8FAFC] ${
                    isSelected ? 'bg-[#FEF2F2]/50' : ''
                  }`}
                >
                  {selectable && (
                    <td className="px-4 py-3.5 align-middle">
                      <input
                        type="checkbox"
                        aria-label={`Chọn dòng ${row.id}`}
                        checked={isSelected}
                        onChange={() => onToggleSelect!(row.id)}
                        className="h-4 w-4 rounded border-[#CBD5E1] accent-[#DC2626] cursor-pointer"
                      />
                    </td>
                  )}
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3.5 align-middle ${col.widthClass ?? ''} ${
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
        unitLabel={unitLabel}
      />
    </div>
  );
}
