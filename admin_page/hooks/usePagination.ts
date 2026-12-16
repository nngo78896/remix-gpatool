/**
 * @file admin_page/hooks/usePagination.ts
 * @description Hook phân trang chuẩn cho toàn bộ bảng, thẻ và tab trong trang quản trị (tối đa 8 mục/trang).
 */

import { useCallback, useMemo, useState } from 'react';

export const ADMIN_PAGE_SIZE = 8;

export interface PaginationResult<T> {
  page: number;
  setPage: (nextPage: number) => void;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  offset: number;
  pagedItems: T[];
}

export function usePagination<T>(
  items: readonly T[],
  pageSize: number = ADMIN_PAGE_SIZE
): PaginationResult<T> {
  const [rawPage, setRawPage] = useState(1);

  const safeSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.min(Math.max(1, rawPage), totalPages);
  const offset = (page - 1) * safeSize;

  const setPage = useCallback((nextPage: number) => {
    const normalized = Number.isFinite(nextPage) ? Math.floor(nextPage) : 1;
    setRawPage(Math.max(1, normalized));
  }, []);

  const pagedItems = useMemo(
    () => items.slice(offset, offset + safeSize),
    [items, offset, safeSize]
  );

  return {
    page,
    setPage,
    pageSize: safeSize,
    totalItems,
    totalPages,
    offset,
    pagedItems,
  };
}
