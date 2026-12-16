/**
 * @file src/hooks/useStoreState.ts
 * @description Custom Hook quản lý trạng thái tập trung cho giao diện mua sắm:
 * - Giỏ hàng (lưu bền vững vào localStorage)
 * - Danh sách so sánh thông số kỹ thuật (tối đa 3 sản phẩm)
 * - Bộ lọc danh mục, thương hiệu, mức giá, nguồn năng lượng và sắp xếp
 * - Lịch sử đơn hàng (hỗ trợ tra cứu đơn hàng & bảo hành điện tử)
 * - Chế độ cỡ chữ lớn dễ đọc cho người trung niên và người cao tuổi
 * [FE-33] Purpose: Manages cart, orders, favorites, comparisons, and product filters.
 * Related: App.tsx, CartDrawer.tsx, CompareDrawer.tsx, FavoritesDrawer.tsx, data/products.ts.
*/

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveCatalog } from '../data/liveCatalog';
import { STORE_PRODUCTS } from '../data/products';
import {
  CartItem,
  CustomerProfile,
  DeliveryMethod,
  FilterState,
  OrderRecord,
  PaymentMethod,
  Product,
  ProductVariant,
} from '../types/store';
import { hasCategoryMembership } from '../utils/categoryHierarchy';
import { generateOrderCode } from '../utils/formatters';
import { matchesMultiCriteriaFilters } from '../utils/productFiltering';

/**
 * [FE-33-S01] Purpose: Provides the cart storage key configuration or data used by this module.
 * Related: App.tsx, CartDrawer.tsx, CompareDrawer.tsx, FavoritesDrawer.tsx, data/products.ts.
 * File: src/hooks/useStoreState.ts.
 */
const CART_STORAGE_KEY = 'gpa_tools_cart_v1';
/**
 * [FE-33-S02] Purpose: Provides the orders storage key configuration or data used by this module.
 * Related: App.tsx, CartDrawer.tsx, CompareDrawer.tsx, FavoritesDrawer.tsx, data/products.ts.
 * File: src/hooks/useStoreState.ts.
 */
const ORDERS_STORAGE_KEY = 'gpa_tools_orders_v1';
/**
 * [FE-33-S04] Purpose: Provides the favorites storage key configuration or data used by this module.
 * Related: App.tsx, CartDrawer.tsx, CompareDrawer.tsx, FavoritesDrawer.tsx, data/products.ts.
 * File: src/hooks/useStoreState.ts.
 */
const FAVORITES_STORAGE_KEY = 'gpa_tools_favorites_v1';
const USER_STORAGE_KEY = 'gpa_tools_user_v1';
const PROFILES_STORAGE_KEY = 'gpa_tools_profiles_v1';

/**
 * [FE-33-S05] Purpose: Provides the catalog max price configuration or data used by this module.
 * Related: App.tsx, CartDrawer.tsx, CompareDrawer.tsx, FavoritesDrawer.tsx, data/products.ts.
 * File: src/hooks/useStoreState.ts.
 */
export const CATALOG_MAX_PRICE =
  Math.ceil(Math.max(...STORE_PRODUCTS.map((p) => p.price), 8000000) / 1000000) * 1000000;

/**
 * [FE-33-S06] Purpose: Returns price bounds for range data derived from its inputs.
 * Related: App.tsx, CartDrawer.tsx, CompareDrawer.tsx, FavoritesDrawer.tsx, data/products.ts.
 * File: src/hooks/useStoreState.ts.
 */
export function getPriceBoundsForRange(
  range: FilterState['priceRange']
): { minPrice: number; maxPrice: number } {
  switch (range) {
    case 'under-1m':
      return { minPrice: 0, maxPrice: 1000000 };
    case '1m-3m':
      return { minPrice: 1000000, maxPrice: 3000000 };
    case '3m-6m':
      return { minPrice: 3000000, maxPrice: 6000000 };
    case 'over-6m':
      return { minPrice: 6000000, maxPrice: CATALOG_MAX_PRICE };
    default:
      return { minPrice: 0, maxPrice: CATALOG_MAX_PRICE };
  }
}

