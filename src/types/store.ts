/**
 * @file src/types/store.ts
 * @description Định nghĩa toàn bộ kiểu dữ liệu TypeScript cho giao diện người dùng (Storefront).
 * Việc tách riêng tầng types giúp dễ mở rộng khi tích hợp API Backend và trang Quản trị (Admin) sau này.
 * [FE-34] Purpose: Defines shared data types for the catalog, cart, and orders.
 * Related: Components, hooks, and data modules in frontend/src.
*/

/** Nguồn năng lượng chính của thiết bị */
export type PowerSource = 'pin' | 'dien' | 'khinen' | 'thucong';

/** Kiểu sơ đồ minh họa kỹ thuật (dùng khi sản phẩm dùng SVG vector hoặc ảnh chụp studio) */
export type VisualKind =
  | 'brand'
  | 'drill'
  | 'grinder'
  | 'laser'
  | 'washer'
  | 'handtools'
  | 'saw'
  | 'welder'
  | 'welding-accessory'
  | 'impact-wrench'
  | 'vacuum'
  | 'demolition'
  | 'chop-saw'
  | 'garden'
  | 'ladder'
  | 'compressor'
  | 'battery'
  | 'generator'
  | 'safety';

/** Biến thể sản phẩm (ví dụ: Chỉ thân máy hoặc Bộ kèm 2 pin + sạc, hoặc màu sắc/phiên bản) */
export interface ProductVariant {
  id: string;
  label: string;
  price: number;
  originalPrice?: number;
  inStock: boolean;
  sku: string;
  colorName?: string;
  colorHex?: string;
}

/** Cặp thông số kỹ thuật hiển thị dạng bảng */
export interface TechnicalSpec {
  label: string;
  value: string;
}

/** Thông tin sản phẩm đầy đủ trong danh mục */
export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  brands?: string[];
  categoryId: string;
  primaryCategoryId?: string;
  categoryIds?: string[];
  subCategory: string;
  subCategories?: string[];
  merchandisingZoneIds?: string[];
  powerSource: PowerSource;
  /** Đường dẫn ảnh thật được sinh ra (nếu có); nếu không sẽ hiển thị bản vẽ kỹ thuật SVG sắc nét */
  imageUrl?: string;
  /** Ảnh bổ sung cho thư viện ảnh trang chi tiết sản phẩm */
  galleryImages?: string[];
  /** Đường dẫn video giới thiệu hoặc review thực tế sản phẩm (nếu có) */
  videoUrl?: string;
  visualKind: VisualKind;
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
  viewCount?: number;
  warrantyMonths: number;
  origin: string;
  inStock: boolean;
  /** Nhãn trạng thái ngắn gọn (tối đa 1 nhãn/thẻ theo quy tắc thiết kế tinh gọn) */
  statusLabel: string;
  /** Mô tả tóm tắt 1 dòng dễ hiểu cho cả người lớn tuổi */
  shortSummary: string;
  /** Mô tả chi tiết ứng dụng thực tế */
  description: string;
  /** Màu sắc & phiên bản đại diện để phân biệt sản phẩm cùng loại */
  colorName?: string;
  colorHex?: string;
  versionLabel?: string;
  /** Nhóm danh mục nổi bật (map với 16 danh mục trong Khám phá Danh mục nổi bật) */
  featuredGroup?: string;
  /** Đánh dấu sản phẩm thuộc Combo Giá tốt, Deal hời hoặc Flash Sale 24h */
  isCombo?: boolean;
  isDailyDeal?: boolean;
  isFlashSale?: boolean;
  flashSaleStartedAt?: string;
  flashSaleEndsAt?: string;
  /** Thẻ phụ phục vụ lọc nhanh trong từng khối giao diện (Máy hàn, Phụ kiện hàn, Hút bụi...) */
  showcaseTag?: string;
  /** 3 thông số nổi bật nhất hiển thị trên thẻ hoặc bảng so sánh */
  highlights: {
    powerOrVoltage: string;
    performance: string;
    weight: string;
  };
  /** Danh sách đầy đủ thông số kỹ thuật cho trang chi tiết & so sánh */
  specs: TechnicalSpec[];
  /** Các lựa chọn cấu hình mua hàng */
  variants: ProductVariant[];
  /** Phù hợp nhất với nhóm người dùng nào */
  recommendedFor: string;
}

