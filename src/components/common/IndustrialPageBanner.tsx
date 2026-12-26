/**
 * @file src/components/common/IndustrialPageBanner.tsx
 * @description Banner tiêu đề trang chuẩn phong cách công nghiệp tương phản cao (lấy cảm hứng từ Acme Tools),
 * dùng chung cho các trang Danh mục, Thương hiệu, Catalogue, Tin tức, Cửa hàng và Tra cứu đơn hàng.
 */
import React from 'react';

interface IndustrialPageBannerProps {
  imageUrl: string;
  imageAlt: string;
  eyebrow: string;
  title: string;
  description: string;
  accent?: 'red' | 'amber';
  compact?: boolean;
  rightSlot?: React.ReactNode;
  className?: string;
}

export const IndustrialPageBanner: React.FC<IndustrialPageBannerProps> = ({
  imageUrl,
  imageAlt,
  eyebrow,
  title,
  description,
  accent = 'red',
  compact = false,
  rightSlot,
  className = '',
}) => {
  const accentColorClass = accent === 'amber' ? 'text-[#FBBF24]' : 'text-[#FCA5A5]';
  const barColorClass = accent === 'amber' ? 'bg-[#FBBF24]' : 'bg-[#DC2626]';
  const cornerColorClass = accent === 'amber' ? 'border-[#FBBF24]' : 'border-[#DC2626]';

  return (
    <header
      className={`relative overflow-hidden rounded-2xl border border-[#27272A] bg-[#101012] text-white shadow-md ${
        compact ? 'min-h-[132px] sm:min-h-[154px]' : 'min-h-[164px] sm:min-h-[208px]'
      } ${className}`}
    >
      {/* Ảnh nền công nghiệp tràn viền */}
      <img
        src={imageUrl}
        alt={imageAlt}
        referrerPolicy="no-referrer"
        loading="eager"
        className="absolute inset-0 h-full w-full object-cover object-right"
      />

      {/* Lớp phủ gradient xóa đường nối ảnh & đảm bảo chữ tương phản cao */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#101012] via-[#101012]/92 via-48% to-[#101012]/30 sm:via-[#101012]/90 sm:via-50% sm:to-[#101012]/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101012]/70 via-transparent to-[#101012]/20"
      />

      {/* Viền nhấn trên cùng */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-[#DC2626] via-[#EF4444]/80 to-transparent"
      />

      <div
        className={`relative z-10 flex h-full flex-col justify-between gap-4 sm:flex-row sm:items-center ${
          compact ? 'px-4 py-4 sm:px-7 sm:py-5' : 'px-5 py-5 sm:px-8 sm:py-7'
        }`}
      >
        <div className="min-w-0 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2">
            <span className={`h-[3px] w-5 ${barColorClass}`} aria-hidden="true" />
            <span
              className={`text-[10.5px] font-extrabold uppercase tracking-[0.14em] sm:text-[11px] ${accentColorClass}`}
            >
              {eyebrow}
            </span>
          </div>

          <div className="relative inline-block py-0.5 pr-3 sm:pr-4">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t-2 border-l-2 border-white/60 sm:h-3 sm:w-3"
            />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute right-0 bottom-0 h-2.5 w-2.5 border-r-2 border-b-2 sm:h-3 sm:w-3 ${cornerColorClass}`}
            />
            <h1
              className={`pl-2 font-black uppercase leading-[1.1] tracking-tight text-white sm:pl-2.5 ${
                compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-[32px]'
              }`}
              style={{ textWrap: 'balance' }}
            >
              {title}
            </h1>
          </div>

          <p className="max-w-xl text-xs font-medium leading-relaxed text-[#E4E4E7] sm:text-sm">
            {description}
          </p>
        </div>

        {rightSlot && <div className="relative z-10 shrink-0">{rightSlot}</div>}
      </div>
    </header>
  );
};
