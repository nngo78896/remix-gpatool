/**
 * @file src/components/catalog/HeroShowcase.tsx
 * @description Hero Banner chính toàn chiều rộng (đã bỏ cột danh mục kế bên) + Banner phụ + Dải thương hiệu chạy ngang.
 * [FE-16] Purpose: Displays full-width hero showcase banners and brand marquee strip.
 * Related: App.tsx, BrandMarqueeStrip.tsx, data/products.ts.
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
} from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { PublicBannerItem, useLiveCatalog } from '../../data/liveCatalog';
import { FilterState, Product } from '../../types/store';
import { getCategoryUrl } from '../../utils/seoUrls';
import { BrandMarqueeStrip } from './BrandMarqueeStrip';
import { CategoryMegaMenu } from './CategoryMegaMenu';

interface HeroShowcaseProps {
  activeCategoryId?: string;
  activeBrand: string;
  suppressCategoryHover?: boolean;
  onCategoryHoverSuppressionEnd?: () => void;
  onSelectFilter?: (partial: Partial<FilterState>) => void;
  onSelectProduct?: (product: Product) => void;
  onSelectBrand: (brand: string) => void;
  onOpenAdvisor: () => void;
  onOpenCatalogue?: () => void;
  onScrollToCatalog: (targetCategoryId?: string) => void;
}

interface HeroBanner {
  image: string;
  alt: string;
  eyebrow: string;
  title: string;
  description: string;
  action: string;
  targetCategoryId?: string;
  linkUrl?: string;
}

function isBannerWithinSchedule(banner: PublicBannerItem): boolean {
  const now = Date.now();
  if (banner.startAt) {
    const startMs = new Date(banner.startAt).getTime();
    if (!Number.isNaN(startMs) && startMs > now) return false;
  }
  if (banner.endAt) {
    const endMs = new Date(banner.endAt).getTime();
    if (!Number.isNaN(endMs) && endMs < now) return false;
  }
  return true;
}

function toHeroBanner(b: PublicBannerItem): HeroBanner {
  return {
    image: b.imageUrl || PUBLIC_IMAGES.bannerHeroPowerTools,
    alt: b.title || b.eyebrow || 'Banner GPA Tools',
    eyebrow: b.eyebrow || 'Công cụ chính hãng',
    title: b.title,
    description: b.subtitle,
    action: b.actionLabel || 'Khám phá ngay',
    targetCategoryId: b.targetCategoryId,
    linkUrl: b.linkUrl,
  };
}

const HERO_BANNERS: HeroBanner[] = [
  {
    image: PUBLIC_IMAGES.bannerHeroPowerTools,
    alt: 'Bộ máy khoan pin, máy siết bu lông và máy mài công nghiệp trên nền thép tối',
    eyebrow: 'Thiết bị công nghiệp chính hãng',
    title: 'Sức mạnh cho mọi công trình',
    description:
      'Đủ bộ máy khoan, siết bu lông, máy mài và dụng cụ thi công hạng nặng bảo hành chính hãng.',
    action: 'Khám phá ngay',
    linkUrl: '/san-pham',
  },
  {
    image: PUBLIC_IMAGES.bannerHeroCordlessCombo,
    alt: 'Combo máy khoan, máy vặn vít, máy cưa đĩa và pin sạc không chổi than',
    eyebrow: 'Hệ pin không chổi than',
    title: 'Combo pin 18V - 40V siêu khỏe',
    description:
      'Nâng cấp tốc độ thi công với động cơ không chổi than bền bỉ, pin dung lượng cao và sạc nhanh.',
    action: 'Xem máy dùng pin',
    targetCategoryId: 'dung-cu-dung-pin',
    linkUrl: '/dung-cu-dung-pin',
  },
  {
    image: PUBLIC_IMAGES.bannerHeroWeldingCut,
    alt: 'Máy hàn inverter công nghiệp, mỏ cắt plasma và mặt nạ hàn trong xưởng cơ khí',
    eyebrow: 'Hàn cắt công nghiệp',
    title: 'Máy hàn & cắt plasma chịu tải',
    description:
      'Hồ quang ổn định, mối hàn ngấu sâu cho xưởng cơ khí, kết cấu thép và thợ thi công chuyên nghiệp.',
    action: 'Xem máy hàn & cắt',
    targetCategoryId: 'may-han-phu-kien',
    linkUrl: '/may-han-phu-kien',
  },
  {
    image: PUBLIC_IMAGES.bannerHeroLaserMeasure,
    alt: 'Máy cân bằng laser tia xanh và thước đo khoảng cách laser trên công trường',
    eyebrow: 'Đo lường tia xanh',
    title: 'Cân bằng laser chuẩn từng milimet',
    description:
      'Tia laser xanh siêu nét cả ngoài trời, giúp căn chỉnh cốt nền và lắp đặt nhanh hơn gấp đôi.',
    action: 'Xem thiết bị đo',
    targetCategoryId: 'may-can-bang-laser',
    linkUrl: '/may-can-bang-laser',
  },
  {
    image: PUBLIC_IMAGES.bannerPromoDrillSale,
    alt: 'Máy khoan búa và máy khoan động lực chính hãng đang ưu đãi',
    eyebrow: 'Ưu đãi máy khoan',
    title: 'Khoan búa & khoan động lực giá tốt',
    description:
      'Dòng máy chịu tải cao cho thợ điện nước, xây dựng và lắp đặt cơ khí với đầy đủ phụ kiện.',
    action: 'Xem ưu đãi ngay',
    linkUrl: '/uu-dai',
  },
  {
    image: PUBLIC_IMAGES.bannerPromoVacuum,
    alt: 'Máy hút bụi và thiết bị vệ sinh công nghiệp cho nhà xưởng',
    eyebrow: 'Vệ sinh công nghiệp',
    title: 'Máy hút bụi & làm sạch xưởng',
    description:
      'Công suất hút khỏe, lọc bụi mịn hiệu quả cho xưởng mộc, gara ô tô và công trình hoàn thiện.',
    action: 'Xem thiết bị xưởng',
    targetCategoryId: 'may-rua-ap-luc',
    linkUrl: '/may-rua-ap-luc',
  },
  {
    image: PUBLIC_IMAGES.bannerPagePromotions,
    alt: 'Chương trình khuyến mãi và chiết khấu cho xưởng cơ khí và nhà máy',
    eyebrow: 'Chương trình khuyến mãi',
    title: 'Chiết khấu cao cho xưởng & nhà máy',
    description:
      'Hỗ trợ báo giá số lượng lớn, xuất hóa đơn VAT đầy đủ và giao hàng nhanh toàn quốc.',
    action: 'Xem khuyến mãi',
    linkUrl: '/uu-dai',
  },
  {
    image: PUBLIC_IMAGES.bannerPageCatalogue,
    alt: 'Catalogue kỹ thuật chính hãng từ các thương hiệu dụng cụ công nghiệp',
    eyebrow: 'Catalogue kỹ thuật',
    title: 'Tra cứu thông số & bảng mã chính hãng',
    description:
      'Tổng hợp catalogue mới nhất giúp kỹ sư và phòng vật tư chọn đúng mã máy, đúng phụ kiện.',
    action: 'Mở catalogue',
    linkUrl: '/catalogue',
  },
];

const HERO_SECONDARY_BANNERS: HeroBanner[] = [
  // Bộ 1 (Slide 1: Thiết bị công nghiệp chính hãng)
  {
    image: PUBLIC_IMAGES.bannerSubHandTools,
    alt: 'Bộ cờ lê, tuýp, kìm cách điện và tủ đồ nghề cơ khí chuyên nghiệp',
    eyebrow: 'Đồ nghề cơ khí pro',
    title: 'Bộ cờ lê & dụng cụ cầm tay',
    description: 'Thép Cr-V tôi cứng, tủ đồ nghề xưởng chuẩn công nghiệp.',
    action: 'Xem đồ nghề',
    targetCategoryId: 'dung-cu-cam-tay',
    linkUrl: '/dung-cu-cam-tay',
  },
  {
    image: PUBLIC_IMAGES.bannerSubPressureClean,
    alt: 'Máy rửa xe áp lực cao công nghiệp đang phun tia nước mạnh',
    eyebrow: 'Áp lực siêu mạnh',
    title: 'Máy rửa xe & vệ sinh xưởng',
    description: 'Đánh bay bùn đất nhanh chóng cho gara, công trường và gia đình.',
    action: 'Xem máy rửa áp lực',
    targetCategoryId: 'may-rua-ap-luc',
    linkUrl: '/may-rua-ap-luc',
  },
  // Bộ 2 (Slide 2: Combo pin 18V - 40V)
  {
    image: PUBLIC_IMAGES.cordlessDrill,
    alt: 'Máy khoan pin không chổi than mô-men xoắn cao',
    eyebrow: 'Máy khoan động lực pin',
    title: 'Khoan pin Brushless lực siết lớn',
    description: 'Nhẹ gọn, khoan tường, sắt, gỗ liên tục cả ngày không mỏi tay.',
    action: 'Xem khoan pin',
    targetCategoryId: 'dung-cu-dung-pin',
    linkUrl: '/dung-cu-dung-pin',
  },
  {
    image: PUBLIC_IMAGES.bannerPromoMember,
    alt: 'Ưu đãi khách hàng doanh nghiệp và nhà máy tại GPA Tools',
    eyebrow: 'Khách hàng xưởng & nhà máy',
    title: 'Báo giá nhanh, chiết khấu theo lô',
    description: 'Hỗ trợ xuất VAT đầy đủ, gửi báo giá PDF qua email và Zalo.',
    action: 'Xem ưu đãi',
    linkUrl: '/uu-dai',
  },
  // Bộ 3 (Slide 3: Hàn cắt công nghiệp)
  {
    image: PUBLIC_IMAGES.stickWelder,
    alt: 'Máy hàn que inverter công nghiệp nhỏ gọn chịu tải cao',
    eyebrow: 'Hàn que MMA',
    title: 'Máy hàn que inverter bền bỉ',
    description: 'Bắt hồ quang nhạy, mối hàn ngấu đẹp, ít bắn tóe xỉ hàn.',
    action: 'Xem máy hàn que',
    targetCategoryId: 'may-han-phu-kien',
    linkUrl: '/may-han-phu-kien',
  },
  {
    image: PUBLIC_IMAGES.migWelder,
    alt: 'Máy hàn MIG dùng khí và không dùng khí cho xưởng cơ khí',
    eyebrow: 'Hàn bán tự động MIG',
    title: 'Máy hàn MIG tốc độ cao',
    description: 'Phù hợp hàn tôn mỏng, thép hộp và sản xuất cơ khí hàng loạt.',
    action: 'Xem máy hàn MIG',
    targetCategoryId: 'may-han-phu-kien',
    linkUrl: '/may-han-phu-kien',
  },
  // Bộ 4 (Slide 4: Cân bằng laser tia xanh)
  {
    image: PUBLIC_IMAGES.laserLevel,
    alt: 'Máy cân bằng laser tia xanh 12 tia ngoài trời',
    eyebrow: 'Laser 12 tia xanh',
    title: 'Cân bằng cốt nền siêu nét',
    description: 'Hiển thị rõ cả môi trường sáng mạnh, đi kèm chân đế và remote.',
    action: 'Xem máy laser',
    targetCategoryId: 'may-can-bang-laser',
    linkUrl: '/may-can-bang-laser',
  },
  {
    image: PUBLIC_IMAGES.angleGrinder,
    alt: 'Máy mài góc cầm tay công suất lớn dùng đá cắt',
    eyebrow: 'Cắt & mài kim loại',
    title: 'Máy mài góc an toàn, khỏe máy',
    description: 'Đa dạng cỡ đá 100mm – 180mm cho thợ sắt, đá hoa cương, xây dựng.',
    action: 'Xem máy mài',
    targetCategoryId: 'may-mai-goc',
    linkUrl: '/may-mai-goc',
  },
  // Bộ 5 (Slide 5: Ưu đãi máy khoan)
  {
    image: PUBLIC_IMAGES.heroWorkshop,
    alt: 'Trọn bộ thiết bị xưởng cơ khí chuyên nghiệp GPA Tools',
    eyebrow: 'Trang bị xưởng mới',
    title: 'Combo dụng cụ điện & pin tiết kiệm',
    description: 'Lựa chọn đồng bộ từ máy chính đến pin sạc giúp tối ưu chi phí.',
    action: 'Xem trọn bộ',
    linkUrl: '/uu-dai',
  },
  {
    image: PUBLIC_IMAGES.bannerPageBrands,
    alt: 'Các thương hiệu dụng cụ cầm tay và máy móc công nghiệp chính hãng',
    eyebrow: 'Thương hiệu ủy quyền',
    title: '100% chính hãng có tem bảo hành',
    description: 'Makita, Bosch, Milwaukee, DeWalt, Jasic, Total, Dekton sẵn kho.',
    action: 'Xem thương hiệu',
    linkUrl: '/mua-sam-theo-thuong-hieu',
  },
  // Bộ 6 (Slide 6: Máy hút bụi & làm sạch xưởng)
  {
    image: PUBLIC_IMAGES.pressureWasher,
    alt: 'Máy rửa xe áp lực cao dây bố thép chuyên nghiệp',
    eyebrow: 'Rửa xe & sân xưởng',
    title: 'Máy rửa áp lực motor từ êm ái',
    description: 'Tự hút nước mạnh mẽ, tiết kiệm điện nước cho gara và nhà xưởng.',
    action: 'Xem máy rửa xe',
    targetCategoryId: 'may-rua-ap-luc',
    linkUrl: '/may-rua-ap-luc',
  },
  {
    image: PUBLIC_IMAGES.handToolSet,
    alt: 'Vali bộ dụng cụ đa năng cờ lê tuýp tua vít cơ khí',
    eyebrow: 'Vali đồ nghề đồng bộ',
    title: 'Bộ tuýp & cờ lê đa năng Cr-V',
    description: 'Sắp xếp gọn gàng, chống gỉ sét, lý tưởng cho đội bảo trì lưu động.',
    action: 'Xem bộ đồ nghề',
    targetCategoryId: 'dung-cu-cam-tay',
    linkUrl: '/dung-cu-cam-tay',
  },
  // Bộ 7 (Slide 7: Chiết khấu cao cho xưởng & nhà máy)
  {
    image: PUBLIC_IMAGES.tigWelder,
    alt: 'Máy hàn TIG hàn inox mối hàn sáng mịn chuẩn công nghiệp',
    eyebrow: 'Hàn TIG Inox',
    title: 'Máy hàn TIG mối hàn thẩm mỹ cao',
    description: 'Điều khiển dòng hàn chính xác cho bồn inox, nội thất và đường ống.',
    action: 'Xem máy hàn TIG',
    targetCategoryId: 'may-han-phu-kien',
    linkUrl: '/may-han-phu-kien',
  },
  {
    image: PUBLIC_IMAGES.plasmaCutter,
    alt: 'Máy cắt plasma inverter cắt sắt thép nhanh sắc nét',
    eyebrow: 'Cắt Plasma tốc độ',
    title: 'Máy cắt plasma sắc gọn ít ba via',
    description: 'Cắt thép, inox, nhôm nhanh gấp nhiều lần so với cắt oxy-gas.',
    action: 'Xem máy cắt plasma',
    targetCategoryId: 'may-han-phu-kien',
    linkUrl: '/may-han-phu-kien',
  },
  // Bộ 8 (Slide 8: Catalogue kỹ thuật)
  {
    image: PUBLIC_IMAGES.weldingAccessories,
    alt: 'Bộ phụ kiện hàn mỏ hàn kẹp mass mặt nạ hàn điện tử',
    eyebrow: 'Vật tư & phụ kiện hàn',
    title: 'Mỏ hàn, kẹp mass & mặt nạ hàn',
    description: 'Đầy đủ linh kiện thay thế chính hãng giúp xưởng hoạt động liên tục.',
    action: 'Xem phụ kiện',
    targetCategoryId: 'may-han-phu-kien',
    linkUrl: '/may-han-phu-kien',
  },
  {
    image: PUBLIC_IMAGES.weldingWire,
    alt: 'Cuộn dây hàn lõi thuốc và vật tư tiêu hao xưởng cơ khí',
    eyebrow: 'Vật tư tiêu hao xưởng',
    title: 'Cuộn dây hàn & que hàn chính hãng',
    description: 'Nguồn cung ổn định, giá sỉ cạnh tranh cho xưởng cơ khí và nhà thầu.',
    action: 'Xem vật tư',
    targetCategoryId: 'may-han-phu-kien',
    linkUrl: '/may-han-phu-kien',
  },
];

export const HeroShowcase: React.FC<HeroShowcaseProps> = ({
  activeCategoryId = 'all',
  activeBrand,
  suppressCategoryHover = false,
  onCategoryHoverSuppressionEnd = () => {},
  onSelectFilter,
  onSelectProduct,
  onSelectBrand,
  onOpenAdvisor,
  onOpenCatalogue,
  onScrollToCatalog,
}) => {
  const { banners: liveBanners } = useLiveCatalog();
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);

  const activeHeroBanners = useMemo(() => {
    const dynamic = [...liveBanners]
      .filter((b) => b.position === 'hero' && isBannerWithinSchedule(b))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(toHeroBanner);
    if (dynamic.length >= 8) return dynamic;
    if (dynamic.length > 0) {
      return [...dynamic, ...HERO_BANNERS.slice(dynamic.length)];
    }
    return HERO_BANNERS;
  }, [liveBanners]);

  const activeSecondaryBanners = useMemo(() => {
    const dynamic = [...liveBanners]
      .filter((b) => b.position === 'sub_banner' && isBannerWithinSchedule(b))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(toHeroBanner);
    if (dynamic.length >= 16) return dynamic;
    if (dynamic.length > 0) {
      return [...dynamic, ...HERO_SECONDARY_BANNERS.slice(dynamic.length)];
    }
    return HERO_SECONDARY_BANNERS;
  }, [liveBanners]);

  const safeBannerIndex = activeBannerIndex % activeHeroBanners.length;
  const currentBanner = activeHeroBanners[safeBannerIndex];

  const currentSecondaryBanners = useMemo(() => {
    const firstIdx = (safeBannerIndex * 2) % activeSecondaryBanners.length;
    const secondIdx = (firstIdx + 1) % activeSecondaryBanners.length;
    return [activeSecondaryBanners[firstIdx], activeSecondaryBanners[secondIdx]];
  }, [activeSecondaryBanners, safeBannerIndex]);

  const handleBannerAction = (banner: HeroBanner) => {
    if (banner.linkUrl === '/catalogue' && onOpenCatalogue) {
      onOpenCatalogue();
      return;
    }
    if (banner.linkUrl === '/mua-sam-theo-thuong-hieu') {
      onSelectBrand('all');
      return;
    }
    if (banner.targetCategoryId) {
      onScrollToCatalog(banner.targetCategoryId);
      return;
    }
    const rawLink = banner.linkUrl?.trim();
    if (rawLink && rawLink.startsWith('/')) {
      window.history.pushState(null, '', rawLink);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onScrollToCatalog(undefined);
  };

  return (
    <section
      aria-label="Hero Banner và Thương hiệu"
      className="mx-auto max-w-[1360px] px-3 pt-2.5 pb-3 sm:px-6 sm:pt-3.5 sm:pb-4 lg:px-8"
    >
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[248px_minmax(0,1fr)] lg:items-stretch">
        {/* Cột danh mục sản phẩm có bảng Mega-Menu xổ ngang khi trỏ chuột (gồm Mua sắm theo thương hiệu) */}
        <div className="hidden lg:block">
          <CategoryMegaMenu
            desktopOnly
            activeCategoryId={activeCategoryId}
            suppressHoverUntilExit={suppressCategoryHover}
            onHoverSuppressionEnd={onCategoryHoverSuppressionEnd}
            onSelectFilter={(partial) => {
              if (onSelectFilter) {
                onSelectFilter(partial);
              } else {
                onScrollToCatalog(partial.categoryId);
              }
            }}
            onSelectProduct={(product) => onSelectProduct?.(product)}
            onSelectBrand={onSelectBrand}
          />
        </div>

        <div className="min-w-0 space-y-3">
          {/* Nhóm chung cả 3 banner tĩnh (1 Hero banner + 2 Sub banner) */}
          <div id="hero-banner-panel" role="region" aria-label="Nhóm banner giới thiệu sản phẩm" className="space-y-3">
          {/* Banner chính toàn khung kiểu công nghiệp tương phản cao */}
          <div className="relative overflow-hidden rounded-2xl border border-[#27272A] bg-[#101012] shadow-lg">
            {/* Ảnh nền tràn viền sắc nét (tĩnh, cố định chiều cao không co giãn khi đổi slide) */}
            <div className="relative h-[296px] overflow-hidden sm:h-[330px] lg:h-[355px]">
              <img
                src={currentBanner.image}
                alt={currentBanner.alt}
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover object-right sm:object-[right_center]"
              />

              {/* Lớp phủ chuyển sắc mượt mà giúp chữ cực kỳ sắc nét và xóa hoàn toàn đường nối ảnh */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#101012] via-[#101012]/90 via-45% to-[#101012]/35 sm:via-[#101012]/92 sm:via-46% sm:to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101012]/65 via-transparent to-[#101012]/20"
              />

              {/* Điểm nhấn vát chéo đỏ công nghiệp ở góc trên */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-[#DC2626] via-[#EF4444]/80 to-transparent"
              />

              {/* Nội dung nổi bật bên trái với khung góc kiểu poster Acme Tools */}
              <div className="relative z-10 flex h-full flex-col justify-center overflow-hidden px-5 py-6 sm:px-9 sm:py-8 lg:max-w-[58%] lg:px-10">
                <div className="space-y-2.5 sm:space-y-3" aria-live="off">
                  <div className="inline-flex max-w-full items-center gap-2.5">
                    <span className="h-[3px] w-6 shrink-0 bg-[#DC2626]" aria-hidden="true" />
                    <span className="truncate text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#FBBF24] sm:text-xs">
                      {currentBanner.eyebrow}
                    </span>
                  </div>

                  {/* Khung góc chữ display tạo cảm giác mạnh mẽ */}
                  <div className="relative inline-block py-1 pr-3 sm:py-1.5 sm:pr-5">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 left-0 h-3 w-3 border-t-2 border-l-2 border-white/65 sm:h-4 sm:w-4"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-0 bottom-0 h-3 w-3 border-r-2 border-b-2 border-[#DC2626] sm:h-4 sm:w-4"
                    />
                    <h1
                      className="line-clamp-2 max-w-[17ch] pl-2.5 text-[24px] font-black uppercase leading-[1.08] tracking-tight text-white drop-shadow-sm sm:pl-3 sm:text-[34px] xl:text-[42px]"
                      style={{ textWrap: 'balance' }}
                    >
                      {currentBanner.title}
                    </h1>
                  </div>

                  <p className="line-clamp-2 max-w-md text-xs font-medium leading-relaxed text-[#E4E4E7] sm:text-[15px]">
                    {currentBanner.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1.5 sm:gap-3 sm:pt-2">
                    <a
                      href={
                        currentBanner.targetCategoryId
                          ? getCategoryUrl(currentBanner.targetCategoryId)
                          : currentBanner.linkUrl || '/san-pham'
                      }
                      onClick={(e) => {
                        e.preventDefault();
                        handleBannerAction(currentBanner);
                      }}
                      className="group/cta inline-flex min-h-[40px] items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#DC2626] py-1.5 pl-5 pr-2 text-xs font-black uppercase tracking-wide text-white shadow-[0_6px_22px_rgba(220,38,38,0.45)] transition-all hover:bg-[#EF4444] hover:shadow-[0_8px_28px_rgba(239,68,68,0.65)] active:bg-[#B91C1C] sm:min-h-[44px] sm:pl-6 sm:pr-2.5 sm:text-sm"
                    >
                      <span>{currentBanner.action}</span>
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#DC2626] transition-transform duration-200 group-hover/cta:translate-x-0.5 sm:h-7.5 sm:w-7.5">
                        <ArrowRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                      </span>
                    </a>

                    <button
                      type="button"
                      onClick={onOpenAdvisor}
                      className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/30 bg-black/45 px-4 py-1.5 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:border-white/60 hover:bg-white/15 cursor-pointer sm:min-h-[44px] sm:px-5 sm:text-sm"
                    >
                      <Compass className="h-4 w-4" aria-hidden="true" />
                      <span>Tư vấn chọn máy</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2 Banner phụ đi cùng thành phần chung với banner chính */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {currentSecondaryBanners.map((banner, idx) => {
              const isWhiteCta = idx % 2 === 0;
              return (
                <a
                  key={`${safeBannerIndex}-${banner.eyebrow}-${idx}`}
                  href={
                    banner.targetCategoryId
                      ? getCategoryUrl(banner.targetCategoryId)
                      : banner.linkUrl || '/san-pham'
                  }
                  onClick={(event) => {
                    event.preventDefault();
                    handleBannerAction(banner);
                  }}
                  className="group relative flex h-[162px] flex-col justify-between overflow-hidden rounded-xl border border-[#27272A] bg-[#141416] p-4 text-white shadow-sm transition-colors hover:border-[#DC2626]/75 sm:h-[176px] sm:p-5"
                >
                  <img
                    src={banner.image}
                    alt={banner.alt}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover object-right"
                  />
                  {/* Scrim xóa đường nối & giữ chữ tương phản cao */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111113] via-[#111113]/92 via-48% to-[#111113]/15"
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 left-0 h-full w-1 transition-colors ${
                      isWhiteCta ? 'bg-[#FBBF24]' : 'bg-[#DC2626]'
                    }`}
                  />

                  <span className="relative z-10 max-w-[70%] space-y-1">
                    <span
                      className={`block truncate text-[10px] font-extrabold uppercase tracking-[0.12em] sm:text-[11px] ${
                        isWhiteCta ? 'text-[#FBBF24]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      {banner.eyebrow}
                    </span>
                    <span className="block line-clamp-2 text-[16px] font-black uppercase leading-[1.15] tracking-tight text-white sm:text-[19px]">
                      {banner.title}
                    </span>
                    <span className="block line-clamp-2 text-[11px] leading-snug text-[#D4D4D8] sm:text-xs">
                      {banner.description}
                    </span>
                  </span>

                  <span className="relative z-10 mt-2 inline-flex shrink-0 items-center">
                    <span
                      className={`inline-flex min-h-[32px] items-center gap-2 rounded-full py-1 pl-4 pr-1.5 text-[11px] font-black uppercase tracking-wide transition-all ${
                        isWhiteCta
                          ? 'bg-white text-[#111113] group-hover:bg-[#F4F4F5]'
                          : 'bg-[#DC2626] text-white group-hover:bg-[#EF4444]'
                      }`}
                    >
                      <span>{banner.action}</span>
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5 ${
                          isWhiteCta ? 'bg-[#111113] text-white' : 'bg-white text-[#DC2626]'
                        }`}
                      >
                        <ArrowRight className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />
                      </span>
                    </span>
                  </span>
                </a>
              );
            })}
          </div>
          </div>

          {/* Thanh chọn chuyển qua lại giữa 8 banner tĩnh (< — — — — — — — — >) tách riêng nằm dưới cả 3 banner */}
          {activeHeroBanners.length > 1 && (
            <div className="flex items-center justify-center gap-2.5 py-1 sm:gap-4 sm:py-1.5">
              <button
                type="button"
                onClick={() =>
                  setActiveBannerIndex(
                    (current) =>
                      (current - 1 + activeHeroBanners.length) % activeHeroBanners.length
                  )
                }
                aria-label="Xem banner trước"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#DC2626] cursor-pointer sm:h-8 sm:w-8"
              >
                <ChevronLeft className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
              </button>

              <div
                role="tablist"
                aria-label="Chọn banner giới thiệu"
                className="flex max-w-full items-center gap-1.5 overflow-x-auto py-1 no-scrollbar sm:gap-2"
              >
                {activeHeroBanners.map((banner, index) => {
                  const isActive = safeBannerIndex === index;
                  return (
                    <button
                      key={`${banner.eyebrow}-${index}`}
                      id={`hero-banner-tab-${index}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls="hero-banner-panel"
                      aria-label={`Banner ${index + 1}: ${banner.title || banner.eyebrow}`}
                      title={`${index + 1}. ${banner.title || banner.eyebrow}`}
                      onClick={() => setActiveBannerIndex(index)}
                      className="group/dash inline-flex h-6 shrink-0 items-center px-0.5 cursor-pointer"
                    >
                      <span
                        className={`block h-[4px] rounded-full transition-all duration-300 ${
                          isActive
                            ? 'w-7 bg-[#DC2626] sm:w-10'
                            : 'w-5 bg-[#D4D4D8] group-hover/dash:bg-[#71717A] sm:w-8'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  setActiveBannerIndex((current) => (current + 1) % activeHeroBanners.length)
                }
                aria-label="Xem banner tiếp theo"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#DC2626] cursor-pointer sm:h-8 sm:w-8"
              >
                <ChevronRight className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Dải Thương hiệu chạy tự động từ phải sang trái */}
      <BrandMarqueeStrip
        activeBrand={activeBrand}
        onSelectBrand={onSelectBrand}
      />
    </section>
  );
};