/** Danh mục con trong Mega-Menu kiểu CellphoneS */
export interface CategorySubGroup {
  title: string;
  items: {
    label: string;
    subtitle?: string;
    keyword?: string;
    subCategory?: string;
    visualKind?: VisualKind;
    imageUrl?: string;
  }[];
}

/** Mức giá gợi ý nhanh trong Mega-Menu */
export interface PriceBracketOption {
  label: string;
  min: number;
  max: number | null;
}

/** Danh mục cấp 1 hiển thị ở cột trái Mega-Menu */
export interface CategoryNode {
  id: string;
  slug?: string;
  name: string;
  shortName: string;
  description: string;
  visualKind: VisualKind;
  subGroups: CategorySubGroup[];
  featuredBrands: string[];
  priceBrackets: PriceBracketOption[];
}

/** Mục danh mục nổi bật (16 mục kèm thumbnail đại diện trong ảnh 2) */
export interface FeaturedCategoryItem {
  id: string;
  slug?: string;
  name: string;
  tagline: string;
  visualKind: VisualKind;
  accentColor: string;
  imageUrl?: string;
  categoryId?: string;
  routeSegment?: string;
  badgeText?: string;
}

/** Giải pháp chuyên biệt cho từng nhóm người thợ */
export interface TradeSolutionItem {
  id: string;
  title: string;
  audience: string;
  summary: string;
  visualKind: VisualKind;
  accentColor: string;
  featuredGroup: string;
  recommendedSkus: string[];
}

/** Bài viết Kiến thức & Hướng dẫn kỹ thuật */
export interface GuideArticleItem {
  id: string;
  title: string;
  readTime: string;
  tag: string;
  summary: string;
  visualKind: VisualKind;
  accentColor: string;
  imageUrl?: string;
  bulletPoints: string[];
  relatedGroup: string;
}

/** Video Review thực tế sản phẩm (định dạng dọc TikTok) */
export interface TikTokReviewItem {
  id: string;
  title: string;
  reviewer: string;
  duration: string;
  viewsLabel: string;
  likesLabel: string;
  productId: string;
  visualKind: VisualKind;
  accentColor: string;
  thumbnailUrl?: string;
  videoUrl?: string;
  highlights: string[];
}

/** Tin tức nổi bật / Tin tức sản phẩm */
export interface NewsArticleItem {
  id: string;
  title: string;
  publishedAt: string;
  category: string;
  summary: string;
  content: string[];
  visualKind: VisualKind;
  accentColor: string;
  imageUrl?: string;
  relatedProductId?: string;
  relatedProductIds?: string[];
}

/** Sản phẩm nằm trong giỏ hàng */
export interface CartItem {
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

/** Trạng thái bộ lọc danh mục */
export interface FilterState {
  searchQuery: string;
  categoryId: string;
  subCategory: string;
  brand: string;
  powerSource: PowerSource | 'all';
  priceRange: 'all' | 'under-1m' | '1m-3m' | '3m-6m' | 'over-6m' | 'custom';
  minPrice: number;
  maxPrice: number;
  specFilter?: string;
  selectedBrands?: string[];
  selectedSubCategories?: string[];
  selectedPowerSources?: PowerSource[];
  selectedSpecs?: string[];
  inStockOnly?: boolean;
  onSaleOnly?: boolean;
  minRating?: number;
  sortBy: 'featured' | 'price-asc' | 'price-desc' | 'rating';
}

/** Phương thức thanh toán hỗ trợ */
export type PaymentMethod = 'cod' | 'bank-transfer' | 'deposit-percent' | 'pay-at-store';

/** Cách nhận đơn hàng */
export type DeliveryMethod = 'delivery' | 'pickup';

/** Hồ sơ đơn hàng sau khi khách hàng đặt thành công */
export interface OrderRecord {
  orderCode: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress: string;
  note: string;
  paymentMethod: PaymentMethod;
  deliveryMethod?: DeliveryMethod;
  items: {
    productId: string;
    productName: string;
    variantLabel: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    warrantyMonths: number;
  }[];
  subtotal: number;
  shippingFee: number;
  total: number;
  status: 'Đã xác nhận — Đang chuẩn bị giao';
}

/** Thông tin tài khoản khách hàng lưu cục bộ */
export interface CustomerProfile {
  name: string;
  phone: string;
  email?: string;
  address?: string;
}

