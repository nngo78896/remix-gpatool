/**
 * @file admin_page/pages/categories/CategoriesPage.tsx
 * @description Tab A của Danh mục & Thương hiệu: cây danh mục nhiều cấp không giới hạn độ sâu,
 * kéo-thả sắp xếp thứ tự, ảnh đại diện, banner danh mục, số lượng & danh sách sản phẩm tự động, SEO và "Đang hiển thị tại".
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  FolderTree,
  GripVertical,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AdminThumbnail, ImageInputField } from '../../components/common/AdminImageField';
import { ConfirmDialog, ErrorBanner, LoadingState } from '../../components/common/AdminUi';
import { WhereDisplayedPanel } from '../../components/common/WhereDisplayedPanel';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import { AdminCategory, AdminProduct, MerchandisingZone } from '../../types/admin';
import { formatCurrencyVND, toSlug } from '../../utils/formatters';

interface CategoriesPageProps {
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
  onNavigate?: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  focusItemId?: string;
}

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
  const [editing, setEditing] = useState<Partial<AdminCategory> | null>(null);
  const [inspectCategory, setInspectCategory] = useState<AdminCategory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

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
    if (match) setEditing(match);
  }, [focusItemId, categories]);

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

  // Compute all descendant IDs per category so parent counts include products linked to children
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
        const pIds = new Set([p.categoryId, p.primaryCategoryId, ...(p.categoryIds ?? [])].filter(Boolean) as string[]);
        for (const pid of pIds) {
          if (branchIds.has(pid) || branchSlugs.has(pid)) return true;
        }
        const pSubs = [p.subCategory, ...(p.subCategories ?? [])].filter(Boolean).map((s) => toSlug(s));
        return pSubs.some((s) => branchSlugs.has(s));
      });
      map.set(cat.id, matched);
    }
    return map;
  }, [categories, descendantsByCatId, products]);

  const categoriesPagination = usePagination(orderedCategories);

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

  const handleDropOnCategory = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const list = [...orderedCategories];
    const fromIdx = list.findIndex((c) => c.id === draggedId);
    const toIdx = list.findIndex((c) => c.id === targetId);
    setDraggedId(null);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    await persistOrder(list);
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim()) return;
    try {
      const slug = editing.slug?.trim() || toSlug(editing.name);
      const payload = {
        ...editing,
        slug,
        seo: {
          seoTitle: editing.seo?.seoTitle?.trim() || `${editing.name.trim()} | GPA Tools`,
          metaDescription:
            editing.seo?.metaDescription?.trim() || editing.description?.trim() || editing.name.trim(),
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
        onToast('success', `Đã cập nhật danh mục "${editing.name}".`);
      } else {
        await adminFetch<{ item: AdminCategory }>('/categories', {
          method: 'POST',
          body: payload,
        });
        onToast('success', `Đã thêm danh mục "${editing.name}".`);
      }
      setEditing(null);
      await loadData();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu danh mục.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/categories/${deleteTarget.id}`, { method: 'DELETE' });
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      onToast('success', `Đã xóa danh mục "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa danh mục.');
    }
  };

  const editingInvalidParents = editing?.id
    ? descendantsByCatId.get(editing.id) ?? new Set([editing.id])
    : new Set<string>();

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        {!embedded ? (
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Quản lý danh mục nhiều cấp</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Hỗ trợ không giới hạn cấp danh mục, kéo thả sắp xếp thứ tự, ảnh banner, bộ lọc và SEO.
            </p>
          </div>
        ) : (
          <p className="text-xs text-[#64748B]">
            Kéo thả biểu tượng nắm (≡) để sắp xếp thứ tự hiển thị. Không giới hạn độ sâu danh mục cha - con.
          </p>
        )}
        {can('categories', 'create') && (
          <button
            type="button"
            onClick={() =>
              setEditing({
                name: '',
                slug: '',
                parentId: null,
                sortOrder: categories.length + 1,
                imageUrl: '',
                bannerUrl: '',
                description: '',
                attributeFilters: ['Thương hiệu', 'Khoảng giá'],
                isVisible: true,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm danh mục</span>
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading ? (
        <LoadingState />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
              <thead className="bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <tr>
                  <th className="w-10 px-2 py-2.5 text-center">Sắp xếp</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Ảnh</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Danh mục</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Đường dẫn</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Sản phẩm</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Thứ tự</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Hiển thị</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F4F5]">
                {categoriesPagination.pagedItems.map((cat) => {
                  const linkedCount = (linkedProductsByCategoryId.get(cat.id) ?? []).length;
                  const editableOrder = can('categories', 'edit');
                  return (
                    <tr
                      key={cat.id}
                      draggable={editableOrder}
                      onDragStart={() => setDraggedId(cat.id)}
                      onDragOver={(e) => {
                        if (editableOrder) e.preventDefault();
                      }}
                      onDrop={() => {
                        if (editableOrder) void handleDropOnCategory(cat.id);
                      }}
                      className={`hover:bg-[#FAFAFA] ${
                        draggedId === cat.id ? 'opacity-50 bg-[#FEF2F2]' : ''
                      }`}
                    >
                      <td className="px-2 py-2.5 text-center">
                        {editableOrder ? (
                          <div className="inline-flex items-center gap-0.5 text-[#71717A]">
                            <GripVertical className="h-4 w-4 cursor-grab" />
                            <button
                              type="button"
                              onClick={() => void handleMoveStep(cat.id, -1)}
                              title="Đưa lên"
                              className="rounded p-0.5 hover:bg-[#E4E4E7] cursor-pointer"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleMoveStep(cat.id, 1)}
                              title="Đưa xuống"
                              className="rounded p-0.5 hover:bg-[#E4E4E7] cursor-pointer"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <AdminThumbnail src={cat.imageUrl} alt={cat.name} size="sm" />
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <div
                          className="flex items-center gap-2"
                          style={{ paddingLeft: `${Math.min(6, Math.max(0, cat.level - 1)) * 18}px` }}
                        >
                          <FolderTree
                            className={`h-4 w-4 shrink-0 ${
                              cat.level === 1 ? 'text-[#DC2626]' : 'text-[#71717A]'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className={cat.level === 1 ? 'font-semibold text-[#0A0A0A]' : 'font-medium text-[#3F3F46]'}>
                              {cat.name}{' '}
                              <span className="ml-1 text-[10px] font-normal text-[#94A3B8]">
                                (Cấp {cat.level})
                              </span>
                            </div>
                            <div className="max-w-[180px] sm:max-w-md truncate text-[11px] text-[#71717A]">
                              {cat.description || 'Chưa có mô tả'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 font-mono text-[11px] text-[#52525B]">
                        /{cat.slug}
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setInspectCategory(cat)}
                          className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-semibold text-[#0A0A0A] hover:border-[#DC2626] hover:text-[#DC2626] tabular-nums cursor-pointer"
                        >
                          <span>{linkedCount} SP</span>
                          <Eye className="h-3 w-3" />
                        </button>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center tabular-nums">
                        {cat.sortOrder}
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">
                        <span
                          className={`whitespace-nowrap rounded-md border px-2 py-0.5 font-medium ${
                            cat.isVisible
                              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                              : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]'
                          }`}
                        >
                          {cat.isVisible ? 'Hiển thị' : 'Đang ẩn'}
                        </span>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">
                        <div className="inline-flex gap-1">
                          {can('categories', 'edit') && (
                            <button
                              type="button"
                              onClick={() => setEditing(cat)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                              title="Chỉnh sửa danh mục"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('categories', 'delete') && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(cat)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                              title="Xóa danh mục"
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
            page={categoriesPagination.page}
            pageSize={categoriesPagination.pageSize}
            totalItems={categoriesPagination.totalItems}
            onPageChange={categoriesPagination.setPage}
            unitLabel="danh mục"
          />
        </div>
      )}

      {/* Modal Chỉnh sửa Danh mục */}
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
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-2xl space-y-3.5 sm:space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h2 className="text-sm sm:text-base font-bold text-[#0A0A0A]">
                {editing.id ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>

            <label className="block">
              <span className="mb-1 block font-medium">Tên danh mục *</span>
              <input
                required
                value={editing.name ?? ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block font-medium">Danh mục cha (không giới hạn cấp)</span>
                <select
                  value={editing.parentId ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, parentId: e.target.value || null })
                  }
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2"
                >
                  <option value="">Cấp 1 (Danh mục gốc)</option>
                  {orderedCategories
                    .filter((c) => !editingInvalidParents.has(c.id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.level > 1 ? `${'— '.repeat(Math.min(5, c.level - 1))}${c.name}` : c.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Thứ tự sắp xếp</span>
                <input
                  type="number"
                  value={editing.sortOrder ?? 1}
                  onChange={(e) =>
                    setEditing({ ...editing, sortOrder: Number(e.target.value) })
                  }
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block font-medium">Slug đường dẫn</span>
              <input
                value={editing.slug ?? ''}
                placeholder="Tự động tạo từ tên nếu để trống"
                onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 font-mono"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

            <label className="block">
              <span className="mb-1 block font-medium">Bộ lọc thuộc tính (phân cách bởi dấu phẩy)</span>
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
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
              />
            </label>

            <label className="block">
              <span className="mb-1 block font-medium">Mô tả danh mục</span>
              <textarea
                rows={2}
                value={editing.description ?? ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full rounded-lg border border-[#D4D4D8] p-2.5"
              />
            </label>

            <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-2.5">
              <div className="font-semibold text-[#0A0A0A]">Cấu hình SEO danh mục</div>
              <label className="block">
                <span className="mb-1 block font-medium text-[#52525B]">SEO Title</span>
                <input
                  value={editing.seo?.seoTitle ?? ''}
                  placeholder={`${editing.name || 'Danh mục'} | GPA Tools`}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      seo: { ...(editing.seo ?? ({} as AdminCategory['seo'])), seoTitle: e.target.value },
                    })
                  }
                  className="h-8 w-full rounded-lg border border-[#D4D4D8] bg-white px-2.5"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium text-[#52525B]">Meta Description</span>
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
                  className="w-full rounded-lg border border-[#D4D4D8] bg-white p-2"
                />
              </label>
            </div>

            {editing.id && (
              <WhereDisplayedPanel
                sourceGroup="Danh mục & Thương hiệu · Tab Danh mục"
                isActive={editing.isVisible ?? true}
                statusText={editing.isVisible ? 'Đang hiển thị trên website' : 'Đang ẩn khỏi website'}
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

            <label className="flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={editing.isVisible ?? true}
                onChange={(e) => setEditing({ ...editing, isVisible: e.target.checked })}
                className="h-4 w-4 accent-[#DC2626]"
              />
              <span>Hiển thị trên website</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
              >
                Lưu danh mục
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Xem danh sách sản phẩm tự động lấy theo danh mục */}
      {inspectCategory && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4"
          onClick={() => setInspectCategory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#0A0A0A]">
                  Sản phẩm thuộc danh mục: {inspectCategory.name}
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Hệ thống tự động gom sản phẩm gắn trực tiếp vào danh mục này và các danh mục con.
                </p>
              </div>
              <button type="button" onClick={() => setInspectCategory(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#64748B]" />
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa danh mục"
        description={`Xóa danh mục "${deleteTarget?.name}"? Các sản phẩm thuộc danh mục này vẫn được giữ nguyên trong kho.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
