/**
 * @file frontend/admin_page/pages/articles/ArticlesPage.tsx
 * @description Quản lý Bài viết, Cẩm nang Kỹ thuật & Tin tức nổi bật GPA Tools,
 * hỗ trợ liên kết đa sản phẩm/thương hiệu/danh mục/bài viết, hẹn lịch đăng, nhân bản và xem trước nhúng sản phẩm động.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Newspaper,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AdminThumbnail, ImageInputField } from '../../components/common/AdminImageField';
import { ConfirmDialog, EmptyState, ErrorBanner, LoadingState, StatCard } from '../../components/common/AdminUi';
import { DisplayLocationLink, WhereDisplayedPanel } from '../../components/common/WhereDisplayedPanel';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import {
  AdminArticleItem,
  AdminBrand,
  AdminCategory,
  AdminProduct,
  ArticleCategoryType,
  SeoFields,
} from '../../types/admin';
import {
  formatCurrencyVND,
  formatDateTimeVN,
  isSafeMediaOrLinkUrl,
  normalizeTextVN,
  toSlug,
} from '../../utils/formatters';

const CATEGORY_META: Record<ArticleCategoryType, { label: string; badgeClass: string }> = {
  guide: {
    label: 'Kiến thức & Hướng dẫn',
    badgeClass: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
  },
  news: {
    label: 'Tin tức nổi bật',
    badgeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
  },
};

type ArticleModalTab = 'content' | 'links' | 'seo_schedule';

const ARTICLE_MODAL_TABS: { id: ArticleModalTab; label: string }[] = [
  { id: 'content', label: '1. Nội dung' },
  { id: 'links', label: '2. Phân loại & Liên kết' },
  { id: 'seo_schedule', label: '3. SEO, Lịch & Hiển thị tại' },
];

type EditableArticle = Partial<AdminArticleItem> & {
  contentText?: string;
  keywordsText?: string;
};

function defaultArticleSeo(title: string, slug: string, summary: string): SeoFields {
  return {
    seoTitle: title,
    metaDescription: summary,
    slug,
    canonicalUrl: slug ? `/bai-viet/${slug}` : '',
    metaRobots: 'index,follow',
    focusKeywords: [],
    ogTitle: title,
    ogDescription: summary,
    ogImage: '',
    imageAlt: title,
    schemaType: 'Article',
  };
}

export const ArticlesPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  onNavigate?: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  embedded?: boolean;
  focusItemId?: string;
}> = ({ onToast, onNavigate, embedded = false, focusItemId }) => {
  const { can } = useAdminAuth();
  const [articles, setArticles] = useState<AdminArticleItem[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ArticleCategoryType>('all');

  const [editing, setEditing] = useState<EditableArticle | null>(null);
  const [modalTab, setModalTab] = useState<ArticleModalTab>('content');
  const [linkProductSearch, setLinkProductSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewItem, setPreviewItem] = useState<AdminArticleItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminArticleItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [artRes, prodRes, brandRes, catRes] = await Promise.all([
        adminFetch<{ items: AdminArticleItem[] }>('/articles'),
        adminFetch<{ items: AdminProduct[] }>('/products').catch(() => ({ items: [] as AdminProduct[] })),
        adminFetch<{ items: AdminBrand[] }>('/brands').catch(() => ({ items: [] as AdminBrand[] })),
        adminFetch<{ items: AdminCategory[] }>('/categories').catch(() => ({ items: [] as AdminCategory[] })),
      ]);
      setArticles(artRes.items);
      setProducts(prodRes.items);
      setBrands(brandRes.items);
      setCategories(catRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách bài viết.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEditor = useCallback(
    (article?: AdminArticleItem) => {
      setModalTab('content');
      setLinkProductSearch('');
      if (article) {
        const mergedProductIds = Array.from(
          new Set([
            ...(article.relatedProductIds ?? []),
            ...(article.relatedProductId ? [article.relatedProductId] : []),
          ].filter(Boolean))
        );
        setEditing({
          ...article,
          relatedProductIds: mergedProductIds,
          relatedBrandSlugs: article.relatedBrandSlugs ?? [],
          relatedCategoryIds: article.relatedCategoryIds ?? [],
          relatedArticleIds: article.relatedArticleIds ?? [],
          keywords: article.keywords ?? [],
          keywordsText: (article.keywords ?? []).join(', '),
          contentText: (article.content ?? []).join('\n\n'),
        });
      } else {
        setEditing({
          title: '',
          slug: '',
          category: 'guide',
          tag: 'Kỹ thuật',
          readTime: '4 phút đọc',
          summary: '',
          content: [],
          contentText: '',
          thumbnailUrl: '',
          authorName: 'Đội ngũ kỹ thuật GPA',
          relatedProductId: '',
          relatedProductIds: [],
          relatedBrandSlugs: [],
          relatedCategoryIds: [],
          relatedArticleIds: [],
          keywords: [],
          keywordsText: '',
          scheduledAt: '',
          publishedAt: new Date().toISOString().slice(0, 10),
          sortOrder: articles.length + 1,
          isPublished: true,
        });
      }
    },
    [articles.length]
  );

  useEffect(() => {
    if (!focusItemId || articles.length === 0) return;
    const target = articles.find((a) => a.id === focusItemId);
    if (target) {
      openEditor(target);
    }
  }, [focusItemId, articles, openEditor]);

  const productMap = useMemo(() => {
    const map = new Map<string, AdminProduct>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const brandMap = useMemo(() => {
    const map = new Map<string, AdminBrand>();
    brands.forEach((b) => map.set(b.slug, b));
    return map;
  }, [brands]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, AdminCategory>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = normalizeTextVN(search);
    return articles.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (!q) return true;
      const hay = normalizeTextVN(
        `${a.title} ${a.tag} ${a.summary} ${a.authorName} ${a.slug} ${(a.keywords ?? []).join(' ')}`
      );
      return hay.includes(q);
    });
  }, [articles, search, categoryFilter]);

  const articlesPagination = usePagination(filtered);

  useEffect(() => {
    articlesPagination.setPage(1);
  }, [search, categoryFilter, articlesPagination.setPage]);

  const stats = useMemo(() => {
    const guideCount = articles.filter((a) => a.category === 'guide').length;
    const newsCount = articles.filter((a) => a.category === 'news').length;
    const publishedCount = articles.filter((a) => a.isPublished).length;
    return { total: articles.length, guideCount, newsCount, publishedCount };
  }, [articles]);

  const filteredPickerProducts = useMemo(() => {
    const q = normalizeTextVN(linkProductSearch);
    const selectedSet = new Set(editing?.relatedProductIds ?? []);
    return [...products]
      .filter((p) => !q || normalizeTextVN(`${p.name} ${p.sku} ${p.brand}`).includes(q))
      .sort((a, b) => Number(selectedSet.has(b.id)) - Number(selectedSet.has(a.id)))
      .slice(0, 60);
  }, [products, linkProductSearch, editing?.relatedProductIds]);

  const toggleSelection = (
    field: 'relatedProductIds' | 'relatedBrandSlugs' | 'relatedCategoryIds' | 'relatedArticleIds',
    value: string
  ) => {
    if (!editing) return;
    const current = new Set(editing[field] ?? []);
    if (current.has(value)) current.delete(value);
    else current.add(value);
    const nextArr = Array.from(current);
    setEditing({
      ...editing,
      [field]: nextArr,
      ...(field === 'relatedProductIds' ? { relatedProductId: nextArr[0] || '' } : {}),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim()) {
      setModalTab('content');
      onToast('error', 'Vui lòng nhập tiêu đề bài viết.');
      return;
    }
    setSaving(true);
    const contentParagraphs = (editing.contentText ?? '')
      .split(/\r?\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const relatedProductIds = Array.from(
      new Set((editing.relatedProductIds ?? []).filter(Boolean))
    );
    const keywords = (editing.keywordsText ?? '')
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const resolvedSlug = editing.slug?.trim() || toSlug(editing.title.trim());
    const baseSeo =
      editing.seo ?? defaultArticleSeo(editing.title.trim(), resolvedSlug, editing.summary?.trim() || '');

    const payload: Partial<AdminArticleItem> = {
      title: editing.title.trim(),
      slug: resolvedSlug,
      category: editing.category ?? 'guide',
      tag: editing.tag?.trim() || (editing.category === 'news' ? 'Tin tức' : 'Kỹ thuật'),
      readTime: editing.readTime?.trim() || '4 phút đọc',
      summary: editing.summary?.trim() || '',
      content: contentParagraphs,
      thumbnailUrl: editing.thumbnailUrl?.trim() || '',
      authorName: editing.authorName?.trim() || 'Đội ngũ kỹ thuật GPA',
      relatedProductId: relatedProductIds[0] || '',
      relatedProductIds,
      relatedBrandSlugs: editing.relatedBrandSlugs ?? [],
      relatedCategoryIds: editing.relatedCategoryIds ?? [],
      relatedArticleIds: editing.relatedArticleIds ?? [],
      keywords,
      scheduledAt: editing.scheduledAt?.trim() || undefined,
      publishedAt: editing.publishedAt?.trim() || new Date().toISOString().slice(0, 10),
      sortOrder: typeof editing.sortOrder === 'number' ? editing.sortOrder : articles.length + 1,
      isPublished: editing.isPublished ?? true,
      seo: {
        ...baseSeo,
        seoTitle: baseSeo.seoTitle?.trim() || editing.title.trim(),
        metaDescription: baseSeo.metaDescription?.trim() || editing.summary?.trim() || '',
        slug: resolvedSlug,
        focusKeywords: keywords,
      },
    };

    try {
      if (editing.id) {
        const res = await adminFetch<{ item: AdminArticleItem }>(`/articles/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
        setArticles((prev) =>
          prev
            .map((a) => (a.id === res.item.id ? res.item : a))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
        onToast('success', `Đã cập nhật bài viết "${res.item.title}".`);
      } else {
        const res = await adminFetch<{ item: AdminArticleItem }>('/articles', {
          method: 'POST',
          body: payload,
        });
        setArticles((prev) => [res.item, ...prev].sort((a, b) => a.sortOrder - b.sortOrder));
        onToast('success', `Đã lưu bài viết "${res.item.title}".`);
      }
      setEditing(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu bài viết.');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (article: AdminArticleItem) => {
    try {
      const res = await adminFetch<{ item: AdminArticleItem }>(`/articles/${article.id}/duplicate`, {
        method: 'POST',
      });
      setArticles((prev) => [res.item, ...prev]);
      onToast('success', `Đã nhân bản bài viết "${article.title}" (lưu ở trạng thái nháp).`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể nhân bản bài viết.');
    }
  };

  const handleTogglePublished = async (article: AdminArticleItem) => {
    try {
      const res = await adminFetch<{ item: AdminArticleItem }>(`/articles/${article.id}`, {
        method: 'PUT',
        body: { isPublished: !article.isPublished },
      });
      setArticles((prev) => prev.map((a) => (a.id === res.item.id ? res.item : a)));
      onToast(
        'success',
        `${res.item.isPublished ? 'Đã xuất bản' : 'Đã chuyển nháp'} bài viết "${res.item.title}".`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đổi trạng thái bài viết.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/articles/${deleteTarget.id}`, { method: 'DELETE' });
      setArticles((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      onToast('success', `Đã xóa bài viết "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa bài viết.');
    }
  };

  const whereLocations = useMemo<DisplayLocationLink[]>(() => {
    if (!editing) return [];
    const list: DisplayLocationLink[] = [];
    for (const pid of editing.relatedProductIds ?? []) {
      const prod = productMap.get(pid);
      if (!prod) continue;
      list.push({
        id: `prod-${pid}`,
        groupLabel: 'Trang sản phẩm',
        title: prod.name,
        subtitle: `SKU ${prod.sku} · ${formatCurrencyVND(prod.price)}`,
        active: prod.isPublished,
        onJump: onNavigate
          ? () => {
              setEditing(null);
              onNavigate('/admin/products', { itemId: prod.id });
            }
          : undefined,
      });
    }
    for (const bSlug of editing.relatedBrandSlugs ?? []) {
      const br = brandMap.get(bSlug);
      list.push({
        id: `brand-${bSlug}`,
        groupLabel: 'Trang thương hiệu',
        title: br?.name || bSlug,
        subtitle: `/thuong-hieu/${bSlug}`,
        active: true,
        onJump: onNavigate
          ? () => {
              setEditing(null);
              onNavigate('/admin/brands', { tab: 'brands', itemId: br?.id });
            }
          : undefined,
      });
    }
    for (const cid of editing.relatedCategoryIds ?? []) {
      const cat = categoryMap.get(cid);
      list.push({
        id: `cat-${cid}`,
        groupLabel: 'Trang danh mục',
        title: cat?.name || cid,
        subtitle: cat ? `/${cat.slug}` : undefined,
        active: cat?.isVisible ?? true,
        onJump:
          onNavigate && cat
            ? () => {
                setEditing(null);
                onNavigate('/admin/categories', { tab: 'categories', itemId: cat.id });
              }
            : undefined,
      });
    }
    return list;
  }, [editing, productMap, brandMap, categoryMap, onNavigate]);

  const previewLinkedProducts = useMemo(() => {
    if (!previewItem) return [];
    const ids = Array.from(
      new Set([
        ...(previewItem.relatedProductIds ?? []),
        ...(previewItem.relatedProductId ? [previewItem.relatedProductId] : []),
      ].filter(Boolean))
    );
    return ids
      .map((id) => productMap.get(id))
      .filter((p): p is AdminProduct => Boolean(p && p.isPublished));
  }, [previewItem, productMap]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {embedded ? (
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">Bài viết & Tin tức</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Quản lý cẩm nang kỹ thuật, liên kết sản phẩm động và lên lịch xuất bản.
            </p>
          </div>
        ) : (
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Quản lý Bài viết & Tin tức</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Quản lý cẩm nang kỹ thuật, hướng dẫn sử dụng thiết bị và tin tức khuyến mãi của GPA.
            </p>
          </div>
        )}
        {can('articles', 'create') && (
          <button
            type="button"
            onClick={() => openEditor()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Viết bài mới</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard
          label="Tổng bài viết"
          value={String(stats.total)}
          icon={<Newspaper className="h-4 w-4" />}
        />
        <StatCard
          label="Kiến thức & Hướng dẫn"
          value={String(stats.guideCount)}
          tone="blue"
          icon={<BookOpen className="h-4 w-4" />}
        />
        <StatCard
          label="Tin tức nổi bật"
          value={String(stats.newsCount)}
          tone="red"
          icon={<Newspaper className="h-4 w-4" />}
        />
        <StatCard
          label="Đang xuất bản"
          value={String(stats.publishedCount)}
          tone="green"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 rounded-xl border border-[#E4E4E7] bg-white p-2.5 sm:p-3.5">
        <div className="flex w-full sm:w-auto items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
          {(
            [
              { id: 'all', label: 'Tất cả bài viết' },
              { id: 'guide', label: 'Kiến thức & Hướng dẫn' },
              { id: 'news', label: 'Tin tức nổi bật' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`shrink-0 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                categoryFilter === tab.id
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-[#F4F4F5] text-[#52525B] hover:text-[#0A0A0A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tiêu đề, tag, từ khóa, tác giả..."
            className="h-9 w-full rounded-lg border border-[#D4D4D8] bg-white pr-3 pl-9 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading ? (
        <LoadingState label="Đang tải danh sách bài viết..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Chưa có bài viết phù hợp"
          subtitle="Thử thay đổi bộ lọc hoặc bấm 'Viết bài mới' để thêm nội dung."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
              <thead className="bg-[#FAFAFA] font-semibold uppercase text-[#52525B]">
                <tr>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Hình ảnh</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Tiêu đề & Liên kết</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Phân loại & Tag</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Ngày đăng & Tác giả</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Trạng thái</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F4F5]">
                {articlesPagination.pagedItems.map((article) => {
                  const catMeta = CATEGORY_META[article.category] ?? CATEGORY_META.guide;
                  const linkedProds = Array.from(
                    new Set([
                      ...(article.relatedProductIds ?? []),
                      ...(article.relatedProductId ? [article.relatedProductId] : []),
                    ].filter(Boolean))
                  );
                  const linkedBrandsCount = article.relatedBrandSlugs?.length ?? 0;
                  const linkedCatsCount = article.relatedCategoryIds?.length ?? 0;
                  return (
                    <tr key={article.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <AdminThumbnail
                          src={article.thumbnailUrl}
                          alt={article.title}
                          size="banner"
                        />
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <div className="text-xs sm:text-sm font-semibold text-[#0A0A0A]">
                          {article.title}
                        </div>
                        <p className="mt-0.5 max-w-[180px] sm:max-w-md truncate text-[#52525B]">
                          {article.summary || article.content[0] || '—'}
                        </p>
                        {(linkedProds.length > 0 || linkedBrandsCount > 0 || linkedCatsCount > 0) && (
                          <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-[#64748B] tabular-nums">
                            {linkedProds.length > 0 && (
                              <span className="rounded bg-[#F8FAFC] border border-[#E2E8F0] px-1.5 py-0.5 text-[#0F172A]">
                                {linkedProds.length} sản phẩm
                              </span>
                            )}
                            {linkedBrandsCount > 0 && (
                              <span className="rounded bg-[#F8FAFC] border border-[#E2E8F0] px-1.5 py-0.5">
                                {linkedBrandsCount} thương hiệu
                              </span>
                            )}
                            {linkedCatsCount > 0 && (
                              <span className="rounded bg-[#F8FAFC] border border-[#E2E8F0] px-1.5 py-0.5">
                                {linkedCatsCount} danh mục
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${catMeta.badgeClass}`}
                        >
                          {catMeta.label}
                        </span>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#71717A]">
                          <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-medium text-[#0A0A0A]">
                            {article.tag}
                          </span>
                          <span>· {article.readTime}</span>
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-[11px] text-[#71717A]">
                        <div className="font-medium text-[#0A0A0A]">{article.authorName}</div>
                        <div>Đăng: {article.publishedAt}</div>
                        {article.scheduledAt && (
                          <div className="text-[#B45309]">
                            Lịch: {formatDateTimeVN(article.scheduledAt)}
                          </div>
                        )}
                        <div>Cập nhật: {formatDateTimeVN(article.updatedAt)}</div>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                            article.isPublished
                              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                              : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]'
                          }`}
                        >
                          {article.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
                        </span>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">
                        <div className="inline-flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewItem(article)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E4E4E7] px-2.5 py-1.5 font-medium hover:border-[#0A0A0A] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Xem trước</span>
                          </button>
                          {can('articles', 'create') && (
                            <button
                              type="button"
                              onClick={() => handleDuplicate(article)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] hover:bg-[#F4F4F5] cursor-pointer"
                              title="Nhân bản bài viết"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('articles', 'edit') && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleTogglePublished(article)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] hover:bg-[#F4F4F5] cursor-pointer"
                                title={article.isPublished ? 'Chuyển về nháp' : 'Xuất bản bài viết'}
                              >
                                {article.isPublished ? (
                                  <EyeOff className="h-3.5 w-3.5" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditor(article)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                                title="Chỉnh sửa bài viết"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {can('articles', 'delete') && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(article)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                              title="Xóa bài viết"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={articlesPagination.page}
            pageSize={articlesPagination.pageSize}
            totalItems={articlesPagination.totalItems}
            onPageChange={articlesPagination.setPage}
            unitLabel="bài viết"
          />
        </div>
      )}

      {/* Modal thêm / sửa bài viết 3 tab */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-3xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3 sm:px-6 sm:py-4">
              <div>
                <h2 className="text-base font-bold text-[#0A0A0A]">
                  {editing.id ? 'Chỉnh sửa bài viết' : 'Thêm bài viết mới'}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Sản phẩm gắn trong bài viết tự động cập nhật giá & trạng thái hiển thị theo Product Master.
                </p>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 sm:px-6">
              {ARTICLE_MODAL_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModalTab(t.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    modalTab === t.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#64748B] hover:bg-white hover:text-[#0F172A]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {modalTab === 'content' && (
                <>
                  <ImageInputField
                    label="Ảnh bìa bài viết (Thumbnail)"
                    value={editing.thumbnailUrl ?? ''}
                    onChange={(url) => setEditing({ ...editing, thumbnailUrl: url })}
                    onErrorToast={(msg) => onToast('error', msg)}
                  />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block sm:col-span-2">
                      <span className="mb-1 block font-medium">Tiêu đề bài viết *</span>
                      <input
                        required
                        value={editing.title ?? ''}
                        onChange={(e) => {
                          const nextTitle = e.target.value;
                          setEditing({
                            ...editing,
                            title: nextTitle,
                            slug: editing.id ? editing.slug : toSlug(nextTitle),
                          });
                        }}
                        placeholder="Ví dụ: Hướng dẫn chọn máy khoan pin 18V/20V cho thợ công trình"
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium">Chuyên mục *</span>
                      <select
                        value={editing.category ?? 'guide'}
                        onChange={(e) =>
                          setEditing({ ...editing, category: e.target.value as ArticleCategoryType })
                        }
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                      >
                        <option value="guide">Kiến thức & Hướng dẫn</option>
                        <option value="news">Tin tức nổi bật</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium">Thẻ Tag</span>
                      <input
                        value={editing.tag ?? ''}
                        onChange={(e) => setEditing({ ...editing, tag: e.target.value })}
                        placeholder="Kỹ thuật / So sánh / Bảo dưỡng"
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium">Thời lượng đọc</span>
                      <input
                        value={editing.readTime ?? ''}
                        onChange={(e) => setEditing({ ...editing, readTime: e.target.value })}
                        placeholder="4 phút đọc"
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium">Tác giả</span>
                      <input
                        value={editing.authorName ?? ''}
                        onChange={(e) => setEditing({ ...editing, authorName: e.target.value })}
                        placeholder="Đội ngũ kỹ thuật GPA"
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                      />
                    </label>

                    <label className="block sm:col-span-2">
                      <span className="mb-1 block font-medium">Mô tả tóm tắt</span>
                      <textarea
                        rows={2}
                        value={editing.summary ?? ''}
                        onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                        placeholder="Tóm tắt ngắn hiển thị ở thẻ bài viết ngoài trang chủ..."
                        className="w-full rounded-lg border border-[#D4D4D8] p-2.5"
                      />
                    </label>

                    <label className="block sm:col-span-2">
                      <span className="mb-1 block font-medium">
                        Nội dung chi tiết (mỗi đoạn phân tách bằng xuống dòng)
                      </span>
                      <textarea
                        rows={6}
                        value={editing.contentText ?? ''}
                        onChange={(e) => setEditing({ ...editing, contentText: e.target.value })}
                        placeholder="Nhập các đoạn nội dung chi tiết cho bài viết..."
                        className="w-full rounded-lg border border-[#D4D4D8] p-3 leading-relaxed"
                      />
                    </label>
                  </div>
                </>
              )}

              {modalTab === 'links' && (
                <div className="space-y-4">
                  {/* Liên kết sản phẩm */}
                  <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0F172A]">
                        Sản phẩm nhúng trong bài ({(editing.relatedProductIds ?? []).length} đã chọn)
                      </span>
                      <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                        <input
                          type="search"
                          value={linkProductSearch}
                          onChange={(e) => setLinkProductSearch(e.target.value)}
                          placeholder="Tìm tên sản phẩm / SKU..."
                          className="h-8 w-full rounded-lg border border-[#CBD5E1] pl-8 pr-2.5"
                        />
                      </div>
                    </div>
                    <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {filteredPickerProducts.map((p) => {
                        const checked = (editing.relatedProductIds ?? []).includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 cursor-pointer ${
                              checked
                                ? 'border-[#DC2626] bg-[#FEF2F2]/60'
                                : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelection('relatedProductIds', p.id)}
                              className="h-4 w-4 accent-[#DC2626]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-medium text-[#0F172A]">{p.name}</div>
                              <div className="text-[11px] text-[#64748B] tabular-nums">
                                {p.sku} · {formatCurrencyVND(p.price)}
                                {!p.isPublished ? ' (Đang ẩn)' : ''}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Liên kết thương hiệu & danh mục */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2">
                      <div className="font-bold text-[#0F172A]">
                        Thương hiệu liên kết ({(editing.relatedBrandSlugs ?? []).length})
                      </div>
                      <div className="max-h-40 space-y-1 overflow-y-auto">
                        {brands.map((b) => {
                          const checked = (editing.relatedBrandSlugs ?? []).includes(b.slug);
                          return (
                            <label
                              key={b.id}
                              className="flex items-center gap-2 rounded px-2 py-1 hover:bg-[#F8FAFC] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelection('relatedBrandSlugs', b.slug)}
                                className="h-3.5 w-3.5 accent-[#DC2626]"
                              />
                              <span className="truncate text-[#0F172A]">{b.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2">
                      <div className="font-bold text-[#0F172A]">
                        Danh mục liên kết ({(editing.relatedCategoryIds ?? []).length})
                      </div>
                      <div className="max-h-40 space-y-1 overflow-y-auto">
                        {categories.map((c) => {
                          const checked = (editing.relatedCategoryIds ?? []).includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className="flex items-center gap-2 rounded px-2 py-1 hover:bg-[#F8FAFC] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelection('relatedCategoryIds', c.id)}
                                className="h-3.5 w-3.5 accent-[#DC2626]"
                              />
                              <span className="truncate text-[#0F172A]">{c.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Bài viết liên quan */}
                  <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2">
                    <div className="font-bold text-[#0F172A]">
                      Bài viết liên quan ({(editing.relatedArticleIds ?? []).length})
                    </div>
                    <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {articles
                        .filter((a) => a.id !== editing.id)
                        .map((a) => {
                          const checked = (editing.relatedArticleIds ?? []).includes(a.id);
                          return (
                            <label
                              key={a.id}
                              className="flex items-center gap-2 rounded border border-[#E2E8F0] px-2.5 py-1.5 hover:bg-[#F8FAFC] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelection('relatedArticleIds', a.id)}
                                className="h-3.5 w-3.5 accent-[#DC2626]"
                              />
                              <span className="truncate text-[#0F172A]">{a.title}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'seo_schedule' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block font-medium">Đường dẫn (Slug)</span>
                      <input
                        value={editing.slug ?? ''}
                        onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                        placeholder="huong-dan-chon-may-khoan-pin"
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 font-mono"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium">Thứ tự hiển thị</span>
                      <input
                        type="number"
                        min={1}
                        value={editing.sortOrder ?? 1}
                        onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })}
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 tabular-nums"
                      />
                    </label>

                    <label className="block sm:col-span-2">
                      <span className="mb-1 block font-medium">Thẻ từ khóa (phân cách bằng dấu phẩy)</span>
                      <input
                        value={editing.keywordsText ?? ''}
                        onChange={(e) => setEditing({ ...editing, keywordsText: e.target.value })}
                        placeholder="máy khoan pin, milwaukee m18, hướng dẫn chọn máy"
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                      />
                    </label>

                    <label className="block sm:col-span-2">
                      <span className="mb-1 block font-medium">Tiêu đề SEO (Title tag)</span>
                      <input
                        value={editing.seo?.seoTitle ?? ''}
                        onChange={(e) => {
                          const base =
                            editing.seo ??
                            defaultArticleSeo(editing.title ?? '', editing.slug ?? '', editing.summary ?? '');
                          setEditing({
                            ...editing,
                            seo: { ...base, seoTitle: e.target.value },
                          });
                        }}
                        placeholder={editing.title || 'Tiêu đề hiển thị trên Google'}
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                      />
                    </label>

                    <label className="block sm:col-span-2">
                      <span className="mb-1 block font-medium">Mô tả SEO (Meta description)</span>
                      <textarea
                        rows={2}
                        value={editing.seo?.metaDescription ?? ''}
                        onChange={(e) => {
                          const base =
                            editing.seo ??
                            defaultArticleSeo(editing.title ?? '', editing.slug ?? '', editing.summary ?? '');
                          setEditing({
                            ...editing,
                            seo: { ...base, metaDescription: e.target.value },
                          });
                        }}
                        placeholder={editing.summary || 'Mô tả ngắn chuẩn SEO...'}
                        className="w-full rounded-lg border border-[#D4D4D8] p-2.5"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium">Ngày đăng</span>
                      <input
                        type="date"
                        value={editing.publishedAt?.slice(0, 10) ?? ''}
                        onChange={(e) => setEditing({ ...editing, publishedAt: e.target.value })}
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium">Hẹn lịch xuất bản (tùy chọn)</span>
                      <input
                        type="datetime-local"
                        value={editing.scheduledAt?.slice(0, 16) ?? ''}
                        onChange={(e) => setEditing({ ...editing, scheduledAt: e.target.value })}
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                      />
                    </label>

                    <label className="flex items-center gap-2 sm:col-span-2 rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editing.isPublished ?? true}
                        onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })}
                        className="h-4 w-4 accent-[#DC2626]"
                      />
                      <span className="font-semibold text-[#0A0A0A]">
                        Xuất bản công khai trên website (bỏ chọn để lưu nháp)
                      </span>
                    </label>
                  </div>

                  <WhereDisplayedPanel
                    sourceGroup="Giao diện & Nội dung · Tab Bài viết"
                    isActive={Boolean(editing.isPublished ?? true)}
                    statusText={editing.isPublished ?? true ? 'Đã xuất bản' : 'Bản nháp'}
                    warningText={
                      !(editing.isPublished ?? true)
                        ? 'Bài viết đang ở trạng thái nháp, chưa hiển thị trên storefront và các trang liên kết.'
                        : undefined
                    }
                    locations={whereLocations}
                    emptyText="Bài viết hiện đang hiển thị tại mục Tin tức & Hướng dẫn chung, chưa gắn thêm sản phẩm/thương hiệu/danh mục cụ thể."
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[#D4D4D8] bg-white px-4 py-2 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Đang lưu...' : 'Lưu bài viết'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal xem trước bài viết kèm sản phẩm nhúng động */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <span className="text-xs font-semibold uppercase text-[#DC2626]">
                Xem trước: {CATEGORY_META[previewItem.category]?.label}
              </span>
              <button type="button" onClick={() => setPreviewItem(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>

            <div className="space-y-3">
              {previewItem.thumbnailUrl && isSafeMediaOrLinkUrl(previewItem.thumbnailUrl) && (
                <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#FAFAFA]">
                  <img
                    src={previewItem.thumbnailUrl}
                    alt={previewItem.title}
                    className="max-h-64 w-full object-cover"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                <span className="rounded bg-[#0A0A0A] px-2 py-0.5 text-[11px] font-semibold text-white">
                  {previewItem.tag}
                </span>
                <span>{previewItem.readTime}</span>
                <span>· {previewItem.authorName}</span>
                <span>· {previewItem.publishedAt}</span>
              </div>

              <h3 className="text-lg font-bold text-[#0A0A0A]">{previewItem.title}</h3>

              {previewItem.summary && (
                <p className="rounded-lg bg-[#FAFAFA] p-3 text-xs font-medium leading-relaxed text-[#52525B]">
                  {previewItem.summary}
                </p>
              )}

              <div className="space-y-2.5 text-sm leading-relaxed text-[#0A0A0A]">
                {previewItem.content.length > 0 ? (
                  previewItem.content.map((para, idx) => <p key={idx}>{para}</p>)
                ) : (
                  <p className="text-xs text-[#71717A]">Chưa có nội dung chi tiết.</p>
                )}
              </div>

              {previewLinkedProducts.length > 0 && (
                <div className="border-t border-[#E2E8F0] pt-3 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                    Sản phẩm liên quan (tự động cập nhật từ Product Master)
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {previewLinkedProducts.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
                      >
                        <AdminThumbnail src={p.imageUrl} alt={p.name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-[#0F172A]">{p.name}</div>
                          <div className="text-[11px] text-[#64748B]">{p.brand} · {p.sku}</div>
                          <div className="mt-0.5 font-bold text-[#DC2626] tabular-nums">
                            {formatCurrencyVND(p.price)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {((previewItem.relatedBrandSlugs?.length ?? 0) > 0 ||
                (previewItem.relatedCategoryIds?.length ?? 0) > 0) && (
                <div className="flex flex-wrap gap-1.5 border-t border-[#F1F5F9] pt-2.5 text-[11px]">
                  {(previewItem.relatedBrandSlugs ?? []).map((slug) => (
                    <span
                      key={slug}
                      className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-medium text-[#0F172A]"
                    >
                      Hãng: {brandMap.get(slug)?.name || slug}
                    </span>
                  ))}
                  {(previewItem.relatedCategoryIds ?? []).map((cid) => (
                    <span
                      key={cid}
                      className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-medium text-[#0F172A]"
                    >
                      Danh mục: {categoryMap.get(cid)?.name || cid}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa bài viết"
        description={`Bạn chắc chắn muốn xóa bài viết "${deleteTarget?.title}"?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
