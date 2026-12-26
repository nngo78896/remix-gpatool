/**
 * @file frontend/src/components/catalog/MemberPrivilegeBanner.tsx
 * Chức năng: Hiển thị banner "Đặc quyền thành viên GPA Tools" ngay trên mục Khám phá Danh mục nổi bật (tương tự ảnh mẫu 2), kèm hộp thoại chi tiết quyền lợi thành viên.
 * Liên quan: frontend/src/App.tsx (đặt ngay trên FeaturedCategoryGrid), frontend/src/components/account/AccountModal.tsx, frontend/src/data/imageAssets.ts.
 * Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx
 */

import React, { useState } from 'react';
import { ArrowRight, Award, CheckCircle2, Crown, ShieldCheck, Sparkles, Tag, X } from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';

interface MemberPrivilegeBannerProps {
  onViewDeals: () => void;
}

export const MemberPrivilegeBanner: React.FC<MemberPrivilegeBannerProps> = ({
  onViewDeals,
}) => {
  // Chức năng: Quản lý trạng thái đóng/mở hộp thoại chi tiết đặc quyền thành viên khi người dùng bấm vào banner hoặc nút "XEM NGAY".
  // Liên quan: Hộp thoại modal bên dưới và nút trigger trên thanh banner.
  // Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx
  const [detailOpen, setDetailOpen] = useState(false);

  // Chức năng: Render banner ngang 5 cụm (Logo GPA Member + Khung Đặc quyền thành viên + Slogan + 2 Thẻ giảm giá % + Thời gian & XEM NGAY).
  // Liên quan: `PUBLIC_IMAGES` ở frontend/src/data/imageAssets.ts và các callback `onOpenAccount`, `onViewDeals` từ `App.tsx`.
  // Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx
  return (
    <section
      id="dac-quyen-thanh-vien"
      aria-label="Banner đặc quyền thành viên GPA Tools"
      className="mx-auto max-w-[1360px] px-3 pt-1 pb-4 sm:px-6 lg:px-8"
    >
      <button
        type="button"
        onClick={() => setDetailOpen(true)}
        className="group relative flex w-full flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-[#27272A] bg-[#111113] px-5 py-5 text-left text-white shadow-md transition-all hover:border-[#DC2626]/75 hover:shadow-lg sm:px-8 sm:py-6 lg:flex-row lg:items-center cursor-pointer"
      >
        {/* Ảnh nền công nghiệp cao cấp bên phải */}
        <img
          src={PUBLIC_IMAGES.bannerPromoMember}
          alt="Ưu đãi đặc quyền thành viên GPA Tools"
          referrerPolicy="no-referrer"
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover object-right transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111113] via-[#111113]/93 via-52% to-[#111113]/25 lg:via-[#111113]/88 lg:via-58% lg:to-[#111113]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-full w-1.5 bg-gradient-to-b from-[#FBBF24] via-[#DC2626] to-[#991B1B]"
        />

        {/* Cụm tiêu đề chính bên trái với khung góc công nghiệp */}
        <div className="relative z-10 min-w-0 max-w-md space-y-2">
          <div className="inline-flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#FBBF24]">
              GPA Member Rewards · Ưu đãi quanh năm
            </span>
          </div>

          <div className="relative inline-block py-0.5 pr-3 sm:pr-4">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 h-3 w-3 border-t-2 border-l-2 border-white/65"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 h-3 w-3 border-r-2 border-b-2 border-[#FBBF24]"
            />
            <h2 className="pl-2.5 text-xl font-black uppercase leading-[1.08] tracking-tight text-white sm:text-2xl lg:text-[28px]">
              Đặc quyền thành viên
            </h2>
          </div>

          <p className="text-xs font-medium leading-relaxed text-[#D4D4D8] sm:text-sm">
            Giá ưu đãi riêng cho thợ chuyên nghiệp, xưởng cơ khí và khách hàng thân thiết GPA Tools.
          </p>
        </div>

        {/* Cụm 2 mức giảm nổi bật + nút pill trắng kiểu Acme Tools */}
        <div className="relative z-10 flex w-full flex-col gap-3 sm:flex-row sm:items-center lg:w-auto lg:gap-4">
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
            <div className="rounded-xl border border-white/20 bg-black/55 px-3.5 py-2.5 backdrop-blur-sm">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#D4D4D8]">
                Máy khoan · Hàn
              </div>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span className="text-[10px] font-semibold uppercase text-[#FCA5A5]">Đến</span>
                <span className="font-mono text-2xl font-black leading-none text-white tabular-nums">
                  10%
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#FBBF24]/45 bg-black/55 px-3.5 py-2.5 backdrop-blur-sm">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                Phụ kiện · Đồ nghề
              </div>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span className="text-[10px] font-semibold uppercase text-[#FBBF24]">Đến</span>
                <span className="font-mono text-2xl font-black leading-none text-[#FDE047] tabular-nums">
                  35%
                </span>
              </div>
            </div>
          </div>

          <span className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2.5 rounded-full bg-white py-1.5 pl-5 pr-2 text-xs font-black uppercase tracking-wide text-[#111113] shadow-sm transition-all group-hover:bg-[#F4F4F5] sm:w-auto">
            <span>Xem ngay</span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#DC2626] text-white transition-transform duration-200 group-hover:translate-x-0.5">
              <ArrowRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            </span>
          </span>
        </div>
      </button>

      {/* Chức năng: Hộp thoại chi tiết các đặc quyền thành viên GPA Tools khi người dùng bấm vào banner. */}
      {/* Liên quan: State `detailOpen`, callback `onOpenAccount` và `onViewDeals` từ frontend/src/App.tsx. */}
      {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
      {detailOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-privilege-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 sm:p-4"
          onClick={() => setDetailOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Chức năng: Phần đầu modal giới thiệu chương trình GPA Member. */}
            {/* Liên quan: Nút đóng modal `setDetailOpen(false)`. */}
            {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
            <div className="flex items-start justify-between gap-2.5 bg-gradient-to-r from-[#991B1B] to-[#DC2626] p-3.5 text-white sm:gap-3 sm:p-5">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 sm:h-10 sm:w-10">
                  <Crown className="h-4 w-4 text-white sm:h-5 sm:w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 id="member-privilege-title" className="text-base font-bold sm:text-lg">
                    Đặc quyền Thành viên GPA Tools
                  </h3>
                  <p className="text-[11px] text-white/90 sm:text-xs">
                    Ưu đãi riêng dành cho thợ kỹ thuật, xưởng cơ khí và khách hàng thân thiết
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                aria-label="Đóng thông tin đặc quyền thành viên"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Chức năng: Danh sách 4 quyền lợi chính và 2 thẻ mức giảm thêm của hội viên GPA. */}
            {/* Liên quan: `onOpenAccount`, `onViewDeals`. */}
            {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
            <div className="space-y-3 p-3.5 text-sm text-[#27272A] sm:space-y-4 sm:p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#DC2626]">
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>MÁY CHÍNH HÃNG</span>
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#0A0A0A]">
                    Giảm thêm đến 10%
                  </div>
                  <p className="mt-1 text-xs text-[#52525B]">
                    Áp dụng cho máy khoan pin, máy mài, máy hàn & thiết bị laser.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A0A0A]">
                    <Sparkles className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                    <span>PHỤ KIỆN & ĐỒ NGHỀ</span>
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#DC2626]">
                    Giảm thêm đến 35%
                  </div>
                  <p className="mt-1 text-xs text-[#52525B]">
                    Áp dụng cho mũi khoan, đá cắt, pin dự phòng & bộ tuýp Cr-V.
                  </p>
                </div>
              </div>

              <ul className="space-y-2 text-xs sm:text-[13px]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                  <span>Tích điểm 100% đơn hàng để trừ trực tiếp cho lần mua thiết bị kế tiếp.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                  <span>Ưu tiên bảo hành điện tử theo số điện thoại & đổi mới 15 ngày tận nơi.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Award className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                  <span>Báo giá chiết khấu B2B riêng & xuất hóa đơn VAT điện tử trong ngày.</span>
                </li>
              </ul>

              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setDetailOpen(false);
                    onViewDeals();
                  }}
                  className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#DC2626] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
                >
                  Xem Deal hời hôm nay
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
