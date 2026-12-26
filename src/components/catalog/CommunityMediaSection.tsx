/**
 * @file src/components/catalog/CommunityMediaSection.tsx
 * @description Khu vực nội dung chuyên môn và cộng đồng theo đúng thứ tự bản phác thảo 5.jpg + image_d59d845d.png:
 * 1. Giải pháp cho người thợ (5 thẻ giải pháp ngành nghề)
 * 2. Kiến thức & Hướng dẫn (5 bài hướng dẫn thực chiến + hộp thoại đọc chi tiết)
 * 3. Review thực tế sản phẩm (toàn chiều rộng, bộ lọc + nút chuyển ngang + thẻ video dọc lớn kèm sản phẩm liên kết)
 * 4. Tin nổi bật (toàn chiều rộng, hàng thẻ tin ngang cuộn mượt thay thế khối hỗ trợ cũ)
 * [FE-11] Purpose: Presents trade solutions, review videos, and related news content.
 * Related: App.tsx, data/storeShowcase.ts, ProductDetailModal.tsx.
*/

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
  X,
} from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import {
  FEATURED_NEWS,
  KNOWLEDGE_GUIDES,
  TIKTOK_REVIEWS,
  TRADE_SOLUTIONS,
} from '../../data/storeShowcase';
import {
  GuideArticleItem,
  NewsArticleItem,
  Product,
  TikTokReviewItem,
} from '../../types/store';
import { inferCategoryVisualKind } from '../../utils/categoryHierarchy';
import { formatVND } from '../../utils/formatters';
import { ProductImage } from '../common/ProductImage';
import { SectionHeadingBar } from '../common/SectionHeadingBar';
import { SplitPrice } from '../common/SplitPrice';

