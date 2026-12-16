/**
 * @file frontend/admin_page/components/common/AdminImageField.tsx
 * @description Bộ component hiển thị ảnh thu nhỏ (thumbnail) và trường nhập URL / tải ảnh lên từ máy cho Admin GPA.
 */

import React, { useEffect, useRef, useState } from 'react';
import { FolderOpen, Image as ImageIcon, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { adminFetch } from '../../services/apiClient';
import { isSafeMediaOrLinkUrl } from '../../utils/formatters';
import { MediaPickerModal } from './MediaPickerModal';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3MB

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh từ máy.'));
    reader.readAsDataURL(file);
  });
}

async function uploadImageFileToServer(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Chỉ hỗ trợ định dạng ảnh PNG, JPG, WEBP hoặc GIF.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Dung lượng ảnh tối đa là 3MB.');
  }
  const dataBase64 = await readFileAsBase64(file);
  const res = await adminFetch<{ url: string }>('/media/upload', {
    method: 'POST',
    body: {
      filename: file.name,
      mimeType: file.type,
      dataBase64,
    },
  });
  return res.url;
}

export const AdminThumbnail: React.FC<{
  src?: string;
  alt: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'banner';
  fit?: 'cover' | 'contain';
  className?: string;
}> = ({ src, alt, size = 'md', fit = 'cover', className = '' }) => {
  const [failed, setFailed] = useState(false);
  const validSrc = src?.trim() && isSafeMediaOrLinkUrl(src) ? src.trim() : '';

  useEffect(() => {
    setFailed(false);
  }, [validSrc]);

  const sizeClass: Record<NonNullable<typeof size>, string> = {
    xs: 'h-8 w-8',
    sm: 'h-10 w-10',
    md: 'h-12 w-12',
    lg: 'h-14 w-14',
    banner: 'h-14 w-24',
  };

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] ${sizeClass[size]} ${className}`}
    >
      {validSrc && !failed ? (
        <img
          src={validSrc}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className={`h-full w-full ${fit === 'contain' ? 'object-contain p-1' : 'object-cover'}`}
        />
      ) : (
        <ImageIcon className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
      )}
    </div>
  );
};

export const ImageInputField: React.FC<{
  label: string;
  value?: string;
  onChange: (nextUrl: string) => void;
  placeholder?: string;
  helperText?: string;
  disabled?: boolean;
  fit?: 'cover' | 'contain';
  onErrorToast?: (msg: string) => void;
}> = ({
  label,
  value = '',
  onChange,
  placeholder = '/assets/images/... hoặc https://...',
  helperText = 'Nhập đường dẫn URL hoặc tải ảnh từ máy (PNG, JPG, WEBP, GIF ≤ 3MB).',
  disabled = false,
  fit = 'cover',
  onErrorToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalError('');
    setUploading(true);
    try {
      const url = await uploadImageFileToServer(file);
      onChange(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể tải ảnh lên.';
      setLocalError(msg);
      onErrorToast?.(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5 text-xs">
      <span className="block font-medium text-[#0A0A0A]">{label}</span>
      <div className="flex flex-col gap-2.5 sm:gap-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 sm:p-3 sm:flex-row sm:items-center">
        <AdminThumbnail src={value} alt={label} size="lg" fit={fit} className="bg-white" />

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              disabled={disabled || uploading}
              value={value}
              onChange={(e) => {
                setLocalError('');
                onChange(e.target.value);
              }}
              placeholder={placeholder}
              className="h-9 w-full min-w-0 sm:flex-1 sm:min-w-[180px] rounded-lg border border-[#D4D4D8] bg-white px-3 text-xs text-[#0A0A0A] disabled:bg-[#F4F4F5]"
            />

            {!disabled && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 font-medium text-[#0A0A0A] hover:border-[#0A0A0A] disabled:opacity-60 cursor-pointer"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-[#0F172A]" />
                  <span>Chọn từ thư viện</span>
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 font-medium text-[#0A0A0A] hover:border-[#0A0A0A] disabled:opacity-60 cursor-pointer"
                >
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#DC2626]" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-[#DC2626]" />
                  )}
                  <span>{uploading ? 'Đang tải...' : 'Tải ảnh từ máy'}</span>
                </button>
                {value.trim() && (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => onChange('')}
                    title="Xóa ảnh"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
          {localError ? (
            <p className="text-[11px] font-medium text-[#DC2626]">{localError}</p>
          ) : (
            <p className="text-[11px] text-[#71717A]">{helperText}</p>
          )}
        </div>
      </div>
      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => {
          setLocalError('');
          onChange(url);
        }}
        onErrorToast={onErrorToast}
      />
    </div>
  );
};

export const GalleryImagesField: React.FC<{
  label?: string;
  values: string[];
  onChange: (nextValues: string[]) => void;
  onErrorToast?: (msg: string) => void;
}> = ({ label = 'Thư viện ảnh phụ (Gallery)', values, onChange, onErrorToast }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlDraft, setUrlDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const handleAddUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    if (!isSafeMediaOrLinkUrl(trimmed)) {
      onErrorToast?.('Đường dẫn ảnh không hợp lệ (chỉ hỗ trợ https://, http:// hoặc /...).');
      return;
    }
    if (!values.includes(trimmed)) {
      onChange([...values, trimmed]);
    }
    setUrlDraft('');
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const url = await uploadImageFileToServer(file);
        uploadedUrls.push(url);
      }
      onChange([...values, ...uploadedUrls]);
    } catch (err) {
      onErrorToast?.(err instanceof Error ? err.message : 'Không thể tải ảnh phụ lên.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2 text-xs">
      <span className="block font-medium text-[#0A0A0A]">
        {label} ({values.length} ảnh)
      </span>
      <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 sm:p-3 space-y-2.5 sm:space-y-3">
        {values.length > 0 && (
          <div className="flex flex-wrap gap-2.5">
            {values.map((url, idx) => (
              <div key={`${url}-${idx}`} className="group relative">
                <AdminThumbnail src={url} alt={`Ảnh phụ ${idx + 1}`} size="lg" className="bg-white" />
                <button
                  type="button"
                  onClick={() => onChange(values.filter((_, i) => i !== idx))}
                  aria-label={`Xóa ảnh phụ ${idx + 1}`}
                  className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-[#FECACA] bg-white text-[#DC2626] shadow hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="Thêm URL ảnh phụ (/assets/images/... hoặc https://...)"
            className="h-8 w-full min-w-0 sm:flex-1 sm:min-w-[200px] rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-xs"
          />
          <button
            type="button"
            onClick={handleAddUrl}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D4D4D8] bg-white px-2.5 font-medium text-[#0A0A0A] hover:border-[#0A0A0A] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm URL</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleUploadFiles}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => setPickerOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-2.5 font-medium text-[#0A0A0A] hover:border-[#0A0A0A] cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Từ thư viện</span>
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3 font-medium text-white hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            <span>{uploading ? 'Đang tải...' : 'Tải nhiều ảnh'}</span>
          </button>
        </div>
      </div>
      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => {
          if (!values.includes(url)) onChange([...values, url]);
        }}
        onErrorToast={onErrorToast}
      />
    </div>
  );
};
