/**
 * @file src/components/guides/VideoGuidesPage.tsx
 * @description Trang đích Hướng dẫn sử dụng gồm danh sách video hướng dẫn & review thực tế từ hệ thống GPA Tools.
 */
import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  Heart,
  Play,
  PlayCircle,
  Search,
  ShoppingCart,
  Video,
  X,
} from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { useLiveCatalog } from '../../data/liveCatalog';
import { KNOWLEDGE_GUIDES, TIKTOK_REVIEWS } from '../../data/storeShowcase';
import { GuideArticleItem, Product, TikTokReviewItem } from '../../types/store';
import { inferCategoryVisualKind } from '../../utils/categoryHierarchy';
import { normalizeVietnameseText } from '../../utils/formatters';
import { IndustrialPageBanner } from '../common/IndustrialPageBanner';
import { ProductImage } from '../common/ProductImage';
import { SectionHeadingBar } from '../common/SectionHeadingBar';
import { SplitPrice } from '../common/SplitPrice';

interface VideoGuidesPageProps {
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectGuide?: (guide: GuideArticleItem) => void;
}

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

function getYouTubeEmbedUrl(raw?: string): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[\w-]{6,20}$/.test(v)) {
        return `https://www.youtube.com/embed/${v}`;
      }
      const match = parsed.pathname.match(/^\/(embed|shorts)\/([\w-]{6,20})/);
      if (match) {
        return `https://www.youtube.com/embed/${match[2]}`;
      }
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      if (id && /^[\w-]{6,20}$/.test(id)) {
        return `https://www.youtube.com/embed/${id}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const VideoGuidesPage: React.FC<VideoGuidesPageProps> = ({
  onSelectProduct,
  onAddToCart,
  onSelectGuide,
}) => {
  const {
    products: liveProducts,
    articles: liveArticles,
    videoReviews: liveVideoReviews,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();

  const [query, setQuery] = useState('');
  const [activeVideo, setActiveVideo] = useState<TikTokReviewItem | null>(null);

  const videos: TikTokReviewItem[] = useMemo(() => {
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
    const cleanQuery = normalizeVietnameseText(query.trim());
    if (!cleanQuery) return videos;
    return videos.filter((video) => {
      const linked = liveProducts.find((p) => p.id === video.productId);
      const haystack = normalizeVietnameseText(
        `${video.title} ${video.reviewer} ${video.highlights.join(' ')} ${linked?.name ?? ''} ${linked?.brand ?? ''}`
      );
      return haystack.includes(cleanQuery);
    });
  }, [liveProducts, query, videos]);

  const guideArticles: GuideArticleItem[] = useMemo(() => {
    const liveGuides = liveCatalogLoaded
      ? [...liveArticles]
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
          })
      : [];
    return liveGuides.length > 0 ? liveGuides : KNOWLEDGE_GUIDES;
  }, [liveArticles, liveCatalogLoaded, liveProducts]);

  const filteredGuides = useMemo(() => {
    const cleanQuery = normalizeVietnameseText(query.trim());
    if (!cleanQuery) return guideArticles;
    return guideArticles.filter((guide) => {
      const haystack = normalizeVietnameseText(
        `${guide.title} ${guide.tag} ${guide.summary} ${guide.bulletPoints.join(' ')}`
      );
      return haystack.includes(cleanQuery);
    });
  }, [guideArticles, query]);

  const activeLinkedProduct = activeVideo
    ? liveProducts.find((p) => p.id === activeVideo.productId) ?? null
    : null;

  const activeYouTubeEmbed = activeVideo ? getYouTubeEmbedUrl(activeVideo.videoUrl) : null;

  return (
    <div className="mx-auto max-w-[1360px] space-y-5 px-3 py-4 sm:space-y-6 sm:px-6 sm:py-8 lg:px-8">
      <IndustrialPageBanner
        imageUrl={PUBLIC_IMAGES.bannerHeroPowerTools}
        imageAlt="Video hướng dẫn sử dụng dụng cụ và máy móc tại GPA Tools"
        eyebrow="Hỗ trợ kỹ thuật · GPA (Gia Phúc Ân) Tools"
        title="Hướng dẫn sử dụng"
        description="Tổng hợp video hướng dẫn vận hành, lắp đặt, bảo dưỡng và thử tải thực tế các dòng máy chính hãng do đội ngũ kỹ thuật GPA Tools thực hiện."
        accent="red"
      />

      {/* Thanh tìm kiếm video */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#DC2626]">
            <PlayCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#0A0A0A] sm:text-lg">
              Thư viện video hướng dẫn
            </h2>
            <p className="text-xs text-[#52525B]">
              Hiện có <strong className="tabular-nums text-[#0A0A0A]">{filteredVideos.length}</strong> video hướng dẫn thực tế
            </p>
          </div>
        </div>

        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm video hướng dẫn, tên máy, hãng..."
            aria-label="Tìm kiếm video hướng dẫn sử dụng"
            className="h-10 w-full rounded-lg border border-[#D4D4D8] bg-[#FAFAFA] pr-3 pl-9 text-sm text-[#0A0A0A] placeholder:text-[#71717A] focus:border-[#DC2626] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Lưới video hướng dẫn */}
      {filteredVideos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D4D4D8] bg-white px-4 py-12 text-center">
          <Video className="mx-auto h-10 w-10 text-[#A1A1AA]" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-[#0A0A0A]">
            {query.trim()
              ? 'Không tìm thấy video phù hợp'
              : 'Hiện chưa có video hướng dẫn'}
          </h3>
          <p className="mt-1 text-sm text-[#52525B]">
            {query.trim()
              ? 'Hãy thử tìm với tên sản phẩm hoặc từ khóa ngắn hơn.'
              : 'Các video hướng dẫn mới sẽ được cập nhật sớm từ đội ngũ kỹ thuật GPA Tools.'}
          </p>
          {query.trim() && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-[#DC2626] px-4 text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              Xem tất cả video
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredVideos.map((video) => {
            const linkedProd = liveProducts.find((p) => p.id === video.productId);
            return (
              <article
                key={video.id}
                onClick={() => setActiveVideo(video)}
                className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white transition-all duration-200 hover:-translate-y-1 hover:border-[#DC2626]/50 hover:shadow-lg"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0A0A0A]">
                  <ProductImage
                    src={video.thumbnailUrl || linkedProd?.imageUrl}
                    alt={video.title}
                    visualKind={video.visualKind}
                    brand={linkedProd?.brand}
                    accentColor={video.accentColor}
                    loading="lazy"
                    className="h-full w-full opacity-90 transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/15" />

                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DC2626]/95 text-white shadow-lg transition-transform duration-200 group-hover:scale-110">
                      <Play className="ml-0.5 h-5 w-5 fill-white" aria-hidden="true" />
                    </span>
                  </span>

                  <span className="absolute right-2.5 bottom-2.5 rounded bg-black/80 px-2 py-0.5 font-mono text-[11px] font-bold text-white tabular-nums">
                    {video.duration || '01:00'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                  <div>
                    <div className="text-[11px] font-bold text-[#DC2626]">
                      {video.reviewer || '@kythuat.gpatools'}
                    </div>
                    <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-[#0A0A0A] group-hover:text-[#DC2626]">
                      {video.title}
                    </h3>
                    {video.highlights.length > 0 && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#52525B]">
                        {video.highlights[0]}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F4F4F5] pt-2.5 text-[11px] font-medium text-[#52525B] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5 text-[#71717A]" aria-hidden="true" />
                      <span>{video.viewsLabel || '1.0K lượt xem'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                      <span>{video.likesLabel || '120'}</span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Khu vực bài viết Kiến thức & Hướng dẫn */}
      <section
        aria-label="Bài viết hướng dẫn sử dụng"
        className="rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6"
      >
        <SectionHeadingBar
          title="Bài viết hướng dẫn"
          subtitle="Kinh nghiệm chọn máy chuẩn, phân biệt hàng thật giả và mẹo bảo dưỡng bền bỉ"
          className="mb-4 sm:mb-5"
          rightSlot={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2F2] px-3 py-1 text-xs font-bold text-[#DC2626] tabular-nums">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{filteredGuides.length} bài viết</span>
            </span>
          }
        />

        {filteredGuides.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA] px-4 py-10 text-center text-sm text-[#52525B]">
            Không tìm thấy bài viết hướng dẫn khớp với từ khóa &ldquo;{query.trim()}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGuides.map((guide) => (
              <article
                key={guide.id}
                onClick={() => onSelectGuide?.(guide)}
                className="group flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-xl border border-[#E4E4E7] bg-white p-3.5 transition-all hover:-translate-y-0.5 hover:border-[#DC2626]/60 hover:shadow-md sm:p-4"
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
                    <span className="absolute top-2 left-2 rounded bg-[#0A0A0A]/85 px-2 py-0.5 text-[10.5px] font-semibold text-white">
                      {guide.tag}
                    </span>
                  </div>
                  <h3 className="mt-3 line-clamp-2 text-[15px] font-bold leading-snug text-[#0A0A0A] group-hover:text-[#DC2626]">
                    {guide.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#52525B] sm:text-[13px]">
                    {guide.summary}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F4F4F5] pt-2.5 text-xs font-semibold text-[#52525B]">
                  <span>{guide.readTime}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectGuide?.(guide);
                    }}
                    className="inline-flex items-center gap-1 font-bold text-[#DC2626] hover:underline cursor-pointer"
                  >
                    <span>Đọc</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Modal phát video hướng dẫn */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-guide-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 sm:p-5"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-3.5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E4E4E7] pb-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#DC2626]">
                  <span>{activeVideo.reviewer || '@kythuat.gpatools'}</span>
                  <span className="text-[#A1A1AA]">·</span>
                  <span className="font-normal text-[#52525B]">{activeVideo.viewsLabel}</span>
                </div>
                <h3
                  id="video-guide-modal-title"
                  className="mt-1 text-base font-bold text-[#0A0A0A] sm:text-xl"
                >
                  {activeVideo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Đóng video hướng dẫn"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="overflow-hidden rounded-xl bg-[#0A0A0A] lg:col-span-7">
                {isPlayableDirectVideo(activeVideo.videoUrl) ? (
                  <video
                    src={activeVideo.videoUrl}
                    poster={activeVideo.thumbnailUrl || activeLinkedProduct?.imageUrl}
                    controls
                    autoPlay
                    playsInline
                    preload="metadata"
                    className="aspect-video w-full bg-black object-contain"
                  />
                ) : activeYouTubeEmbed ? (
                  <iframe
                    src={activeYouTubeEmbed}
                    title={activeVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="aspect-video w-full border-0"
                  />
                ) : (
                  <div className="relative aspect-video w-full">
                    <ProductImage
                      src={activeVideo.thumbnailUrl || activeLinkedProduct?.imageUrl}
                      alt={activeVideo.title}
                      visualKind={activeVideo.visualKind}
                      accentColor={activeVideo.accentColor}
                      className="h-full w-full opacity-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute right-4 bottom-4 left-4 text-white">
                      <p className="text-xs font-bold text-[#FCA5A5]">
                        Thời lượng: {activeVideo.duration || '01:00'}
                      </p>
                      <p className="mt-1 text-xs text-[#E4E4E7]">
                        Video minh họa đang được kỹ thuật viên GPA Tools cập nhật đường dẫn phát trực tiếp.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                <div>
                  <h4 className="text-sm font-bold text-[#0A0A0A]">
                    Nội dung chính trong video
                  </h4>
                  <ul className="mt-2.5 space-y-2">
                    {activeVideo.highlights.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-lg bg-[#FAFAFA] p-2.5 text-xs leading-relaxed text-[#27272A] sm:text-sm"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {activeLinkedProduct && (
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FEF2F2]/60 p-3.5">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[#DC2626]">
                      Sản phẩm trong video
                    </div>
                    <div className="mt-1 text-sm font-bold leading-snug text-[#0A0A0A]">
                      {activeLinkedProduct.name}
                    </div>
                    <div className="mt-1">
                      <SplitPrice
                        amount={activeLinkedProduct.price}
                        size="md"
                        className="text-[#DC2626]"
                      />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveVideo(null);
                          onAddToCart(activeLinkedProduct);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#DC2626] px-3 py-2 text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Thêm vào giỏ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveVideo(null);
                          onSelectProduct(activeLinkedProduct);
                        }}
                        className="flex-1 rounded-lg border border-[#0A0A0A] bg-white px-3 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
                      >
                        Xem sản phẩm
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
