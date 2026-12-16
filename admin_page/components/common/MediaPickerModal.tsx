/**
 * @file admin_page/components/common/MediaPickerModal.tsx
 * @description Hộp thoại chọn ảnh dùng chung từ Thư viện Media (tái sử dụng ảnh đã tải lên, không tạo bản sao).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Search, Upload, X } from 'lucide-react';
import { adminFetch } from '../../services/apiClient';
import { MediaAssetItem } from '../../types/admin';

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  onErrorToast?: (msg: string) => void;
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

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  open,
  onClose,
  onSelect,
  onErrorToast,
}) => {
  const [items, setItems] = useState<MediaAssetItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'upload' | 'asset'>('all');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: MediaAssetItem[] }>('/media');
      setItems(res.items);
    } catch (err) {
      onErrorToast?.(err instanceof Error ? err.message : 'Không thể tải thư viện media.');
    } finally {
      setLoading(false);
    }
  }, [onErrorToast]);

  useEffect(() => {
    if (open) {
      void loadMedia();
    }
  }, [open, loadMedia]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        item.filename.toLowerCase().includes(q) ||
        item.usedIn.some((u) => u.name.toLowerCase().includes(q))
      );
    });
  }, [items, query, sourceFilter]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const dataBase64 = await readFileAsBase64(file);
      const res = await adminFetch<{ url: string }>('/media/upload', {
        method: 'POST',
        body: { filename: file.name, mimeType: file.type, dataBase64 },
      });
      await loadMedia();
      onSelect(res.url);
      onClose();
    } catch (err) {
      onErrorToast?.(err instanceof Error ? err.message : 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F172A]/60 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl text-xs"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3 sm:px-6 sm:py-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#0F172A]">
              Chọn ảnh từ Thư viện Media dùng chung
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Tái sử dụng ảnh đã tải lên để đồng bộ giao diện và tránh lưu trùng bản sao.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 sm:px-6">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên tệp hoặc tên sản phẩm/bài viết đang dùng..."
                className="h-8 w-full rounded-lg border border-[#CBD5E1] bg-white pr-3 pl-8 text-xs"
              />
            </div>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'all' | 'upload' | 'asset')}
              className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs"
            >
              <option value="all">Tất cả nguồn ({items.length})</option>
              <option value="upload">Đã tải lên</option>
              <option value="asset">Kho ảnh hệ thống</option>
            </select>
          </div>

          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              <span>{uploading ? 'Đang tải...' : 'Tải ảnh mới & Chọn'}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-[#64748B]">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#DC2626]" />
              <span>Đang tải danh sách hình ảnh...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-[#64748B]">
              Không tìm thấy ảnh phù hợp trong thư viện media.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.url);
                    onClose();
                  }}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white text-left transition-colors hover:border-[#DC2626] cursor-pointer"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F8FAFC]">
                    <img
                      src={item.url}
                      alt={item.filename}
                      loading="lazy"
                      className="h-full w-full object-contain p-1.5"
                    />
                    <span className="absolute right-2 bottom-2 hidden items-center gap-1 rounded bg-[#DC2626] px-2 py-0.5 text-[10px] font-semibold text-white group-hover:inline-flex">
                      <Check className="h-3 w-3" />
                      <span>Chọn</span>
                    </span>
                  </div>
                  <div className="p-2.5 space-y-0.5">
                    <div className="truncate font-medium text-[#0F172A]">{item.filename}</div>
                    <div className="flex items-center justify-between text-[10px] text-[#64748B] tabular-nums">
                      <span>{item.source === 'upload' ? 'Đã tải lên' : 'Kho ảnh'}</span>
                      <span>
                        {item.usedIn.length > 0 ? `Dùng tại ${item.usedIn.length} mục` : 'Chưa dùng'}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
