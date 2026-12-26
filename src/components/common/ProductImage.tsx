/**
 * @file frontend/src/components/common/ProductImage.tsx
 * Chức năng: Hiển thị hình ảnh sản phẩm an toàn (ưu tiên ảnh chụp thực tế, tự động dự phòng sang bản vẽ vector kỹ thuật SVG theo chủng loại máy).
 * Liên quan: ProductCard.tsx, ProductDetailModal.tsx, ProductShowcaseSections.tsx, FeaturedCategoryGrid.tsx, Header.tsx.
 * Vị trí: frontend/src/components/common/ProductImage.tsx
 */

import React, { useState } from 'react';
import { resolveCutoutImageUrl } from '../../data/imageAssets';
import { VisualKind } from '../../types/store';

/**
 * Chức năng: Khai báo props truyền vào component ProductImage, bao gồm tùy chọn `surface` để hỗ trợ nền trắng cho icon thumbnail tròn.
 * Liên quan: `ProductImage` và `TechnicalSchematicSVG` bên dưới; `ProductShowcaseSections.tsx`.
 * Vị trí: frontend/src/components/common/ProductImage.tsx
 */
interface ProductImageProps {
  src?: string;
  alt: string;
  visualKind: VisualKind;
  brand?: string;
  accentColor?: string;
  objectPosition?: string;
  imageScale?: number;
  compact?: boolean;
  surface?: 'default' | 'white' | 'transparent';
  loading?: 'lazy' | 'eager';
  className?: string;
}

/**
 * Chức năng: Vẽ minh họa vector kỹ thuật tối giản cho từng dòng thiết bị công nghiệp khi chưa có ảnh chụp hoặc dùng làm icon đại diện.
 * Liên quan: `ProductImage` bên dưới và `VisualKind` trong frontend/src/types/store.ts.
 * Vị trí: frontend/src/components/common/ProductImage.tsx
 */
