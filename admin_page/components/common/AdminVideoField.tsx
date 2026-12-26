/**
 * @file admin_page/components/common/AdminVideoField.tsx
 * @description Trường nhập URL và tải trực tiếp tệp video từ máy (kéo thả hoặc chọn tệp)
 * với thanh tiến trình, kiểm tra định dạng/dung lượng, xem trước inline và tự đọc thời lượng.
 */

import React, { useRef, useState } from 'react';
import { ExternalLink, Film, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { adminUploadBinary } from '../../services/apiClient';
import { isSafeMediaOrLinkUrl } from '../../utils/formatters';

const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const EXT_TO_VIDEO_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB

export function isDirectVideoUrl(raw?: string): boolean {
  if (!raw || !raw.trim()) return false;
  const trimmed = raw.trim();
  if (!isSafeMediaOrLinkUrl(trimmed)) return false;
  if (/^\/api\/admin\/media\/vid-\d+-[a-f0-9]+\.(mp4|webm|mov)$/i.test(trimmed)) {
    return true;
  }
  const cleanPath = trimmed.split(/[?#]/)[0].toLowerCase();
  return (
    cleanPath.endsWith('.mp4') ||
    cleanPath.endsWith('.webm') ||
    cleanPath.endsWith('.mov') ||
    cleanPath.endsWith('.m4v') ||
    cleanPath.endsWith('.ogg')
  );
}

function resolveVideoMimeType(file: File): string | null {
  const normalizedType = file.type.trim().toLowerCase();
  if (ALLOWED_VIDEO_TYPES.has(normalizedType)) {
    return normalizedType;
  }
  const dotIdx = file.name.lastIndexOf('.');
  if (dotIdx >= 0) {
    const ext = file.name.slice(dotIdx + 1).toLowerCase();
    return EXT_TO_VIDEO_MIME[ext] ?? null;
  }
  return null;
}

function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function readLocalVideoDuration(file: File): Promise<string> {
  return new Promise((resolve) => {
    try {
      const objectUrl = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'metadata';
      const cleanup = () => {
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(objectUrl);
      };
      video.onloadedmetadata = () => {
        const formatted = formatDurationSeconds(video.duration);
        cleanup();
        resolve(formatted);
      };
      video.onerror = () => {
        cleanup();
        resolve('');
      };
      video.src = objectUrl;
    } catch {
      resolve('');
    }
  });
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const VideoInputField: React.FC<{
  label?: string;
  value?: string;
  posterUrl?: string;
  onChange: (nextUrl: string) => void;
  onDurationDetected?: (duration: string) => void;
  onErrorToast?: (msg: string) => void;
  disabled?: boolean;
}> = ({
  label = 'Video & Đường dẫn Video (URL)',
  value = '',
  posterUrl,
  onChange,
  onDurationDetected,
  onErrorToast,
  disabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState('');
  const [lastUploadedInfo, setLastUploadedInfo] = useState<{
    name: string;
    size: number;
  } | null>(null);

  const validValue = value.trim();
  const isSafeValue = Boolean(validValue && isSafeMediaOrLinkUrl(validValue));
  const isPlayable = isDirectVideoUrl(validValue);

  const handleUploadFile = async (file: File) => {
    setLocalError('');
    const mimeType = resolveVideoMimeType(file);
    if (!mimeType) {
      const msg = 'Chỉ hỗ trợ định dạng video MP4, WEBM hoặc MOV.';
      setLocalError(msg);
      onErrorToast?.(msg);
      return;
    }
    if (file.size === 0 || file.size > MAX_VIDEO_BYTES) {
      const msg = 'Dung lượng video tối đa là 50MB.';
      setLocalError(msg);
      onErrorToast?.(msg);
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const durationPromise = onDurationDetected ? readLocalVideoDuration(file) : Promise.resolve('');
      const [res, duration] = await Promise.all([
        adminUploadBinary<{ url: string; filename: string; sizeBytes: number }>(
          '/media/upload-video',
          file,
          {
            mimeType,
            onProgress: (pct) => setProgress(pct),
          }
        ),
        durationPromise,
      ]);
      onChange(res.url);
      setLastUploadedInfo({ name: file.name, size: file.size });
      if (duration && onDurationDetected) {
        onDurationDetected(duration);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể tải video lên máy chủ.';
      setLocalError(msg);
      onErrorToast?.(msg);
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void handleUploadFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled || uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void handleUploadFile(file);
  };

  return (
    <div className="space-y-2 text-xs">
      <span className="block font-medium text-[#0A0A0A]">{label}</span>

      <div className="space-y-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3">
        {/* Ô kéo thả / bấm để tải video trực tiếp từ máy */}
        {!disabled && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!uploading) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => {
              if (!uploading) fileInputRef.current?.click();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-[#DC2626] bg-[#FEF2F2]'
                : 'border-[#D4D4D8] bg-white hover:border-[#DC2626] hover:bg-[#FEF2F2]/30'
            } ${uploading ? 'pointer-events-none opacity-80' : ''}`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
              onChange={handleFileChange}
              className="hidden"
            />
            {uploading ? (
              <div className="w-full max-w-xs space-y-2">
                <div className="flex items-center justify-center gap-2 font-semibold text-[#0A0A0A]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#DC2626]" />
                  <span>Đang tải video lên... {progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E4E4E7]">
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ) : (
              <>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#DC2626]">
                  <UploadCloud className="h-5 w-5" />
                </span>
                <p className="mt-2 font-semibold text-[#0A0A0A]">
                  Bấm để tải video lên từ máy hoặc kéo thả vào đây
                </p>
                <p className="mt-0.5 text-[11px] text-[#71717A]">
                  Hỗ trợ MP4, WEBM, MOV · Tối đa 50MB · Tự nhận diện thời lượng
                </p>
              </>
            )}
          </div>
        )}

        {/* Xem trước video đã tải lên hoặc đường dẫn video trực tiếp */}
        {isSafeValue && isPlayable && (
          <div className="overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#0A0A0A]">
            <video
              key={validValue}
              src={validValue}
              poster={posterUrl && isSafeMediaOrLinkUrl(posterUrl) ? posterUrl : undefined}
              controls
              preload="metadata"
              playsInline
              className="max-h-56 w-full bg-black object-contain"
            />
            <div className="flex items-center justify-between gap-2 border-t border-[#27272A] bg-[#18181B] px-3 py-1.5 text-[11px] text-[#E4E4E7]">
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <Film className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                <span className="truncate">
                  {lastUploadedInfo
                    ? `${lastUploadedInfo.name} (${formatFileSize(lastUploadedInfo.size)})`
                    : validValue}
                </span>
              </span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => {
                    setLastUploadedInfo(null);
                    onChange('');
                  }}
                  className="shrink-0 text-[#FCA5A5] hover:text-white cursor-pointer"
                >
                  Xóa video
                </button>
              )}
            </div>
          </div>
        )}

        {/* Ô nhập URL video (TikTok, YouTube, Facebook hoặc link MP4) */}
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-[#52525B]">
            Hoặc dán đường dẫn video (TikTok, YouTube, Facebook, MP4)
          </span>
          <div className="flex gap-2">
            <input
              type="text"
              disabled={disabled || uploading}
              value={value}
              onChange={(e) => {
                setLocalError('');
                setLastUploadedInfo(null);
                onChange(e.target.value);
              }}
              placeholder="https://www.tiktok.com/@gpatools/... hoặc /api/admin/media/vid-..."
              className="h-9 min-w-0 flex-1 rounded-lg border border-[#D4D4D8] bg-white px-3 text-xs text-[#0A0A0A] disabled:bg-[#F4F4F5]"
            />
            {isSafeValue && !isPlayable && (
              <a
                href={validValue}
                target="_blank"
                rel="noopener noreferrer"
                title="Mở liên kết video"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4D4D8] bg-white text-[#0A0A0A] hover:border-[#0A0A0A]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {!disabled && validValue && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  setLocalError('');
                  setLastUploadedInfo(null);
                  onChange('');
                }}
                title="Xóa đường dẫn video"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {localError && <p className="text-[11px] font-medium text-[#DC2626]">{localError}</p>}
      </div>
    </div>
  );
};
