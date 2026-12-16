/**
 * @file frontend/src/components/catalog/MemberPrivilegeBanner.tsx
 * Chức năng: Hiển thị banner "Đặc quyền thành viên GPA Tools" ngay trên mục Khám phá Danh mục nổi bật (tương tự ảnh mẫu 2), kèm hộp thoại chi tiết quyền lợi thành viên.
 * Liên quan: frontend/src/App.tsx (đặt ngay trên FeaturedCategoryGrid), frontend/src/components/account/AccountModal.tsx, frontend/src/data/imageAssets.ts.
 * Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx
 */

import React, { useState } from 'react';
import { Award, CheckCircle2, Crown, ShieldCheck, Sparkles, Tag, UserCheck, X } from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';

/**
 * Chức năng: Khai báo props cho banner Đặc quyền thành viên để kết nối tới modal tài khoản và trang deal ưu đãi.
 * Liên quan: `setAccountOpen` và `handleExploreGroupById('deal-hoi-hom-nay')` trong frontend/src/App.tsx.
 * Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx
 */
interface MemberPrivilegeBannerProps {
  onOpenAccount: () => void;
  onViewDeals: () => void;
}

/**
 * Chức năng: Component hiển thị dải banner ngang "ĐẶC QUYỀN THÀNH VIÊN" màu đỏ thương hiệu GPA Tools và hộp thoại quyền lợi khi nhấp vào.
 * Liên quan: frontend/src/App.tsx, frontend/src/components/catalog/DailyDealsCarousel.tsx, frontend/src/components/account/AccountModal.tsx.
 * Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx
 */