function TechnicalSchematicSVG({
  kind,
  brand,
  accentColor = '#DC2626',
  compact = false,
  surface = 'default',
}: {
  kind: VisualKind;
  brand?: string;
  accentColor?: string;
  compact?: boolean;
  surface?: 'default' | 'white' | 'transparent';
}) {
  const isCleanSurface = surface === 'white' || surface === 'transparent';
  const svgBg =
    surface === 'transparent' ? 'bg-transparent' : surface === 'white' ? 'bg-white' : 'bg-[#F4F4F5]';
  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center ${svgBg} ${
        compact ? 'p-0' : 'p-4'
      } select-none`}
    >
      {/* Chức năng: Lưới chấm kỹ thuật làm nền studio (ẩn đi khi dùng nền trắng/trong suốt tối giản). */}
      {/* Liên quan: `surface` trong `TechnicalSchematicSVG`. */}
      {/* Vị trí: frontend/src/components/common/ProductImage.tsx */}
      {!isCleanSurface && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            backgroundImage: 'radial-gradient(#D4D4D8 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
      )}
      <svg
        viewBox="0 0 180 120"
        className={`relative z-10 text-[#171717] ${
          compact ? 'h-10 w-12 sm:h-12 sm:w-14' : 'h-28 w-40 sm:h-32 sm:w-44'
        }`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {kind === 'drill' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="44" y="26" width="76" height="28" rx="6" fill="#FFFFFF" />
            <path d="M120 33h18v14h-18" fill="#D4D4D8" />
            <path d="M138 38h24l-3 4h-21" fill="#52525B" />
            <rect x="52" y="32" width="32" height="14" rx="2" fill={accentColor} stroke="none" />
            <path d="M72 54l-8 38h20l8-38" fill="#FFFFFF" />
            <rect x="52" y="92" width="46" height="14" rx="3" fill="#0A0A0A" />
          </g>
        )}

        {kind === 'impact-wrench' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Máy siết bu lông đầu vuông 1/2" */}
            <rect x="46" y="24" width="68" height="32" rx="7" fill="#FFFFFF" />
            <rect x="114" y="28" width="24" height="24" rx="4" fill="#D4D4D8" />
            <rect x="138" y="34" width="16" height="12" rx="2" fill="#0A0A0A" />
            <rect x="54" y="31" width="40" height="16" rx="2" fill={accentColor} stroke="none" />
            <path d="M70 56l-6 36h22l6-36" fill="#FFFFFF" />
            <rect x="48" y="92" width="52" height="14" rx="3" fill="#0A0A0A" />
          </g>
        )}

        {kind === 'grinder' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="58" y="42" width="84" height="22" rx="6" fill="#FFFFFF" />
            <rect x="74" y="46" width="40" height="12" rx="2" fill={accentColor} stroke="none" />
            <rect x="34" y="38" width="24" height="26" rx="4" fill="#D4D4D8" />
            <path d="M22 66a24 24 0 0 1 48 0H22Z" fill="#3F3F46" />
            <line x1="16" y1="70" x2="66" y2="70" stroke={accentColor} strokeWidth="3.5" />
          </g>
        )}

        {(kind === 'saw' || kind === 'chop-saw') && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="88" cy="60" r="30" fill="#FFFFFF" />
            <circle cx="88" cy="60" r="9" fill="#D4D4D8" />
            <path d="M54 60a34 34 0 0 1 68 0" fill="#E4E4E7" />
            <rect x="34" y="84" width="112" height="10" rx="2" fill="#0A0A0A" />
            <path d="M76 22h38l12 18H68l8-18Z" fill={accentColor} />
          </g>
        )}

        {kind === 'welder' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="42" y="28" width="96" height="66" rx="6" fill="#FFFFFF" />
            <path d="M62 28v-8h56v8" />
            <rect x="54" y="40" width="38" height="20" rx="2" fill="#0A0A0A" />
            <text x="61" y="54" fill="#EF4444" fontSize="11" stroke="none">
              200A
            </text>
            <circle cx="114" cy="50" r="9" fill={accentColor} stroke="none" />
            <circle cx="66" cy="78" r="5" fill="#D4D4D8" />
            <circle cx="90" cy="78" r="5" fill={accentColor} />
          </g>
        )}

        {kind === 'welding-accessory' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Mặt nạ hàn + Kìm hàn */}
            <rect x="44" y="22" width="58" height="72" rx="14" fill="#171717" />
            <rect x="54" y="38" width="38" height="18" rx="3" fill={accentColor} />
            <path d="M112 78l24-34 10 8-22 34-12-8Z" fill="#FFFFFF" />
            <path d="M136 44l14-14" stroke={accentColor} strokeWidth="3.5" />
          </g>
        )}

        {kind === 'vacuum' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Máy hút bụi công nghiệp */}
            <rect x="58" y="34" width="64" height="58" rx="8" fill="#FFFFFF" />
            <rect x="58" y="34" width="64" height="16" rx="6" fill={accentColor} />
            <path d="M74 34v-8h32v8" />
            <path d="M122 60c18 0 22 24 22 36" />
            <circle cx="66" cy="96" r="6" fill="#0A0A0A" />
            <circle cx="114" cy="96" r="6" fill="#0A0A0A" />
          </g>
        )}

        {kind === 'demolition' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Máy đục bê tông công suất lớn */}
            <rect x="34" y="36" width="84" height="34" rx="6" fill="#FFFFFF" />
            <rect x="44" y="42" width="34" height="14" rx="2" fill={accentColor} stroke="none" />
            <rect x="118" y="44" width="18" height="18" rx="3" fill="#D4D4D8" />
            <path d="M136 50h28l-6 6h-22" fill="#0A0A0A" />
            <path d="M46 70v22h16V70" fill="#FFFFFF" />
            <path d="M90 70v18h14V70" fill="#D4D4D8" />
          </g>
        )}

        {kind === 'garden' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Máy tỉa cành / cắt cỏ dùng pin */}
            <rect x="36" y="54" width="52" height="22" rx="6" fill="#FFFFFF" />
            <rect x="44" y="58" width="24" height="10" rx="2" fill={accentColor} stroke="none" />
            <path d="M88 64h62l-8-8M88 64l62 8" stroke="#0A0A0A" strokeWidth="3" />
            <rect x="38" y="76" width="28" height="14" rx="3" fill="#0A0A0A" />
          </g>
        )}

        {kind === 'compressor' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="34" y="56" width="112" height="40" rx="20" fill="#FFFFFF" />
            <rect x="60" y="30" width="60" height="24" rx="4" fill={accentColor} />
            <circle cx="48" cy="96" r="8" fill="#0A0A0A" />
            <circle cx="132" cy="96" r="8" fill="#0A0A0A" />
            <circle cx="130" cy="40" r="8" fill="#FFFFFF" />
            <path d="M130 40l4-4" stroke={accentColor} strokeWidth="2" />
          </g>
        )}

        {kind === 'ladder' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M52 104L86 18h8l34 86" />
            <line x1="80" y1="36" x2="100" y2="36" />
            <line x1="74" y1="52" x2="106" y2="52" />
            <line x1="68" y1="68" x2="112" y2="68" />
            <line x1="62" y1="84" x2="118" y2="84" />
            <rect x="46" y="100" width="12" height="6" rx="1" fill={accentColor} stroke="none" />
            <rect x="122" y="100" width="12" height="6" rx="1" fill={accentColor} stroke="none" />
          </g>
        )}

        {kind === 'laser' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="64" y="24" width="52" height="72" rx="6" fill="#171717" />
            <rect x="76" y="36" width="28" height="24" rx="2" fill="#FFFFFF" />
            <line x1="20" y1="48" x2="160" y2="48" stroke={accentColor} strokeWidth="2" />
            <line x1="90" y1="14" x2="90" y2="108" stroke={accentColor} strokeWidth="2" />
          </g>
        )}

        {kind === 'battery' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="34" y="50" width="52" height="44" rx="5" fill="#0A0A0A" />
            <rect x="44" y="38" width="32" height="12" rx="2" fill="#D4D4D8" />
            <rect x="98" y="42" width="50" height="52" rx="5" fill="#FFFFFF" />
            <path d="M126 54l-8 14h8l-4 12 12-16h-8l4-10Z" fill={accentColor} stroke="none" />
          </g>
        )}

        {kind === 'generator' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="38" y="30" width="104" height="62" rx="10" fill="#FFFFFF" />
            <path d="M70 30v-8h40v8" />
            <rect x="50" y="42" width="38" height="36" rx="4" fill="#0A0A0A" />
            <circle cx="116" cy="54" r="10" fill={accentColor} stroke="none" />
            <rect x="102" y="72" width="28" height="8" rx="2" fill="#D4D4D8" />
          </g>
        )}

        {kind === 'safety' && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M46 62c0-22 18-36 44-36s44 14 44 36H46Z" fill={accentColor} />
            <rect x="38" y="62" width="104" height="8" rx="4" fill="#0A0A0A" />
            <path d="M54 78h72v12c0 6-12 10-22 10-8 0-14-4-14-4s-6 4-14 4c-10 0-22-4-22-10V78Z" fill="#FFFFFF" />
          </g>
        )}

        {(kind === 'washer' || kind === 'handtools' || kind === 'brand') && (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="42" y="26" width="96" height="68" rx="6" fill="#FFFFFF" />
            <line x1="60" y1="48" x2="120" y2="48" />
            <line x1="60" y1="64" x2="120" y2="64" />
            <circle cx="90" cy="48" r="7" fill={accentColor} stroke="none" />
          </g>
        )}
      </svg>
      {brand && (
        <span className="relative z-10 mt-1 font-mono text-[11px] font-medium tracking-wide text-[#52525B]">
          {brand} · GPA Tools
        </span>
      )}
    </div>
  );
}

/**
 * Chức năng: Render thẻ ảnh sản phẩm kèm fallback tự động sang `TechnicalSchematicSVG` khi không có `src` hoặc ảnh lỗi.
 * Liên quan: `TechnicalSchematicSVG` ở trên và các card/list sản phẩm trong toàn storefront.
 * Vị trí: frontend/src/components/common/ProductImage.tsx
 */
export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  visualKind,
  brand,
  accentColor,
  objectPosition,
  imageScale,
  compact = false,
  surface = 'default',
  loading = 'lazy',
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);
  const resolvedSrc = surface === 'transparent' ? resolveCutoutImageUrl(src) : src;
  const isTransparentPng = Boolean(
    resolvedSrc && /\.png(\?|#|$)/i.test(resolvedSrc)
  );
  const bgClass =
    surface === 'transparent' ? 'bg-transparent' : surface === 'white' ? 'bg-white' : 'bg-[#F1F5F9]';

  if (!resolvedSrc || hasError) {
    return (
      <div className={`overflow-hidden ${bgClass} ${className}`}>
        <div className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.05]">
          <TechnicalSchematicSVG
            kind={visualKind}
            brand={brand}
            accentColor={accentColor}
            compact={compact}
            surface={surface}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden ${bgClass} ${className}`}>
      <img
        src={resolvedSrc}
        alt={alt}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        style={{
          objectPosition,
          transform: imageScale ? `scale(${imageScale})` : undefined,
        }}
        onError={() => setHasError(true)}
        className={`h-full w-full object-center transition-transform duration-300 ease-out group-hover:scale-[1.07] ${
          surface === 'white'
            ? 'object-contain'
            : surface === 'transparent'
              ? isTransparentPng
                ? 'object-contain'
                : 'object-contain mix-blend-multiply'
              : 'object-cover'
        }`}
      />
    </div>
  );
};
