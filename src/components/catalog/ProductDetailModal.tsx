/**
 * @file src/components/catalog/ProductDetailModal.tsx
 * @description Trang chi tiết sản phẩm (Product Detail Page - PDP):
 * - Cột trái: Ảnh chụp / Bản vẽ kỹ thuật + 3 thông số cốt lõi
 * - Cột phải: Tên máy, giá bán, bộ chọn cấu hình (Thân máy / Bộ kèm Pin Sạc),
 *   chọn số lượng và nút Thêm vào giỏ / Mua ngay
 * - Phần dưới: Bảng thông số kỹ thuật chuẩn xác
 * [FE-18] Purpose: Displays product details, variants, specifications, images, and purchase actions.
 * Related: App.tsx, data/products.ts, ProductImage.tsx, types/store.ts.
*/

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  MessageCircle,
  Minus,
  Pause,
  Play,
  Plus,
  Send,
  ShieldCheck,
  ShoppingCart,
  Star,
  Video,
} from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import { TIKTOK_REVIEWS } from '../../data/storeShowcase';
import { Product, ProductVariant } from '../../types/store';
import { calcDiscountPercent, formatVND, getPowerSourceLabel } from '../../utils/formatters';
import { BrandLogoMark } from '../common/BrandThumb';
import { ProductImage } from '../common/ProductImage';
import { SplitPrice } from '../common/SplitPrice';

/**
 * [FE-18-S01] Purpose: Defines the props contract for product detail modal.
 * Related: App.tsx, data/products.ts, ProductImage.tsx, types/store.ts.
 * File: src/components/catalog/ProductDetailModal.tsx.
 */
interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onSelectBrand?: (brand: string) => void;
  onSelectCategory?: (categoryId: string, subCategory?: string) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onBuyNow: (product: Product, variant: ProductVariant, quantity: number) => void;
}

/**
 * [FE-18-S02] Purpose: Renders the product detail modal interface and connects its props to storefront behavior.
 * Related: App.tsx, data/products.ts, ProductImage.tsx, types/store.ts.
 * File: src/components/catalog/ProductDetailModal.tsx.
 */
