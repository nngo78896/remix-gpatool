/**
 * @file src/components/catalog/BrandPromoBanner.tsx
 * @description Banner ngang quảng bá thương hiệu lấy cảm hứng từ phong cách công nghiệp tương phản cao (Acme Tools),
 * hiển thị ngay dưới phần giới thiệu tổng quát của mỗi trang thương hiệu.
 */
import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Product } from '../../types/store';
import { calcDiscountPercent } from '../../utils/formatters';
import { getBrandMeta } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';

interface BrandPromoBannerProps {
  brand: string;
  products: Product[];
  customBannerUrl?: string;
  onExploreCategories: () => void;
  onSelectProduct: (product: Product) => void;
}

interface BrandBannerCopy {
  variant: 'spotlight' | 'ribbon';
  eyebrow: string;
  headline: string;
  subCopy: string;
  ctaLabel: string;
}

const BRAND_BANNER_COPY: Record<string, BrandBannerCopy> = {
  Makita: {
    variant: 'spotlight',
    eyebrow: 'CHUẨN NHẬT BẢN',
    headline: 'HỆ SINH THÁI MAKITA',
    subCopy: 'Máy pin 18V LXT, 40V XGT & máy điện bền bỉ. Giá đã gồm VAT, giao nhanh tận xưởng.',
    ctaLabel: 'XEM DANH MỤC',
  },
  Milwaukee: {
    variant: 'ribbon',
    eyebrow: 'CÔNG NGHỆ MỸ',
    headline: 'HIỆU NĂNG CÔNG TRƯỜNG',
    subCopy: 'Dòng máy pin M12 & M18 không chổi than, bảo hành điện tử chính hãng.',
    ctaLabel: 'KHÁM PHÁ NGAY',
  },
  DeWalt: {
    variant: 'spotlight',
    eyebrow: 'BỀN BỈ CHUẨN MỸ',
    headline: 'SỨC MẠNH DEWALT',
    subCopy: 'Tối ưu cho thợ cơ khí, gỗ và thi công nặng với động cơ Brushless mạnh mẽ.',
    ctaLabel: 'XEM DANH MỤC',
  },
  Bosch: {
    variant: 'ribbon',
    eyebrow: 'KỸ THUẬT ĐỨC',
    headline: 'CHÍNH XÁC MỌI CHI TIẾT',
    subCopy: 'Khoan búa, máy mài và thiết bị đo lường Bosch chính hãng cho công trình.',
    ctaLabel: 'MUA NGAY',
  },
  Total: {
    variant: 'spotlight',
    eyebrow: 'ĐA DỤNG GIÁ TỐT',
    headline: 'ĐỦ BỘ CHO MỌI XƯỞNG',
    subCopy: 'Giải pháp tiết kiệm cho gia đình, DIY và thợ sửa chữa chuyên nghiệp.',
    ctaLabel: 'KHÁM PHÁ NGAY',
  },
  Dekton: {
    variant: 'ribbon',
    eyebrow: 'HỆ PIN & RỬA XE',
    headline: 'MẠNH MẼ DỄ SỞ HỮU',
    subCopy: 'Chuyên máy rửa áp lực, khoan pin và thiết bị chăm sóc xe sẵn kho giao nhanh.',
    ctaLabel: 'XEM ƯU ĐÃI',
  },
  Hukan: {
    variant: 'spotlight',
    eyebrow: 'TIẾT KIỆM & LINH HOẠT',
    headline: 'COMBO PIN HUKAN',
    subCopy: 'Lực siết khỏe, dễ dùng chân pin phổ thông, tối ưu chi phí đầu tư.',
    ctaLabel: 'XEM DANH MỤC',
  },
  DCK: {
    variant: 'ribbon',
    eyebrow: 'THIẾT BỊ CÔNG TRÌNH',
    headline: 'BỀN BỈ CẢ NGÀY DÀI',
    subCopy: 'Máy khoan, cắt, mài DCK chịu tải tốt, phụ tùng thay thế sẵn có.',
    ctaLabel: 'KHÁM PHÁ NGAY',
  },
  Jasic: {
    variant: 'spotlight',
    eyebrow: 'INVERTER CÔNG NGHIỆP',
    headline: 'MÁY HÀN JASIC',
    subCopy: 'Hàn Que, MIG, TIG và cắt Plasma hồ quang ổn định, tiết kiệm điện.',
    ctaLabel: 'XEM DÒNG MÁY',
  },
  Stanley: {
    variant: 'ribbon',
    eyebrow: 'ĐỒ NGHỀ CHÍNH HÃNG',
    headline: 'TIÊU CHUẨN THỢ CHUYÊN',
    subCopy: 'Dụng cụ cầm tay, hộp đồ nghề và thước cuộn độ bền vượt thời gian.',
    ctaLabel: 'KHÁM PHÁ NGAY',
  },
  Akuza: {
    variant: 'spotlight',
    eyebrow: 'CÂN BẰNG LASER',
    headline: 'TIA XANH SIÊU SÁNG',
    subCopy: 'Độ chính xác cao cho ốp lát, trần thạch cao và lắp đặt nội thất.',
    ctaLabel: 'XEM SẢN PHẨM',
  },
  Nikawa: {
    variant: 'ribbon',
    eyebrow: 'AN TOÀN EN131',
    headline: 'THANG NHÔM & XE ĐẨY',
    subCopy: 'Thiết kế gọn nhẹ, chịu tải cao, bảo hành chính hãng dài hạn.',
    ctaLabel: 'XEM DANH MỤC',
  },
  Yupai: {
    variant: 'spotlight',
    eyebrow: 'THIẾT BỊ TIỆN ÍCH',
    headline: 'GỌN NHẸ & HIỆU QUẢ',
    subCopy: 'Hỗ trợ thi công và vệ sinh công nghiệp nhanh gọn mỗi ngày.',
    ctaLabel: 'KHÁM PHÁ NGAY',
  },
  DCA: {
    variant: 'ribbon',
    eyebrow: 'GIÁ HỢP LÝ',
    headline: 'DỤNG CỤ ĐIỆN DCA',
    subCopy: 'Hoạt động ổn định, dễ sửa chữa, phụ tùng phổ biến khắp cả nước.',
    ctaLabel: 'XEM DANH MỤC',
  },
};

