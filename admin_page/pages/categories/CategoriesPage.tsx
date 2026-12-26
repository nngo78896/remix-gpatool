/**
 * @file admin_page/pages/categories/CategoriesPage.tsx
 * @description Quản lý danh mục nhiều cấp: lọc & tìm kiếm, chọn hàng loạt, tùy chỉnh cột,
 * sắp xếp thứ tự hiển thị, form 2 tab chuẩn hóa có xem trước và cảnh báo thay đổi chưa lưu.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  FolderTree,
  Plus,
  Search,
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
  StatusBadge,
  ToggleSwitch,
  UnsavedChangesDialog,
  useBeforeUnloadWarning,
} from '../../components/common/AdminUi';
import { WhereDisplayedPanel } from '../../components/common/WhereDisplayedPanel';
import { DataTable, DataTableColumn } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import { AdminCategory, AdminProduct, MerchandisingZone } from '../../types/admin';
import { formatCurrencyVND, normalizeTextVN, toSlug } from '../../utils/formatters';

interface CategoriesPageProps {
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
  onNavigate?: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  focusItemId?: string;
}

type CategoryModalTab = 'basic' | 'seo_where';

export const CategoriesPage: React.FC<CategoriesPageProps> = ({
  onToast,
  embedded = false,
  onNavigate,
  focusItemId,
}) => {
  const { can } = useAdminAuth();
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [zones, setZones] = useState<MerchandisingZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search, filter & bulk selection
  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'visible' | 'hidden'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Add / Edit modal with dirty guard
  const [editing, setEditing] = useState<Partial<AdminCategory> | null>(null);
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [modalTab, setModalTab] = useState<CategoryModalTab>('basic');
  const [saving, setSaving] = useState(false);

  // Preview & Delete dialogs
  const [inspectCategory, setInspectCategory] = useState<AdminCategory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const isDirty = useMemo(() => {
    if (!editing || !initialSnapshot) return false;
    return JSON.stringify(editing) !== initialSnapshot;
  }, [editing, initialSnapshot]);

  useBeforeUnloadWarning(isDirty);

  const openEditor = useCallback((cat?: Partial<AdminCategory>) => {
    const draft: Partial<AdminCategory> = cat
      ? { ...cat }
      : {
          name: '',
          slug: '',
          parentId: null,
          sortOrder: categories.length + 1,
          imageUrl: '',
          bannerUrl: '',
          description: '',
          attributeFilters: ['Thương hiệu', 'Khoảng giá'],
          isVisible: true,
        };
    setModalTab('basic');
    setEditing(draft);
    setInitialSnapshot(JSON.stringify(draft));
  }, [categories.length]);

  const requestCloseEditor = useCallback(() => {
    if (isDirty) {
      setDiscardDialogOpen(true);
    } else {
      setEditing(null);
      setInitialSnapshot('');
    }
  }, [isDirty]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [catRes, prodRes, zoneRes] = await Promise.all([
        adminFetch<{ items: AdminCategory[] }>('/categories'),
        adminFetch<{ items: AdminProduct[] }>('/products').catch(() => ({ items: [] as AdminProduct[] })),
        adminFetch<{ items: MerchandisingZone[] }>('/merchandising').catch(() => ({
          items: [] as MerchandisingZone[],
        })),
      ]);
      setCategories(catRes.items);
      setProducts(prodRes.items);
      setZones(zoneRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh mục.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!focusItemId || categories.length === 0) return;
    const match = categories.find((c) => c.id === focusItemId);
    if (match) openEditor(match);
  }, [focusItemId, categories, openEditor]);

  const orderedCategories = useMemo(() => {
    const byParent = new Map<string | null, AdminCategory[]>();
    for (const c of categories) {
      const key = c.parentId ?? null;
      byParent.set(key, [...(byParent.get(key) ?? []), c]);
    }
    for (const list of byParent.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder);
    }

    const result: AdminCategory[] = [];
    const visited = new Set<string>();
    const visit = (parentId: string | null) => {
      const children = byParent.get(parentId) ?? [];
      for (const node of children) {
        if (visited.has(node.id)) continue;
        visited.add(node.id);
        result.push(node);
        visit(node.id);
      }
    };
    visit(null);

    const orphans = categories.filter((c) => !visited.has(c.id));
    return [...result, ...orphans];
  }, [categories]);

  const descendantsByCatId = useMemo(() => {
    const childrenMap = new Map<string, string[]>();
    for (const c of categories) {
      if (c.parentId) {
        childrenMap.set(c.parentId, [...(childrenMap.get(c.parentId) ?? []), c.id]);
      }
    }
    const result = new Map<string, Set<string>>();
    const collect = (id: string, seen: Set<string>): Set<string> => {
      if (seen.has(id)) return seen;
      seen.add(id);
      for (const childId of childrenMap.get(id) ?? []) {
        collect(childId, seen);
      }
      return seen;
    };
    for (const c of categories) {
      result.set(c.id, collect(c.id, new Set()));
    }
    return result;
  }, [categories]);

  const linkedProductsByCategoryId = useMemo(() => {
    const map = new Map<string, AdminProduct[]>();
    for (const cat of categories) {
      const branchIds = descendantsByCatId.get(cat.id) ?? new Set([cat.id]);
      const branchSlugs = new Set<string>();
      for (const cid of branchIds) {
        const node = categories.find((x) => x.id === cid);
        if (node) {
          branchSlugs.add(toSlug(node.slug || node.name));
          branchSlugs.add(node.id);
        }
      }
      const matched = products.filter((p) => {
        const pIds = new Set(
          [p.categoryId, p.primaryCategoryId, ...(p.categoryIds ?? [])].filter(Boolean) as string[]
        );
        for (const pid of pIds) {
          if (branchIds.has(pid) || branchSlugs.has(pid)) return true;
        }
        const pSubs = [p.subCategory, ...(p.subCategories ?? [])]
          .filter(Boolean)
          .map((s) => toSlug(s));
        return pSubs.some((s) => branchSlugs.has(s));
      });
      map.set(cat.id, matched);
    }
    return map;
  }, [categories, descendantsByCatId, products]);

  const filteredCategories = useMemo(() => {
    const q = normalizeTextVN(search);
    return orderedCategories.filter((cat) => {
      if (visibilityFilter === 'visible' && !cat.isVisible) return false;
      if (visibilityFilter === 'hidden' && cat.isVisible) return false;
      if (!q) return true;
      return normalizeTextVN(`${cat.name} ${cat.slug} ${cat.description ?? ''}`).includes(q);
    });
  }, [orderedCategories, search, visibilityFilter]);

  const categoriesPagination = usePagination(filteredCategories);

  useEffect(() => {
    categoriesPagination.setPage(1);
  }, [search, visibilityFilter, categoriesPagination.setPage]);

  const persistOrder = async (nextOrdered: AdminCategory[]) => {
    const updated = nextOrdered.map((cat, idx) => ({ ...cat, sortOrder: idx + 1 }));
    setCategories(updated);
    try {
      await adminFetch('/categories/reorder', {
        method: 'PATCH',
        body: { orderedIds: updated.map((c) => c.id) },
      });
      onToast('success', 'Đã lưu thứ tự hiển thị danh mục.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu thứ tự danh mục.');
      void loadData();
    }
  };

  const handleMoveStep = async (catId: string, delta: -1 | 1) => {
    const list = [...orderedCategories];
    const idx = list.findIndex((c) => c.id === catId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= list.length) return;
    const [moved] = list.splice(idx, 1);
    list.splice(nextIdx, 0, moved);
    await persistOrder(list);
  };

  const saveCategory = async (visibleState?: boolean) => {
    if (!editing?.name?.trim()) {
      setModalTab('basic');
      onToast('error', 'Vui lòng nhập tên danh mục.');
      return;
    }
    setSaving(true);
    try {
      const slug = editing.slug?.trim() || toSlug(editing.name);
      const nextVisible = visibleState ?? editing.isVisible ?? true;
      const payload = {
        ...editing,
        name: editing.name.trim(),
        slug,
        isVisible: nextVisible,
        seo: {
          seoTitle: editing.seo?.seoTitle?.trim() || `${editing.name.trim()} | GPA Tools`,
          metaDescription:
            editing.seo?.metaDescription?.trim() ||
            editing.description?.trim() ||
            editing.name.trim(),
          slug,
          canonicalUrl: `/${slug}`,
          metaRobots: editing.seo?.metaRobots ?? 'index,follow',
          focusKeywords:
            editing.seo?.focusKeywords && editing.seo.focusKeywords.length > 0
              ? editing.seo.focusKeywords
              : [editing.name.trim()],
          ogTitle: editing.seo?.ogTitle?.trim() || editing.name.trim(),
          ogDescription: editing.seo?.ogDescription?.trim() || editing.description?.trim() || '',
          ogImage: editing.seo?.ogImage?.trim() || editing.bannerUrl || editing.imageUrl || '',
          imageAlt: editing.seo?.imageAlt?.trim() || editing.name.trim(),
          schemaType: editing.seo?.schemaType ?? 'CollectionPage',
        },
      };
      if (editing.id) {
        await adminFetch<{ item: AdminCategory }>(`/categories/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
        onToast(
          'success',
          nextVisible
            ? `Đã lưu & hiển thị danh mục "${editing.name}".`
            : `Đã lưu nháp danh mục "${editing.name}".`
        );
      } else {
        await adminFetch<{ item: AdminCategory }>('/categories', {
          method: 'POST',
          body: payload,
        });
        onToast(
          'success',
          nextVisible
            ? `Đã tạo danh mục "${editing.name}".`
            : `Đã tạo bản nháp danh mục "${editing.name}".`
        );
      }
      setEditing(null);
      setInitialSnapshot('');
      await loadData();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu danh mục.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/categories/${deleteTarget.id}`, { method: 'DELETE' });
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      onToast('success', `Đã xóa danh mục "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa danh mục.');
    }
  };

  const handleToggleVisible = async (cat: AdminCategory) => {
    const nextVisible = !cat.isVisible;
    try {
      await adminFetch(`/categories/${cat.id}`, {
        method: 'PUT',
        body: { isVisible: nextVisible },
      });
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, isVisible: nextVisible } : c))
      );
      onToast(
        'success',
        nextVisible ? `Đã bật hiển thị "${cat.name}".` : `Đã tắt hiển thị "${cat.name}".`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đổi trạng thái hiển thị.');
    }
  };

  const handleBulkVisibility = async (isVisible: boolean) => {
    if (selectedIds.length === 0) return;
    setBulkProcessing(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          adminFetch(`/categories/${id}`, {
            method: 'PUT',
            body: { isVisible },
          })
        )
      );
      setCategories((prev) =>
        prev.map((c) => (selectedIds.includes(c.id) ? { ...c, isVisible } : c))
      );
      onToast(
        'success',
        `Đã ${isVisible ? 'bật hiển thị' : 'chuyển sang ẩn'} ${selectedIds.length} danh mục.`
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
      await Promise.all(selectedIds.map((id) => adminFetch(`/categories/${id}`, { method: 'DELETE' })));
      setCategories((prev) => prev.filter((c) => !selectedIds.includes(c.id)));
      onToast('success', `Đã xóa ${selectedIds.length} danh mục đã chọn.`);
      setSelectedIds([]);
      setBulkDeleteConfirm(false);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa hàng loạt danh mục.');
    } finally {
      setBulkProcessing(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllOnPage = () => {
    const pageIds = categoriesPagination.pagedItems.map((c) => c.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    setSelectedIds((prev) =>
      allSelected ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds]))
    );
  };

  const editingInvalidParents = editing?.id
    ? descendantsByCatId.get(editing.id) ?? new Set([editing.id])
    : new Set<string>();

  const columns: DataTableColumn<AdminCategory>[] = [
    {
      key: 'reorder',
      header: 'Sắp xếp',
      align: 'center',
      widthClass: 'w-24',
      render: (cat) =>
        can('categories', 'edit') ? (
          <div className="inline-flex items-center gap-1 text-[#64748B]">
            <button
              type="button"
              onClick={() => void handleMoveStep(cat.id, -1)}
              title="Đưa lên"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] bg-white hover:border-[#0F172A] hover:text-[#0F172A] cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleMoveStep(cat.id, 1)}
              title="Đưa xuống"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] bg-white hover:border-[#0F172A] hover:text-[#0F172A] cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-[#94A3B8]">—</span>
        ),
    },
    {
      key: 'name',
      header: 'Danh mục',
      render: (cat) => (
        <div
          className="flex items-center gap-3"
          style={{ paddingLeft: `${Math.min(5, Math.max(0, cat.level - 1)) * 18}px` }}
        >
          <AdminThumbnail src={cat.imageUrl} alt={cat.name} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <FolderTree
                className={`h-3.5 w-3.5 shrink-0 ${
                  cat.level === 1 ? 'text-[#DC2626]' : 'text-[#94A3B8]'
                }`}
              />
              <span
                className={`truncate ${
                  cat.level === 1 ? 'font-semibold text-[#0F172A]' : 'font-medium text-[#334155]'
                }`}
              >
                {cat.name}
              </span>
              <span className="shrink-0 text-[11px] font-normal text-[#94A3B8]">
                (Cấp {cat.level})
              </span>
            </div>
            <div className="mt-0.5 max-w-[260px] truncate text-[11px] text-[#64748B]">
              {cat.description || 'Chưa có mô tả'}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'slug',
      header: 'Đường dẫn',
      optional: true,
      render: (cat) => (
        <span className="font-mono text-[11px] text-[#475569]">/{cat.slug}</span>
      ),
    },
    {
      key: 'products',
      header: 'Sản phẩm',
      align: 'center',
      render: (cat) => {
        const linkedCount = (linkedProductsByCategoryId.get(cat.id) ?? []).length;
        return (
          <button
            type="button"
            onClick={() => setInspectCategory(cat)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] tabular-nums cursor-pointer whitespace-nowrap"
          >
            <span>{linkedCount} SP</span>
          </button>
        );
      },
    },
    {
      key: 'sortOrder',
      header: 'Thứ tự',
      align: 'center',
      optional: true,
      defaultHidden: true,
      render: (cat) => <span className="tabular-nums text-[#475569]">#{cat.sortOrder}</span>,
    },
    {
      key: 'status',
      header: 'Hiển thị',
      align: 'center',
      render: (cat) =>
        can('categories', 'edit') ? (
          <ToggleSwitch
            checked={cat.isVisible}
            onChange={() => void handleToggleVisible(cat)}
            label={cat.isVisible ? 'Bật' : 'Tắt'}
            title={cat.isVisible ? 'Tắt hiển thị danh mục' : 'Bật hiển thị danh mục'}
          />
        ) : (
          <StatusBadge
            tone={cat.isVisible ? 'active' : 'hidden'}
            label={cat.isVisible ? 'Đang hoạt động' : 'Đang ẩn'}
          />
        ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      render: (cat) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setInspectCategory(cat)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5 text-[#64748B]" />
            <span>Xem</span>
          </button>
          {can('categories', 'edit') && (
            <button
              type="button"
              onClick={() => openEditor(cat)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Sửa</span>
            </button>
          )}
          {can('categories', 'delete') && (
            <button
              type="button"
              onClick={() => setDeleteTarget(cat)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  const previewTargetFromEditor: AdminCategory | null = editing
    ? {
        id: editing.id || 'preview',
        name: editing.name?.trim() || 'Danh mục mới',
        slug: editing.slug?.trim() || toSlug(editing.name || 'danh-muc-moi'),
        parentId: editing.parentId ?? null,
        level: editing.level ?? 1,
        sortOrder: editing.sortOrder ?? 1,
        imageUrl: editing.imageUrl ?? '',
        bannerUrl: editing.bannerUrl ?? '',
        description: editing.description ?? '',
        attributeFilters: editing.attributeFilters ?? [],
        isVisible: editing.isVisible ?? true,
        seo: editing.seo ?? ({} as AdminCategory['seo']),
        updatedAt: editing.updatedAt ?? new Date().toISOString(),
      }
    : null;

  return (
    <div className="space-y-4">
      {!embedded ? (
        <AdminPageHeader
          title="Quản lý danh mục nhiều cấp"
          subtitle="Sắp xếp cây danh mục cha - con, ảnh đại diện, bộ lọc thuộc tính và liên kết sản phẩm tự động."
          actions={
            can('categories', 'create') && (
              <button
                type="button"
                onClick={() => openEditor()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm danh mục</span>
              </button>
            )
          }
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-xs text-[#64748B]">
            Dùng mũi tên lên/xuống ở cột Sắp xếp để đổi thứ tự hiển thị danh mục trên menu.
          </p>
          {can('categories', 'create') && (
            <button
              type="button"
              onClick={() => openEditor()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm danh mục</span>
            </button>
          )}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên danh mục, đường dẫn, mô tả..."
            className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white pr-3 pl-9 text-xs text-[#0F172A] focus:border-[#DC2626] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'visible', label: 'Đang hoạt động' },
              { id: 'hidden', label: 'Đang ẩn' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setVisibilityFilter(f.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                visibilityFilter === f.id
                  ? 'border-[#0F172A] bg-[#0F172A] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk actions bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#0F172A]">
            Đã chọn <strong className="text-[#DC2626]">{selectedIds.length}</strong> danh mục
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {can('categories', 'edit') && (
              <>
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => void handleBulkVisibility(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Hiển thị hàng loạt</span>
                </button>
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => void handleBulkVisibility(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Ẩn hàng loạt</span>
                </button>
              </>
            )}
            {can('categories', 'delete') && (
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
        <LoadingState />
      ) : (
        <DataTable
          tableId="categories"
          rows={categoriesPagination.pagedItems}
          columns={columns}
          page={categoriesPagination.page}
          pageSize={categoriesPagination.pageSize}
          totalItems={categoriesPagination.totalItems}
          onPageChange={categoriesPagination.setPage}
          unitLabel="danh mục"
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onToggleSelectAll={toggleSelectAllOnPage}
          toolbarLeft={
            <span className="tabular-nums">
              Tổng cộng <strong className="text-[#0F172A]">{filteredCategories.length}</strong> danh mục
            </span>
          }
          emptyTitle="Không tìm thấy danh mục phù hợp"
          emptySubtitle="Thử đổi bộ lọc trạng thái hoặc nhấn Thêm danh mục mới."
          mobileCardRender={(cat, isSelected, toggle) => {
            const linkedCount = (linkedProductsByCategoryId.get(cat.id) ?? []).length;
            return (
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
                  <AdminThumbnail src={cat.imageUrl} alt={cat.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[#0F172A] truncate">
                        {cat.name} (Cấp {cat.level})
                      </span>
                      {can('categories', 'edit') ? (
                        <ToggleSwitch
                          checked={cat.isVisible}
                          onChange={() => void handleToggleVisible(cat)}
                          label={cat.isVisible ? 'Bật' : 'Tắt'}
                        />
                      ) : (
                        <StatusBadge
                          tone={cat.isVisible ? 'active' : 'hidden'}
                          label={cat.isVisible ? 'Hoạt động' : 'Đang ẩn'}
                        />
                      )}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#64748B] truncate">
                      /{cat.slug} · {linkedCount} SP
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setInspectCategory(cat)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-medium text-[#0F172A] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Xem</span>
                  </button>
                  {can('categories', 'edit') && (
                    <button
                      type="button"
                      onClick={() => openEditor(cat)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-medium text-[#0F172A] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Sửa</span>
                    </button>
                  )}
                  {can('categories', 'delete') && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cat)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] px-2.5 text-xs font-medium text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </div>
            );
          }}
        />
      )}

      {/* Modal Thêm / Chỉnh sửa Danh mục (2 tab + Xem trước + Cảnh báo chưa lưu) */}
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
              void saveCategory();
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-md text-xs"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {editing.id ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Danh mục nhiều cấp tự động gom sản phẩm thuộc cấp con vào trang danh mục cha.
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

            {/* Tabs */}
            <div className="flex items-center gap-1 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-2">
              {(
                [
                  { id: 'basic', label: '1. Thông tin cơ bản' },
                  { id: 'seo_where', label: '2. SEO & Nơi hiển thị' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModalTab(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    modalTab === tab.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#64748B] hover:bg-white hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {modalTab === 'basic' && (
                <>
                  <FormField label="Tên danh mục" required>
                    <input
                      required
                      value={editing.name ?? ''}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      placeholder="Ví dụ: Máy khoan pin công trình"
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#DC2626] focus:outline-none"
                    />
                  </FormField>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <FormField
                      label="Danh mục cha"
                      helperText="Chọn 'Cấp 1' để tạo danh mục gốc, hoặc chọn danh mục cha để lồng nhiều cấp."
                    >
                      <select
                        value={editing.parentId ?? ''}
                        onChange={(e) =>
                          setEditing({ ...editing, parentId: e.target.value || null })
                        }
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
                      >
                        <option value="">Cấp 1 (Danh mục gốc)</option>
                        {orderedCategories
                          .filter((c) => !editingInvalidParents.has(c.id))
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.level > 1
                                ? `${'— '.repeat(Math.min(5, c.level - 1))}${c.name}`
                                : c.name}
                            </option>
                          ))}
                      </select>
                    </FormField>

                    <FormField
                      label="Thứ tự sắp xếp"
                      helperText="Số nhỏ hơn sẽ hiển thị trước trên thanh điều hướng."
                    >
                      <input
                        type="number"
                        value={editing.sortOrder ?? 1}
                        onChange={(e) =>
                          setEditing({ ...editing, sortOrder: Number(e.target.value) })
                        }
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs tabular-nums text-[#0F172A]"
                      />
                    </FormField>
                  </div>

                  <FormField
                    label="Đường dẫn URL (Slug)"
                    helperText="Để trống hệ thống sẽ tự tạo từ tên danh mục."
                  >
                    <input
                      value={editing.slug ?? ''}
                      placeholder="tu-dong-tao-neu-de-trong"
                      onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-xs text-[#0F172A]"
                    />
                  </FormField>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <ImageInputField
                      label="Ảnh đại diện danh mục"
                      value={editing.imageUrl ?? ''}
                      onChange={(url) => setEditing({ ...editing, imageUrl: url })}
                      onErrorToast={(msg) => onToast('error', msg)}
                    />
                    <ImageInputField
                      label="Banner đầu trang danh mục"
                      value={editing.bannerUrl ?? ''}
                      onChange={(url) => setEditing({ ...editing, bannerUrl: url })}
                      onErrorToast={(msg) => onToast('error', msg)}
                    />
                  </div>

                  <FormField
                    label="Bộ lọc thuộc tính"
                    helperText="Ngăn cách các bộ lọc bởi dấu phẩy (ví dụ: Thương hiệu, Điện áp, Khoảng giá)."
                  >
                    <input
                      value={(editing.attributeFilters ?? []).join(', ')}
                      placeholder="Thương hiệu, Điện áp, Công suất, Khoảng giá"
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          attributeFilters: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                    />
                  </FormField>

                  <FormField label="Mô tả danh mục">
                    <textarea
                      rows={2}
                      value={editing.description ?? ''}
                      onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-xs text-[#0F172A]"
                    />
                  </FormField>
                </>
              )}

              {modalTab === 'seo_where' && (
                <>
                  <CollapsibleSection
                    title="Cấu hình SEO danh mục (nâng cao)"
                    subtitle="Tùy chỉnh thẻ Title và Meta Description cho công cụ tìm kiếm"
                  >
                    <FormField label="SEO Title">
                      <input
                        value={editing.seo?.seoTitle ?? ''}
                        placeholder={`${editing.name || 'Danh mục'} | GPA Tools`}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            seo: {
                              ...(editing.seo ?? ({} as AdminCategory['seo'])),
                              seoTitle: e.target.value,
                            },
                          })
                        }
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                      />
                    </FormField>
                    <FormField label="Meta Description">
                      <textarea
                        rows={2}
                        value={editing.seo?.metaDescription ?? ''}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            seo: {
                              ...(editing.seo ?? ({} as AdminCategory['seo'])),
                              metaDescription: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-xs"
                      />
                    </FormField>
                  </CollapsibleSection>

                  {editing.id && (
                    <WhereDisplayedPanel
                      sourceGroup="Danh mục & Thương hiệu · Danh mục"
                      isActive={editing.isVisible ?? true}
                      statusText={
                        editing.isVisible ? 'Đang hiển thị trên website' : 'Đang ẩn khỏi website'
                      }
                      warningText={
                        !editing.isVisible
                          ? 'Danh mục này đang ẩn nên sẽ không xuất hiện trên menu và trang danh mục công khai.'
                          : undefined
                      }
                      locations={[
                        {
                          id: `cat-url-${editing.id}`,
                          groupLabel: 'Trang danh mục công khai',
                          title: `/${editing.slug || toSlug(editing.name || '')}`,
                          subtitle: `Tự động lấy ${(linkedProductsByCategoryId.get(editing.id) ?? []).length} sản phẩm thuộc danh mục`,
                        },
                        ...zones
                          .filter((z) => z.targetCategoryId === editing.id)
                          .map((z) => ({
                            id: `zone-${z.id}`,
                            groupLabel: 'Bố cục website',
                            title: z.title,
                            subtitle: z.isEnabled ? 'Đang bật' : 'Đang tắt',
                            onJump: onNavigate
                              ? () => {
                                  setEditing(null);
                                  onNavigate('/admin/content', { tab: 'layout', itemId: z.id });
                                }
                              : undefined,
                          })),
                      ]}
                    />
                  )}
                </>
              )}
            </div>

            {/* Unified Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <div className="flex items-center gap-2">
                {previewTargetFromEditor && editing.id && (
                  <button
                    type="button"
                    onClick={() => setInspectCategory(previewTargetFromEditor)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Xem trước</span>
                  </button>
                )}
              </div>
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
                  onClick={() => void saveCategory(false)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 cursor-pointer"
                >
                  Lưu nháp
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveCategory(true)}
                  className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu & Hiển thị'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal Xem danh sách sản phẩm thuộc danh mục */}
      {inspectCategory && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/40 p-3 sm:p-4"
          onClick={() => setInspectCategory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-md text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Xem trước danh mục: {inspectCategory.name}
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Tự động gom sản phẩm gắn trực tiếp vào danh mục này và các cấp con.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectCategory(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9] p-4">
              {(linkedProductsByCategoryId.get(inspectCategory.id) ?? []).length === 0 ? (
                <p className="py-8 text-center text-[#64748B]">
                  Chưa có sản phẩm nào được gắn vào danh mục này.
                </p>
              ) : (
                (linkedProductsByCategoryId.get(inspectCategory.id) ?? []).map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AdminThumbnail src={p.imageUrl} alt={p.name} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#0F172A]">{p.name}</div>
                        <div className="text-[11px] text-[#64748B] tabular-nums">
                          {p.sku} · {formatCurrencyVND(p.price)} ·{' '}
                          {p.isPublished ? 'Đang bán' : 'Đang ẩn'}
                        </div>
                      </div>
                    </div>
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => {
                          setInspectCategory(null);
                          onNavigate('/admin/products', { itemId: p.id });
                        }}
                        className="shrink-0 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                      >
                        Mở sản phẩm
                      </button>
                    )}
                  </div>
                ))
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
        title="Xác nhận xóa danh mục"
        description={`Xóa danh mục "${deleteTarget?.name}"? Các sản phẩm thuộc danh mục này vẫn được giữ nguyên trong kho.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Xóa ${selectedIds.length} danh mục`}
        description="Các danh mục đã chọn sẽ bị xóa khỏi hệ thống. Sản phẩm vẫn được giữ nguyên."
        confirmLabel="Xóa đã chọn"
        loading={bulkProcessing}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
    </div>
  );
};
