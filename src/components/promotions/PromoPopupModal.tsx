/**
 * @file src/components/promotions/PromoPopupModal.tsx
 * @description Hộp thoại Popup Khuyến mãi & Vé giảm giá tự động bật khi vào website,
 * đồng bộ trực tiếp dữ liệu Chiến dịch, Mã khuyến mãi, Ảnh promotion & Ảnh vé khuyến mãi từ Admin.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Sparkles,
  TicketPercent,
  X,
} from 'lucide-react';
import { fetchPublicPromotions } from '../../services/apiClient';
import { formatVND } from '../../utils/formatters';
import { PublicCoupon, PublicPromotionsPayload } from '../../types/promotions';

interface PromoPopupModalProps {
  suppressed?: boolean;
  onVisibilityChange?: (visible: boolean) => void;
  onExploreDeals: () => void;
}

function formatDateShort(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDiscountShort(coupon: PublicCoupon): string {
  if (coupon.discountType === 'percent') {
    return `${coupon.discountValue}%`;
  }
  if (coupon.discountValue >= 1000000) {
    const m = coupon.discountValue / 1000000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}TR`;
  }
  if (coupon.discountValue >= 1000) {
    return `${Math.round(coupon.discountValue / 1000)}K`;
  }
  return formatVND(coupon.discountValue);
}

export const PromoPopupModal: React.FC<PromoPopupModalProps> = ({
  suppressed = false,
  onVisibilityChange,
  onExploreDeals,
}) => {
  const [data, setData] = useState<PublicPromotionsPayload | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const loadPromotions = async () => {
      try {
        const json = await fetchPublicPromotions(controller.signal);
        if (!active) return;
        setData({
          campaigns: Array.isArray(json.campaigns) ? json.campaigns : [],
          coupons: Array.isArray(json.coupons) ? json.coupons : [],
          popupBanners: Array.isArray(json.popupBanners) ? json.popupBanners : [],
        });
      } catch {
        // Bỏ qua âm thầm nếu chưa kết nối được API khuyến mãi
      }
    };
    void loadPromotions();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const slides = useMemo(() => {
    if (!data) return [];
    const items: Array<{
      id: string;
      eyebrow: string;
      title: string;
      subtitle: string;
      imageUrl?: string;
      ticketImageUrl?: string;
      dateRange?: string;
    }> = [];

    data.campaigns.forEach((c) => {
      items.push({
        id: `camp-${c.id}`,
        eyebrow: c.name || 'CHƯƠNG TRÌNH KHUYẾN MÃI',
        title: c.bannerTitle || c.name,
        subtitle: c.scopeLabel || 'Áp dụng toàn hệ thống GPA Tools',
        imageUrl: c.bannerImageUrl,
        ticketImageUrl: c.ticketImageUrl,
        dateRange:
          c.startAt && c.endAt
            ? `${formatDateShort(c.startAt)} - ${formatDateShort(c.endAt)}`
            : undefined,
      });
    });

    data.popupBanners.forEach((b) => {
      items.push({
        id: `banner-${b.id}`,
        eyebrow: b.eyebrow || 'ƯU ĐÃI ĐẶC BIỆT',
        title: b.title,
        subtitle: b.subtitle,
        imageUrl: b.imageUrl,
      });
    });

    // Bổ sung ảnh promotion được gắn riêng trên từng mã khuyến mãi nếu chưa có ở danh sách trên
    const existingImages = new Set(items.map((item) => item.imageUrl).filter(Boolean));
    data.coupons.forEach((cp) => {
      if (cp.promoImageUrl && !existingImages.has(cp.promoImageUrl)) {
        existingImages.add(cp.promoImageUrl);
        items.push({
          id: `coupon-promo-${cp.id}`,
          eyebrow: `MÃ ${cp.code}`,
          title: cp.name,
          subtitle:
            cp.minOrderValue > 0
              ? `Áp dụng cho đơn từ ${formatVND(cp.minOrderValue)}`
              : 'Áp dụng ngay khi đặt hàng',
          imageUrl: cp.promoImageUrl,
          ticketImageUrl: cp.ticketImageUrl,
          dateRange:
            cp.startAt && cp.endAt
              ? `${formatDateShort(cp.startAt)} - ${formatDateShort(cp.endAt)}`
              : undefined,
        });
      }
    });

    return items;
  }, [data]);

  const hasContent = Boolean(
    data &&
      (data.campaigns.length > 0 || data.coupons.length > 0 || data.popupBanners.length > 0)
  );
  const isOpen = hasContent && !dismissed && !suppressed;

  useEffect(() => {
    onVisibilityChange?.(isOpen);
  }, [isOpen, onVisibilityChange]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDismissed(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [isOpen, slides.length]);

  if (!isOpen || !data) return null;

  const activeSlide = slides[activeSlideIndex % Math.max(1, slides.length)];
  const primaryBannerAction = data.popupBanners[0]?.actionLabel || 'Nhận ưu đãi & Mua ngay';

  const handleCopyCode = async (coupon: PublicCoupon) => {
    try {
      await navigator.clipboard.writeText(coupon.code);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = coupon.code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(coupon.id);
    window.setTimeout(() => {
      setCopiedId((current) => (current === coupon.id ? null : current));
    }, 2200);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-[2px] sm:p-4"
      onClick={() => setDismissed(true)}
    >
      <div
        className="relative flex max-h-[90dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-[#3F3F46] bg-[#141416] text-white shadow-[0_28px_70px_rgba(0,0,0,0.75)] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Nút X góc trên phải để tắt popup */}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Đóng hộp thoại khuyến mãi"
          title="Đóng"
          className="absolute top-2.5 right-2.5 z-30 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/35 bg-black/65 text-white shadow-md backdrop-blur-xs transition-transform hover:scale-105 hover:bg-[#DC2626] cursor-pointer sm:top-3 sm:right-3 sm:h-10 sm:w-10"
        >
          <X className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
        </button>

        {/* Phần đầu: Ảnh Promotion + Tiêu đề chiến dịch nổi bật */}
        <div className="relative shrink-0 overflow-hidden border-b border-white/10">
          {activeSlide?.imageUrl ? (
            <div className="relative h-36 w-full bg-[#101012] sm:h-52">
              <img
                src={activeSlide.imageUrl}
                alt={activeSlide.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#141416] via-[#141416]/55 to-black/25"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-[#DC2626] via-[#FBBF24] to-transparent"
              />
              <div className="absolute right-3 bottom-2.5 left-3 z-10 sm:right-4 sm:bottom-3 sm:left-4">
                <div className="inline-flex items-center gap-1 text-[9.5px] font-black tracking-[0.12em] text-[#FBBF24] uppercase sm:gap-1.5 sm:text-[10.5px]">
                  <Flame className="h-3 w-3 fill-[#FBBF24] text-[#FBBF24]" aria-hidden="true" />
                  <span>{activeSlide.eyebrow}</span>
                </div>
                <h2
                  id="promo-popup-title"
                  className="mt-1 text-base font-black uppercase leading-tight tracking-tight text-white drop-shadow-sm sm:mt-1.5 sm:text-xl"
                >
                  {activeSlide.title}
                </h2>
                {activeSlide.subtitle && (
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-[#E4E4E7] sm:text-xs">
                    {activeSlide.subtitle}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="relative bg-gradient-to-br from-[#101012] via-[#1C1C1F] to-[#450A0A] px-4 pt-5 pb-4 text-center sm:px-6 sm:pt-6 sm:pb-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-[#DC2626] via-[#FBBF24] to-[#DC2626]"
              />
              <div className="mx-auto inline-flex items-center gap-1.5 text-[10px] font-extrabold tracking-[0.14em] text-[#FBBF24] uppercase sm:text-[11px]">
                <Sparkles className="h-3 w-3 text-[#FBBF24] sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span>{activeSlide?.eyebrow || 'ƯU ĐÃI ĐỘC QUYỀN GPA TOOLS'}</span>
              </div>
              <h2
                id="promo-popup-title"
                className="mt-2 text-lg font-black tracking-tight text-white uppercase drop-shadow-sm sm:mt-2.5 sm:text-[26px]"
              >
                {activeSlide?.title || 'Săn Voucher Giảm Sốc Hôm Nay'}
              </h2>
              <p className="mt-1 text-xs font-medium text-[#FEF08A] sm:text-sm">
                {activeSlide?.subtitle || 'Áp dụng cho dụng cụ cầm tay, máy pin & máy hàn chính hãng'}
              </p>
              {activeSlide?.dateRange && (
                <p className="mt-1.5 inline-block rounded bg-black/25 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-white/90 sm:text-[11px]">
                  Thời gian: {activeSlide.dateRange}
                </p>
              )}
            </div>
          )}

          {/* Điều hướng nhiều banner promotion nếu Admin kích hoạt > 1 chương trình */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setActiveSlideIndex((prev) => (prev - 1 + slides.length) % slides.length)
                }
                aria-label="Xem khuyến mãi trước"
                className="absolute top-1/2 left-2 z-20 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSlideIndex((prev) => (prev + 1) % slides.length)}
                aria-label="Xem khuyến mãi tiếp theo"
                className="absolute top-1/2 right-12 z-20 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="flex items-center justify-center gap-1.5 bg-black/25 py-1.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSlideIndex(idx)}
                    aria-label={`Chọn ưu đãi ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeSlideIndex % slides.length
                        ? 'w-5 bg-[#FDE047]'
                        : 'w-1.5 bg-white/45 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Ảnh vé khuyến mãi tổng của chiến dịch nếu Admin tải lên */}
        {activeSlide?.ticketImageUrl && (
          <div className="mx-4 mt-3 overflow-hidden rounded-xl border border-[#FDE047]/60 bg-white/10 shadow-sm">
            <img
              src={activeSlide.ticketImageUrl}
              alt={`Vé khuyến mãi ${activeSlide.title}`}
              referrerPolicy="no-referrer"
              className="max-h-28 w-full object-cover"
            />
          </div>
        )}

        {/* Danh sách Vé khuyến mãi & Mã giảm giá dạng vé răng cưa đồng bộ từ Admin */}
        <div className="flex-1 space-y-2 overflow-y-auto px-3 py-3 no-scrollbar sm:space-y-2.5 sm:px-4 sm:py-3.5">
          {data.coupons.length > 0 ? (
            data.coupons.map((coupon) => {
              const remaining = Math.max(0, coupon.usageLimit - coupon.usedCount);
              const isCopied = copiedId === coupon.id;
              return (
                <div
                  key={coupon.id}
                  className="relative flex overflow-hidden rounded-xl border border-[#FDE047] bg-gradient-to-r from-[#FEF9C3] via-[#FEF08A] to-[#FDE047] text-[#0A0A0A] shadow-md"
                >
                  {/* Hai khuyết tròn 2 bên tạo dáng vé khuyến mãi */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 -left-2.5 h-5 w-5 -translate-y-1/2 rounded-full bg-[#7F1D1D]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 -right-2.5 h-5 w-5 -translate-y-1/2 rounded-full bg-[#7F1D1D]"
                  />

                  {/* Phần trái của vé: Ảnh vé khuyến mãi từ Admin hoặc huy hiệu mức giảm */}
                  <div className="flex w-[88px] shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-[#B91C1C]/35 bg-[#DC2626] p-1.5 text-center text-white sm:w-[126px] sm:p-2">
                    {coupon.ticketImageUrl ? (
                      <div className="h-12 w-full overflow-hidden rounded-lg border border-white/40 bg-white sm:h-16">
                        <img
                          src={coupon.ticketImageUrl}
                          alt={`Vé ${coupon.code}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <>
                        <TicketPercent className="h-3.5 w-3.5 text-[#FDE047] sm:h-4 sm:w-4" aria-hidden="true" />
                        <div className="mt-0.5 text-[9px] font-bold tracking-wider text-[#FEF08A] uppercase sm:text-[10px]">
                          GIẢM NGAY
                        </div>
                        <div className="font-mono text-base font-black leading-none tracking-tight text-white tabular-nums sm:text-2xl">
                          {formatDiscountShort(coupon)}
                        </div>
                      </>
                    )}
                    <div className="mt-1 max-w-full truncate rounded bg-black/25 px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold tracking-wider text-[#FEF08A] sm:text-[10px]">
                      {coupon.code}
                    </div>
                  </div>

                  {/* Phần phải của vé: Tên ưu đãi, điều kiện, hạn dùng & nút sao chép mã */}
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2 pr-3 pl-2.5 sm:gap-2.5 sm:py-2.5 sm:pr-4 sm:pl-3">
                    <div className="min-w-0">
                      <div className="line-clamp-2 text-[11.5px] font-extrabold leading-snug text-[#7F1D1D] sm:text-sm">
                        {coupon.name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-medium text-[#52525B] sm:mt-1 sm:gap-x-2 sm:text-[11px]">
                        <span>
                          {coupon.minOrderValue > 0
                            ? `Đơn từ ${formatVND(coupon.minOrderValue)}`
                            : 'Mọi giá trị đơn'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Còn {remaining} lượt</span>
                      </div>
                      {coupon.endAt && (
                        <div className="mt-0.5 text-[10px] font-semibold text-[#991B1B] sm:text-[10.5px]">
                          HSD: {formatDateShort(coupon.endAt)}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyCode(coupon)}
                      className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-extrabold shadow-xs transition-all cursor-pointer sm:h-9 sm:px-2.5 sm:text-xs ${
                        isCopied
                          ? 'bg-[#15803D] text-white'
                          : 'bg-[#0A0A0A] text-white hover:bg-[#DC2626]'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                          <span>Lưu mã</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-xl border border-white/20 bg-black/25 p-4 text-center text-xs text-white/90">
              Chương trình ưu đãi đang diễn ra. Nhấn nút bên dưới để khám phá các thiết bị đang giảm giá tốt nhất hôm nay.
            </div>
          )}
        </div>

        {/* Chân Popup: Nút CTA chính */}
        <div className="shrink-0 border-t border-white/15 bg-black/30 px-3 py-2.5 text-center sm:px-4 sm:py-3">
          <button
            type="button"
            onClick={() => {
              setDismissed(true);
              onExploreDeals();
            }}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border-2 border-[#FDE047] bg-[#0A0A0A] px-4 py-2 text-xs font-black tracking-wide text-[#FDE047] uppercase shadow-lg transition-all hover:bg-[#DC2626] hover:text-white cursor-pointer sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:text-sm"
          >
            <span>{primaryBannerAction}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