/**
 * [FE-33-S07] Purpose: Provides the default filters configuration or data used by this module.
 * Related: App.tsx, CartDrawer.tsx, CompareDrawer.tsx, FavoritesDrawer.tsx, data/products.ts.
 * File: src/hooks/useStoreState.ts.
 */
const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  categoryId: 'all',
  subCategory: '',
  brand: 'all',
  powerSource: 'all',
  priceRange: 'all',
  minPrice: 0,
  maxPrice: CATALOG_MAX_PRICE,
  specFilter: '',
  selectedBrands: [],
  selectedSubCategories: [],
  selectedPowerSources: [],
  selectedSpecs: [],
  inStockOnly: false,
  onSaleOnly: false,
  minRating: undefined,
  sortBy: 'featured',
};

/** Dữ liệu đơn hàng mẫu giúp người dùng thử nghiệm ngay tính năng Tra cứu đơn hàng & Bảo hành */
const SAMPLE_ORDERS: OrderRecord[] = [
  {
    orderCode: 'VL-260891',
    createdAt: '2026-11-24T09:30:00.000Z',
    customerName: 'Nguyễn Văn Hùng',
    customerPhone: '0908123456',
    shippingAddress: '142 Lý Thường Kiệt, Phường 7, Quận 10, TP. Hồ Chí Minh',
    note: 'Giao giờ hành chính, gọi trước 15 phút',
    paymentMethod: 'cod',
    items: [
      {
        productId: 'vl-drill-01',
        productName: 'Máy khoan búa dùng pin 18V Milwaukee M18 FPD3 (Không chổi than)',
        variantLabel: 'Chỉ thân máy (Chưa gồm pin, sạc)',
        sku: 'MK-M18-FPD3-BODY',
        quantity: 1,
        unitPrice: 4290000,
        warrantyMonths: 24,
      },
    ],
    subtotal: 4290000,
    shippingFee: 0,
    total: 4290000,
    status: 'Đã xác nhận — Đang chuẩn bị giao',
  },
];

/**
 * [FE-33-S08] Purpose: Coordinates store state state and derived behavior.
 * Related: App.tsx, CartDrawer.tsx, CompareDrawer.tsx, FavoritesDrawer.tsx, data/products.ts.
 * File: src/hooks/useStoreState.ts.
 */
