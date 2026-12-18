/**
 * @file frontend/admin_page/pages/banners/BannersPage.tsx
 * @description Quản lý Banner & Slider storefront GPA Tools: lọc & tìm kiếm, chọn hàng loạt,
 * tùy chỉnh cột, form chuẩn hóa có xem trước Desktop/Mobile, Lưu nháp/Lưu & Hiển thị và cảnh báo chưa lưu.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Plus,
  Search,
  ShieldCheck,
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
  UnsavedChangesDialog,
  useBeforeUnloadWarning,
} from '../../components/common/AdminUi';
import { DisplayLocationLink, WhereDisplayedPanel } from '../../components/common/WhereDisplayedPanel';
import { DataTable, DataTableColumn } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import { AdminBannerItem, AdminCategory, BannerPosition } from '../../types/admin';
import { formatDateTimeVN, isSafeMediaOrLinkUrl, normalizeTextVN } from '../../utils/formatters';

const POSITION_META: Record<
  BannerPosition,
  { label: string; slotHint: string; tone: 'error' | 'info' | 'low_stock' | 'draft' }
> = {
  hero: {
    label: 'Banner Hero chính',
    slotHint: 'Khối Hero Slider đầu trang chủ',
    tone: 'error',
  },
  sub_banner: {
    label: 'Banner phụ / Khuyến mãi',
    slotHint: 'Khu vực banner ưu đãi giữa trang chủ',
    tone: 'info',
  },
  category_banner: {
    label: 'Banner danh mục',
    slotHint: 'Đầu trang danh mục sản phẩm tương ứng',
    tone: 'low_stock',
  },
  popup: {
    label: 'Popup nổi',
    slotHint: 'Hộp thoại ưu đãi nổi khi vào website',
    tone: 'draft',
  },
};

type BannerModalTab = 'content' | 'schedule' | 'where';

const BANNER_MODAL_TABS: { id: BannerModalTab; label: string }[] = [
  { id: 'content', label: '1. Nội dung & Hình ảnh' },
  { id: 'schedule', label: '2. Vị trí & Lịch hiển thị' },
  { id: 'where', label: '3. Trạng thái & Hiển thị tại' },
];

export const BannersPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  onNavigate?: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  embedded?: boolean;
  focusItemId?: string;
}> = ({ onToast, onNavigate, embedded = false, focusItemId }) => {
  const { can } = useAdminAuth();
  const [banners, setBanners] = useState<AdminBannerItem[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search, filter & bulk selection
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState<'all' | BannerPosition>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Add/Edit modal & dirty guard
  const [editing, setEditing] = useState<Partial<AdminBannerItem> | null>(null);
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [modalTab, setModalTab] = useState<BannerModalTab>('content');
  const [saving, setSaving] = useState(false);

  // Preview & Delete confirms
  const [previewItem, setPreviewItem] = useState<AdminBannerItem | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [deleteTarget, setDeleteTarget] = useState<AdminBannerItem | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const isDirty = useMemo(() => {
    if (!editing || !initialSnapshot) return false;
    return JSON.stringify(editing) !== initialSnapshot;
  }, [editing, initialSnapshot]);

  useBeforeUnloadWarning(isDirty);

  const openEditor = useCallback(
    (banner?: AdminBannerItem) => {
      setModalTab('content');
      const draft: Partial<AdminBannerItem> = banner
        ? { ...banner }
        : {
            title: '',
            eyebrow: 'Ưu đãi GPA',
            subtitle: '',
            imageUrl: '',
            mobileImageUrl: '',
            linkUrl: '/',
            actionLabel: 'Khám phá ngay',
            position: 'hero',
            targetCategoryId: '',
            sortOrder: banners.length + 1,
            isVisible: true,
          };
      setEditing(draft);
      setInitialSnapshot(JSON.stringify(draft));
    },
    [banners.length]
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
      const [banRes, catRes] = await Promise.all([
        adminFetch<{ items: AdminBannerItem[] }>('/banners'),
        adminFetch<{ items: AdminCategory[] }>('/categories').catch(() => ({ items: [] as AdminCategory[] })),
      ]);
      setBanners(banRes.items);
      setCategories(catRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách banner.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!focusItemId || banners.length === 0) return;
    const target = banners.find((b) => b.id === focusItemId);
    if (target) {
      openEditor(target);
    }
  }, [focusItemId, banners, openEditor]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, AdminCategory>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = normalizeTextVN(search);
    return banners.filter((b) => {
      if (positionFilter !== 'all' && b.position !== positionFilter) return false;
      if (!q) return true;
      const hay = normalizeTextVN(
        `${b.title} ${b.eyebrow} ${b.subtitle} ${b.linkUrl} ${b.targetCategoryId ?? ''}`
      );
      return hay.includes(q);
    });
  }, [banners, search, positionFilter]);

  const bannersPagination = usePagination(filtered);

  useEffect(() => {
    bannersPagination.setPage(1);
  }, [search, positionFilter, bannersPagination.setPage]);

  const stats = useMemo(() => {
    const visibleCount = banners.filter((b) => b.isVisible).length;
    const heroCount = banners.filter((b) => b.position === 'hero').length;
    const hiddenCount = banners.length - visibleCount;
    return { total: banners.length, visibleCount, heroCount, hiddenCount };
  }, [banners]);

  const saveBanner = async (visibleFlag?: boolean) => {
    if (!editing?.title?.trim()) {
      setModalTab('content');
      onToast('error', 'Vui lòng nhập tiêu đề banner.');
      return;
    }
    setSaving(true);
    const payload: Partial<AdminBannerItem> = {
      ...editing,
      title: editing.title.trim(),
      isVisible: visibleFlag ?? editing.isVisible ?? true,
    };
    try {
      if (editing.id) {
        const res = await adminFetch<{ item: AdminBannerItem }>(`/banners/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
        setBanners((prev) =>
          prev
            .map((b) => (b.id === res.item.id ? res.item : b))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
        onToast(
          'success',
          res.item.isVisible
            ? `Đã lưu & hiển thị banner "${res.item.title}".`
            : `Đã lưu nháp banner "${res.item.title}".`
        );
      } else {
        const res = await adminFetch<{ item: AdminBannerItem }>('/banners', {
          method: 'POST',
          body: payload,
        });
        setBanners((prev) => [...prev, res.item].sort((a, b) => a.sortOrder - b.sortOrder));
        onToast(
          'success',
          res.item.isVisible
            ? `Đã thêm banner "${res.item.title}".`
            : `Đã lưu bản nháp banner "${res.item.title}".`
        );
      }
      setEditing(null);
      setInitialSnapshot('');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu banner.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisible = async (banner: AdminBannerItem) => {
    try {
      const res = await adminFetch<{ item: AdminBannerItem }>(`/banners/${banner.id}`, {
        method: 'PUT',
        body: { isVisible: !banner.isVisible },
      });
      setBanners((prev) => prev.map((b) => (b.id === res.item.id ? res.item : b)));
      onToast(
        'success',
        `${res.item.isVisible ? 'Đã bật hiển thị' : 'Đã ẩn'} banner "${res.item.title}".`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đổi trạng thái banner.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/banners/${deleteTarget.id}`, { method: 'DELETE' });
      setBanners((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      onToast('success', `Đã xóa banner "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa banner.');
    }
  };

  const handleBulkVisibility = async (isVisible: boolean) => {
    if (selectedIds.length === 0) return;
    setBulkProcessing(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          adminFetch(`/banners/${id}`, {
            method: 'PUT',
            body: { isVisible },
          })
        )
      );
      setBanners((prev) =>
        prev.map((b) => (selectedIds.includes(b.id) ? { ...b, isVisible } : b))
      );
      onToast(
        'success',
        `Đã ${isVisible ? 'bật hiển thị' : 'chuyển sang ẩn'} ${selectedIds.length} banner.`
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
      await Promise.all(selectedIds.map((id) => adminFetch(`/banners/${id}`, { method: 'DELETE' })));
      setBanners((prev) => prev.filter((b) => !selectedIds.includes(b.id)));
      onToast('success', `Đã xóa ${selectedIds.length} banner đã chọn.`);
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
    const pageIds = bannersPagination.pagedItems.map((b) => b.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    setSelectedIds((prev) =>
      allSelected ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds]))
    );
  };

  const editingLocations = useMemo<DisplayLocationLink[]>(() => {
    if (!editing) return [];
    const pos = editing.position ?? 'hero';
    const meta = POSITION_META[pos] ?? POSITION_META.hero;
    const list: DisplayLocationLink[] = [
      {
        id: `slot-${pos}`,
        groupLabel: 'Vị trí giao diện',
        title: meta.label,
        subtitle: `${meta.slotHint} · Thứ tự #${editing.sortOrder ?? 1}`,
        active: editing.isVisible ?? true,
        onJump: onNavigate
          ? () => {
              setEditing(null);
              onNavigate('/admin/content', { tab: 'layout' });
            }
          : undefined,
      },
    ];
    if (editing.targetCategoryId) {
      const cat = categoryMap.get(editing.targetCategoryId);
      list.push({
        id: `cat-${editing.targetCategoryId}`,
        groupLabel: 'Danh mục đích',
        title: cat?.name || editing.targetCategoryId,
        subtitle: cat ? `/${cat.slug}` : 'Mã danh mục gắn kèm',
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
  }, [editing, categoryMap, onNavigate]);

  const scheduleWarning = useMemo(() => {
    if (!editing) return undefined;
    const now = Date.now();
    if (editing.startAt && new Date(editing.startAt).getTime() > now) {
      return `Banner đang ở trạng thái chờ lịch, sẽ tự động hiển thị từ ${formatDateTimeVN(editing.startAt)}.`;
    }
    if (editing.endAt && new Date(editing.endAt).getTime() < now) {
      return `Banner đã qua thời gian kết thúc (${formatDateTimeVN(editing.endAt)}) nên tạm thời không hiển thị ngoài website.`;
    }
    return undefined;
  }, [editing]);

  const columns: DataTableColumn<AdminBannerItem>[] = [
    {
      key: 'banner',
      header: 'Banner & Tiêu đề',
      render: (banner) => (
        <div className="flex items-center gap-3">
          <AdminThumbnail src={banner.imageUrl} alt={banner.title} size="banner" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#DC2626]">
              {banner.eyebrow || 'GPA Tools'}
            </div>
            <div className="font-semibold text-xs sm:text-sm text-[#0F172A] truncate max-w-[260px]">
              {banner.title}
            </div>
            <div className="max-w-[260px] truncate text-[11px] text-[#64748B]">
              {banner.subtitle || banner.linkUrl}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'position',
      header: 'Vị trí & Thứ tự',
      render: (banner) => {
        const posMeta = POSITION_META[banner.position] ?? POSITION_META.hero;
        const targetCatName = banner.targetCategoryId
          ? categoryMap.get(banner.targetCategoryId)?.name || banner.targetCategoryId
          : '';
        return (
          <div>
            <StatusBadge tone={posMeta.tone} label={posMeta.label} />
            <div className="mt-1 text-[11px] text-[#64748B] tabular-nums">
              Thứ tự: <span className="font-semibold text-[#0F172A]">#{banner.sortOrder}</span>
              {targetCatName ? ` · ${targetCatName}` : ''}
            </div>
          </div>
        );
      },
    },
    {
      key: 'schedule',
      header: 'Lịch chạy & Cập nhật',
      optional: true,
      render: (banner) => (
        <div className="text-[11px] text-[#64748B] space-y-0.5">
          {banner.startAt || banner.endAt ? (
            <div className="text-[#0F172A]">
              {banner.startAt ? formatDateTimeVN(banner.startAt) : 'Ngay'} →{' '}
              {banner.endAt ? formatDateTimeVN(banner.endAt) : 'Không giới hạn'}
            </div>
          ) : (
            <div>Hiển thị liên tục</div>
          )}
          <div>
            {banner.updatedBy} · {formatDateTimeVN(banner.updatedAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      align: 'center',
      render: (banner) => (
        <StatusBadge
          tone={banner.isVisible ? 'active' : 'hidden'}
          label={banner.isVisible ? 'Đang hiển thị' : 'Đang ẩn'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      render: (banner) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setPreviewViewport('desktop');
              setPreviewItem(banner);
            }}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5 text-[#64748B]" />
            <span>Xem</span>
          </button>
          {can('banners', 'edit') && (
            <>
              <button
                type="button"
                onClick={() => openEditor(banner)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Sửa</span>
              </button>
              <button
                type="button"
                onClick={() => void handleToggleVisible(banner)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
              >
                {banner.isVisible ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Ẩn</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5 text-[#15803D]" />
                    <span>Hiện</span>
                  </>
                )}
              </button>
            </>
          )}
          {can('banners', 'delete') && (
            <button
              type="button"
              onClick={() => setDeleteTarget(banner)}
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

  const previewDraftBanner = (): AdminBannerItem | null => {
    if (!editing) return null;
    return {
      id: editing.id || 'preview',
      title: editing.title?.trim() || 'Banner chưa đặt tiêu đề',
      eyebrow: editing.eyebrow || 'GPA Tools',
      subtitle: editing.subtitle || '',
      imageUrl: editing.imageUrl || '',
      mobileImageUrl: editing.mobileImageUrl || '',
      linkUrl: editing.linkUrl || '/',
      actionLabel: editing.actionLabel || 'Khám phá ngay',
      position: editing.position ?? 'hero',
      targetCategoryId: editing.targetCategoryId || '',
      sortOrder: editing.sortOrder ?? 1,
      isVisible: editing.isVisible ?? true,
      updatedBy: editing.updatedBy || 'Admin',
      updatedAt: new Date().toISOString(),
    };
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-xs text-[#64748B]">
            Điều phối ảnh desktop & mobile cho Hero, banner phụ, banner danh mục và popup nổi.
          </p>
          {can('banners', 'create') && (
            <button
              type="button"
              onClick={() => openEditor()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm banner mới</span>
            </button>
          )}
        </div>
      ) : (
        <AdminPageHeader
          title="Quản lý Banner & Slider"
          subtitle="Điều phối banner Hero trang chủ, banner khuyến mãi, banner danh mục và popup nổi."
          actions={
            can('banners', 'create') && (
              <button
                type="button"
                onClick={() => openEditor()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm banner mới</span>
              </button>
            )
          }
        />
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard
          label="Tổng số Banner"
          value={String(stats.total)}
          icon={<ImageIcon className="h-4 w-4" />}
        />
        <StatCard
          label="Đang hiển thị"
          value={String(stats.visibleCount)}
          tone="green"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <StatCard
          label="Banner Hero chính"
          value={String(stats.heroCount)}
          tone="red"
          icon={<Layers className="h-4 w-4" />}
        />
        <StatCard
          label="Đang ẩn / Nháp"
          value={String(stats.hiddenCount)}
          tone="amber"
          icon={<EyeOff className="h-4 w-4" />}
        />
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
          {(
            [
              { id: 'all', label: 'Tất cả vị trí' },
              { id: 'hero', label: 'Hero chính' },
              { id: 'sub_banner', label: 'Banner phụ' },
              { id: 'category_banner', label: 'Danh mục' },
              { id: 'popup', label: 'Popup' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPositionFilter(tab.id)}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                positionFilter === tab.id
                  ? 'border-[#0F172A] bg-[#0F172A] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tiêu đề, nhãn, đường dẫn..."
            className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white pr-3 pl-9 text-xs text-[#0F172A] focus:border-[#DC2626] focus:outline-none"
          />
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#0F172A]">
            Đã chọn <strong className="text-[#DC2626]">{selectedIds.length}</strong> banner
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {can('banners', 'edit') && (
              <>
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => void handleBulkVisibility(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  <Eye className="h-3.5 w-3.5 text-[#15803D]" />
                  <span>Hiển thị hàng loạt</span>
                </button>
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => void handleBulkVisibility(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  <EyeOff className="h-3.5 w-3.5 text-[#64748B]" />
                  <span>Ẩn hàng loạt</span>
                </button>
              </>
            )}
            {can('banners', 'delete') && (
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
        <LoadingState label="Đang tải danh sách banner..." />
      ) : (
        <DataTable
          tableId="banners"
          rows={bannersPagination.pagedItems}
          columns={columns}
          page={bannersPagination.page}
          pageSize={bannersPagination.pageSize}
          totalItems={bannersPagination.totalItems}
          onPageChange={bannersPagination.setPage}
          unitLabel="banner"
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onToggleSelectAll={toggleSelectAllOnPage}
          toolbarLeft={
            <span className="tabular-nums">
              Hiển thị <strong className="text-[#0F172A]">{filtered.length}</strong> banner
            </span>
          }
          emptyTitle="Chưa có banner phù hợp"
          emptySubtitle="Thử đổi bộ lọc vị trí hoặc bấm 'Thêm banner mới' để tạo banner hiển thị."
          mobileCardRender={(banner, isSelected, toggle) => {
            const posMeta = POSITION_META[banner.position] ?? POSITION_META.hero;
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
                  <AdminThumbnail src={banner.imageUrl} alt={banner.title} size="banner" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[#0F172A] truncate">
                        {banner.title}
                      </span>
                      <StatusBadge
                        tone={banner.isVisible ? 'active' : 'hidden'}
                        label={banner.isVisible ? 'Hiển thị' : 'Đang ẩn'}
                      />
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#64748B]">
                      {posMeta.label} · #{banner.sortOrder}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewViewport('desktop');
                      setPreviewItem(banner);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-medium text-[#0F172A] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Xem</span>
                  </button>
                  {can('banners', 'edit') && (
                    <button
                      type="button"
                      onClick={() => openEditor(banner)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-medium text-[#0F172A] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Sửa</span>
                    </button>
                  )}
                  {can('banners', 'delete') && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(banner)}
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

      {/* Modal thêm / sửa banner */}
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
              void saveBanner();
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-md text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {editing.id ? 'Chỉnh sửa Banner' : 'Thêm Banner mới'}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Hỗ trợ chọn ảnh từ thư viện dùng chung cho cả màn hình Desktop và Mobile.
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
              {BANNER_MODAL_TABS.map((t) => (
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
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <ImageInputField
                      label="Hình ảnh Desktop *"
                      value={editing.imageUrl ?? ''}
                      onChange={(url) => setEditing({ ...editing, imageUrl: url })}
                      onErrorToast={(msg) => onToast('error', msg)}
                    />
                    <ImageInputField
                      label="Hình ảnh Mobile (tùy chọn)"
                      value={editing.mobileImageUrl ?? ''}
                      onChange={(url) => setEditing({ ...editing, mobileImageUrl: url })}
                      onErrorToast={(msg) => onToast('error', msg)}
                      helperText="Nếu để trống sẽ tự dùng ảnh Desktop trên thiết bị di động."
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <FormField label="Tiêu đề Banner" required className="sm:col-span-2">
                      <input
                        required
                        value={editing.title ?? ''}
                        onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                        placeholder="Ví dụ: Bộ Máy Khoan Pin Không Chổi Than 20V"
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </FormField>

                    <FormField label="Nhãn nổi bật (Eyebrow)">
                      <input
                        value={editing.eyebrow ?? ''}
                        onChange={(e) => setEditing({ ...editing, eyebrow: e.target.value })}
                        placeholder="Ưu đãi GPA / Mới nhất"
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </FormField>

                    <FormField label="Nhãn nút hành động (CTA)">
                      <input
                        value={editing.actionLabel ?? ''}
                        onChange={(e) => setEditing({ ...editing, actionLabel: e.target.value })}
                        placeholder="Khám phá ngay"
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </FormField>

                    <FormField label="Mô tả phụ (Subtitle)" className="sm:col-span-2">
                      <textarea
                        rows={2}
                        value={editing.subtitle ?? ''}
                        onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                        placeholder="Mô tả ngắn hiển thị bên dưới tiêu đề banner..."
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-xs text-[#0F172A]"
                      />
                    </FormField>

                    <FormField
                      label="Đường dẫn đích (Link URL)"
                      helperText="Đích đến khi người dùng bấm vào banner."
                      className="sm:col-span-2"
                    >
                      <input
                        value={editing.linkUrl ?? ''}
                        onChange={(e) => setEditing({ ...editing, linkUrl: e.target.value })}
                        placeholder="/dung-cu-dung-pin hoặc https://..."
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-xs text-[#0F172A]"
                      />
                    </FormField>
                  </div>
                </>
              )}

              {modalTab === 'schedule' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <FormField label="Vị trí hiển thị" required>
                      <select
                        value={editing.position ?? 'hero'}
                        onChange={(e) =>
                          setEditing({ ...editing, position: e.target.value as BannerPosition })
                        }
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
                      >
                        {(Object.keys(POSITION_META) as BannerPosition[]).map((k) => (
                          <option key={k} value={k}>
                            {POSITION_META[k].label}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField label="Thứ tự sắp xếp">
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

                    <FormField
                      label="Danh mục mục tiêu (dành cho banner danh mục)"
                      className="sm:col-span-2"
                    >
                      <select
                        value={editing.targetCategoryId ?? ''}
                        onChange={(e) =>
                          setEditing({ ...editing, targetCategoryId: e.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
                      >
                        <option value="">-- Không giới hạn theo danh mục --</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name} (/{cat.slug})
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </div>

                  <CollapsibleSection
                    title="Lịch chạy tự động (tùy chọn)"
                    subtitle="Đặt thời gian bắt đầu và kết thúc cho các chiến dịch khuyến mãi"
                  >
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <FormField label="Hiển thị từ ngày">
                        <input
                          type="datetime-local"
                          value={editing.startAt?.slice(0, 16) ?? ''}
                          onChange={(e) => setEditing({ ...editing, startAt: e.target.value })}
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                        />
                      </FormField>

                      <FormField label="Đến ngày">
                        <input
                          type="datetime-local"
                          value={editing.endAt?.slice(0, 16) ?? ''}
                          onChange={(e) => setEditing({ ...editing, endAt: e.target.value })}
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                        />
                      </FormField>
                    </div>
                  </CollapsibleSection>
                </div>
              )}

              {modalTab === 'where' && (
                <WhereDisplayedPanel
                  sourceGroup="Giao diện & Nội dung · Banner"
                  isActive={Boolean(editing.isVisible ?? true) && !scheduleWarning}
                  statusText={
                    editing.isVisible ?? true
                      ? scheduleWarning
                        ? 'Đang bật (ngoài khung giờ)'
                        : 'Đang hiển thị'
                      : 'Đang ẩn'
                  }
                  warningText={
                    !(editing.isVisible ?? true)
                      ? 'Banner đang ở trạng thái ẩn nên sẽ không xuất hiện trên storefront.'
                      : scheduleWarning
                  }
                  locations={editingLocations}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  const preview = previewDraftBanner();
                  if (preview) {
                    setPreviewViewport('desktop');
                    setPreviewItem(preview);
                  }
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
                  onClick={() => void saveBanner(false)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 cursor-pointer"
                >
                  Lưu nháp
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveBanner(true)}
                  className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu & Hiển thị'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal xem trước banner Desktop / Mobile */}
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
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <span className="text-xs font-semibold uppercase text-[#DC2626]">
                Xem trước: {POSITION_META[previewItem.position]?.label}
              </span>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('desktop')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      previewViewport === 'desktop' ? 'bg-[#0F172A] text-white' : 'text-[#64748B]'
                    }`}
                  >
                    Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('mobile')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      previewViewport === 'mobile' ? 'bg-[#0F172A] text-white' : 'text-[#64748B]'
                    }`}
                  >
                    Mobile
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div
              className={`mx-auto overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0F172A] text-white ${
                previewViewport === 'mobile' ? 'max-w-xs' : 'w-full'
              }`}
            >
              {(() => {
                const src =
                  previewViewport === 'mobile' && previewItem.mobileImageUrl
                    ? previewItem.mobileImageUrl
                    : previewItem.imageUrl;
                return src && isSafeMediaOrLinkUrl(src) ? (
                  <div
                    className={`relative w-full bg-[#1E293B] ${
                      previewViewport === 'mobile' ? 'h-48' : 'h-40 sm:h-56'
                    }`}
                  >
                    <img
                      src={src}
                      alt={previewItem.title}
                      className="h-full w-full object-cover opacity-85"
                    />
                  </div>
                ) : null;
              })()}
              <div className="p-4 sm:p-5 space-y-2">
                {previewItem.eyebrow && (
                  <span className="inline-block rounded bg-[#DC2626] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                    {previewItem.eyebrow}
                  </span>
                )}
                <h3 className="text-lg font-bold">{previewItem.title}</h3>
                {previewItem.subtitle && (
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">{previewItem.subtitle}</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <span className="inline-block rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F172A]">
                    {previewItem.actionLabel || 'Khám phá ngay'}
                  </span>
                  <span className="text-[11px] text-[#94A3B8]">Đích: {previewItem.linkUrl}</span>
                </div>
              </div>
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
        title="Xác nhận xóa banner"
        description={`Bạn chắc chắn muốn xóa banner "${deleteTarget?.title}"?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Xóa ${selectedIds.length} banner`}
        description="Các banner đã chọn sẽ bị xóa khỏi hệ thống."
        confirmLabel="Xóa đã chọn"
        loading={bulkProcessing}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
    </div>
  );
};
