/**
 * @file frontend/admin_page/pages/products/ProductsPage.tsx
 * @description Quản lý sản phẩm toàn diện: Thêm/sửa/xóa/nhân bản/ẩn-hiện, biến thể đa thuộc tính,
 * Import CSV (tải file mẫu, xem trước, kiểm tra SKU trùng, xác nhận ghi đè, báo cáo lỗi) và Export CSV.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Layers,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
} from '../../components/common/AdminUi';
import {
  AdminThumbnail,
  GalleryImagesField,
  ImageInputField,
} from '../../components/common/AdminImageField';
import { WhereDisplayedPanel } from '../../components/common/WhereDisplayedPanel';
import { MultiCategorySelector } from '../../components/products/MultiCategorySelector';
import { DataTable, DataTableColumn } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import {
  AdminArticleItem,
  AdminBrand,
  AdminCategory,
  AdminProduct,
  AdminProductVariant,
  MerchandisingZone,
} from '../../types/admin';
import { downloadCsvFile, parseCsvText } from '../../utils/csv';
import {
  formatCurrencyVND,
  formatDateVN,
  normalizeTextVN,
  toSlug,
} from '../../utils/formatters';

interface ParsedImportRow {
  sku: string;
  name: string;
  brand: string;
  categoryId: string;
  categoryIds: string[];
  subCategory: string;
  price: number;
  costPrice: number | null;
  stockQuantity: number;
  valid: boolean;
  error?: string;
}

type EditableAdminProduct = Partial<AdminProduct> & {
  merchandisingZoneIds?: string[];
};

type ProductModalTab =
  | 'general'
  | 'classification'
  | 'pricing_stock'
  | 'specs_links'
  | 'display_seo';

const PRODUCT_MODAL_TABS: { id: ProductModalTab; label: string }[] = [
  { id: 'general', label: '1. Thông tin chung' },
  { id: 'classification', label: '2. Phân loại' },
  { id: 'pricing_stock', label: '3. Giá và kho' },
  { id: 'specs_links', label: '4. Thông số & Liên kết' },
  { id: 'display_seo', label: '5. Hiển thị & SEO' },
];

export const ProductsPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  onNavigate?: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  focusItemId?: string;
}> = ({ onToast, onNavigate, focusItemId }) => {
  const { can } = useAdminAuth();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [brandsCatalog, setBrandsCatalog] = useState<AdminBrand[]>([]);
  const [merchandisingZones, setMerchandisingZones] = useState<MerchandisingZone[]>([]);
  const [articles, setArticles] = useState<AdminArticleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Bộ lọc & phân trang
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'hidden'>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');
  const [sortBy, setSortBy] = useState<'created_desc' | 'name_asc' | 'price_asc' | 'price_desc' | 'sales_desc'>('created_desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal tạo/sửa sản phẩm (5 tab)
  const [editingProduct, setEditingProduct] = useState<EditableAdminProduct | null>(null);
  const [productModalTab, setProductModalTab] = useState<ProductModalTab>('general');
  const [linkSearch, setLinkSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Modal Sửa hàng loạt
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkForm, setBulkForm] = useState<{
    publishMode: 'keep' | 'publish' | 'hide';
    brand: string;
    categoryMode: 'keep' | 'merge' | 'replace';
    categoryIds: string[];
    addZoneIds: string[];
    removeZoneIds: string[];
  }>({
    publishMode: 'keep',
    brand: '',
    categoryMode: 'keep',
    categoryIds: [],
    addZoneIds: [],
    removeZoneIds: [],
  });

  // Modal Quản lý vị trí hiển thị nhanh (Product Placement Management)
  const [placementTarget, setPlacementTarget] = useState<AdminProduct | null>(null);
  const [placementDraft, setPlacementDraft] = useState<{
    brand: string;
    brands: string[];
    primaryCategoryId: string;
    categoryIds: string[];
    zoneIds: string[];
  } | null>(null);
  const [savingPlacement, setSavingPlacement] = useState(false);

  // Xác nhận xóa
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null);

  // Modal Import CSV
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<ParsedImportRow[]>([]);
  const [importCategoryIds, setImportCategoryIds] = useState<string[]>([]);
  const [importCategoryMode, setImportCategoryMode] = useState<'merge' | 'replace'>('merge');
  const [editingImportRowIdx, setEditingImportRowIdx] = useState<number | null>(null);
  const [updateExistingBySku, setUpdateExistingBySku] = useState(false);
  const [confirmedOverwrite, setConfirmedOverwrite] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<{
    createdCount: number;
    updatedCount: number;
    failedCount: number;
    errors: { rowIndex: number; sku: string; reason: string }[];
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [prodRes, catRes, brandRes, zoneRes, artRes] = await Promise.all([
        adminFetch<{ items: AdminProduct[] }>('/products'),
        adminFetch<{ items: AdminCategory[] }>('/categories'),
        adminFetch<{ items: AdminBrand[] }>('/brands').catch(() => ({ items: [] as AdminBrand[] })),
        adminFetch<{ items: MerchandisingZone[] }>('/merchandising').catch(() => ({
          items: [] as MerchandisingZone[],
        })),
        adminFetch<{ items: AdminArticleItem[] }>('/articles').catch(() => ({
          items: [] as AdminArticleItem[],
        })),
      ]);
      setProducts(prodRes.items);
      setCategories(catRes.items);
      setBrandsCatalog(brandRes.items);
      setMerchandisingZones(zoneRes.items);
      setArticles(artRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const brandsList = useMemo(() => {
    const set = new Set<string>();
    for (const b of brandsCatalog) {
      if (b.name) set.add(b.name);
    }
    for (const p of products) {
      if (p.brand) set.add(p.brand);
      for (const extra of p.brands ?? []) {
        if (extra) set.add(extra);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [brandsCatalog, products]);

  const level1Categories = useMemo(
    () => categories.filter((c) => c.level === 1),
    [categories]
  );

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const orderedFilterCategories = useMemo(() => {
    const byParent = new Map<string | null, AdminCategory[]>();
    for (const c of categories) {
      const key = c.parentId ?? null;
      byParent.set(key, [...(byParent.get(key) ?? []), c]);
    }
    for (const list of byParent.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder);
    }
    const ordered: AdminCategory[] = [];
    const seen = new Set<string>();
    const visit = (parentId: string | null) => {
      for (const c of byParent.get(parentId) ?? []) {
        if (seen.has(c.id)) continue;
        seen.add(c.id);
        ordered.push(c);
        visit(c.id);
      }
    };
    visit(null);
    return [...ordered, ...categories.filter((c) => !seen.has(c.id))];
  }, [categories]);

  const getProductCategoryIds = useCallback(
    (p: Pick<AdminProduct, 'categoryId' | 'primaryCategoryId' | 'categoryIds' | 'subCategory'>) => {
      const directIds = Array.isArray(p.categoryIds) ? p.categoryIds.filter(Boolean) : [];
      if (directIds.length > 0) {
        const set = new Set<string>(directIds);
        if (p.primaryCategoryId) set.add(p.primaryCategoryId);
        return Array.from(set);
      }
      const set = new Set<string>();
      if (p.primaryCategoryId) set.add(p.primaryCategoryId);
      if (p.subCategory) {
        const subSlug = toSlug(p.subCategory);
        const match =
          categoryById.get(`${p.categoryId}__${subSlug}`) ??
          categories.find((c) => toSlug(c.name) === subSlug);
        if (match) set.add(match.id);
      }
      if (set.size === 0 && p.categoryId) set.add(p.categoryId);
      return Array.from(set);
    },
    [categories, categoryById]
  );

  const getCategoryBreadcrumb = useCallback(
    (catId: string): string => {
      const parts: string[] = [];
      const visited = new Set<string>();
      let curr = categoryById.get(catId);
      while (curr && !visited.has(curr.id)) {
        visited.add(curr.id);
        parts.unshift(curr.name);
        curr = curr.parentId ? categoryById.get(curr.parentId) : undefined;
      }
      return parts.join(' > ') || catId;
    },
    [categoryById]
  );

  const getProductZoneIds = useCallback(
    (productId: string): string[] =>
      merchandisingZones
        .filter((z) => z.items.some((it) => it.productId === productId))
        .map((z) => z.id),
    [merchandisingZones]
  );

  const categoryProductCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const ids = getProductCategoryIds(p);
      for (const cid of ids) {
        counts.set(cid, (counts.get(cid) ?? 0) + 1);
      }
    }
    return counts;
  }, [products, getProductCategoryIds]);

  const brandIdByName = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of brandsCatalog) {
      map.set(toSlug(b.name), b.id);
    }
    return map;
  }, [brandsCatalog]);

  const openEditProduct = useCallback(
    (p: AdminProduct) => {
      setProductModalTab('general');
      setLinkSearch('');
      setEditingProduct({
        ...p,
        brands: Array.from(new Set([p.brand, ...(p.brands ?? [])].filter(Boolean))),
        categoryIds: getProductCategoryIds(p),
        primaryCategoryId: p.primaryCategoryId || p.categoryId,
        merchandisingZoneIds: getProductZoneIds(p.id),
        relatedProductIds: p.relatedProductIds ?? [],
        suggestedProductIds: p.suggestedProductIds ?? [],
        relatedArticleIds: p.relatedArticleIds ?? [],
      });
    },
    [getProductCategoryIds, getProductZoneIds]
  );

  useEffect(() => {
    if (!focusItemId || products.length === 0) return;
    const found = products.find((p) => p.id === focusItemId);
    if (found) {
      openEditProduct(found);
    }
  }, [focusItemId, products, openEditProduct]);

  const getCategoryPlacementRows = useCallback(
    (selectedIds: string[], primaryCatId?: string) => {
      const seenIds = new Set<string>();
      const rows: { id: string; name: string; level: number; isPrimary: boolean }[] = [];

      const collectAncestors = (catId: string) => {
        const chain: AdminCategory[] = [];
        const visited = new Set<string>();
        let curr = categoryById.get(catId);
        while (curr && !visited.has(curr.id)) {
          visited.add(curr.id);
          chain.unshift(curr);
          curr = curr.parentId ? categoryById.get(curr.parentId) : undefined;
        }
        for (const node of chain) {
          if (seenIds.has(node.id)) continue;
          seenIds.add(node.id);
          rows.push({
            id: node.id,
            name: node.name,
            level: node.level,
            isPrimary: node.id === primaryCatId,
          });
        }
      };

      if (primaryCatId) collectAncestors(primaryCatId);
      for (const cid of selectedIds) {
        collectAncestors(cid);
      }
      return rows;
    },
    [categoryById]
  );

  const getEffectiveZonePlacements = useCallback(
    (
      target: {
        id?: string;
        brand?: string;
        brands?: string[];
        categoryId?: string;
        primaryCategoryId?: string;
        categoryIds?: string[];
        price?: number;
        originalPrice?: number;
        promoPrice?: number;
        discountPercent?: number;
        rating?: number;
        reviewCount?: number;
        salesCount?: number;
        createdAt?: string;
        isPublished?: boolean;
      },
      manualZoneIds: string[]
    ) => {
      const nowMs = Date.now();
      const targetBrands = new Set(
        [target.brand, ...(target.brands ?? [])].filter(Boolean).map((b) => toSlug(b!))
      );
      const targetCatIds = new Set(
        [target.primaryCategoryId, target.categoryId, ...(target.categoryIds ?? [])].filter(
          (id): id is string => Boolean(id)
        )
      );
      for (const cid of Array.from(targetCatIds)) {
        let curr = categoryById.get(cid);
        const seen = new Set<string>();
        while (curr?.parentId && !seen.has(curr.parentId)) {
          seen.add(curr.parentId);
          targetCatIds.add(curr.parentId);
          curr = categoryById.get(curr.parentId);
        }
      }

      const published = products.filter((p) => p.isPublished);
      const targetInPublished = target.id ? published.find((p) => p.id === target.id) : undefined;
      const effectivePool =
        target.isPublished === false
          ? published.filter((p) => p.id !== target.id)
          : target.id && !targetInPublished
            ? [
                ...published,
                {
                  ...(target as AdminProduct),
                  id: target.id,
                  rating: target.rating ?? 4.8,
                  salesCount: target.salesCount ?? 0,
                  createdAt: target.createdAt ?? new Date().toISOString(),
                },
              ]
            : published;

      const isWindowActive = (startAt?: string, endAt?: string) => {
        if (startAt) {
          const s = new Date(startAt).getTime();
          if (!Number.isNaN(s) && nowMs < s) return false;
        }
        if (endAt) {
          const e = new Date(endAt).getTime();
          if (!Number.isNaN(e) && nowMs > e) return false;
        }
        return true;
      };

      const effPrice = (p: Pick<AdminProduct, 'price' | 'originalPrice' | 'promoPrice'>) =>
        p.promoPrice && p.promoPrice > 0 && p.promoPrice < (p.originalPrice ?? p.price)
          ? p.promoPrice
          : p.price;

      return merchandisingZones.map((zone) => {
        const zoneActive = zone.isEnabled && isWindowActive(zone.startAt, zone.endAt);
        const isManualPinned = manualZoneIds.includes(zone.id);
        let isAutoMatched = false;

        if (zoneActive && zone.mode !== 'manual' && target.isPublished !== false && target.id) {
          const maxItems = Math.max(1, zone.maxItems || 8);
          let pool = effectivePool;

          if (zone.scope === 'brand' && zone.targetBrandSlug) {
            const bSlug = toSlug(zone.targetBrandSlug);
            pool = pool.filter((p) =>
              p.id === target.id
                ? targetBrands.has(bSlug)
                : [p.brand, ...(p.brands ?? [])].some((b) => toSlug(b) === bSlug)
            );
          } else if (zone.scope === 'category' && zone.targetCategoryId) {
            const tcId = zone.targetCategoryId;
            pool = pool.filter((p) =>
              p.id === target.id
                ? targetCatIds.has(tcId)
                : getProductCategoryIds(p).includes(tcId)
            );
          }

          let sorted = [...pool];
          if (zone.autoRule === 'bestseller') {
            sorted.sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0));
          } else if (zone.autoRule === 'newest') {
            sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          } else if (zone.autoRule === 'discounted') {
            sorted = sorted
              .filter(
                (p) =>
                  (p.originalPrice ?? p.price) > effPrice(p) ||
                  (typeof p.discountPercent === 'number' && p.discountPercent > 0)
              )
              .sort(
                (a, b) =>
                  (b.originalPrice ?? b.price) -
                  effPrice(b) -
                  ((a.originalPrice ?? a.price) - effPrice(a))
              );
          } else if (zone.autoRule === 'top_rated') {
            sorted.sort(
              (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
            );
          } else {
            sorted.sort(
              (a, b) =>
                (b.rating ?? 0) * 10 + (b.salesCount ?? 0) - ((a.rating ?? 0) * 10 + (a.salesCount ?? 0))
            );
          }

          if (zone.mode === 'auto') {
            isAutoMatched = sorted.slice(0, maxItems).some((p) => p.id === target.id);
          } else {
            const activeManualIds = zone.items
              .filter((it) => it.isEnabled && isWindowActive(it.startAt, it.endAt))
              .map((it) => it.productId);
            const mergedIds = [...activeManualIds];
            for (const cand of sorted) {
              if (mergedIds.length >= maxItems) break;
              if (!mergedIds.includes(cand.id)) mergedIds.push(cand.id);
            }
            isAutoMatched = !isManualPinned && mergedIds.includes(target.id);
          }
        }

        return {
          zone,
          zoneActive,
          isManualPinned,
          isAutoMatched,
          isDisplayed: zoneActive && target.isPublished !== false && (isManualPinned || isAutoMatched),
        };
      });
    },
    [categoryById, getProductCategoryIds, merchandisingZones, products]
  );

  const deriveCategoryFields = useCallback(
    (
      selectedIds: string[],
      fallbackCategoryId = 'dung-cu-dung-pin',
      fallbackSub = '',
      explicitPrimaryCategoryId?: string
    ) => {
      const uniqueIds = Array.from(new Set(selectedIds.filter(Boolean)));
      if (explicitPrimaryCategoryId && !uniqueIds.includes(explicitPrimaryCategoryId)) {
        uniqueIds.unshift(explicitPrimaryCategoryId);
      }

      const findRoot = (catId: string): string | undefined => {
        let curr = categoryById.get(catId);
        const visited = new Set<string>();
        while (curr?.parentId && !visited.has(curr.id)) {
          visited.add(curr.id);
          curr = categoryById.get(curr.parentId);
        }
        return curr?.level === 1 ? curr.id : undefined;
      };

      let rootCategoryId = explicitPrimaryCategoryId
        ? categoryById.get(explicitPrimaryCategoryId)?.level === 1
          ? explicitPrimaryCategoryId
          : findRoot(explicitPrimaryCategoryId)
        : undefined;

      if (!rootCategoryId) {
        rootCategoryId = uniqueIds.find((id) => categoryById.get(id)?.level === 1);
      }
      if (!rootCategoryId) {
        for (const id of uniqueIds) {
          const root = findRoot(id);
          if (root) {
            rootCategoryId = root;
            break;
          }
        }
      }
      rootCategoryId = rootCategoryId || fallbackCategoryId;
      if (uniqueIds.length === 0) {
        uniqueIds.push(rootCategoryId);
      }

      const resolvedPrimaryNodeId =
        (explicitPrimaryCategoryId && uniqueIds.includes(explicitPrimaryCategoryId)
          ? explicitPrimaryCategoryId
          : undefined) ||
        uniqueIds.find((id) => (categoryById.get(id)?.level ?? 1) >= 2) ||
        rootCategoryId;

      const primaryNode = categoryById.get(resolvedPrimaryNodeId);
      const childNames = uniqueIds
        .map((id) => categoryById.get(id))
        .filter((c): c is AdminCategory => Boolean(c && c.level >= 2))
        .map((c) => c.name);

      return {
        categoryId: rootCategoryId,
        primaryCategoryId: resolvedPrimaryNodeId,
        categoryIds: uniqueIds,
        subCategory:
          (primaryNode && primaryNode.level >= 2 ? primaryNode.name : '') ||
          childNames[0] ||
          fallbackSub ||
          categoryById.get(rootCategoryId)?.name ||
          'Thiết bị tiêu chuẩn',
        subCategories: childNames.length > 0 ? childNames : fallbackSub ? [fallbackSub] : [],
      };
    },
    [categoryById]
  );

  const handleQuickCreateCategory = async (
    name: string,
    parentId: string | null
  ): Promise<AdminCategory | null> => {
    try {
      const res = await adminFetch<{ item: AdminCategory }>('/categories', {
        method: 'POST',
        body: {
          name,
          parentId,
          isVisible: true,
        },
      });
      setCategories((prev) => [...prev, res.item]);
      onToast('success', `Đã thêm danh mục "${res.item.name}".`);
      return res.item;
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể tạo danh mục mới.');
      return null;
    }
  };

  const filteredProducts = useMemo(() => {
    const q = normalizeTextVN(query);
    const list = products.filter((p) => {
      if (categoryFilter !== 'all') {
        const assignedIds = getProductCategoryIds(p);
        if (p.categoryId !== categoryFilter && !assignedIds.includes(categoryFilter)) {
          return false;
        }
      }
      if (brandFilter !== 'all') {
        const pBrands = [p.brand, ...(p.brands ?? [])];
        if (!pBrands.includes(brandFilter)) return false;
      }
      if (statusFilter === 'published' && !p.isPublished) return false;
      if (statusFilter === 'hidden' && p.isPublished) return false;
      if (stockFilter === 'in_stock' && p.stockQuantity <= p.minStockThreshold) return false;
      if (
        stockFilter === 'low_stock' &&
        (p.stockQuantity <= 0 || p.stockQuantity > p.minStockThreshold)
      ) {
        return false;
      }
      if (stockFilter === 'out_of_stock' && p.stockQuantity > 0) return false;

      if (q) {
        const catNames = getProductCategoryIds(p)
          .map((id) => categoryById.get(id)?.name ?? id)
          .join(' ');
        const hay = normalizeTextVN(
          `${p.name} ${p.sku} ${p.barcode} ${p.brand} ${(p.brands ?? []).join(' ')} ${p.subCategory} ${catNames}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'name_asc') sorted.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    else if (sortBy === 'price_asc') sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === 'sales_desc') sorted.sort((a, b) => b.salesCount - a.salesCount);
    else sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return sorted;
  }, [
    products,
    query,
    categoryFilter,
    brandFilter,
    statusFilter,
    stockFilter,
    sortBy,
    getProductCategoryIds,
    categoryById,
  ]);

  const {
    page,
    setPage,
    pageSize,
    pagedItems: pagedProducts,
  } = usePagination(filteredProducts);

  useEffect(() => {
    setPage(1);
  }, [query, categoryFilter, brandFilter, statusFilter, stockFilter, sortBy, setPage]);

  const openNewModal = () => {
    const defaultRootId = level1Categories[0]?.id ?? 'dung-cu-dung-pin';
    const defaultBrand = brandsList[0] ?? 'Makita';
    setProductModalTab('general');
    setLinkSearch('');
    setEditingProduct({
      name: '',
      sku: '',
      barcode: '',
      brand: defaultBrand,
      brands: [defaultBrand],
      categoryId: defaultRootId,
      primaryCategoryId: defaultRootId,
      categoryIds: [defaultRootId],
      subCategory: '',
      subCategories: [],
      merchandisingZoneIds: [],
      relatedProductIds: [],
      suggestedProductIds: [],
      relatedArticleIds: [],
      powerSource: 'pin',
      costPrice: null,
      price: 0,
      originalPrice: undefined,
      stockQuantity: 10,
      minStockThreshold: 5,
      isPublished: true,
      origin: 'Chính hãng',
      warrantyMonths: 12,
      weightKg: 1.5,
      dimensionsCm: '30 x 22 x 10 cm',
      shortSummary: '',
      description: '',
      imageUrl: '',
      galleryImages: [],
      videoUrl: '',
      specs: [{ label: 'Điện áp / Công suất', value: '' }],
      variants: [
        {
          id: `var-${Date.now()}`,
          label: 'Phiên bản tiêu chuẩn',
          sku: '',
          costPrice: null,
          price: 0,
          stockQuantity: 10,
          inStock: true,
        },
      ],
    });
  };

  const openPlacementModal = (p: AdminProduct) => {
    const catIds = getProductCategoryIds(p);
    const primaryCat = p.primaryCategoryId || catIds.find((id) => (categoryById.get(id)?.level ?? 1) >= 2) || p.categoryId;
    const allBrands = Array.from(new Set([p.brand, ...(p.brands ?? [])].filter(Boolean)));
    setPlacementTarget(p);
    setPlacementDraft({
      brand: p.brand,
      brands: allBrands.length > 0 ? allBrands : [p.brand],
      primaryCategoryId: primaryCat,
      categoryIds: catIds,
      zoneIds: getProductZoneIds(p.id),
    });
  };

  const handleSavePlacement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placementTarget || !placementDraft) return;
    setSavingPlacement(true);
    try {
      const res = await adminFetch<{ product: AdminProduct; zones: MerchandisingZone[] }>(
        `/products/${placementTarget.id}/placements`,
        {
          method: 'PATCH',
          body: placementDraft,
        }
      );
      setProducts((prev) => prev.map((p) => (p.id === res.product.id ? res.product : p)));
      setMerchandisingZones(res.zones);
      onToast('success', `Đã cập nhật phân loại & vị trí trưng bày cho ${res.product.sku}.`);
      setPlacementTarget(null);
      setPlacementDraft(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu vị trí hiển thị.');
    } finally {
      setSavingPlacement(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (!editingProduct.name?.trim() || !editingProduct.sku?.trim()) {
      onToast('error', 'Vui lòng nhập đầy đủ tên sản phẩm và mã SKU.');
      return;
    }

    const selectedCategoryIds =
      editingProduct.categoryIds && editingProduct.categoryIds.length > 0
        ? editingProduct.categoryIds
        : editingProduct.categoryId
          ? [editingProduct.categoryId]
          : [];
    if (selectedCategoryIds.length === 0) {
      onToast('error', 'Vui lòng tick chọn ít nhất 1 danh mục cho sản phẩm.');
      return;
    }
    const derived = deriveCategoryFields(
      selectedCategoryIds,
      editingProduct.categoryId || 'dung-cu-dung-pin',
      editingProduct.subCategory || '',
      editingProduct.primaryCategoryId
    );

    const normalizedPrimaryBrand = editingProduct.brand?.trim() || 'GPA Tools';
    const normalizedBrands = Array.from(
      new Set([normalizedPrimaryBrand, ...(editingProduct.brands ?? [])].map((b) => b.trim()).filter(Boolean))
    );
    const nextSlug = editingProduct.slug?.trim() || toSlug(editingProduct.name);

    setSaving(true);
    try {
      const payload = {
        ...editingProduct,
        ...derived,
        brand: normalizedPrimaryBrand,
        brands: normalizedBrands,
        slug: nextSlug,
        seo: {
          seoTitle: editingProduct.seo?.seoTitle?.trim() || `${editingProduct.name.trim()} | GPA Tools`,
          metaDescription:
            editingProduct.seo?.metaDescription?.trim() ||
            editingProduct.shortSummary?.trim() ||
            editingProduct.name.trim(),
          slug: nextSlug,
          canonicalUrl:
            editingProduct.seo?.canonicalUrl?.trim() ||
            `/${derived.categoryId}/${toSlug(derived.subCategory)}/${nextSlug}`,
          metaRobots: editingProduct.seo?.metaRobots ?? 'index,follow',
          focusKeywords:
            editingProduct.seo?.focusKeywords && editingProduct.seo.focusKeywords.length > 0
              ? editingProduct.seo.focusKeywords
              : [editingProduct.name.trim(), normalizedPrimaryBrand],
          ogTitle: editingProduct.seo?.ogTitle?.trim() || editingProduct.name.trim(),
          ogDescription:
            editingProduct.seo?.ogDescription?.trim() || editingProduct.shortSummary?.trim() || '',
          ogImage: editingProduct.seo?.ogImage?.trim() || editingProduct.imageUrl || '',
          imageAlt: editingProduct.seo?.imageAlt?.trim() || editingProduct.name.trim(),
          schemaType: editingProduct.seo?.schemaType ?? 'Product',
        },
        discountPercent:
          editingProduct.originalPrice &&
          editingProduct.price &&
          editingProduct.originalPrice > editingProduct.price
            ? Math.round(
                ((editingProduct.originalPrice - editingProduct.price) /
                  editingProduct.originalPrice) *
                  100
              )
            : undefined,
      };
      if (editingProduct.id) {
        const res = await adminFetch<{ item: AdminProduct }>(`/products/${editingProduct.id}`, {
          method: 'PUT',
          body: payload,
        });
        setProducts((prev) => prev.map((p) => (p.id === res.item.id ? res.item : p)));
        onToast('success', `Đã cập nhật sản phẩm ${res.item.sku}.`);
      } else {
        const res = await adminFetch<{ item: AdminProduct }>('/products', {
          method: 'POST',
          body: payload,
        });
        setProducts((prev) => [res.item, ...prev]);
        onToast('success', `Đã thêm sản phẩm mới ${res.item.sku}.`);
      }
      adminFetch<{ items: MerchandisingZone[] }>('/merchandising')
        .then((zr) => setMerchandisingZones(zr.items))
        .catch(() => undefined);
      setEditingProduct(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu sản phẩm.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (product: AdminProduct) => {
    try {
      const res = await adminFetch<{ item: AdminProduct }>(`/products/${product.id}`, {
        method: 'PUT',
        body: { isPublished: !product.isPublished },
      });
      setProducts((prev) => prev.map((p) => (p.id === res.item.id ? res.item : p)));
      onToast(
        'success',
        res.item.isPublished ? `Đã hiển thị ${res.item.sku}.` : `Đã ẩn ${res.item.sku}.`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đổi trạng thái.');
    }
  };

  const handleDuplicate = async (product: AdminProduct) => {
    try {
      const res = await adminFetch<{ item: AdminProduct }>(`/products/${product.id}/duplicate`, {
        method: 'POST',
      });
      setProducts((prev) => [res.item, ...prev]);
      onToast('success', `Đã nhân bản thành ${res.item.sku}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể nhân bản sản phẩm.');
    }
  };

  const handleBulkToggle = async (isPublished: boolean) => {
    if (selectedIds.length === 0) return;
    try {
      await adminFetch('/products/bulk-status', {
        method: 'POST',
        body: { ids: selectedIds, isPublished },
      });
      setProducts((prev) =>
        prev.map((p) => (selectedIds.includes(p.id) ? { ...p, isPublished } : p))
      );
      onToast(
        'success',
        `Đã ${isPublished ? 'hiển thị' : 'ẩn'} ${selectedIds.length} sản phẩm.`
      );
      setSelectedIds([]);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Lỗi thao tác hàng loạt.');
    }
  };

  const handleBulkUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    setBulkSaving(true);
    try {
      const payload: Record<string, unknown> = { ids: selectedIds };
      if (bulkForm.publishMode === 'publish') payload.isPublished = true;
      if (bulkForm.publishMode === 'hide') payload.isPublished = false;
      if (bulkForm.brand.trim()) payload.brand = bulkForm.brand.trim();
      if (bulkForm.categoryMode !== 'keep' && bulkForm.categoryIds.length > 0) {
        payload.categoryMode = bulkForm.categoryMode;
        payload.categoryIds = bulkForm.categoryIds;
      }
      if (bulkForm.addZoneIds.length > 0) payload.addZoneIds = bulkForm.addZoneIds;
      if (bulkForm.removeZoneIds.length > 0) payload.removeZoneIds = bulkForm.removeZoneIds;

      const res = await adminFetch<{ updatedCount: number }>('/products/bulk-update', {
        method: 'POST',
        body: payload,
      });
      setBulkEditOpen(false);
      setSelectedIds([]);
      await loadData();
      onToast('success', `Đã cập nhật hàng loạt ${res.updatedCount} sản phẩm.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể sửa hàng loạt.');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/products/${deleteTarget.id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      onToast('success', `Đã xóa sản phẩm ${deleteTarget.sku}.`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa sản phẩm.');
    }
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      `gpa-products-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'SKU',
        'Tên sản phẩm',
        'Thương hiệu',
        'Danh mục gốc',
        'Tất cả danh mục (ID)',
        'Nhóm con',
        'Giá nhập',
        'Giá bán',
        'Tồn kho',
        'Trạng thái',
        'Đã bán',
      ],
      filteredProducts.map((p) => [
        p.sku,
        p.name,
        p.brand,
        p.categoryId,
        getProductCategoryIds(p).join('|'),
        (p.subCategories && p.subCategories.length > 0 ? p.subCategories : [p.subCategory]).join(' | '),
        p.costPrice ?? '',
        p.price,
        p.stockQuantity,
        p.isPublished ? 'Hiển thị' : 'Đang ẩn',
        p.salesCount,
      ])
    );
    onToast('success', `Đã xuất ${filteredProducts.length} sản phẩm ra tệp CSV.`);
  };

  const handleDownloadTemplate = () => {
    downloadCsvFile(
      'gpa-import-template.csv',
      ['sku', 'name', 'brand', 'categoryId', 'subCategory', 'categoryIds', 'price', 'costPrice', 'stockQuantity'],
      [
        [
          'GPA-DEMO-001',
          'Máy khoan pin 12V mẫu nhập nhiều danh mục',
          'Makita',
          'dung-cu-dung-pin',
          'Máy khoan pin 12V',
          'dung-cu-dung-pin|dung-cu-dung-pin__may-khoan-pin|dung-cu-dung-pin__may-khoan-pin-12v',
          2450000,
          1750000,
          15,
        ],
        [
          'GPA-DEMO-002',
          'Máy mài góc 100mm mẫu nhập',
          'Bosch',
          'dung-cu-dung-dien',
          'Máy Mài',
          'dung-cu-dung-dien|dung-cu-dung-dien__may-mai',
          1350000,
          '',
          8,
        ],
      ]
    );
  };

  const resolveCsvCategories = useCallback(
    (rawCategoryIds: string, rawCategoryId: string, rawSubCategory: string): string[] => {
      const tokens = [
        ...rawCategoryIds.split(/[|;]/),
        rawCategoryId,
        rawSubCategory,
      ]
        .map((t) => t.trim())
        .filter(Boolean);

      const resolved: string[] = [];
      for (const token of tokens) {
        const tokenSlug = toSlug(token);
        const tokenNorm = normalizeTextVN(token);
        const matched =
          categoryById.get(token) ??
          categories.find(
            (c) =>
              c.slug.toLowerCase() === tokenSlug ||
              normalizeTextVN(c.name) === tokenNorm
          );
        if (matched && !resolved.includes(matched.id)) {
          resolved.push(matched.id);
        }
      }
      return resolved;
    },
    [categories, categoryById]
  );

  const getEffectiveRowCategoryIds = useCallback(
    (row: ParsedImportRow): string[] => {
      if (importCategoryMode === 'replace' && importCategoryIds.length > 0) {
        return importCategoryIds;
      }
      return Array.from(new Set([...row.categoryIds, ...importCategoryIds]));
    },
    [importCategoryIds, importCategoryMode]
  );

  const handleCsvFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setImportReport(null);
    setEditingImportRowIdx(null);
    const text = await file.text();
    const matrix = parseCsvText(text);
    if (matrix.length < 2) {
      onToast('error', 'Tệp CSV cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu.');
      return;
    }

    const headers = matrix[0].map((h) => h.toLowerCase());
    const idxOf = (key: string) => headers.indexOf(key.toLowerCase());
    const skuIdx = idxOf('sku');
    const nameIdx = idxOf('name');
    const brandIdx = idxOf('brand');
    const catIdx = idxOf('categoryId');
    const catsIdx = idxOf('categoryIds');
    const subIdx = idxOf('subCategory');
    const priceIdx = idxOf('price');
    const costIdx = idxOf('costPrice');
    const stockIdx = idxOf('stockQuantity');

    const existingSkus = new Set(products.map((p) => p.sku.toUpperCase()));
    const seenInFile = new Set<string>();

    const parsed: ParsedImportRow[] = matrix.slice(1).map((cols) => {
      const sku = (cols[skuIdx] ?? '').trim().toUpperCase();
      const name = (cols[nameIdx] ?? '').trim();
      const price = Number(cols[priceIdx] ?? '');
      const costRaw = cols[costIdx] ?? '';
      const costPrice = costRaw === '' ? null : Number(costRaw);
      const stockQuantity = Number(cols[stockIdx] ?? 0);
      const rawCategoryId = (catIdx >= 0 ? cols[catIdx] : '')?.trim() || '';
      const rawCategoryIds = (catsIdx >= 0 ? cols[catsIdx] : '')?.trim() || '';
      const rawSubCategory = (subIdx >= 0 ? cols[subIdx] : '')?.trim() || '';
      const matchedIds = resolveCsvCategories(rawCategoryIds, rawCategoryId, rawSubCategory);

      let rowErr: string | undefined;
      if (!sku || !name) rowErr = 'Thiếu SKU hoặc Tên sản phẩm';
      else if (Number.isNaN(price) || price < 0) rowErr = 'Giá bán không hợp lệ';
      else if (seenInFile.has(sku)) rowErr = 'Trùng SKU trong tệp';
      else if (existingSkus.has(sku) && !updateExistingBySku) {
        rowErr = 'SKU đã tồn tại (bật ghi đè nếu muốn cập nhật)';
      }

      if (sku) seenInFile.add(sku);
      return {
        sku,
        name,
        brand: (cols[brandIdx] ?? 'GPA Tools').trim(),
        categoryId: rawCategoryId || matchedIds[0] || 'dung-cu-dung-pin',
        categoryIds: matchedIds,
        subCategory: rawSubCategory || 'Thiết bị nhập',
        price: Number.isNaN(price) ? 0 : price,
        costPrice: costPrice !== null && Number.isNaN(costPrice) ? null : costPrice,
        stockQuantity: Number.isNaN(stockQuantity) ? 0 : stockQuantity,
        valid: !rowErr,
        error: rowErr,
      };
    });

    setImportRows(parsed);
  };

  const handleConfirmImport = async () => {
    if (importRows.length === 0) return;
    setImporting(true);
    try {
      const rowsPayload = importRows.map((row) => {
        const effectiveIds = getEffectiveRowCategoryIds(row);
        const derived = deriveCategoryFields(
          effectiveIds,
          row.categoryId || 'dung-cu-dung-pin',
          row.subCategory || ''
        );
        return {
          ...row,
          categoryId: derived.categoryId,
          categoryIds: derived.categoryIds,
          subCategory: derived.subCategory,
          subCategories: derived.subCategories,
        };
      });
      const res = await adminFetch<{
        createdCount: number;
        updatedCount: number;
        failedCount: number;
        errors: { rowIndex: number; sku: string; reason: string }[];
      }>('/products/import', {
        method: 'POST',
        body: {
          rows: rowsPayload,
          updateExistingBySku,
          confirmedOverwrite,
        },
      });
      setImportReport(res);
      await loadData();
      onToast(
        'success',
        `Import hoàn tất: +${res.createdCount} mới, ${res.updatedCount} cập nhật, ${res.failedCount} lỗi.`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Lỗi khi import dữ liệu.');
    } finally {
      setImporting(false);
    }
  };

  const columns: DataTableColumn<AdminProduct>[] = [
    {
      key: 'image',
      header: 'Hình ảnh',
      render: (p) => <AdminThumbnail src={p.imageUrl} alt={p.name} size="md" />,
    },
    {
      key: 'product',
      header: 'Sản phẩm & SKU',
      render: (p) => {
        const allBrands = Array.from(new Set([p.brand, ...(p.brands ?? [])].filter(Boolean)));
        return (
          <div className="max-w-[200px] sm:max-w-[280px]">
            <div className="truncate font-semibold text-[#0A0A0A]">{p.name}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#71717A]">
              <span className="font-mono font-medium text-[#0A0A0A]">{p.sku}</span>
              <span>·</span>
              <span>{allBrands.join(', ')}</span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'category',
      header: 'Phân loại & Vị trí',
      render: (p) => {
        const ids = getProductCategoryIds(p);
        const primaryId = p.primaryCategoryId || ids[0];
        const sortedIds = primaryId
          ? [primaryId, ...ids.filter((id) => id !== primaryId)]
          : ids;
        const primaryLabel = primaryId ? (categoryById.get(primaryId)?.name ?? primaryId) : 'Chưa phân loại';
        const secondaryLabels = sortedIds
          .filter((id) => id !== primaryId)
          .map((id) => categoryById.get(id)?.name ?? id);
        const zoneCount = getProductZoneIds(p.id).length;
        return (
          <div className="max-w-[180px] sm:max-w-[240px] space-y-1 text-xs">
            <div className="truncate font-semibold text-[#0F172A]">{primaryLabel}</div>
            {secondaryLabels.length > 0 && (
              <div className="truncate text-[11px] text-[#64748B]" title={secondaryLabels.join(' · ')}>
                Phụ: {secondaryLabels.slice(0, 2).join(' · ')}
                {secondaryLabels.length > 2 ? ` (+${secondaryLabels.length - 2})` : ''}
              </div>
            )}
            {zoneCount > 0 && (
              <div className="text-[11px] font-medium text-[#DC2626] tabular-nums">
                {zoneCount} vị trí trưng bày
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'price',
      header: 'Giá nhập / Giá bán',
      align: 'right',
      render: (p) => (
        <div className="text-xs tabular-nums">
          <div className="font-semibold text-[#DC2626]">{formatCurrencyVND(p.price)}</div>
          <div className="text-[#71717A]">
            Vốn: {p.costPrice !== null ? formatCurrencyVND(p.costPrice) : 'Chưa nhập'}
          </div>
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Tồn kho',
      align: 'center',
      render: (p) => (
        <span
          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${
            p.stockQuantity <= 0
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]'
              : p.stockQuantity <= p.minStockThreshold
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
          }`}
        >
          {p.stockQuantity}
        </span>
      ),
    },
    {
      key: 'sales',
      header: 'Lượt bán',
      align: 'right',
      render: (p) => (
        <div className="text-xs tabular-nums">
          <div className="font-semibold text-[#0A0A0A]">{p.salesCount}</div>
          <div className="text-[#71717A]">{formatDateVN(p.createdAt)}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Hiển thị',
      align: 'center',
      render: (p) => (
        <span
          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
            p.isPublished
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
              : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]'
          }`}
        >
          {p.isPublished ? 'Đang bán' : 'Đang ẩn'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      render: (p) => (
        <div className="inline-flex items-center justify-end gap-1">
          {can('products', 'edit') && (
            <button
              type="button"
              onClick={() => handleTogglePublished(p)}
              title={p.isPublished ? 'Ẩn sản phẩm' : 'Hiển thị sản phẩm'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#52525B] hover:border-[#0A0A0A] hover:text-[#0A0A0A] cursor-pointer"
            >
              {p.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          )}
          {can('products', 'create') && (
            <button
              type="button"
              onClick={() => handleDuplicate(p)}
              title="Nhân bản sản phẩm"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#52525B] hover:border-[#0A0A0A] hover:text-[#0A0A0A] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          )}
          {can('products', 'edit') && (
            <button
              type="button"
              onClick={() => openPlacementModal(p)}
              title="Quản lý vị trí hiển thị"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#52525B] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" />
            </button>
          )}
          {can('products', 'edit') && (
            <button
              type="button"
              onClick={() => openEditProduct(p)}
              title="Chỉnh sửa sản phẩm"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#0A0A0A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          )}
          {can('products', 'delete') && (
            <button
              type="button"
              onClick={() => setDeleteTarget(p)}
              title="Xóa sản phẩm"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Quản lý sản phẩm</h1>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Tổng cộng <strong className="text-[#0A0A0A]">{products.length}</strong> sản phẩm (bao gồm danh mục thực tế GPA Tools).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {can('products', 'export') && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Xuất CSV / Excel</span>
            </button>
          )}
          {can('products', 'create') && (
            <button
              type="button"
              onClick={() => {
                setImportRows([]);
                setImportCategoryIds([]);
                setImportCategoryMode('merge');
                setEditingImportRowIdx(null);
                setImportReport(null);
                setImportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Nhập hàng loạt</span>
            </button>
          )}
          {can('products', 'create') && (
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm sản phẩm</span>
            </button>
          )}
        </div>
      </div>

      {/* Bộ lọc */}
      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E4E4E7] bg-white p-3 sm:p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên, SKU, mã vạch..."
            className="h-9 w-full rounded-lg border border-[#D4D4D8] pr-3 pl-9 text-xs focus:border-[#DC2626] focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5 text-xs"
        >
          <option value="all">Tất cả danh mục</option>
          {orderedFilterCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.level >= 3 ? `↳↳ ${c.name}` : c.level === 2 ? `↳ ${c.name}` : c.name}
            </option>
          ))}
        </select>
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5 text-xs"
        >
          <option value="all">Tất cả thương hiệu</option>
          {brandsList.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)}
          className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5 text-xs"
        >
          <option value="all">Mọi tồn kho</option>
          <option value="in_stock">Còn hàng đủ</option>
          <option value="low_stock">Sắp hết hàng</option>
          <option value="out_of_stock">Hết hàng</option>
        </select>
        <div className="flex flex-col min-[380px]:flex-row gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-9 w-full min-[380px]:flex-1 rounded-lg border border-[#D4D4D8] px-2 text-xs"
          >
            <option value="all">Tất cả TT</option>
            <option value="published">Đang bán</option>
            <option value="hidden">Đang ẩn</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-9 w-full min-[380px]:flex-1 rounded-lg border border-[#D4D4D8] px-2 text-xs"
          >
            <option value="created_desc">Mới nhất</option>
            <option value="name_asc">Tên A-Z</option>
            <option value="price_asc">Giá tăng</option>
            <option value="price_desc">Giá giảm</option>
            <option value="sales_desc">Bán chạy</option>
          </select>
        </div>
      </div>

      {/* Thanh thao tác hàng loạt */}
      {selectedIds.length > 0 && can('products', 'edit') && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 sm:px-4 sm:py-2.5 text-xs">
          <span className="font-semibold text-[#B91C1C]">
            Đang chọn {selectedIds.length} sản phẩm
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setBulkForm({
                  publishMode: 'keep',
                  brand: '',
                  categoryMode: 'keep',
                  categoryIds: [],
                  addZoneIds: [],
                  removeZoneIds: [],
                });
                setBulkEditOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Sửa hàng loạt</span>
            </button>
            <button
              type="button"
              onClick={() => handleBulkToggle(true)}
              className="rounded-lg bg-[#15803D] px-3 py-1.5 font-medium text-white hover:opacity-90 cursor-pointer"
            >
              Hiển thị hàng loạt
            </button>
            <button
              type="button"
              onClick={() => handleBulkToggle(false)}
              className="rounded-lg bg-[#0A0A0A] px-3 py-1.5 font-medium text-white hover:bg-[#27272A] cursor-pointer"
            >
              Ẩn hàng loạt
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-lg border border-[#D4D4D8] bg-white px-3 py-1.5 font-medium text-[#0A0A0A] cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading && products.length === 0 ? (
        <LoadingState />
      ) : (
        <DataTable
          rows={pagedProducts}
          columns={columns}
          page={page}
          pageSize={pageSize}
          totalItems={filteredProducts.length}
          onPageChange={setPage}
          selectedIds={selectedIds}
          onToggleSelect={(id) =>
            setSelectedIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
          onToggleSelectAll={() => {
            const pageIds = pagedProducts.map((p) => p.id);
            const allSelected = pageIds.every((id) => selectedIds.includes(id));
            setSelectedIds((prev) =>
              allSelected
                ? prev.filter((id) => !pageIds.includes(id))
                : Array.from(new Set([...prev, ...pageIds]))
            );
          }}
        />
      )}

      {/* Modal Thêm / Sửa sản phẩm (5 Tab tinh gọn chuẩn Product Master) */}
      {editingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-6"
          onClick={() => setEditingProduct(null)}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h2 className="truncate text-sm sm:text-base font-bold text-[#0A0A0A]">
                  {editingProduct.id ? `Chỉnh sửa: ${editingProduct.name || editingProduct.sku}` : 'Thêm sản phẩm mới'}
                </h2>
                <p className="text-[11px] text-[#71717A] tabular-nums">
                  {editingProduct.sku ? `SKU: ${editingProduct.sku} · ` : ''}
                  Single Source of Truth — Cập nhật giá, ảnh và trạng thái sẽ đồng bộ mọi vị trí liên kết.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="shrink-0 rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 5 Tabs điều hướng */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2 sm:px-6 text-xs">
              {PRODUCT_MODAL_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProductModalTab(t.id)}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                    productModalTab === t.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#52525B] hover:bg-white hover:text-[#0A0A0A]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 text-xs">
              {/* TAB 1: THÔNG TIN CHUNG */}
              {productModalTab === 'general' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block font-medium text-[#0A0A0A]">Tên sản phẩm *</span>
                    <input
                      required
                      value={editingProduct.name ?? ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, name: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block font-medium text-[#0A0A0A]">Mã SKU *</span>
                    <input
                      required
                      value={editingProduct.sku ?? ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, sku: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 font-mono"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block font-medium text-[#0A0A0A]">Mã vạch (Barcode)</span>
                    <input
                      value={editingProduct.barcode ?? ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, barcode: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 font-mono"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1 block font-medium text-[#0A0A0A]">Mô tả ngắn</span>
                    <input
                      value={editingProduct.shortSummary ?? ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, shortSummary: e.target.value })
                      }
                      placeholder="Tóm tắt tính năng nổi bật hiển thị đầu trang sản phẩm..."
                      className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1 block font-medium text-[#0A0A0A]">Mô tả chi tiết</span>
                    <textarea
                      rows={4}
                      value={editingProduct.description ?? ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, description: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#D4D4D8] p-3 leading-relaxed"
                    />
                  </label>

                  <div className="sm:col-span-2 space-y-4">
                    <ImageInputField
                      label="Ảnh đại diện sản phẩm"
                      value={editingProduct.imageUrl ?? ''}
                      onChange={(url) =>
                        setEditingProduct({ ...editingProduct, imageUrl: url })
                      }
                      onErrorToast={(msg) => onToast('error', msg)}
                    />
                    <GalleryImagesField
                      values={editingProduct.galleryImages ?? []}
                      onChange={(galleryImages) =>
                        setEditingProduct({ ...editingProduct, galleryImages })
                      }
                      onErrorToast={(msg) => onToast('error', msg)}
                    />
                  </div>

                  <label className="block sm:col-span-2">
                    <span className="mb-1 block font-medium text-[#0A0A0A]">
                      Đường dẫn Video sản phẩm (tùy chọn)
                    </span>
                    <input
                      value={editingProduct.videoUrl ?? ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, videoUrl: e.target.value })
                      }
                      placeholder="https://youtube.com/... hoặc đường dẫn video MP4"
                      className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                    />
                  </label>
                </div>
              )}

              {/* TAB 2: PHÂN LOẠI */}
              {productModalTab === 'classification' && (
                <div className="space-y-4">
                  <MultiCategorySelector
                    categories={categories}
                    productCounts={categoryProductCounts}
                    selectedIds={
                      editingProduct.categoryIds && editingProduct.categoryIds.length > 0
                        ? editingProduct.categoryIds
                        : editingProduct.categoryId
                          ? [editingProduct.categoryId]
                          : []
                    }
                    onChange={(nextIds) => {
                      const derived = deriveCategoryFields(
                        nextIds,
                        editingProduct.categoryId || 'dung-cu-dung-pin',
                        '',
                        editingProduct.primaryCategoryId
                      );
                      setEditingProduct({
                        ...editingProduct,
                        ...derived,
                      });
                    }}
                    onQuickCreateCategory={handleQuickCreateCategory}
                  />

                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block font-semibold text-[#0A0A0A]">
                        Danh mục chính (Breadcrumb & SEO Canonical)
                      </span>
                      <select
                        value={editingProduct.primaryCategoryId || editingProduct.categoryId || ''}
                        onChange={(e) => {
                          const nextPrimary = e.target.value;
                          const currIds = editingProduct.categoryIds ?? [];
                          const mergedIds = nextPrimary
                            ? Array.from(new Set([nextPrimary, ...currIds]))
                            : currIds;
                          const derived = deriveCategoryFields(
                            mergedIds,
                            editingProduct.categoryId || 'dung-cu-dung-pin',
                            '',
                            nextPrimary
                          );
                          setEditingProduct({
                            ...editingProduct,
                            ...derived,
                          });
                        }}
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                      >
                        {(editingProduct.categoryIds ?? [editingProduct.categoryId || '']).map((id) => (
                          <option key={id} value={id}>
                            {getCategoryBreadcrumb(id)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="flex flex-col justify-end">
                      <span className="mb-1 block font-medium text-[#52525B]">
                        URL chuẩn duy nhất (Canonical URL)
                      </span>
                      <div className="flex h-9 items-center truncate rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 font-mono text-[11px] text-[#0A0A0A]">
                        /{toSlug(editingProduct.categoryId || 'dung-cu-dung-pin')}/
                        {toSlug(editingProduct.subCategory || 'thiet-bi')}/
                        {editingProduct.slug?.trim() || toSlug(editingProduct.name || 'san-pham')}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block font-semibold text-[#0A0A0A]">
                          Thương hiệu chính *
                        </span>
                        <input
                          list="gpa-brands-datalist"
                          value={editingProduct.brand ?? ''}
                          onChange={(e) => {
                            const nextPrimary = e.target.value;
                            const currBrands = editingProduct.brands ?? [];
                            const nextBrands = nextPrimary.trim()
                              ? Array.from(new Set([nextPrimary.trim(), ...currBrands]))
                              : currBrands;
                            setEditingProduct({
                              ...editingProduct,
                              brand: nextPrimary,
                              brands: nextBrands,
                            });
                          }}
                          className="h-9 w-full rounded-lg border border-[#D4D4D8] bg-white px-3"
                        />
                        <datalist id="gpa-brands-datalist">
                          {brandsList.map((b) => (
                            <option key={b} value={b} />
                          ))}
                        </datalist>
                      </label>

                      <label className="block">
                        <span className="mb-1 block font-semibold text-[#0A0A0A]">Nguồn năng lượng</span>
                        <select
                          value={editingProduct.powerSource ?? 'pin'}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              powerSource: e.target.value as AdminProduct['powerSource'],
                            })
                          }
                          className="h-9 w-full rounded-lg border border-[#D4D4D8] bg-white px-2.5"
                        >
                          <option value="pin">Dùng pin</option>
                          <option value="dien">Dùng điện</option>
                          <option value="khinen">Khí nén</option>
                          <option value="thucong">Thủ công / Không dùng điện</option>
                        </select>
                      </label>
                    </div>

                    <div className="block">
                      <span className="mb-1.5 block font-medium text-[#0A0A0A]">
                        Liên kết thêm thương hiệu khác (tùy chọn)
                      </span>
                      <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#E4E4E7] bg-white p-2.5">
                        {brandsList.map((bName) => {
                          const currentBrands = Array.from(
                            new Set(
                              [editingProduct.brand, ...(editingProduct.brands ?? [])].filter(
                                (x): x is string => Boolean(x)
                              )
                            )
                          );
                          const checked = currentBrands.includes(bName);
                          return (
                            <label
                              key={bName}
                              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] cursor-pointer ${
                                checked
                                  ? 'border-[#FECACA] bg-[#FEF2F2] font-semibold text-[#B91C1C]'
                                  : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const nextList = checked
                                    ? currentBrands.filter((x) => x !== bName)
                                    : [...currentBrands, bName];
                                  setEditingProduct({
                                    ...editingProduct,
                                    brand: nextList[0] || editingProduct.brand || bName,
                                    brands: nextList,
                                  });
                                }}
                                className="h-3 w-3 accent-[#DC2626]"
                              />
                              <span>{bName}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: GIÁ VÀ KHO */}
              {productModalTab === 'pricing_stock' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <label className="block">
                      <span className="mb-1 block font-medium text-[#0A0A0A]">Giá nhập (Vốn - VNĐ)</span>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.costPrice ?? ''}
                        placeholder="Để trống nếu chưa có giá vốn"
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            costPrice: e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 tabular-nums"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium text-[#0A0A0A]">Giá bán (VNĐ) *</span>
                      <input
                        type="number"
                        min={0}
                        required
                        value={editingProduct.price ?? 0}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                        }
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 tabular-nums"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium text-[#0A0A0A]">Giá gốc trước giảm</span>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.originalPrice ?? ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            originalPrice: e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 tabular-nums"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium text-[#0A0A0A]">Tồn kho hiện tại</span>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.stockQuantity ?? 0}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            stockQuantity: Number(e.target.value),
                          })
                        }
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 tabular-nums"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium text-[#0A0A0A]">
                        Ngưỡng cảnh báo sắp hết
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.minStockThreshold ?? 5}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            minStockThreshold: Number(e.target.value),
                          })
                        }
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 tabular-nums"
                      />
                    </label>
                  </div>

                  {/* Biến thể */}
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#0A0A0A]">
                        Biến thể (Model / Màu sắc / Công suất / Phiên bản)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next: AdminProductVariant = {
                            id: `var-${Date.now()}`,
                            label: 'Phiên bản mới',
                            sku: `${editingProduct.sku || 'SKU'}-V${(editingProduct.variants?.length ?? 0) + 1}`,
                            costPrice: editingProduct.costPrice ?? null,
                            price: editingProduct.price ?? 0,
                            stockQuantity: 5,
                            inStock: true,
                          };
                          setEditingProduct({
                            ...editingProduct,
                            variants: [...(editingProduct.variants ?? []), next],
                          });
                        }}
                        className="rounded-md bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-medium text-white cursor-pointer"
                      >
                        + Thêm biến thể
                      </button>
                    </div>
                    {(editingProduct.variants ?? []).map((v, idx) => (
                      <div
                        key={v.id}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-[#E4E4E7] bg-white p-2.5 sm:grid-cols-5"
                      >
                        <input
                          value={v.label}
                          placeholder="Tên phiên bản"
                          onChange={(e) => {
                            const list = [...(editingProduct.variants ?? [])];
                            list[idx] = { ...v, label: e.target.value };
                            setEditingProduct({ ...editingProduct, variants: list });
                          }}
                          className="h-8 rounded border border-[#D4D4D8] px-2 sm:col-span-2"
                        />
                        <input
                          value={v.sku}
                          placeholder="SKU biến thể"
                          onChange={(e) => {
                            const list = [...(editingProduct.variants ?? [])];
                            list[idx] = { ...v, sku: e.target.value };
                            setEditingProduct({ ...editingProduct, variants: list });
                          }}
                          className="h-8 rounded border border-[#D4D4D8] px-2 font-mono"
                        />
                        <input
                          type="number"
                          value={v.price}
                          placeholder="Giá bán"
                          onChange={(e) => {
                            const list = [...(editingProduct.variants ?? [])];
                            list[idx] = { ...v, price: Number(e.target.value) };
                            setEditingProduct({ ...editingProduct, variants: list });
                          }}
                          className="h-8 rounded border border-[#D4D4D8] px-2 tabular-nums"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            value={v.colorName ?? ''}
                            placeholder="Màu / Công suất"
                            onChange={(e) => {
                              const list = [...(editingProduct.variants ?? [])];
                              list[idx] = { ...v, colorName: e.target.value };
                              setEditingProduct({ ...editingProduct, variants: list });
                            }}
                            className="h-8 w-full rounded border border-[#D4D4D8] px-2"
                          />
                          {(editingProduct.variants?.length ?? 0) > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const list = (editingProduct.variants ?? []).filter((_, i) => i !== idx);
                                setEditingProduct({ ...editingProduct, variants: list });
                              }}
                              className="p-1 text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: THÔNG SỐ & LIÊN KẾT */}
              {productModalTab === 'specs_links' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block font-medium text-[#0A0A0A]">
                        Xuất xứ & Bảo hành (tháng)
                      </span>
                      <div className="flex gap-2">
                        <input
                          value={editingProduct.origin ?? ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, origin: e.target.value })
                          }
                          placeholder="Xuất xứ"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#D4D4D8] px-3"
                        />
                        <input
                          type="number"
                          min={0}
                          value={editingProduct.warrantyMonths ?? 12}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              warrantyMonths: Number(e.target.value),
                            })
                          }
                          className="h-9 w-20 shrink-0 rounded-lg border border-[#D4D4D8] px-2 tabular-nums"
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium text-[#0A0A0A]">
                        Trọng lượng (kg) & Kích thước
                      </span>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          value={editingProduct.weightKg ?? 1.5}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              weightKg: Number(e.target.value),
                            })
                          }
                          className="h-9 w-20 sm:w-24 shrink-0 rounded-lg border border-[#D4D4D8] px-2 tabular-nums"
                        />
                        <input
                          value={editingProduct.dimensionsCm ?? ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, dimensionsCm: e.target.value })
                          }
                          placeholder="30 x 20 x 10 cm"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#D4D4D8] px-3"
                        />
                      </div>
                    </label>
                  </div>

                  {/* Thông số kỹ thuật */}
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#0A0A0A]">Thông số kỹ thuật</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProduct({
                            ...editingProduct,
                            specs: [...(editingProduct.specs ?? []), { label: '', value: '' }],
                          })
                        }
                        className="rounded-md border border-[#D4D4D8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
                      >
                        + Thêm thông số
                      </button>
                    </div>
                    {(editingProduct.specs ?? []).map((sp, idx) => (
                      <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                        <input
                          value={sp.label}
                          placeholder="Tên thông số (VD: Công suất)"
                          onChange={(e) => {
                            const nextSpecs = [...(editingProduct.specs ?? [])];
                            nextSpecs[idx] = { ...sp, label: e.target.value };
                            setEditingProduct({ ...editingProduct, specs: nextSpecs });
                          }}
                          className="h-8 rounded border border-[#D4D4D8] bg-white px-2.5 sm:col-span-5"
                        />
                        <input
                          value={sp.value}
                          placeholder="Giá trị (VD: 720W)"
                          onChange={(e) => {
                            const nextSpecs = [...(editingProduct.specs ?? [])];
                            nextSpecs[idx] = { ...sp, value: e.target.value };
                            setEditingProduct({ ...editingProduct, specs: nextSpecs });
                          }}
                          className="h-8 rounded border border-[#D4D4D8] bg-white px-2.5 sm:col-span-6"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              specs: (editingProduct.specs ?? []).filter((_, i) => i !== idx),
                            })
                          }
                          className="inline-flex h-8 items-center justify-center rounded border border-[#E4E4E7] bg-white text-[#DC2626] hover:bg-[#FEF2F2] sm:col-span-1 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Liên kết bài viết hướng dẫn / review */}
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#0A0A0A]">
                        Bài viết cẩm nang & tin tức liên kết ({(editingProduct.relatedArticleIds ?? []).length})
                      </span>
                    </div>
                    {articles.length === 0 ? (
                      <p className="text-[#71717A]">Chưa có bài viết nào trong hệ thống.</p>
                    ) : (
                      <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                        {articles.map((art) => {
                          const linkedViaArticle =
                            art.relatedProductId === editingProduct.id ||
                            (art.relatedProductIds ?? []).includes(editingProduct.id ?? '');
                          const checked =
                            (editingProduct.relatedArticleIds ?? []).includes(art.id) ||
                            linkedViaArticle;
                          return (
                            <label
                              key={art.id}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 cursor-pointer ${
                                checked
                                  ? 'border-[#FECACA] bg-[#FEF2F2]/70 font-semibold text-[#0A0A0A]'
                                  : 'border-[#E4E4E7] bg-white text-[#52525B]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const curr = editingProduct.relatedArticleIds ?? [];
                                  const next = curr.includes(art.id)
                                    ? curr.filter((x) => x !== art.id)
                                    : [...curr, art.id];
                                  setEditingProduct({
                                    ...editingProduct,
                                    relatedArticleIds: next,
                                  });
                                }}
                                className="h-3.5 w-3.5 accent-[#DC2626]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="truncate">{art.title}</div>
                                <div className="text-[10px] font-normal text-[#71717A]">
                                  {art.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
                                  {linkedViaArticle ? ' · Đã gắn từ bài viết' : ''}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Liên kết sản phẩm liên quan & gợi ý mua kèm */}
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#0A0A0A]">
                        Sản phẩm liên quan & Gợi ý mua kèm
                      </span>
                      <input
                        type="search"
                        value={linkSearch}
                        onChange={(e) => setLinkSearch(e.target.value)}
                        placeholder="Lọc sản phẩm theo tên / SKU..."
                        className="h-8 w-full sm:w-56 rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5 rounded-lg border border-[#E4E4E7] bg-white p-2.5">
                        <div className="font-semibold text-[#0F172A]">
                          Sản phẩm liên quan ({(editingProduct.relatedProductIds ?? []).length})
                        </div>
                        <div className="max-h-36 overflow-y-auto space-y-1">
                          {products
                            .filter((cand) => cand.id !== editingProduct.id)
                            .filter((cand) => {
                              const q = normalizeTextVN(linkSearch);
                              return !q || normalizeTextVN(`${cand.name} ${cand.sku}`).includes(q);
                            })
                            .slice(0, 20)
                            .map((cand) => {
                              const curr = editingProduct.relatedProductIds ?? [];
                              const checked = curr.includes(cand.id);
                              return (
                                <label key={cand.id} className="flex items-center gap-2 py-0.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setEditingProduct({
                                        ...editingProduct,
                                        relatedProductIds: checked
                                          ? curr.filter((x) => x !== cand.id)
                                          : [...curr, cand.id],
                                      })
                                    }
                                    className="h-3.5 w-3.5 accent-[#DC2626]"
                                  />
                                  <span className="truncate">{cand.name}</span>
                                </label>
                              );
                            })}
                        </div>
                      </div>

                      <div className="space-y-1.5 rounded-lg border border-[#E4E4E7] bg-white p-2.5">
                        <div className="font-semibold text-[#0F172A]">
                          Phụ kiện / Gợi ý mua kèm ({(editingProduct.suggestedProductIds ?? []).length})
                        </div>
                        <div className="max-h-36 overflow-y-auto space-y-1">
                          {products
                            .filter((cand) => cand.id !== editingProduct.id)
                            .filter((cand) => {
                              const q = normalizeTextVN(linkSearch);
                              return !q || normalizeTextVN(`${cand.name} ${cand.sku}`).includes(q);
                            })
                            .slice(0, 20)
                            .map((cand) => {
                              const curr = editingProduct.suggestedProductIds ?? [];
                              const checked = curr.includes(cand.id);
                              return (
                                <label key={cand.id} className="flex items-center gap-2 py-0.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setEditingProduct({
                                        ...editingProduct,
                                        suggestedProductIds: checked
                                          ? curr.filter((x) => x !== cand.id)
                                          : [...curr, cand.id],
                                      })
                                    }
                                    className="h-3.5 w-3.5 accent-[#DC2626]"
                                  />
                                  <span className="truncate">{cand.name}</span>
                                </label>
                              );
                            })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: HIỂN THỊ VÀ SEO */}
              {productModalTab === 'display_seo' && (() => {
                const isPublished = editingProduct.isPublished !== false;
                const assignedBrands = Array.from(
                  new Set([editingProduct.brand, ...(editingProduct.brands ?? [])].filter(Boolean))
                ) as string[];
                const categoryPlacementRows = getCategoryPlacementRows(
                  editingProduct.categoryIds ?? [],
                  editingProduct.primaryCategoryId || editingProduct.categoryId
                );
                const effectiveZones = getEffectiveZonePlacements(
                  editingProduct,
                  editingProduct.merchandisingZoneIds ?? []
                );
                const displayedZones = effectiveZones.filter((z) => z.isDisplayed);
                const linkedArticles = articles.filter(
                  (art) =>
                    (editingProduct.relatedArticleIds ?? []).includes(art.id) ||
                    art.relatedProductId === editingProduct.id ||
                    (art.relatedProductIds ?? []).includes(editingProduct.id ?? '')
                );

                const displayLocations = [
                  ...assignedBrands.map((bName) => ({
                    id: `brand-${bName}`,
                    groupLabel: 'Trang Thương hiệu',
                    title: bName,
                    subtitle: `Tự động hiển thị trên trang hãng ${bName}`,
                    onJump: onNavigate
                      ? () => {
                          setEditingProduct(null);
                          onNavigate('/admin/brands', {
                            tab: 'brands',
                            itemId: brandIdByName.get(toSlug(bName)),
                          });
                        }
                      : undefined,
                  })),
                  ...categoryPlacementRows.map((row) => ({
                    id: `cat-${row.id}`,
                    groupLabel: row.isPrimary ? 'Danh mục chính' : `Danh mục cấp ${row.level}`,
                    title: row.name,
                    subtitle: 'Tự động hiển thị theo cây danh mục',
                    onJump: onNavigate
                      ? () => {
                          setEditingProduct(null);
                          onNavigate('/admin/categories', { tab: 'categories', itemId: row.id });
                        }
                      : undefined,
                  })),
                  ...displayedZones.map(({ zone, isManualPinned, isAutoMatched }) => ({
                    id: `zone-${zone.id}`,
                    groupLabel: 'Khu vực trang chủ / Trưng bày',
                    title: zone.title,
                    subtitle: isManualPinned && isAutoMatched
                      ? 'Ghim thủ công + Khớp tự động'
                      : isManualPinned
                        ? 'Ghim thủ công'
                        : 'Khớp tự động theo quy tắc',
                    onJump: onNavigate
                      ? () => {
                          setEditingProduct(null);
                          onNavigate('/admin/content', { tab: 'layout', itemId: zone.id });
                        }
                      : undefined,
                  })),
                  ...linkedArticles.map((art) => ({
                    id: `art-${art.id}`,
                    groupLabel: 'Bài viết liên kết',
                    title: art.title,
                    subtitle: art.isPublished ? 'Đang xuất bản' : 'Bản nháp',
                    onJump: onNavigate
                      ? () => {
                          setEditingProduct(null);
                          onNavigate('/admin/content', { tab: 'articles', itemId: art.id });
                        }
                      : undefined,
                  })),
                ];

                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white p-3.5">
                      <label className="flex items-center gap-2.5 font-semibold text-[#0A0A0A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isPublished}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, isPublished: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#DC2626]"
                        />
                        <span>Hiển thị sản phẩm công khai trên website (Published)</span>
                      </label>
                      <span
                        className={`text-[11px] font-semibold ${
                          isPublished ? 'text-[#15803D]' : 'text-[#DC2626]'
                        }`}
                      >
                        {isPublished
                          ? 'Đang hiển thị đồng bộ'
                          : 'Đang ẩn — Sẽ tự động ẩn ở mọi danh mục, thương hiệu, khối trang chủ & bài viết'}
                      </span>
                    </div>

                    <WhereDisplayedPanel
                      sourceGroup="Sản phẩm (Product Master)"
                      isActive={isPublished}
                      statusText={isPublished ? 'Đang hiển thị công khai' : 'Đang ẩn trên toàn website'}
                      warningText={
                        !isPublished
                          ? 'Sản phẩm này đang tắt hiển thị nên mọi liên kết bên dưới đều được tự động ẩn khỏi khách hàng.'
                          : displayLocations.length === 0
                            ? 'Sản phẩm chưa gắn khu vực hiển thị nào ngoài catalog chung.'
                            : undefined
                      }
                      locations={displayLocations}
                    />

                    {/* Ghim thủ công vào các khu vực trưng bày */}
                    <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-2.5">
                      <div className="font-semibold text-[#0A0A0A]">
                        Ghim thủ công vào khối trang chủ / khu vực trưng bày ({(editingProduct.merchandisingZoneIds ?? []).length} đã ghim)
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {effectiveZones.map(({ zone, zoneActive, isManualPinned, isAutoMatched }) => (
                          <label
                            key={zone.id}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition-colors ${
                              isManualPinned
                                ? 'border-[#FECACA] bg-[#FEF2F2]/70 font-semibold text-[#0A0A0A]'
                                : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#D4D4D8]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isManualPinned}
                              onChange={() => {
                                const curr = editingProduct.merchandisingZoneIds ?? [];
                                setEditingProduct({
                                  ...editingProduct,
                                  merchandisingZoneIds: isManualPinned
                                    ? curr.filter((z) => z !== zone.id)
                                    : [...curr, zone.id],
                                });
                              }}
                              className="h-3.5 w-3.5 accent-[#DC2626]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate">{zone.title}</div>
                              <div className="text-[10px] font-normal text-[#71717A]">
                                {!zoneActive
                                  ? 'Khu vực đang tắt / ngoài lịch'
                                  : isAutoMatched && !isManualPinned
                                    ? 'Đang tự động khớp điều kiện'
                                    : zone.mode === 'manual'
                                      ? 'Chọn thủ công'
                                      : 'Tự động + Ghim'}
                              </div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Thông tin SEO */}
                    <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-2.5">
                      <div className="font-semibold text-[#0A0A0A]">Thông tin SEO sản phẩm</div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <label className="block sm:col-span-2">
                          <span className="mb-1 block font-medium text-[#52525B]">SEO Title</span>
                          <input
                            value={editingProduct.seo?.seoTitle ?? ''}
                            placeholder={`${editingProduct.name || 'Tên sản phẩm'} | GPA Tools`}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                seo: {
                                  ...(editingProduct.seo ?? ({} as AdminProduct['seo'])),
                                  seoTitle: e.target.value,
                                },
                              })
                            }
                            className="h-8 w-full rounded-lg border border-[#D4D4D8] bg-white px-2.5"
                          />
                        </label>
                        <label className="block sm:col-span-2">
                          <span className="mb-1 block font-medium text-[#52525B]">Meta Description</span>
                          <textarea
                            rows={2}
                            value={editingProduct.seo?.metaDescription ?? ''}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                seo: {
                                  ...(editingProduct.seo ?? ({} as AdminProduct['seo'])),
                                  metaDescription: e.target.value,
                                },
                              })
                            }
                            className="w-full rounded-lg border border-[#D4D4D8] bg-white p-2"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block font-medium text-[#52525B]">Đường dẫn Slug</span>
                          <input
                            value={editingProduct.slug ?? ''}
                            placeholder="Tự động tạo theo tên nếu để trống"
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, slug: e.target.value })
                            }
                            className="h-8 w-full rounded-lg border border-[#D4D4D8] bg-white px-2.5 font-mono"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block font-medium text-[#52525B]">
                            Focus Keywords (phân cách dấu phẩy)
                          </span>
                          <input
                            value={(editingProduct.seo?.focusKeywords ?? []).join(', ')}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                seo: {
                                  ...(editingProduct.seo ?? ({} as AdminProduct['seo'])),
                                  focusKeywords: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                },
                              })
                            }
                            className="h-8 w-full rounded-lg border border-[#D4D4D8] bg-white px-2.5"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3 sm:px-6 sm:py-3.5">
              <div className="text-[11px] text-[#71717A] hidden sm:block">
                Tab hiện tại: {PRODUCT_MODAL_TABS.find((t) => t.id === productModalTab)?.label}
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="rounded-lg border border-[#D4D4D8] bg-white px-4 py-2 text-xs font-medium text-[#0A0A0A] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#DC2626] px-5 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu sản phẩm'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal Sửa hàng loạt sản phẩm */}
      {bulkEditOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setBulkEditOpen(false)}
        >
          <form
            onSubmit={handleBulkUpdateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E4E4E7] px-4 py-3 sm:px-6 sm:py-4">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#0A0A0A]">
                  Chỉnh sửa hàng loạt ({selectedIds.length} sản phẩm)
                </h2>
                <p className="text-[11px] text-[#71717A]">
                  Chỉ những trường bạn chọn thay đổi mới được áp dụng cho các sản phẩm đã tick.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkEditOpen(false)}
                className="rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#0A0A0A]">Trạng thái hiển thị</span>
                  <select
                    value={bulkForm.publishMode}
                    onChange={(e) =>
                      setBulkForm({
                        ...bulkForm,
                        publishMode: e.target.value as typeof bulkForm.publishMode,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                  >
                    <option value="keep">-- Giữ nguyên trạng thái hiện tại --</option>
                    <option value="publish">Bật hiển thị công khai (Published)</option>
                    <option value="hide">Ẩn khỏi website (Draft / Hidden)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1 block font-semibold text-[#0A0A0A]">
                    Gán thương hiệu chính mới
                  </span>
                  <select
                    value={bulkForm.brand}
                    onChange={(e) => setBulkForm({ ...bulkForm, brand: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                  >
                    <option value="">-- Giữ nguyên thương hiệu hiện tại --</option>
                    {brandsList.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-2.5">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#0A0A0A]">
                    Cập nhật danh mục hàng loạt
                  </span>
                  <select
                    value={bulkForm.categoryMode}
                    onChange={(e) =>
                      setBulkForm({
                        ...bulkForm,
                        categoryMode: e.target.value as typeof bulkForm.categoryMode,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-[#D4D4D8] bg-white px-2.5"
                  >
                    <option value="keep">-- Giữ nguyên danh mục hiện tại --</option>
                    <option value="merge">Gắn thêm vào các danh mục bên dưới (giữ danh mục cũ)</option>
                    <option value="replace">Thay thế toàn bộ bằng danh mục bên dưới</option>
                  </select>
                </label>

                {bulkForm.categoryMode !== 'keep' && (
                  <MultiCategorySelector
                    categories={categories}
                    productCounts={categoryProductCounts}
                    selectedIds={bulkForm.categoryIds}
                    onChange={(nextIds) => setBulkForm({ ...bulkForm, categoryIds: nextIds })}
                    maxHeightClass="max-h-44"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E4E4E7] p-3 space-y-2">
                  <div className="font-semibold text-[#0A0A0A]">Ghim thêm vào khu vực hiển thị</div>
                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {merchandisingZones.map((z) => {
                      const checked = bulkForm.addZoneIds.includes(z.id);
                      return (
                        <label key={z.id} className="flex items-center gap-2 py-0.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setBulkForm({
                                ...bulkForm,
                                addZoneIds: checked
                                  ? bulkForm.addZoneIds.filter((x) => x !== z.id)
                                  : [...bulkForm.addZoneIds, z.id],
                              })
                            }
                            className="h-3.5 w-3.5 accent-[#DC2626]"
                          />
                          <span className="truncate">{z.title}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E4E4E7] p-3 space-y-2">
                  <div className="font-semibold text-[#0A0A0A]">Gỡ khỏi khu vực hiển thị</div>
                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {merchandisingZones.map((z) => {
                      const checked = bulkForm.removeZoneIds.includes(z.id);
                      return (
                        <label key={z.id} className="flex items-center gap-2 py-0.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setBulkForm({
                                ...bulkForm,
                                removeZoneIds: checked
                                  ? bulkForm.removeZoneIds.filter((x) => x !== z.id)
                                  : [...bulkForm.removeZoneIds, z.id],
                              })
                            }
                            className="h-3.5 w-3.5 accent-[#DC2626]"
                          />
                          <span className="truncate">{z.title}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={() => setBulkEditOpen(false)}
                className="rounded-lg border border-[#D4D4D8] bg-white px-4 py-2 font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={bulkSaving}
                className="rounded-lg bg-[#DC2626] px-5 py-2 font-medium text-white hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer"
              >
                {bulkSaving ? 'Đang áp dụng...' : 'Áp dụng cập nhật hàng loạt'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Import CSV hàng loạt */}
      {importOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setImportOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex items-center gap-2 min-w-0">
                <FileSpreadsheet className="h-5 w-5 shrink-0 text-[#DC2626]" />
                <h2 className="truncate text-sm sm:text-base font-bold text-[#0A0A0A]">
                  Nhập sản phẩm hàng loạt (CSV / Excel)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="shrink-0 rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4">
                <div>
                  <div className="font-semibold text-[#0A0A0A]">Bước 1: Tải file mẫu CSV chuẩn</div>
                  <p className="mt-0.5 text-[#52525B]">
                    File UTF-8 BOM mở trực tiếp được trên Excel, hỗ trợ cột <code className="font-mono">categoryIds</code> phân tách bằng <code className="font-mono">|</code> hoặc <code className="font-mono">;</code> để gán nhiều danh mục, hoặc tick chọn trực tiếp ở Bước 3 bên dưới.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 py-2 font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Tải file mẫu</span>
                </button>
              </div>

              <div className="space-y-2">
                <label className="block font-semibold text-[#0A0A0A]">
                  Bước 2: Chọn tệp CSV để xem trước & kiểm tra SKU trùng
                </label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => handleCsvFileSelected(e.target.files?.[0])}
                  className="block w-full rounded-lg border border-[#D4D4D8] bg-white p-2 text-xs"
                />
              </div>

              <div className="space-y-2.5">
                <MultiCategorySelector
                  categories={categories}
                  selectedIds={importCategoryIds}
                  onChange={setImportCategoryIds}
                  onQuickCreateCategory={handleQuickCreateCategory}
                  label="Bước 3: Tick chọn nhiều danh mục áp dụng cho sản phẩm tải lên"
                  helperText="Bạn có thể tick nhiều ô (VD: Dụng cụ dùng pin + Máy Khoan Pin + Máy khoan pin 12V) để gắn nhanh cho toàn bộ dữ liệu upload, hoặc chỉnh từng dòng bên dưới."
                  maxHeightClass="max-h-48"
                />
                {importCategoryIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2.5 text-xs">
                    <label className="flex items-center gap-2 font-medium text-[#0A0A0A] cursor-pointer">
                      <input
                        type="radio"
                        name="importCategoryMode"
                        checked={importCategoryMode === 'merge'}
                        onChange={() => setImportCategoryMode('merge')}
                        className="accent-[#DC2626]"
                      />
                      <span>Kết hợp thêm các danh mục đã tick vào từng dòng trong tệp</span>
                    </label>
                    <label className="flex items-center gap-2 font-medium text-[#0A0A0A] cursor-pointer">
                      <input
                        type="radio"
                        name="importCategoryMode"
                        checked={importCategoryMode === 'replace'}
                        onChange={() => setImportCategoryMode('replace')}
                        className="accent-[#DC2626]"
                      />
                      <span>Dùng chính xác các danh mục đã tick thay thế cột trong tệp</span>
                    </label>
                  </div>
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-[#E4E4E7] p-3.5">
                <label className="flex items-center gap-2 font-medium text-[#0A0A0A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={updateExistingBySku}
                    onChange={(e) => {
                      setUpdateExistingBySku(e.target.checked);
                      if (!e.target.checked) setConfirmedOverwrite(false);
                    }}
                    className="h-4 w-4 accent-[#DC2626]"
                  />
                  <span>Cho phép cập nhật sản phẩm hiện có nếu trùng mã SKU</span>
                </label>
                {updateExistingBySku && (
                  <label className="flex items-center gap-2 pl-6 font-medium text-[#B91C1C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmedOverwrite}
                      onChange={(e) => setConfirmedOverwrite(e.target.checked)}
                      className="h-4 w-4 accent-[#DC2626]"
                    />
                    <span>Tôi xác nhận ghi đè tên, giá, danh mục và tồn kho cho các SKU trùng khớp</span>
                  </label>
                )}
              </div>

              {importRows.length > 0 && (
                <div className="space-y-3">
                  <div className="overflow-x-auto rounded-xl border border-[#E4E4E7]">
                    <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
                      <thead className="bg-[#FAFAFA] font-semibold text-[#52525B]">
                        <tr>
                          <th className="px-3 py-2">SKU</th>
                          <th className="px-3 py-2">Tên sản phẩm</th>
                          <th className="px-3 py-2">Danh mục áp dụng</th>
                          <th className="px-3 py-2 text-right">Giá bán</th>
                          <th className="px-3 py-2 text-right">Tồn</th>
                          <th className="px-3 py-2">Kiểm tra</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4F4F5]">
                        {importRows.slice(0, 30).map((r, i) => {
                          const effIds = getEffectiveRowCategoryIds(r);
                          return (
                            <tr key={i} className={r.valid ? '' : 'bg-[#FEF2F2]/60'}>
                              <td className="px-3 py-2 font-medium">{r.sku || '—'}</td>
                              <td className="px-3 py-2">{r.name || '—'}</td>
                              <td className="px-3 py-2">
                                <div className="flex flex-wrap items-center gap-1">
                                  {effIds.length === 0 ? (
                                    <span className="text-[#71717A]">{r.categoryId}</span>
                                  ) : (
                                    effIds.map((id) => (
                                      <span
                                        key={id}
                                        className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 text-[10px] font-medium text-[#0A0A0A]"
                                      >
                                        {categoryById.get(id)?.name ?? id}
                                      </span>
                                    ))
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingImportRowIdx((prev) => (prev === i ? null : i))
                                    }
                                    className="ml-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                                  >
                                    {editingImportRowIdx === i ? 'Xong' : 'Tick danh mục'}
                                  </button>
                                </div>
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {formatCurrencyVND(r.price)}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {r.stockQuantity}
                              </td>
                              <td className="px-3 py-2">
                                {r.valid ? (
                                  <span className="font-medium text-[#15803D]">Hợp lệ</span>
                                ) : (
                                  <span className="font-medium text-[#DC2626]">{r.error}</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {editingImportRowIdx !== null && importRows[editingImportRowIdx] && (
                    <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/40 p-3">
                      <MultiCategorySelector
                        categories={categories}
                        selectedIds={importRows[editingImportRowIdx].categoryIds}
                        onChange={(nextIds) => {
                          setImportRows((prev) =>
                            prev.map((row, idx) =>
                              idx === editingImportRowIdx
                                ? {
                                    ...row,
                                    ...deriveCategoryFields(
                                      nextIds,
                                      row.categoryId || 'dung-cu-dung-pin',
                                      row.subCategory
                                    ),
                                  }
                                : row
                            )
                          );
                        }}
                        onQuickCreateCategory={handleQuickCreateCategory}
                        label={`Tick chọn nhiều danh mục riêng cho dòng ${editingImportRowIdx + 1}: ${importRows[editingImportRowIdx].name || importRows[editingImportRowIdx].sku}`}
                        helperText=""
                        maxHeightClass="max-h-44"
                      />
                    </div>
                  )}
                </div>
              )}

              {importReport && (
                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-2">
                  <div className="font-semibold text-[#0A0A0A]">
                    Kết quả nhập: Tạo mới {importReport.createdCount} · Cập nhật{' '}
                    {importReport.updatedCount} · Thất bại {importReport.failedCount}
                  </div>
                  {importReport.errors.length > 0 && (
                    <ul className="list-disc pl-5 text-[#DC2626] space-y-0.5">
                      {importReport.errors.map((err, i) => (
                        <li key={i}>
                          Dòng {err.rowIndex} ({err.sku}): {err.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3 sm:px-6 sm:py-3.5">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg border border-[#D4D4D8] bg-white px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={
                  importing ||
                  importRows.length === 0 ||
                  (updateExistingBySku && !confirmedOverwrite)
                }
                onClick={handleConfirmImport}
                className="rounded-lg bg-[#DC2626] px-5 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer"
              >
                {importing ? 'Đang nhập...' : `Thực hiện nhập (${importRows.length} dòng)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Quản lý vị trí hiển thị nhanh (Product Placement Management) */}
      {placementTarget && placementDraft && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => {
            setPlacementTarget(null);
            setPlacementDraft(null);
          }}
        >
          <form
            onSubmit={handleSavePlacement}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h2 className="truncate text-sm sm:text-base font-bold text-[#0A0A0A]">
                  Quản lý vị trí hiển thị (Product Placement)
                </h2>
                <p className="truncate text-[11px] text-[#71717A]">
                  Single Product – Multiple Categories – Multiple Display Locations
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPlacementTarget(null);
                  setPlacementDraft(null);
                }}
                className="shrink-0 rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4">
              {/* Header thông tin Product Master */}
              <div className="flex items-center gap-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
                <AdminThumbnail src={placementTarget.imageUrl} alt={placementTarget.name} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-[#0A0A0A]">
                    {placementTarget.name}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#52525B] tabular-nums">
                    <span>
                      SKU: <strong className="text-[#0A0A0A]">{placementTarget.sku}</strong>
                    </span>
                    <span>·</span>
                    <span>
                      Product ID: <strong className="font-mono text-[#0A0A0A]">{placementTarget.id}</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Tổng quan vị trí đang hiển thị thực tế (Product Placement Summary) */}
              {(() => {
                const categoryPlacementRows = getCategoryPlacementRows(
                  placementDraft.categoryIds,
                  placementDraft.primaryCategoryId
                );
                const effectiveZones = getEffectiveZonePlacements(
                  {
                    ...placementTarget,
                    brand: placementDraft.brand,
                    brands: placementDraft.brands,
                    primaryCategoryId: placementDraft.primaryCategoryId,
                    categoryIds: placementDraft.categoryIds,
                  },
                  placementDraft.zoneIds
                );
                const displayedZones = effectiveZones.filter((z) => z.isDisplayed);

                return (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-2">
                      <div className="font-bold text-[#0A0A0A]">Đang được phân loại tại</div>
                      <div className="space-y-1.5">
                        {placementDraft.brands.map((bName) => (
                          <div key={bName} className="flex items-center gap-2 text-[#0A0A0A]">
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-white">
                              <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                            </span>
                            <span>Thương hiệu {bName}</span>
                          </div>
                        ))}
                        {categoryPlacementRows.map((row) => (
                          <div key={row.id} className="flex items-center gap-2 text-[#0A0A0A]">
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-white">
                              <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                            </span>
                            <span className="truncate">{row.name}</span>
                            {row.isPrimary && (
                              <span className="ml-auto shrink-0 text-[10px] font-semibold text-[#DC2626]">
                                Chính
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-2">
                      <div className="font-bold text-[#0A0A0A]">Đang được trưng bày tại</div>
                      {displayedZones.length === 0 ? (
                        <p className="text-[#71717A]">Chưa xuất hiện tại khu vực trưng bày nào.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {displayedZones.map(({ zone, isManualPinned, isAutoMatched }) => (
                            <div key={zone.id} className="flex items-center gap-2 text-[#0A0A0A]">
                              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-white">
                                <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                              </span>
                              <span className="truncate">{zone.title}</span>
                              <span className="ml-auto shrink-0 text-[10px] text-[#71717A]">
                                {isManualPinned ? (isAutoMatched ? 'Ghim+Auto' : 'Ghim') : 'Auto'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Chỉnh sửa thương hiệu & đa danh mục */}
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-3">
                <div className="font-bold text-[#0A0A0A]">Chỉnh sửa Thương hiệu & Đa danh mục</div>

                <div>
                  <div className="mb-1.5 font-medium text-[#52525B]">
                    Thương hiệu liên kết ({placementDraft.brands.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {brandsList.map((bName) => {
                      const active = placementDraft.brands.includes(bName);
                      return (
                        <label
                          key={bName}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] cursor-pointer ${
                            active
                              ? 'border-[#FECACA] bg-[#FEF2F2] font-semibold text-[#B91C1C]'
                              : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => {
                              const next = active
                                ? placementDraft.brands.filter((x) => x !== bName)
                                : [...placementDraft.brands, bName];
                              if (next.length === 0) return;
                              setPlacementDraft({
                                ...placementDraft,
                                brand: next[0],
                                brands: next,
                              });
                            }}
                            className="h-3 w-3 accent-[#DC2626]"
                          />
                          <span>{bName}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <MultiCategorySelector
                  categories={categories}
                  selectedIds={placementDraft.categoryIds}
                  onChange={(nextIds) => {
                    const nextPrimary = nextIds.includes(placementDraft.primaryCategoryId)
                      ? placementDraft.primaryCategoryId
                      : nextIds[0] || placementDraft.primaryCategoryId;
                    setPlacementDraft({
                      ...placementDraft,
                      categoryIds: nextIds,
                      primaryCategoryId: nextPrimary,
                    });
                  }}
                  onQuickCreateCategory={handleQuickCreateCategory}
                  label="Danh mục gán cho sản phẩm"
                  helperText=""
                  maxHeightClass="max-h-44"
                />

                <label className="block">
                  <span className="mb-1 block font-medium text-[#52525B]">
                    Danh mục chính (Breadcrumb & URL chuẩn)
                  </span>
                  <select
                    value={placementDraft.primaryCategoryId}
                    onChange={(e) => {
                      const nextPrimary = e.target.value;
                      setPlacementDraft({
                        ...placementDraft,
                        primaryCategoryId: nextPrimary,
                        categoryIds: Array.from(
                          new Set([nextPrimary, ...placementDraft.categoryIds])
                        ),
                      });
                    }}
                    className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                  >
                    {placementDraft.categoryIds.map((cid) => (
                      <option key={cid} value={cid}>
                        {getCategoryBreadcrumb(cid)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Điều chỉnh ghim khu vực trưng bày */}
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0A0A0A]">Ghim vào khu vực trưng bày</span>
                  <span className="text-[11px] font-medium text-[#71717A] tabular-nums">
                    Đã ghim {placementDraft.zoneIds.length}/{merchandisingZones.length} khu vực
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {getEffectiveZonePlacements(
                    {
                      ...placementTarget,
                      brand: placementDraft.brand,
                      brands: placementDraft.brands,
                      primaryCategoryId: placementDraft.primaryCategoryId,
                      categoryIds: placementDraft.categoryIds,
                    },
                    placementDraft.zoneIds
                  ).map(({ zone, zoneActive, isManualPinned, isAutoMatched }) => {
                    return (
                      <label
                        key={zone.id}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition-colors ${
                          isManualPinned
                            ? 'border-[#FECACA] bg-[#FEF2F2]/70 font-semibold text-[#0A0A0A]'
                            : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isManualPinned}
                          onChange={() => {
                            const curr = placementDraft.zoneIds;
                            setPlacementDraft({
                              ...placementDraft,
                              zoneIds: isManualPinned
                                ? curr.filter((id) => id !== zone.id)
                                : [...curr, zone.id],
                            });
                          }}
                          className="h-4 w-4 accent-[#DC2626]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate">{zone.title}</div>
                          <div className="text-[10px] font-normal text-[#71717A]">
                            {!zoneActive
                              ? 'Khu vực đang tắt / ngoài lịch'
                              : isAutoMatched && !isManualPinned
                                ? 'Đang hiển thị tự động theo điều kiện'
                                : 'Khu vực đang bật'}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3 sm:px-6 sm:py-3.5">
              <button
                type="button"
                onClick={() => {
                  setPlacementTarget(null);
                  setPlacementDraft(null);
                }}
                className="rounded-lg border border-[#D4D4D8] bg-white px-4 py-2 font-medium cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={savingPlacement}
                className="rounded-lg bg-[#DC2626] px-5 py-2 font-medium text-white hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer"
              >
                {savingPlacement ? 'Đang cập nhật...' : 'Lưu vị trí hiển thị'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa sản phẩm"
        description={`Bạn sắp xóa vĩnh viễn sản phẩm "${deleteTarget?.name}" (${deleteTarget?.sku}). Thao tác này sẽ được ghi vào nhật ký hoạt động.`}
        confirmLabel="Xóa sản phẩm"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
