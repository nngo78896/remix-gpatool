/**
 * @file src/components/common/SectionHeadingBar.tsx
 * @description Thanh tiêu đề mục mạnh mẽ theo mẫu công nghiệp: vạch xiên đỏ + chữ in hoa đậm nét + đường kẻ ngang nối sang nút thao tác.
 */

import React from 'react';

interface SectionHeadingBarProps {
  title: string;
  subtitle?: string;
  tone?: 'light' | 'dark';
  showRule?: boolean;
  rightSlot?: React.ReactNode;
  className?: string;
  headingAs?: 'h2' | 'h3';
}

export const SectionHeadingBar: React.FC<SectionHeadingBarProps> = ({
  title,
  subtitle,
  tone = 'light',
  showRule = true,
  rightSlot,
  className = '',
  headingAs = 'h2',
}) => {
  const isDark = tone === 'dark';
  const HeadingTag = headingAs;

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 sm:gap-4 ${className}`}>
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
        <span
          aria-hidden="true"
          className={`h-6 w-[6px] shrink-0 -skew-x-[18deg] rounded-[1px] sm:h-8 sm:w-[8px] ${
            isDark ? 'bg-white' : 'bg-[#DC2626]'
          }`}
        />
        <div className="min-w-0">
          <HeadingTag
            className={`font-['Barlow_Condensed','Plus_Jakarta_Sans',sans-serif] text-[24px] font-extrabold uppercase leading-none tracking-[0.02em] sm:text-[32px] md:text-[34px] ${
              isDark ? 'text-white' : 'text-[#0A0A0A]'
            }`}
          >
            {title}
          </HeadingTag>
          {subtitle && (
            <p
              className={`mt-1 text-[11px] font-medium sm:text-xs ${
                isDark ? 'text-white/85' : 'text-[#52525B]'
              }`}
            >
              {subtitle}
            </p>
          )}
        </div>
        {showRule && (
          <span
            aria-hidden="true"
            className={`hidden h-px flex-1 sm:block ${
              isDark ? 'bg-white/25' : 'bg-[#E4E4E7]'
            }`}
          />
        )}
      </div>

      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
};
