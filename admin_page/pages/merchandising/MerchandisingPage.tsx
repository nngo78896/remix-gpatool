/**
 * @file admin_page/pages/merchandising/MerchandisingPage.tsx
 * @description Phân hệ Trưng bày & Vị trí hiển thị (Product Merchandising):
 * Hai chế độ rõ ràng: (1) Cấu hình & Sắp xếp thủ công, (2) Giám sát hiển thị thực tế qua API v1 Admin
 * (bao gồm placement tắt, sản phẩm inactive, hết hàng, và trạng thái lịch scheduled/running/expired).
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Check,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  AdminPageHeader,
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
  ToggleSwitch,
} from '../../components/common/AdminUi';
import { AdminThumbnail } from '../../components/common/AdminImageField';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch, adminV1Fetch } from '../../services/apiClient';
import {
  AdminBrand,
  AdminCategory,
  AdminProduct,
  MerchandisingAutoRule,
  MerchandisingMode,
  MerchandisingPlacementItem,
  MerchandisingScope,
  MerchandisingZone,
} from '../../types/admin';
import { formatCurrencyVND, normalizeTextVN, toSlug } from '../../utils/formatters';

const SCOPE_LABELS: Record<MerchandisingScope, string> = {
  homepage: 'Trang chủ',
  brand: 'Thương hiệu',
  category: 'Danh mục',
  campaign: 'Chiến dịch',
};

const MODE_LABELS: Record<MerchandisingMode, string> = {
  manual: 'Thủ công',
  auto: 'Tự động',
  hybrid: 'Kết hợp',
};

const AUTO_RULE_LABELS: Record<MerchandisingAutoRule, string> = {
  featured: 'Sản phẩm nổi bật & bán tốt',
  bestseller: 'Bán chạy nhất (Sales)',
  newest: 'Mới cập nhật gần đây',
  discounted: 'Đang giảm giá / Khuyến mãi',
  top_rated: 'Đánh giá cao nhất',
  brand: 'Tự động lọc theo thương hiệu',
  category: 'Tự động lọc theo danh mục',
};

interface AdminSectionAuditItem {
  product: {
    id: string;
    sku: string;
    name: string;
    price: number;
    sale_price: number | null;
    image_url: string | null;
    status: 'active' | 'inactive';
    stock_quantity: number;
    brand: { name: string } | null;
    primary_category: { name: string } | null;
  };
  placement: {
    id?: number | string;
    section_id: string;
    section_code: string;
    position: number;
    status: 'active' | 'inactive';
    schedule_status: 'scheduled' | 'running' | 'expired';
    start_at: string | null;
    end_at: string | null;
  };
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): string | undefined {
  if (!val.trim()) return undefined;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

export const MerchandisingPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
  focusItemId?: string;
}> = ({ onToast, embedded = false, focusItemId }) => {
  const { can } = useAdminAuth();
  const [zones, setZones] = useState<MerchandisingZone[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [scopeFilter, setScopeFilter] = useState<'all' | MerchandisingScope>('all');
  const [zoneQuery, setZoneQuery] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [dragZoneId, setDragZoneId] = useState<string | null>(null);
  const [draftZone, setDraftZone] = useState<MerchandisingZone | null>(null);
  const [activeTab, setActiveTab] = useState<'config' | 'audit'>('config');
  const [productQuery, setProductQuery] = useState('');
  const [saving, setSaving] = useState(false);

  // Tab Giám sát hiển thị (Admin API v1)
  const [auditItems, setAuditItems] = useState<AdminSectionAuditItem[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [auditFilters, setAuditFilters] = useState({
    status: '',
    schedule_status: '',
    product_status: '',
    keyword: '',
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [newZoneForm, setNewZoneForm] = useState<{
    title: string;
    key: string;
    code: string;
    subtitle: string;
    scope: MerchandisingScope;
    mode: MerchandisingMode;
    autoRule: MerchandisingAutoRule;
    targetBrandSlug: string;
    targetCategoryId: string;
    maxItems: number;
  }>({
    title: '',
    key: '',
    code: '',
    subtitle: '',
    scope: 'homepage',
    mode: 'hybrid',
    autoRule: 'featured',
    targetBrandSlug: '',
    targetCategoryId: '',
    maxItems: 8,
  });

  const [deleteTarget, setDeleteTarget] = useState<MerchandisingZone | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [zoneRes, prodRes, brandRes, catRes] = await Promise.all([
        adminFetch<{ items: MerchandisingZone[] }>('/merchandising'),
        adminFetch<{ items: AdminProduct[] }>('/products').catch(() => ({ items: [] as AdminProduct[] })),
        adminFetch<{ items: AdminBrand[] }>('/brands').catch(() => ({ items: [] as AdminBrand[] })),
        adminFetch<{ items: AdminCategory[] }>('/categories').catch(() => ({ items: [] as AdminCategory[] })),
      ]);
      const sortedZones = [...zoneRes.items].sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
      setZones(sortedZones);
      setProducts(prodRes.items);
      setBrands(brandRes.items);
      setCategories(catRes.items);
      setSelectedZoneId((prev) =>
        prev && sortedZones.some((z) => z.id === prev) ? prev : sortedZones[0]?.id ?? ''
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách khu vực trưng bày.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!focusItemId || zones.length === 0) return;
    if (zones.some((z) => z.id === focusItemId)) {
      setSelectedZoneId(focusItemId);
    }
  }, [focusItemId, zones]);

  const loadAuditData = useCallback(async () => {
    if (!selectedZoneId) return;
    setAuditLoading(true);
    setAuditError('');
    try {
      const params = new URLSearchParams({ limit: '100', sort_by: 'position', sort_order: 'asc' });
      if (auditFilters.status) params.set('status', auditFilters.status);
      if (auditFilters.schedule_status) params.set('schedule_status', auditFilters.schedule_status);
      if (auditFilters.product_status) params.set('product_status', auditFilters.product_status);
      if (auditFilters.keyword.trim()) params.set('keyword', auditFilters.keyword.trim());

      const res = await adminV1Fetch<
        { items: AdminSectionAuditItem[] },
        { total?: number }
      >(`/admin/homepage-sections/${encodeURIComponent(selectedZoneId)}/products?${params.toString()}`);

      setAuditItems(res.data.items ?? []);
      setAuditTotal(res.meta.total ?? res.data.items?.length ?? 0);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Không thể tải danh sách giám sát API v1.');
    } finally {
      setAuditLoading(false);
    }
  }, [selectedZoneId, auditFilters]);

  useEffect(() => {
    if (activeTab === 'audit' && selectedZoneId) {
      loadAuditData();
    }
  }, [activeTab, selectedZoneId, loadAuditData]);

  const selectedZone = useMemo(
    () => zones.find((z) => z.id === selectedZoneId) ?? null,
    [zones, selectedZoneId]
  );

  useEffect(() => {
    if (selectedZone) {
      setDraftZone(JSON.parse(JSON.stringify(selectedZone)) as MerchandisingZone);
    } else {
      setDraftZone(null);
    }
  }, [selectedZone]);

  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const visibleZones = useMemo(() => {
    const q = normalizeTextVN(zoneQuery);
    return zones.filter((z) => {
      if (scopeFilter !== 'all' && z.scope !== scopeFilter) return false;
      if (q) {
        const hay = normalizeTextVN(`${z.title} ${z.key} ${z.code ?? ''}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [zones, scopeFilter, zoneQuery]);

  const zonesPagination = usePagination(visibleZones);
  const draftItems = useMemo(() => draftZone?.items ?? [], [draftZone]);
  const draftItemsPagination = usePagination(draftItems);
  const auditPagination = usePagination(auditItems);

  useEffect(() => {
    zonesPagination.setPage(1);
  }, [scopeFilter, zoneQuery, zonesPagination.setPage]);

  useEffect(() => {
    draftItemsPagination.setPage(1);
    auditPagination.setPage(1);
  }, [selectedZoneId, draftItemsPagination.setPage, auditPagination.setPage]);

  useEffect(() => {
    auditPagination.setPage(1);
  }, [auditFilters, auditPagination.setPage]);

  const pickerMatches = useMemo(() => {
    const q = normalizeTextVN(productQuery);
    const assignedIds = new Set((draftZone?.items ?? []).map((it) => it.productId));
    return products
      .filter((p) => !assignedIds.has(p.id))
      .filter((p) => {
        if (!q) return true;
        return normalizeTextVN(`${p.name} ${p.sku} ${p.brand} ${(p.brands ?? []).join(' ')}`).includes(q);
      })
      .slice(0, 12);
  }, [products, productQuery, draftZone?.items]);

  const handleSaveZone = async () => {
    if (!draftZone) return;
    setSaving(true);
    try {
      const res = await adminFetch<{ item: MerchandisingZone }>(`/merchandising/${draftZone.id}`, {
        method: 'PUT',
        body: {
          code: draftZone.code || '',
          title: draftZone.title,
          subtitle: draftZone.subtitle,
          scope: draftZone.scope,
          targetBrandSlug: draftZone.targetBrandSlug || '',
          targetCategoryId: draftZone.targetCategoryId || '',
          mode: draftZone.mode,
          autoRule: draftZone.autoRule,
          maxItems: draftZone.maxItems,
          isEnabled: draftZone.isEnabled,
          startAt: draftZone.startAt || '',
          endAt: draftZone.endAt || '',
          items: draftZone.items,
        },
      });
      setZones((prev) => prev.map((z) => (z.id === res.item.id ? res.item : z)));
      setDraftZone(res.item);
      onToast('success', `Đã lưu cấu hình "${res.item.title}".`);
      if (activeTab === 'audit') {
        void loadAuditData();
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu khu vực trưng bày.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleZone = async (zone: MerchandisingZone) => {
    const nextEnabled = !zone.isEnabled;
    try {
      const res = await adminFetch<{ item: MerchandisingZone }>(`/merchandising/${zone.id}`, {
        method: 'PUT',
        body: {
          code: zone.code || '',
          title: zone.title,
          subtitle: zone.subtitle,
          scope: zone.scope,
          targetBrandSlug: zone.targetBrandSlug || '',
          targetCategoryId: zone.targetCategoryId || '',
          mode: zone.mode,
          autoRule: zone.autoRule,
          maxItems: zone.maxItems,
          isEnabled: nextEnabled,
          startAt: zone.startAt || '',
          endAt: zone.endAt || '',
          items: zone.items,
        },
      });
      setZones((prev) => prev.map((z) => (z.id === res.item.id ? res.item : z)));
      if (draftZone?.id === res.item.id) {
        setDraftZone((prev) => (prev ? { ...prev, isEnabled: res.item.isEnabled } : prev));
      }
      onToast(
        'success',
        nextEnabled
          ? `Đã bật hiển thị "${res.item.title}".`
          : `Đã tắt hiển thị "${res.item.title}".`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đổi trạng thái khu vực.');
    }
  };

  const handleMoveZone = async (zoneId: string, direction: -1 | 1) => {
    const idx = zones.findIndex((z) => z.id === zoneId);
    const targetIdx = idx + direction;
    if (idx === -1 || targetIdx < 0 || targetIdx >= zones.length) return;
    const reordered = [...zones];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    const orderedIds = reordered.map((z) => z.id);
    setZones(reordered.map((z, i) => ({ ...z, sortOrder: i + 1 })));
    try {
      const res = await adminFetch<{ items: MerchandisingZone[] }>('/merchandising/reorder', {
        method: 'PATCH',
        body: { orderedIds },
      });
      setZones(res.items);
      onToast('success', 'Đã cập nhật thứ tự khu vực trưng bày.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đổi thứ tự khu vực.');
    }
  };

  const handleDropZone = async (targetZoneId: string) => {
    if (!dragZoneId || dragZoneId === targetZoneId) {
      setDragZoneId(null);
      return;
    }
    const fromIdx = zones.findIndex((z) => z.id === dragZoneId);
    const toIdx = zones.findIndex((z) => z.id === targetZoneId);
    setDragZoneId(null);
    if (fromIdx === -1 || toIdx === -1) return;
    const reordered = [...zones];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    const orderedIds = reordered.map((z) => z.id);
    setZones(reordered.map((z, i) => ({ ...z, sortOrder: i + 1 })));
    try {
      const res = await adminFetch<{ items: MerchandisingZone[] }>('/merchandising/reorder', {
        method: 'PATCH',
        body: { orderedIds },
      });
      setZones(res.items);
      onToast('success', 'Đã kéo thả sắp xếp thứ tự khối hiển thị.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể sắp xếp thứ tự khối.');
    }
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneForm.title.trim()) return;
    try {
      const res = await adminFetch<{ item: MerchandisingZone }>('/merchandising', {
        method: 'POST',
        body: {
          title: newZoneForm.title.trim(),
          key: newZoneForm.key.trim() || toSlug(newZoneForm.title),
          code: newZoneForm.code.trim() || undefined,
          subtitle: newZoneForm.subtitle.trim(),
          scope: newZoneForm.scope,
          mode: newZoneForm.mode,
          autoRule: newZoneForm.autoRule,
          targetBrandSlug: newZoneForm.targetBrandSlug || undefined,
          targetCategoryId: newZoneForm.targetCategoryId || undefined,
          maxItems: newZoneForm.maxItems,
          isEnabled: true,
        },
      });
      setZones((prev) => [...prev, res.item]);
      setSelectedZoneId(res.item.id);
      setCreateOpen(false);
      setNewZoneForm({
        title: '',
        key: '',
        code: '',
        subtitle: '',
        scope: 'homepage',
        mode: 'hybrid',
        autoRule: 'featured',
        targetBrandSlug: '',
        targetCategoryId: '',
        maxItems: 8,
      });
      onToast('success', `Đã tạo khu vực trưng bày "${res.item.title}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể tạo khu vực trưng bày.');
    }
  };

  const handleDeleteZone = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/merchandising/${deleteTarget.id}`, { method: 'DELETE' });
      const remaining = zones.filter((z) => z.id !== deleteTarget.id);
      setZones(remaining);
      if (selectedZoneId === deleteTarget.id) {
        setSelectedZoneId(remaining[0]?.id ?? '');
      }
      onToast('success', `Đã xóa khu vực "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa khu vực trưng bày.');
    }
  };

  const addProductToDraft = (product: AdminProduct) => {
    if (!draftZone) return;
    if (draftZone.items.some((it) => it.productId === product.id)) return;
    const nextItem: MerchandisingPlacementItem = {
      productId: product.id,
      sortOrder: draftZone.items.length + 1,
      isEnabled: true,
    };
    setDraftZone({
      ...draftZone,
      items: [...draftZone.items, nextItem],
    });
  };

  const moveDraftItem = (idx: number, direction: -1 | 1) => {
    if (!draftZone) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= draftZone.items.length) return;
    const list = [...draftZone.items];
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);
    setDraftZone({
      ...draftZone,
      items: list.map((it, i) => ({ ...it, sortOrder: i + 1 })),
    });
  };

  const removeDraftItem = (productId: string) => {
    if (!draftZone) return;
    setDraftZone({
      ...draftZone,
      items: draftZone.items
        .filter((it) => it.productId !== productId)
        .map((it, i) => ({ ...it, sortOrder: i + 1 })),
    });
  };

  const toggleDraftItem = (productId: string) => {
    if (!draftZone) return;
    setDraftZone({
      ...draftZone,
      items: draftZone.items.map((it) =>
        it.productId === productId ? { ...it, isEnabled: !it.isEnabled } : it
      ),
    });
  };

  const updateDraftItemSchedule = (
    productId: string,
    field: 'startAt' | 'endAt',
    value: string
  ) => {
    if (!draftZone) return;
    setDraftZone({
      ...draftZone,
      items: draftZone.items.map((it) =>
        it.productId === productId ? { ...it, [field]: fromDatetimeLocalValue(value) } : it
      ),
    });
  };

  return (
    <div className="space-y-5">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
              Khối hiển thị sản phẩm trên trang chủ & danh mục
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Kéo thả sắp xếp thứ tự khối, chọn chế độ tự động hoặc thủ công và gắn sản phẩm từ kho gốc. Trang chủ đã ẩn khối 16 danh mục tròn và liên kết &ldquo;Xem tất cả ưu đãi&rdquo; ở Flash Sale.
            </p>
          </div>
          {can('merchandising', 'create') && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm khối mới</span>
            </button>
          )}
        </div>
      ) : (
        <AdminPageHeader
          title="Trưng bày & Vị trí hiển thị"
          subtitle="Gắn sản phẩm từ Product Master lên nhiều khu vực hiển thị mà không nhân bản dữ liệu, hỗ trợ đặt lịch chạy và giám sát trực tiếp qua API v1."
          actions={
            can('merchandising', 'create') ? (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Tạo khu vực mới</span>
              </button>
            ) : null
          }
        />
      )}

      {/* Bộ lọc phạm vi + Tìm kiếm khu vực */}
      <div className="flex flex-col gap-2.5 sm:gap-3 rounded-xl border border-[#E2E8F0] bg-white p-2.5 sm:p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full sm:w-auto items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap text-xs">
          {(['all', 'homepage', 'brand', 'category', 'campaign'] as const).map((sc) => {
            const active = scopeFilter === sc;
            const count =
              sc === 'all' ? zones.length : zones.filter((z) => z.scope === sc).length;
            return (
              <button
                key={sc}
                type="button"
                onClick={() => setScopeFilter(sc)}
                className={`shrink-0 rounded-lg px-2.5 sm:px-3 py-1.5 font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                {sc === 'all' ? 'Tất cả' : SCOPE_LABELS[sc]} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={zoneQuery}
            onChange={(e) => setZoneQuery(e.target.value)}
            placeholder="Tìm khu vực hoặc code..."
            className="h-8 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pr-3 pl-8 text-xs focus:border-[#DC2626] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Cột trái: Danh sách khu vực trưng bày */}
          <div className="lg:col-span-4 space-y-2">
            {zonesPagination.pagedItems.map((zone) => {
              const active = zone.id === selectedZoneId;
              const fullIdx = zones.findIndex((z) => z.id === zone.id);
              return (
                <div
                  key={zone.id}
                  draggable={can('merchandising', 'edit')}
                  onDragStart={() => setDragZoneId(zone.id)}
                  onDragOver={(e) => {
                    if (dragZoneId && dragZoneId !== zone.id) e.preventDefault();
                  }}
                  onDrop={() => handleDropZone(zone.id)}
                  onDragEnd={() => setDragZoneId(null)}
                  onClick={() => setSelectedZoneId(zone.id)}
                  className={`rounded-xl border p-3.5 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#DC2626] bg-[#FEF2F2]/40'
                      : dragZoneId === zone.id
                        ? 'border-dashed border-[#94A3B8] opacity-60 bg-white'
                        : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {can('merchandising', 'edit') && (
                          <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                        )}
                        <span className="font-mono text-[11px] font-semibold text-[#64748B] tabular-nums">
                          #{zone.sortOrder}
                        </span>
                        {(zone.autoRule === 'featured' ||
                          zone.key.includes('featured') ||
                          zone.code?.includes('featured')) && (
                          <Star
                            className="h-3.5 w-3.5 shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                            aria-label="Khu vực nổi bật"
                          />
                        )}
                        <span className="truncate text-sm font-semibold text-[#0F172A]">
                          {zone.title}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-[#475569]">
                        <span>{SCOPE_LABELS[zone.scope]}</span>
                        <span className="mx-1.5 text-[#CBD5E1]">·</span>
                        <span>{MODE_LABELS[zone.mode]}</span>
                        <span className="mx-1.5 text-[#CBD5E1]">·</span>
                        <span
                          className={`font-semibold ${
                            zone.isEnabled ? 'text-[#15803D]' : 'text-[#64748B]'
                          }`}
                        >
                          {zone.isEnabled ? 'Đang bật' : 'Tạm tắt'}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[11px] text-[#64748B] tabular-nums">
                        <span className="font-mono text-[#334155]">
                          {zone.code || zone.key}
                        </span>{' '}
                        · Thủ công <strong className="text-[#0F172A]">{zone.items.length}</strong>/
                        {zone.maxItems} SP
                      </div>
                    </div>

                    {can('merchandising', 'edit') && (
                      <div
                        className="flex shrink-0 items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ToggleSwitch
                          checked={zone.isEnabled}
                          onChange={() => void handleQuickToggleZone(zone)}
                          title={zone.isEnabled ? 'Tắt khu vực hiển thị' : 'Bật khu vực hiển thị'}
                        />
                        <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          disabled={fullIdx <= 0}
                          onClick={() => handleMoveZone(zone.id, -1)}
                          title="Tăng độ ưu tiên"
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#0F172A] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={fullIdx === zones.length - 1}
                          onClick={() => handleMoveZone(zone.id, 1)}
                          title="Giảm độ ưu tiên"
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#0F172A] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {visibleZones.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <PaginationBar
                  compact
                  page={zonesPagination.page}
                  pageSize={zonesPagination.pageSize}
                  totalItems={zonesPagination.totalItems}
                  onPageChange={zonesPagination.setPage}
                  unitLabel="khu vực"
                />
              </div>
            )}
          </div>

          {/* Cột phải: Hai tab Cấu hình & Giám sát API v1 */}
          <div className="lg:col-span-8">
            {!draftZone ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white py-16 text-center text-xs text-[#64748B]">
                <Layers className="h-8 w-8 text-[#94A3B8]" />
                <p className="mt-2 font-medium text-[#0F172A]">
                  Chọn một khu vực trưng bày bên trái để cấu hình sản phẩm.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:p-5 space-y-4 sm:space-y-5 text-xs">
                {/* Header khu vực đang chọn */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-[#F1F5F9] pb-3.5 sm:pb-4">
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-bold text-[#0F172A]">{draftZone.title}</div>
                    <div className="mt-0.5 text-[11px] text-[#64748B]">
                      Code API:{' '}
                      <span className="font-mono font-medium text-[#0F172A]">
                        {draftZone.code || draftZone.key}
                      </span>{' '}
                      <span className="mx-1 text-[#CBD5E1]">·</span> Key:{' '}
                      <span className="font-mono">{draftZone.key}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {can('merchandising', 'delete') && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(draftZone)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] px-2.5 py-1.5 font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa</span>
                      </button>
                    )}
                    {can('merchandising', 'edit') && activeTab === 'config' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSaveZone}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 sm:px-4 py-1.5 font-medium text-white hover:bg-[#B91C1C] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{saving ? 'Đang lưu...' : 'Lưu vị trí hiển thị'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Chuyển đổi Tab Cấu hình / Giám sát API v1 */}
                <div className="flex w-full sm:w-fit items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('config')}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 sm:px-3 py-1.5 font-medium cursor-pointer transition-colors ${
                      activeTab === 'config'
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    <span>Cấu hình & Sắp xếp thủ công</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('audit')}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 sm:px-3 py-1.5 font-medium cursor-pointer transition-colors ${
                      activeTab === 'audit'
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    <Activity className="h-3.5 w-3.5" />
                    <span>Giám sát hiển thị (API v1)</span>
                  </button>
                </div>

                {activeTab === 'config' ? (
                  <>
                    {/* Cấu hình khu vực */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block font-medium text-[#0F172A]">Tiêu đề hiển thị</span>
                        <input
                          value={draftZone.title}
                          onChange={(e) => setDraftZone({ ...draftZone, title: e.target.value })}
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block font-medium text-[#0F172A]">
                          Code API chuẩn hóa
                        </span>
                        <input
                          value={draftZone.code ?? ''}
                          placeholder="featured_products"
                          onChange={(e) => setDraftZone({ ...draftZone, code: e.target.value })}
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="mb-1 block font-medium text-[#0F172A]">Mô tả phụ</span>
                        <input
                          value={draftZone.subtitle}
                          onChange={(e) => setDraftZone({ ...draftZone, subtitle: e.target.value })}
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block font-medium text-[#0F172A]">
                          Chế độ lấy sản phẩm
                        </span>
                        <select
                          value={draftZone.mode}
                          onChange={(e) =>
                            setDraftZone({
                              ...draftZone,
                              mode: e.target.value as MerchandisingMode,
                            })
                          }
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] px-2.5"
                        >
                          <option value="manual">Thủ công (chỉ hiện sản phẩm đã chọn)</option>
                          <option value="hybrid">Kết hợp (ưu tiên thủ công + tự động bổ sung)</option>
                          <option value="auto">Tự động hoàn toàn theo quy tắc</option>
                        </select>
                      </label>

                      <label className="block">
                        <span className="mb-1 block font-medium text-[#0F172A]">Quy tắc tự động</span>
                        <select
                          value={draftZone.autoRule}
                          onChange={(e) =>
                            setDraftZone({
                              ...draftZone,
                              autoRule: e.target.value as MerchandisingAutoRule,
                            })
                          }
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] px-2.5"
                        >
                          {Object.entries(AUTO_RULE_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </label>

                      {draftZone.scope === 'brand' && (
                        <label className="block">
                          <span className="mb-1 block font-medium text-[#0F172A]">
                            Thương hiệu áp dụng
                          </span>
                          <select
                            value={draftZone.targetBrandSlug ?? ''}
                            onChange={(e) =>
                              setDraftZone({
                                ...draftZone,
                                targetBrandSlug: e.target.value || undefined,
                              })
                            }
                            className="h-9 w-full rounded-lg border border-[#CBD5E1] px-2.5"
                          >
                            <option value="">-- Chọn thương hiệu --</option>
                            {brands.map((b) => (
                              <option key={b.id} value={b.slug}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                          <p className="mt-1 text-[11px] text-[#B45309]">
                            Lưu ý: Trang thương hiệu trên web hiện chỉ hiển thị thông tin hãng và danh mục sản phẩm (không còn khối Sản phẩm đề xuất).
                          </p>
                        </label>
                      )}

                      {draftZone.scope === 'category' && (
                        <label className="block">
                          <span className="mb-1 block font-medium text-[#0F172A]">
                            Danh mục áp dụng
                          </span>
                          <select
                            value={draftZone.targetCategoryId ?? ''}
                            onChange={(e) =>
                              setDraftZone({
                                ...draftZone,
                                targetCategoryId: e.target.value || undefined,
                              })
                            }
                            className="h-9 w-full rounded-lg border border-[#CBD5E1] px-2.5"
                          >
                            <option value="">-- Chọn danh mục --</option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.level > 1 ? `↳ ${c.name}` : c.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}

                      <label className="block">
                        <span className="mb-1 block font-medium text-[#0F172A]">
                          Số sản phẩm hiển thị tối đa
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={draftZone.maxItems}
                          onChange={(e) =>
                            setDraftZone({
                              ...draftZone,
                              maxItems: Math.max(1, Math.min(24, Number(e.target.value) || 8)),
                            })
                          }
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 tabular-nums"
                        />
                      </label>

                      <div className="flex items-end pb-1">
                        <div className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5">
                          <span className="font-semibold text-[#0F172A]">
                            Hiển thị khu vực trên website
                          </span>
                          <ToggleSwitch
                            checked={draftZone.isEnabled}
                            onChange={(next) => setDraftZone({ ...draftZone, isEnabled: next })}
                            label={draftZone.isEnabled ? 'Bật' : 'Tắt'}
                          />
                        </div>
                      </div>

                      <label className="block">
                        <span className="mb-1 flex items-center gap-1 font-medium text-[#0F172A]">
                          <CalendarClock className="h-3.5 w-3.5 text-[#64748B]" />
                          <span>Thời gian bắt đầu (tùy chọn)</span>
                        </span>
                        <input
                          type="datetime-local"
                          value={toDatetimeLocalValue(draftZone.startAt)}
                          onChange={(e) =>
                            setDraftZone({
                              ...draftZone,
                              startAt: fromDatetimeLocalValue(e.target.value),
                            })
                          }
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] px-2.5"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 flex items-center gap-1 font-medium text-[#0F172A]">
                          <CalendarClock className="h-3.5 w-3.5 text-[#64748B]" />
                          <span>Thời gian kết thúc (tùy chọn)</span>
                        </span>
                        <input
                          type="datetime-local"
                          value={toDatetimeLocalValue(draftZone.endAt)}
                          onChange={(e) =>
                            setDraftZone({
                              ...draftZone,
                              endAt: fromDatetimeLocalValue(e.target.value),
                            })
                          }
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] px-2.5"
                        />
                      </label>
                    </div>

                    {/* Bộ chọn sản phẩm từ Product Master */}
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-[#DC2626]" />
                          <span>
                            Gắn sản phẩm thủ công từ Product Master ({draftZone.items.length})
                          </span>
                        </div>
                        <span className="text-[11px] text-[#64748B]">
                          Tham chiếu ID gốc — không nhân bản SKU
                        </span>
                      </div>

                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                        <input
                          type="search"
                          value={productQuery}
                          onChange={(e) => setProductQuery(e.target.value)}
                          placeholder="Tìm sản phẩm theo Tên, SKU hoặc Thương hiệu để thêm vào vị trí này..."
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white pr-3 pl-8 text-xs focus:border-[#DC2626] focus:outline-none"
                        />
                      </div>

                      {productQuery.trim() && (
                        <div className="max-h-48 overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white divide-y divide-[#F1F5F9]">
                          {pickerMatches.length === 0 ? (
                            <div className="py-4 text-center text-[11px] text-[#64748B]">
                              Không tìm thấy sản phẩm phù hợp hoặc đã được thêm.
                            </div>
                          ) : (
                            pickerMatches.map((p) => (
                              <div
                                key={p.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#F8FAFC]"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <AdminThumbnail src={p.imageUrl} alt={p.name} size="sm" />
                                  <div className="min-w-0">
                                    <div className="truncate font-semibold text-[#0F172A]">{p.name}</div>
                                    <div className="text-[11px] text-[#64748B] tabular-nums">
                                      <span className="font-mono">{p.sku}</span> · {p.brand} ·{' '}
                                      {formatCurrencyVND(p.price)}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => addProductToDraft(p)}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" />
                                  <span>Gắn vào vị trí</span>
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      )}

                      {/* Danh sách sản phẩm đã gắn trong khu vực */}
                      <div className="space-y-2">
                        {draftZone.items.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-white py-5 text-center text-[11px] text-[#64748B]">
                            Chưa có sản phẩm gắn thủ công.{' '}
                            {draftZone.mode !== 'manual'
                              ? 'Website sẽ tự động lấy sản phẩm theo quy tắc đã chọn.'
                              : 'Tìm kiếm phía trên để gắn sản phẩm.'}
                          </div>
                        ) : (
                          <>
                            {draftItemsPagination.pagedItems.map((it, localIdx) => {
                              const idx = draftItemsPagination.offset + localIdx;
                              const prod = productById.get(it.productId);
                              return (
                                <div
                                  key={it.productId}
                                  className={`rounded-lg border p-2.5 bg-white space-y-2 ${
                                    it.isEnabled ? 'border-[#E2E8F0]' : 'border-[#E2E8F0] opacity-65'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="w-5 text-center font-mono font-bold text-[#64748B] tabular-nums">
                                        {idx + 1}
                                      </span>
                                      <AdminThumbnail
                                        src={prod?.imageUrl}
                                        alt={prod?.name ?? it.productId}
                                        size="sm"
                                      />
                                      <div className="min-w-0">
                                        <div className="truncate font-semibold text-[#0F172A]">
                                          {prod?.name ?? `Sản phẩm (${it.productId})`}
                                        </div>
                                        <div className="text-[11px] text-[#64748B] tabular-nums">
                                          {prod ? (
                                            <>
                                              <span className="font-mono">{prod.sku}</span> · {prod.brand} ·{' '}
                                              {formatCurrencyVND(prod.price)}
                                            </>
                                          ) : (
                                            it.productId
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => moveDraftItem(idx, -1)}
                                        title="Đưa lên"
                                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E2E8F0] hover:border-[#0F172A] disabled:opacity-35 cursor-pointer"
                                      >
                                        <ArrowUp className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={idx === draftZone.items.length - 1}
                                        onClick={() => moveDraftItem(idx, 1)}
                                        title="Đưa xuống"
                                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E2E8F0] hover:border-[#0F172A] disabled:opacity-35 cursor-pointer"
                                      >
                                        <ArrowDown className="h-3.5 w-3.5" />
                                      </button>
                                      <ToggleSwitch
                                        checked={it.isEnabled}
                                        onChange={() => toggleDraftItem(it.productId)}
                                        title={it.isEnabled ? 'Tắt hiển thị sản phẩm này' : 'Bật hiển thị sản phẩm này'}
                                        className="mx-0.5"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => removeDraftItem(it.productId)}
                                        title="Gỡ khỏi vị trí trưng bày"
                                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E2E8F0] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 gap-2 sm:pl-7 sm:grid-cols-2">
                                    <label className="flex flex-col min-[420px]:flex-row min-[420px]:items-center gap-1 sm:gap-1.5 text-[11px] text-[#475569]">
                                      <span className="shrink-0">Bắt đầu:</span>
                                      <input
                                        type="datetime-local"
                                        value={toDatetimeLocalValue(it.startAt)}
                                        onChange={(e) =>
                                          updateDraftItemSchedule(it.productId, 'startAt', e.target.value)
                                        }
                                        className="h-7 w-full min-w-0 min-[420px]:flex-1 rounded border border-[#E2E8F0] px-1.5 text-[11px]"
                                      />
                                    </label>
                                    <label className="flex flex-col min-[420px]:flex-row min-[420px]:items-center gap-1 sm:gap-1.5 text-[11px] text-[#475569]">
                                      <span className="shrink-0">Kết thúc:</span>
                                      <input
                                        type="datetime-local"
                                        value={toDatetimeLocalValue(it.endAt)}
                                        onChange={(e) =>
                                          updateDraftItemSchedule(it.productId, 'endAt', e.target.value)
                                        }
                                        className="h-7 w-full min-w-0 min-[420px]:flex-1 rounded border border-[#E2E8F0] px-1.5 text-[11px]"
                                      />
                                    </label>
                                  </div>
                                </div>
                              );
                            })}
                            <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
                              <PaginationBar
                                page={draftItemsPagination.page}
                                pageSize={draftItemsPagination.pageSize}
                                totalItems={draftItemsPagination.totalItems}
                                onPageChange={draftItemsPagination.setPage}
                                unitLabel="sản phẩm"
                              />
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  /* Tab 2: Giám sát hiển thị (API v1 Admin Section Inspector) */
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                      <input
                        type="search"
                        value={auditFilters.keyword}
                        onChange={(e) =>
                          setAuditFilters((f) => ({ ...f, keyword: e.target.value }))
                        }
                        placeholder="Lọc theo tên / SKU..."
                        className="h-8 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
                      />
                      <select
                        value={auditFilters.status}
                        onChange={(e) =>
                          setAuditFilters((f) => ({ ...f, status: e.target.value }))
                        }
                        className="h-8 rounded-lg border border-[#CBD5E1] px-2 text-xs"
                      >
                        <option value="">Placement: Tất cả</option>
                        <option value="active">Placement: Đang bật</option>
                        <option value="inactive">Placement: Đang tắt</option>
                      </select>
                      <select
                        value={auditFilters.schedule_status}
                        onChange={(e) =>
                          setAuditFilters((f) => ({ ...f, schedule_status: e.target.value }))
                        }
                        className="h-8 rounded-lg border border-[#CBD5E1] px-2 text-xs"
                      >
                        <option value="">Lịch chạy: Tất cả</option>
                        <option value="running">Đang chạy (running)</option>
                        <option value="scheduled">Chờ lịch (scheduled)</option>
                        <option value="expired">Hết hạn (expired)</option>
                      </select>
                      <select
                        value={auditFilters.product_status}
                        onChange={(e) =>
                          setAuditFilters((f) => ({ ...f, product_status: e.target.value }))
                        }
                        className="h-8 rounded-lg border border-[#CBD5E1] px-2 text-xs"
                      >
                        <option value="">Trạng thái SP: Tất cả</option>
                        <option value="active">SP Active</option>
                        <option value="inactive">SP Inactive</option>
                      </select>
                      <button
                        type="button"
                        onClick={loadAuditData}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Làm mới ({auditTotal})</span>
                      </button>
                    </div>

                    {auditError && <ErrorBanner message={auditError} onRetry={loadAuditData} />}
                    {auditLoading ? (
                      <LoadingState label="Đang kiểm tra trạng thái placement từ API v1..." />
                    ) : auditItems.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] py-10 text-center text-xs text-[#64748B]">
                        Không có placement thủ công nào khớp bộ lọc hiện tại.
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
                            <thead className="bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                              <tr>
                                <th className="px-3 py-2.5">Vị trí</th>
                                <th className="px-3 py-2.5">Sản phẩm</th>
                                <th className="px-3 py-2.5 text-right">Giá / Tồn kho</th>
                                <th className="px-3 py-2.5">Placement & Lịch UTC</th>
                                <th className="px-3 py-2.5">SP Public</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9] bg-white">
                              {auditPagination.pagedItems.map((row) => {
                                const schedLabel =
                                  row.placement.schedule_status === 'running'
                                    ? 'Đang chạy'
                                    : row.placement.schedule_status === 'scheduled'
                                      ? 'Chờ lịch'
                                      : 'Đã hết hạn';
                                const schedClass =
                                  row.placement.schedule_status === 'running'
                                    ? 'text-[#15803D]'
                                    : row.placement.schedule_status === 'scheduled'
                                      ? 'text-[#1D4ED8]'
                                      : 'text-[#B45309]';
                                return (
                                  <tr key={`${row.product.id}-${row.placement.position}`} className="hover:bg-[#F8FAFC]">
                                    <td className="px-3 py-2.5 font-mono font-semibold text-[#0F172A] tabular-nums">
                                      #{row.placement.position}
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <AdminThumbnail
                                          src={row.product.image_url ?? undefined}
                                          alt={row.product.name}
                                          size="xs"
                                        />
                                        <div className="min-w-0 max-w-[230px]">
                                          <div className="truncate font-semibold text-[#0F172A]">
                                            {row.product.name}
                                          </div>
                                          <div className="text-[11px] text-[#64748B]">
                                            <span className="font-mono">{row.product.sku}</span>
                                            {row.product.brand?.name ? ` · ${row.product.brand.name}` : ''}
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5 text-right tabular-nums">
                                      <div className="font-semibold text-[#0F172A]">
                                        {formatCurrencyVND(row.product.sale_price ?? row.product.price)}
                                      </div>
                                      <div
                                        className={`text-[11px] ${
                                          row.product.stock_quantity <= 0
                                            ? 'text-[#DC2626] font-semibold'
                                            : 'text-[#64748B]'
                                        }`}
                                      >
                                        Tồn: {row.product.stock_quantity}
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <div className="font-medium">
                                        <span
                                          className={
                                            row.placement.status === 'active'
                                              ? 'text-[#15803D]'
                                              : 'text-[#64748B]'
                                          }
                                        >
                                          {row.placement.status === 'active' ? 'Bật' : 'Tắt'}
                                        </span>
                                        <span className="mx-1 text-[#CBD5E1]">·</span>
                                        <span className={schedClass}>{schedLabel}</span>
                                      </div>
                                      {(row.placement.start_at || row.placement.end_at) && (
                                        <div className="mt-0.5 font-mono text-[10px] text-[#64748B]">
                                          {row.placement.start_at ? row.placement.start_at.slice(0, 16).replace('T', ' ') : '—'} →{' '}
                                          {row.placement.end_at ? row.placement.end_at.slice(0, 16).replace('T', ' ') : '∞'}
                                        </div>
                                      )}
                                    </td>
                                    <td className="px-3 py-2.5 font-medium">
                                      <span
                                        className={
                                          row.product.status === 'active'
                                            ? 'text-[#15803D]'
                                            : 'text-[#DC2626]'
                                        }
                                      >
                                        {row.product.status === 'active' ? 'Active' : 'Inactive'}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        <PaginationBar
                          page={auditPagination.page}
                          pageSize={auditPagination.pageSize}
                          totalItems={auditPagination.totalItems}
                          onPageChange={auditPagination.setPage}
                          unitLabel="sản phẩm"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal tạo khu vực trưng bày mới */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-2.5 sm:p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateZone}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h2 className="text-base font-bold text-[#0F172A]">Tạo khu vực trưng bày mới</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>

            <label className="block">
              <span className="mb-1 block font-medium text-[#0F172A]">Tên khu vực trưng bày *</span>
              <input
                required
                value={newZoneForm.title}
                placeholder="VD: Trang chủ – Bộ máy công trình giảm sốc"
                onChange={(e) => setNewZoneForm({ ...newZoneForm, title: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block font-medium text-[#0F172A]">Mã vị trí (Key)</span>
                <input
                  value={newZoneForm.key}
                  placeholder="Tự động từ tiêu đề"
                  onChange={(e) => setNewZoneForm({ ...newZoneForm, key: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium text-[#0F172A]">Code API</span>
                <input
                  value={newZoneForm.code}
                  placeholder="featured_products"
                  onChange={(e) => setNewZoneForm({ ...newZoneForm, code: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block font-medium text-[#0F172A]">Mô tả ngắn</span>
              <input
                value={newZoneForm.subtitle}
                onChange={(e) => setNewZoneForm({ ...newZoneForm, subtitle: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="mb-1 block font-medium text-[#0F172A]">Phạm vi</span>
                <select
                  value={newZoneForm.scope}
                  onChange={(e) =>
                    setNewZoneForm({
                      ...newZoneForm,
                      scope: e.target.value as MerchandisingScope,
                    })
                  }
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] px-2.5"
                >
                  <option value="homepage">Trang chủ</option>
                  <option value="brand">Thương hiệu</option>
                  <option value="category">Danh mục</option>
                  <option value="campaign">Chiến dịch</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-medium text-[#0F172A]">Chế độ</span>
                <select
                  value={newZoneForm.mode}
                  onChange={(e) =>
                    setNewZoneForm({
                      ...newZoneForm,
                      mode: e.target.value as MerchandisingMode,
                    })
                  }
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] px-2.5"
                >
                  <option value="hybrid">Kết hợp</option>
                  <option value="manual">Thủ công</option>
                  <option value="auto">Tự động</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-medium text-[#0F172A]">Số SP tối đa</span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={newZoneForm.maxItems}
                  onChange={(e) =>
                    setNewZoneForm({ ...newZoneForm, maxItems: Number(e.target.value) || 8 })
                  }
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 tabular-nums"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-[#CBD5E1] px-4 py-2 font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Tạo khu vực</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa khu vực trưng bày"
        description={`Xóa khu vực "${deleteTarget?.title}"? Sản phẩm gốc trong Product Master vẫn được giữ nguyên.`}
        onConfirm={handleDeleteZone}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
