/**
 * @file frontend/admin_page/pages/promotions/PromotionsPage.tsx
 * @description Quản lý Khuyến mãi, Mã giảm giá, Chiến dịch bán hàng và Kiểm duyệt đánh giá sản phẩm.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Edit3, EyeOff, Plus, Star, TicketPercent, Trash2, X } from 'lucide-react';
import { DemoDataNotice, ErrorBanner, LoadingState, ToggleSwitch } from '../../components/common/AdminUi';
import { AdminThumbnail, ImageInputField } from '../../components/common/AdminImageField';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import {
  ProductReviewItem,
  PromotionCampaign,
  PromotionCoupon,
} from '../../types/admin';
import { formatCurrencyVND, formatDateVN } from '../../utils/formatters';

export const PromotionsPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
}> = ({ onToast, embedded = false }) => {
  const { can } = useAdminAuth();
  const [coupons, setCoupons] = useState<PromotionCoupon[]>([]);
  const [campaigns, setCampaigns] = useState<PromotionCampaign[]>([]);
  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'coupons' | 'campaigns' | 'reviews'>('coupons');

  const [couponModal, setCouponModal] = useState(false);
  const [couponForm, setCouponForm] = useState<{
    id?: string;
    code: string;
    name: string;
    discountType: 'percent' | 'fixed';
    discountValue: number;
    minOrderValue: number;
    usageLimit: number;
    scope: 'all' | 'product' | 'category' | 'brand';
    ticketImageUrl: string;
    promoImageUrl: string;
    isActive: boolean;
  }>({
    code: '',
    name: '',
    discountType: 'percent',
    discountValue: 10,
    minOrderValue: 1500000,
    usageLimit: 100,
    scope: 'all',
    ticketImageUrl: '',
    promoImageUrl: '',
    isActive: true,
  });

  const [campaignModal, setCampaignModal] = useState(false);
  const [campaignForm, setCampaignForm] = useState<{
    id?: string;
    name: string;
    bannerTitle: string;
    bannerImageUrl: string;
    ticketImageUrl: string;
    scopeLabel: string;
    isActive: boolean;
  }>({
    name: '',
    bannerTitle: '',
    bannerImageUrl: '',
    ticketImageUrl: '',
    scopeLabel: 'Toàn cửa hàng',
    isActive: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<{
        coupons: PromotionCoupon[];
        campaigns: PromotionCampaign[];
        reviews: ProductReviewItem[];
      }>('/promotions');
      setCoupons(res.coupons);
      setCampaigns(res.campaigns);
      setReviews(res.reviews);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu khuyến mãi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const couponsPagination = usePagination(coupons);
  const campaignsPagination = usePagination(campaigns);
  const reviewsPagination = usePagination(reviews);

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (couponForm.id) {
        const res = await adminFetch<{ item: PromotionCoupon }>(
          `/promotions/coupons/${couponForm.id}`,
          {
            method: 'PUT',
            body: {
              code: couponForm.code,
              name: couponForm.name,
              discountType: couponForm.discountType,
              discountValue: couponForm.discountValue,
              minOrderValue: couponForm.minOrderValue,
              usageLimit: couponForm.usageLimit,
              scope: couponForm.scope,
              ticketImageUrl: couponForm.ticketImageUrl,
              promoImageUrl: couponForm.promoImageUrl,
              isActive: couponForm.isActive,
            },
          }
        );
        setCoupons((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
        onToast('success', `Đã cập nhật mã giảm giá ${res.item.code}.`);
      } else {
        const res = await adminFetch<{ item: PromotionCoupon }>('/promotions/coupons', {
          method: 'POST',
          body: couponForm,
        });
        setCoupons((prev) => [res.item, ...prev]);
        onToast('success', `Đã tạo mã giảm giá ${res.item.code}.`);
      }
      setCouponModal(false);
      setCouponForm({
        code: '',
        name: '',
        discountType: 'percent',
        discountValue: 10,
        minOrderValue: 1500000,
        usageLimit: 100,
        scope: 'all',
        ticketImageUrl: '',
        promoImageUrl: '',
        isActive: true,
      });
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu mã giảm giá.');
    }
  };

  const handleToggleCoupon = async (coupon: PromotionCoupon) => {
    try {
      const res = await adminFetch<{ item: PromotionCoupon }>(`/promotions/coupons/${coupon.id}`, {
        method: 'PATCH',
        body: { isActive: !coupon.isActive },
      });
      setCoupons((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
      onToast('success', `Đã ${res.item.isActive ? 'kích hoạt' : 'tạm dừng'} mã ${res.item.code}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể cập nhật mã.');
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    try {
      await adminFetch(`/promotions/coupons/${id}`, { method: 'DELETE' });
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      onToast('success', 'Đã xóa mã giảm giá.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa mã.');
    }
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (campaignForm.id) {
        const res = await adminFetch<{ item: PromotionCampaign }>(
          `/promotions/campaigns/${campaignForm.id}`,
          {
            method: 'PUT',
            body: {
              name: campaignForm.name,
              bannerTitle: campaignForm.bannerTitle,
              bannerImageUrl: campaignForm.bannerImageUrl,
              ticketImageUrl: campaignForm.ticketImageUrl,
              scopeLabel: campaignForm.scopeLabel,
              isActive: campaignForm.isActive,
            },
          }
        );
        setCampaigns((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
        onToast('success', `Đã cập nhật chiến dịch "${res.item.name}".`);
      } else {
        const res = await adminFetch<{ item: PromotionCampaign }>('/promotions/campaigns', {
          method: 'POST',
          body: {
            name: campaignForm.name,
            bannerTitle: campaignForm.bannerTitle,
            bannerImageUrl: campaignForm.bannerImageUrl,
            ticketImageUrl: campaignForm.ticketImageUrl,
            scopeLabel: campaignForm.scopeLabel,
          },
        });
        setCampaigns((prev) => [res.item, ...prev]);
        onToast('success', `Đã tạo chiến dịch "${res.item.name}".`);
      }
      setCampaignModal(false);
      setCampaignForm({
        name: '',
        bannerTitle: '',
        bannerImageUrl: '',
        ticketImageUrl: '',
        scopeLabel: 'Toàn cửa hàng',
        isActive: true,
      });
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu chiến dịch.');
    }
  };

  const handleToggleCampaign = async (cmp: PromotionCampaign) => {
    try {
      const res = await adminFetch<{ item: PromotionCampaign }>(
        `/promotions/campaigns/${cmp.id}`,
        {
          method: 'PUT',
          body: {
            name: cmp.name,
            bannerTitle: cmp.bannerTitle,
            bannerImageUrl: cmp.bannerImageUrl ?? '',
            ticketImageUrl: cmp.ticketImageUrl ?? '',
            scopeLabel: cmp.scopeLabel,
            isActive: !cmp.isActive,
          },
        }
      );
      setCampaigns((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
      onToast(
        'success',
        `Đã ${res.item.isActive ? 'bật' : 'tắt'} chiến dịch "${res.item.name}".`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đổi trạng thái chiến dịch.');
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    try {
      await adminFetch(`/promotions/campaigns/${id}`, { method: 'DELETE' });
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
      onToast('success', 'Đã xóa chiến dịch khuyến mãi.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa chiến dịch.');
    }
  };

  const handleReviewStatus = async (
    review: ProductReviewItem,
    status: 'approved' | 'hidden'
  ) => {
    try {
      const res = await adminFetch<{ item: ProductReviewItem }>(
        `/promotions/reviews/${review.id}`,
        {
          method: 'PATCH',
          body: { status },
        }
      );
      setReviews((prev) => prev.map((r) => (r.id === res.item.id ? res.item : r)));
      onToast('success', status === 'approved' ? 'Đã duyệt hiển thị đánh giá.' : 'Đã ẩn đánh giá.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể cập nhật đánh giá.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        {embedded ? (
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
              Khuyến mãi, Mã giảm giá & Đánh giá
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Quản lý mã giảm giá, chiến dịch ưu đãi và kiểm duyệt đánh giá sản phẩm.
            </p>
          </div>
        ) : (
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Khuyến mãi, Chiến dịch & Đánh giá</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Quản lý mã giảm giá, ảnh vé khuyến mãi, ảnh promotion (tự động đồng bộ popup trang chủ) và đánh giá.
            </p>
          </div>
        )}
        {can('promotions', 'create') && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setCouponForm({
                  code: '',
                  name: '',
                  discountType: 'percent',
                  discountValue: 10,
                  minOrderValue: 1500000,
                  usageLimit: 100,
                  scope: 'all',
                  ticketImageUrl: '',
                  promoImageUrl: '',
                  isActive: true,
                });
                setCouponModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo mã giảm giá</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCampaignForm({
                  name: '',
                  bannerTitle: '',
                  bannerImageUrl: '',
                  ticketImageUrl: '',
                  scopeLabel: 'Toàn cửa hàng',
                  isActive: true,
                });
                setCampaignModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F4F4F5] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo chiến dịch</span>
            </button>
          </div>
        )}
      </div>

      <DemoDataNotice message="Các mã giảm giá và chiến dịch đang hoạt động sẽ tự động đồng bộ lên Popup ưu đãi của website bán hàng." />

      <div className="flex overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 border-b border-[#E4E4E7] pb-2 text-xs font-medium">
        {[
          { id: 'coupons', label: `Mã giảm giá (${coupons.length})` },
          { id: 'campaigns', label: `Chiến dịch bán hàng (${campaigns.length})` },
          { id: 'reviews', label: `Đánh giá sản phẩm (${reviews.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 sm:px-3.5 sm:py-2 cursor-pointer ${
              tab === t.id
                ? 'bg-[#0A0A0A] text-white'
                : 'border border-[#E4E4E7] bg-white text-[#52525B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading ? (
        <LoadingState />
      ) : tab === 'coupons' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
            {couponsPagination.pagedItems.map((cp) => (
            <div key={cp.id} className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 text-xs space-y-2.5 sm:space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF2F2] px-2.5 py-1 font-bold text-[#DC2626]">
                    <TicketPercent className="h-3.5 w-3.5" />
                    {cp.code}
                  </span>
                  {can('promotions', 'edit') ? (
                    <ToggleSwitch
                      checked={cp.isActive}
                      onChange={() => void handleToggleCoupon(cp)}
                      label={cp.isActive ? 'Bật' : 'Tắt'}
                      title={cp.isActive ? 'Tắt mã giảm giá' : 'Bật mã giảm giá'}
                    />
                  ) : (
                    <span
                      className={`rounded border px-2 py-0.5 font-medium ${
                        cp.isActive
                          ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                          : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]'
                      }`}
                    >
                      {cp.isActive ? 'Đang chạy' : 'Tạm dừng'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {can('promotions', 'edit') && (
                    <button
                      type="button"
                      onClick={() => {
                        setCouponForm({
                          id: cp.id,
                          code: cp.code,
                          name: cp.name,
                          discountType: cp.discountType,
                          discountValue: cp.discountValue,
                          minOrderValue: cp.minOrderValue,
                          usageLimit: cp.usageLimit,
                          scope: cp.scope,
                          ticketImageUrl: cp.ticketImageUrl ?? '',
                          promoImageUrl: cp.promoImageUrl ?? '',
                          isActive: cp.isActive,
                        });
                        setCouponModal(true);
                      }}
                      title="Chỉnh sửa mã & ảnh vé khuyến mãi"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {can('promotions', 'delete') && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCoupon(cp.id)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                      aria-label="Xóa mã giảm giá"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {(cp.ticketImageUrl || cp.promoImageUrl) && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#F4F4F5] bg-[#FAFAFA] p-2">
                  {cp.ticketImageUrl && (
                    <div className="flex items-center gap-2">
                      <AdminThumbnail src={cp.ticketImageUrl} alt={`Vé ${cp.code}`} size="banner" />
                      <span className="text-[11px] font-medium text-[#52525B]">Ảnh vé khuyến mãi</span>
                    </div>
                  )}
                  {cp.promoImageUrl && (
                    <div className="flex items-center gap-2">
                      <AdminThumbnail src={cp.promoImageUrl} alt={`Promotion ${cp.code}`} size="banner" />
                      <span className="text-[11px] font-medium text-[#52525B]">Ảnh promotion</span>
                    </div>
                  )}
                </div>
              )}

              <div className="text-sm font-semibold text-[#0A0A0A]">{cp.name}</div>
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-1.5 sm:gap-2 text-[#52525B] tabular-nums">
                <div>
                  Mức giảm:{' '}
                  <strong className="text-[#0A0A0A]">
                    {cp.discountType === 'percent'
                      ? `${cp.discountValue}%`
                      : formatCurrencyVND(cp.discountValue)}
                  </strong>
                </div>
                <div>
                  Đơn tối thiểu:{' '}
                  <strong className="text-[#0A0A0A]">{formatCurrencyVND(cp.minOrderValue)}</strong>
                </div>
                <div>
                  Lượt dùng:{' '}
                  <strong className="text-[#0A0A0A]">
                    {cp.usedCount} / {cp.usageLimit}
                  </strong>
                </div>
                <div>
                  Thời gian: {formatDateVN(cp.startAt)} → {formatDateVN(cp.endAt)}
                </div>
              </div>
            </div>
          ))}
          </div>
          {coupons.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <PaginationBar
                page={couponsPagination.page}
                pageSize={couponsPagination.pageSize}
                totalItems={couponsPagination.totalItems}
                onPageChange={couponsPagination.setPage}
                unitLabel="mã giảm giá"
              />
            </div>
          )}
        </div>
      ) : tab === 'campaigns' ? (
        <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
              <thead className="bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <tr>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Ảnh Promotion</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Ảnh Vé KM</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Chiến dịch & Tiêu đề</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Phạm vi</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Thời gian</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Trạng thái</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F4F5]">
                {campaignsPagination.pagedItems.map((cmp) => (
                  <tr key={cmp.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <AdminThumbnail
                        src={cmp.bannerImageUrl}
                        alt={cmp.name}
                        size="banner"
                      />
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <AdminThumbnail
                        src={cmp.ticketImageUrl}
                        alt={`Vé ${cmp.name}`}
                        size="banner"
                      />
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <div className="text-xs sm:text-sm font-bold text-[#0A0A0A]">{cmp.name}</div>
                      <div className="mt-0.5 font-medium text-[#DC2626]">{cmp.bannerTitle}</div>
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-[#52525B]">{cmp.scopeLabel}</td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-[#71717A] tabular-nums">
                      {formatDateVN(cmp.startAt)} → {formatDateVN(cmp.endAt)}
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">
                      {can('promotions', 'edit') ? (
                        <ToggleSwitch
                          checked={cmp.isActive}
                          onChange={() => void handleToggleCampaign(cmp)}
                          label={cmp.isActive ? 'Bật' : 'Tắt'}
                          title={cmp.isActive ? 'Tắt chiến dịch' : 'Bật chiến dịch'}
                        />
                      ) : (
                        <span
                          className={`whitespace-nowrap rounded border px-2 py-0.5 font-medium ${
                            cmp.isActive
                              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                              : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]'
                          }`}
                        >
                          {cmp.isActive ? 'Đang chạy' : 'Kết thúc'}
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {can('promotions', 'edit') && (
                          <button
                            type="button"
                            onClick={() => {
                              setCampaignForm({
                                id: cmp.id,
                                name: cmp.name,
                                bannerTitle: cmp.bannerTitle,
                                bannerImageUrl: cmp.bannerImageUrl ?? '',
                                ticketImageUrl: cmp.ticketImageUrl ?? '',
                                scopeLabel: cmp.scopeLabel,
                                isActive: cmp.isActive,
                              });
                              setCampaignModal(true);
                            }}
                            title="Chỉnh sửa chiến dịch"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {can('promotions', 'delete') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCampaign(cmp.id)}
                            title="Xóa chiến dịch"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={campaignsPagination.page}
            pageSize={campaignsPagination.pageSize}
            totalItems={campaignsPagination.totalItems}
            onPageChange={campaignsPagination.setPage}
            unitLabel="chiến dịch"
          />
        </div>
      ) : (
        <div className="space-y-3">
          {reviewsPagination.pagedItems.map((rev) => (
            <div
              key={rev.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white p-4 sm:flex-row sm:items-center text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#0A0A0A]">{rev.customerName}</span>
                  <span className="inline-flex items-center gap-0.5 text-[#B45309] font-semibold">
                    <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                    {rev.rating}/5
                  </span>
                  <span className="text-[#71717A]">· {formatDateVN(rev.createdAt)}</span>
                </div>
                <div className="font-medium text-[#52525B]">{rev.productName}</div>
                <p className="text-[#0A0A0A]">{rev.comment}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`rounded border px-2 py-0.5 font-medium ${
                    rev.status === 'approved'
                      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                      : rev.status === 'pending'
                        ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                        : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]'
                  }`}
                >
                  {rev.status === 'approved'
                    ? 'Đã duyệt'
                    : rev.status === 'pending'
                      ? 'Chờ duyệt'
                      : 'Đã ẩn'}
                </span>
                {can('promotions', 'approve') && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleReviewStatus(rev, 'approved')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-2.5 py-1.5 font-medium text-white cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Duyệt
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewStatus(rev, 'hidden')}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D4D4D8] px-2.5 py-1.5 font-medium cursor-pointer"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      Ẩn
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
          {reviews.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <PaginationBar
                page={reviewsPagination.page}
                pageSize={reviewsPagination.pageSize}
                totalItems={reviewsPagination.totalItems}
                onPageChange={reviewsPagination.setPage}
                unitLabel="đánh giá"
              />
            </div>
          )}
        </div>
      )}

      {couponModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setCouponModal(false)}
        >
          <form
            onSubmit={handleSaveCoupon}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h2 className="text-sm sm:text-base font-bold">
                {couponForm.id ? 'Chỉnh sửa mã giảm giá & ảnh vé' : 'Tạo mã giảm giá mới'}
              </h2>
              <button type="button" onClick={() => setCouponModal(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>
            <input
              required
              placeholder="Mã giảm giá (VD: GPA200K) *"
              value={couponForm.code}
              onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
              className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 uppercase"
            />
            <input
              required
              placeholder="Tên chương trình *"
              value={couponForm.name}
              onChange={(e) => setCouponForm({ ...couponForm, name: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={couponForm.discountType}
                onChange={(e) =>
                  setCouponForm({
                    ...couponForm,
                    discountType: e.target.value as 'percent' | 'fixed',
                  })
                }
                className="h-9 rounded-lg border border-[#D4D4D8] px-2"
              >
                <option value="percent">Giảm theo %</option>
                <option value="fixed">Giảm tiền cố định (VNĐ)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                value={couponForm.discountValue}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })
                }
                className="h-9 rounded-lg border border-[#D4D4D8] px-3"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-[#52525B]">Đơn tối thiểu (VNĐ)</span>
                <input
                  type="number"
                  min={0}
                  value={couponForm.minOrderValue}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, minOrderValue: Number(e.target.value) })
                  }
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[#52525B]">Giới hạn lượt dùng</span>
                <input
                  type="number"
                  min={1}
                  value={couponForm.usageLimit}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, usageLimit: Number(e.target.value) })
                  }
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
            </div>
            <select
              value={couponForm.scope}
              onChange={(e) =>
                setCouponForm({
                  ...couponForm,
                  scope: e.target.value as typeof couponForm.scope,
                })
              }
              className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
            >
              <option value="all">Áp dụng toàn cửa hàng</option>
              <option value="category">Theo danh mục</option>
              <option value="brand">Theo thương hiệu</option>
              <option value="product">Theo sản phẩm chỉ định</option>
            </select>
            <ImageInputField
              label="Ảnh vé khuyến mãi"
              value={couponForm.ticketImageUrl}
              onChange={(url) => setCouponForm({ ...couponForm, ticketImageUrl: url })}
              helperText="Hiển thị trên vé giảm giá trong Popup ưu đãi trang chủ."
              onErrorToast={(msg) => onToast('error', msg)}
            />
            <ImageInputField
              label="Ảnh promotion"
              value={couponForm.promoImageUrl}
              onChange={(url) => setCouponForm({ ...couponForm, promoImageUrl: url })}
              helperText="Ảnh poster/banner khuyến mãi hiển thị cùng mã ưu đãi."
              onErrorToast={(msg) => onToast('error', msg)}
            />
            {couponForm.id && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2">
                <span className="font-medium text-[#0A0A0A]">Mã giảm giá đang kích hoạt</span>
                <ToggleSwitch
                  checked={couponForm.isActive}
                  onChange={(next) => setCouponForm({ ...couponForm, isActive: next })}
                  label={couponForm.isActive ? 'Bật' : 'Tắt'}
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCouponModal(false)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white cursor-pointer"
              >
                Lưu mã giảm giá
              </button>
            </div>
          </form>
        </div>
      )}

      {campaignModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setCampaignModal(false)}
        >
          <form
            onSubmit={handleSaveCampaign}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h2 className="text-sm sm:text-base font-bold">
                {campaignForm.id ? 'Chỉnh sửa chiến dịch bán hàng' : 'Tạo chiến dịch bán hàng'}
              </h2>
              <button
                type="button"
                onClick={() => setCampaignModal(false)}
                className="cursor-pointer"
              >
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>
            <label className="block">
              <span className="mb-1 block font-medium">Tên chiến dịch *</span>
              <input
                required
                placeholder="VD: Sale Tháng 12..."
                value={campaignForm.name}
                onChange={(e) => setCampaignForm({ ...campaignForm, name: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium">Tiêu đề banner hiển thị *</span>
              <input
                required
                placeholder="VD: Giảm đến 25% máy khoan pin..."
                value={campaignForm.bannerTitle}
                onChange={(e) => setCampaignForm({ ...campaignForm, bannerTitle: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
              />
            </label>
            <ImageInputField
              label="Ảnh promotion (Banner / Popup)"
              value={campaignForm.bannerImageUrl}
              onChange={(url) => setCampaignForm({ ...campaignForm, bannerImageUrl: url })}
              helperText="Ảnh chính hiển thị ở phần đầu Popup khuyến mãi và banner chiến dịch."
              onErrorToast={(msg) => onToast('error', msg)}
            />
            <ImageInputField
              label="Ảnh vé khuyến mãi"
              value={campaignForm.ticketImageUrl}
              onChange={(url) => setCampaignForm({ ...campaignForm, ticketImageUrl: url })}
              helperText="Ảnh vé ưu đãi đính kèm chiến dịch trên Popup khuyến mãi."
              onErrorToast={(msg) => onToast('error', msg)}
            />
            <label className="block">
              <span className="mb-1 block font-medium">Phạm vi áp dụng</span>
              <input
                placeholder="Phạm vi áp dụng"
                value={campaignForm.scopeLabel}
                onChange={(e) => setCampaignForm({ ...campaignForm, scopeLabel: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
              />
            </label>
            {campaignForm.id && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2">
                <span className="font-medium text-[#0A0A0A]">Chiến dịch đang hoạt động</span>
                <ToggleSwitch
                  checked={campaignForm.isActive}
                  onChange={(next) => setCampaignForm({ ...campaignForm, isActive: next })}
                  label={campaignForm.isActive ? 'Bật' : 'Tắt'}
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCampaignModal(false)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white cursor-pointer"
              >
                Lưu chiến dịch
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
