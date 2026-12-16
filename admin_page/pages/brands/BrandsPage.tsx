/**
 * @file admin_page/pages/brands/BrandsPage.tsx
 * @description Tab B của Danh mục & Thương hiệu: Thương hiệu, Logo, Banner, Sản phẩm liên kết tự động, Sản phẩm nổi bật, Xem trước trang hãng & SEO.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Eye, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { AdminThumbnail, ImageInputField } from '../../components/common/AdminImageField';
import { ConfirmDialog, ErrorBanner, LoadingState } from '../../components/common/AdminUi';
import { WhereDisplayedPanel } from '../../components/common/WhereDisplayedPanel';
import { PaginationBar } from '../../components/tables/DataTable';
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
  const [editing, setEditing] = useState<Partial<AdminBrand> | null>(null);
  const [previewBrand, setPreviewBrand] = useState<AdminBrand | null>(null);
  const [recQuery, setRecQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminBrand | null>(null);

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
    if (match) setEditing(match);
  }, [focusItemId, brands]);

  const brandsPagination = usePagination(brands);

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
    if (!editing?.name?.trim()) return;
    try {
      const slug = editing.slug?.trim() || toSlug(editing.name);
      const payload = {
        ...editing,
        slug,
        seo: {
          seoTitle: editing.seo?.seoTitle?.trim() || `${editing.name.trim()} Chính Hãng | GPA Tools`,
          metaDescription:
            editing.seo?.metaDescription?.trim() || editing.description?.trim() || editing.name.trim(),
          slug,
          canonicalUrl: editing.seo?.canonicalUrl?.trim() || `/mua-sam-theo-thuong-hieu/${slug}`,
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
        onToast('success', `Đã cập nhật thương hiệu ${res.item.name}.`);
      } else {
        const res = await adminFetch<{ item: AdminBrand }>('/brands', {
          method: 'POST',
          body: payload,
        });
        setBrands((prev) => [...prev, res.item]);
        onToast('success', `Đã thêm thương hiệu ${res.item.name}.`);
      }
      setEditing(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu thương hiệu.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/brands/${deleteTarget.id}`, { method: 'DELETE' });
      setBrands((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      onToast('success', `Đã xóa thương hiệu ${deleteTarget.name}.`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa thương hiệu.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        {!embedded ? (
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Thương hiệu & Nhà sản xuất</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Mỗi thương hiệu có trang riêng trên website tự động gom toàn bộ sản phẩm gắn hãng.
            </p>
          </div>
        ) : (
          <p className="text-xs text-[#64748B]">
            Trang thương hiệu tự động hiển thị toàn bộ sản phẩm đang bán của hãng và các sản phẩm được chọn nổi bật.
          </p>
        )}
        {can('brands', 'create') && (
          <button
            type="button"
            onClick={() => {
              setRecQuery('');
              setEditing({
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
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm thương hiệu</span>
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
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Logo</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Thương hiệu</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Xuất xứ</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Sản phẩm của hãng</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Nổi bật</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F4F5]">
                {brandsPagination.pagedItems.map((brand) => {
                  const linked = productsByBrandSlug.get(brand.slug) ?? [];
                  return (
                    <tr key={brand.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <AdminThumbnail src={brand.logoUrl} alt={brand.name} size="md" fit="contain" />
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-bold text-[#0A0A0A]">{brand.name}</span>
                          <span className="text-[11px] text-[#71717A] tabular-nums">#{brand.sortOrder}</span>
                        </div>
                        <div className="text-[#52525B]">{brand.manufacturer || '—'}</div>
                        <div className="max-w-[200px] sm:max-w-md truncate font-mono text-[11px] text-[#71717A]">
                          /mua-sam-theo-thuong-hieu/{brand.slug}
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-[#52525B]">{brand.origin || '—'}</td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setPreviewBrand(brand)}
                          className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-semibold text-[#0A0A0A] hover:border-[#DC2626] hover:text-[#DC2626] tabular-nums cursor-pointer"
                        >
                          <span>{linked.length} SP</span>
                          <Eye className="h-3 w-3" />
                        </button>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">
                        {brand.isFeatured ? (
                          <span className="inline-flex items-center gap-1 rounded bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#DC2626]">
                            <Star className="h-3 w-3 fill-[#DC2626]" />
                            Nổi bật
                          </span>
                        ) : (
                          <span className="text-[#71717A]">Tiêu chuẩn</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewBrand(brand)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E4E7] px-2.5 text-[11px] font-medium text-[#0F172A] hover:border-[#0F172A] cursor-pointer"
                            title="Xem trước trang thương hiệu"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Xem trước</span>
                          </button>
                          {can('brands', 'edit') && (
                            <button
                              type="button"
                              onClick={() => {
                                setRecQuery('');
                                setEditing(brand);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                              title="Chỉnh sửa thương hiệu"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('brands', 'delete') && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(brand)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                              title="Xóa thương hiệu"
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
            page={brandsPagination.page}
            pageSize={brandsPagination.pageSize}
            totalItems={brandsPagination.totalItems}
            onPageChange={brandsPagination.setPage}
            unitLabel="thương hiệu"
          />
        </div>
      )}

      {/* Modal Chỉnh sửa Thương hiệu */}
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
                {editing.id ? 'Chỉnh sửa thương hiệu' : 'Thêm thương hiệu mới'}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-medium">Tên thương hiệu *</span>
                <input
                  required
                  value={editing.name ?? ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Đường dẫn trang thương hiệu</span>
                <input
                  value={editing.slug ?? ''}
                  placeholder="Tự động tạo từ tên nếu để trống"
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 font-mono"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Nhà sản xuất</span>
                <input
                  value={editing.manufacturer ?? ''}
                  onChange={(e) => setEditing({ ...editing, manufacturer: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Xuất xứ</span>
                <input
                  value={editing.origin ?? ''}
                  onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

            <label className="block">
              <span className="mb-1 block font-medium">Mô tả thương hiệu</span>
              <textarea
                rows={2}
                value={editing.description ?? ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full rounded-lg border border-[#D4D4D8] p-2.5"
              />
            </label>

            {/* Sản phẩm nổi bật của thương hiệu */}
            <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-semibold text-[#0A0A0A]">
                  Sản phẩm nổi bật của thương hiệu ({(editing.recommendedProductIds ?? []).length})
                </span>
                <span className="text-[11px] text-[#71717A]">
                  Ghim đầu trang thương hiệu
                </span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
                <input
                  type="search"
                  value={recQuery}
                  onChange={(e) => setRecQuery(e.target.value)}
                  placeholder="Tìm SKU hoặc tên sản phẩm thuộc thương hiệu..."
                  className="h-8 w-full rounded-lg border border-[#D4D4D8] bg-white pr-3 pl-8"
                />
              </div>
              <div className="max-h-36 overflow-y-auto rounded-lg border border-[#E4E4E7] bg-white divide-y divide-[#F4F4F5]">
                {candidateRecommendedProducts.length === 0 ? (
                  <div className="py-3 text-center text-[11px] text-[#71717A]">
                    Chưa có sản phẩm liên kết với thương hiệu này.
                  </div>
                ) : (
                  candidateRecommendedProducts.map((p) => {
                    const checked = (editing.recommendedProductIds ?? []).includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex items-center gap-2 px-3 py-1.5 hover:bg-[#FAFAFA] cursor-pointer"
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
                        <span className="font-mono text-[11px] font-semibold text-[#52525B]">
                          {p.sku}
                        </span>
                        <span className="truncate text-[#0A0A0A]">{p.name}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* SEO trang thương hiệu */}
            <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-2.5">
              <div className="font-semibold text-[#0A0A0A]">Cấu hình SEO trang thương hiệu</div>
              <label className="block">
                <span className="mb-1 block font-medium text-[#52525B]">SEO Title</span>
                <input
                  value={editing.seo?.seoTitle ?? ''}
                  placeholder={`${editing.name || 'Thương hiệu'} Chính Hãng | GPA Tools`}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      seo: { ...(editing.seo ?? ({} as AdminBrand['seo'])), seoTitle: e.target.value },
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
                        ...(editing.seo ?? ({} as AdminBrand['seo'])),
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
                sourceGroup="Danh mục & Thương hiệu · Tab Thương hiệu"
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
                    .filter((z) => z.targetBrandSlug && toSlug(z.targetBrandSlug) === toSlug(editing.slug || editing.name || ''))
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
                checked={editing.isFeatured ?? false}
                onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                className="h-4 w-4 accent-[#DC2626]"
              />
              <span>Hiển thị ở dải thương hiệu nổi bật trang chủ</span>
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
                Lưu thương hiệu
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Xem trước trang thương hiệu */}
      {previewBrand && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
          onClick={() => setPreviewBrand(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-3.5">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#0A0A0A]">
                  Xem trước trang thương hiệu: {previewBrand.name}
                </h3>
                <div className="font-mono text-[11px] text-[#64748B]">
                  /mua-sam-theo-thuong-hieu/{previewBrand.slug}
                </div>
              </div>
              <button type="button" onClick={() => setPreviewBrand(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {/* Banner + Logo thương hiệu */}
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

              {/* Sản phẩm tự động gom theo thương hiệu */}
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
                        {featuredIds.size} sản phẩm được chọn nổi bật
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
                                <div className="truncate font-semibold text-[#0F172A]">
                                  {p.name}
                                </div>
                                <div className="text-[11px] text-[#DC2626] font-semibold tabular-nums">
                                  {formatCurrencyVND(p.price)}{' '}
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
                                className="shrink-0 rounded border border-[#E2E8F0] px-2 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                              >
                                Sửa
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa thương hiệu"
        description={`Bạn chắc chắn muốn xóa thương hiệu "${deleteTarget?.name}"?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
