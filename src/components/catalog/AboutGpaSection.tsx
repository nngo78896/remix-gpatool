/**
 * @file frontend/src/components/catalog/AboutGpaSection.tsx
 * Chức năng: Hiển thị mục "Đôi nét về GPA TOOLS" ngay dưới mục Khám phá Danh mục nổi bật (tương tự bố cục ảnh mẫu bên trái), gồm khung media bo góc bất đối xứng có điều khiển phát và phần giới thiệu + nút "Xem thêm".
 * Liên quan: frontend/src/App.tsx (đặt dưới FeaturedCategoryGrid), frontend/src/data/imageAssets.ts, frontend/src/components/advisor/TechnicalAdvisorModal.tsx.
 * Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx
 */

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Gauge,
  History,
  Maximize2,
  Pause,
  Play,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';

/**
 * Chức năng: Khai báo props callback để từ phần giới thiệu GPA Tools có thể mở công cụ tư vấn chọn máy hoặc cuộn xuống khu vực liên hệ.
 * Liên quan: `setAdvisorOpen` và `handleNavigateSection('lien-he')` trong frontend/src/App.tsx.
 * Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx
 */
interface AboutGpaSectionProps {
  onOpenAdvisor: () => void;
  onContactSupport: () => void;
}

/**
 * Chức năng: Danh sách khung hình xưởng/thiết bị trình chiếu trong trình phát giới thiệu GPA Tools.
 * Liên quan: `PUBLIC_IMAGES` trong frontend/src/data/imageAssets.ts.
 * Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx
 */
const WORKSHOP_REEL_SLIDES = [
  {
    src: PUBLIC_IMAGES.bannerHeroPowerTools,
    caption: 'Showroom & Kho thiết bị GPA Tools chính hãng',
  },
  {
    src: PUBLIC_IMAGES.bannerHeroCordlessCombo,
    caption: 'Kiểm định lực siết & pin dòng xả cao tại xưởng',
  },
  {
    src: PUBLIC_IMAGES.bannerHeroWeldingCut,
    caption: 'Thử tải máy hàn, cắt plasma & máy mài công nghiệp thực tế',
  },
  {
    src: PUBLIC_IMAGES.bannerHeroLaserMeasure,
    caption: 'Căn chỉnh tia laser xanh ngoài công trình',
  },
];

/**
 * Chức năng: Định dạng số giây thành chuỗi `mm:ss` hiển thị trên thanh điều khiển media.
 * Liên quan: Thanh điều khiển trình phát trong `AboutGpaSection`.
 * Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx
 */
function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/**
 * Chức năng: Component hiển thị khu vực "ĐÔI NÉT VỀ GPA TOOLS VIỆT NAM" với bố cục 2 cột (trình phát bo góc bất đối xứng bên trái, nội dung giới thiệu & nút "Xem thêm" bên phải) kèm modal hồ sơ năng lực.
 * Liên quan: frontend/src/App.tsx, frontend/src/components/catalog/FeaturedCategoryGrid.tsx, frontend/src/data/imageAssets.ts.
 * Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx
 */
