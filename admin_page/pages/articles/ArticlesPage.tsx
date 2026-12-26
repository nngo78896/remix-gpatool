/**
 * @file frontend/admin_page/pages/articles/ArticlesPage.tsx
 * @description Quản lý Bài viết, Cẩm nang Kỹ thuật & Tin tức nổi bật GPA Tools:
 * lọc & tìm kiếm, tùy chỉnh cột, thao tác hàng loạt, form 3 tab chuẩn hóa có xem trước & cảnh báo chưa lưu.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  MoreHorizontal,
  Newspaper,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { AdminThumbnail, ImageInputField } from '../../components/common/AdminImageField';
import {
  AdminPageHeader,
  CollapsibleSection,
  ConfirmDialog,
  ErrorBanner,
  FormField,
  LoadingState,
  StatCard,
  StatusBadge,
  ToggleSwitch,
  UnsavedChangesDialog,
  useBeforeUnloadWarning,
} from '../../components/common/AdminUi';
import { DisplayLocationLink, WhereDisplayedPanel } from '../../components/common/WhereDisplayedPanel';
import { DataTable, DataTableColumn } from '../../components/tables/DataTable';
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

const CATEGORY_META: Record<ArticleCategoryType, { label: string }> = {
  guide: { label: 'Kiến thức & Hướng dẫn' },
  news: { label: 'Tin tức nổi bật' },
};

type ArticleModalTab = 'content' | 'links' | 'seo_schedule';

const ARTICLE_MODAL_TABS: { id: ArticleModalTab; label: string }[] = [
  { id: 'content', label: '1. Nội dung' },
  { id: 'links', label: '2. Phân loại & Liên kết' },
  { id: 'seo_schedule', label: '3. SEO, Lịch & Nơi hiển thị' },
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

  // Filters & bulk selection
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ArticleCategoryType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Modal state & dirty guard
  const [editing, setEditing] = useState<EditableArticle | null>(null);
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [modalTab, setModalTab] = useState<ArticleModalTab>('content');
  const [linkProductSearch, setLinkProductSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Row dropdown, preview & delete confirms
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const [previewItem, setPreviewItem] = useState<AdminArticleItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminArticleItem | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const isDirty = useMemo(() => {
    if (!editing || !initialSnapshot) return false;
    return JSON.stringify(editing) !== initialSnapshot;
  }, [editing, initialSnapshot]);

  useBeforeUnloadWarning(isDirty);

  useEffect(() => {
    if (!actionMenuId) return;
    const onDocClick = (e: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setActionMenuId(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [actionMenuId]);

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
    void loadData();
  }, [loadData]);

  const openEditor = useCallback(
    (article?: AdminArticleItem) => {
      setModalTab('content');
      setLinkProductSearch('');
      let draft: EditableArticle;
      if (article) {
        const mergedProductIds = Array.from(
          new Set(
            [
              ...(article.relatedProductIds ?? []),
              ...(article.relatedProductId ? [article.relatedProductId] : []),
            ].filter(Boolean)
          )
        );
        draft = {
          ...article,
          relatedProductIds: mergedProductIds,
          relatedBrandSlugs: article.relatedBrandSlugs ?? [],
          relatedCategoryIds: article.relatedCategoryIds ?? [],
          relatedArticleIds: article.relatedArticleIds ?? [],
          keywords: article.keywords ?? [],
          keywordsText: (article.keywords ?? []).join(', '),
          contentText: (article.content ?? []).join('\n\n'),
        };
      } else {
        draft = {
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
        };
      }
      setEditing(draft);
      setInitialSnapshot(JSON.stringify(draft));
    },
    [articles.length]
  );

  const requestCloseEditor = useCallback(() => {
    if (isDirty) {
      setDiscardDialogOpen(true);
    } else {
      setEditing(null);
      setInitialSnapshot('');
    }
  }, [isDirty]);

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
      if (statusFilter === 'published' && !a.isPublished) return false;
      if (statusFilter === 'draft' && a.isPublished) return false;
      if (!q) return true;
      const hay = normalizeTextVN(
        `${a.title} ${a.tag} ${a.summary} ${a.authorName} ${a.slug} ${(a.keywords ?? []).join(' ')}`
      );
      return hay.includes(q);
    });
  }, [articles, search, categoryFilter, statusFilter]);

  const articlesPagination = usePagination(filtered);

  useEffect(() => {
    articlesPagination.setPage(1);
  }, [search, categoryFilter, statusFilter, articlesPagination.setPage]);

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

  const buildArticlePayload = (source: EditableArticle, publishFlag?: boolean): Partial<AdminArticleItem> => {
    const contentParagraphs = (source.contentText ?? '')
      .split(/\r?\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const relatedProductIds = Array.from(new Set((source.relatedProductIds ?? []).filter(Boolean)));
    const keywords = (source.keywordsText ?? '')
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const title = source.title?.trim() || '';
    const resolvedSlug = source.slug?.trim() || toSlug(title);
    const baseSeo = source.seo ?? defaultArticleSeo(title, resolvedSlug, source.summary?.trim() || '');

    return {
      title,
      slug: resolvedSlug,
      category: source.category ?? 'guide',
      tag: source.tag?.trim() || (source.category === 'news' ? 'Tin tức' : 'Kỹ thuật'),
      readTime: source.readTime?.trim() || '4 phút đọc',
      summary: source.summary?.trim() || '',
      content: contentParagraphs,
      thumbnailUrl: source.thumbnailUrl?.trim() || '',
      authorName: source.authorName?.trim() || 'Đội ngũ kỹ thuật GPA',
      relatedProductId: relatedProductIds[0] || '',
      relatedProductIds,
      relatedBrandSlugs: source.relatedBrandSlugs ?? [],
      relatedCategoryIds: source.relatedCategoryIds ?? [],
      relatedArticleIds: source.relatedArticleIds ?? [],
      keywords,
      scheduledAt: source.scheduledAt?.trim() || undefined,
      publishedAt: source.publishedAt?.trim() || new Date().toISOString().slice(0, 10),
      sortOrder: typeof source.sortOrder === 'number' ? source.sortOrder : articles.length + 1,
      isPublished: publishFlag ?? source.isPublished ?? true,
      seo: {
        ...baseSeo,
        seoTitle: baseSeo.seoTitle?.trim() || title,
        metaDescription: baseSeo.metaDescription?.trim() || source.summary?.trim() || '',
        slug: resolvedSlug,
        focusKeywords: keywords,
      },
    };
  };

  const saveArticle = async (publishFlag?: boolean) => {
    if (!editing?.title?.trim()) {
      setModalTab('content');
      onToast('error', 'Vui lòng nhập tiêu đề bài viết.');
      return;
    }
    setSaving(true);
    const payload = buildArticlePayload(editing, publishFlag);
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
        onToast(
          'success',
          res.item.isPublished
            ? `Đã lưu & xuất bản "${res.item.title}".`
            : `Đã lưu bản nháp "${res.item.title}".`
        );
      } else {
        const res = await adminFetch<{ item: AdminArticleItem }>('/articles', {
          method: 'POST',
          body: payload,
        });
        setArticles((prev) => [res.item, ...prev].sort((a, b) => a.sortOrder - b.sortOrder));
        onToast(
          'success',
          res.item.isPublished
            ? `Đã tạo & xuất bản "${res.item.title}".`
            : `Đã lưu bản nháp "${res.item.title}".`
        );
      }
      setEditing(null);
      setInitialSnapshot('');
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
        `${res.item.isPublished ? 'Đã xuất bản' : 'Đã chuyển về nháp'} bài viết "${res.item.title}".`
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
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      onToast('success', `Đã xóa bài viết "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa bài viết.');
    }
  };

  const handleBulkPublish = async (isPublished: boolean) => {
    if (selectedIds.length === 0) return;
    setBulkProcessing(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          adminFetch(`/articles/${id}`, {
            method: 'PUT',
            body: { isPublished },
          })
        )
      );
      setArticles((prev) =>
        prev.map((a) => (selectedIds.includes(a.id) ? { ...a, isPublished } : a))
      );
      onToast(
        'success',
        `Đã ${isPublished ? 'xuất bản' : 'chuyển về nháp'} ${selectedIds.length} bài viết.`
      );
      setSelectedIds([]);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể cập nhật hàng loạt.');
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkProcessing(true);
    try {
      await Promise.all(selectedIds.map((id) => adminFetch(`/articles/${id}`, { method: 'DELETE' })));
      setArticles((prev) => prev.filter((a) => !selectedIds.includes(a.id)));
      onToast('success', `Đã xóa ${selectedIds.length} bài viết đã chọn.`);
      setSelectedIds([]);
      setBulkDeleteConfirm(false);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa hàng loạt.');
    } finally {
      setBulkProcessing(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllOnPage = () => {
    const pageIds = articlesPagination.pagedItems.map((a) => a.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    setSelectedIds((prev) =>
      allSelected ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds]))
    );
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
      new Set(
        [
          ...(previewItem.relatedProductIds ?? []),
          ...(previewItem.relatedProductId ? [previewItem.relatedProductId] : []),
        ].filter(Boolean)
      )
    );
    return ids
      .map((id) => productMap.get(id))
      .filter((p): p is AdminProduct => Boolean(p && p.isPublished));
  }, [previewItem, productMap]);

  const columns: DataTableColumn<AdminArticleItem>[] = [
    {
      key: 'article',
      header: 'Bài viết',
      render: (article) => (
        <div className="flex items-center gap-3">
          <AdminThumbnail src={article.thumbnailUrl} alt={article.title} size="banner" />
          <div className="min-w-0">
            <div className="font-semibold text-xs sm:text-sm text-[#0F172A] line-clamp-1">
              {article.title}
            </div>
            <p className="mt-0.5 max-w-[300px] truncate text-[11px] text-[#64748B]">
              {article.summary || article.content[0] || '—'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Chuyên mục',
      render: (article) => {
        const catMeta = CATEGORY_META[article.category] ?? CATEGORY_META.guide;
        return (
          <div>
            <StatusBadge
              tone={article.category === 'news' ? 'error' : 'info'}
              label={catMeta.label}
            />
            <div className="mt-1 text-[11px] text-[#64748B]">
              {article.tag} · {article.readTime}
            </div>
          </div>
        );
      },
    },
    {
      key: 'links',
      header: 'Liên kết',
      optional: true,
      render: (article) => {
        const linkedProds = Array.from(
          new Set(
            [
              ...(article.relatedProductIds ?? []),
              ...(article.relatedProductId ? [article.relatedProductId] : []),
            ].filter(Boolean)
          )
        );
        const brandsCount = article.relatedBrandSlugs?.length ?? 0;
        const catsCount = article.relatedCategoryIds?.length ?? 0;
        if (linkedProds.length === 0 && brandsCount === 0 && catsCount === 0) {
          return <span className="text-[11px] text-[#94A3B8]">Chưa gắn</span>;
        }
        return (
          <div className="text-[11px] text-[#475569] tabular-nums space-y-0.5">
            {linkedProds.length > 0 && <div>{linkedProds.length} sản phẩm</div>}
            {(brandsCount > 0 || catsCount > 0) && (
              <div className="text-[#64748B]">
                {brandsCount > 0 ? `${brandsCount} hãng` : ''}
                {brandsCount > 0 && catsCount > 0 ? ' · ' : ''}
                {catsCount > 0 ? `${catsCount} danh mục` : ''}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'meta',
      header: 'Ngày đăng & Tác giả',
      optional: true,
      render: (article) => (
        <div className="text-[11px] text-[#64748B] space-y-0.5">
          <div className="font-medium text-[#0F172A]">{article.authorName}</div>
          <div>Đăng: {article.publishedAt}</div>
          {article.scheduledAt && (
            <div className="text-[#B45309]">Lịch: {formatDateTimeVN(article.scheduledAt)}</div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Hiển thị',
      align: 'center',
      render: (article) =>
        can('articles', 'edit') ? (
          <ToggleSwitch
            checked={article.isPublished}
            onChange={() => void handleTogglePublished(article)}
            label={article.isPublished ? 'Bật' : 'Tắt'}
            title={article.isPublished ? 'Chuyển về bản nháp (ẩn)' : 'Xuất bản bài viết'}
          />
        ) : (
          <StatusBadge
            tone={article.isPublished ? 'published' : 'draft'}
            label={article.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
          />
        ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      render: (article) => (
        <div
          className="relative inline-flex items-center gap-1.5"
          ref={actionMenuId === article.id ? actionMenuRef : undefined}
        >
          <button
            type="button"
            onClick={() => setPreviewItem(article)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5 text-[#64748B]" />
            <span>Xem</span>
          </button>
          {can('articles', 'edit') && (
            <button
              type="button"
              onClick={() => openEditor(article)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Sửa</span>
            </button>
          )}
          {can('articles', 'delete') && (
            <button
              type="button"
              onClick={() => setDeleteTarget(article)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa</span>
            </button>
          )}
          {(can('articles', 'edit') || can('articles', 'create')) && (
            <>
              <button
                type="button"
                aria-label="Thao tác khác"
                onClick={() =>
                  setActionMenuId((prev) => (prev === article.id ? null : article.id))
                }
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A] cursor-pointer"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {actionMenuId === article.id && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 text-left shadow-md text-xs">
                  {can('articles', 'edit') && (
                    <button
                      type="button"
                      onClick={() => {
                        setActionMenuId(null);
                        void handleTogglePublished(article);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      {article.isPublished ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5 text-[#64748B]" />
                          <span>Chuyển về nháp</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5 text-[#15803D]" />
                          <span>Xuất bản bài viết</span>
                        </>
                      )}
                    </button>
                  )}
                  {can('articles', 'create') && (
                    <button
                      type="button"
                      onClick={() => {
                        setActionMenuId(null);
                        void handleDuplicate(article);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5 text-[#64748B]" />
                      <span>Nhân bản bài viết</span>
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  const previewDraftItem = (): AdminArticleItem | null => {
    if (!editing) return null;
    const p = buildArticlePayload(editing);
    return {
      id: editing.id || 'preview',
      title: p.title || 'Bài viết chưa đặt tiêu đề',
      slug: p.slug || 'bai-viet-moi',
      category: p.category ?? 'guide',
      tag: p.tag || 'Kỹ thuật',
      readTime: p.readTime || '4 phút đọc',
      summary: p.summary || '',
      content: p.content ?? [],
      thumbnailUrl: p.thumbnailUrl || '',
      authorName: p.authorName || 'Đội ngũ kỹ thuật GPA',
      relatedProductId: p.relatedProductId || '',
      relatedProductIds: p.relatedProductIds ?? [],
      relatedBrandSlugs: p.relatedBrandSlugs ?? [],
      relatedCategoryIds: p.relatedCategoryIds ?? [],
      relatedArticleIds: p.relatedArticleIds ?? [],
      keywords: p.keywords ?? [],
      publishedAt: p.publishedAt || new Date().toISOString().slice(0, 10),
      sortOrder: p.sortOrder ?? 1,
      isPublished: p.isPublished ?? true,
      updatedBy: editing.updatedBy || 'Admin',
      updatedAt: new Date().toISOString(),
    };
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-xs text-[#64748B]">
            Quản lý cẩm nang kỹ thuật, liên kết sản phẩm động và lên lịch xuất bản.
          </p>
          {can('articles', 'create') && (
            <button
              type="button"
              onClick={() => openEditor()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Viết bài mới</span>
            </button>
          )}
        </div>
      ) : (
        <AdminPageHeader
          title="Quản lý Bài viết & Tin tức"
          subtitle="Quản lý cẩm nang kỹ thuật, hướng dẫn sử dụng thiết bị và tin tức khuyến mãi của GPA."
          actions={
            can('articles', 'create') && (
              <button
                type="button"
                onClick={() => openEditor()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Viết bài mới</span>
              </button>
            )
          }
        />
      )}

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
          tone="amber"
          icon={<Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />}
        />
        <StatCard
          label="Đã xuất bản"
          value={String(stats.publishedCount)}
          tone="green"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'guide', label: 'Kiến thức & Hướng dẫn' },
              { id: 'news', label: 'Tin tức nổi bật' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                categoryFilter === tab.id
                  ? 'border-[#0F172A] bg-[#0F172A] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab.id === 'news' && (
                <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
              )}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
            aria-label="Lọc theo trạng thái bài viết"
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="published">Đã xuất bản</option>
            <option value="draft">Bản nháp</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tiêu đề, tag, tác giả..."
              className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white pr-3 pl-9 text-xs text-[#0F172A] focus:border-[#DC2626] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#0F172A]">
            Đã chọn <strong className="text-[#DC2626]">{selectedIds.length}</strong> bài viết
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {can('articles', 'edit') && (
              <>
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => void handleBulkPublish(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  <Eye className="h-3.5 w-3.5 text-[#15803D]" />
                  <span>Xuất bản hàng loạt</span>
                </button>
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => void handleBulkPublish(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  <EyeOff className="h-3.5 w-3.5 text-[#64748B]" />
                  <span>Chuyển về nháp</span>
                </button>
              </>
            )}
            {can('articles', 'delete') && (
              <button
                type="button"
                disabled={bulkProcessing}
                onClick={() => setBulkDeleteConfirm(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa đã chọn</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-lg px-2.5 py-1.5 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading ? (
        <LoadingState label="Đang tải danh sách bài viết..." />
      ) : (
        <DataTable
          tableId="articles"
          rows={articlesPagination.pagedItems}
          columns={columns}
          page={articlesPagination.page}
          pageSize={articlesPagination.pageSize}
          totalItems={articlesPagination.totalItems}
          onPageChange={articlesPagination.setPage}
          unitLabel="bài viết"
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onToggleSelectAll={toggleSelectAllOnPage}
          toolbarLeft={
            <span className="tabular-nums">
              Hiển thị <strong className="text-[#0F172A]">{filtered.length}</strong> bài viết
            </span>
          }
          emptyTitle="Chưa có bài viết phù hợp"
          emptySubtitle="Thử thay đổi bộ lọc hoặc bấm 'Viết bài mới' để thêm nội dung."
          mobileCardRender={(article, isSelected, toggle) => (
            <div className="p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                {toggle && (
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={toggle}
                    className="mt-1 h-4 w-4 rounded accent-[#DC2626]"
                  />
                )}
                <AdminThumbnail src={article.thumbnailUrl} alt={article.title} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-[#0F172A] line-clamp-1">
                      {article.title}
                    </span>
                    {can('articles', 'edit') ? (
                      <ToggleSwitch
                        checked={article.isPublished}
                        onChange={() => void handleTogglePublished(article)}
                        label={article.isPublished ? 'Bật' : 'Tắt'}
                      />
                    ) : (
                      <StatusBadge
                        tone={article.isPublished ? 'published' : 'draft'}
                        label={article.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
                      />
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#64748B]">
                    {CATEGORY_META[article.category]?.label} · {article.publishedAt}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewItem(article)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-medium text-[#0F172A] cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Xem</span>
                </button>
                {can('articles', 'edit') && (
                  <button
                    type="button"
                    onClick={() => openEditor(article)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-medium text-[#0F172A] cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Sửa</span>
                  </button>
                )}
                {can('articles', 'delete') && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(article)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] px-2.5 text-xs font-medium text-[#DC2626] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa</span>
                  </button>
                )}
              </div>
            </div>
          )}
        />
      )}

      {/* Modal Thêm / Sửa bài viết (3 tab + Xem trước + Lưu nháp / Lưu & Xuất bản + Cảnh báo chưa lưu) */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-2.5 sm:p-4"
          onClick={requestCloseEditor}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void saveArticle();
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-3xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-md text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {editing.id ? 'Chỉnh sửa bài viết' : 'Thêm bài viết mới'}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Sản phẩm gắn trong bài viết tự động cập nhật giá & trạng thái từ Product Master.
                </p>
              </div>
              <button
                type="button"
                onClick={requestCloseEditor}
                aria-label="Đóng biểu mẫu"
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-2">
              {ARTICLE_MODAL_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModalTab(t.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    modalTab === t.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#64748B] hover:bg-white hover:text-[#0F172A]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {modalTab === 'content' && (
                <>
                  <ImageInputField
                    label="Ảnh bìa bài viết (Thumbnail)"
                    value={editing.thumbnailUrl ?? ''}
                    onChange={(url) => setEditing({ ...editing, thumbnailUrl: url })}
                    onErrorToast={(msg) => onToast('error', msg)}
                  />

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <FormField label="Tiêu đề bài viết" required className="sm:col-span-2">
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
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#DC2626] focus:outline-none"
                      />
                    </FormField>

                    <FormField label="Chuyên mục" required>
                      <select
                        value={editing.category ?? 'guide'}
                        onChange={(e) =>
                          setEditing({ ...editing, category: e.target.value as ArticleCategoryType })
                        }
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
                      >
                        <option value="guide">Kiến thức & Hướng dẫn</option>
                        <option value="news">Tin tức nổi bật</option>
                      </select>
                    </FormField>

                    <FormField label="Thẻ Tag">
                      <input
                        value={editing.tag ?? ''}
                        onChange={(e) => setEditing({ ...editing, tag: e.target.value })}
                        placeholder="Kỹ thuật / So sánh / Bảo dưỡng"
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </FormField>

                    <FormField label="Thời lượng đọc">
                      <input
                        value={editing.readTime ?? ''}
                        onChange={(e) => setEditing({ ...editing, readTime: e.target.value })}
                        placeholder="4 phút đọc"
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </FormField>

                    <FormField label="Tác giả">
                      <input
                        value={editing.authorName ?? ''}
                        onChange={(e) => setEditing({ ...editing, authorName: e.target.value })}
                        placeholder="Đội ngũ kỹ thuật GPA"
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </FormField>

                    <FormField
                      label="Mô tả tóm tắt"
                      helperText="Hiển thị ngắn gọn trên thẻ bài viết ở trang chủ và kết quả tìm kiếm."
                      className="sm:col-span-2"
                    >
                      <textarea
                        rows={2}
                        value={editing.summary ?? ''}
                        onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                        placeholder="Tóm tắt ngắn hiển thị ở thẻ bài viết..."
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-xs text-[#0F172A]"
                      />
                    </FormField>

                    <FormField
                      label="Nội dung chi tiết"
                      helperText="Xuống dòng (Enter) để phân tách các đoạn văn bản."
                      className="sm:col-span-2"
                    >
                      <textarea
                        rows={6}
                        value={editing.contentText ?? ''}
                        onChange={(e) => setEditing({ ...editing, contentText: e.target.value })}
                        placeholder="Nhập nội dung chi tiết cho bài viết..."
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white p-3 text-xs leading-relaxed text-[#0F172A]"
                      />
                    </FormField>
                  </div>
                </>
              )}

              {modalTab === 'links' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#0F172A]">
                        Sản phẩm nhúng trong bài ({(editing.relatedProductIds ?? []).length} đã chọn)
                      </span>
                      <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                        <input
                          type="search"
                          value={linkProductSearch}
                          onChange={(e) => setLinkProductSearch(e.target.value)}
                          placeholder="Tìm tên sản phẩm / SKU..."
                          className="h-8 w-full rounded-lg border border-[#CBD5E1] pl-8 pr-2.5 text-xs"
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
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2">
                      <div className="font-semibold text-[#0F172A]">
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
                      <div className="font-semibold text-[#0F172A]">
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

                  <CollapsibleSection
                    title={`Bài viết liên quan (${(editing.relatedArticleIds ?? []).length})`}
                    subtitle="Gắn thêm các bài viết đọc tiếp cuối trang"
                  >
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
                  </CollapsibleSection>
                </div>
              )}

              {modalTab === 'seo_schedule' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <FormField label="Đường dẫn (Slug)" helperText="Tự tạo từ tiêu đề nếu để trống.">
                      <input
                        value={editing.slug ?? ''}
                        onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                        placeholder="huong-dan-chon-may-khoan-pin"
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-xs"
                      />
                    </FormField>

                    <FormField label="Ngày đăng">
                      <input
                        type="date"
                        value={editing.publishedAt?.slice(0, 10) ?? ''}
                        onChange={(e) => setEditing({ ...editing, publishedAt: e.target.value })}
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                      />
                    </FormField>
                  </div>

                  <CollapsibleSection
                    title="Cấu hình SEO & Hẹn lịch nâng cao"
                    subtitle="Thẻ Title tag, Meta Description, từ khóa và lịch tự động đăng"
                  >
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <FormField label="Thứ tự hiển thị">
                        <input
                          type="number"
                          min={1}
                          value={editing.sortOrder ?? 1}
                          onChange={(e) =>
                            setEditing({ ...editing, sortOrder: Number(e.target.value) })
                          }
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs tabular-nums"
                        />
                      </FormField>

                      <FormField label="Hẹn lịch xuất bản (tùy chọn)">
                        <input
                          type="datetime-local"
                          value={editing.scheduledAt?.slice(0, 16) ?? ''}
                          onChange={(e) => setEditing({ ...editing, scheduledAt: e.target.value })}
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                        />
                      </FormField>

                      <FormField
                        label="Thẻ từ khóa (phân cách bằng dấu phẩy)"
                        className="sm:col-span-2"
                      >
                        <input
                          value={editing.keywordsText ?? ''}
                          onChange={(e) => setEditing({ ...editing, keywordsText: e.target.value })}
                          placeholder="máy khoan pin, milwaukee m18, hướng dẫn chọn máy"
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                        />
                      </FormField>

                      <FormField label="Tiêu đề SEO (Title tag)" className="sm:col-span-2">
                        <input
                          value={editing.seo?.seoTitle ?? ''}
                          onChange={(e) => {
                            const base =
                              editing.seo ??
                              defaultArticleSeo(
                                editing.title ?? '',
                                editing.slug ?? '',
                                editing.summary ?? ''
                              );
                            setEditing({
                              ...editing,
                              seo: { ...base, seoTitle: e.target.value },
                            });
                          }}
                          placeholder={editing.title || 'Tiêu đề hiển thị trên Google'}
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                        />
                      </FormField>

                      <FormField label="Mô tả SEO (Meta description)" className="sm:col-span-2">
                        <textarea
                          rows={2}
                          value={editing.seo?.metaDescription ?? ''}
                          onChange={(e) => {
                            const base =
                              editing.seo ??
                              defaultArticleSeo(
                                editing.title ?? '',
                                editing.slug ?? '',
                                editing.summary ?? ''
                              );
                            setEditing({
                              ...editing,
                              seo: { ...base, metaDescription: e.target.value },
                            });
                          }}
                          placeholder={editing.summary || 'Mô tả ngắn chuẩn SEO...'}
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-xs"
                        />
                      </FormField>
                    </div>
                  </CollapsibleSection>

                  <WhereDisplayedPanel
                    sourceGroup="Giao diện & Nội dung · Bài viết"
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

            {/* Unified Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  const preview = previewDraftItem();
                  if (preview) setPreviewItem(preview);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Xem trước</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={requestCloseEditor}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveArticle(false)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 cursor-pointer"
                >
                  Lưu nháp
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveArticle(true)}
                  className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu & Xuất bản'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal Xem trước bài viết */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/40 p-2.5 sm:p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-md space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <span className="text-xs font-semibold uppercase text-[#DC2626]">
                Xem trước: {CATEGORY_META[previewItem.category]?.label}
              </span>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              {previewItem.thumbnailUrl && isSafeMediaOrLinkUrl(previewItem.thumbnailUrl) && (
                <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                  <img
                    src={previewItem.thumbnailUrl}
                    alt={previewItem.title}
                    className="max-h-64 w-full object-cover"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                <span className="rounded bg-[#0F172A] px-2 py-0.5 text-[11px] font-semibold text-white">
                  {previewItem.tag}
                </span>
                <span>{previewItem.readTime}</span>
                <span>· {previewItem.authorName}</span>
                <span>· {previewItem.publishedAt}</span>
              </div>

              <h3 className="text-lg font-bold text-[#0F172A]">{previewItem.title}</h3>

              {previewItem.summary && (
                <p className="rounded-lg bg-[#F8FAFC] p-3 text-xs font-medium leading-relaxed text-[#475569]">
                  {previewItem.summary}
                </p>
              )}

              <div className="space-y-2.5 text-sm leading-relaxed text-[#0F172A]">
                {previewItem.content.length > 0 ? (
                  previewItem.content.map((para, idx) => <p key={idx}>{para}</p>)
                ) : (
                  <p className="text-xs text-[#64748B]">Chưa có nội dung chi tiết.</p>
                )}
              </div>

              {previewLinkedProducts.length > 0 && (
                <div className="border-t border-[#E2E8F0] pt-3 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                    Sản phẩm liên quan (cập nhật tự động)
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
                          <div className="text-[11px] text-[#64748B]">
                            {p.brand} · {p.sku}
                          </div>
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

      <UnsavedChangesDialog
        open={discardDialogOpen}
        onDiscard={() => {
          setDiscardDialogOpen(false);
          setEditing(null);
          setInitialSnapshot('');
        }}
        onStay={() => setDiscardDialogOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa bài viết"
        description={`Bạn chắc chắn muốn xóa bài viết "${deleteTarget?.title}"?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Xóa ${selectedIds.length} bài viết`}
        description="Các bài viết đã chọn sẽ bị xóa vĩnh viễn khỏi hệ thống."
        confirmLabel="Xóa đã chọn"
        loading={bulkProcessing}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
    </div>
  );
};
