/**
 * @file src/components/account/AccountPage.tsx
 * @description Trang Tài khoản khách hàng GPA Tools (Tổng quan, Lịch sử mua hàng, Tra cứu bảo hành, Thông tin tài khoản).
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  ClipboardList,
  Copy,
  Eye,
  EyeOff,
  Heart,
  Home,
  LogIn,
  LogOut,
  MapPin,
  Phone,
  ReceiptText,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  TicketPercent,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import { fetchPublicPromotions } from '../../services/apiClient';
import { PublicCoupon } from '../../types/promotions';
import { CustomerProfile, OrderRecord, Product } from '../../types/store';
import { formatVND } from '../../utils/formatters';
import { ProductImage } from '../common/ProductImage';

export type AccountTab = 'overview' | 'orders' | 'warranty' | 'profile';

interface AccountPageProps {
  currentUser: CustomerProfile | null;
  orders: OrderRecord[];
  favoriteProducts: Product[];
  onOpenLoginModal: () => void;
  onUpdateProfile: (profile: CustomerProfile) => void;
  onLogout: () => void;
  onViewOrder: (order: OrderRecord) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onRemoveFavorite: (productId: string) => void;
  onOpenPromotions: () => void;
  onGoHome: () => void;
}

function maskPhoneNumber(phone: string): string {
  const cleaned = phone.trim();
  if (cleaned.length <= 5) return cleaned;
  return `${cleaned.slice(0, 3)}${'*'.repeat(Math.max(3, cleaned.length - 5))}${cleaned.slice(-2)}`;
}

function formatDateVN(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function getWarrantyExpiryDate(createdAt: string, warrantyMonths: number): string {
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return '—';
  d.setMonth(d.getMonth() + warrantyMonths);
  return formatDateVN(d);
}

export const AccountPage: React.FC<AccountPageProps> = ({
  currentUser,
  orders,
  favoriteProducts,
  onOpenLoginModal,
  onUpdateProfile,
  onLogout,
  onViewOrder,
  onSelectProduct,
  onAddToCart,
  onRemoveFavorite,
  onOpenPromotions,
  onGoHome,
}) => {
  const { products: liveProducts } = useLiveCatalog();
  const [activeTab, setActiveTab] = useState<AccountTab>('overview');
  const [showFullPhone, setShowFullPhone] = useState(false);

  // Promotions state synced from Admin API
  const [coupons, setCoupons] = useState<PublicCoupon[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Order history filter
  const [orderSearch, setOrderSearch] = useState('');

  // Warranty lookup state
  const [warrantyQuery, setWarrantyQuery] = useState(() => currentUser?.phone || 'VL-260891');

  // Profile form state
  const [formName, setFormName] = useState(currentUser?.name ?? '');
  const [formPhone, setFormPhone] = useState(currentUser?.phone ?? '');
  const [formEmail, setFormEmail] = useState(currentUser?.email ?? '');
  const [formAddress, setFormAddress] = useState(currentUser?.address ?? '');
  const [profileError, setProfileError] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    setFormName(currentUser?.name ?? '');
    setFormPhone(currentUser?.phone ?? '');
    setFormEmail(currentUser?.email ?? '');
    setFormAddress(currentUser?.address ?? '');
    if (currentUser?.phone) {
      setWarrantyQuery((prev) => (prev === 'VL-260891' || !prev ? currentUser.phone : prev));
    }
  }, [currentUser]);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicPromotions(controller.signal)
      .then((data) => {
        if (data?.coupons && Array.isArray(data.coupons)) {
          setCoupons(data.coupons);
        }
      })
      .catch(() => {
        // Bỏ qua nếu ngoại tuyến
      });
    return () => controller.abort();
  }, []);

  const totalOrdersCount = orders.length;
  const totalAccumulatedAmount = useMemo(
    () => orders.reduce((sum, order) => sum + order.total, 0),
    [orders]
  );

  const recentOrders = useMemo(() => orders.slice(0, 2), [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (order) =>
        order.orderCode.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q) ||
        order.items.some((item) => item.productName.toLowerCase().includes(q))
    );
  }, [orders, orderSearch]);

  const warrantyMatchedOrders = useMemo(() => {
    const q = warrantyQuery.trim().toLowerCase();
    if (!q) return [];
    const normalizedPhone = q.replace(/\s+/g, '');
    return orders.filter(
      (order) =>
        order.orderCode.toLowerCase().includes(q) ||
        order.customerPhone.replace(/\s+/g, '').includes(normalizedPhone)
    );
  }, [orders, warrantyQuery]);

  const handleCopyCoupon = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 2000);
  };

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    const cleanPhone = formPhone.trim();
    const cleanEmail = formEmail.trim();
    const cleanAddress = formAddress.trim();

    if (cleanName.length < 2) {
      setProfileError('Vui lòng nhập họ và tên (tối thiểu 2 ký tự).');
      setProfileSaved(false);
      return;
    }
    if (!/^[0-9+\s]{9,14}$/.test(cleanPhone)) {
      setProfileError('Vui lòng nhập số điện thoại hợp lệ (9–11 chữ số).');
      setProfileSaved(false);
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setProfileError('Địa chỉ email không hợp lệ.');
      setProfileSaved(false);
      return;
    }

    setProfileError('');
    onUpdateProfile({
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail || undefined,
      address: cleanAddress || undefined,
    });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 3000);
  };

  const navItems: { id: AccountTab; label: string; Icon: typeof Home }[] = [
    { id: 'overview', label: 'Tổng quan', Icon: Home },
    { id: 'orders', label: 'Lịch sử mua hàng', Icon: ClipboardList },
    { id: 'warranty', label: 'Tra cứu bảo hành', Icon: ShieldCheck },
    { id: 'profile', label: 'Thông tin tài khoản', Icon: Settings },
  ];

  const renderOrderCard = (order: OrderRecord, compact = false) => {
    const firstItem = order.items[0];
    const matchedProduct = firstItem
      ? liveProducts.find((p) => p.id === firstItem.productId)
      : undefined;
    const remainingCount = Math.max(0, order.items.length - 1);

    return (
      <div
        key={order.orderCode}
        className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 transition-colors hover:border-[#D4D4D8] sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F4F4F5] pb-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#52525B]">
            <span>
              Đơn hàng:{' '}
              <strong className="font-mono font-bold text-[#0A0A0A]">#{order.orderCode}</strong>
            </span>
            <span aria-hidden="true" className="text-[#D4D4D8]">
              •
            </span>
            <span>
              Ngày đặt hàng:{' '}
              <strong className="font-medium text-[#18181B]">
                {formatDateVN(order.createdAt)}
              </strong>
            </span>
          </div>
          <span className="inline-flex items-center rounded-md bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#15803D]">
            {order.status}
          </span>
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {firstItem && (
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#F4F4F5]">
                <ProductImage
                  src={matchedProduct?.imageUrl}
                  alt={firstItem.productName}
                  visualKind={matchedProduct?.visualKind ?? 'drill'}
                  brand={matchedProduct?.brand}
                  className="h-full w-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-bold text-[#0A0A0A]">
                  {firstItem.productName}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#52525B]">
                  <span className="font-mono font-semibold text-[#18181B] tabular-nums">
                    {formatVND(firstItem.unitPrice)}
                  </span>
                  {!compact && firstItem.variantLabel && (
                    <span className="text-[#71717A]">· {firstItem.variantLabel}</span>
                  )}
                </div>
                {remainingCount > 0 && (
                  <p className="mt-0.5 text-[11px] font-medium text-[#71717A]">
                    Cùng {remainingCount} sản phẩm khác
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[#F4F4F5] pt-2.5 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:pt-0">
            <div className="text-left sm:text-right">
              <span className="text-xs text-[#52525B]">Tổng thanh toán: </span>
              <span className="font-mono text-sm font-bold text-[#DC2626] tabular-nums">
                {formatVND(order.total)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onViewOrder(order)}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C] cursor-pointer"
            >
              <span>Xem chi tiết</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-[#F4F4F5] py-3.5 sm:py-6">
      <div className="mx-auto max-w-[1360px] space-y-3.5 px-3 sm:space-y-4 sm:px-6 lg:px-8">
        {/* Top Summary Card (no channel widget, no quick action strip below) */}
        <section
          aria-label="Thông tin tổng quan tài khoản"
          className="rounded-2xl border border-[#E4E4E7] bg-white p-3.5 shadow-xs sm:px-6 sm:py-5"
        >
          <div className="flex flex-col gap-3.5 sm:gap-5 lg:flex-row lg:items-center lg:justify-between">
            {/* User Identity */}
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] sm:h-16 sm:w-16">
                <UserRound className="h-6 w-6 sm:h-8 sm:w-8" strokeWidth={1.8} aria-hidden="true" />
              </div>

              <div className="min-w-0 space-y-1">
                <h1 className="truncate text-lg font-bold text-[#0A0A0A] sm:text-xl">
                  {currentUser ? currentUser.name : 'Khách GPA Tools'}
                </h1>

                {currentUser ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#52525B]">
                    <span className="inline-flex items-center gap-1.5 font-mono font-medium text-[#18181B]">
                      {showFullPhone ? currentUser.phone : maskPhoneNumber(currentUser.phone)}
                      <button
                        type="button"
                        onClick={() => setShowFullPhone((prev) => !prev)}
                        aria-label={showFullPhone ? 'Ẩn số điện thoại' : 'Hiện số điện thoại'}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#0A0A0A] cursor-pointer"
                      >
                        {showFullPhone ? (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </span>
                    {currentUser.email && (
                      <span className="truncate text-xs text-[#71717A]">{currentUser.email}</span>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#71717A]">
                    Đăng nhập để đồng bộ thông tin nhận hàng và theo dõi đơn hàng nhanh chóng.
                  </p>
                )}
              </div>
            </div>

            {/* Stats + Quick Action */}
            <div className="flex flex-wrap items-center gap-3.5 border-t border-[#F4F4F5] pt-3 sm:gap-8 sm:pt-4 lg:border-t-0 lg:pt-0">
              <div className="hidden h-12 w-px bg-[#E4E4E7] lg:block" aria-hidden="true" />

              {/* Total orders */}
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626] sm:h-11 sm:w-11">
                  <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-mono text-base font-bold leading-tight text-[#0A0A0A] tabular-nums sm:text-xl">
                    {totalOrdersCount}
                  </div>
                  <div className="text-[11px] text-[#52525B] sm:text-xs">Tổng số đơn hàng đã mua</div>
                </div>
              </div>

              <div className="hidden h-12 w-px bg-[#E4E4E7] sm:block" aria-hidden="true" />

              {/* Total accumulated spend */}
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626] sm:h-11 sm:w-11">
                  <ReceiptText className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-mono text-base font-bold leading-tight text-[#0A0A0A] tabular-nums sm:text-xl">
                    {formatVND(totalAccumulatedAmount)}
                  </div>
                  <div className="text-[11px] text-[#52525B] sm:text-xs">Tổng tiền tích lũy</div>
                </div>
              </div>

              {/* Action button */}
              <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 text-xs font-semibold text-[#18181B] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer sm:h-10 sm:px-3.5"
                  >
                    <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cập nhật hồ sơ</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenLoginModal}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#DC2626] px-3.5 text-xs font-bold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer sm:h-10 sm:px-4"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>Đăng nhập / Đăng ký</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Mobile Tab Navigation */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#D4D4D8]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
          {currentUser ? (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-semibold text-[#52525B] hover:text-[#DC2626] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLoginModal}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DC2626] bg-white px-3 py-2 text-xs font-semibold text-[#DC2626] cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đăng nhập</span>
            </button>
          )}
        </div>

        {/* Main 2-Column Account Body */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          {/* Desktop Left Sidebar */}
          <aside
            aria-label="Danh mục tài khoản"
            className="hidden overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-xs lg:block lg:sticky lg:top-24"
          >
            <nav className="py-2">
              {navItems.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex w-full items-center gap-3 border-l-[3px] px-4 py-3 text-left text-sm transition-colors cursor-pointer ${
                      active
                        ? 'border-[#DC2626] bg-[#FEF2F2] font-bold text-[#DC2626]'
                        : 'border-transparent font-medium text-[#27272A] hover:bg-[#FAFAFA] hover:text-[#DC2626]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${active ? 'text-[#DC2626]' : 'text-[#52525B]'}`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                );
              })}

              <div className="my-2 border-t border-[#F4F4F5]" />

              {currentUser ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex w-full items-center gap-3 border-l-[3px] border-transparent px-4 py-3 text-left text-sm font-medium text-[#27272A] hover:bg-[#FEF2F2]/60 hover:text-[#DC2626] transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4 shrink-0 text-[#52525B]" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLoginModal}
                  className="flex w-full items-center gap-3 border-l-[3px] border-transparent px-4 py-3 text-left text-sm font-semibold text-[#DC2626] hover:bg-[#FEF2F2]/60 transition-colors cursor-pointer"
                >
                  <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Đăng nhập / Đăng ký</span>
                </button>
              )}
            </nav>
          </aside>

          {/* Right Content Area */}
          <div className="min-w-0 space-y-4">
            {activeTab === 'overview' && (
              <>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
                  {/* Card 1: Đơn hàng gần đây */}
                  <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4 shadow-xs sm:p-5">
                    <div className="mb-3.5 flex items-center justify-between gap-3">
                      <h2 className="text-base font-bold text-[#0A0A0A]">Đơn hàng gần đây</h2>
                      {orders.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('orders')}
                          className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          <span>Xem tất cả</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {recentOrders.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] px-4 py-10 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626]">
                          <ClipboardList className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <p className="mt-3 text-sm text-[#52525B]">
                          Bạn chưa có đơn hàng nào gần đây.
                        </p>
                        <button
                          type="button"
                          onClick={onGoHome}
                          className="mt-3 text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Mua sắm ngay
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {recentOrders.map((order) => renderOrderCard(order, true))}
                      </div>
                    )}
                  </section>

                  {/* Card 2: Ưu đãi của bạn */}
                  <section className="flex flex-col rounded-2xl border border-[#E4E4E7] bg-white p-4 shadow-xs sm:p-5">
                    <div className="mb-3.5 flex items-center justify-between gap-3">
                      <h2 className="text-base font-bold text-[#0A0A0A]">Ưu đãi của bạn</h2>
                      {coupons.length > 0 && (
                        <button
                          type="button"
                          onClick={onOpenPromotions}
                          className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          <span>Xem ưu đãi</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {coupons.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] px-4 py-10 text-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626]">
                          <TicketPercent className="h-7 w-7" aria-hidden="true" />
                        </div>
                        <p className="mt-3 text-xs text-[#71717A]">
                          Hiện bạn chưa có mã ưu đãi riêng nào.{' '}
                          <button
                            type="button"
                            onClick={onOpenPromotions}
                            className="font-bold text-[#DC2626] hover:underline cursor-pointer"
                          >
                            Xem sản phẩm
                          </button>
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-1 flex-col justify-between space-y-2.5">
                        <div className="space-y-2.5">
                          {coupons.slice(0, 3).map((coupon) => {
                            const isCopied = copiedCode === coupon.code;
                            const discountText =
                              coupon.discountType === 'percent'
                                ? `Giảm ${coupon.discountValue}%`
                                : `Giảm ${formatVND(coupon.discountValue)}`;
                            return (
                              <div
                                key={coupon.id}
                                className="flex flex-col gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2]/40 p-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="rounded bg-[#DC2626] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                                      {coupon.code}
                                    </span>
                                    <span className="text-xs font-bold text-[#DC2626]">
                                      {discountText}
                                    </span>
                                  </div>
                                  <p className="mt-1 line-clamp-1 text-xs font-semibold text-[#18181B]">
                                    {coupon.name}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-[#71717A]">
                                    Đơn tối thiểu {formatVND(coupon.minOrderValue)} · HSD:{' '}
                                    {formatDateVN(coupon.endAt)}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCopyCoupon(coupon.code)}
                                  className="inline-flex h-8 w-fit shrink-0 items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-[11px] font-semibold text-[#18181B] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                                >
                                  {isCopied ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                                      <span className="text-[#15803D]">Đã lưu</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Lưu mã</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={onOpenPromotions}
                          className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                        >
                          Xem tất cả chương trình ưu đãi →
                        </button>
                      </div>
                    )}
                  </section>
                </div>

                {/* Card 3: Sản phẩm yêu thích */}
                <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4 shadow-xs sm:p-5">
                  <div className="mb-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-[#0A0A0A]">Sản phẩm yêu thích</h2>
                      {favoriteProducts.length > 0 && (
                        <span className="rounded-md bg-[#FEF2F2] px-2 py-0.5 text-xs font-bold text-[#DC2626]">
                          {favoriteProducts.length}
                        </span>
                      )}
                    </div>
                  </div>

                  {favoriteProducts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] px-4 py-12 text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626]">
                        <Heart className="h-8 w-8" aria-hidden="true" />
                      </div>
                      <p className="mt-3 text-xs text-[#71717A] sm:text-sm">
                        Bạn chưa có sản phẩm nào yêu thích? Hãy bắt đầu mua sắm ngay nào!{' '}
                        <button
                          type="button"
                          onClick={onGoHome}
                          className="font-bold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Mua sắm ngay
                        </button>
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {favoriteProducts.map((product) => (
                        <div
                          key={product.id}
                          className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-3 transition-shadow hover:shadow-sm"
                        >
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => onSelectProduct(product)}
                              className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] cursor-pointer"
                            >
                              <ProductImage
                                src={product.imageUrl}
                                alt={product.name}
                                visualKind={product.visualKind}
                                brand={product.brand}
                                className="h-full w-full"
                              />
                            </button>
                            <div className="min-w-0 flex-1">
                              <span className="text-[11px] font-bold uppercase text-[#71717A]">
                                {product.brand}
                              </span>
                              <button
                                type="button"
                                onClick={() => onSelectProduct(product)}
                                className="mt-0.5 line-clamp-2 text-left text-xs font-bold text-[#0A0A0A] hover:text-[#DC2626] cursor-pointer sm:text-sm"
                              >
                                {product.name}
                              </button>
                              <div className="mt-1 font-mono text-sm font-bold text-[#DC2626] tabular-nums">
                                {formatVND(product.price)}
                              </div>
                            </div>
                          </div>
                          <div className="mt-3 flex items-center gap-2 border-t border-[#F4F4F5] pt-2.5">
                            <button
                              type="button"
                              onClick={() => onAddToCart(product)}
                              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#DC2626] px-3 text-xs font-bold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
                            >
                              <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Thêm vào giỏ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveFavorite(product.id)}
                              aria-label={`Bỏ thích ${product.name}`}
                              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#71717A] hover:border-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {activeTab === 'orders' && (
              <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4 shadow-xs sm:p-5">
                <div className="flex flex-col gap-3 border-b border-[#F4F4F5] pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#0A0A0A]">Lịch sử mua hàng</h2>
                    <p className="text-xs text-[#71717A]">
                      Theo dõi trạng thái xử lý và chi tiết các đơn hàng của bạn tại GPA Tools.
                    </p>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Tìm mã đơn, sản phẩm, SĐT..."
                      className="h-10 w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] pr-3 pl-9 text-xs text-[#0A0A0A] focus:border-[#DC2626] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="mt-4 rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] px-4 py-10 text-center text-sm text-[#71717A]">
                    Không tìm thấy đơn hàng nào phù hợp.
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {filteredOrders.map((order) => renderOrderCard(order, false))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'warranty' && (
              <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4 shadow-xs sm:p-5">
                <div className="border-b border-[#F4F4F5] pb-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-[#0A0A0A]">Tra cứu bảo hành điện tử</h2>
                  </div>
                  <p className="mt-1 text-xs text-[#71717A]">
                    Nhập mã đơn hàng (ví dụ mẫu: <strong className="font-mono">VL-260891</strong>)
                    hoặc số điện thoại đặt hàng để kiểm tra thời hạn bảo hành chính hãng.
                  </p>
                </div>

                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71717A]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={warrantyQuery}
                      onChange={(e) => setWarrantyQuery(e.target.value)}
                      placeholder="Nhập mã đơn hàng hoặc số điện thoại..."
                      className="h-11 w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] pr-4 pl-10 text-sm text-[#0A0A0A] focus:border-[#DC2626] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setWarrantyQuery('VL-260891')}
                    className="h-11 shrink-0 rounded-xl border border-[#E4E4E7] bg-white px-4 text-xs font-semibold text-[#18181B] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                  >
                    Dùng mã mẫu VL-260891
                  </button>
                </div>

                {warrantyQuery.trim() === '' ? (
                  <div className="mt-4 rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] p-6 text-center text-sm text-[#71717A]">
                    Vui lòng nhập mã đơn hàng hoặc số điện thoại để tra cứu bảo hành.
                  </div>
                ) : warrantyMatchedOrders.length === 0 ? (
                  <div className="mt-4 rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] p-6 text-center text-sm text-[#71717A]">
                    Không tìm thấy thông tin bảo hành cho <strong>&ldquo;{warrantyQuery}&rdquo;</strong>.
                    Bạn có thể gọi tổng đài kỹ thuật <strong>1800-6868</strong> để kiểm tra trực tiếp.
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {warrantyMatchedOrders.map((order) => (
                      <div
                        key={order.orderCode}
                        className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-2.5">
                          <div className="text-xs text-[#52525B]">
                            Đơn hàng{' '}
                            <strong className="font-mono text-sm text-[#0A0A0A]">
                              #{order.orderCode}
                            </strong>{' '}
                            · Ngày kích hoạt: {formatDateVN(order.createdAt)}
                          </div>
                          <button
                            type="button"
                            onClick={() => onViewOrder(order)}
                            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                          >
                            <span>Xem đơn hàng</span>
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <ul className="mt-3 space-y-2">
                          {order.items.map((item) => (
                            <li
                              key={`${order.orderCode}-${item.sku}`}
                              className="flex flex-col justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-white p-3 text-xs sm:flex-row sm:items-center"
                            >
                              <div>
                                <div className="font-bold text-[#0A0A0A]">{item.productName}</div>
                                <div className="mt-0.5 text-[#52525B]">
                                  SKU: <span className="font-mono">{item.sku}</span> · Thời hạn:{' '}
                                  <strong className="text-[#15803D]">
                                    {item.warrantyMonths} tháng
                                  </strong>{' '}
                                  · Hết hạn:{' '}
                                  <strong className="text-[#0A0A0A]">
                                    {getWarrantyExpiryDate(order.createdAt, item.warrantyMonths)}
                                  </strong>
                                </div>
                              </div>
                              <span className="inline-flex w-fit items-center rounded-md bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#15803D]">
                                Còn hiệu lực bảo hành
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'profile' && (
              <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4 shadow-xs sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F4F4F5] pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#0A0A0A]">Thông tin tài khoản</h2>
                    <p className="text-xs text-[#71717A]">
                      Cập nhật họ tên, số điện thoại và địa chỉ giao hàng mặc định tại GPA Tools.
                    </p>
                  </div>
                  {!currentUser && (
                    <button
                      type="button"
                      onClick={onOpenLoginModal}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DC2626] px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Đăng nhập nhanh</span>
                    </button>
                  )}
                </div>

                <form onSubmit={handleProfileSubmit} className="mt-5 max-w-xl space-y-4">
                  <div>
                    <label
                      htmlFor="gpa-profile-name"
                      className="mb-1.5 block text-xs font-semibold text-[#27272A]"
                    >
                      Họ và tên *
                    </label>
                    <input
                      id="gpa-profile-name"
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Ví dụ: Nguyễn Văn Hùng"
                      className="h-11 w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 text-sm text-[#0A0A0A] focus:border-[#DC2626] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="gpa-profile-phone"
                        className="mb-1.5 block text-xs font-semibold text-[#27272A]"
                      >
                        Số điện thoại *
                      </label>
                      <div className="relative">
                        <Phone
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71717A]"
                          aria-hidden="true"
                        />
                        <input
                          id="gpa-profile-phone"
                          type="tel"
                          value={formPhone}
                          onChange={(e) => setFormPhone(e.target.value)}
                          placeholder="0908 123 456"
                          className="h-11 w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] pr-3.5 pl-10 text-sm text-[#0A0A0A] focus:border-[#DC2626] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="gpa-profile-email"
                        className="mb-1.5 block text-xs font-semibold text-[#27272A]"
                      >
                        Email (không bắt buộc)
                      </label>
                      <input
                        id="gpa-profile-email"
                        type="email"
                        value={formEmail}
                        onChange={(e) => setFormEmail(e.target.value)}
                        placeholder="khachhang@gpatools.vn"
                        className="h-11 w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 text-sm text-[#0A0A0A] focus:border-[#DC2626] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="gpa-profile-address"
                      className="mb-1.5 block text-xs font-semibold text-[#27272A]"
                    >
                      Địa chỉ nhận hàng mặc định
                    </label>
                    <div className="relative">
                      <MapPin
                        className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[#71717A]"
                        aria-hidden="true"
                      />
                      <textarea
                        id="gpa-profile-address"
                        rows={2}
                        value={formAddress}
                        onChange={(e) => setFormAddress(e.target.value)}
                        placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                        className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] py-2.5 pr-3.5 pl-10 text-sm text-[#0A0A0A] focus:border-[#DC2626] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {profileError && (
                    <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
                      {profileError}
                    </div>
                  )}

                  {profileSaved && (
                    <div className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#15803D]">
                      Đã lưu thông tin tài khoản thành công.
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      className="inline-flex h-11 items-center justify-center rounded-xl bg-[#DC2626] px-6 text-sm font-bold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
                    >
                      Lưu thay đổi
                    </button>
                    {currentUser && (
                      <button
                        type="button"
                        onClick={onLogout}
                        className="inline-flex h-11 items-center justify-center rounded-xl border border-[#E4E4E7] bg-white px-5 text-sm font-semibold text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer"
                      >
                        Đăng xuất
                      </button>
                    )}
                  </div>
                </form>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