function pickFallbackVariant(brand: string): 'spotlight' | 'ribbon' {
  let sum = 0;
  for (let i = 0; i < brand.length; i += 1) {
    sum += brand.charCodeAt(i);
  }
  return sum % 2 === 0 ? 'spotlight' : 'ribbon';
}

export const BrandPromoBanner: React.FC<BrandPromoBannerProps> = ({
  brand,
  products,
  customBannerUrl,
  onExploreCategories,
  onSelectProduct,
}) => {
  const brandMeta = getBrandMeta(brand);

  const maxDiscount = useMemo(() => {
    let best = 0;
    for (const p of products) {
      const d = calcDiscountPercent(p.price, p.originalPrice) ?? 0;
      if (d > best) best = d;
    }
    return best;
  }, [products]);

  const showcaseProducts = useMemo(() => {
    const withImage = products.filter((p) => Boolean(p.imageUrl));
    const pool = withImage.length > 0 ? withImage : products;
    const sorted = [...pool].sort((a, b) => {
      const discA = calcDiscountPercent(a.price, a.originalPrice) ?? 0;
      const discB = calcDiscountPercent(b.price, b.originalPrice) ?? 0;
      if (discB !== discA) return discB - discA;
      return (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
    });
    return sorted.slice(0, 3);
  }, [products]);

  if (customBannerUrl) {
    return (
      <div className="mt-4 overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#18181B] sm:mt-5">
        <img
          src={customBannerUrl}
          alt={`Banner thương hiệu ${brand}`}
          className="h-32 w-full object-cover sm:h-48 lg:h-56"
          loading="eager"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  const preset = BRAND_BANNER_COPY[brand];
  const variant = preset?.variant ?? pickFallbackVariant(brand);
  const eyebrow = preset?.eyebrow ?? 'PHÂN PHỐI CHÍNH HÃNG';
  const headline = preset?.headline ?? `SẮM ${brand.toUpperCase()} CHÍNH HÃNG`;
  const ctaLabel = preset?.ctaLabel ?? 'XEM DANH MỤC';
  const subCopy =
    preset?.subCopy ??
    `Khám phá trọn bộ sản phẩm ${brand} chính hãng tại GPA Tools, bảo hành minh bạch và giao nhanh toàn quốc.`;

  const discountLine =
    maxDiscount >= 5
      ? `Giảm đến ${maxDiscount}% một số mã ${brand} sẵn kho`
      : `Ưu đãi chính hãng ${brand} · Giao nhanh toàn quốc`;

  if (variant === 'ribbon') {
    // Biến thể dải ngang siêu gọn (lấy cảm hứng từ mẫu 2)
    return (
      <div className="relative mt-4 overflow-hidden rounded-xl bg-[#1A1A1D] text-white shadow-sm sm:mt-5">
        {/* Điểm nhấn nền chéo theo màu thương hiệu */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-[34%] sm:block"
          style={{
            background: `linear-gradient(135deg, ${brandMeta.bgHex} 0%, ${brandMeta.bgSecondaryHex} 100%)`,
            clipPath: 'polygon(18% 0%, 100% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 top-1/2 h-44 w-44 -translate-y-1/2 rounded-full opacity-25 blur-3xl"
          style={{ backgroundColor: brandMeta.bgHex }}
        />

        <div className="relative z-10 flex flex-col gap-3.5 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-6 sm:py-4 lg:px-8">
          {/* Cột chữ & CTA bên trái */}
          <div className="min-w-0 flex-1 text-center sm:max-w-[40%] sm:text-left">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#D4D4D8]">
              {eyebrow}
            </p>
            <h2 className="mt-0.5 text-lg font-black uppercase leading-tight tracking-tight text-white sm:text-xl lg:text-2xl">
              {headline}
            </h2>
            <p className="mt-1 line-clamp-2 text-xs text-[#E4E4E7] sm:text-[13px]">
              {maxDiscount >= 5 ? (
                <>
                  Giảm đến <strong className="text-[#FDE047]">{maxDiscount}%</strong> — {subCopy}
                </>
              ) : (
                subCopy
              )}
            </p>
            <button
              type="button"
              onClick={onExploreCategories}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#DC2626] px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm transition-transform hover:scale-[1.03] hover:bg-[#B91C1C] cursor-pointer"
            >
              <span>{ctaLabel}</span>
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white text-[#DC2626]">
                <ArrowRight className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
              </span>
            </button>
          </div>

          {/* Dải 3 ảnh sản phẩm thật ở giữa & phải */}
          {showcaseProducts.length > 0 && (
            <div className="grid shrink-0 grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3 lg:gap-4">
              {showcaseProducts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProduct(item)}
                  title={item.name}
                  className="group relative aspect-square w-full overflow-hidden rounded-lg border border-white/15 bg-white p-1.5 shadow-md transition-transform duration-200 hover:-translate-y-1 sm:h-20 sm:w-20 lg:h-24 lg:w-24 cursor-pointer"
                >
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.name}
                    visualKind={item.visualKind}
                    brand={item.brand}
                    loading="lazy"
                    compact
                    className="h-full w-full transition-transform duration-200 group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Biến thể Spotlight (lấy cảm hứng từ mẫu 1)
  return (
    <div className="relative mt-4 overflow-hidden rounded-xl bg-[#202022] text-white shadow-sm sm:mt-5">
      {/* Họa tiết nền subtle radial + dải màu thương hiệu */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full opacity-35 blur-3xl"
        style={{ backgroundColor: brandMeta.bgHex }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 right-0 h-1"
        style={{
          background: `linear-gradient(90deg, ${brandMeta.bgHex} 0%, #DC2626 55%, ${brandMeta.bgSecondaryHex} 100%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 2px 2px, #FFFFFF 1px, transparent 0)',
          backgroundSize: '20px 20px',
        }}
      />

      <div className="relative z-10 flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-7 sm:py-5 lg:px-10">
        {/* Khối chữ khung ngoặc kiểu Flash Banner bên trái */}
        <div className="min-w-0 flex-1 text-center sm:max-w-[54%] sm:text-left">
          <div className="inline-flex flex-col items-center sm:items-start">
            <div className="relative border-l-2 border-r-2 border-white/55 px-3 py-0.5 sm:px-4">
              <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[#FDE047] sm:text-[11px]">
                {eyebrow}
              </span>
              <h2 className="text-xl font-black uppercase leading-[1.08] tracking-tight text-[#F5F5F4] sm:text-2xl lg:text-[28px]">
                {headline}
              </h2>
            </div>
            <p className="mt-2 max-w-md text-xs font-semibold text-[#FDE047] sm:text-[13px]">
              {discountLine}
            </p>
            <p className="mt-0.5 line-clamp-2 max-w-md text-[11.5px] leading-relaxed text-[#D4D4D8] sm:text-xs">
              {subCopy}
            </p>
            <button
              type="button"
              onClick={onExploreCategories}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-[#0A0A0A] shadow-sm transition-transform hover:scale-[1.03] hover:bg-[#F4F4F5] cursor-pointer"
            >
              <span>{ctaLabel}</span>
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#0A0A0A] text-white">
                <ArrowRight className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>

        {/* Cụm 2–3 sản phẩm thật nổi bật xếp lớp bên phải */}
        {showcaseProducts.length > 0 && (
          <div className="flex shrink-0 items-center justify-center gap-2.5 sm:justify-end sm:gap-3 lg:gap-4">
            {showcaseProducts.slice(0, 3).map((item, idx) => {
              const isPrimary = idx === 1 || showcaseProducts.length === 1;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProduct(item)}
                  title={item.name}
                  className={`group relative overflow-hidden rounded-xl border-2 bg-white p-1.5 shadow-xl transition-transform duration-200 hover:z-20 hover:-translate-y-1 hover:scale-105 cursor-pointer ${
                    isPrimary
                      ? 'z-10 h-24 w-24 border-white sm:h-28 sm:w-28 lg:h-32 lg:w-32'
                      : idx === 0
                        ? 'h-20 w-20 -rotate-3 border-white/80 sm:h-24 sm:w-24 lg:h-28 lg:w-28'
                        : 'hidden h-20 w-20 rotate-3 border-white/80 sm:block sm:h-24 sm:w-24 lg:h-28 lg:w-28'
                  }`}
                >
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.name}
                    visualKind={item.visualKind}
                    brand={item.brand}
                    loading="lazy"
                    compact
                    className="h-full w-full"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
