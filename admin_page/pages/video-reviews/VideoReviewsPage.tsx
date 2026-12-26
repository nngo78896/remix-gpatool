/**
 * @file frontend/admin_page/pages/video-reviews/VideoReviewsPage.tsx
 * @description Quản lý danh sách Video Review sản phẩm (TikTok, YouTube, Facebook),
 * hỗ trợ cột ảnh thumbnail, tải ảnh bìa từ máy / URL, gắn sản phẩm và xem trước điểm nhấn review.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Edit3, ExternalLink, Eye, EyeOff, PlayCircle, Plus, Search, Trash2, Video, X } from 'lucide-react';
import { AdminThumbnail, ImageInputField } from '../../components/common/AdminImageField';
import { isDirectVideoUrl, VideoInputField } from '../../components/common/AdminVideoField';
import { ConfirmDialog, EmptyState, ErrorBanner, LoadingState, StatCard, ToggleSwitch } from '../../components/common/AdminUi';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import { AdminProduct, AdminVideoReviewItem, VideoReviewPlatform } from '../../types/admin';
import { formatDateTimeVN, isSafeMediaOrLinkUrl, normalizeTextVN } from '../../utils/formatters';

const PLATFORM_META: Record<VideoReviewPlatform, { label: string; badgeClass: string }> = {
  tiktok: {
    label: 'TikTok',
    badgeClass: 'border-[#0A0A0A] bg-[#0A0A0A] text-white',
  },
  youtube: {
    label: 'YouTube',
    badgeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
  },
  facebook: {
    label: 'Facebook Reels',
    badgeClass: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
  },
};

export const VideoReviewsPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
  focusItemId?: string;
}> = ({ onToast, embedded = false, focusItemId }) => {
  const { can } = useAdminAuth();
  const [videos, setVideos] = useState<AdminVideoReviewItem[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | VideoReviewPlatform>('all');

  const [editing, setEditing] = useState<(Partial<AdminVideoReviewItem> & { highlightsText?: string }) | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewItem, setPreviewItem] = useState<AdminVideoReviewItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminVideoReviewItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vidRes, prodRes] = await Promise.all([
        adminFetch<{ items: AdminVideoReviewItem[] }>('/video-reviews'),
        adminFetch<{ items: AdminProduct[] }>('/products').catch(() => ({ items: [] as AdminProduct[] })),
      ]);
      setVideos(vidRes.items);
      setProducts(prodRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách video review.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!focusItemId || videos.length === 0) return;
    const found = videos.find((v) => v.id === focusItemId);
    if (found) {
      setEditing({
        ...found,
        highlightsText: (found.highlights ?? []).join('\n'),
      });
    }
  }, [focusItemId, videos]);

  const filtered = useMemo(() => {
    const q = normalizeTextVN(search);
    return videos.filter((v) => {
      if (platformFilter !== 'all' && v.platform !== platformFilter) return false;
      if (!q) return true;
      const hay = normalizeTextVN(`${v.title} ${v.reviewer} ${v.productName ?? ''} ${v.highlights.join(' ')}`);
      return hay.includes(q);
    });
  }, [videos, search, platformFilter]);

  const videosPagination = usePagination(filtered);

  useEffect(() => {
    videosPagination.setPage(1);
  }, [search, platformFilter, videosPagination.setPage]);

  const stats = useMemo(() => {
    const tiktokCount = videos.filter((v) => v.platform === 'tiktok').length;
    const ytFbCount = videos.filter((v) => v.platform === 'youtube' || v.platform === 'facebook').length;
    const publishedCount = videos.filter((v) => v.isPublished).length;
    return { total: videos.length, tiktokCount, ytFbCount, publishedCount };
  }, [videos]);

  const openEditor = (video?: AdminVideoReviewItem) => {
    if (video) {
      setEditing({
        ...video,
        highlightsText: (video.highlights ?? []).join('\n'),
      });
    } else {
      setEditing({
        title: '',
        platform: 'tiktok',
        reviewer: '@gpatools.review',
        videoUrl: '',
        thumbnailUrl: '',
        duration: '01:00',
        viewsLabel: '0 lượt xem',
        likesLabel: '0',
        productId: '',
        productName: '',
        highlights: [],
        highlightsText: '',
        sortOrder: videos.length + 1,
        isPublished: true,
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim()) return;
    setSaving(true);
    const highlightsList = (editing.highlightsText ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const payload: Partial<AdminVideoReviewItem> = {
      title: editing.title.trim(),
      platform: editing.platform ?? 'tiktok',
      reviewer: editing.reviewer?.trim() || '@gpatools.review',
      videoUrl: editing.videoUrl?.trim() || '',
      thumbnailUrl: editing.thumbnailUrl?.trim() || '',
      duration: editing.duration?.trim() || '01:00',
      viewsLabel: editing.viewsLabel?.trim() || '0 lượt xem',
      likesLabel: editing.likesLabel?.trim() || '0',
      productId: editing.productId?.trim() || '',
      productName: editing.productName?.trim() || '',
      highlights: highlightsList,
      sortOrder: typeof editing.sortOrder === 'number' ? editing.sortOrder : videos.length + 1,
      isPublished: editing.isPublished ?? true,
    };

    try {
      if (editing.id) {
        const res = await adminFetch<{ item: AdminVideoReviewItem }>(`/video-reviews/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
        setVideos((prev) =>
          prev
            .map((v) => (v.id === res.item.id ? res.item : v))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
        onToast('success', `Đã cập nhật video review "${res.item.title}".`);
      } else {
        const res = await adminFetch<{ item: AdminVideoReviewItem }>('/video-reviews', {
          method: 'POST',
          body: payload,
        });
        setVideos((prev) => [res.item, ...prev].sort((a, b) => a.sortOrder - b.sortOrder));
        onToast('success', `Đã thêm video review "${res.item.title}".`);
      }
      setEditing(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu video review.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (video: AdminVideoReviewItem) => {
    try {
      const res = await adminFetch<{ item: AdminVideoReviewItem }>(`/video-reviews/${video.id}`, {
        method: 'PUT',
        body: { isPublished: !video.isPublished },
      });
      setVideos((prev) => prev.map((v) => (v.id === res.item.id ? res.item : v)));
      onToast(
        'success',
        `${res.item.isPublished ? 'Đã hiển thị' : 'Đã ẩn'} video "${res.item.title}".`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đổi trạng thái video.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/video-reviews/${deleteTarget.id}`, { method: 'DELETE' });
      setVideos((prev) => prev.filter((v) => v.id !== deleteTarget.id));
      onToast('success', `Đã xóa video "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa video review.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {embedded ? (
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">Video Review thực tế</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Quản lý video test máy trên TikTok, YouTube Shorts và Facebook Reels.
            </p>
          </div>
        ) : (
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Quản lý Video Review</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Quản lý video test thực tế sản phẩm trên TikTok, YouTube Shorts và Facebook Reels.
            </p>
          </div>
        )}
        {can('video_reviews', 'create') && (
          <button
            type="button"
            onClick={() => openEditor()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm Video Review</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard
          label="Tổng Video Review"
          value={String(stats.total)}
          icon={<Video className="h-4 w-4" />}
        />
        <StatCard
          label="TikTok Review"
          value={String(stats.tiktokCount)}
          icon={<PlayCircle className="h-4 w-4" />}
        />
        <StatCard
          label="YouTube / Facebook"
          value={String(stats.ytFbCount)}
          tone="red"
          icon={<Video className="h-4 w-4" />}
        />
        <StatCard
          label="Đang hiển thị"
          value={String(stats.publishedCount)}
          tone="green"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 rounded-xl border border-[#E4E4E7] bg-white p-2.5 sm:p-3.5">
        <div className="flex w-full sm:w-auto items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
          {(
            [
              { id: 'all', label: 'Tất cả nền tảng' },
              { id: 'tiktok', label: 'TikTok' },
              { id: 'youtube', label: 'YouTube' },
              { id: 'facebook', label: 'Facebook' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPlatformFilter(tab.id)}
              className={`shrink-0 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                platformFilter === tab.id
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
            placeholder="Tìm tiêu đề video, kênh, sản phẩm..."
            className="h-9 w-full rounded-lg border border-[#D4D4D8] bg-white pr-3 pl-9 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading ? (
        <LoadingState label="Đang tải danh sách video review..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Chưa có video review phù hợp"
          subtitle="Thử đổi bộ lọc nền tảng hoặc bấm 'Thêm Video Review' để tạo mới."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
              <thead className="bg-[#FAFAFA] font-semibold uppercase text-[#52525B]">
                <tr>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Hình ảnh</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Tiêu đề & Kênh review</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Nền tảng & Thời lượng</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Tương tác & SP liên kết</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Trạng thái</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F4F5]">
                {videosPagination.pagedItems.map((video) => {
                  const platMeta = PLATFORM_META[video.platform] ?? PLATFORM_META.tiktok;
                  return (
                    <tr key={video.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <AdminThumbnail src={video.thumbnailUrl} alt={video.title} size="md" />
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <div className="text-xs sm:text-sm font-semibold text-[#0A0A0A]">{video.title}</div>
                        <div className="mt-0.5 text-[11px] font-medium text-[#71717A]">
                          Kênh: <span className="text-[#0A0A0A]">{video.reviewer}</span> · #
                          {video.sortOrder}
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${platMeta.badgeClass}`}
                        >
                          {platMeta.label}
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#71717A]">
                          <span>
                            Thời lượng: <span className="font-medium text-[#0A0A0A]">{video.duration}</span>
                          </span>
                          {isDirectVideoUrl(video.videoUrl) && (
                            <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#DC2626] whitespace-nowrap">
                              Video tải lên
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-[11px] text-[#52525B]">
                        <div className="font-medium text-[#0A0A0A]">
                          {video.viewsLabel} · {video.likesLabel} thích
                        </div>
                        {video.productName && (
                          <div className="mt-0.5 max-w-[180px] sm:max-w-xs truncate text-[#71717A]">
                            SP: {video.productName}
                          </div>
                        )}
                        <div className="mt-0.5 text-[10px] text-[#71717A]">
                          {formatDateTimeVN(video.updatedAt)}
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        {can('video_reviews', 'edit') ? (
                          <ToggleSwitch
                            checked={video.isPublished}
                            onChange={() => void handleTogglePublished(video)}
                            label={video.isPublished ? 'Bật' : 'Tắt'}
                            title={video.isPublished ? 'Tắt hiển thị video' : 'Bật hiển thị video'}
                          />
                        ) : (
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                              video.isPublished
                                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                                : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]'
                            }`}
                          >
                            {video.isPublished ? 'Đang hiển thị' : 'Đang ẩn'}
                          </span>
                        )}
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">
                        <div className="inline-flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewItem(video)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E4E4E7] px-2.5 py-1.5 font-medium hover:border-[#0A0A0A] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Xem trước</span>
                          </button>
                          {can('video_reviews', 'edit') && (
                            <button
                              type="button"
                              onClick={() => openEditor(video)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                              title="Chỉnh sửa video"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('video_reviews', 'delete') && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(video)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                              title="Xóa video"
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
            page={videosPagination.page}
            pageSize={videosPagination.pageSize}
            totalItems={videosPagination.totalItems}
            onPageChange={videosPagination.setPage}
            unitLabel="video"
          />
        </div>
      )}

      {/* Modal thêm / sửa video review */}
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
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h2 className="text-base font-bold text-[#0A0A0A]">
                {editing.id ? 'Chỉnh sửa Video Review' : 'Thêm Video Review mới'}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>

            <ImageInputField
              label="Ảnh bìa Video (Thumbnail)"
              value={editing.thumbnailUrl ?? ''}
              onChange={(url) => setEditing({ ...editing, thumbnailUrl: url })}
              onErrorToast={(msg) => onToast('error', msg)}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1 block font-medium">Tiêu đề Video Review *</span>
                <input
                  required
                  value={editing.title ?? ''}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="Ví dụ: Test thực tế lực siết máy khoan 20V trên thép hộp"
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Nền tảng</span>
                <select
                  value={editing.platform ?? 'tiktok'}
                  onChange={(e) =>
                    setEditing({ ...editing, platform: e.target.value as VideoReviewPlatform })
                  }
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                >
                  <option value="tiktok">TikTok</option>
                  <option value="youtube">YouTube</option>
                  <option value="facebook">Facebook Reels</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Kênh / Người review</span>
                <input
                  value={editing.reviewer ?? ''}
                  onChange={(e) => setEditing({ ...editing, reviewer: e.target.value })}
                  placeholder="@gpatools.review"
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <div className="sm:col-span-2">
                <VideoInputField
                  label="Video & Đường dẫn Video (URL)"
                  value={editing.videoUrl ?? ''}
                  posterUrl={editing.thumbnailUrl}
                  onChange={(nextUrl) =>
                    setEditing((prev) => (prev ? { ...prev, videoUrl: nextUrl } : prev))
                  }
                  onDurationDetected={(duration) =>
                    setEditing((prev) => (prev ? { ...prev, duration } : prev))
                  }
                  onErrorToast={(msg) => onToast('error', msg)}
                />
              </div>

              <label className="block">
                <span className="mb-1 block font-medium">Thời lượng</span>
                <input
                  value={editing.duration ?? ''}
                  onChange={(e) => setEditing({ ...editing, duration: e.target.value })}
                  placeholder="01:15"
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Thứ tự sắp xếp</span>
                <input
                  type="number"
                  min={1}
                  value={editing.sortOrder ?? 1}
                  onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Lượt xem hiển thị</span>
                <input
                  value={editing.viewsLabel ?? ''}
                  onChange={(e) => setEditing({ ...editing, viewsLabel: e.target.value })}
                  placeholder="128K lượt xem"
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Lượt thích hiển thị</span>
                <input
                  value={editing.likesLabel ?? ''}
                  onChange={(e) => setEditing({ ...editing, likesLabel: e.target.value })}
                  placeholder="9.4K"
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1 block font-medium">Sản phẩm được review</span>
                <select
                  value={editing.productId ?? ''}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    const found = products.find((p) => p.id === selectedId);
                    setEditing({
                      ...editing,
                      productId: selectedId,
                      productName: found ? found.name : editing.productName,
                      thumbnailUrl: editing.thumbnailUrl || found?.imageUrl || '',
                    });
                  }}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                >
                  <option value="">-- Chọn sản phẩm liên kết --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1 block font-medium">
                  Điểm nhấn trong video (mỗi dòng 1 ý)
                </span>
                <textarea
                  rows={4}
                  value={editing.highlightsText ?? ''}
                  onChange={(e) => setEditing({ ...editing, highlightsText: e.target.value })}
                  placeholder={'Khoan thép hộp 4mm cực ngọt\nĐộ rung thấp, mô-tơ không chổi than\nPin dùng liên tục 4 giờ'}
                  className="w-full rounded-lg border border-[#D4D4D8] p-2.5"
                />
              </label>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 sm:col-span-2">
                <span className="font-medium text-[#0A0A0A]">Hiển thị video trên website</span>
                <ToggleSwitch
                  checked={editing.isPublished ?? true}
                  onChange={(next) => setEditing({ ...editing, isPublished: next })}
                  label={editing.isPublished ?? true ? 'Bật' : 'Tắt'}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#F4F4F5] pt-3">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Đang lưu...' : 'Lưu Video Review'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal xem trước video review */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <span className="text-xs font-semibold uppercase text-[#DC2626]">
                Xem trước Video: {PLATFORM_META[previewItem.platform]?.label}
              </span>
              <button type="button" onClick={() => setPreviewItem(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>

            <div className="space-y-3">
              {previewItem.videoUrl && isDirectVideoUrl(previewItem.videoUrl) ? (
                <div className="relative overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#0A0A0A]">
                  <video
                    src={previewItem.videoUrl}
                    poster={
                      previewItem.thumbnailUrl && isSafeMediaOrLinkUrl(previewItem.thumbnailUrl)
                        ? previewItem.thumbnailUrl
                        : undefined
                    }
                    controls
                    preload="metadata"
                    playsInline
                    className="max-h-80 w-full bg-black object-contain"
                  />
                </div>
              ) : (
                previewItem.thumbnailUrl &&
                isSafeMediaOrLinkUrl(previewItem.thumbnailUrl) && (
                  <div className="relative overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#0A0A0A]">
                    <img
                      src={previewItem.thumbnailUrl}
                      alt={previewItem.title}
                      className="max-h-64 w-full object-cover opacity-90"
                    />
                    <span className="absolute right-3 bottom-3 rounded bg-black/80 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {previewItem.duration}
                    </span>
                  </div>
                )
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                <span className="font-semibold text-[#0A0A0A]">{previewItem.reviewer}</span>
                <span>· {previewItem.viewsLabel}</span>
                <span>· {previewItem.likesLabel} thích</span>
              </div>

              <h3 className="text-base font-bold text-[#0A0A0A]">{previewItem.title}</h3>

              {previewItem.productName && (
                <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-xs">
                  <span className="text-[#71717A]">Sản phẩm liên kết: </span>
                  <span className="font-semibold text-[#0A0A0A]">{previewItem.productName}</span>
                </div>
              )}

              {previewItem.highlights.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#0A0A0A]">Điểm nhấn review:</div>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-[#52525B]">
                    {previewItem.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}

              {previewItem.videoUrl && isSafeMediaOrLinkUrl(previewItem.videoUrl) && (
                <div className="pt-1">
                  <a
                    href={previewItem.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
                  >
                    <span>Mở liên kết video gốc</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa video review"
        description={`Bạn chắc chắn muốn xóa video review "${deleteTarget?.title}"?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