export const MemberPrivilegeBanner: React.FC<MemberPrivilegeBannerProps> = ({
  onOpenAccount,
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
      {/* Chức năng: Thẻ banner chính dạng nút tương tác với nền gradient đỏ đậm GPA và ánh sáng điểm nhấn. */}
      {/* Liên quan: State `setDetailOpen(true)`. */}
      {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
      <button
        type="button"
        onClick={() => setDetailOpen(true)}
        className="promo-banner-animate group relative mx-auto flex w-full max-w-[920px] flex-col items-center justify-between gap-2 rounded-xl border-2 border-[#FDE047]/65 bg-gradient-to-r from-[#881313] via-[#DC2626] to-[#7F1D1D] px-3 py-2 text-left text-white shadow-sm transition-all hover:shadow-md sm:px-3.5 lg:flex-row lg:gap-3 cursor-pointer"
      >
        {/* Chức năng: Lớp họa tiết tia sáng nền tinh tế tạo chiều sâu cho dải banner đỏ. */}
        {/* Liên quan: Thanh banner chính bên ngoài. */}
        {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25 bg-[radial-gradient(circle_at_25%_30%,#FFFFFF_0%,transparent_45%),radial-gradient(circle_at_75%_65%,#FCA5A5_0%,transparent_40%)]"
        />

        {/* Chức năng: Cụm trái gồm huy hiệu GPA Member và khung trắng "ĐẶC QUYỀN THÀNH VIÊN" + khẩu hiệu nổi bật. */}
        {/* Liên quan: Bố cục ảnh mẫu banner bên phải. */}
        {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
        <div className="relative z-10 flex w-full flex-wrap items-center justify-center gap-2 sm:justify-start lg:w-auto lg:flex-nowrap">
          {/* Chức năng: Huy hiệu nhận diện thành viên GPA chữ G. */}
          {/* Liên quan: Bộ nhận diện GPA Tools trong frontend/src/components/layout/Header.tsx. */}
          {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
          <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-md border border-white/80 bg-[#B91C1C] shadow-xs sm:h-11 sm:w-11">
            <span className="text-base font-black leading-none text-white sm:text-lg">G</span>
            <span className="mt-0.5 text-[6px] font-bold tracking-wider text-white/90 uppercase sm:text-[7px]">
              MEMBER
            </span>
          </div>

          {/* Chức năng: Khung viền trắng chữ đỏ "ĐẶC QUYỀN THÀNH VIÊN" mô phỏng đúng khung nổi bật bên trái ảnh mẫu. */}
          {/* Liên quan: Cụm tiêu đề banner. */}
          {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
          <div className="shrink-0 rounded-sm border-2 border-white bg-white px-2 py-0.5 text-center shadow-xs sm:px-3 sm:py-1">
            <div className="text-[10px] font-extrabold leading-tight tracking-wide text-[#DC2626] uppercase sm:text-xs">
              ĐẶC QUYỀN
            </div>
            <div className="text-[10px] font-black leading-tight tracking-wide text-[#DC2626] uppercase sm:text-xs">
              THÀNH VIÊN
            </div>
          </div>

          {/* Chức năng: Khẩu hiệu 2 dòng dành cho thợ và khách hàng thân thiết. */}
          {/* Liên quan: Cụm ưu đãi phần trăm bên cạnh. */}
          {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
          <div className="text-center sm:pl-1 sm:text-left">
            <div className="text-[11px] font-extrabold tracking-wide text-white/95 uppercase sm:text-sm">
              THỢ CHUYÊN NGHIỆP
            </div>
            <div className="text-xs font-black tracking-tight text-white uppercase sm:text-base">
              BẬT DEAL CỰC ĐỈNH
            </div>
          </div>
        </div>

        {/* Chức năng: Cụm giữa gồm ảnh minh họa dụng cụ và 2 ô trắng hiển thị mức giảm thêm % (Máy chính & Phụ kiện). */}
        {/* Liên quan: `PUBLIC_IMAGES.cordlessDrill` trong frontend/src/data/imageAssets.ts. */}
        {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
        <div className="relative z-10 grid w-full grid-cols-2 items-center gap-1.5 sm:flex sm:flex-nowrap sm:justify-center sm:gap-2 lg:w-auto">
          <div className="hidden h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-white/40 bg-white p-0.5 shadow-xs xl:block">
            <img
              src={PUBLIC_IMAGES.cordlessDrill}
              alt="Thiết bị ưu đãi thành viên GPA"
              className="h-full w-full rounded object-cover"
              loading="lazy"
            />
          </div>

          {/* Chức năng: Thẻ ưu đãi trắng số 1 cho dòng máy khoan, máy hàn chính hãng. */}
          {/* Liên quan: Mức giảm thành viên 10%. */}
          {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
          <div className="flex min-w-0 items-center justify-between gap-1.5 rounded-sm border border-white bg-white px-2 py-1 text-[#DC2626] shadow-xs sm:flex-initial sm:gap-2 sm:px-2.5">
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[8.5px] font-bold tracking-tight text-[#0A0A0A] uppercase sm:text-[9.5px]">
                MÁY KHOAN · HÀN
              </div>
              <div className="truncate text-[9.5px] font-extrabold text-[#DC2626] uppercase sm:text-[10.5px]">
                GIẢM THÊM ĐẾN
              </div>
            </div>
            <div className="shrink-0 font-mono text-lg font-black leading-none tracking-tighter text-[#DC2626] tabular-nums sm:text-2xl">
              10<span className="text-[10px] font-extrabold sm:text-xs">%</span>
            </div>
          </div>

          {/* Chức năng: Thẻ ưu đãi trắng số 2 cho phụ kiện, mũi khoan và đồ nghề cầm tay. */}
          {/* Liên quan: Mức giảm thành viên 35%. */}
          {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
          <div className="flex min-w-0 items-center justify-between gap-1.5 rounded-sm border border-white bg-white px-2 py-1 text-[#DC2626] shadow-xs sm:flex-initial sm:gap-2 sm:px-2.5">
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[8.5px] font-bold tracking-tight text-[#0A0A0A] uppercase sm:text-[9.5px]">
                PHỤ KIỆN · ĐỒ NGHỀ
              </div>
              <div className="truncate text-[9.5px] font-extrabold text-[#DC2626] uppercase sm:text-[10.5px]">
                GIẢM THÊM ĐẾN
              </div>
            </div>
            <div className="shrink-0 font-mono text-lg font-black leading-none tracking-tighter text-[#DC2626] tabular-nums sm:text-2xl">
              35<span className="text-[10px] font-extrabold sm:text-xs">%</span>
            </div>
          </div>
        </div>

        {/* Chức năng: Cụm phải hiển thị thời gian áp dụng và nút hành động "XEM NGAY" mô phỏng khung phải ảnh mẫu. */}
        {/* Liên quan: `setDetailOpen(true)` khi nhấp banner. */}
        {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
        <div className="relative z-10 flex shrink-0 items-center gap-3 lg:flex-col lg:items-center lg:gap-1">
          <span className="text-[11px] font-bold tracking-wider text-white/95 uppercase tabular-nums">
            ƯU ĐÃI QUANH NĂM
          </span>
          <span className="promo-badge-blink inline-flex items-center justify-center rounded-sm border border-[#FDE047] bg-[#450A0A]/80 px-3.5 py-1 text-[11px] font-extrabold tracking-widest text-[#FEF08A] uppercase transition-colors group-hover:bg-white group-hover:text-[#DC2626]">
            XEM NGAY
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

              {/* Chức năng: Hai nút hành động mở hộp thoại đăng nhập thành viên hoặc chuyển thẳng tới danh sách Deal hời. */}
              {/* Liên quan: `AccountModal.tsx` và `CategoryExplorerPage.tsx` qua frontend/src/App.tsx. */}
              {/* Vị trí: frontend/src/components/catalog/MemberPrivilegeBanner.tsx */}
              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setDetailOpen(false);
                    onOpenAccount();
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
                >
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng ký / Đăng nhập Thành viên</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailOpen(false);
                    onViewDeals();
                  }}
                  className="inline-flex flex-1 items-center justify-center rounded-lg border border-[#D4D4D8] bg-white px-4 py-2.5 text-xs font-bold text-[#0A0A0A] hover:bg-[#FAFAFA] transition-colors cursor-pointer"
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
