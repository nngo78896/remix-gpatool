import React from 'react';
import { CalendarDays } from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { NewsArticleItem } from '../../types/store';
import { IndustrialPageBanner } from '../common/IndustrialPageBanner';
import { ProductImage } from '../common/ProductImage';

interface NewsListingPageProps {
  articles: NewsArticleItem[];
  onSelectNews: (article: NewsArticleItem) => void;
}

export const NewsListingPage: React.FC<NewsListingPageProps> = ({ articles, onSelectNews }) => (
  <section className="mx-auto w-full max-w-[1360px] px-3 py-4 pb-16 sm:px-6 sm:py-8 sm:pb-20 md:pb-8 lg:px-8">
    <IndustrialPageBanner
      imageUrl={PUBLIC_IMAGES.bannerHeroWeldingCut}
      imageAlt="Tin tức kỹ thuật, hướng dẫn chọn máy và sự kiện GPA Tools"
      eyebrow="Tin tức & cẩm nang kỹ thuật"
      title="Tin tức GPA Tools"
      description="Cập nhật kiến thức chọn mua, hướng dẫn sử dụng thiết bị an toàn và các chương trình mới nhất từ xưởng kỹ thuật."
      accent="amber"
      compact
      className="mb-5 sm:mb-6"
      rightSlot={
        <div className="inline-flex items-center gap-3 rounded-xl border border-white/20 bg-black/55 px-4 py-2 backdrop-blur-sm">
          <div className="font-mono text-2xl font-black leading-none text-[#FDE047] tabular-nums">
            {articles.length}
          </div>
          <div className="text-[10px] font-bold uppercase leading-tight tracking-wider text-[#E4E4E7]">
            Bài viết
            <br />
            kỹ thuật
          </div>
        </div>
      }
    />

    {articles.length === 0 ? (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#64748B] sm:p-8">
        Chưa có bài viết nào.
      </div>
    ) : (
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:gap-5">
        {articles.map((article) => (
          <button
            key={article.id}
            type="button"
            onClick={() => onSelectNews(article)}
            className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E4E4E7] bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#DC2626] hover:shadow-md cursor-pointer"
          >
            <div className="aspect-[16/9] w-full overflow-hidden bg-[#F4F4F5]">
              <ProductImage
                src={article.imageUrl}
                alt={article.title}
                visualKind={article.visualKind}
                accentColor={article.accentColor}
                loading="lazy"
                className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-1 flex-col p-2.5 sm:p-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-[#71717A] sm:text-xs">
                <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 font-semibold text-[#DC2626] sm:px-2">
                  {article.category}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  {article.publishedAt}
                </span>
              </div>
              <h2 className="mt-1.5 line-clamp-2 text-xs font-bold leading-snug text-[#0A0A0A] group-hover:text-[#DC2626] sm:mt-3 sm:text-base">
                {article.title}
              </h2>
              <p className="mt-1 line-clamp-2 flex-1 text-[11px] leading-relaxed text-[#52525B] sm:mt-2 sm:line-clamp-3 sm:text-sm">
                {article.summary}
              </p>
              <span className="mt-2 text-[11px] font-bold text-[#DC2626] sm:mt-4 sm:text-sm">Đọc bài viết →</span>
            </div>
          </button>
        ))}
      </div>
    )}
  </section>
);
