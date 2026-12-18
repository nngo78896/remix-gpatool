/**
 * @file src/components/common/SplitPrice.tsx
 * @description Hiển thị giá tiền VNĐ đồng bộ trên toàn web với phần số chính to rõ,
 * phần đuôi (.000) thu nhỏ nằm phía trên và chữ đ to ngang hàng với các số lớn.
 */

import React from 'react';
import { formatVND, splitVndPriceParts } from '../../utils/formatters';

export type SplitPriceSize = 'xs' | 'sm' | 'md' | 'lg' | 'pdp';

interface SplitPriceProps {
  amount: number;
  size?: SplitPriceSize;
  className?: string;
}

const SIZE_STYLES: Record<SplitPriceSize, { main: string; sup: string; unit: string }> = {
  xs: {
    main: 'text-xs font-extrabold leading-none tracking-tight',
    sup: 'ml-[1px] pt-[1px] text-[8.5px] font-bold leading-none',
    unit: 'ml-[1px] text-xs font-extrabold leading-none',
  },
  sm: {
    main: 'text-sm font-extrabold leading-none tracking-tight sm:text-[15px]',
    sup: 'ml-[1px] pt-[1px] text-[9.5px] font-bold leading-none sm:text-[10px]',
    unit: 'ml-[1px] text-sm font-extrabold leading-none sm:text-[15px]',
  },
  md: {
    main: 'text-base font-extrabold leading-none tracking-tight sm:text-[18px]',
    sup: 'ml-0.5 pt-[1px] text-[10px] font-bold leading-none sm:pt-[2px] sm:text-[11px]',
    unit: 'ml-[2px] text-base font-extrabold leading-none sm:text-[18px]',
  },
  lg: {
    main: 'text-[17px] font-extrabold leading-none tracking-tight sm:text-[21px]',
    sup: 'ml-0.5 pt-[1px] text-[10.5px] font-bold leading-none sm:pt-[2px] sm:text-[11.5px]',
    unit: 'ml-[2px] text-[17px] font-extrabold leading-none sm:text-[21px]',
  },
  pdp: {
    main: 'text-[28px] font-extrabold leading-none tracking-tight sm:text-[32px] lg:text-[34px]',
    sup: 'ml-0.5 pt-[2px] text-[12px] font-bold leading-none sm:pt-[3px] sm:text-[13px] lg:text-[14px]',
    unit: 'ml-[2px] text-[28px] font-extrabold leading-none sm:text-[32px] lg:text-[34px]',
  },
};

export const SplitPrice: React.FC<SplitPriceProps> = ({
  amount,
  size = 'sm',
  className = '',
}) => {
  const { main, sup, unit } = splitVndPriceParts(amount);
  const styles = SIZE_STYLES[size];

  return (
    <span
      aria-label={formatVND(amount)}
      className={`inline-flex items-start font-sans tabular-nums whitespace-nowrap ${className}`}
    >
      <span className={styles.main}>{main}</span>
      {sup && <span className={styles.sup}>{sup}</span>}
      <span className={styles.unit}>{unit}</span>
    </span>
  );
};