export const AboutGpaSection: React.FC<AboutGpaSectionProps> = ({
  onOpenAdvisor,
  onContactSupport,
}) => {
  // Chức năng: Lưu trạng thái phát trình chiếu media, tắt/bật tiếng, thời gian chạy và đóng/mở modal giới thiệu chi tiết hoặc phóng to media.
  // Liên quan: Effect bộ đếm thời gian trình chiếu và modal `#about-gpa-detail-modal` bên dưới.
  // Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(7);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [expandedMedia, setExpandedMedia] = useState(false);

  const totalSeconds = 57;

  // Chức năng: Tự động tăng tiến độ trình chiếu xưởng mỗi giây khi đang ở trạng thái phát (`isPlaying === true`).
  // Liên quan: State `elapsedSeconds` và `WORKSHOP_REEL_SLIDES`.
  // Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => (prev + 1) % totalSeconds);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const activeSlideIndex = Math.floor((elapsedSeconds / totalSeconds) * WORKSHOP_REEL_SLIDES.length) % WORKSHOP_REEL_SLIDES.length;
  const currentSlide = WORKSHOP_REEL_SLIDES[activeSlideIndex];
  const progressPercent = Math.round(((elapsedSeconds + 1) / totalSeconds) * 100);

  // Chức năng: Render khối "Đôi nét về GPA Tools" theo bố cục 2 cột với lớp nền hình khối kiến trúc nhẹ phía bên phải.
  // Liên quan: frontend/src/App.tsx (hiển thị ngay dưới `FeaturedCategoryGrid`).
  // Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx
  return (
    <section
      id="doi-net-ve-gpa-tools"
      aria-label="Đôi nét về GPA Tools Việt Nam"
      className="mx-auto max-w-[1360px] px-3 py-4 sm:px-6 sm:py-5 lg:px-8"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white p-3.5 sm:p-8 lg:p-12">
        {/* Chức năng: Các khối hình học nền xám rất nhạt phía bên phải tạo điểm nhấn chiều sâu tương tự ảnh mẫu. */}
        {/* Liên quan: Bố cục nền tổng thể của `AboutGpaSection`. */}
        {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 hidden h-full w-1/2 lg:block"
        >
          <div className="absolute top-6 right-16 h-64 w-56 bg-[#F4F4F5]/75" />
          <div className="absolute top-28 right-0 h-52 w-36 bg-[#FEF2F2]/60" />
          <div className="absolute right-10 bottom-0 h-44 w-44 rounded-tl-full bg-[#F4F4F5]/80" />
        </div>

        <div className="relative z-10 grid grid-cols-1 items-center gap-5 lg:grid-cols-12 lg:gap-12">
          {/* Chức năng: Cột trái hiển thị khung media bo góc lá đặc trưng (trên-phải và dưới-trái bo tròn lớn) cùng lớp bóng xám lệch xuống dưới. */}
          {/* Liên quan: `WORKSHOP_REEL_SLIDES`, `isPlaying`, `isMuted`, `expandedMedia`. */}
          {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
          <div className="lg:col-span-6">
            <div className="relative pb-3.5 pr-3.5 sm:pb-4 sm:pr-4">
              {/* Chức năng: Lớp nền xám bo góc đồng bộ nằm lệch xuống phải tạo hiệu ứng chiều sâu nổi 3D nhẹ. */}
              {/* Liên quan: Khung trình phát chính ở phía trên nó. */}
              {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
              <div
                aria-hidden="true"
                className="absolute inset-0 translate-x-3 translate-y-3 rounded-tl-none rounded-tr-[56px] rounded-br-xl rounded-bl-[56px] bg-[#E4E4E7]/75 sm:translate-x-4 sm:translate-y-4 sm:rounded-tr-[88px] sm:rounded-bl-[88px]"
              />

              {/* Chức năng: Khung trình phát xưởng GPA Tools bo góc bất đối xứng kèm thanh điều khiển Play/Pause, thời gian, âm thanh và phóng to. */}
              {/* Liên quan: `currentSlide`, `progressPercent`, `formatSeconds`. */}
              {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-tl-none rounded-tr-[56px] rounded-br-xl rounded-bl-[56px] bg-[#0A0A0A] shadow-md sm:rounded-tr-[88px] sm:rounded-bl-[88px]">
                <img
                  src={currentSlide.src}
                  alt={currentSlide.caption}
                  className="h-full w-full object-cover transition-transform duration-700"
                  loading="lazy"
                />

                {/* Chức năng: Lớp phủ gradient tối phía dưới giúp các nút điều khiển và chỉ báo thời gian dễ đọc. */}
                {/* Liên quan: Thanh điều khiển media bên trong. */}
                {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pt-10 pb-3 text-white sm:px-6">
                  <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-medium text-white/90">
                    <span className="truncate">{currentSlide.caption}</span>
                    <span className="shrink-0 rounded bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-bold uppercase">
                      GPA Showroom
                    </span>
                  </div>

                  {/* Chức năng: Thanh tiến trình tua/hiển thị thời lượng của trình chiếu xưởng GPA. */}
                  {/* Liên quan: `progressPercent` và `setElapsedSeconds`. */}
                  {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
                  <div
                    className="mb-2.5 h-1 w-full cursor-pointer overflow-hidden rounded-full bg-white/30"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                      setElapsedSeconds(Math.floor(ratio * (totalSeconds - 1)));
                    }}
                  >
                    <div
                      className="h-full rounded-full bg-white transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  {/* Chức năng: Hàng nút điều khiển phát/tạm dừng, đồng hồ thời gian, bật/tắt tiếng và mở hộp thoại phóng to. */}
                  {/* Liên quan: State `isPlaying`, `isMuted`, `expandedMedia`. */}
                  {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        aria-label={isPlaying ? 'Tạm dừng trình chiếu' : 'Phát trình chiếu'}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                      >
                        {isPlaying ? (
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                      <span className="font-mono text-xs font-medium tabular-nums text-white/95">
                        {formatSeconds(elapsedSeconds)} / {formatSeconds(totalSeconds)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsMuted((m) => !m)}
                        aria-label={isMuted ? 'Bật âm thanh mô tả' : 'Tắt âm thanh'}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/90 hover:bg-white/15 cursor-pointer"
                      >
                        {isMuted ? (
                          <VolumeX className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedMedia(true)}
                        aria-label="Phóng to hình ảnh giới thiệu GPA Tools"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/90 hover:bg-white/15 cursor-pointer"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Chức năng: Cột phải trình bày tiêu đề 2 dòng "ĐÔI NÉT VỀ GPA TOOLS VIỆT NAM", đoạn giới thiệu và nút viên thuốc đỏ "Xem thêm". */}
          {/* Liên quan: State `setAboutModalOpen(true)`. */}
          {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
          <div className="lg:col-span-6">
            <h2 className="text-xl font-extrabold uppercase tracking-tight leading-[1.2] text-[#0A0A0A] sm:text-3xl lg:text-[34px]">
              <span className="block">ĐÔI NÉT VỀ</span>
              <span className="block mt-0.5">
                <span className="text-[#DC2626]">GPA TOOLS</span>{' '}
                <span className="text-[#0A0A0A]">VIỆT NAM</span>
              </span>
            </h2>

            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#3F3F46] sm:mt-4 sm:space-y-3 sm:text-[15px]">
              <p>
                Công ty TNHH Thương mại & Thiết bị{' '}
                <strong className="font-semibold text-[#0A0A0A]">GPA Tools (Gia Phúc Ân)</strong>{' '}
                là đối tác phân phối dụng cụ cầm tay, máy khoan pin, máy hàn công nghiệp và thiết bị
                đo lường chính hãng phục vụ thợ kỹ thuật, xưởng cơ khí và nhà thầu trên toàn quốc.
              </p>
              <p>
                GPA Tools chuyên cung cấp{' '}
                <strong className="font-semibold text-[#0A0A0A]">
                  giải pháp thiết bị đồng bộ – công suất chuẩn xưởng
                </strong>{' '}
                từ Makita, Milwaukee, Bosch, DeWalt, Jasic, Dekton với tem chống giả 100%, bảo hành
                điện tử theo số điện thoại và giao nhanh 2 giờ.
              </p>
            </div>

            {/* Chức năng: Nút CTA hình viên thuốc màu đỏ với vòng tròn mũi tên trắng bên phải giống hệt ảnh mẫu. */}
            {/* Liên quan: Modal hồ sơ doanh nghiệp `#about-gpa-detail-modal` bên dưới. */}
            {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
            <div className="mt-4 sm:mt-6">
              <button
                type="button"
                onClick={() => setAboutModalOpen(true)}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#DC2626] py-1.5 pr-1.5 pl-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C] cursor-pointer sm:gap-3 sm:py-2 sm:pr-2 sm:pl-6 sm:text-sm"
              >
                <span>Xem thêm</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#DC2626] sm:h-7 sm:w-7">
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Chức năng: Dải 3 thẻ số liệu năng lực cung ứng nổi bật nằm ngay dưới mục Đôi nét về GPA Tools (tương tự ảnh mẫu 1). */}
      {/* Liên quan: Khối giới thiệu GPA Tools Việt Nam ở trên và `frontend/src/App.tsx`. */}
      {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
      <div
        aria-label="Số liệu hoạt động GPA Tools"
        className="mt-4 grid grid-cols-3 gap-2 sm:mt-5 sm:gap-4"
      >
        {/* Chức năng: Thẻ thống kê công suất cung ứng sản phẩm trong 24 giờ (nền xanh đậm). */}
        {/* Liên quan: Mạng lưới phân phối của GPA Tools. */}
        {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#334155] bg-[#1E2B3E] px-2 py-3.5 text-center text-white shadow-sm sm:px-5 sm:py-7">
          <Gauge className="h-6 w-6 text-white sm:h-9 sm:w-9" strokeWidth={2.2} aria-hidden="true" />
          <div className="mt-1.5 font-mono text-sm min-[400px]:text-base font-extrabold tracking-tight tabular-nums sm:mt-3 sm:text-[26px]">
            30.000
          </div>
          <p className="mt-1 text-[10px] leading-tight font-medium text-white/90 sm:mt-1.5 sm:text-[13px]">
            Công suất bộ sản phẩm trong 24 giờ
          </p>
        </div>

        {/* Chức năng: Thẻ thống kê số năm hoạt động liên tục của doanh nghiệp (nền đỏ thương hiệu nổi bật ở giữa). */}
        {/* Liên quan: Lịch sử phát triển GPA Tools Việt Nam. */}
        {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#FCA5A5]/40 bg-[#ED1C24] px-2 py-3.5 text-center text-white shadow-sm sm:px-5 sm:py-7">
          <History className="h-6 w-6 text-white sm:h-9 sm:w-9" strokeWidth={2.2} aria-hidden="true" />
          <div className="mt-1.5 font-mono text-sm min-[400px]:text-base font-extrabold tracking-tight tabular-nums sm:mt-3 sm:text-[26px]">
            9 Năm
          </div>
          <p className="mt-1 text-[10px] leading-tight font-medium text-white/95 sm:mt-1.5 sm:text-[13px]">
            Hoạt động
          </p>
        </div>

        {/* Chức năng: Thẻ thống kê tổng lượng bộ sản phẩm đã cung ứng ra thị trường (nền xanh đậm). */}
        {/* Liên quan: Quy mô bán hàng GPA Tools. */}
        {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#334155] bg-[#1E2B3E] px-2 py-3.5 text-center text-white shadow-sm sm:px-5 sm:py-7">
          <ShoppingCart className="h-6 w-6 text-white sm:h-9 sm:w-9" strokeWidth={2.2} aria-hidden="true" />
          <div className="mt-1.5 font-mono text-sm min-[400px]:text-base font-extrabold tracking-tight tabular-nums sm:mt-3 sm:text-[26px]">
            21.254.572 +
          </div>
          <p className="mt-1 text-[10px] leading-tight font-medium text-white/90 sm:mt-1.5 sm:text-[13px]">
            bộ sản phẩm đã bán ra thị trường
          </p>
        </div>
      </div>

      {/* Chức năng: Modal phóng to xem đầy đủ hình ảnh xưởng & thiết bị GPA Tools. */}
      {/* Liên quan: State `expandedMedia` và mảng `WORKSHOP_REEL_SLIDES`. */}
      {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
      {expandedMedia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hình ảnh giới thiệu xưởng và showroom GPA Tools"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4"
          onClick={() => setExpandedMedia(false)}
        >
          <div
            className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-[#0A0A0A] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setExpandedMedia(false)}
              aria-label="Đóng khung xem ảnh"
              className="absolute top-3 right-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <img
              src={currentSlide.src}
              alt={currentSlide.caption}
              className="max-h-[75dvh] w-full object-contain"
            />
            <div className="flex items-center justify-between gap-2 border-t border-white/10 px-3.5 py-2.5 text-xs text-white/90 sm:px-4 sm:py-3">
              <span>{currentSlide.caption}</span>
              <span className="font-mono text-white/70">
                {activeSlideIndex + 1}/{WORKSHOP_REEL_SLIDES.length}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Chức năng: Modal hồ sơ giới thiệu chi tiết GPA Tools & Equipment khi bấm nút "Xem thêm". */}
      {/* Liên quan: State `aboutModalOpen`, callback `onOpenAdvisor` và `onContactSupport` từ frontend/src/App.tsx. */}
      {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
      {aboutModalOpen && (
        <div
          id="about-gpa-detail-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-gpa-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 sm:p-4"
          onClick={() => setAboutModalOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#F4F4F5] p-3.5 sm:p-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#DC2626] sm:text-xs">
                  GPA (Gia Phúc Ân) Tools & Equipment
                </p>
                <h3 id="about-gpa-modal-title" className="mt-0.5 text-lg font-bold text-[#0A0A0A] sm:text-xl">
                  Hồ sơ năng lực & Cam kết phục vụ
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAboutModalOpen(false)}
                aria-label="Đóng hồ sơ GPA Tools"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#0A0A0A] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 p-3.5 text-sm leading-relaxed text-[#27272A] sm:space-y-4 sm:p-5">
              <p>
                GPA Tools xây dựng hệ sinh thái cung ứng công cụ kỹ thuật chuyên sâu cho thợ điện
                lạnh, thợ mộc, cơ khí chế tạo, sửa chữa ô tô và nhà thầu xây dựng — đảm bảo máy
                đúng công suất, linh kiện thay thế sẵn kho và tư vấn kỹ thuật rõ ràng trước khi mua.
              </p>

              {/* Chức năng: Lưới 4 chỉ số cam kết nổi bật của GPA Tools Việt Nam. */}
              {/* Liên quan: Thông số bảo hành và chính sách giao hàng tại frontend/src/App.tsx. */}
              {/* Vị trí: frontend/src/components/catalog/AboutGpaSection.tsx */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
                  <ShieldCheck className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
                  <div className="mt-2 font-mono text-lg font-bold text-[#0A0A0A]">100%</div>
                  <div className="text-xs text-[#52525B]">Chính hãng tem QR, đền 200% nếu hàng giả</div>
                </div>
                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
                  <Award className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
                  <div className="mt-2 font-mono text-lg font-bold text-[#0A0A0A]">15 ngày</div>
                  <div className="text-xs text-[#52525B]">Đổi mới tận nơi, bảo hành điện tử theo SĐT</div>
                </div>
                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
                  <Truck className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
                  <div className="mt-2 font-mono text-lg font-bold text-[#0A0A0A]">2 giờ</div>
                  <div className="text-xs text-[#52525B]">Giao hỏa tốc nội thành, đồng kiểm COD toàn quốc</div>
                </div>
              </div>

              <ul className="space-y-2 text-xs sm:text-[13px]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                  <span>Đại lý ủy quyền chính thức của Makita, Milwaukee, DeWalt, Bosch, Jasic, Dekton, Total, Hukan.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                  <span>Đội ngũ kỹ thuật viên tổng đài 1800-6868 trực tiếp hướng dẫn chọn mũi, chọn pin và vận hành an toàn.</span>
                </li>
              </ul>

              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setAboutModalOpen(false);
                    onOpenAdvisor();
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Mở công cụ tư vấn chọn máy</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAboutModalOpen(false);
                    onContactSupport();
                  }}
                  className="inline-flex flex-1 items-center justify-center rounded-lg border border-[#D4D4D8] bg-white px-4 py-2.5 text-xs font-bold text-[#0A0A0A] hover:bg-[#FAFAFA] cursor-pointer"
                >
                  Liên hệ hỗ trợ & Báo giá B2B
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