function isPlayableDirectVideo(raw?: string): boolean {
  if (!raw || !raw.trim()) return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return false;
  } else {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    } catch {
      return false;
    }
  }
  if (/^\/api\/admin\/media\/vid-\d+-[a-f0-9]+\.(mp4|webm|mov)$/i.test(trimmed)) {
    return true;
  }
  const clean = trimmed.split(/[?#]/)[0].toLowerCase();
  return clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.mov');
}

type VideoFilterKey = 'all' | 'newest' | 'oldest' | 'trending';

const VIDEO_FILTER_OPTIONS: Array<{ key: VideoFilterKey; label: string }> = [
  { key: 'all', label: 'Tất cả' },
  { key: 'newest', label: 'Mới nhất' },
  { key: 'oldest', label: 'Cũ nhất' },
  { key: 'trending', label: 'Top thịnh hành' },
];

function parseViewsCount(raw: string): number {
  const normalized = (raw || '').toLowerCase().trim();
  const suffixMatch = normalized.match(/([\d.,]+)\s*([km])/);
  if (suffixMatch) {
    const num = parseFloat(suffixMatch[1].replace(',', '.'));
    if (!Number.isFinite(num)) return 0;
    return suffixMatch[2] === 'm' ? num * 1_000_000 : num * 1_000;
  }
  const digits = normalized.replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

/**
 * [FE-11-S01] Purpose: Defines the props contract for community media section.
 * Related: App.tsx, data/storeShowcase.ts, ProductDetailModal.tsx.
 * File: src/components/catalog/CommunityMediaSection.tsx.
 */
interface CommunityMediaSectionProps {
  onExploreGroup: (featuredGroupId: string) => void;
  onSelectProduct: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onShowAllNews: () => void;
  onOpenGuides?: () => void;
  onSelectGuide?: (guide: GuideArticleItem) => void;
}

/**
 * [FE-11-S02] Purpose: Renders the community media section interface and connects its props to storefront behavior.
 * Related: App.tsx, data/storeShowcase.ts, ProductDetailModal.tsx.
 * File: src/components/catalog/CommunityMediaSection.tsx.
 */
export const CommunityMediaSection: React.FC<CommunityMediaSectionProps> = ({
  onExploreGroup,
  onSelectProduct,
  onBuyNow,
  onShowAllNews,
  onOpenGuides,
  onSelectGuide,
}) => {
  const {
    products: liveProducts,
    articles: liveArticles,
    videoReviews: liveVideoReviews,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();
  const [activeGuide, setActiveGuide] = useState<GuideArticleItem | null>(null);
  const [activeTikTok, setActiveTikTok] = useState<TikTokReviewItem | null>(null);
  const [activeNews, setActiveNews] = useState<NewsArticleItem | null>(null);
  const [videoFilter, setVideoFilter] = useState<VideoFilterKey>('all');
  const videoTrackRef = useRef<HTMLDivElement | null>(null);
  const newsTrackRef = useRef<HTMLDivElement | null>(null);

  const guideItems: GuideArticleItem[] = useMemo(() => {
    if (!liveCatalogLoaded) return KNOWLEDGE_GUIDES;
    return [...liveArticles]
      .filter((a) => a.category === 'guide')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((a) => {
        const linkedProd = a.relatedProductId
          ? liveProducts.find((p) => p.id === a.relatedProductId)
          : undefined;
        return {
          id: a.id,
          title: a.title,
          readTime: a.readTime || '4 phút đọc',
          tag: a.tag || 'Hướng dẫn',
          summary: a.summary,
          visualKind: linkedProd?.visualKind ?? inferCategoryVisualKind(a.slug, a.title),
          accentColor: '#DC2626',
          imageUrl: a.thumbnailUrl,
          bulletPoints: a.content,
          relatedGroup: linkedProd?.categoryId || 'all',
        };
      });
  }, [liveArticles, liveCatalogLoaded, liveProducts]);

  const newsItems: NewsArticleItem[] = useMemo(() => {
    if (!liveCatalogLoaded) return FEATURED_NEWS;
    return [...liveArticles]
      .filter((a) => a.category === 'news')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((a) => {
        const linkedProd = a.relatedProductId
          ? liveProducts.find((p) => p.id === a.relatedProductId)
          : undefined;
        return {
          id: a.id,
          title: a.title,
          publishedAt: a.publishedAt,
          category: a.tag || 'Tin tức',
          summary: a.summary,
          content: a.content,
          visualKind: linkedProd?.visualKind ?? inferCategoryVisualKind(a.slug, a.title),
          accentColor: '#DC2626',
          imageUrl: a.thumbnailUrl,
          relatedProductId: a.relatedProductId,
        };
      });
  }, [liveArticles, liveCatalogLoaded, liveProducts]);

  const videoReviewItems: TikTokReviewItem[] = useMemo(() => {
    if (!liveCatalogLoaded) return TIKTOK_REVIEWS;
    return [...liveVideoReviews]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((v) => {
        const linkedProd = v.productId
          ? liveProducts.find((p) => p.id === v.productId)
          : undefined;
        return {
          id: v.id,
          title: v.title,
          reviewer: v.reviewer,
          duration: v.duration,
          viewsLabel: v.viewsLabel,
          likesLabel: v.likesLabel,
          productId: v.productId || '',
          visualKind: linkedProd?.visualKind ?? inferCategoryVisualKind(v.title),
          accentColor: '#DC2626',
          thumbnailUrl: v.thumbnailUrl || linkedProd?.imageUrl,
          videoUrl: v.videoUrl,
          highlights: v.highlights,
        };
      });
  }, [liveCatalogLoaded, liveProducts, liveVideoReviews]);

  const filteredVideos = useMemo(() => {
    const items = [...videoReviewItems];
    if (videoFilter === 'oldest') {
      return items.reverse();
    }
    if (videoFilter === 'trending') {
      return items.sort((a, b) => parseViewsCount(b.viewsLabel) - parseViewsCount(a.viewsLabel));
    }
    return items;
  }, [videoFilter, videoReviewItems]);

  const scrollVideoTrack = (direction: 'prev' | 'next') => {
    const el = videoTrackRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.72, 280);
    el.scrollBy({ left: direction === 'next' ? step : -step, behavior: 'smooth' });
  };

  const scrollNewsTrack = (direction: 'prev' | 'next') => {
    const el = newsTrackRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.72, 280);
    el.scrollBy({ left: direction === 'next' ? step : -step, behavior: 'smooth' });
  };

  const tikTokLinkedProduct = activeTikTok
    ? liveProducts.find((p) => p.id === activeTikTok.productId) ?? null
    : null;

  const newsLinkedProduct = activeNews?.relatedProductId
    ? liveProducts.find((p) => p.id === activeNews.relatedProductId) ?? null
    : null;

  return (
    <div className="space-y-4 sm:space-y-6 pb-2 sm:pb-4">
      {/* 1. Giải pháp cho người thợ (5 cột) */}
      <section
        aria-label="Giải pháp cho người thợ"
        className="mx-auto max-w-[1360px] px-3 pt-1.5 sm:px-6 sm:pt-2 lg:px-8"
      >
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3 sm:p-6">
          <SectionHeadingBar
            title="Giải pháp cho người thợ"
            subtitle="Gợi ý bộ máy đồng bộ theo từng ngành nghề thi công thực tế"
            className="mb-4 sm:mb-5"
          />

          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
            {TRADE_SOLUTIONS.map((sol) => (
              <button
                key={sol.id}
                type="button"
                onClick={() => onExploreGroup(sol.featuredGroup)}
                className="group flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 sm:p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#DC2626] hover:bg-white hover:shadow-md cursor-pointer"
              >
                <div>
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#E4E4E7] bg-white">
                    <ProductImage
                      alt={sol.title}
                      visualKind={sol.visualKind}
                      accentColor={sol.accentColor}
                      loading="lazy"
                      className="h-full w-full"
                    />
                  </div>
                  <div className="mt-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#DC2626]">
                    {sol.audience}
                  </div>
                  <h3 className="mt-0.5 text-xs sm:text-sm font-bold leading-snug text-[#0A0A0A] group-hover:text-[#DC2626]">
                    {sol.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[11px] sm:text-xs leading-relaxed text-[#52525B]">
                    {sol.summary}
                  </p>
                </div>

                <span className="mt-2 sm:mt-3 inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-[#0A0A0A] group-hover:text-[#DC2626]">
                  <span>Xem bộ thiết bị</span>
                  <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Kiến thức & Hướng dẫn (5 cột) */}
      <section
        aria-label="Kiến thức và Hướng dẫn"
        className="mx-auto max-w-[1360px] px-3 sm:px-6 lg:px-8"
      >
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-3 sm:p-6">
          <SectionHeadingBar
            title="Kiến thức & Hướng dẫn"
            subtitle="Kinh nghiệm chọn máy chuẩn, phân biệt hàng thật giả và mẹo bảo dưỡng bền bỉ"
            className="mb-4 sm:mb-5"
            rightSlot={
              onOpenGuides ? (
                <button
                  type="button"
                  onClick={onOpenGuides}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D4D8] bg-white px-3.5 py-1.5 text-xs font-bold text-[#0A0A0A] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] sm:min-h-[38px] sm:px-4 sm:text-[13px] cursor-pointer"
                >
                  <span>Xem thêm</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : undefined
            }
          />

          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
            {guideItems.map((guide) => (
              <button
                key={guide.id}
                type="button"
                onClick={() => {
                  if (onSelectGuide) {
                    onSelectGuide(guide);
                  } else {
                    setActiveGuide(guide);
                  }
                }}
                className="group flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-2.5 sm:p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#0A0A0A] hover:shadow-md cursor-pointer"
              >
                <div>
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#F4F4F5]">
                    <ProductImage
                      src={guide.imageUrl}
                      alt={guide.title}
                      visualKind={guide.visualKind}
                      accentColor={guide.accentColor}
                      loading="lazy"
                      className="h-full w-full"
                    />
                    <span className="absolute top-1.5 left-1.5 rounded bg-[#0A0A0A]/85 px-1.5 py-0.5 text-[9.5px] sm:text-[10px] font-semibold text-white">
                      {guide.tag}
                    </span>
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-xs sm:text-sm font-bold leading-snug text-[#0A0A0A] group-hover:text-[#DC2626]">
                    {guide.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[11px] sm:text-xs leading-relaxed text-[#52525B]">
                    {guide.summary}
                  </p>
                </div>

                <div className="mt-2 sm:mt-3 flex items-center justify-between gap-1 border-t border-[#F4F4F5] pt-1.5 sm:pt-2 text-[10px] sm:text-[11px] font-semibold text-[#52525B]">
                  <span className="truncate">{guide.readTime}</span>
                  <span className="shrink-0 text-[#DC2626] group-hover:underline">Đọc →</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Review thực tế sản phẩm (rộng toàn màn hình, bộ lọc + nút cuộn ngang + thẻ video lớn kèm sản phẩm) */}
      <section
        aria-label="Review thực tế sản phẩm"
        className="mx-auto max-w-[1360px] px-3 sm:px-6 lg:px-8"
      >
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6">
          <SectionHeadingBar
            title="Review thực tế sản phẩm"
            rightSlot={
              onOpenGuides ? (
                <button
                  type="button"
                  onClick={onOpenGuides}
                  className="inline-flex min-h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-[#D4D4D8] bg-white px-3.5 py-1.5 text-xs font-bold text-[#0A0A0A] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] sm:min-h-[38px] sm:px-4 sm:text-[13px] cursor-pointer"
                >
                  Xem tất cả video
                </button>
              ) : undefined
            }
          />

          <div className="mt-3 mb-4 flex items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Lọc video review"
              className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-0.5 no-scrollbar"
            >
              {VIDEO_FILTER_OPTIONS.map((opt) => {
                const isActive = videoFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setVideoFilter(opt.key);
                      videoTrackRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
                    }}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:px-4 sm:text-[13px] ${
                      isActive
                        ? 'bg-[#DC2626] text-white shadow-sm'
                        : 'bg-[#F4F4F5] text-[#27272A] hover:bg-[#E4E4E7]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => scrollVideoTrack('prev')}
                aria-label="Cuộn video sang trái"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollVideoTrack('next')}
                aria-label="Cuộn video sang phải"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            ref={videoTrackRef}
            className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory scroll-smooth no-scrollbar sm:gap-4"
          >
            {filteredVideos.map((video) => {
              const linkedProduct = video.productId
                ? liveProducts.find((p) => p.id === video.productId) ?? null
                : null;
              const viewText = video.viewsLabel.includes('lượt xem')
                ? video.viewsLabel
                : `${video.viewsLabel} lượt xem`;
              return (
                <article
                  key={video.id}
                  className="flex w-[72%] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_2px_10px_rgba(10,10,10,0.04)] transition-shadow hover:shadow-lg sm:w-[44%] md:w-[30%] lg:w-[calc((100%-52px)/4.2)]"
                >
                  <button
                    type="button"
                    onClick={() => setActiveTikTok(video)}
                    className="group relative flex-1 min-h-[290px] sm:min-h-[340px] aspect-[9/13] w-full overflow-hidden bg-[#0A0A0A] text-left cursor-pointer"
                  >
                    <ProductImage
                      src={video.thumbnailUrl}
                      alt={video.title}
                      visualKind={video.visualKind}
                      accentColor={video.accentColor}
                      loading="lazy"
                      className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/15"
                    />

                    {/* Nút Play trung tâm */}
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-[#DC2626] shadow-lg transition-transform duration-200 group-hover:scale-110 sm:h-14 sm:w-14">
                        <Play className="h-5 w-5 fill-current ml-0.5 sm:h-6 sm:w-6" aria-hidden="true" />
                      </span>
                    </span>

                    {/* Tiêu đề và lượt xem ở góc dưới */}
                    <div className="absolute inset-x-0 bottom-0 z-10 p-3.5 sm:p-4">
                      <h3 className="line-clamp-2 text-[14px] font-bold leading-snug text-white drop-shadow sm:text-[15px]">
                        {video.title}
                      </h3>
                      <p className="mt-1.5 text-[11px] font-medium text-white/85 tabular-nums sm:text-xs">
                        {viewText}
                      </p>
                    </div>
                  </button>

                  {linkedProduct && (
                    <button
                      type="button"
                      onClick={() => onSelectProduct(linkedProduct)}
                      className="group/prod flex items-center gap-2.5 border-t border-[#F4F4F5] bg-[#FAFAFA] p-2.5 text-left transition-colors hover:bg-white cursor-pointer sm:p-3"
                    >
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-white sm:h-12 sm:w-12">
                        <ProductImage
                          src={linkedProduct.imageUrl}
                          alt={linkedProduct.name}
                          visualKind={linkedProduct.visualKind}
                          accentColor={video.accentColor}
                          loading="lazy"
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <SplitPrice
                            amount={linkedProduct.price}
                            size="sm"
                            className="text-[#DC2626]"
                          />
                          {linkedProduct.originalPrice &&
                            linkedProduct.originalPrice > linkedProduct.price && (
                              <span className="text-[11px] text-[#A1A1AA] line-through tabular-nums">
                                {formatVND(linkedProduct.originalPrice)}
                              </span>
                            )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs font-medium leading-snug text-[#27272A] group-hover/prod:text-[#DC2626]">
                          {linkedProduct.name}
                        </p>
                      </div>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Tin nổi bật (toàn chiều rộng, hàng thẻ cuộn ngang thay thế mục liên hệ cũ) */}
      <section
        id="tin-noi-bat"
        aria-label="Tin nổi bật"
        className="mx-auto max-w-[1360px] px-3 pt-1 pb-4 sm:px-6 sm:pt-2 sm:pb-6 lg:px-8"
      >
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6">
          <SectionHeadingBar
            title="Tin nổi bật"
            className="mb-4"
            rightSlot={
              <div className="flex items-center gap-2 sm:gap-2.5">
                <button
                  type="button"
                  onClick={onShowAllNews}
                  className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-0.5 whitespace-nowrap rounded-md border border-[#D4D4D8] bg-white px-3.5 py-1.5 text-xs font-bold text-[#0A0A0A] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] sm:min-h-[38px] sm:px-4 sm:text-[13px] cursor-pointer"
                >
                  <span>Khám phá</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollNewsTrack('prev')}
                    aria-label="Cuộn tin nổi bật sang trái"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A] cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollNewsTrack('next')}
                    aria-label="Cuộn tin nổi bật sang phải"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A] cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            }
          />

          <div
            ref={newsTrackRef}
            className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory scroll-smooth no-scrollbar sm:gap-4"
          >
            {newsItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNews(item)}
                className="group flex w-[74%] shrink-0 snap-start flex-col text-left cursor-pointer sm:w-[45%] md:w-[31%] lg:w-[calc((100%-52px)/4.25)]"
              >
                <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#F4F4F5]">
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.title}
                    visualKind={item.visualKind}
                    accentColor={item.accentColor}
                    loading="lazy"
                    className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <h3 className="mt-2.5 line-clamp-2 text-[14px] font-bold leading-snug text-[#0A0A0A] transition-colors group-hover:text-[#DC2626] sm:text-[15px]">
                  {item.title}
                </h3>
                <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#71717A] tabular-nums">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.publishedAt}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Modal đọc Kiến thức & Hướng dẫn */}
      {activeGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 sm:p-4"
          onClick={() => setActiveGuide(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-3.5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E4E4E7] pb-3">
              <div>
                <span className="inline-block rounded bg-[#FEF2F2] px-2 py-0.5 text-xs font-bold text-[#DC2626]">
                  {activeGuide.tag} · {activeGuide.readTime}
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-[#0A0A0A] sm:text-xl">
                  {activeGuide.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveGuide(null)}
                aria-label="Đóng hướng dẫn"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#52525B]">{activeGuide.summary}</p>

            <ul className="mt-4 space-y-3">
              {activeGuide.bulletPoints.map((point, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 text-sm text-[#0A0A0A]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const group = activeGuide.relatedGroup;
                  setActiveGuide(null);
                  onExploreGroup(group);
                }}
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
              >
                Xem các sản phẩm liên quan →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal xem chi tiết video review + Sản phẩm test */}
      {activeTikTok && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
          onClick={() => setActiveTikTok(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-3.5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 sm:gap-4 border-b border-[#E4E4E7] pb-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded bg-[#0A0A0A] px-2.5 py-0.5 text-[11px] sm:text-xs font-bold text-white">
                  <span>Review thực tế sản phẩm</span>
                  <span>·</span>
                  <span>{activeTikTok.viewsLabel}</span>
                </span>
                <h3 className="mt-1.5 text-base sm:text-lg font-bold text-[#0A0A0A]">
                  {activeTikTok.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTikTok(null)}
                aria-label="Đóng video review"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:gap-5 sm:grid-cols-12">
              <div className="relative flex aspect-[16/10] sm:aspect-[9/14] items-center justify-center overflow-hidden rounded-xl bg-[#0A0A0A] sm:col-span-5">
                {isPlayableDirectVideo(activeTikTok.videoUrl) ? (
                  <video
                    src={activeTikTok.videoUrl}
                    poster={activeTikTok.thumbnailUrl || tikTokLinkedProduct?.imageUrl}
                    controls
                    preload="metadata"
                    playsInline
                    className="h-full w-full bg-black object-contain"
                  />
                ) : (
                  <>
                    <ProductImage
                      src={activeTikTok.thumbnailUrl || tikTokLinkedProduct?.imageUrl}
                      alt={activeTikTok.title}
                      visualKind={activeTikTok.visualKind}
                      accentColor={activeTikTok.accentColor}
                      className="h-full w-full opacity-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <div className="text-xs font-bold text-[#FCA5A5]">{activeTikTok.reviewer}</div>
                      <div className="text-xs text-[#E4E4E7]">Thời lượng clip: {activeTikTok.duration}</div>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-col justify-between sm:col-span-7">
                <div>
                  <h4 className="text-sm font-bold text-[#0A0A0A]">
                    Điểm nổi bật trong video thử tải thực tế:
                  </h4>
                  <ul className="mt-2.5 space-y-2">
                    {activeTikTok.highlights.map((h, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 rounded-lg bg-[#FAFAFA] p-2.5 text-xs sm:text-sm text-[#27272A]"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {tikTokLinkedProduct && (
                  <div className="mt-4 rounded-xl border border-[#E4E4E7] bg-[#FEF2F2]/50 p-3.5">
                    <div className="text-xs font-bold uppercase text-[#DC2626]">
                      Sản phẩm xuất hiện trong video
                    </div>
                    <div className="mt-1 text-sm font-bold text-[#0A0A0A]">
                      {tikTokLinkedProduct.name}
                    </div>
                    <div className="mt-1">
                      <SplitPrice amount={tikTokLinkedProduct.price} size="md" className="text-[#DC2626]" />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTikTok(null);
                          onBuyNow(tikTokLinkedProduct);
                        }}
                        className="flex-1 rounded-lg bg-[#DC2626] px-3 py-2 text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer"
                      >
                        Mua ngay
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTikTok(null);
                          onSelectProduct(tikTokLinkedProduct);
                        }}
                        className="flex-1 rounded-lg border border-[#0A0A0A] bg-white px-3 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
                      >
                        Xem thông số
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal đọc Tin tức sản phẩm */}
      {activeNews && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 sm:p-4"
          onClick={() => setActiveNews(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-3.5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E4E4E7] pb-3">
              <div>
                <div className="text-xs font-semibold text-[#DC2626]">
                  {activeNews.category} · {activeNews.publishedAt}
                </div>
                <h3 className="mt-1 text-lg font-bold text-[#0A0A0A]">{activeNews.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveNews(null)}
                aria-label="Đóng tin tức"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#F4F4F5]">
              <ProductImage
                src={activeNews.imageUrl}
                alt={activeNews.title}
                visualKind={activeNews.visualKind}
                accentColor={activeNews.accentColor}
                className="h-full w-full"
              />
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#27272A]">
              {activeNews.content.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            {newsLinkedProduct && (
              <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#0A0A0A]">
                    {newsLinkedProduct.name}
                  </div>
                  <div className="mt-0.5">
                    <SplitPrice amount={newsLinkedProduct.price} size="sm" className="text-[#DC2626]" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveNews(null);
                    onSelectProduct(newsLinkedProduct);
                  }}
                  className="shrink-0 rounded-lg bg-[#DC2626] px-3 py-2 text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer"
                >
                  Xem máy
                </button>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
