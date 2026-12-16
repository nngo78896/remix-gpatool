/**
 * @file server/v1/utils/response.ts
 * @description Standardized JSON response helpers, custom error class, and UTC schedule evaluation utilities.
 */

import type { Response } from 'express';
import type { ScheduleStatus, V1ErrorResponse, V1PaginationMeta, V1SuccessResponse } from '../types/v1';

export class V1ApiError extends Error {
  public readonly status: number;
  public readonly errorCode: string;
  public readonly errors?: { field?: string; message: string }[];

  constructor(
    status: number,
    errorCode: string,
    message: string,
    errors?: { field?: string; message: string }[]
  ) {
    super(message);
    this.name = 'V1ApiError';
    this.status = status;
    this.errorCode = errorCode;
    this.errors = errors;
  }
}

export function sendV1Success<T, M = Record<string, unknown>>(
  res: Response,
  data: T,
  meta: M = {} as M,
  status = 200
): void {
  const payload: V1SuccessResponse<T, M> = {
    success: true,
    data,
    meta,
  };
  res.status(status).json(payload);
}

export function sendV1Error(res: Response, err: unknown): void {
  if (err instanceof V1ApiError) {
    const body: V1ErrorResponse = {
      success: false,
      error_code: err.errorCode,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    };
    res.status(err.status).json(body);
    return;
  }

  console.error('[API v1] Unexpected error:', err);
  const body: V1ErrorResponse = {
    success: false,
    error_code: 'INTERNAL_SERVER_ERROR',
    message: 'Lỗi hệ thống khi xử lý yêu cầu API v1.',
  };
  res.status(500).json(body);
}

export function formatUtcIso(value?: string | Date | null): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function computeScheduleStatus(
  startAt?: string | Date | null,
  endAt?: string | Date | null,
  nowMs = Date.now()
): ScheduleStatus {
  if (startAt) {
    const startMs = new Date(startAt).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) {
      return 'scheduled';
    }
  }
  if (endAt) {
    const endMs = new Date(endAt).getTime();
    if (!Number.isNaN(endMs) && nowMs > endMs) {
      return 'expired';
    }
  }
  return 'running';
}

export function isWithinUtcWindow(
  startAt?: string | Date | null,
  endAt?: string | Date | null,
  nowMs = Date.now()
): boolean {
  return computeScheduleStatus(startAt, endAt, nowMs) === 'running';
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  total: number,
  extra: Partial<V1PaginationMeta> = {}
): V1PaginationMeta {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    total_pages: totalPages,
    has_next: page < totalPages,
    has_prev: page > 1 && total > 0,
    ...extra,
  };
}
