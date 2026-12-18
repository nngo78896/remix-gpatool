/**
 * @file admin_page/pages/brands/BrandsPage.tsx
 * @description Quản lý Thương hiệu: tìm kiếm & lọc, chọn hàng loạt, tùy chỉnh cột,
 * form 2 tab gọn gàng có Xem trước trang hãng và cảnh báo chưa lưu.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Eye, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { AdminThumbnail, ImageInputField } from '../../components/common/AdminImageField';
import {
  AdminPageHeader,
  CollapsibleSection,
  ConfirmDialog,
  ErrorBanner,
  FormField,
  LoadingState,
  StatusBadge,
  UnsavedChangesDialog,
  useBeforeUnloadWarning,
} from '../../components/common/AdminUi';
import { WhereDisplayedPanel } from '../../components/common/WhereDisplayedPanel';
import { DataTable, DataTableColumn } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import { AdminBrand, AdminProduct, MerchandisingZone } from '../../types/admin';
import { formatCurrencyVND, normalizeTextVN, toSlug } from '../../utils/formatters';

interface BrandsPageProps {
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
  onNavigate?: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  focusItemId?: string;
}

type BrandModalTab = 'basic' | 'seo_where';

export const BrandsPage: React.FC<BrandsPageProps> = ({
  onToast,
  embedded = false,
  onNavigate,
  focusItemId,
}) => {
  const { can } = useAdminAuth();
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [zones, setZones] = useState<MerchandisingZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search, filter & bulk selection
  const [search, setSearch] = useState('');
  const [featuredFilter, setFeaturedFilter] = useState<'all' | 'featured' | 'standard'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Add / Edit modal with dirty guard
  const [editing, setEditing] = useState<Partial<AdminBrand> | null>(null);
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [modalTab, setModalTab] = useState<BrandModalTab>('basic');
  const [saving, setSaving] = useState(false);

  const [previewBrand, setPreviewBrand] = useState<AdminBrand | null>(null);
  const [recQuery, setRecQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminBrand | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const isDirty = useMemo(() => {
    if (!editing || !initialSnapshot) return false;
    return JSON.stringify(editing) !== initialSnapshot;
  }, [editing, initialSnapshot]);

  useBeforeUnloadWarning(isDirty);

  const openEditor = useCallback(
    (brand?: Partial<AdminBrand>) => {
      setRecQuery('');
      setModalTab('basic');
      const draft: Partial<AdminBrand> = brand
        ? { ...brand }
        : {
            name: '',
            slug: '',
            manufacturer: '',
            origin: '',
            collections: ['Dòng công trình'],
            productGroups: [],
            description: '',
            logoUrl: '',
            bannerUrl: '',
            recommendedProductIds: [],
            isFeatured: false,
            sortOrder: brands.length + 1,
          };
      setEditing(draft);
      setInitialSnapshot(JSON.stringify(draft));
    },
    [brands.length]
  );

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
      const [brandRes, prodRes, zoneRes] = await Promise.all([
        adminFetch<{ items: AdminBrand[] }>('/brands'),
        adminFetch<{ items: AdminProduct[] }>('/products').catch(() => ({ items: [] as AdminProduct[] })),
        adminFetch<{ items: MerchandisingZone[] }>('/merchandising').catch(() => ({
          items: [] as MerchandisingZone[],
        })),
      ]);
      setBrands(brandRes.items);
      setProducts(prodRes.items);
      setZones(zoneRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách thương hiệu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!focusItemId || brands.length === 0) return;
    const match = brands.find(
      (b) => b.id === focusItemId || b.slug === focusItemId || toSlug(b.name) === toSlug(focusItemId)
    );
    if (match) openEditor(match);
  }, [focusItemId, brands, openEditor]);

  const filteredBrands = useMemo(() => {
    const q = normalizeTextVN(search);
    return brands.filter((b) => {
      if (featuredFilter === 'featured' && !b.isFeatured) return false;
      if (featuredFilter === 'standard' && b.isFeatured) return false;
      if (!q) return true;
      return normalizeTextVN(
        `${b.name} ${b.manufacturer ?? ''} ${b.origin ?? ''} ${b.slug}`
      ).includes(q);
    });
  }, [brands, search, featuredFilter]);

  const brandsPagination = usePagination(filteredBrands);

  useEffect(() => {
    brandsPagination.setPage(1);
  }, [search, featuredFilter, brandsPagination.setPage]);

  const productsByBrandSlug = useMemo(() => {
    const map = new Map<string, AdminProduct[]>();
    for (const p of products) {
      const slugs = new Set<string>(
        [p.brand, ...(Array.isArray(p.brands) ? p.brands : [])]
          .filter(Boolean)
          .map((b) => toSlug(b))
      );
      for (const s of slugs) {
        map.set(s, [...(map.get(s) ?? []), p]);
      }
    }
    return map;
  }, [products]);

  const candidateRecommendedProducts = useMemo(() => {
    if (!editing) return [];
    const targetSlug = toSlug(editing.slug?.trim() || editing.name || '');
    const q = normalizeTextVN(recQuery);
    return products
      .filter((p) => {
        if (!targetSlug) return true;
        const pBrands = [p.brand, ...(p.brands ?? [])].filter(Boolean).map((b) => toSlug(b));
        return pBrands.includes(targetSlug);
      })
      .filter((p) => {
        if (!q) return true;
        return normalizeTextVN(`${p.name} ${p.sku}`).includes(q);
      })
      .slice(0, 24);
  }, [editing, products, recQuery]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim()) {
      setModalTab('basic');
      onToast('error', 'Vui lòng nhập tên thương hiệu.');
      return;
    }
    setSaving(true);
    try {
      const slug = editing.slug?.trim() || toSlug(editing.name);
      const payload = {
        ...editing,
        name: editing.name.trim(),
        slug,
        seo: {
          seoTitle: editing.seo?.seoTitle?.trim() || `${editing.name.trim()} Chính Hãng | GPA Tools`,
          metaDescription:
            editing.seo?.metaDescription?.trim() ||
            editing.description?.trim() ||
            editing.name.trim(),
          slug,
          canonicalUrl:
            editing.seo?.canonicalUrl?.trim() || `/mua-sam-theo-thuong-hieu/${slug}`,
          metaRobots: editing.seo?.metaRobots ?? 'index,follow',
          focusKeywords:
            editing.seo?.focusKeywords && editing.seo.focusKeywords.length > 0
              ? editing.seo.focusKeywords
              : [editing.name.trim()],
          ogTitle: editing.seo?.ogTitle?.trim() || editing.name.trim(),
          ogDescription: editing.seo?.ogDescription?.trim() || editing.description?.trim() || '',
          ogImage: editing.seo?.ogImage?.trim() || editing.bannerUrl || editing.logoUrl || '',
          imageAlt: editing.seo?.imageAlt?.trim() || editing.name.trim(),
          schemaType: editing.seo?.schemaType ?? 'CollectionPage',
        },
      };
      if (editing.id) {
        const res = await adminFetch<{ item: AdminBrand }>(`/brands/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
        setBrands((prev) => prev.map((b) => (b.id === res.item.id ? res.item : b)));
        onToast('success', `Đã cập nhật thương hiệu "${res.item.name}".`);
      } else {
        const res = await adminFetch<{ item: AdminBrand }>('/brands', {
          method: 'POST',
          body: payload,
        });
        setBrands((prev) => [...prev, res.item]);
        onToast('success', `Đã thêm thương hiệu "${res.item.name}".`);
      }
      setEditing(null);
      setInitialSnapshot('');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu thương hiệu.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/brands/${deleteTarget.id}`, { method: 'DELETE' });
      setBrands((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      onToast('success', `Đã xóa thương hiệu "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa thương hiệu.');
    }
  };

  const handleBulkFeatured = async (isFeatured: boolean) => {
    if (selectedIds.length === 0) return;
    setBulkProcessing(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          adminFetch(`/brands/${id}`, {
            method: 'PUT',
            body: { isFeatured },
          })
        )
      );
      setBrands((prev) =>
        prev.map((b) => (selectedIds.includes(b.id) ? { ...b, isFeatured } : b))
      );
      onToast(
        'success',
        `Đã ${isFeatured ? 'đặt nổi bật' : 'chuyển về tiêu chuẩn'} ${selectedIds.length} thương hiệu.`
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
      await Promise.all(selectedIds.map((id) => adminFetch(`/brands/${id}`, { method: 'DELETE' })));
      setBrands((prev) => prev.filter((b) => !selectedIds.includes(b.id)));
      onToast('success', `Đã xóa ${selectedIds.length} thương hiệu đã chọn.`);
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
    const pageIds = brandsPagination.pagedItems.map((b) => b.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    setSelectedIds((prev) =>
      allSelected ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds]))
    );
  };

  const columns: DataTableColumn<AdminBrand>[] = [
    {
      key: 'brand',
      header: 'Thương hiệu',
      render: (brand) => (
        <div className="flex items-center gap-3">
          <AdminThumbnail src={brand.logoUrl} alt={brand.name} size="md" fit="contain" />
          <div className="min-w-0">
            <div className="font-semibold text-xs sm:text-sm text-[#0F172A] truncate">
              {brand.name}
            </div>
            <div className="text-[11px] text-[#64748B] truncate">
              {brand.manufacturer || 'Chính hãng'}
            </div>
            <div className="max-w-[220px] truncate font-mono text-[11px] text-[#94A3B8]">
              /mua-sam-theo-thuong-hieu/{brand.slug}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'origin',
      header: 'Xuất xứ',
      optional: true,
      render: (brand) => <span className="text-[#475569]">{brand.origin || '—'}</span>,
    },
    {
      key: 'sortOrder',
      header: 'Thứ tự',
      align: 'center',
      optional: true,
      defaultHidden: true,
      render: (brand) => <span className="tabular-nums text-[#475569]">#{brand.sortOrder}</span>,
    },
    {
      key: 'products',
      header: 'Sản phẩm của hãng',
      align: 'center',
      render: (brand) => {
        const linked = productsByBrandSlug.get(brand.slug) ?? [];
        return (
          <button
            type="button"
            onClick={() => setPreviewBrand(brand)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] tabular-nums cursor-pointer whitespace-nowrap"
          >
            <span>{linked.length} SP</span>
          </button>
        );
      },
    },
    {
      key: 'featured',
      header: 'Trạng thái',
      align: 'center',
      render: (brand) => (
        <StatusBadge
          tone={brand.isFeatured ? 'active' : 'draft'}
          label={brand.isFeatured ? 'Nổi bật' : 'Tiêu chuẩn'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      render: (brand) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewBrand(brand)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5 text-[#64748B]" />
            <span>Xem</span>
          </button>
          {can('brands', 'edit') && (
            <button
              type="button"
              onClick={() => openEditor(brand)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Sửa</span>
            </button>
          )}
          {can('brands', 'delete') && (
            <button
              type="button"
              onClick={() => setDeleteTarget(brand)}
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

  const previewDraftBrand: AdminBrand | null = editing
    ? {
        id: editing.id || 'preview',
        name: editing.name?.trim() || 'Thương hiệu mới',
        slug: editing.slug?.trim() || toSlug(editing.name || 'thuong-hieu'),
        manufacturer: editing.manufacturer ?? '',
        origin: editing.origin ?? '',
        collections: editing.collections ?? [],
        productGroups: editing.productGroups ?? [],
        description: editing.description ?? '',
        logoUrl: editing.logoUrl ?? '',
        bannerUrl: editing.bannerUrl ?? '',
        recommendedProductIds: editing.recommendedProductIds ?? [],
        isFeatured: editing.isFeatured ?? false,
        sortOrder: editing.sortOrder ?? 1,
        seo: editing.seo ?? ({} as AdminBrand['seo']),
        updatedAt: editing.updatedAt ?? new Date().toISOString(),
      }
    : null;

  return (
    <div className="space-y-4">
      {!embedded ? (
        <AdminPageHeader
          title="Thương hiệu & Nhà sản xuất"
          subtitle="Mỗi thương hiệu có trang riêng trên website tự động gom toàn bộ sản phẩm gắn hãng và sản phẩm nổi bật."
          actions={
            can('brands', 'create') && (
              <button
                type="button"
                onClick={() => openEditor()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm thương hiệu</span>
              </button>
            )
          }
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-xs text-[#64748B]">
            Trang thương hiệu tự động hiển thị toàn bộ sản phẩm đang bán của hãng và các sản phẩm ghim nổi bật.
          </p>
          {can('brands', 'create') && (
            <button
              type="button"
              onClick={() => openEditor()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm thương hiệu</span>
            </button>
          )}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên thương hiệu, nhà sản xuất, xuất xứ..."
            className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white pr-3 pl-9 text-xs text-[#0F172A] focus:border-[#DC2626] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'featured', label: 'Nổi bật' },
              { id: 'standard', label: 'Tiêu chuẩn' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFeaturedFilter(f.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                featuredFilter === f.id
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
            Đã chọn <strong className="text-[#DC2626]">{selectedIds.length}</strong> thương hiệu
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {can('brands', 'edit') && (
              <>
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => void handleBulkFeatured(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  <Star className="h-3.5 w-3.5 text-[#DC2626]" />
                  <span>Đặt nổi bật</span>
                </button>
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => void handleBulkFeatured(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  <span>Bỏ nổi bật</span>
                </button>
              </>
            )}
            {can('brands', 'delete') && (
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
          tableId="brands"
          rows={brandsPagination.pagedItems}
          columns={columns}
          page={brandsPagination.page}
          pageSize={brandsPagination.pageSize}
          totalItems={brandsPagination.totalItems}
          onPageChange={brandsPagination.setPage}
          unitLabel="thương hiệu"
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onToggleSelectAll={toggleSelectAllOnPage}
          toolbarLeft={
            <span className="tabular-nums">
              Hiển thị <strong className="text-[#0F172A]">{filteredBrands.length}</strong> thương hiệu
            </span>
          }
          emptyTitle="Không tìm thấy thương hiệu phù hợp"
          emptySubtitle="Thử đổi từ khóa tìm kiếm hoặc nhấn Thêm thương hiệu mới."
          mobileCardRender={(brand, isSelected, toggle) => {
            const linked = productsByBrandSlug.get(brand.slug) ?? [];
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
                  <AdminThumbnail src={brand.logoUrl} alt={brand.name} size="md" fit="contain" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[#0F172A] truncate">
                        {brand.name}
                      </span>
                      <StatusBadge
                        tone={brand.isFeatured ? 'active' : 'draft'}
                        label={brand.isFeatured ? 'Nổi bật' : 'Tiêu chuẩn'}
                      />
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#64748B]">
                      {brand.origin || 'Chính hãng'} · {linked.length} sản phẩm
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setPreviewBrand(brand)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-medium text-[#0F172A] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Xem</span>
                  </button>
                  {can('brands', 'edit') && (
                    <button
                      type="button"
                      onClick={() => openEditor(brand)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-medium text-[#0F172A] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Sửa</span>
                    </button>
                  )}
                  {can('brands', 'delete') && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(brand)}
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

      {/* Modal Thêm / Chỉnh sửa Thương hiệu */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-2.5 sm:p-4"
          onClick={requestCloseEditor}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-md text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {editing.id ? 'Chỉnh sửa thương hiệu' : 'Thêm thương hiệu mới'}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Trang hãng tự động gom sản phẩm theo trường thương hiệu trong sản phẩm.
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

            <div className="flex items-center gap-1 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-2">
              {(
                [
                  { id: 'basic', label: '1. Thông tin & Sản phẩm nổi bật' },
                  { id: 'seo_where', label: '2. SEO & Hiển thị tại' },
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

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {modalTab === 'basic' && (
                <>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <FormField label="Tên thương hiệu" required>
                      <input
                        required
                        value={editing.name ?? ''}
                        onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                        placeholder="Ví dụ: Milwaukee, Bosch, Makita"
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </FormField>
                    <FormField
                      label="Đường dẫn trang hãng (Slug)"
                      helperText="Tự tạo từ tên nếu để trống."
                    >
                      <input
                        value={editing.slug ?? ''}
                        placeholder="milwaukee"
                        onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-xs text-[#0F172A]"
                      />
                    </FormField>
                    <FormField label="Nhà sản xuất">
                      <input
                        value={editing.manufacturer ?? ''}
                        onChange={(e) => setEditing({ ...editing, manufacturer: e.target.value })}
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </FormField>
                    <FormField label="Xuất xứ">
                      <input
                        value={editing.origin ?? ''}
                        onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                        placeholder="Mỹ, Đức, Nhật Bản..."
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </FormField>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <ImageInputField
                      label="Logo thương hiệu"
                      fit="contain"
                      value={editing.logoUrl ?? ''}
                      onChange={(url) => setEditing({ ...editing, logoUrl: url })}
                      onErrorToast={(msg) => onToast('error', msg)}
                    />
                    <ImageInputField
                      label="Banner trang thương hiệu"
                      fit="cover"
                      value={editing.bannerUrl ?? ''}
                      onChange={(url) => setEditing({ ...editing, bannerUrl: url })}
                      onErrorToast={(msg) => onToast('error', msg)}
                    />
                  </div>

                  <FormField label="Mô tả thương hiệu">
                    <textarea
                      rows={2}
                      value={editing.description ?? ''}
                      onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-xs text-[#0F172A]"
                    />
                  </FormField>

                  <label className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 font-medium text-[#0F172A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editing.isFeatured ?? false}
                      onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                      className="h-4 w-4 accent-[#DC2626]"
                    />
                    <span>Hiển thị ở dải thương hiệu nổi bật trang chủ</span>
                  </label>

                  {/* Sản phẩm nổi bật ghim đầu trang hãng */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-semibold text-[#0F172A]">
                        Sản phẩm nổi bật của thương hiệu ({(editing.recommendedProductIds ?? []).length})
                      </span>
                      <span className="text-[11px] text-[#64748B]">Ghim đầu trang thương hiệu</span>
                    </div>
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                      <input
                        type="search"
                        value={recQuery}
                        onChange={(e) => setRecQuery(e.target.value)}
                        placeholder="Tìm SKU hoặc tên sản phẩm thuộc thương hiệu..."
                        className="h-8 w-full rounded-lg border border-[#CBD5E1] bg-white pr-3 pl-8 text-xs"
                      />
                    </div>
                    <div className="max-h-40 overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white divide-y divide-[#F1F5F9]">
                      {candidateRecommendedProducts.length === 0 ? (
                        <div className="py-4 text-center text-[11px] text-[#64748B]">
                          Chưa có sản phẩm liên kết với thương hiệu này.
                        </div>
                      ) : (
                        candidateRecommendedProducts.map((p) => {
                          const checked = (editing.recommendedProductIds ?? []).includes(p.id);
                          return (
                            <label
                              key={p.id}
                              className="flex items-center gap-2 px-3 py-2 hover:bg-[#F8FAFC] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const curr = editing.recommendedProductIds ?? [];
                                  setEditing({
                                    ...editing,
                                    recommendedProductIds: checked
                                      ? curr.filter((id) => id !== p.id)
                                      : [...curr, p.id],
                                  });
                                }}
                                className="h-3.5 w-3.5 accent-[#DC2626]"
                              />
                              <span className="font-mono text-[11px] font-semibold text-[#64748B]">
                                {p.sku}
                              </span>
                              <span className="truncate text-[#0F172A]">{p.name}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}

              {modalTab === 'seo_where' && (
                <>
                  <FormField
                    label="Thứ tự sắp xếp"
                    helperText="Số nhỏ hơn sẽ ưu tiên hiển thị trước."
                  >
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

                  <CollapsibleSection
                    title="Cấu hình SEO trang thương hiệu (nâng cao)"
                    subtitle="Tùy chỉnh Title tag và Meta Description riêng cho trang hãng"
                  >
                    <FormField label="SEO Title">
                      <input
                        value={editing.seo?.seoTitle ?? ''}
                        placeholder={`${editing.name || 'Thương hiệu'} Chính Hãng | GPA Tools`}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            seo: {
                              ...(editing.seo ?? ({} as AdminBrand['seo'])),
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
                              ...(editing.seo ?? ({} as AdminBrand['seo'])),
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
                      sourceGroup="Danh mục & Thương hiệu · Thương hiệu"
                      isActive={true}
                      statusText="Đang hoạt động"
                      locations={[
                        {
                          id: `brand-page-${editing.id}`,
                          groupLabel: 'Trang thương hiệu riêng',
                          title: `/mua-sam-theo-thuong-hieu/${editing.slug || toSlug(editing.name || '')}`,
                          subtitle: `Tự động gom ${(productsByBrandSlug.get(editing.slug || toSlug(editing.name || '')) ?? []).length} sản phẩm`,
                        },
                        ...zones
                          .filter(
                            (z) =>
                              z.targetBrandSlug &&
                              toSlug(z.targetBrandSlug) ===
                                toSlug(editing.slug || editing.name || '')
                          )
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

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <div>
                {previewDraftBrand && (
                  <button
                    type="button"
                    onClick={() => setPreviewBrand(previewDraftBrand)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Xem trước</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={requestCloseEditor}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu thương hiệu'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal Xem trước trang thương hiệu */}
      {previewBrand && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/40 p-3 sm:p-4"
          onClick={() => setPreviewBrand(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-md text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#0F172A]">
                  Xem trước trang thương hiệu: {previewBrand.name}
                </h3>
                <div className="font-mono text-[11px] text-[#64748B]">
                  /mua-sam-theo-thuong-hieu/{previewBrand.slug}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewBrand(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0F172A] text-white">
                {previewBrand.bannerUrl && (
                  <img
                    src={previewBrand.bannerUrl}
                    alt={previewBrand.name}
                    className="h-36 w-full object-cover opacity-85"
                  />
                )}
                <div className="flex flex-wrap items-center gap-4 p-4">
                  <AdminThumbnail
                    src={previewBrand.logoUrl}
                    alt={previewBrand.name}
                    size="lg"
                    fit="contain"
                    className="bg-white"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-bold">{previewBrand.name}</div>
                    <div className="text-[11px] text-[#CBD5E1]">
                      {previewBrand.manufacturer || 'Nhà sản xuất chính hãng'} · Xuất xứ:{' '}
                      {previewBrand.origin || 'Chính hãng'}
                    </div>
                    <p className="mt-1 text-xs text-[#E2E8F0]">
                      {previewBrand.description || 'Chưa có mô tả thương hiệu.'}
                    </p>
                  </div>
                </div>
              </div>

              {(() => {
                const brandProducts = productsByBrandSlug.get(previewBrand.slug) ?? [];
                const featuredIds = new Set(previewBrand.recommendedProductIds ?? []);
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0F172A]">
                        Sản phẩm tự động hiển thị trên trang hãng ({brandProducts.length})
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        {featuredIds.size} sản phẩm ghim nổi bật
                      </span>
                    </div>
                    {brandProducts.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#CBD5E1] py-8 text-center text-[#64748B]">
                        Chưa có sản phẩm nào được gắn thương hiệu {previewBrand.name}.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {brandProducts.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E2E8F0] p-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <AdminThumbnail src={p.imageUrl} alt={p.name} size="sm" />
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-[#0F172A]">{p.name}</div>
                                <div className="text-[11px] text-[#DC2626] font-semibold tabular-nums">
                                  {formatCurrencyVND(p.price)}
                                  {featuredIds.has(p.id) && (
                                    <span className="ml-1 text-[#B45309]">· Nổi bật</span>
                                  )}
                                  {!p.isPublished && (
                                    <span className="ml-1 text-[#64748B]">· Đang ẩn</span>
                                  )}
                                </div>
                              </div>
                            </div>
                            {onNavigate && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewBrand(null);
                                  onNavigate('/admin/products', { itemId: p.id });
                                }}
                                className="shrink-0 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                              >
                                Mở sản phẩm
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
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
        title="Xác nhận xóa thương hiệu"
        description={`Bạn chắc chắn muốn xóa thương hiệu "${deleteTarget?.name}"?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Xóa ${selectedIds.length} thương hiệu`}
        description="Thao tác này sẽ xóa các thương hiệu đã chọn khỏi danh mục hãng."
        confirmLabel="Xóa đã chọn"
        loading={bulkProcessing}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
    </div>
  );
};
