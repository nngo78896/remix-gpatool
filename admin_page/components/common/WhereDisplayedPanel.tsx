/**
 * @file admin_page/components/common/WhereDisplayedPanel.tsx
 * @description Khối "Đang hiển thị tại" tái sử dụng giúp quản trị viên biết chính xác dữ liệu đang nằm ở đâu, trạng thái hiển thị và nhảy thẳng tới nơi chỉnh sửa.
 */

import React from 'react';
import { AlertTriangle, ArrowUpRight, CheckCircle2, EyeOff, MapPin } from 'lucide-react';

export interface DisplayLocationLink {
  id: string;
  groupLabel: string;
  title: string;
  subtitle?: string;
  active?: boolean;
  onJump?: () => void;
}

interface WhereDisplayedPanelProps {
  sourceGroup: string;
  isActive: boolean;
  statusText: string;
  warningText?: string;
  locations: DisplayLocationLink[];
  emptyText?: string;
}

export const WhereDisplayedPanel: React.FC<WhereDisplayedPanelProps> = ({
  sourceGroup,
  isActive,
  statusText,
  warningText,
  locations,
  emptyText = 'Chưa liên kết với vị trí hiển thị nào trên website.',
}) => {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
        <div className="flex items-center gap-2 font-bold text-[#0F172A]">
          <MapPin className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
          <span>Đang hiển thị tại</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-medium text-[#475569]">
            Lưu tại: {sourceGroup}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-semibold ${
              isActive
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {isActive ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{statusText}</span>
          </span>
        </div>
      </div>

      {warningText && (
        <div className="flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[#92400E]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
          <span>{warningText}</span>
        </div>
      )}

      {locations.length === 0 ? (
        <p className="py-1 text-[#64748B]">{emptyText}</p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {locations.map((loc) => (
            <div
              key={loc.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                  {loc.groupLabel}
                </div>
                <div className="truncate font-semibold text-[#0F172A]">{loc.title}</div>
                {loc.subtitle && (
                  <div className="truncate text-[11px] text-[#64748B]">{loc.subtitle}</div>
                )}
              </div>
              {loc.onJump && (
                <button
                  type="button"
                  onClick={loc.onJump}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                >
                  <span>Mở</span>
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