export function useStoreState() {
  const { products: liveProducts, categories: liveCategories } = useLiveCatalog();
  // 1. Giỏ hàng
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  // 2. Đơn hàng đã đặt (dùng cho tra cứu bảo hành / đơn hàng)
  const [orders, setOrders] = useState<OrderRecord[]>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as OrderRecord[];
        return parsed.length > 0 ? parsed : SAMPLE_ORDERS;
      }
      return SAMPLE_ORDERS;
    } catch {
      return SAMPLE_ORDERS;
    }
  });

  // Chức năng: Loại bỏ lớp CSS `.easy-read` cũ trên thẻ `<html>` sau khi gỡ bỏ tính năng chọn cỡ chữ.
  // Liên quan: frontend/src/components/catalog/FilterToolbar.tsx và frontend/src/index.css.
  // Vị trí: frontend/src/hooks/useStoreState.ts
  useEffect(() => {
    document.documentElement.classList.remove('easy-read');
  }, []);

  // 4. Danh sách so sánh (tối đa 3 sản phẩm)
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // 5. Danh sách sản phẩm yêu thích (lưu bền vững vào localStorage)
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // 6. Thông tin tài khoản khách hàng
  const [currentUser, setCurrentUser] = useState<CustomerProfile | null>(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CustomerProfile) : null;
    } catch {
      return null;
    }
  });

  // 7. Bộ lọc sản phẩm
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  // Lưu giỏ hàng mỗi khi có thay đổi
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Bỏ qua lỗi bộ nhớ
    }
  }, [cartItems]);

  // Lưu danh sách đơn hàng mỗi khi có đơn mới
  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Bỏ qua lỗi bộ nhớ
    }
  }, [orders]);

  // Lưu danh sách sản phẩm yêu thích
  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteIds));
    } catch {
      // Bỏ qua lỗi bộ nhớ
    }
  }, [favoriteIds]);

  // Lưu thông tin tài khoản khách hàng và đồng bộ theo số điện thoại
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(currentUser));
        const phoneKey = currentUser.phone.replace(/\D/g, '');
        if (phoneKey) {
          const rawProfiles = localStorage.getItem(PROFILES_STORAGE_KEY);
          const profiles: Record<string, CustomerProfile> = rawProfiles
            ? (JSON.parse(rawProfiles) as Record<string, CustomerProfile>)
            : {};
          profiles[phoneKey] = currentUser;
          localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
        }
      } else {
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // Bỏ qua lỗi bộ nhớ
    }
  }, [currentUser]);

  const resolveProfileByPhone = useCallback(
    (rawPhone: string): CustomerProfile | null => {
      const phoneKey = rawPhone.replace(/\D/g, '');
      if (!phoneKey) return null;
      try {
        const rawProfiles = localStorage.getItem(PROFILES_STORAGE_KEY);
        if (rawProfiles) {
          const profiles = JSON.parse(rawProfiles) as Record<string, CustomerProfile>;
          if (profiles[phoneKey]) {
            return profiles[phoneKey];
          }
        }
      } catch {
        // Bỏ qua lỗi đọc bộ nhớ
      }
      const matchedOrder = orders.find(
        (order) => order.customerPhone.replace(/\D/g, '') === phoneKey
      );
      if (matchedOrder) {
        return {
          name: matchedOrder.customerName,
          phone: rawPhone.trim(),
          address: matchedOrder.shippingAddress || undefined,
        };
      }
      return null;
    },
    [orders]
  );

  /** Bật/tắt sản phẩm trong mục Yêu thích */
  const toggleFavorite = useCallback((productId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [productId, ...prev]
    );
  }, []);

  /** Thêm sản phẩm (kèm biến thể được chọn) vào giỏ hàng */
  const addToCart = useCallback((product: Product, variant?: ProductVariant, quantity = 1) => {
    const selectedVariant = variant ?? product.variants[0];
    setCartItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.product.id === product.id && item.variant.id === selectedVariant.id
      );
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
        };
        return updated;
      }
      return [...prev, { product, variant: selectedVariant, quantity }];
    });
  }, []);

  /** Cập nhật số lượng sản phẩm trong giỏ */
  const updateCartQuantity = useCallback((productId: string, variantId: string, nextQty: number) => {
    setCartItems((prev) => {
      if (nextQty <= 0) {
        return prev.filter(
          (item) => !(item.product.id === productId && item.variant.id === variantId)
        );
      }
      return prev.map((item) =>
        item.product.id === productId && item.variant.id === variantId
          ? { ...item, quantity: nextQty }
          : item
      );
    });
  }, []);

  /** Xóa 1 dòng sản phẩm khỏi giỏ hàng */
  const removeFromCart = useCallback((productId: string, variantId: string) => {
    setCartItems((prev) =>
      prev.filter((item) => !(item.product.id === productId && item.variant.id === variantId))
    );
  }, []);

  /** Hoàn tất đặt hàng và tạo hóa đơn xác nhận */
  const placeOrder = useCallback(
    (payload: {
      customerName: string;
      customerPhone: string;
      shippingAddress: string;
      note: string;
      paymentMethod: PaymentMethod;
      deliveryMethod: DeliveryMethod;
    }): OrderRecord => {
      const subtotal = cartItems.reduce(
        (sum, item) => sum + item.variant.price * item.quantity,
        0
      );
      // Miễn phí giao hàng cho đơn từ 1.500.000 đ trở lên
      const shippingFee =
        payload.deliveryMethod === 'pickup' || subtotal >= 1500000 || subtotal === 0
          ? 0
          : 35000;
      const newOrder: OrderRecord = {
        orderCode: generateOrderCode(),
        createdAt: new Date().toISOString(),
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        shippingAddress: payload.shippingAddress,
        note: payload.note,
        paymentMethod: payload.paymentMethod,
        deliveryMethod: payload.deliveryMethod,
        items: cartItems.map((item) => ({
          productId: item.product.id,
          productName: item.product.name,
          variantLabel: item.variant.label,
          sku: item.variant.sku,
          quantity: item.quantity,
          unitPrice: item.variant.price,
          warrantyMonths: item.product.warrantyMonths,
        })),
        subtotal,
        shippingFee,
        total: subtotal + shippingFee,
        status: 'Đã xác nhận — Đang chuẩn bị giao',
      };
      setOrders((prev) => [newOrder, ...prev]);
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const cleanAddress = payload.shippingAddress.replace(/^Nhận tại cửa hàng:\s*/i, '').trim();
        const nextName =
          prev.name.startsWith('Khách hàng (') && payload.customerName.trim()
            ? payload.customerName.trim()
            : prev.name;
        return {
          ...prev,
          name: nextName,
          address: cleanAddress || prev.address,
        };
      });
      setCartItems([]);
      return newOrder;
    },
    [cartItems]
  );

  /** Bật/tắt sản phẩm trong danh sách so sánh (tối đa 3 máy) */
  const toggleCompare = useCallback((productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 3) {
        // Giữ tối đa 3 sản phẩm bằng cách thay thế phần tử cũ nhất
        return [...prev.slice(1), productId];
      }
      return [...prev, productId];
    });
  }, []);

  const clearCompare = useCallback(() => setCompareIds([]), []);

  /** Đặt lại toàn bộ bộ lọc về mặc định */
  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  /** Áp dụng nhanh bộ lọc từ Mega-Menu CellphoneS */
  const applyQuickFilter = useCallback((partial: Partial<FilterState>) => {
    const bounds =
      partial.priceRange && partial.priceRange !== 'custom'
        ? getPriceBoundsForRange(partial.priceRange)
        : {};
    setFilters({
      ...DEFAULT_FILTERS,
      ...partial,
      ...bounds,
    });
  }, []);

  /** Danh sách thương hiệu hiện có trong kho */
  const availableBrands = useMemo(() => {
    return Array.from(
      new Set(liveProducts.flatMap((p) => [p.brand, ...(p.brands ?? [])]).filter(Boolean))
    ).sort();
  }, [liveProducts]);

  /** Danh sách sản phẩm sau khi áp dụng bộ lọc tìm kiếm (hỗ trợ tiếng Việt không dấu & đa tiêu chí) */
  const filteredProducts = useMemo(() => {
    const matched = liveProducts.filter((product) => {
      if (
        filters.categoryId !== 'all' &&
        filters.categoryId !== 'mua-sam-theo-thuong-hieu' &&
        !hasCategoryMembership(product, filters.categoryId, liveCategories)
      ) {
        return false;
      }
      return matchesMultiCriteriaFilters(product, filters, liveCategories);
    });

    const sorted = [...matched];
    if (filters.sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (filters.sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else if (filters.sortBy === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    }
    return sorted;
  }, [filters, liveCategories, liveProducts]);

  const compareProducts = useMemo(
    () => liveProducts.filter((p) => compareIds.includes(p.id)),
    [compareIds, liveProducts]
  );

  const totalCartItems = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.variant.price * item.quantity, 0),
    [cartItems]
  );

  const favoriteProducts = useMemo(
    () => liveProducts.filter((p) => favoriteIds.includes(p.id)),
    [favoriteIds, liveProducts]
  );

  return {
    cartItems,
    totalCartItems,
    cartSubtotal,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    placeOrder,
    orders,
    compareIds,
    compareProducts,
    toggleCompare,
    clearCompare,
    favoriteIds,
    favoriteProducts,
    toggleFavorite,
    currentUser,
    setCurrentUser,
    resolveProfileByPhone,
    filters,
    setFilters,
    resetFilters,
    applyQuickFilter,
    filteredProducts,
    availableBrands,
  };
}
