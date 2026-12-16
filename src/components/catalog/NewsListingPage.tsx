import React from 'react';
import { CalendarDays, Newspaper } from 'lucide-react';
import { NewsArticleItem } from '../../types/store';
import { ProductImage } from '../common/ProductImage';

interface NewsListingPageProps {
  articles: NewsArticleItem[];
  onSelectNews: (article: NewsArticleItem) => void;
}

export const NewsListingPage: React.FC<NewsListingPageProps> = ({ articles, onSelectNews }) => (
  <section className="mx-auto w-full max-w-[1360px] px-3 py-4 pb-16 sm:px-6 sm:py-8 sm:pb-20 md:pb-8 lg:px-8">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2 sm:mb-5">
      <div>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#009B70] sm:text-sm">
          <Newspaper className="h-4 w-4" aria-hidden="true" />
          <span>Tin tức & sự kiện</span>
        </div>
        <h1 className="mt-0.5 text-xl font-bold text-[#172033] sm:mt-1 sm:text-3xl">Tin tức GPA Tools</h1>
      </div>
      <span className="text-xs text-[#64748B] sm:text-sm">{articles.length} bài viết</span>
    </div>

    {articles.length === 0 ? (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#64748B] sm:p-8">
        Chưa có bài viết nào.
      </div>
    ) : (
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {articles.map((article) => (
          <button
            key={article.id}
            type="button"
            onClick={() => onSelectNews(article)}
            className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#16A37A] hover:shadow-md"
          >
            <div className="aspect-[16/9] w-full overflow-hidden bg-[#F1F3F6]">
              <ProductImage
                src={article.imageUrl}
                alt={article.title}
                visualKind={article.visualKind}
                accentColor={article.accentColor}
                loading="lazy"
                className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-1 flex-col p-3 sm:p-4">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#64748B] sm:text-xs">
                <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 font-semibold text-[#00845F]">
                  {article.category}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  {article.publishedAt}
                </span>
              </div>
              <h2 className="mt-2 line-clamp-2 text-sm font-bold leading-snug text-[#172033] group-hover:text-[#00845F] sm:mt-3 sm:text-base">
                {article.title}
              </h2>
              <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-[#64748B] sm:mt-2 sm:line-clamp-3 sm:text-sm">
                {article.summary}
              </p>
              <span className="mt-2.5 text-xs font-semibold text-[#009B70] sm:mt-4 sm:text-sm">Đọc bài viết →</span>
            </div>
          </button>
        ))}
      </div>
    )}
  </section>
);
