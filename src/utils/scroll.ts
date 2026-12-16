/**
 * @file frontend/src/utils/scroll.ts
 * Chức năng: Tiện ích cuộn trang mượt mà (smooth scrolling) có tự động bù trừ chiều cao thanh Header cố định để mục tiêu không bị che khuất.
 * Liên quan: frontend/src/App.tsx, frontend/src/components/catalog/HeroShowcase.tsx, frontend/src/components/layout/Header.tsx.
 * Vị trí: frontend/src/utils/scroll.ts
 */

/**
 * Chức năng: Cuộn mượt đến phần tử theo `elementId` với khoảng đệm an toàn dưới Header sticky và tôn trọng `prefers-reduced-motion`.
 * Liên quan: `scrollToCatalog` và `handleNavigateSection` trong frontend/src/App.tsx; thẻ `<header>` trong frontend/src/components/layout/Header.tsx.
 * Vị trí: frontend/src/utils/scroll.ts
 */
export function smoothScrollToElement(elementId: string, extraOffsetPx = 16): void {
  window.setTimeout(() => {
    window.requestAnimationFrame(() => {
      // Chức năng: Tìm phần tử đích theo ID để tính tọa độ cuộn.
      // Liên quan: Các section có `id` như `lien-he` trong frontend/src/App.tsx.
      // Vị trí: frontend/src/utils/scroll.ts
      const target = document.getElementById(elementId);
      if (!target) return;

      // Chức năng: Đo chiều cao thanh `<header>` thực tế để trừ phần bị che phủ phía trên.
      // Liên quan: frontend/src/components/layout/Header.tsx.
      // Vị trí: frontend/src/utils/scroll.ts
      const stickyHeader = document.querySelector('header');
      const headerHeight = stickyHeader
        ? stickyHeader.getBoundingClientRect().height
        : 112;

      const targetTop =
        target.getBoundingClientRect().top + window.scrollY - headerHeight - extraOffsetPx;

      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      // Chức năng: Thực thi lệnh cuộn cửa sổ trình duyệt tới vị trí đã bù trừ.
      // Liên quan: `frontend/src/index.css` (`scroll-behavior: smooth`).
      // Vị trí: frontend/src/utils/scroll.ts
      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    });
  }, 50);
}
