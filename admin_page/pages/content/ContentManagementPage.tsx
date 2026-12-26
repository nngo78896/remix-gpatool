/**
 * @file frontend/admin_page/pages/content/ContentManagementPage.tsx
 * @description Nhóm 4: Giao diện & Nội dung — Gộp 5 tab tinh gọn:
 * Tab A: Bố cục website | Tab B: Banner | Tab C: Bài viết | Tab D: Video & Nội dung khác | Tab E: Thư viện media.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Layers,
  Newspaper,
  Plus,
  ShieldAlert,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  AdminPageHeader,
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
  ToggleSwitch,
} from '../../components/common/AdminUi';
import { AdminThumbnail, ImageInputField } from '../../components/common/AdminImageField';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import { ContentBlockType, WebsiteContentBlock } from '../../types/admin';
import { formatDateTimeVN, isSafeMediaOrLinkUrl } from '../../utils/formatters';
import { ArticlesPage } from '../articles/ArticlesPage';
import { BannersPage } from '../banners/BannersPage';
import { MerchandisingPage } from '../merchandising/MerchandisingPage';
import { VideoReviewsPage } from '../video-reviews/VideoReviewsPage';
import { MediaLibraryTab } from './MediaLibraryTab';

const BLOCK_TYPE_LABELS: Record<ContentBlockType, string> = {
  logo: 'Logo thương hiệu',
  header: 'Header / Thanh thông báo',
  footer: 'Footer chân trang',
  menu: 'Menu điều hướng',
  category_menu: 'Menu danh mục',
  hero_banner: 'Banner trang chủ',
  slider: 'Slider trình chiếu',
  popup: 'Popup khuyến mãi',
  featured_products: 'Khối Sản phẩm nổi bật',
  new_products: 'Khối Sản phẩm mới',
  bestseller_products: 'Khối Sản phẩm bán chạy',
  promo_products: 'Khối Sản phẩm khuyến mãi',
  page_about: 'Trang Giới thiệu',
  page_contact: 'Trang Liên hệ',
  page_policy: 'Trang Chính sách chung',
  page_buying_guide: 'Hướng dẫn mua hàng',
  page_warranty: 'Chính sách Bảo hành',
  page_shipping: 'Chính sách Vận chuyển',
  page_payment: 'Hướng dẫn Thanh toán',
};

const STATIC_PAGE_TYPES = new Set<ContentBlockType>([
  'page_about',
  'page_contact',
  'page_policy',
  'page_buying_guide',
  'page_warranty',
  'page_shipping',
  'page_payment',
]);

export type ContentHubTab =
  | 'layout'
  | 'banners'
  | 'articles'
  | 'video_other'
  | 'media'
  | 'blocks'
  | 'video_reviews';

type NormalizedContentTab = 'layout' | 'banners' | 'articles' | 'video_other' | 'media';

function normalizeContentTab(tab?: string): NormalizedContentTab {
  if (tab === 'banners') return 'banners';
  if (tab === 'articles') return 'articles';
  if (tab === 'video_other' || tab === 'video_reviews') return 'video_other';
  if (tab === 'media') return 'media';
  return 'layout';
}

export const ContentManagementPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  onNavigate?: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  initialTab?: ContentHubTab;
  focusItemId?: string;
}> = ({ onToast, onNavigate, initialTab, focusItemId }) => {
  const { can, canView } = useAdminAuth();

  const availableTabs = useMemo(() => {
    const list: { id: NormalizedContentTab; label: string; icon: React.ReactNode }[] = [];
    if (canView('merchandising') || canView('content')) {
      list.push({
        id: 'layout',
        label: 'Bố cục trang chủ',
        icon: <Layers className="h-3.5 w-3.5" />,
      });
    }
    if (canView('banners')) {
      list.push({
        id: 'banners',
        label: 'Banner & Slider',
        icon: <ImageIcon className="h-3.5 w-3.5" />,
      });
    }
    if (canView('articles')) {
      list.push({
        id: 'articles',
        label: 'Bài viết & Tin tức',
        icon: <Newspaper className="h-3.5 w-3.5" />,
      });
    }
    if (canView('video_reviews') || canView('content')) {
      list.push({
        id: 'video_other',
        label: 'Video & Trang tĩnh',
        icon: <Video className="h-3.5 w-3.5" />,
      });
    }
    if (canView('content') || canView('products') || canView('banners') || canView('articles')) {
      list.push({
        id: 'media',
        label: 'Thư viện Media',
        icon: <FileText className="h-3.5 w-3.5" />,
      });
    }
    return list;
  }, [canView]);

  const normalizedInitial = normalizeContentTab(initialTab);
  const [activeTab, setActiveTab] = useState<NormalizedContentTab>(() => {
    if (availableTabs.some((t) => t.id === normalizedInitial)) return normalizedInitial;
    return availableTabs[0]?.id ?? 'layout';
  });

  // Chỉ đồng bộ khi initialTab thực sự thay đổi từ điều hướng bên ngoài (tránh ghi đè tab người dùng vừa bấm)
  const prevInitialTabRef = useRef<ContentHubTab | undefined>(initialTab);
  useEffect(() => {
    if (prevInitialTabRef.current === initialTab) return;
    prevInitialTabRef.current = initialTab;
    if (!initialTab) return;
    const target = normalizeContentTab(initialTab);
    if (availableTabs.some((t) => t.id === target)) {
      setActiveTab(target);
    }
  }, [initialTab, availableTabs]);

  // Nếu tab hiện tại không còn nằm trong quyền xem thì chuyển về tab đầu tiên hợp lệ
  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [availableTabs, activeTab]);

  const [blocks, setBlocks] = useState<WebsiteContentBlock[]>([]);
  const [loadingBlocks, setLoadingBlocks] = useState(false);
  const [blocksError, setBlocksError] = useState('');
  const [showStructBlocks, setShowStructBlocks] = useState(false);
  const [editing, setEditing] = useState<Partial<WebsiteContentBlock> | null>(null);
  const [previewItem, setPreviewItem] = useState<WebsiteContentBlock | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WebsiteContentBlock | null>(null);

  const loadBlocks = useCallback(async () => {
    if (!canView('content')) {
      setLoadingBlocks(false);
      return;
    }
    setLoadingBlocks(true);
    setBlocksError('');
    try {
      const res = await adminFetch<{ items: WebsiteContentBlock[] }>('/content');
      setBlocks(res.items);
    } catch (err) {
      setBlocksError(err instanceof Error ? err.message : 'Không thể tải cấu hình khối nội dung.');
    } finally {
      setLoadingBlocks(false);
    }
  }, [canView]);

  useEffect(() => {
    if (activeTab === 'layout' || activeTab === 'video_other') {
      void loadBlocks();
    }
  }, [activeTab, loadBlocks]);

  const structuralBlocks = useMemo(
    () => blocks.filter((b) => !STATIC_PAGE_TYPES.has(b.type)),
    [blocks]
  );
  const staticPageBlocks = useMemo(
    () => blocks.filter((b) => STATIC_PAGE_TYPES.has(b.type)),
    [blocks]
  );

  const structPagination = usePagination(structuralBlocks);
  const staticPagination = usePagination(staticPageBlocks);

  const handleSaveBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim() || !editing.type) return;
    try {
      if (editing.id) {
        const res = await adminFetch<{ item: WebsiteContentBlock }>(`/content/${editing.id}`, {
          method: 'PUT',
          body: editing,
        });
        setBlocks((prev) => prev.map((b) => (b.id === res.item.id ? res.item : b)));
        onToast('success', `Đã cập nhật "${res.item.title}".`);
      } else {
        const res = await adminFetch<{ item: WebsiteContentBlock }>('/content', {
          method: 'POST',
          body: editing,
        });
        setBlocks((prev) => [...prev, res.item]);
        onToast('success', `Đã thêm "${res.item.title}".`);
      }
      setEditing(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu nội dung.');
    }
  };

  const handleToggleVisible = async (block: WebsiteContentBlock) => {
    try {
      const res = await adminFetch<{ item: WebsiteContentBlock }>(`/content/${block.id}`, {
        method: 'PUT',
        body: { isVisible: !block.isVisible },
      });
      setBlocks((prev) => prev.map((b) => (b.id === res.item.id ? res.item : b)));
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đổi trạng thái.');
    }
  };

  const handleDeleteBlock = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/content/${deleteTarget.id}`, { method: 'DELETE' });
      setBlocks((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      onToast('success', `Đã xóa "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa khối nội dung.');
    }
  };

  const renderBlocksTable = (
    items: WebsiteContentBlock[],
    paginated: ReturnType<typeof usePagination<WebsiteContentBlock>>,
    unitLabel: string
  ) => (
    <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
          <thead className="bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
            <tr>
              <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Hình ảnh</th>
              <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Khối nội dung & Vị trí</th>
              <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Trạng thái</th>
              <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Cập nhật</th>
              <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4F4F5]">
            {paginated.pagedItems.map((block) => (
              <tr key={block.id} className="hover:bg-[#FAFAFA]">
                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                  <AdminThumbnail
                    src={block.imageUrl}
                    alt={block.title}
                    size="banner"
                    fit={block.type === 'logo' ? 'contain' : 'cover'}
                  />
                </td>
                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-semibold text-white">
                      #{block.sortOrder} · {BLOCK_TYPE_LABELS[block.type]}
                    </span>
                    <span className="text-[11px] font-medium text-[#71717A]">{block.position}</span>
                  </div>
                  <h3 className="mt-1 text-xs sm:text-sm font-bold text-[#0A0A0A]">{block.title}</h3>
                  <p className="max-w-[180px] sm:max-w-lg truncate text-[#52525B]">
                    {block.summary || block.bodyText}
                  </p>
                </td>
                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                  {can('content', 'edit') ? (
                    <ToggleSwitch
                      checked={block.isVisible}
                      onChange={() => void handleToggleVisible(block)}
                      label={block.isVisible ? 'Bật' : 'Tắt'}
                      title={block.isVisible ? 'Tắt hiển thị khối nội dung' : 'Bật hiển thị khối nội dung'}
                    />
                  ) : (
                    <span
                      className={`whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-medium ${
                        block.isVisible
                          ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                          : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]'
                      }`}
                    >
                      {block.isVisible ? 'Đang hiển thị' : 'Đang ẩn'}
                    </span>
                  )}
                </td>
                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-[11px] text-[#71717A]">
                  <div className="font-medium text-[#0A0A0A]">{block.updatedBy}</div>
                  <div>{formatDateTimeVN(block.updatedAt)}</div>
                </td>
                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">
                  <div className="inline-flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(block)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#64748B]" />
                      <span>Xem</span>
                    </button>
                    {can('content', 'edit') && (
                      <button
                        type="button"
                        onClick={() => setEditing(block)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 font-medium text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Sửa</span>
                      </button>
                    )}
                    {can('content', 'delete') && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(block)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {items.length > 0 && (
        <PaginationBar
          page={paginated.page}
          pageSize={paginated.pageSize}
          totalItems={paginated.totalItems}
          onPageChange={paginated.setPage}
          unitLabel={unitLabel}
        />
      )}
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <AdminPageHeader
        title="Giao diện & Nội dung"
        subtitle="Quản lý tập trung Bố cục trang chủ, Banner, Bài viết, Video review, Trang tĩnh và Thư viện media dùng chung."
      />

      {availableTabs.length > 1 && (
        <div className="flex w-full sm:inline-flex sm:w-auto overflow-x-auto no-scrollbar items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1 sm:p-1.5">
          {availableTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* TAB A: Bố cục website */}
      {activeTab === 'layout' && (
        <div className="space-y-5">
          {canView('merchandising') && (
            <MerchandisingPage
              embedded
              onToast={onToast}
              focusItemId={focusItemId}
            />
          )}

          {canView('content') && (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Khối cấu trúc Header / Footer / Menu / Popup ({structuralBlocks.length})
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Thanh thông báo đầu trang tự động chạy chữ (có nút đóng). Menu Danh mục trên mobile cao full màn hình (gồm Tin tức &amp; Về công ty). Footer Liên kết nhanh đã ẩn Tin tức và Liên hệ.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {can('content', 'create') && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          type: 'header',
                          title: '',
                          position: 'Trang chủ',
                          sortOrder: structuralBlocks.length + 1,
                          isVisible: true,
                          summary: '',
                          bodyText: '',
                          linkUrl: '',
                          imageUrl: '',
                          ctaLabel: '',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Thêm khối giao diện</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowStructBlocks((s) => !s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] cursor-pointer"
                  >
                    <span>{showStructBlocks ? 'Thu gọn' : 'Mở danh sách'}</span>
                    {showStructBlocks ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {showStructBlocks && (
                <>
                  {blocksError && <ErrorBanner message={blocksError} onRetry={loadBlocks} />}
                  {loadingBlocks ? (
                    <LoadingState />
                  ) : (
                    renderBlocksTable(structuralBlocks, structPagination, 'khối giao diện')
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB B: Banner */}
      {activeTab === 'banners' && (
        <BannersPage
          embedded
          onToast={onToast}
          onNavigate={onNavigate}
          focusItemId={focusItemId}
        />
      )}

      {/* TAB C: Bài viết */}
      {activeTab === 'articles' && (
        <ArticlesPage
          embedded
          onToast={onToast}
          onNavigate={onNavigate}
          focusItemId={focusItemId}
        />
      )}

      {/* TAB D: Video & Nội dung khác (Trang giới thiệu, Liên hệ, Chính sách) */}
      {activeTab === 'video_other' && (
        <div className="space-y-6">
          {canView('video_reviews') && (
            <VideoReviewsPage
              embedded
              onToast={onToast}
              focusItemId={focusItemId}
            />
          )}

          {canView('content') && (
            <div className="space-y-3 border-t border-[#E2E8F0] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
                    Trang giới thiệu, Liên hệ & Chính sách tĩnh ({staticPageBlocks.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Quản lý nội dung trang Giới thiệu, Liên hệ, Chính sách bảo hành, Vận chuyển & Thanh toán.
                  </p>
                </div>
                {can('content', 'create') && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        type: 'page_about',
                        title: '',
                        position: 'Trang nội dung tĩnh',
                        sortOrder: staticPageBlocks.length + 1,
                        isVisible: true,
                        summary: '',
                        bodyText: '',
                        linkUrl: '',
                        imageUrl: '',
                        ctaLabel: '',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E293B] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Thêm trang nội dung</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white px-4 py-2.5 text-xs text-[#52525B]">
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>
                  Bảo mật CMS: Hệ thống tự động chặn thẻ <code>&lt;script&gt;</code> và đường dẫn không an toàn khi lưu.
                </span>
              </div>

              {blocksError && <ErrorBanner message={blocksError} onRetry={loadBlocks} />}
              {loadingBlocks ? (
                <LoadingState />
              ) : (
                renderBlocksTable(staticPageBlocks, staticPagination, 'trang tĩnh')
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB E: Thư viện media dùng chung */}
      {activeTab === 'media' && (
        <MediaLibraryTab
          canUpload={
            can('content', 'create') ||
            can('products', 'create') ||
            can('banners', 'create') ||
            can('articles', 'create')
          }
          canDelete={can('content', 'delete') || can('products', 'delete')}
          onToast={onToast}
        />
      )}

      {/* Modal tạo/sửa khối nội dung / trang tĩnh */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-2.5 sm:p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleSaveBlock}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-md space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h2 className="text-sm sm:text-base font-bold">
                {editing.id ? 'Chỉnh sửa nội dung' : 'Thêm nội dung mới'}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-medium">Loại nội dung *</span>
                <select
                  value={editing.type ?? 'page_about'}
                  onChange={(e) =>
                    setEditing({ ...editing, type: e.target.value as ContentBlockType })
                  }
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                >
                  {(Object.keys(BLOCK_TYPE_LABELS) as ContentBlockType[]).map((k) => (
                    <option key={k} value={k}>
                      {BLOCK_TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Vị trí hiển thị & Thứ tự</span>
                <div className="flex gap-2">
                  <input
                    value={editing.position ?? ''}
                    onChange={(e) => setEditing({ ...editing, position: e.target.value })}
                    className="h-9 flex-1 rounded-lg border border-[#D4D4D8] px-3"
                  />
                  <input
                    type="number"
                    value={editing.sortOrder ?? 1}
                    onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })}
                    className="h-9 w-20 rounded-lg border border-[#D4D4D8] px-2 tabular-nums"
                  />
                </div>
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1 block font-medium">Tiêu đề *</span>
                <input
                  required
                  value={editing.title ?? ''}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1 block font-medium">Tóm tắt hiển thị</span>
                <input
                  value={editing.summary ?? ''}
                  onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1 block font-medium">Nội dung chi tiết (văn bản thuần)</span>
                <textarea
                  rows={5}
                  value={editing.bodyText ?? ''}
                  onChange={(e) => setEditing({ ...editing, bodyText: e.target.value })}
                  className="w-full rounded-lg border border-[#D4D4D8] p-3"
                />
              </label>

              <div className="sm:col-span-2">
                <ImageInputField
                  label="Hình ảnh minh họa (nếu có)"
                  fit={editing.type === 'logo' ? 'contain' : 'cover'}
                  value={editing.imageUrl ?? ''}
                  onChange={(url) => setEditing({ ...editing, imageUrl: url })}
                  onErrorToast={(msg) => onToast('error', msg)}
                />
              </div>

              <label className="block">
                <span className="mb-1 block font-medium">Link nút CTA</span>
                <input
                  value={editing.linkUrl ?? ''}
                  onChange={(e) => setEditing({ ...editing, linkUrl: e.target.value })}
                  placeholder="/lien-he"
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Nhãn nút CTA</span>
                <input
                  value={editing.ctaLabel ?? ''}
                  onChange={(e) => setEditing({ ...editing, ctaLabel: e.target.value })}
                  placeholder="Xem chi tiết"
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Hiển thị từ ngày</span>
                <input
                  type="datetime-local"
                  value={editing.startAt?.slice(0, 16) ?? ''}
                  onChange={(e) => setEditing({ ...editing, startAt: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Đến ngày</span>
                <input
                  type="datetime-local"
                  value={editing.endAt?.slice(0, 16) ?? ''}
                  onChange={(e) => setEditing({ ...editing, endAt: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white cursor-pointer"
              >
                Lưu nội dung
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal xem trước */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-2.5 sm:p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-md space-y-3.5 sm:space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <span className="text-xs font-semibold uppercase text-[#DC2626]">
                Xem trước: {BLOCK_TYPE_LABELS[previewItem.type]}
              </span>
              <button type="button" onClick={() => setPreviewItem(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>
            <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 sm:p-5 space-y-3">
              {previewItem.imageUrl && isSafeMediaOrLinkUrl(previewItem.imageUrl) && (
                <div className="overflow-hidden rounded-lg border border-[#E4E4E7] bg-white">
                  <img
                    src={previewItem.imageUrl}
                    alt={previewItem.title}
                    className="max-h-56 w-full object-contain"
                  />
                </div>
              )}
              <h3 className="text-lg font-bold text-[#0A0A0A]">{previewItem.title}</h3>
              {previewItem.summary && (
                <p className="text-sm font-medium text-[#52525B]">{previewItem.summary}</p>
              )}
              <p className="text-sm leading-relaxed text-[#0A0A0A] whitespace-pre-line">
                {previewItem.bodyText}
              </p>
              {previewItem.ctaLabel && (
                <div className="pt-2">
                  <span className="inline-block rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white">
                    {previewItem.ctaLabel}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa nội dung"
        description={`Bạn chắc chắn muốn xóa "${deleteTarget?.title}"?`}
        onConfirm={handleDeleteBlock}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
