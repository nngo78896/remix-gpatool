/**
 * @file src/types/promotions.ts
 * @description Kiểu dữ liệu công khai cho chiến dịch, mã giảm giá, banner promotion và sản phẩm ưu đãi đồng bộ từ Quản trị.
 */

export interface PublicCampaign {
  id: string;
  name: string;
  bannerTitle: string;
  bannerImageUrl?: string;
  ticketImageUrl?: string;
  scopeLabel: string;
  startAt: string;
  endAt: string;
}

export interface PublicCoupon {
  id: string;
  code: string;
  name: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderValue: number;
  usageLimit: number;
  usedCount: number;
  scope: 'all' | 'product' | 'category' | 'brand';
  targetIds?: string[];
  ticketImageUrl?: string;
  promoImageUrl?: string;
  startAt: string;
  endAt: string;
}

export interface PublicPopupBanner {
  id: string;
  title: string;
  eyebrow: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  actionLabel: string;
  position?: 'hero' | 'sub_banner' | 'category_banner' | 'popup';
  targetCategoryId?: string;
  startAt?: string;
  endAt?: string;
}

export interface PublicPromoBlock {
  id: string;
  type: string;
  title: string;
  summary: string;
  bodyText: string;
  imageUrl?: string;
  ctaLabel?: string;
  linkUrl?: string;
  startAt?: string;
  endAt?: string;
}

export interface PublicDiscountedProduct {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  categoryId: string;
  subCategory: string;
  powerSource: 'pin' | 'dien' | 'khinen' | 'thucong';
  price: number;
  originalPrice?: number;
  promoPrice?: number;
  discountPercent: number;
  imageUrl?: string;
  inStock: boolean;
  shortSummary: string;
  description: string;
  origin?: string;
  warrantyMonths?: number;
  rating?: number;
  reviewCount?: number;
  specs?: { label: string; value: string }[];
  variants?: {
    id: string;
    label: string;
    sku: string;
    price: number;
    originalPrice?: number;
    inStock: boolean;
    colorName?: string;
    colorHex?: string;
  }[];
}

export interface PublicPromotionsPayload {
  syncedAt?: string;
  campaigns: PublicCampaign[];
  coupons: PublicCoupon[];
  popupBanners: PublicPopupBanner[];
  promoBanners?: PublicPopupBanner[];
  promoBlocks?: PublicPromoBlock[];
  discountedProducts?: PublicDiscountedProduct[];
}
