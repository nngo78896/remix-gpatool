/**
 * @file frontend/admin_page/pages/activity-logs/ActivityLogsPage.tsx
 * @description Nhật ký hoạt động, giám sát bảo mật và Sao lưu / Khôi phục cơ sở dữ liệu JSON.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  RefreshCw,
  Search,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
} from '../../components/common/AdminUi';
import { DataTable, DataTableColumn } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import { ActivityLogEntry } from '../../types/admin';
import { downloadCsvFile } from '../../utils/csv';
import { formatDateTimeVN, normalizeTextVN } from '../../utils/formatters';
import { ADMIN_MODULE_LABELS, ROLE_LABELS } from '../../utils/permissions';

const SEVERITY_BADGE: Record<ActivityLogEntry['severity'], string> = {
  info: 'border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]',
  warning: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  critical: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
};

const SEVERITY_LABEL: Record<ActivityLogEntry['severity'], string> = {
  info: 'Thông thường',
  warning: 'Lưu ý',
  critical: 'Quan trọng',
};

export const ActivityLogsPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
}> = ({ onToast, embedded = false }) => {
  const { user, can } = useAdminAuth();
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | ActivityLogEntry['severity']>('all');
  const [moduleFilter, setModuleFilter] = useState<string>('all');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestoreSnapshot, setPendingRestoreSnapshot] = useState<Record<string, unknown> | null>(null);
  const [restoring, setRestoring] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<{ items: ActivityLogEntry[] }>('/activity-logs');
      setLogs(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải nhật ký hoạt động.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    const q = normalizeTextVN(query);
    return logs.filter((item) => {
      if (severityFilter !== 'all' && item.severity !== severityFilter) return false;
      if (moduleFilter !== 'all' && item.module !== moduleFilter) return false;
      if (!q) return true;
      return (
        normalizeTextVN(item.actorName).includes(q) ||
        normalizeTextVN(item.action).includes(q) ||
        normalizeTextVN(item.detail).includes(q) ||
        normalizeTextVN(item.targetLabel ?? '').includes(q)
      );
    });
  }, [logs, query, severityFilter, moduleFilter]);

  const { page, setPage, pageSize, pagedItems: pagedRows } = usePagination(filteredLogs);

  const handleExportLogsCsv = () => {
    const headers = ['Thời gian', 'Mức độ', 'Người thực hiện', 'Vai trò', 'Phân hệ', 'Hành động', 'Chi tiết'];
    const rows = filteredLogs.map((l) => [
      formatDateTimeVN(l.at),
      SEVERITY_LABEL[l.severity],
      l.actorName,
      ROLE_LABELS[l.actorRole],
      l.module === 'auth' ? 'Xác thực' : ADMIN_MODULE_LABELS[l.module],
      l.action,
      l.detail,
    ]);
    downloadCsvFile(`gpa-nhat-ky-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    onToast('success', 'Đã xuất tệp CSV nhật ký hoạt động.');
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await adminFetch<{ exportedAt: string; snapshot: unknown }>('/system/backup');
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gpa-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onToast('success', 'Đã tải xuống bản sao lưu JSON (đã loại bỏ mật khẩu).');
      await loadLogs();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xuất sao lưu hệ thống.');
    }
  };

  const handleRestoreFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { snapshot?: Record<string, unknown> };
      const snap = parsed.snapshot ?? (parsed as unknown as Record<string, unknown>);
      if (!snap || !Array.isArray(snap.products) || !Array.isArray(snap.orders)) {
        onToast('error', 'Tệp sao lưu JSON không đúng định dạng GPA Admin.');
        return;
      }
      setPendingRestoreSnapshot(snap);
    } catch {
      onToast('error', 'Không thể đọc tệp JSON sao lưu.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestoreSnapshot) return;
    setRestoring(true);
    try {
      await adminFetch('/system/restore', {
        method: 'POST',
        body: { snapshot: pendingRestoreSnapshot },
      });
      setPendingRestoreSnapshot(null);
      onToast('success', 'Đã khôi phục dữ liệu hệ thống thành công.');
      await loadLogs();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể khôi phục dữ liệu.');
    } finally {
      setRestoring(false);
    }
  };

  const canRestore =
    can('settings', 'approve') &&
    (user?.roleId === 'super_admin' || user?.roleId === 'store_owner');

  const columns: DataTableColumn<ActivityLogEntry>[] = [
    {
      key: 'at',
      header: 'Thời gian',
      render: (r) => (
        <span className="whitespace-nowrap text-xs text-[#52525B] tabular-nums">
          {formatDateTimeVN(r.at)}
        </span>
      ),
    },
    {
      key: 'severity',
      header: 'Mức độ',
      render: (r) => (
        <span
          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium ${SEVERITY_BADGE[r.severity]}`}
        >
          {SEVERITY_LABEL[r.severity]}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Người thực hiện',
      render: (r) => (
        <div>
          <div className="text-xs font-semibold text-[#0A0A0A]">{r.actorName}</div>
          <div className="text-[11px] text-[#71717A]">{ROLE_LABELS[r.actorRole]}</div>
        </div>
      ),
    },
    {
      key: 'module',
      header: 'Phân hệ / Mã lệnh',
      render: (r) => (
        <div>
          <div className="text-xs font-medium text-[#0A0A0A]">
            {r.module === 'auth' ? 'Xác thực & Phiên' : ADMIN_MODULE_LABELS[r.module]}
          </div>
          <div className="font-mono text-[11px] text-[#71717A]">{r.action}</div>
        </div>
      ),
    },
    {
      key: 'detail',
      header: 'Chi tiết thao tác',
      render: (r) => <p className="max-w-lg text-xs text-[#27272A]">{r.detail}</p>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {embedded ? (
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">Nhật ký hoạt động & Sao lưu</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Theo dõi thao tác nhạy cảm và xuất/khôi phục bản sao lưu hệ thống.
            </p>
          </div>
        ) : (
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Nhật ký hoạt động & Bảo mật</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Giám sát thao tác nhạy cảm (giá bán, tồn kho, hoàn tiền, phân quyền) và sao lưu / khôi phục dữ liệu.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {can('activity_logs', 'export') && (
            <>
              <button
                type="button"
                onClick={handleExportLogsCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Xuất nhật ký CSV</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#27272A] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Sao lưu JSON</span>
              </button>
            </>
          )}

          {canRestore && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Khôi phục JSON</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={loadLogs}
            aria-label="Làm mới nhật ký"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] hover:text-[#0A0A0A] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bộ lọc tìm kiếm */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 rounded-xl border border-[#E4E4E7] bg-white p-3 sm:p-4">
        <div className="relative w-full min-w-0 sm:flex-1 sm:min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo nhân viên, hành động, SKU hoặc chi tiết..."
            className="h-9 w-full rounded-lg border border-[#D4D4D8] pr-3 pl-9 text-xs"
          />
        </div>

        <select
          value={severityFilter}
          onChange={(e) => {
            setSeverityFilter(e.target.value as 'all' | ActivityLogEntry['severity']);
            setPage(1);
          }}
          className="h-9 w-full sm:w-auto rounded-lg border border-[#D4D4D8] px-3 text-xs"
        >
          <option value="all">Tất cả mức độ</option>
          <option value="info">Thông thường</option>
          <option value="warning">Lưu ý</option>
          <option value="critical">Quan trọng (Critical)</option>
        </select>

        <select
          value={moduleFilter}
          onChange={(e) => {
            setModuleFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 w-full sm:w-auto rounded-lg border border-[#D4D4D8] px-3 text-xs"
        >
          <option value="all">Tất cả phân hệ</option>
          <option value="auth">Xác thực & Đăng nhập</option>
          {(Object.keys(ADMIN_MODULE_LABELS) as (keyof typeof ADMIN_MODULE_LABELS)[]).map((m) => (
            <option key={m} value={m}>
              {ADMIN_MODULE_LABELS[m]}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadLogs} />}
      {loading && logs.length === 0 ? (
        <LoadingState />
      ) : (
        <DataTable
          rows={pagedRows}
          columns={columns}
          page={page}
          pageSize={pageSize}
          totalItems={filteredLogs.length}
          onPageChange={setPage}
          emptyTitle="Không tìm thấy bản ghi nhật ký phù hợp"
        />
      )}

      <div className="flex items-start gap-2.5 rounded-xl border border-[#E4E4E7] bg-white px-4 py-3 text-xs text-[#52525B]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
        <span>
          Lưu ý bảo mật: Tệp sao lưu JSON tự động loại bỏ toàn bộ mã băm mật khẩu nhân viên. Khi khôi phục từ bản sao lưu, hệ thống giữ nguyên tài khoản đăng nhập hiện tại để tránh mất quyền truy cập.
        </span>
      </div>

      <ConfirmDialog
        open={Boolean(pendingRestoreSnapshot)}
        title="Xác nhận khôi phục dữ liệu hệ thống"
        description={`Bản sao lưu chứa ${(pendingRestoreSnapshot?.products as unknown[] | undefined)?.length ?? 0} sản phẩm và ${(pendingRestoreSnapshot?.orders as unknown[] | undefined)?.length ?? 0} đơn hàng. Dữ liệu danh mục, đơn hàng, kho hiện tại sẽ được thay thế bằng bản sao lưu này.`}
        confirmLabel="Khôi phục ngay"
        loading={restoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingRestoreSnapshot(null)}
      />
    </div>
  );
};
