/**
 * @file src/components/catalog/CommunityMediaSection.tsx
 * @description Khu vực nội dung chuyên môn và cộng đồng theo đúng thứ tự bản phác thảo 5.jpg + image_d59d845d.png:
 * 1. Giải pháp cho người thợ (5 thẻ giải pháp ngành nghề)
 * 2. Kiến thức & Hướng dẫn (5 bài hướng dẫn thực chiến + hộp thoại đọc chi tiết)
 * 3. Hàng chia 2 cột:
 *    - Trái (8 cột): Review thực tế sản phẩm (TikTok) với 4 video dọc (9:16) + hộp thoại xem nhanh sản phẩm
 *    - Phải (4 cột): Tin tức nổi bật / Tin tức sản phẩm (theo đúng bố cục ảnh mẫu image_d59d845d.png)
 * [FE-11] Purpose: Presents trade solutions, review videos, and related news content.
 * Related: App.tsx, data/storeShowcase.ts, ProductDetailModal.tsx.
*/

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Eye,
  Heart,
  Newspaper,
  Play,
  Wrench,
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
import { SplitPrice } from '../common/SplitPrice';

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
          highlights: v.highlights,
        };
      });
  }, [liveCatalogLoaded, liveProducts, liveVideoReviews]);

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
          <div className="mb-3 sm:mb-4 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0A] text-white">
                <Wrench className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#EF4444]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#0A0A0A] sm:text-xl">
                  Giải pháp cho người thợ
                </h2>
                <p className="text-[11px] sm:text-xs text-[#52525B]">
                  Gợi ý bộ máy đồng bộ theo từng ngành nghề thi công thực tế
                </p>
              </div>
            </div>
          </div>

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
          <div className="mb-3 sm:mb-4 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-[#DC2626] text-white">
                <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#0A0A0A] sm:text-xl">
                  Kiến thức & Hướng dẫn
                </h2>
                <p className="text-[11px] sm:text-xs text-[#52525B]">
                  Kinh nghiệm chọn máy chuẩn, phân biệt hàng thật giả và mẹo bảo dưỡng bền bỉ
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
            {guideItems.map((guide) => (
              <button
                key={guide.id}
                type="button"
                onClick={() => setActiveGuide(guide)}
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

      {/* 3. Review thực tế sản phẩm (TikTok) + Tin tức nổi bật (bên phải giống ảnh image_d59d845d.png) */}
      <section
        aria-label="Review thực tế sản phẩm và Tin tức nổi bật"
        className="mx-auto max-w-[1360px] px-3 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-stretch">
          {/* Cột trái (8 cột): Review thực tế sản phẩm (TikTok) - 4 thẻ video dọc */}
          <div className="flex flex-col rounded-2xl border border-[#E4E4E7] bg-white p-3 sm:p-5 lg:col-span-8">
            <div className="mb-3 sm:mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0A] text-white">
                  <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-white text-white" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#0A0A0A] sm:text-xl">
                    Review thực tế sản phẩm <span className="text-[#DC2626]">(TikTok)</span>
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[#52525B]">
                    Thử tải thực tế tại xưởng & công trình — xem rõ hiệu năng trước khi mua
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
              {videoReviewItems.slice(0, 8).map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => setActiveTikTok(video)}
                  className="group relative flex aspect-[9/14] sm:aspect-[9/15] flex-col justify-between overflow-hidden rounded-xl border border-[#27272A] bg-[#0A0A0A] p-2 sm:p-3 text-left text-white shadow-sm transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl cursor-pointer"
                >
                  {/* Ảnh minh họa thiết bị ở nền trên */}
                  <div className="absolute inset-0 opacity-85">
                    <ProductImage
                      src={video.thumbnailUrl}
                      alt={video.title}
                      visualKind={video.visualKind}
                      accentColor={video.accentColor}
                      loading="lazy"
                      className="h-full w-full"
                    />
                  </div>
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/45 to-[#0A0A0A]/55"
                  />

                  {/* Hàng trên: Nhãn TikTok + Thời lượng */}
                  <div className="relative z-10 flex items-center justify-between gap-1">
                    <span className="rounded bg-[#0A0A0A]/80 px-1.5 py-0.5 text-[9.5px] sm:text-[10px] font-bold tracking-wide text-white border border-white/20">
                      TikTok
                    </span>
                    <span className="rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9.5px] sm:text-[10px] font-semibold text-white">
                      {video.duration}
                    </span>
                  </div>

                  {/* Nút Play giữa khung hình */}
                  <div className="relative z-10 flex items-center justify-center">
                    <span className="flex h-9 w-9 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-[#DC2626]/95 text-white shadow-lg ring-4 ring-white/20 transition-transform group-hover:scale-110">
                      <Play className="h-4 w-4 sm:h-5 sm:w-5 fill-white ml-0.5" aria-hidden="true" />
                    </span>
                  </div>

                  {/* Hàng dưới: Tiêu đề video + Lượt xem & Tim */}
                  <div className="relative z-10 space-y-1 sm:space-y-1.5">
                    <div className="truncate text-[10px] sm:text-[11px] font-semibold text-[#FCA5A5]">
                      {video.reviewer}
                    </div>
                    <h3 className="line-clamp-2 sm:line-clamp-3 text-[11px] sm:text-[13px] font-bold leading-snug text-white">
                      {video.title}
                    </h3>
                    <div className="flex items-center gap-2 sm:gap-3 pt-0.5 font-mono text-[9.5px] sm:text-[10.5px] text-[#D4D4D8]">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
                        <span>{video.viewsLabel.replace(' lượt xem', '')}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-2.5 w-2.5 sm:h-3 sm:w-3 fill-[#EF4444] text-[#EF4444]" aria-hidden="true" />
                        <span>{video.likesLabel}</span>
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Cột phải (4 cột): Tin tức nổi bật giữ 4 bài ngang khung video review kèm khoảng trắng gọn gàng */}
          <aside
            aria-label="Tin tức nổi bật"
            className="flex h-full flex-col rounded-2xl border border-[#E4E4E7] bg-white p-3 sm:p-5 lg:col-span-4"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Newspaper className="h-4 w-4 sm:h-5 sm:w-5 text-[#DC2626]" aria-hidden="true" />
                <h2 className="text-base sm:text-lg font-bold text-[#0A0A0A]">Tin tức nổi bật</h2>
              </div>
              <button
                type="button"
                onClick={onShowAllNews}
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#2563EB] hover:text-[#DC2626] transition-colors cursor-pointer"
              >
                <span>Xem tất cả</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-1 flex-col justify-start gap-2 sm:gap-2.5 pb-1 sm:pb-3">
              {newsItems.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNews(item)}
                  className="group flex items-center gap-2.5 sm:gap-3 rounded-xl border border-[#E4E4E7] bg-white p-2 text-left shadow-[0_2px_8px_rgba(10,10,10,0.03)] transition-all hover:border-[#DC2626]/50 hover:shadow-md cursor-pointer"
                >
                  <div className="h-14 w-20 sm:h-[60px] sm:w-[88px] shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#F4F4F5]">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.title}
                      visualKind={item.visualKind}
                      accentColor={item.accentColor}
                      loading="lazy"
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-3 text-xs sm:text-[13px] font-semibold leading-snug text-[#0A0A0A] group-hover:text-[#DC2626] transition-colors">
                      {item.title}
                    </h3>
                  </div>
                </button>
              ))}
            </div>
          </aside>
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

      {/* Modal xem chi tiết Review TikTok + Sản phẩm test */}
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
                  <span>Review Thực Tế TikTok</span>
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
