/**
 * @file frontend/admin_page/components/common/AdminUi.tsx
 * @description Bộ component dùng chung cho Admin GPA: AdminPageHeader, StatCard, ConfirmDialog, DemoDataNotice, EmptyState, ToastBanner.
 */

import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

export const AdminPageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col gap-2.5 sm:gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#0F172A]">{title}</h1>
      {subtitle && <p className="mt-0.5 sm:mt-1 text-xs leading-relaxed text-[#64748B]">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string;
  subText?: string;
  tone?: 'default' | 'red' | 'green' | 'amber' | 'blue';
  icon?: React.ReactNode;
}> = ({ label, value, subText, tone = 'default', icon }) => {
  const iconBgMap = {
    default: 'bg-[#F1F5F9] text-[#475569]',
    red: 'bg-[#FEF2F2] text-[#DC2626]',
    green: 'bg-[#F0FDF4] text-[#15803D]',
    amber: 'bg-[#FFFBEB] text-[#B45309]',
    blue: 'bg-[#EFF6FF] text-[#1D4ED8]',
  };
  const valueColorMap = {
    default: 'text-[#0F172A]',
    red: 'text-[#DC2626]',
    green: 'text-[#15803D]',
    amber: 'text-[#B45309]',
    blue: 'text-[#1D4ED8]',
  };

  return (
    <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:p-4 transition-colors hover:border-[#CBD5E1]">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] sm:text-xs font-medium text-[#64748B]">{label}</span>
        {icon && (
          <span
            className={`inline-flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg ${iconBgMap[tone]}`}
          >
            {icon}
          </span>
        )}
      </div>
      <div className={`mt-1.5 sm:mt-2 text-lg sm:text-2xl font-bold tracking-tight break-words tabular-nums ${valueColorMap[tone]}`}>
        {value}
      </div>
      {subText && <p className="mt-1 text-[11px] leading-snug text-[#64748B]">{subText}</p>}
    </div>
  );
};

export const DemoDataNotice: React.FC<{
  title?: string;
  message: string;
}> = ({ title = 'Dữ liệu minh họa & Đang chờ đồng bộ thực tế', message }) => (
  <div
    role="note"
    className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#78350F]"
  >
    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
    <div>
      <span className="font-semibold">{title}: </span>
      <span>{message}</span>
    </div>
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Đang tải dữ liệu...' }) => (
  <div className="flex min-h-[180px] sm:min-h-[220px] flex-col items-center justify-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-8 text-xs sm:text-sm text-[#475569]">
    <Loader2 className="h-5 w-5 sm:h-6 sm:w-6 animate-spin text-[#DC2626]" aria-hidden="true" />
    <span>{label}</span>
  </div>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
  >
    <div className="flex items-center gap-2">
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
      >
        Thử lại
      </button>
    )}
  </div>
);

export const ToastBanner: React.FC<{
  toast: { type: 'success' | 'error'; message: string } | null;
  onDismiss: () => void;
}> = ({ toast, onDismiss }) => {
  if (!toast) return null;
  const isSuccess = toast.type === 'success';
  return (
    <div
      role="status"
      className={`fixed inset-x-3 bottom-3 sm:inset-x-auto sm:right-5 sm:bottom-5 z-50 flex sm:max-w-md items-center gap-2 sm:gap-2.5 rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3 text-xs sm:text-sm font-medium shadow-lg ${
        isSuccess
          ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
          : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span className="flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Đóng thông báo"
        className="rounded p-1 hover:bg-black/5 cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Xác nhận',
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-3 sm:p-4 backdrop-blur-[1px]"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
              danger ? 'bg-[#FEF2F2] text-[#DC2626]' : 'bg-[#FFFBEB] text-[#B45309]'
            }`}
          >
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">{description}</p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white cursor-pointer disabled:opacity-60 ${
              danger ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#0F172A] hover:bg-[#1E293B]'
            }`}
          >
            {loading ? 'Đang xử lý...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{ title: string; subtitle?: string }> = ({
  title,
  subtitle,
}) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 py-12 text-center">
    <p className="text-sm font-semibold text-[#0F172A]">{title}</p>
    {subtitle && <p className="mt-1 max-w-md text-xs text-[#64748B]">{subtitle}</p>}
  </div>
);
