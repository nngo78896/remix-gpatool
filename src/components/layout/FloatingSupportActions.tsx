/**
 * @file frontend/src/components/layout/FloatingSupportActions.tsx
 * Chức năng: Hiển thị nút "Lên đầu" cố định ở góc dưới bên phải khi người dùng cuộn xuống giữa trang.
 * Liên quan: frontend/src/App.tsx (truyền prop `visible`) và frontend/src/components/layout/MobileQuickActions.tsx.
 * Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
 */

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronsUp } from 'lucide-react';

/**
 * Chức năng: Khai báo kiểu props điều khiển ẩn/hiện cụm nút nổi khi có modal hoặc ngăn kéo che phủ.
 * Liên quan: frontend/src/App.tsx (trạng thái cartOpen, selectedProduct, compareOpen, favoritesOpen, advisorOpen, warrantyOpen, accountOpen).
 * Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
 */
interface FloatingSupportActionsProps {
  visible: boolean;
}

/**
 * Chức năng: Ngưỡng cuộn dọc tối thiểu (px) để nút bắt đầu hiện ra khi người dùng kéo xuống giữa trang trên desktop/tablet.
 * Liên quan: Hàm computeScrollVisibility bên dưới và phần tử gốc `#top` trong frontend/src/App.tsx.
 * Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
 */
const DESKTOP_TABLET_SCROLL_THRESHOLD = 480;

/**
 * Chức năng: Thành phần UI chính render nút "Lên đầu" qua `createPortal` vào `document.body` để không bị cắt bởi overflow.
 * Liên quan: frontend/src/App.tsx, frontend/src/index.css, frontend/src/components/layout/MobileQuickActions.tsx.
 * Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
 */
export const FloatingSupportActions: React.FC<FloatingSupportActionsProps> = ({ visible }) => {
  // Chức năng: Lưu trạng thái đã cuộn xuống vùng giữa trang (`hasScrolled`).
  // Liên quan: Effect tính vị trí cuộn bên dưới.
  // Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
  const [hasScrolled, setHasScrolled] = useState(false);

  // Chức năng: Lắng nghe sự kiện cuộn, thay đổi kích thước (tablet/mobile/desktop) và đổi chiều cao DOM để cập nhật `hasScrolled` chính xác.
  // Liên quan: Phần tử `#top` trong frontend/src/App.tsx và hook prop `visible`.
  // Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
  useEffect(() => {
    // Chức năng: Tính khoảng cách cuộn thực tế từ nhiều nguồn (window, scrollingElement, documentElement, body, `#top`) và so với ngưỡng hiển thị.
    // Liên quan: `DESKTOP_TABLET_SCROLL_THRESHOLD`, phần tử `#top` ở frontend/src/App.tsx.
    // Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
    const computeScrollVisibility = () => {
      const topEl = document.getElementById('top');
      const topOffset = topEl ? Math.max(0, -topEl.getBoundingClientRect().top) : 0;
      const scrollTop = Math.max(
        window.scrollY || 0,
        window.pageYOffset || 0,
        document.scrollingElement?.scrollTop || 0,
        document.documentElement?.scrollTop || 0,
        document.body?.scrollTop || 0,
        topOffset
      );

      const viewportHeight = window.innerHeight || document.documentElement?.clientHeight || 768;
      const scrollHeight = Math.max(
        document.documentElement?.scrollHeight || 0,
        document.body?.scrollHeight || 0,
        topEl?.scrollHeight || 0
      );
      const maxScroll = Math.max(0, scrollHeight - viewportHeight);
      const threshold =
        maxScroll > 0
          ? Math.min(DESKTOP_TABLET_SCROLL_THRESHOLD, Math.max(200, Math.round(maxScroll * 0.25)))
          : DESKTOP_TABLET_SCROLL_THRESHOLD;

      setHasScrolled(maxScroll > 120 && scrollTop >= threshold);
    };

    computeScrollVisibility();

    // Chức năng: Đăng ký các bộ lắng nghe cuộn và đổi kích thước khung nhìn trên window, document, visualViewport và ResizeObserver.
    // Liên quan: Hàm `computeScrollVisibility` ở trên và các breakpoint responsive trong frontend/src/index.css.
    // Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
    window.addEventListener('scroll', computeScrollVisibility, { passive: true });
    document.addEventListener('scroll', computeScrollVisibility, { passive: true, capture: true });
    window.addEventListener('resize', computeScrollVisibility, { passive: true });
    window.addEventListener('orientationchange', computeScrollVisibility, { passive: true });
    window.visualViewport?.addEventListener('scroll', computeScrollVisibility, { passive: true });
    window.visualViewport?.addEventListener('resize', computeScrollVisibility, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      resizeObserver = new ResizeObserver(computeScrollVisibility);
      resizeObserver.observe(document.body);
    }

    // Chức năng: Gỡ bỏ toàn bộ listener và observer khi component unmount hoặc prop `visible` đổi.
    // Liên quan: Effect theo dõi cuộn ở trên.
    // Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
    return () => {
      window.removeEventListener('scroll', computeScrollVisibility);
      document.removeEventListener('scroll', computeScrollVisibility, { capture: true });
      window.removeEventListener('resize', computeScrollVisibility);
      window.removeEventListener('orientationchange', computeScrollVisibility);
      window.visualViewport?.removeEventListener('scroll', computeScrollVisibility);
      window.visualViewport?.removeEventListener('resize', computeScrollVisibility);
      resizeObserver?.disconnect();
    };
  }, [visible]);

  // Chức năng: Không render ra DOM khi đang ở đầu trang, khi modal/drawer mở hoặc khi chạy SSR không có `document`.
  // Liên quan: frontend/src/App.tsx (prop `visible`) và `hasScrolled`.
  // Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
  if (!visible || !hasScrolled || typeof document === 'undefined') return null;

  // Chức năng: Cuộn mượt về đầu trang trên window, documentElement và body (tôn trọng thiết lập giảm chuyển động của hệ điều hành).
  // Liên quan: Nút "Lên đầu" bên dưới và frontend/src/index.css (`prefers-reduced-motion`).
  // Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
  const scrollToTop = () => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';
    window.scrollTo({ top: 0, behavior });
    document.documentElement?.scrollTo?.({ top: 0, behavior });
    document.body?.scrollTo?.({ top: 0, behavior });
  };

  // Chức năng: Portal cụm nút nổi trực tiếp vào `document.body` với vị trí fixed góc phải dưới, z-index 45 (trên Header z-40 và dưới Modal z-50).
  // Liên quan: frontend/src/components/layout/MobileQuickActions.tsx (bottom-[74px] trên mobile, md:bottom-5 trên tablet/desktop).
  // Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx
  return createPortal(
    <div
      style={{ position: 'fixed', right: '12px', zIndex: 45 }}
      className="bottom-[58px] md:bottom-5"
    >
      {/* Chức năng: Nút màu đen "Lên đầu" giúp cuộn nhanh về đầu trang. */}
      {/* Liên quan: Hàm `scrollToTop` ở trên. */}
      {/* Vị trí: frontend/src/components/layout/FloatingSupportActions.tsx */}
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Cuộn lên đầu trang"
        className="inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full bg-black text-xs font-bold text-white shadow-lg transition-colors hover:bg-[#27272A] sm:h-11 sm:w-auto sm:rounded-2xl sm:px-4 sm:text-sm"
      >
        <span className="hidden sm:inline">Lên đầu</span>
        <ChevronsUp className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
      </button>

    </div>,
    document.body
  );
};