export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onSelectProduct,
  onSelectBrand,
  onSelectCategory,
  onAddToCart,
  onBuyNow,
}) => {
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    () => product?.variants[0] ?? null
  );
  const [quantity, setQuantity] = useState(1);
  const [activeInfoTab, setActiveInfoTab] = useState<'specs' | 'product'>('specs');
  const [showFullProductInfo, setShowFullProductInfo] = useState(false);
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(1);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [videoHighlightStep, setVideoHighlightStep] = useState(0);
  const [questionText, setQuestionText] = useState('');
  const [submittedQuestions, setSubmittedQuestions] = useState<string[]>([]);
  const [questionError, setQuestionError] = useState('');
  const [addedSimilarIds, setAddedSimilarIds] = useState<Record<string, boolean>>({});
  const [addedMain, setAddedMain] = useState(false);
  const [addedBottom, setAddedBottom] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);
  const {
    products: liveProducts,
    videoReviews: liveVideoReviews,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();
  const galleryRailRef = useRef<HTMLDivElement>(null);
  const touchStartXRef = useRef<number | null>(null);
  const similarFeedbackTimersRef = useRef<Record<string, number>>({});

  useLayoutEffect(() => {
    if (!product) return;
    setSelectedVariant(product.variants[0]);
    setQuantity(1);
    setActiveInfoTab('specs');
    setShowFullProductInfo(false);
    setActiveGalleryIndex(1);
    setIsVideoPlaying(false);
    setVideoHighlightStep(0);
    setQuestionText('');
    setSubmittedQuestions([]);
    setQuestionError('');
    setAddedSimilarIds({});
    setAddedMain(false);
    setAddedBottom(false);
    setBuyingNow(false);

    const resetScroll = () => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    };

    resetScroll();
    const rafId = window.requestAnimationFrame(resetScroll);
    const timerId = window.setTimeout(resetScroll, 40);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [product]);

  useEffect(() => {
    const timers = similarFeedbackTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  // Đóng bằng phím Esc
  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  useEffect(() => {
    if (activeGalleryIndex !== 0 || !isVideoPlaying) return;
    const timer = window.setInterval(() => {
      setVideoHighlightStep((step) => (step + 1) % 3);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [activeGalleryIndex, isVideoPlaying]);

  const similarProducts = useMemo(() => {
    if (!product) return [];
    const productCatIds = new Set([product.categoryId, ...(product.categoryIds ?? [])].filter(Boolean));
    const candidates = liveProducts.filter((item) => item.id !== product.id);
    const score = (item: Product) => {
      const itemCatIds = [item.categoryId, ...(item.categoryIds ?? [])].filter(Boolean);
      const sharedCategories = itemCatIds.filter((id) => productCatIds.has(id)).length;
      return (
        sharedCategories * 3 +
        Number(Boolean(product.featuredGroup && item.featuredGroup === product.featuredGroup)) * 2 +
        Number(item.brand === product.brand)
      );
    };
    return candidates.sort((left, right) => score(right) - score(left)).slice(0, 4);
  }, [liveProducts, product]);

  const matchedReview = useMemo(() => {
    if (!product) return undefined;
    if (liveCatalogLoaded && liveVideoReviews.length > 0) {
      const liveMatch = liveVideoReviews.find((item) => item.productId === product.id);
      if (liveMatch) {
        return {
          id: liveMatch.id,
          title: liveMatch.title,
          reviewer: liveMatch.reviewer,
          duration: liveMatch.duration,
          viewsLabel: liveMatch.viewsLabel,
          likesLabel: liveMatch.likesLabel,
          productId: liveMatch.productId || product.id,
          visualKind: product.visualKind,
          accentColor: '#DC2626',
          thumbnailUrl: liveMatch.thumbnailUrl,
          highlights: liveMatch.highlights,
        };
      }
    }
    return (
      TIKTOK_REVIEWS.find((item) => item.productId === product.id) ??
      TIKTOK_REVIEWS.find((item) => item.visualKind === product.visualKind)
    );
  }, [liveCatalogLoaded, liveVideoReviews, product]);

  const activeVariant =
    selectedVariant && product?.variants.some((v) => v.id === selectedVariant.id)
      ? selectedVariant
      : (product?.variants[0] ?? null);

  if (!product || !activeVariant) return null;

  const discount = calcDiscountPercent(activeVariant.price, activeVariant.originalPrice);
  const galleryCropPositions = [
    { objectPosition: '50% 50%', imageScale: 1 },
    { objectPosition: '28% 35%', imageScale: 1.42 },
    { objectPosition: '72% 45%', imageScale: 1.42 },
  ];
  const imageSources = [product.imageUrl, ...(product.galleryImages ?? [])].filter(
    (src): src is string => Boolean(src),
  );
  const productGalleryImages = Array.from({ length: 3 }, (_, index) => {
    const crop = galleryCropPositions[index];
    return {
      src: imageSources[index] ?? imageSources[0],
      objectPosition: imageSources[index] ? '50% 50%' : crop.objectPosition,
      imageScale: imageSources[index] ? 1 : crop.imageScale,
    };
  });
  const videoHighlights = matchedReview?.highlights ?? [
    `Nguồn lực: ${product.highlights.powerOrVoltage}`,
    `Hiệu năng: ${product.highlights.performance}`,
    product.shortSummary,
  ];
  const activeImageItem =
    productGalleryImages[Math.max(0, activeGalleryIndex - 1)] ?? productGalleryImages[0];

  const handleQuestionSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const question = questionText.trim();
    if (!question) {
      setQuestionError('Vui lòng nhập nội dung câu hỏi.');
      return;
    }
    setSubmittedQuestions((current) => [question, ...current]);
    setQuestionText('');
    setQuestionError('');
  };

  const scrollGallery = (direction: -1 | 1) => {
    setActiveGalleryIndex((current) => {
      const next = Math.min(3, Math.max(0, current + direction));
      if (next !== 0) setIsVideoPlaying(false);
      return next;
    });
    galleryRailRef.current?.scrollBy({ top: direction * 92, behavior: 'smooth' });
  };

  // Thứ tự hiển thị trên mobile: 3 ảnh trước, 1 video cuối
  const mobileGalleryOrder = [1, 2, 3, 0] as const;

  const handleStageTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleStageTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== 'number') return;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 40) return;

    const currentPos = mobileGalleryOrder.indexOf(activeGalleryIndex as (typeof mobileGalleryOrder)[number]);
    const safePos = currentPos === -1 ? 0 : currentPos;
    const nextPos = deltaX < 0 ? Math.min(3, safePos + 1) : Math.max(0, safePos - 1);
    const nextIndex = mobileGalleryOrder[nextPos];
    setActiveGalleryIndex(nextIndex);
    setIsVideoPlaying(nextIndex === 0);
  };

  return (
    <main
      aria-labelledby="pdp-title"
      className="flex-1 bg-white"
    >
      <div className="mx-auto min-h-full w-full max-w-[1360px] bg-white">
        <div className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#E4E4E7] bg-white px-3 py-2.5 sm:gap-4 sm:px-7 sm:py-3.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#52525B] sm:gap-2 sm:text-xs">
            <button
              type="button"
              onClick={onClose}
              aria-label="Quay lại"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#27272A] hover:bg-[#F4F4F5] sm:h-9 sm:w-9"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A0A0A]">
              <BrandLogoMark brand={product.brand} size="xs" />
              <span>
                {product.brands && product.brands.length > 1
                  ? product.brands.join(' · ')
                  : product.brand}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.subCategory}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden font-mono sm:inline">Mã: {activeVariant.sku}</span>
          </div>
        </div>

        <div className="p-3 pb-8 sm:p-7 sm:pb-32">
          {/* Khu vực mua hàng chính (Ảnh lớn + Cột mua hàng) */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Cột trái: Ảnh sản phẩm & video */}
            <div className="space-y-2.5 sm:space-y-4 lg:col-span-7">
              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
                {/* Desktop: thanh thumbnail dọc bên trái */}
                <div className="hidden w-[88px] shrink-0 flex-col items-center gap-1 sm:flex">
                  <button
                    type="button"
                    onClick={() => scrollGallery(-1)}
                    disabled={activeGalleryIndex <= 0}
                    aria-label="Xem mục trước"
                    className="inline-flex h-7 w-full items-center justify-center rounded-md text-[#475569] hover:bg-[#F4F4F5] disabled:opacity-35"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <div
                    ref={galleryRailRef}
                    className="flex max-h-[450px] w-full flex-col gap-2 overflow-y-auto no-scrollbar lg:max-h-[460px]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveGalleryIndex(0);
                        setIsVideoPlaying(true);
                      }}
                      aria-label="Xem video sản phẩm"
                      aria-pressed={activeGalleryIndex === 0}
                      className={`relative aspect-square w-full shrink-0 overflow-hidden rounded-md border bg-[#0A0A0A] ${
                        activeGalleryIndex === 0
                          ? 'border-[#DC2626] ring-1 ring-[#DC2626]'
                          : 'border-[#E4E4E7] hover:border-[#94A3B8]'
                      }`}
                    >
                      <ProductImage
                        src={product.imageUrl}
                        alt={`${product.name} - Video`}
                        visualKind={product.visualKind}
                        brand={product.brand}
                        compact
                        className="h-full w-full opacity-55"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-black/35 text-white"
                      >
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DC2626] shadow-sm sm:h-7 sm:w-7">
                          <Play className="ml-0.5 h-3 w-3 fill-white text-white" />
                        </span>
                        <span className="text-[9px] font-bold tracking-wide uppercase sm:text-[10px]">
                          Video
                        </span>
                      </span>
                    </button>

                    {productGalleryImages.map((image, index) => {
                      const slotIndex = index + 1;
                      return (
                        <button
                          key={`${image.src ?? product.id}-${slotIndex}`}
                          type="button"
                          onClick={() => {
                            setActiveGalleryIndex(slotIndex);
                            setIsVideoPlaying(false);
                          }}
                          aria-label={`Xem ảnh sản phẩm ${index + 1}`}
                          aria-pressed={activeGalleryIndex === slotIndex}
                          className={`aspect-square w-full shrink-0 overflow-hidden rounded-md border bg-white ${
                            activeGalleryIndex === slotIndex
                              ? 'border-[#DC2626] ring-1 ring-[#DC2626]'
                              : 'border-[#E4E4E7] hover:border-[#94A3B8]'
                          }`}
                        >
                          <ProductImage
                            src={image.src}
                            alt={`${product.name} - ảnh ${index + 1}`}
                            visualKind={product.visualKind}
                            brand={product.brand}
                            objectPosition={image.objectPosition}
                            imageScale={image.imageScale}
                            compact
                            className="h-full w-full"
                          />
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollGallery(1)}
                    disabled={activeGalleryIndex >= 3}
                    aria-label="Xem mục tiếp theo"
                    className="inline-flex h-7 w-full items-center justify-center rounded-md text-[#475569] hover:bg-[#F4F4F5] disabled:opacity-35"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>

                {/* Mobile: hàng 4 ô bên dưới ảnh chính (3 ảnh + 1 video) */}
                <div
                  role="tablist"
                  aria-label="Thư viện ảnh và video sản phẩm"
                  className="grid grid-cols-4 gap-2 sm:hidden"
                >
                  {productGalleryImages.map((image, index) => {
                    const slotIndex = index + 1;
                    const active = activeGalleryIndex === slotIndex;
                    return (
                      <button
                        key={`mobile-${image.src ?? product.id}-${slotIndex}`}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setActiveGalleryIndex(slotIndex);
                          setIsVideoPlaying(false);
                        }}
                        aria-label={`Xem ảnh sản phẩm ${index + 1}`}
                        className={`aspect-square w-full overflow-hidden rounded-lg border transition-all ${
                          active
                            ? 'border-[#DC2626] bg-white opacity-100 ring-1 ring-[#DC2626]'
                            : 'border-[#E4E4E7] bg-[#F4F4F5] opacity-55 hover:opacity-90'
                        }`}
                      >
                        <ProductImage
                          src={image.src}
                          alt={`${product.name} - ảnh ${index + 1}`}
                          visualKind={product.visualKind}
                          brand={product.brand}
                          objectPosition={image.objectPosition}
                          imageScale={image.imageScale}
                          compact
                          className="h-full w-full"
                        />
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeGalleryIndex === 0}
                    onClick={() => {
                      setActiveGalleryIndex(0);
                      setIsVideoPlaying(true);
                    }}
                    aria-label="Xem video sản phẩm"
                    className={`relative aspect-square w-full overflow-hidden rounded-lg border transition-all ${
                      activeGalleryIndex === 0
                        ? 'border-[#DC2626] bg-[#0A0A0A] opacity-100 ring-1 ring-[#DC2626]'
                        : 'border-[#E4E4E7] bg-[#18181B] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ProductImage
                      src={product.imageUrl}
                      alt={`${product.name} - Video`}
                      visualKind={product.visualKind}
                      brand={product.brand}
                      compact
                      className="h-full w-full opacity-55"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-black/35 text-white"
                    >
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#DC2626] shadow-sm">
                        <Play className="ml-0.5 h-3.5 w-3.5 fill-white text-white" />
                      </span>
                      <span className="text-[9px] font-bold tracking-wide uppercase">
                        Video
                      </span>
                    </span>
                  </button>
                </div>

                {/* Khung ảnh / video chính */}
                <div
                  onTouchStart={handleStageTouchStart}
                  onTouchEnd={handleStageTouchEnd}
                  className="relative aspect-square w-full min-w-0 flex-1 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white sm:aspect-auto sm:h-[460px] lg:h-[520px]"
                >
                  {activeGalleryIndex === 0 ? (
                    product.videoUrl ? (
                      <video
                        src={product.videoUrl}
                        controls
                        autoPlay
                        playsInline
                        poster={product.imageUrl}
                        className="h-full w-full bg-black object-contain"
                      />
                    ) : (
                      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0A0A0A] p-4 text-white sm:p-5">
                        <div
                          className={`absolute inset-0 transition-transform duration-700 ${
                            isVideoPlaying ? 'scale-105 opacity-75' : 'scale-100 opacity-65'
                          }`}
                        >
                          <ProductImage
                            src={product.imageUrl}
                            alt={`${product.name} video review`}
                            visualKind={product.visualKind}
                            brand={product.brand}
                            className="h-full w-full"
                          />
                        </div>
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/65"
                        />

                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                            <Video className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Video thực tế</span>
                          </span>
                          <span className="rounded bg-black/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-white/90">
                            {matchedReview?.reviewer ?? '@gpatools.review'} · {matchedReview?.duration ?? '00:58'}
                          </span>
                        </div>

                        <div className="relative z-10 flex flex-col items-center justify-center gap-2 text-center">
                          <button
                            type="button"
                            onClick={() => setIsVideoPlaying((playing) => !playing)}
                            aria-label={isVideoPlaying ? 'Tạm dừng video' : 'Phát video'}
                            className="flex h-14 w-14 items-center justify-center rounded-full bg-[#DC2626] text-white shadow-xl ring-4 ring-white/25 transition-transform hover:scale-105 cursor-pointer"
                          >
                            {isVideoPlaying ? (
                              <Pause className="h-6 w-6 fill-white" />
                            ) : (
                              <Play className="ml-0.5 h-6 w-6 fill-white" />
                            )}
                          </button>
                          <span className="text-xs font-medium text-white/85">
                            {isVideoPlaying ? 'Đang phát điểm nổi bật sản phẩm' : 'Nhấn để phát video giới thiệu'}
                          </span>
                        </div>

                        <div className="relative z-10 space-y-2">
                          <div className="rounded-lg border border-white/15 bg-black/60 px-3 py-2 backdrop-blur-xs">
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#FCA5A5]">
                              {matchedReview?.title ?? product.name}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-xs text-white/90">
                              {videoHighlights[videoHighlightStep % videoHighlights.length]}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex flex-1 gap-1.5">
                              {[0, 1, 2].map((stepIndex) => (
                                <button
                                  key={stepIndex}
                                  type="button"
                                  onClick={() => setVideoHighlightStep(stepIndex)}
                                  aria-label={`Mục nổi bật ${stepIndex + 1}`}
                                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                                    videoHighlightStep === stepIndex ? 'bg-[#DC2626]' : 'bg-white/30'
                                  }`}
                                />
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveGalleryIndex(1);
                                setIsVideoPlaying(false);
                              }}
                              className="shrink-0 rounded-md border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
                            >
                              Xem ảnh sản phẩm
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  ) : (
                    <ProductImage
                      src={activeImageItem?.src}
                      alt={product.name}
                      visualKind={product.visualKind}
                      brand={product.brand}
                      objectPosition={activeImageItem?.objectPosition}
                      imageScale={activeImageItem?.imageScale}
                      className="h-full w-full"
                    />
                  )}

                  {/* Mobile: chấm chỉ báo trượt dưới giữa ảnh chính */}
                  {activeGalleryIndex !== 0 && (
                    <div
                      aria-label="Chỉ báo ảnh sản phẩm"
                      className="pointer-events-auto absolute bottom-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 sm:hidden"
                    >
                      {mobileGalleryOrder.map((slotIndex) => {
                        const isActive = activeGalleryIndex === slotIndex;
                        return (
                          <button
                            key={`dot-${slotIndex}`}
                            type="button"
                            onClick={() => {
                              setActiveGalleryIndex(slotIndex);
                              setIsVideoPlaying(slotIndex === 0);
                            }}
                            aria-label={slotIndex === 0 ? 'Chuyển sang video' : `Chuyển sang ảnh ${slotIndex}`}
                            className={`h-1.5 rounded-full transition-all ${
                              isActive
                                ? 'w-4 bg-[#DC2626]'
                                : 'w-1.5 bg-[#CBD5E1]'
                            }`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

            </div>

            {/* Cột phải: Khối chọn biến thể, giá bán và nút đặt mua */}
            <div className="space-y-4 sm:space-y-5 lg:col-span-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#52525B] sm:gap-3 sm:text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0A0A0A]">
                    <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B] sm:h-4 sm:w-4" aria-hidden="true" />
                    {product.rating.toFixed(1)} ({product.reviewCount} đánh giá)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{getPowerSourceLabel(product.powerSource)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{product.origin}</span>
                </div>

                <h1 id="pdp-title" className="mt-1.5 text-lg font-bold leading-snug text-[#0A0A0A] sm:mt-2 sm:text-2xl">
                  {product.name}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#52525B]">
                  <span>
                    Thương hiệu:{' '}
                    {(product.brands && product.brands.length > 0
                      ? product.brands
                      : [product.brand]
                    ).map((bName, idx) => (
                      <React.Fragment key={bName}>
                        {idx > 0 && ', '}
                        {onSelectBrand ? (
                          <button
                            type="button"
                            onClick={() => onSelectBrand(bName)}
                            className="font-semibold text-[#0A0A0A] hover:text-[#DC2626] underline-offset-2 hover:underline cursor-pointer"
                          >
                            {bName}
                          </button>
                        ) : (
                          <strong className="text-[#0A0A0A]">{bName}</strong>
                        )}
                      </React.Fragment>
                    ))}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Mã SKU: <strong className="font-mono text-[#0A0A0A]">{activeVariant.sku}</strong>
                  </span>
                </div>
              </div>

              {/* Khối giá tiền rõ nét */}
              {(() => {
                const effectiveInStock = product.inStock && activeVariant.inStock;
                return (
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-3">
                      <SplitPrice
                        amount={activeVariant.price}
                        size="pdp"
                        className="text-[#D70018]"
                      />
                      {activeVariant.originalPrice &&
                        activeVariant.originalPrice > activeVariant.price && (
                          <>
                            <span className="font-mono text-xs text-[#52525B] line-through tabular-nums sm:text-sm">
                              {formatVND(activeVariant.originalPrice)}
                            </span>
                            {discount && (
                              <span className="text-xs font-semibold text-[#15803D]">
                                Tiết kiệm {discount}%
                              </span>
                            )}
                          </>
                        )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#27272A] sm:gap-4 sm:text-xs">
                      {effectiveInStock ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
                          <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                          Còn hàng sẵn kho
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626]">
                          Tạm hết hàng — Liên hệ 1800-6868 đặt trước
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#0A0A0A] sm:h-4 sm:w-4" aria-hidden="true" />
                        Kiểm tra máy trước khi trả tiền
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Bộ chọn cấu hình sản phẩm (Variant) */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#0A0A0A] sm:text-sm">
                  Chọn cấu hình đóng gói:
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  {product.variants.map((variant) => {
                    const active = variant.id === activeVariant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariant(variant)}
                        className={`flex min-h-[42px] w-full items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer sm:min-h-[48px] sm:gap-3 sm:p-3.5 ${
                          active
                            ? 'border-[#DC2626] bg-[#FEF2F2]'
                            : 'border-[#D4D4D8] bg-white hover:bg-[#FAFAFA]'
                        }`}
                      >
                        <span className="text-xs font-medium text-[#0A0A0A] sm:text-sm">
                          {variant.label}
                        </span>
                        <SplitPrice
                          amount={variant.price}
                          size="xs"
                          className="shrink-0 text-[#DC2626] sm:text-sm"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chọn số lượng & Các nút mua hàng */}
              <div className="space-y-2.5 sm:space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-[#0A0A0A] sm:text-sm">Số lượng:</span>
                  <div className="inline-flex items-center rounded-lg border border-[#D4D4D8] bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Giảm số lượng"
                      className="inline-flex h-9 w-9 items-center justify-center text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer sm:h-11 sm:w-11"
                    >
                      <Minus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                    <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums sm:w-10 sm:text-base">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      aria-label="Tăng số lượng"
                      className="inline-flex h-9 w-9 items-center justify-center text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer sm:h-11 sm:w-11"
                    >
                      <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                  </div>
                </div>

                {(() => {
                  const effectiveInStock = product.inStock && activeVariant.inStock;
                  return (
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      <button
                        type="button"
                        disabled={!effectiveInStock}
                        onClick={() => {
                          setBuyingNow(true);
                          if (similarFeedbackTimersRef.current['__buyNow']) {
                            window.clearTimeout(similarFeedbackTimersRef.current['__buyNow']);
                          }
                          similarFeedbackTimersRef.current['__buyNow'] = window.setTimeout(() => {
                            setBuyingNow(false);
                            onBuyNow(product, activeVariant, quantity);
                          }, 160);
                        }}
                        className={`inline-flex min-h-[42px] items-center justify-center rounded-xl px-3 py-2.5 text-sm font-semibold text-white transition-all duration-150 sm:min-h-[48px] sm:px-5 sm:py-3 sm:text-base ${
                          !effectiveInStock
                            ? 'bg-[#A1A1AA] cursor-not-allowed'
                            : buyingNow
                              ? 'scale-[0.98] bg-[#991B1B] cursor-pointer'
                              : 'bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] active:bg-[#7F1D1D] cursor-pointer'
                        }`}
                      >
                        {effectiveInStock ? 'Mua ngay' : 'Tạm hết hàng'}
                      </button>
                      <button
                        type="button"
                        disabled={!effectiveInStock}
                        onClick={() => {
                          onAddToCart(product, activeVariant, quantity);
                          setAddedMain(true);
                          if (similarFeedbackTimersRef.current['__main']) {
                            window.clearTimeout(similarFeedbackTimersRef.current['__main']);
                          }
                          similarFeedbackTimersRef.current['__main'] = window.setTimeout(() => {
                            setAddedMain(false);
                          }, 2000);
                        }}
                        className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-[0.98] sm:min-h-[48px] sm:gap-2 sm:px-5 sm:py-3 sm:text-base ${
                          !effectiveInStock
                            ? 'border-[#E4E4E7] bg-[#F4F4F5] text-[#71717A] cursor-not-allowed'
                            : addedMain
                              ? 'border-[#16A34A] bg-[#16A34A] text-white shadow-sm cursor-pointer'
                              : 'border-[#DC2626] bg-white text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer'
                        }`}
                      >
                        {addedMain && effectiveInStock ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">Đã thêm vào giỏ</span>
                          </>
                        ) : (
                          <>
                            <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {effectiveInStock ? 'Thêm vào giỏ' : 'Liên hệ 1800-6868'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })()}
              </div>

            </div>
          </div>

          <section className="mt-7 border-t border-[#E2E8F0] pt-5 sm:mt-10 sm:pt-6" aria-labelledby="product-info-title">
            <h3 id="product-info-title" className="mb-3 text-lg font-bold text-[#0F172A] sm:mb-4 sm:text-xl">
              Thông tin chi tiết
            </h3>
            <div role="tablist" aria-label="Thông tin sản phẩm" className="flex border-b border-[#E2E8F0]">
              <button
                type="button"
                role="tab"
                aria-selected={activeInfoTab === 'specs'}
                onClick={() => setActiveInfoTab('specs')}
                className={`border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors sm:px-4 sm:py-3 sm:text-sm ${
                  activeInfoTab === 'specs'
                    ? 'border-[#DC2626] text-[#DC2626]'
                    : 'border-transparent text-[#52525B] hover:text-[#0A0A0A]'
                }`}
              >
                Thông số kỹ thuật
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeInfoTab === 'product'}
                onClick={() => setActiveInfoTab('product')}
                className={`border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors sm:px-4 sm:py-3 sm:text-sm ${
                  activeInfoTab === 'product'
                    ? 'border-[#DC2626] text-[#DC2626]'
                    : 'border-transparent text-[#52525B] hover:text-[#0A0A0A]'
                }`}
              >
                Thông tin sản phẩm
              </button>
            </div>

            {activeInfoTab === 'specs' ? (
              <div role="tabpanel" className="mt-3 overflow-hidden rounded-xl border border-[#E2E8F0] sm:mt-4">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <tbody>
                    {product.specs.map((spec) => (
                      <tr key={spec.label} className="bg-white">
                        <th
                          scope="row"
                          className="w-[40%] border-b border-r border-[#E2E8F0] bg-[#F5F6F8] px-2.5 py-2 font-medium text-[#475569] sm:w-[36%] sm:px-4 sm:py-2.5"
                        >
                          {spec.label}
                        </th>
                        <td className="border-b border-[#E2E8F0] px-2.5 py-2 font-medium text-[#0F172A] tabular-nums sm:px-4 sm:py-2.5">
                          {spec.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div role="tabpanel" className="mt-3 space-y-4 sm:mt-4 sm:space-y-5">
                <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
                    <tbody>
                      {[
                        ['Tên sản phẩm', product.name],
                        [
                          'Thương hiệu',
                          product.brands && product.brands.length > 1
                            ? product.brands.join(', ')
                            : product.brand,
                        ],
                        [
                          'Danh mục',
                          product.subCategories && product.subCategories.length > 1
                            ? Array.from(new Set([product.subCategory, ...product.subCategories])).join(' · ')
                            : product.subCategory,
                        ],
                        ['Mã sản phẩm', activeVariant.sku],
                        ['Nguồn năng lượng', getPowerSourceLabel(product.powerSource)],
                        ['Xuất xứ', product.origin],
                        ['Bảo hành', `${product.warrantyMonths} tháng`],
                        [
                          'Tình trạng',
                          product.inStock && activeVariant.inStock ? 'Còn hàng' : 'Tạm hết hàng',
                        ],
                      ].map(([label, value]) => (
                        <tr key={label}>
                          <th
                            scope="row"
                            className="w-[40%] border-b border-r border-[#E2E8F0] bg-[#F5F6F8] px-2.5 py-2 text-left font-medium text-[#475569] sm:w-[36%] sm:px-4 sm:py-2.5"
                          >
                            {label}
                          </th>
                          <td className="border-b border-[#E2E8F0] px-2.5 py-2 font-medium text-[#0F172A] sm:px-4 sm:py-2.5">
                            {label === 'Danh mục' && onSelectCategory ? (
                              <button
                                type="button"
                                onClick={() => onSelectCategory(product.categoryId, product.subCategory)}
                                className="text-left text-[#0F172A] hover:text-[#DC2626] hover:underline cursor-pointer"
                              >
                                {value}
                              </button>
                            ) : (
                              value
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-3 text-xs leading-6 text-[#3F3F46] sm:text-sm sm:leading-7">
                  <p>{product.shortSummary}</p>
                  {showFullProductInfo && (
                    <>
                      <p>{product.description}</p>
                      <p>
                        <strong className="text-[#18181B]">Phù hợp cho:</strong>{' '}
                        {product.recommendedFor}
                      </p>
                      <ul className="list-disc space-y-1 pl-5">
                        {product.specs.slice(0, 5).map((spec) => (
                          <li key={spec.label}>
                            <strong className="text-[#18181B]">{spec.label}:</strong> {spec.value}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowFullProductInfo((expanded) => !expanded)}
                    aria-expanded={showFullProductInfo}
                    className="font-semibold text-[#DC2626] hover:underline"
                  >
                    {showFullProductInfo ? 'Thu gọn' : 'Xem thêm thông tin'}
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="mt-7 sm:mt-10" aria-labelledby="similar-products-title">
            <div className="mb-3 flex items-end justify-between gap-3 sm:mb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#DC2626] sm:text-xs">
                  Gợi ý cho bạn
                </p>
                <h3 id="similar-products-title" className="mt-0.5 text-base font-bold text-[#0A0A0A] sm:mt-1 sm:text-xl">
                  Sản phẩm tương tự, mua kèm giá sốc
                </h3>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
              {similarProducts.map((item) => {
                const variant = item.variants[0];
                return (
                  <article key={item.id} className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(item)}
                      className="block w-full text-left"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-[#F4F4F5]">
                        <ProductImage
                          src={item.imageUrl}
                          alt={item.name}
                          visualKind={item.visualKind}
                          brand={item.brand}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="p-2.5 sm:p-3">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#71717A] sm:text-[11px]">
                          {item.brand}
                        </span>
                        <h4 className="mt-0.5 line-clamp-2 min-h-8 text-xs font-semibold text-[#18181B] sm:mt-1 sm:min-h-10 sm:text-sm">
                          {item.name}
                        </h4>
                        <div className="mt-1.5 sm:mt-2">
                          <SplitPrice
                            amount={variant.price}
                            size="sm"
                            className="text-[#DC2626]"
                          />
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onAddToCart(item, variant, 1);
                        setAddedSimilarIds((prev) => ({ ...prev, [item.id]: true }));
                        if (similarFeedbackTimersRef.current[item.id]) {
                          window.clearTimeout(similarFeedbackTimersRef.current[item.id]);
                        }
                        similarFeedbackTimersRef.current[item.id] = window.setTimeout(() => {
                          setAddedSimilarIds((prev) => ({ ...prev, [item.id]: false }));
                        }, 1600);
                      }}
                      className={`mx-3 mb-3 inline-flex min-h-9 w-[calc(100%-1.5rem)] items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer ${
                        addedSimilarIds[item.id]
                          ? 'scale-[1.02] border-[#16A34A] bg-[#16A34A] text-white shadow-sm'
                          : 'border-[#D4D4D8] bg-white text-[#DC2626] hover:border-[#DC2626] hover:bg-[#FEF2F2]/60'
                      }`}
                    >
                      {addedSimilarIds[item.id] ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Đã thêm vào giỏ</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Thêm vào giỏ</span>
                        </>
                      )}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="mt-10 rounded-xl border border-[#E4E4E7] p-4 sm:p-6" aria-labelledby="product-questions-title">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626]">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <h3 id="product-questions-title" className="text-xl font-bold text-[#0A0A0A]">
                  Hỏi và đáp về sản phẩm
                </h3>
                <p className="mt-1 text-sm text-[#52525B]">
                  Gửi câu hỏi về {product.name} để được tư vấn.
                </p>
              </div>
            </div>
            <form onSubmit={handleQuestionSubmit} className="mt-5">
              <label htmlFor="product-question" className="mb-2 block text-sm font-semibold text-[#27272A]">
                Nội dung câu hỏi
              </label>
              <textarea
                id="product-question"
                value={questionText}
                onChange={(event) => {
                  setQuestionText(event.target.value);
                  if (questionError) setQuestionError('');
                }}
                maxLength={2000}
                rows={4}
                placeholder="Nhập câu hỏi của bạn (tối đa 2.000 ký tự)"
                className="w-full resize-y rounded-lg border border-[#D4D4D8] p-3 text-sm outline-none focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/15"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#71717A]">{questionText.length}/2000 ký tự</span>
                <button
                  type="submit"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C]"
                >
                  <Send className="h-4 w-4" />
                  Gửi câu hỏi
                </button>
              </div>
              {questionError && <p role="alert" className="mt-2 text-sm text-[#B91C1C]">{questionError}</p>}
              <p className="mt-3 text-xs text-[#71717A]">
                Câu hỏi được hiển thị trong phiên hiện tại; chức năng gửi tới cửa hàng cần kết nối API.
              </p>
            </form>
            {submittedQuestions.length > 0 && (
              <div className="mt-6 border-t border-[#E4E4E7] pt-5">
                <h4 className="mb-3 text-sm font-bold text-[#18181B]">Câu hỏi vừa gửi</h4>
                <ul className="space-y-3">
                  {submittedQuestions.map((question, index) => (
                    <li key={`${index}-${question}`} className="rounded-lg bg-[#F8FAFC] p-3 text-sm text-[#3F3F46]">
                      {question}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 hidden border-t border-[#E4E4E7] bg-white/95 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur sm:block">
        <div className="mx-auto flex max-w-[1360px] flex-row items-center justify-between gap-3 px-7 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#F4F4F5]">
              <ProductImage
                src={product.imageUrl}
                alt=""
                visualKind={product.visualKind}
                brand={product.brand}
                compact
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0">
              <p className="max-w-[360px] truncate text-sm font-semibold text-[#18181B]">
                {product.name}
              </p>
              <div className="mt-0.5">
                <SplitPrice amount={activeVariant.price} size="sm" className="text-[#DC2626]" />
              </div>
            </div>
          </div>
          <div className="ml-auto flex w-auto gap-2">
            <button
              type="button"
              onClick={() => {
                onAddToCart(product, activeVariant, quantity);
                setAddedBottom(true);
                if (similarFeedbackTimersRef.current['__bottom']) {
                  window.clearTimeout(similarFeedbackTimersRef.current['__bottom']);
                }
                similarFeedbackTimersRef.current['__bottom'] = window.setTimeout(() => {
                  setAddedBottom(false);
                }, 2000);
              }}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-5 text-sm font-semibold transition-all duration-200 active:scale-95 cursor-pointer ${
                addedBottom
                  ? 'border-[#16A34A] bg-[#16A34A] text-white shadow-sm'
                  : 'border-[#DC2626] bg-white text-[#DC2626] hover:bg-[#FEF2F2]'
              }`}
            >
              {addedBottom ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Đã thêm vào giỏ</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Thêm vào giỏ</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setBuyingNow(true);
                if (similarFeedbackTimersRef.current['__buyNow']) {
                  window.clearTimeout(similarFeedbackTimersRef.current['__buyNow']);
                }
                similarFeedbackTimersRef.current['__buyNow'] = window.setTimeout(() => {
                  setBuyingNow(false);
                  onBuyNow(product, activeVariant, quantity);
                }, 160);
              }}
              className={`inline-flex min-h-11 items-center justify-center rounded-lg px-6 text-sm font-semibold text-white transition-all duration-150 cursor-pointer ${
                buyingNow
                  ? 'scale-[0.98] bg-[#991B1B]'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] active:bg-[#7F1D1D]'
              }`}
            >
              Mua ngay
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
