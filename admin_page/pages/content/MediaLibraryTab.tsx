/**
 * @file admin_page/pages/content/MediaLibraryTab.tsx
 * @description Tab E: Thư viện Media dùng chung — tìm kiếm, xem nơi đang sử dụng, tải ảnh lên một lần để tái sử dụng khắp hệ thống.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Image as ImageIcon, Loader2, Search, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog, EmptyState, LoadingState } from '../../components/common/AdminUi';
import { adminFetch } from '../../services/apiClient';
import { MediaAssetItem } from '../../types/admin';

interface MediaLibraryTabProps {
  canUpload: boolean;
  canDelete: boolean;
  onToast: (type: 'success' | 'error', message: string) => void;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

export const MediaLibraryTab: React.FC<MediaLibraryTabProps> = ({
  canUpload,
  canDelete,
  onToast,
}) => {
  const [items, setItems] = useState<MediaAssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'upload' | 'asset' | 'unused'>('all');
  const [deleteTarget, setDeleteTarget] = useState<MediaAssetItem | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: MediaAssetItem[] }>('/media');
      setItems(res.items);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể tải thư viện media.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (sourceFilter === 'upload' && item.source !== 'upload') return false;
      if (sourceFilter === 'asset' && item.source !== 'asset') return false;
      if (sourceFilter === 'unused' && item.usedIn.length > 0) return false;
      if (!q) return true;
      return (
        item.filename.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q) ||
        item.usedIn.some((u) => u.name.toLowerCase().includes(q))
      );
    });
  }, [items, query, sourceFilter]);

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const dataBase64 = await readFileAsBase64(file);
        await adminFetch<{ url: string }>('/media/upload', {
          method: 'POST',
          body: { filename: file.name, mimeType: file.type, dataBase64 },
        });
      }
      onToast('success', `Đã tải lên ${files.length} ảnh vào thư viện dùng chung.`);
      await loadMedia();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onToast('success', 'Đã sao chép đường dẫn ảnh để dán vào bất kỳ nội dung nào.');
    } catch {
      onToast('error', 'Trình duyệt không hỗ trợ sao chép tự động.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/media/${encodeURIComponent(deleteTarget.filename)}`, {
        method: 'DELETE',
      });
      onToast('success', `Đã xóa ảnh "${deleteTarget.filename}".`);
      setDeleteTarget(null);
      await loadMedia();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa ảnh.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-3.5">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
              Thư viện Media dùng chung ({items.length} tệp)
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Quản lý tập trung hình ảnh đã tải lên. Khi chọn ảnh từ thư viện, hệ thống dùng lại đường dẫn gốc mà không tạo bản sao.
            </p>
          </div>
          {canUpload && (
            <div className="shrink-0">
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleUploadFiles}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>{uploading ? 'Đang tải...' : 'Tải ảnh lên thư viện'}</span>
              </button>
            </div>
          )}
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2.5 text-xs">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên tệp, đường dẫn hoặc tên sản phẩm/bài viết đang dùng..."
              className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white pr-3 pl-9"
            />
          </div>
          <select
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(e.target.value as 'all' | 'upload' | 'asset' | 'unused')
            }
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3"
          >
            <option value="all">Tất cả ảnh ({items.length})</option>
            <option value="upload">
              Ảnh tải lên ({items.filter((i) => i.source === 'upload').length})
            </option>
            <option value="asset">
              Kho ảnh có sẵn ({items.filter((i) => i.source === 'asset').length})
            </option>
            <option value="unused">
              Ảnh chưa gắn nơi nào ({items.filter((i) => i.usedIn.length === 0).length})
            </option>
          </select>
        </div>

        {loading ? (
          <LoadingState label="Đang quét thư viện hình ảnh..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Không tìm thấy ảnh phù hợp"
            subtitle="Thử từ khóa khác hoặc tải lên hình ảnh mới để dùng chung cho sản phẩm, banner và bài viết."
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 text-xs">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-white"
              >
                <div>
                  <div className="aspect-[4/3] w-full overflow-hidden border-b border-[#F1F5F9] bg-[#F8FAFC]">
                    <img
                      src={item.url}
                      alt={item.filename}
                      loading="lazy"
                      className="h-full w-full object-contain p-2"
                    />
                  </div>
                  <div className="p-2.5 space-y-1">
                    <div className="truncate font-semibold text-[#0F172A]" title={item.filename}>
                      {item.filename}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
                      <span>{Math.max(1, Math.round(item.sizeBytes / 1024))} KB</span>
                      <span
                        className={
                          item.usedIn.length > 0 ? 'font-semibold text-[#15803D]' : 'text-[#94A3B8]'
                        }
                      >
                        {item.usedIn.length > 0
                          ? `Dùng tại ${item.usedIn.length} mục`
                          : 'Chưa sử dụng'}
                      </span>
                    </div>
                    {item.usedIn.length > 0 && (
                      <div className="line-clamp-2 text-[10px] text-[#475569]">
                        {item.usedIn.map((u) => `${u.type}: ${u.name}`).join(' · ')}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1 border-t border-[#F1F5F9] bg-[#F8FAFC] px-2.5 py-2">
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(item.url)}
                    className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Sao chép URL</span>
                  </button>
                  {canDelete && item.source === 'upload' && (
                    <button
                      type="button"
                      disabled={item.usedIn.length > 0}
                      title={
                        item.usedIn.length > 0
                          ? 'Đang được sử dụng, gỡ khỏi sản phẩm/bài viết trước khi xóa'
                          : 'Xóa ảnh tải lên'
                      }
                      onClick={() => setDeleteTarget(item)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa ảnh khỏi thư viện"
        description={`Bạn chắc chắn muốn xóa vĩnh viễn tệp "${deleteTarget?.filename}"?`}
        confirmLabel="Xóa tệp"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
