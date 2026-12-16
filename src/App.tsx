/**
 * @file src/App.tsx
 * @description Giao diện chính (Storefront) của GPA (Gia Phúc Ân) Tools:
 * - Tông màu Đỏ - Đen - Trắng, Responsive đa thiết bị
 * - Bố cục theo đúng thứ tự phác thảo 1 -> 2 -> 3 -> 4 -> 5:
 *   Header -> Hero 3 cột & 8 Thương hiệu -> Deal hời mỗi ngày -> Khám phá Danh mục nổi bật (14 mục)
 *   -> Combo Giá tốt -> Máy hàn / Phụ kiện hàn -> Máy khoan pin -> Máy siết bulong
 *   -> Máy hút bụi -> Dụng cụ, Đồ nghề -> Bộ lọc & Lưới sản phẩm -> Giải pháp cho người thợ
 *   -> Kiến thức & Hướng dẫn -> Review thực tế (TikTok) & Tin tức nổi bật -> Hỗ trợ & Footer (kèm bản đồ).
 * [FE-01] Purpose: Coordinates the storefront, URL routing, shared state, and page composition.
 * Related: Header, Breadcrumbs, catalog components, useStoreState, category and product data.
*/

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, Compass, PhoneCall, ShieldCheck } from 'lucide-react';
import { AccountModal } from './components/account/AccountModal';
import { AccountPage } from './components/account/AccountPage';
import { TechnicalAdvisorModal } from './components/advisor/TechnicalAdvisorModal';
import { CartDrawer } from './components/cart/CartDrawer';
import {
  CategoryExplorerPage,
  SPECIAL_SHOWCASE_CATEGORIES,
} from './components/catalog/CategoryExplorerPage';
// Chức năng: Nạp hai khối giao diện Giới thiệu GPA Tools và Banner Đặc quyền thành viên cho trang chủ.
// Liên quan: MemberPrivilegeBanner.tsx (trên FeaturedCategoryGrid) và AboutGpaSection.tsx (dưới FeaturedCategoryGrid).
// Vị trí: frontend/src/App.tsx
import { BrandCatalogLanding } from './components/catalog/BrandCatalogLanding';
import { CommunityMediaSection } from './components/catalog/CommunityMediaSection';
import { DailyDealsCarousel } from './components/catalog/DailyDealsCarousel';
import { FeaturedCategoryGrid } from './components/catalog/FeaturedCategoryGrid';
import { HeroShowcase } from './components/catalog/HeroShowcase';
import { MemberPrivilegeBanner } from './components/catalog/MemberPrivilegeBanner';
import { MobileCategoryDrawer } from './components/catalog/MobileCategoryDrawer';
import { ProductDetailModal } from './components/catalog/ProductDetailModal';
import { ProductShowcaseSections } from './components/catalog/ProductShowcaseSections';
import { ProductImage } from './components/common/ProductImage';
import { CompareDrawer } from './components/compare/CompareDrawer';
import { CompareSelectionBar } from './components/compare/CompareSelectionBar';
import { FavoritesDrawer } from './components/favorites/FavoritesDrawer';
import { Footer } from './components/layout/Footer';
import { BreadcrumbItem, Breadcrumbs } from './components/layout/Breadcrumbs';
import { FloatingSupportActions } from './components/layout/FloatingSupportActions';
import { Header } from './components/layout/Header';
import { MobileQuickActions, MobileTab } from './components/layout/MobileQuickActions';
import { WarrantyLookupModal } from './components/warranty/WarrantyLookupModal';
import { PromoPopupModal } from './components/promotions/PromoPopupModal';
import { PromotionsPage } from './components/promotions/PromotionsPage';
import { NewsListingPage } from './components/catalog/NewsListingPage';
import { OrderDetailPage } from './components/orders/OrderDetailPage';
import { OrderLookupPage } from './components/orders/OrderLookupPage';
import { FEATURED_8_BRANDS } from './data/categories';
import { useLiveCatalog } from './data/liveCatalog';
import { FEATURED_CATEGORIES_16, FEATURED_NEWS, KNOWLEDGE_GUIDES } from './data/storeShowcase';
import { ActiveSeoArticle, useStorefrontSeo } from './hooks/useStorefrontSeo';
import { useStoreState } from './hooks/useStoreState';
import { FeaturedCategoryItem, FilterState, NewsArticleItem, OrderRecord, Product } from './types/store';
import {
  buildMergedFeaturedCategories,
  findMergedCategoryBySegment,
  getCategoryProducts,
  hasBrandMembership,
  hasCategoryMembership,
  inferCategoryVisualKind,
  resolveCategorySubCategorySlug,
} from './utils/categoryHierarchy';
import { formatVND, normalizeVietnameseText } from './utils/formatters';
import {
  getArticleUrl,
  getBrandUrl,
  getCategoryChildUrl,
  getFeaturedCategoryUrl,
  getProductUrl,
  toSeoSlug,
} from './utils/seoUrls';
import { smoothScrollToElement } from './utils/scroll';

/**
 * [FE-01-S01] Purpose: Converts values using the to path slug mapping.
 * Related: Header, Breadcrumbs, catalog components, useStoreState, category and product data.
 * File: src/App.tsx.
 */
function toPathSlug(value: string): string {
  return normalizeVietnameseText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * [FE-01-S02] Purpose: Implements the app behavior.
 * Related: Header, Breadcrumbs, catalog components, useStoreState, category and product data.
 * File: src/App.tsx.
 */
export default function App() {
  const {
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
    applyQuickFilter,
  } = useStoreState();

  const {
    products: liveProducts,
    categories: liveCategories,
    brands: liveBrands,
    articles: liveArticles,
    settings: liveSettings,
    loaded: liveCatalogLoaded,
  } = useLiveCatalog();

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeFeaturedCategory, setActiveFeaturedCategory] =
    useState<FeaturedCategoryItem | null>(null);
  const [newsArchiveOpen, setNewsArchiveOpen] = useState(false);
  const [promotionsPageOpen, setPromotionsPageOpen] = useState(false);
  const [accountPageOpen, setAccountPageOpen] = useState(false);
  const [orderLookupOpen, setOrderLookupOpen] = useState(false);
  const [activeOrderCode, setActiveOrderCode] = useState<string | null>(null);
  const [verifiedOrderCode, setVerifiedOrderCode] = useState<string | null>(null);
  const [orderLookupPhone, setOrderLookupPhone] = useState('');
  const [activeBrandPage, setActiveBrandPage] = useState<string | null>(null);
  const [activeBrandCategory, setActiveBrandCategory] = useState<string | null>(null);
  const [activeArticle, setActiveArticle] = useState<
    | (ActiveSeoArticle & {
        content: string[];
        relatedProductId?: string;
        relatedProductIds?: string[];
      })
    | null
  >(null);
  const [explorerInitialFilters, setExplorerInitialFilters] = useState<
    Partial<FilterState> | undefined
  >(undefined);
  const [cartOpen, setCartOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [warrantyOpen, setWarrantyOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [promoPopupOpen, setPromoPopupOpen] = useState(false);
  const [mobileCategoryOpen, setMobileCategoryOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [extraViewsById, setExtraViewsById] = useState<Record<string, number>>({});
  const [suppressCategoryHover, setSuppressCategoryHover] = useState(false);
  const productReturnPathRef = useRef<string | null>(null);
  const lastRoutePathRef = useRef(window.location.pathname);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const liveProductsRef = useRef(liveProducts);
  liveProductsRef.current = liveProducts;
  const liveCategoriesRef = useRef(liveCategories);
  liveCategoriesRef.current = liveCategories;
  const liveBrandsRef = useRef(liveBrands);
  liveBrandsRef.current = liveBrands;
  const liveArticlesRef = useRef(liveArticles);
  liveArticlesRef.current = liveArticles;
  const liveCatalogLoadedRef = useRef(liveCatalogLoaded);
  liveCatalogLoadedRef.current = liveCatalogLoaded;

  const mergedNewsArticles: NewsArticleItem[] = React.useMemo(() => {
    if (!liveCatalogLoaded) return FEATURED_NEWS;
    return [...liveArticles]
      .filter((a) => a.category === 'news')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((a) => ({
        id: a.id,
        title: a.title,
        category: a.tag || 'Tin tức',
        publishedAt: a.publishedAt,
        summary: a.summary,
        content: a.content,
        imageUrl: a.thumbnailUrl,
        visualKind: inferCategoryVisualKind(a.slug, a.title),
        accentColor: '#DC2626',
        relatedProductId: a.relatedProductId,
        relatedProductIds: a.relatedProductIds,
      }));
  }, [liveArticles, liveCatalogLoaded]);

  const selectedOrder =
    activeOrderCode && verifiedOrderCode === activeOrderCode
      ? orders.find((order) => order.orderCode === activeOrderCode) ?? null
      : null;
  const activeArticleIsNews = activeArticle
    ? mergedNewsArticles.some((news) => toSeoSlug(news.title) === activeArticle.slug) ||
      liveArticles.some(
        (a) =>
          a.category === 'news' &&
          (toSeoSlug(a.slug) === activeArticle.slug || toSeoSlug(a.title) === activeArticle.slug)
      ) ||
      FEATURED_NEWS.some((news) => toSeoSlug(news.title) === activeArticle.slug)
    : false;

  useStorefrontSeo({
    selectedProduct,
    activeBrandPage,
    activeBrandCategory,
    activeFeaturedCategory,
    explorerInitialFilters,
    activeArticle,
    promotionsPageOpen,
    accountPageOpen: accountPageOpen && Boolean(currentUser),
  });

  const updatePath = (path: string, replace = false) => {
    if (`${window.location.pathname}${window.location.search}` === path) {
      lastRoutePathRef.current = window.location.pathname;
      return;
    }
    if (replace) {
      window.history.replaceState(null, '', path);
    } else {
      window.history.pushState(null, '', path);
    }
    lastRoutePathRef.current = path.split('?')[0];
  };

  const categoryPath = (
    category: FeaturedCategoryItem,
    initialFilters?: Partial<FilterState>
  ) => {
    if (initialFilters?.subCategory) {
      const categorySlug = category.slug ?? category.categoryId ?? category.id;
      return `/${toPathSlug(categorySlug)}/${toPathSlug(initialFilters.subCategory)}`;
    }
    if (initialFilters?.searchQuery && category.id === 'tat-ca-ket-qua') {
      return `/?q=${encodeURIComponent(initialFilters.searchQuery)}`;
    }
    return getFeaturedCategoryUrl(category);
  };

  const handleOpenProduct = (product: Product) => {
    productReturnPathRef.current = `${window.location.pathname}${window.location.search}`;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    updatePath(getProductUrl(product));
    setExtraViewsById((prev) => ({
      ...prev,
      [product.id]: (prev[product.id] ?? 0) + 1,
    }));
    setSelectedProduct(product);
    setActiveArticle(null);
    setNewsArchiveOpen(false);
    setPromotionsPageOpen(false);
    setAccountPageOpen(false);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    window.requestAnimationFrame(() => {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    });
  };

  const handleCloseProduct = () => {
    const returnPath = productReturnPathRef.current;
    productReturnPathRef.current = null;
    if (returnPath && returnPath !== window.location.pathname) {
      window.history.back();
      return;
    }
    setSelectedProduct(null);
    const product = selectedProduct;
    if (product) {
      const category = findMergedCategoryBySegment(
        product.categoryId,
        liveCategories,
        liveCatalogLoaded
      );
      if (category) {
        const categoryItem: FeaturedCategoryItem = {
          id: category.id,
          slug: category.slug,
          name: category.name,
          tagline: category.description,
          visualKind: category.visualKind,
          accentColor: '#DC2626',
          categoryId: category.id,
        };
        const parentFilters = { categoryId: category.id, subCategory: product.subCategory };
        updatePath(categoryPath(categoryItem, parentFilters), true);
        setActiveFeaturedCategory(categoryItem);
        setExplorerInitialFilters(parentFilters);
      } else {
        updatePath('/', true);
      }
    }
  };

  const handleGoHome = () => {
    productReturnPathRef.current = null;
    setMobileCategoryOpen(false);
    setSuppressCategoryHover(true);
    applyQuickFilter({ categoryId: 'all', subCategory: '', brand: 'all', searchQuery: '' });
    updatePath('/');
    setSelectedProduct(null);
    setActiveArticle(null);
    setActiveBrandPage(null);
    setActiveBrandCategory(null);
    setActiveFeaturedCategory(null);
    setNewsArchiveOpen(false);
    setPromotionsPageOpen(false);
    setAccountPageOpen(false);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    setVerifiedOrderCode(null);
    setExplorerInitialFilters(undefined);
    setCartOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAccountPage = () => {
    setMobileCategoryOpen(false);
    if (!currentUser) {
      setAccountOpen(true);
      return;
    }
    productReturnPathRef.current = null;
    updatePath('/tai-khoan');
    setCartOpen(false);
    setSelectedProduct(null);
    setActiveArticle(null);
    setActiveBrandPage(null);
    setActiveBrandCategory(null);
    setActiveFeaturedCategory(null);
    setExplorerInitialFilters(undefined);
    setNewsArchiveOpen(false);
    setPromotionsPageOpen(false);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    setWarrantyOpen(false);
    setAccountPageOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPromotionsPage = () => {
    setMobileCategoryOpen(false);
    productReturnPathRef.current = null;
    updatePath('/uu-dai-noi-bat');
    setCartOpen(false);
    setSelectedProduct(null);
    setActiveArticle(null);
    setActiveBrandPage(null);
    setActiveBrandCategory(null);
    setActiveFeaturedCategory(null);
    setExplorerInitialFilters(undefined);
    setNewsArchiveOpen(false);
    setAccountPageOpen(false);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    setPromotionsPageOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenNewsArchive = () => {
    productReturnPathRef.current = null;
    updatePath('/tin-tuc');
    setCartOpen(false);
    setSelectedProduct(null);
    setActiveArticle(null);
    setActiveBrandPage(null);
    setActiveBrandCategory(null);
    setActiveFeaturedCategory(null);
    setExplorerInitialFilters(undefined);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    setPromotionsPageOpen(false);
    setAccountPageOpen(false);
    setNewsArchiveOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectNews = (news: NewsArticleItem) => {
    const slug = toSeoSlug(news.title);
    productReturnPathRef.current = null;
    updatePath(getArticleUrl(slug));
    setSelectedProduct(null);
    setActiveBrandPage(null);
    setActiveBrandCategory(null);
    setActiveFeaturedCategory(null);
    setExplorerInitialFilters(undefined);
    setNewsArchiveOpen(false);
    setPromotionsPageOpen(false);
    setAccountPageOpen(false);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    setActiveArticle({
      title: news.title,
      slug,
      categoryLabel: news.category,
      publishedAt: news.publishedAt,
      summary: news.summary,
      content: news.content,
      imageUrl: news.imageUrl,
      relatedProductId: news.relatedProductId,
      relatedProductIds: news.relatedProductIds,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenOrderLookup = () => {
    productReturnPathRef.current = null;
    updatePath('/tra-cuu-don-hang');
    setCartOpen(false);
    setSelectedProduct(null);
    setActiveArticle(null);
    setActiveBrandPage(null);
    setActiveBrandCategory(null);
    setActiveFeaturedCategory(null);
    setExplorerInitialFilters(undefined);
    setNewsArchiveOpen(false);
    setPromotionsPageOpen(false);
    setAccountPageOpen(false);
    setOrderLookupOpen(true);
    setActiveOrderCode(null);
    setVerifiedOrderCode(null);
    setOrderLookupPhone('');
    setWarrantyOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectOrder = (order: OrderRecord) => {
    setVerifiedOrderCode(order.orderCode);
    setActiveOrderCode(order.orderCode);
    setAccountPageOpen(false);
    setOrderLookupOpen(true);
    updatePath(`/tra-cuu-don-hang/${encodeURIComponent(order.orderCode)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenFeaturedCategory = (
    category: FeaturedCategoryItem,
    initialFilterOverrides?: Partial<FilterState>
  ) => {
    productReturnPathRef.current = null;
    setNewsArchiveOpen(false);
    setPromotionsPageOpen(false);
    setAccountPageOpen(false);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    setActiveBrandPage(null);
    setActiveBrandCategory(null);
    setActiveArticle(null);
    updatePath(categoryPath(category, initialFilterOverrides));
    setSelectedProduct(null);
    setExplorerInitialFilters(initialFilterOverrides);
    setActiveFeaturedCategory(category);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSubCategory = (subCategory: string) => {
    if (activeBrandPage && activeBrandPage !== 'all') {
      handleOpenBrandPage(activeBrandPage, subCategory);
      return;
    }
    if (!activeFeaturedCategory) return;
    updatePath(getCategoryChildUrl(activeFeaturedCategory, subCategory));
    setExplorerInitialFilters({
      categoryId: activeFeaturedCategory.categoryId ?? activeFeaturedCategory.id,
      subCategory,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBrandPage = (brand: string, brandSubCategory?: string) => {
    productReturnPathRef.current = null;
    setNewsArchiveOpen(false);
    setPromotionsPageOpen(false);
    setAccountPageOpen(false);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    setSelectedProduct(null);
    setActiveArticle(null);

    if (brand === 'all') {
      updatePath('/mua-sam-theo-thuong-hieu');
      setActiveBrandPage('all');
      setActiveBrandCategory(null);
      setActiveFeaturedCategory(null);
      setExplorerInitialFilters(undefined);
      setFilters((prev) => ({ ...prev, brand: 'all', subCategory: '' }));
    } else {
      const targetBrandSlug = toPathSlug(brand);
      const brandPool = [
        ...liveBrands.map((b) => b.name),
        ...liveProducts.flatMap((p) => [p.brand, ...(p.brands ?? [])]),
        ...FEATURED_8_BRANDS,
      ].filter(Boolean);
      const canonicalBrand = brandPool.find((name) => toPathSlug(name) === targetBrandSlug);
      if (!canonicalBrand) {
        updatePath('/', true);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(null);
        setExplorerInitialFilters(undefined);
        return;
      }

      const canonicalSubCategory = brandSubCategory
        ? (() => {
            const targetSubSlug = toPathSlug(brandSubCategory);
            const matchedProd = liveProducts.find(
              (product) =>
                hasBrandMembership(product, canonicalBrand) &&
                (toPathSlug(product.subCategory) === targetSubSlug ||
                  (product.subCategories ?? []).some((s) => toPathSlug(s) === targetSubSlug))
            );
            if (!matchedProd) return undefined;
            return (
              (matchedProd.subCategories ?? []).find((s) => toPathSlug(s) === targetSubSlug) ??
              matchedProd.subCategory
            );
          })()
        : undefined;

      if (canonicalSubCategory) {
        updatePath(getBrandUrl(canonicalBrand, canonicalSubCategory));
        setActiveBrandPage(canonicalBrand);
        setActiveBrandCategory(canonicalSubCategory);
        setActiveFeaturedCategory({
          ...SPECIAL_SHOWCASE_CATEGORIES['tat-ca-ket-qua'],
          name: `Thương hiệu ${canonicalBrand}`,
          tagline: `Sản phẩm ${canonicalSubCategory} chính hãng ${canonicalBrand} tại GPA Tools`,
        });
        setExplorerInitialFilters({ brand: canonicalBrand, subCategory: canonicalSubCategory });
        setFilters((prev) => ({ ...prev, brand: canonicalBrand, subCategory: canonicalSubCategory }));
      } else {
        updatePath(getBrandUrl(canonicalBrand));
        setActiveBrandPage(canonicalBrand);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(null);
        setExplorerInitialFilters(undefined);
        setFilters((prev) => ({ ...prev, brand: canonicalBrand, subCategory: '' }));
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const showCurrentRoute = () => {
      const currentPath = window.location.pathname;
      const querySearch = new URLSearchParams(window.location.search).get('q')?.trim() || '';
      const previousPath = lastRoutePathRef.current;
      lastRoutePathRef.current = currentPath;
      const segments = currentPath.split('/').filter(Boolean);
      const firstSegment = segments[0] ?? '';
      if (firstSegment !== 'tin-tuc') {
        setNewsArchiveOpen(false);
      }
      if (
        firstSegment !== 'uu-dai-noi-bat' &&
        firstSegment !== 'khuyen-mai' &&
        firstSegment !== 'promotions'
      ) {
        setPromotionsPageOpen(false);
      }
      if (firstSegment !== 'tra-cuu-don-hang') {
        setOrderLookupOpen(false);
        setActiveOrderCode(null);
      }
      if (firstSegment !== 'tai-khoan') {
        setAccountPageOpen(false);
      }

      if (firstSegment !== 'mua-sam-theo-thuong-hieu' && firstSegment !== 'brands') {
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
      }

      if (firstSegment === 'tai-khoan') {
        if (!currentUserRef.current) {
          updatePath('/', true);
          setAccountPageOpen(false);
          setAccountOpen(true);
          return;
        }
        productReturnPathRef.current = null;
        setCartOpen(false);
        setSelectedProduct(null);
        setActiveArticle(null);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(null);
        setExplorerInitialFilters(undefined);
        setOrderLookupOpen(false);
        setNewsArchiveOpen(false);
        setPromotionsPageOpen(false);
        setAccountPageOpen(true);
        return;
      }

      if (
        firstSegment === 'uu-dai-noi-bat' ||
        firstSegment === 'khuyen-mai' ||
        firstSegment === 'promotions'
      ) {
        productReturnPathRef.current = null;
        setCartOpen(false);
        setSelectedProduct(null);
        setActiveArticle(null);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(null);
        setExplorerInitialFilters(undefined);
        setOrderLookupOpen(false);
        setNewsArchiveOpen(false);
        setPromotionsPageOpen(true);
        return;
      }

      if (firstSegment === 'tin-tuc') {
        productReturnPathRef.current = null;
        setCartOpen(false);
        setSelectedProduct(null);
        setActiveArticle(null);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(null);
        setExplorerInitialFilters(undefined);
        setOrderLookupOpen(false);
        setPromotionsPageOpen(false);
        setNewsArchiveOpen(true);
        return;
      }

      if (firstSegment === 'tra-cuu-don-hang') {
        productReturnPathRef.current = null;
        setCartOpen(false);
        setSelectedProduct(null);
        setActiveArticle(null);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(null);
        setExplorerInitialFilters(undefined);
        setNewsArchiveOpen(false);
        setOrderLookupOpen(true);
        setActiveOrderCode(segments[1] ?? null);
        return;
      }

      if (!firstSegment) {
        if (querySearch) {
          productReturnPathRef.current = null;
          setSelectedProduct(null);
          setActiveArticle(null);
          setActiveBrandPage(null);
          setActiveBrandCategory(null);
          setFilters((prev) => ({ ...prev, searchQuery: querySearch }));
          setActiveFeaturedCategory({
            ...SPECIAL_SHOWCASE_CATEGORIES['tat-ca-ket-qua'],
            name: `Kết quả tìm kiếm cho “${querySearch}”`,
          });
          setExplorerInitialFilters({ searchQuery: querySearch });
          return;
        }

        if (previousPath !== '/') {
          setSuppressCategoryHover(true);
          applyQuickFilter({ categoryId: 'all', subCategory: '', brand: 'all' });
        }
        productReturnPathRef.current = null;
        setSelectedProduct(null);
        setActiveArticle(null);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(null);
        setExplorerInitialFilters(undefined);
        return;
      }

      if (firstSegment === 'bai-viet' && segments[1]) {
        const slug = toSeoSlug(segments[1]);
        const matchedLive = liveArticlesRef.current.find(
          (a) => toSeoSlug(a.slug) === slug || toSeoSlug(a.title) === slug
        );
        if (matchedLive) {
          productReturnPathRef.current = null;
          setSelectedProduct(null);
          setActiveBrandPage(null);
          setActiveBrandCategory(null);
          setActiveFeaturedCategory(null);
          setExplorerInitialFilters(undefined);
          setActiveArticle({
            title: matchedLive.title,
            slug,
            categoryLabel:
              matchedLive.category === 'guide'
                ? `${matchedLive.tag || 'Hướng dẫn'} · ${matchedLive.readTime || '3 phút đọc'}`
                : matchedLive.tag || 'Tin tức',
            publishedAt: matchedLive.category === 'news' ? matchedLive.publishedAt : undefined,
            summary: matchedLive.summary,
            content: matchedLive.content,
            imageUrl: matchedLive.thumbnailUrl,
            relatedProductId: matchedLive.relatedProductId,
            relatedProductIds: matchedLive.relatedProductIds,
          });
          return;
        }
        const matchedGuide = KNOWLEDGE_GUIDES.find((g) => toSeoSlug(g.title) === slug);
        const matchedNews = FEATURED_NEWS.find((n) => toSeoSlug(n.title) === slug);
        if (matchedGuide) {
          productReturnPathRef.current = null;
          setSelectedProduct(null);
          setActiveBrandPage(null);
          setActiveBrandCategory(null);
          setActiveFeaturedCategory(null);
          setExplorerInitialFilters(undefined);
          setActiveArticle({
            title: matchedGuide.title,
            slug,
            categoryLabel: `${matchedGuide.tag} · ${matchedGuide.readTime}`,
            summary: matchedGuide.summary,
            content: matchedGuide.bulletPoints,
          });
          return;
        }
        if (matchedNews) {
          productReturnPathRef.current = null;
          setSelectedProduct(null);
          setActiveBrandPage(null);
          setActiveBrandCategory(null);
          setActiveFeaturedCategory(null);
          setExplorerInitialFilters(undefined);
          setActiveArticle({
            title: matchedNews.title,
            slug,
            categoryLabel: matchedNews.category,
            publishedAt: matchedNews.publishedAt,
            summary: matchedNews.summary,
            content: matchedNews.content,
            imageUrl: matchedNews.imageUrl,
            relatedProductId: matchedNews.relatedProductId,
          });
          return;
        }
      }

      if (firstSegment === 'mua-sam-theo-thuong-hieu' || firstSegment === 'brands') {
        if (segments.length === 1) {
          productReturnPathRef.current = null;
          setSelectedProduct(null);
          setActiveBrandPage('all');
          setActiveBrandCategory(null);
          setActiveFeaturedCategory(null);
          setExplorerInitialFilters(undefined);
          setFilters((prev) => ({ ...prev, brand: 'all', subCategory: '' }));
          return;
        }

        const targetBrandSlug = toPathSlug(segments[1]);
        const brandPool = [
          ...liveBrandsRef.current.map((b) => b.name),
          ...liveProductsRef.current.flatMap((item) => [item.brand, ...(item.brands ?? [])]),
          ...FEATURED_8_BRANDS,
        ].filter(Boolean);
        const brand = brandPool.find((name) => toPathSlug(name) === targetBrandSlug);
        if (segments.length === 2 && brand) {
          productReturnPathRef.current = null;
          setSelectedProduct(null);
          setActiveBrandPage(brand);
          setActiveBrandCategory(null);
          setActiveFeaturedCategory(null);
          setExplorerInitialFilters(undefined);
          setFilters((prev) => ({ ...prev, brand, subCategory: '' }));
          return;
        }

        if (segments.length === 3 && brand) {
          const targetSubSlug = toPathSlug(segments[2]);
          const matchedSubProd = liveProductsRef.current.find(
            (item) =>
              hasBrandMembership(item, brand) &&
              (toPathSlug(item.subCategory) === targetSubSlug ||
                (item.subCategories ?? []).some((s) => toPathSlug(s) === targetSubSlug))
          );
          const brandSubCategory = matchedSubProd
            ? (matchedSubProd.subCategories ?? []).find((s) => toPathSlug(s) === targetSubSlug) ??
              matchedSubProd.subCategory
            : undefined;
          if (brandSubCategory) {
            productReturnPathRef.current = null;
            setSelectedProduct(null);
            setActiveBrandPage(brand);
            setActiveBrandCategory(brandSubCategory);
            setActiveFeaturedCategory({
              ...SPECIAL_SHOWCASE_CATEGORIES['tat-ca-ket-qua'],
              name: `Thương hiệu ${brand}`,
              tagline: `Sản phẩm ${brandSubCategory} chính hãng ${brand} tại GPA Tools`,
            });
            setExplorerInitialFilters({ brand, subCategory: brandSubCategory });
            setFilters((prev) => ({ ...prev, brand, subCategory: brandSubCategory }));
            return;
          }
          updatePath(
            firstSegment === 'brands' ? `/brands/${toPathSlug(brand)}` : getBrandUrl(brand),
            true
          );
          productReturnPathRef.current = null;
          setSelectedProduct(null);
          setActiveBrandPage(brand);
          setActiveBrandCategory(null);
          setActiveFeaturedCategory(null);
          setExplorerInitialFilters(undefined);
          return;
        }

        updatePath('/', true);
        setSelectedProduct(null);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(null);
        setExplorerInitialFilters(undefined);
        return;
      }

      const lastSegment = segments[segments.length - 1];
      const product = liveProductsRef.current.find(
        (item) => toPathSlug(item.slug) === lastSegment
      );
      if (product) {
        productReturnPathRef.current = null;
        setSelectedProduct(product);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(null);
        setExplorerInitialFilters(undefined);
        return;
      }

      const mergedFeaturedList = buildMergedFeaturedCategories(
        liveCategoriesRef.current,
        liveCatalogLoadedRef.current
      );
      const category = findMergedCategoryBySegment(
        firstSegment,
        liveCategoriesRef.current,
        liveCatalogLoadedRef.current
      );
      if (category) {
        const matchedFeaturedRoute =
          segments.length >= 2
            ? [...mergedFeaturedList, ...FEATURED_CATEGORIES_16].find(
                (item) =>
                  (item.categoryId ?? item.id) === category.id &&
                  toPathSlug(item.routeSegment ?? item.id) === toPathSlug(segments[1])
              )
            : undefined;
        const routedFeaturedCategory =
          matchedFeaturedRoute &&
          (matchedFeaturedRoute.routeSegment !== undefined || segments.length >= 3)
            ? matchedFeaturedRoute
            : undefined;
        if (routedFeaturedCategory) {
          const routedSubCategory = segments[2]
            ? getCategoryProducts(
                routedFeaturedCategory,
                liveProductsRef.current,
                liveCategoriesRef.current
              ).find(
                (item) => toPathSlug(item.subCategory) === toPathSlug(segments[2])
              )?.subCategory ??
              resolveCategorySubCategorySlug(
                routedFeaturedCategory.categoryId ?? routedFeaturedCategory.id,
                segments[2],
                liveProductsRef.current,
                liveCategoriesRef.current
              )
            : undefined;
          productReturnPathRef.current = null;
          setSelectedProduct(null);
          setActiveBrandPage(null);
          setActiveFeaturedCategory(routedFeaturedCategory);
          setExplorerInitialFilters(
            routedSubCategory
              ? { categoryId: category.id, subCategory: routedSubCategory }
              : undefined
          );
          return;
        }

        const subCategory = segments[1]
          ? liveProductsRef.current.find(
              (item) =>
                hasCategoryMembership(item, category.id, liveCategoriesRef.current) &&
                (toPathSlug(item.subCategory) === segments[1] ||
                  (item.subCategories ?? []).some((s) => toPathSlug(s) === segments[1]))
            )?.subCategory ??
            resolveCategorySubCategorySlug(
              category.id,
              segments[1],
              liveProductsRef.current,
              liveCategoriesRef.current
            )
          : undefined;
        const categoryItem: FeaturedCategoryItem = {
          id: category.id,
          slug: category.slug,
          name: category.name,
          tagline: category.description,
          visualKind: category.visualKind,
          accentColor: '#DC2626',
          categoryId: category.id,
        };
        productReturnPathRef.current = null;
        setSelectedProduct(null);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(categoryItem);
        setExplorerInitialFilters(
          subCategory ? { categoryId: category.id, subCategory } : undefined
        );
        return;
      }

      const featuredCategory =
        mergedFeaturedList.find(
          (item) => item.id === firstSegment || toPathSlug(item.slug ?? item.id) === toPathSlug(firstSegment)
        ) ??
        FEATURED_CATEGORIES_16.find((item) => item.id === firstSegment) ??
        SPECIAL_SHOWCASE_CATEGORIES[firstSegment];
      if (featuredCategory) {
        productReturnPathRef.current = null;
        setSelectedProduct(null);
        setActiveBrandPage(null);
        setActiveBrandCategory(null);
        setActiveFeaturedCategory(featuredCategory);
        setExplorerInitialFilters(undefined);
        return;
      }

      updatePath('/', true);
      setSelectedProduct(null);
      setActiveBrandPage(null);
      setActiveFeaturedCategory(null);
      setExplorerInitialFilters(undefined);
    };

    showCurrentRoute();
    window.addEventListener('popstate', showCurrentRoute);
    return () => window.removeEventListener('popstate', showCurrentRoute);
  }, [liveCatalogLoaded]);

  const handleExploreGroupById = (
    featuredGroupId: string,
    initialFilterOverrides?: Partial<FilterState>
  ) => {
    const special = SPECIAL_SHOWCASE_CATEGORIES[featuredGroupId];
    if (special) {
      handleOpenFeaturedCategory(special, initialFilterOverrides);
      return;
    }
    const mergedFeatured = buildMergedFeaturedCategories(liveCategories, liveCatalogLoaded);
    const featured =
      mergedFeatured.find((c) => c.id === featuredGroupId || c.slug === featuredGroupId) ??
      FEATURED_CATEGORIES_16.find((c) => c.id === featuredGroupId);
    if (featured) {
      handleOpenFeaturedCategory(featured, initialFilterOverrides);
      return;
    }
    const storeCat = findMergedCategoryBySegment(
      featuredGroupId,
      liveCategories,
      liveCatalogLoaded
    );
    if (storeCat) {
      handleOpenFeaturedCategory(
        {
          id: storeCat.id,
          slug: storeCat.slug,
          name: storeCat.name,
          tagline: storeCat.description,
          visualKind: storeCat.visualKind,
          accentColor: '#DC2626',
          categoryId: storeCat.id,
        },
        initialFilterOverrides
      );
      return;
    }

    // Nếu người dùng chọn danh mục con (Cấp 2/3) từ thanh tìm kiếm, mở danh mục gốc kèm bộ lọc danh mục con tương ứng
    const subNode = liveCategories.find(
      (c) => c.level >= 2 && (c.id === featuredGroupId || c.slug === featuredGroupId)
    );
    if (subNode) {
      const byId = new Map(liveCategories.map((c) => [c.id, c]));
      let curr = subNode;
      while (curr.parentId && byId.get(curr.parentId)) {
        const parent = byId.get(curr.parentId)!;
        curr = parent;
        if (curr.level === 1) break;
      }
      const rootCat = findMergedCategoryBySegment(curr.id, liveCategories, liveCatalogLoaded);
      if (rootCat) {
        handleOpenFeaturedCategory(
          {
            id: rootCat.id,
            slug: rootCat.slug,
            name: rootCat.name,
            tagline: rootCat.description,
            visualKind: rootCat.visualKind,
            accentColor: '#DC2626',
            categoryId: rootCat.id,
          },
          { ...initialFilterOverrides, categoryId: rootCat.id, subCategory: subNode.name }
        );
        return;
      }
    }

    handleOpenFeaturedCategory(mergedFeatured[0] ?? FEATURED_CATEGORIES_16[0], initialFilterOverrides);
  };

  const scrollToCatalog = (targetCategoryId?: string) => {
    if (targetCategoryId && targetCategoryId !== 'all') {
      handleExploreGroupById(targetCategoryId);
      return;
    }
    productReturnPathRef.current = null;
    setNewsArchiveOpen(false);
    setPromotionsPageOpen(false);
    setAccountPageOpen(false);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    setSuppressCategoryHover(true);
    applyQuickFilter({ categoryId: 'all', subCategory: '', brand: 'all' });
    updatePath('/');
    setSelectedProduct(null);
    setActiveBrandPage(null);
    setActiveBrandCategory(null);
    setActiveFeaturedCategory(null);
    window.setTimeout(() => {
      smoothScrollToElement('danh-muc');
    }, 40);
  };

  const handleNavigateSection = (sectionId: string) => {
    if (sectionId === 'danh-muc' && window.innerWidth < 768) {
      setCartOpen(false);
      setMobileCategoryOpen(true);
      return;
    }
    setMobileCategoryOpen(false);
    productReturnPathRef.current = null;
    setNewsArchiveOpen(false);
    setPromotionsPageOpen(false);
    setAccountPageOpen(false);
    setOrderLookupOpen(false);
    setActiveOrderCode(null);
    setSuppressCategoryHover(true);
    applyQuickFilter({ categoryId: 'all', subCategory: '', brand: 'all' });
    updatePath('/');
    setSelectedProduct(null);
    setActiveBrandPage(null);
    setActiveBrandCategory(null);
    setActiveFeaturedCategory(null);
    window.setTimeout(() => {
      if (sectionId === 'danh-muc') {
        smoothScrollToElement('danh-muc');
        return;
      }
      if (sectionId === 'thuong-hieu') {
        smoothScrollToElement('thuong-hieu');
        return;
      }
      if (sectionId === 'showrooms') {
        smoothScrollToElement('showrooms');
        return;
      }
      if (sectionId === 'san-pham') {
        smoothScrollToElement('danh-muc');
      }
    }, 40);
  };

  const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Trang chủ', href: '/' }];
  if (accountPageOpen && currentUser) {
    breadcrumbItems.push({ label: 'Tài khoản' });
  } else if (promotionsPageOpen) {
    breadcrumbItems.push({ label: 'Ưu đãi nổi bật & Khuyến mãi' });
  } else if (newsArchiveOpen) {
    breadcrumbItems.push({ label: 'Tin tức' });
  } else if (orderLookupOpen) {
    breadcrumbItems.push({ label: 'Tra cứu đơn hàng', href: '/tra-cuu-don-hang' });
    if (selectedOrder) {
      breadcrumbItems.push({ label: 'Chi tiết đơn hàng' });
    }
  } else if (selectedProduct) {
    const liveCatsById = new Map(liveCategories.map((c) => [c.id, c]));
    const primaryCatId = selectedProduct.primaryCategoryId || selectedProduct.categoryId;
    const primaryChain: { label: string; href: string }[] = [];
    let currCat = liveCatsById.get(primaryCatId);
    const visitedCatIds = new Set<string>();
    while (currCat && !visitedCatIds.has(currCat.id)) {
      visitedCatIds.add(currCat.id);
      const rootId = selectedProduct.categoryId;
      primaryChain.unshift({
        label: currCat.name,
        href:
          currCat.level === 1
            ? `/${toPathSlug(currCat.slug || currCat.id)}`
            : `/${toPathSlug(rootId)}/${toPathSlug(currCat.name)}`,
      });
      currCat = currCat.parentId ? liveCatsById.get(currCat.parentId) : undefined;
    }

    if (primaryChain.length > 0) {
      breadcrumbItems.push(...primaryChain);
    } else {
      const category = findMergedCategoryBySegment(
        selectedProduct.categoryId,
        liveCategories,
        liveCatalogLoaded
      );
      if (category) {
        const categorySlugPath = `/${toPathSlug(category.slug ?? category.id)}`;
        breadcrumbItems.push({ label: category.name, href: categorySlugPath });
        breadcrumbItems.push({
          label: selectedProduct.subCategory,
          href: `${categorySlugPath}/${toPathSlug(selectedProduct.subCategory)}`,
        });
      }
    }
    breadcrumbItems.push({ label: selectedProduct.name });
  } else if (activeArticle) {
    if (activeArticleIsNews) {
      breadcrumbItems.push({ label: 'Tin tức', href: '/tin-tuc' });
    }
    breadcrumbItems.push({ label: activeArticle.title });
  } else if (activeBrandPage) {
    breadcrumbItems.push({
      label: 'Mua sắm theo thương hiệu',
      href: '/mua-sam-theo-thuong-hieu',
    });
    if (activeBrandPage === 'all') {
      breadcrumbItems.push({ label: 'Tất cả thương hiệu ủy quyền' });
    } else if (activeBrandCategory) {
      breadcrumbItems.push({
        label: activeBrandPage,
        href: getBrandUrl(activeBrandPage),
      });
      breadcrumbItems.push({ label: activeBrandCategory });
    } else {
      breadcrumbItems.push({ label: activeBrandPage });
    }
  } else if (activeFeaturedCategory) {
    const category = findMergedCategoryBySegment(
      activeFeaturedCategory.categoryId ?? activeFeaturedCategory.id,
      liveCategories,
      liveCatalogLoaded
    );
    if (category) {
      const hasFeaturedParent = activeFeaturedCategory.id !== category.id;
      breadcrumbItems.push({
        label: hasFeaturedParent ? activeFeaturedCategory.name : category.name,
        href: hasFeaturedParent
          ? getFeaturedCategoryUrl(activeFeaturedCategory)
          : `/${toPathSlug(category.slug ?? category.id)}`,
      });
      if (explorerInitialFilters?.subCategory) {
        breadcrumbItems.push({ label: explorerInitialFilters.subCategory });
      }
    } else {
      breadcrumbItems.push({ label: activeFeaturedCategory.name });
    }
  }

  const handleBreadcrumbNavigate = (path: string) => {
    if (window.location.pathname === path) return;
    window.history.pushState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div id="top" className="min-h-screen overflow-x-clip bg-[#FAFAFA] text-[#0A0A0A] flex flex-col pb-14 md:pb-0">
      {/* 1. Promo Banner + Dải tiện ích & Header tìm kiếm nâng cao + Tài khoản + Giỏ hàng */}
      <Header
        totalCartItems={totalCartItems}
        cartSubtotal={cartSubtotal}
        compareCount={compareIds.length}
        favoriteCount={favoriteIds.length}
        searchQuery={filters.searchQuery}
        currentUser={currentUser}
        onSearchChange={(q) => setFilters((prev) => ({ ...prev, searchQuery: q }))}
        onSearchSubmit={(q) => {
          const trimmed = q.trim();
          setFilters((prev) => ({ ...prev, searchQuery: trimmed }));
          handleOpenFeaturedCategory(
            {
              ...SPECIAL_SHOWCASE_CATEGORIES['tat-ca-ket-qua'],
              name: trimmed
                ? `Kết quả tìm kiếm cho “${trimmed}”`
                : 'Tất cả sản phẩm theo bộ lọc',
            },
            { searchQuery: trimmed }
          );
        }}
        onSelectProduct={handleOpenProduct}
        onSelectCategory={(categoryId) => {
          applyQuickFilter({ categoryId });
          handleExploreGroupById(categoryId);
        }}
        onSelectBrand={(brand) => {
          handleOpenBrandPage(brand);
        }}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrderLookup={handleOpenOrderLookup}
        onGoHome={handleGoHome}
        onOpenAccount={handleOpenAccountPage}
        onOpenCompare={() => setCompareOpen(true)}
        onOpenFavorites={() => setFavoritesOpen(true)}
        onOpenAdvisor={() => setAdvisorOpen(true)}
        onOpenWarranty={() => setWarrantyOpen(true)}
        onNavigateSection={handleNavigateSection}
        onQuickDeals={handleOpenPromotionsPage}
      />

      {breadcrumbItems.length > 1 && (
        <Breadcrumbs items={breadcrumbItems} onNavigate={handleBreadcrumbNavigate} />
      )}

      {cartOpen ? (
        <CartDrawer
          open={cartOpen}
          items={cartItems}
          subtotal={cartSubtotal}
          currentUser={currentUser}
          orders={orders}
          onClose={() => setCartOpen(false)}
          onAddToCart={addToCart}
          onSelectProduct={handleOpenProduct}
          onUpdateQuantity={updateCartQuantity}
          onRemoveItem={removeFromCart}
          onPlaceOrder={placeOrder}
          onRequestLogin={() => setAccountOpen(true)}
        />
      ) : selectedProduct ? (
        <ProductDetailModal
          key={selectedProduct.id}
          product={selectedProduct}
          onClose={handleCloseProduct}
          onSelectProduct={handleOpenProduct}
          onSelectBrand={handleOpenBrandPage}
          onSelectCategory={(catId, subName) =>
            handleExploreGroupById(catId, subName ? { subCategory: subName } : undefined)
          }
          onAddToCart={(product, variant, qty) => addToCart(product, variant, qty)}
          onBuyNow={(product, variant, qty) => {
            addToCart(product, variant, qty);
            setCartOpen(true);
          }}
        />
      ) : (
      <main className="min-w-0 w-full flex-1">
        {accountPageOpen && currentUser ? (
          <AccountPage
            currentUser={currentUser}
            orders={orders}
            favoriteProducts={favoriteProducts}
            onOpenLoginModal={() => setAccountOpen(true)}
            onUpdateProfile={(profile) => setCurrentUser(profile)}
            onLogout={() => {
              setCurrentUser(null);
              handleGoHome();
            }}
            onViewOrder={handleSelectOrder}
            onSelectProduct={handleOpenProduct}
            onAddToCart={(product) => addToCart(product, product.variants[0], 1)}
            onRemoveFavorite={toggleFavorite}
            onOpenPromotions={handleOpenPromotionsPage}
            onGoHome={handleGoHome}
          />
        ) : promotionsPageOpen ? (
          <PromotionsPage
            compareIds={compareIds}
            favoriteIds={favoriteIds}
            extraViewsById={extraViewsById}
            onSelectProduct={handleOpenProduct}
            onAddToCart={(product, variant, qty) => addToCart(product, variant, qty)}
            onBuyNow={(product, variant, qty) => {
              addToCart(product, variant, qty);
              setCartOpen(true);
            }}
            onToggleCompare={toggleCompare}
            onToggleFavorite={toggleFavorite}
            onSelectCategory={(catId) => handleExploreGroupById(catId)}
            onSelectBrand={handleOpenBrandPage}
          />
        ) : newsArchiveOpen ? (
          <NewsListingPage articles={mergedNewsArticles} onSelectNews={handleSelectNews} />
        ) : orderLookupOpen ? (
          selectedOrder ? (
            <OrderDetailPage order={selectedOrder} />
          ) : (
            <OrderLookupPage
              orders={orders}
              initialPhone={orderLookupPhone}
              verificationMessage={
                activeOrderCode
                  ? 'Để bảo vệ thông tin đơn hàng, vui lòng tra cứu bằng số điện thoại đã dùng khi đặt hàng.'
                  : undefined
              }
              onPhoneChange={setOrderLookupPhone}
              onSelectOrder={handleSelectOrder}
            />
          )
        ) : activeArticle ? (
          <article className="mx-auto max-w-[960px] px-3 py-4 sm:px-6 sm:py-8 lg:px-8">
            <div className="rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-8 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#F4F4F5] pb-3 sm:pb-4">
                <a
                  href={activeArticleIsNews ? '/tin-tuc' : '/'}
                  onClick={(e) => {
                    e.preventDefault();
                    if (activeArticleIsNews) {
                      handleOpenNewsArchive();
                    } else {
                      handleGoHome();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{activeArticleIsNews ? 'Quay lại tin tức' : 'Về trang chủ GPA Tools'}</span>
                </a>
                <span className="inline-flex items-center gap-1.5 rounded bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-bold text-[#DC2626] sm:text-xs">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {activeArticle.categoryLabel}
                    {activeArticle.publishedAt ? ` · ${activeArticle.publishedAt}` : ''}
                  </span>
                </span>
              </div>

              <h1 className="mt-4 text-xl font-bold leading-snug text-[#0A0A0A] sm:mt-5 sm:text-3xl">
                {activeArticle.title}
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-[#52525B] sm:mt-3 sm:text-base">
                {activeArticle.summary}
              </p>

              {activeArticle.imageUrl && (
                <div className="mt-4 aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] sm:mt-5">
                  <ProductImage
                    src={activeArticle.imageUrl}
                    alt={activeArticle.title}
                    visualKind={
                      (activeArticle.relatedProductId
                        ? liveProducts.find((p) => p.id === activeArticle.relatedProductId)?.visualKind
                        : undefined) ?? 'drill'
                    }
                    className="h-full w-full"
                  />
                </div>
              )}

              <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#27272A] sm:mt-6 sm:space-y-3 sm:text-[15px]">
                {activeArticle.content.map((para, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-[#F4F4F5] bg-[#FAFAFA] p-3 sm:p-3.5"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                    <p>{para}</p>
                  </div>
                ))}
              </div>

              {(() => {
                const targetIds = Array.from(
                  new Set([
                    ...(activeArticle.relatedProductIds ?? []),
                    ...(activeArticle.relatedProductId ? [activeArticle.relatedProductId] : []),
                  ])
                );
                const linkedProducts = targetIds
                  .map((pid) => liveProducts.find((p) => p.id === pid))
                  .filter((p): p is Product => Boolean(p));
                if (linkedProducts.length === 0) return null;
                return (
                  <div className="mt-5 space-y-2.5 sm:mt-6">
                    <div className="text-xs font-bold uppercase text-[#DC2626]">
                      Thiết bị liên quan trong bài viết ({linkedProducts.length})
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {linkedProducts.map((linked) => (
                        <div
                          key={linked.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-[#FEF2F2]/40 p-3.5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-white">
                              <ProductImage
                                src={linked.imageUrl}
                                alt={linked.name}
                                visualKind={linked.visualKind}
                                className="h-full w-full"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-bold text-[#0A0A0A]">
                                {linked.name}
                              </div>
                              <div className="mt-0.5 font-mono text-sm font-bold text-[#DC2626] tabular-nums">
                                {formatVND(linked.price)}
                              </div>
                            </div>
                          </div>
                          <a
                            href={getProductUrl(linked)}
                            onClick={(e) => {
                              e.preventDefault();
                              handleOpenProduct(linked);
                            }}
                            className="shrink-0 whitespace-nowrap rounded-lg bg-[#DC2626] px-3 py-2 text-xs font-bold text-white hover:bg-[#B91C1C]"
                          >
                            Xem máy →
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </article>
        ) : activeBrandPage && !activeBrandCategory ? (
          <BrandCatalogLanding
            brand={activeBrandPage === 'all' ? undefined : activeBrandPage}
            compareIds={compareIds}
            favoriteIds={favoriteIds}
            extraViewsById={extraViewsById}
            onSelectBrand={handleOpenBrandPage}
            onSelectBrandCategory={handleOpenBrandPage}
            onSelectProduct={handleOpenProduct}
            onAddToCart={(product, qty) => addToCart(product, product.variants[0], qty)}
            onBuyNow={(product, qty) => {
              addToCart(product, product.variants[0], qty);
              setCartOpen(true);
            }}
            onToggleCompare={toggleCompare}
            onToggleFavorite={toggleFavorite}
          />
        ) : activeFeaturedCategory ? (
          <>
            {activeBrandPage && activeBrandPage !== 'all' && (
              <BrandCatalogLanding
                brand={activeBrandPage}
                selectedCategory={activeBrandCategory}
                compareIds={compareIds}
                favoriteIds={favoriteIds}
                extraViewsById={extraViewsById}
                onSelectBrand={handleOpenBrandPage}
                onSelectBrandCategory={handleOpenBrandPage}
                onSelectProduct={handleOpenProduct}
                onAddToCart={(product, qty) => addToCart(product, product.variants[0], qty)}
                onBuyNow={(product, qty) => {
                  addToCart(product, product.variants[0], qty);
                  setCartOpen(true);
                }}
                onToggleCompare={toggleCompare}
                onToggleFavorite={toggleFavorite}
              />
            )}
            {/* Danh sách sản phẩm theo thương hiệu hoặc chuyên mục */}
            <CategoryExplorerPage
              key={`${activeBrandPage ?? ''}:${activeFeaturedCategory.id}:${explorerInitialFilters?.subCategory ?? ''}`}
              featuredCategory={activeFeaturedCategory}
              initialFilters={explorerInitialFilters}
              compareIds={compareIds}
              favoriteIds={favoriteIds}
              extraViewsById={extraViewsById}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              onOpenFavorites={() => setFavoritesOpen(true)}
              onSelectSubCategory={handleSelectSubCategory}
              onViewDetail={handleOpenProduct}
              onAddToCart={(product, variant, qty) => addToCart(product, variant, qty)}
              onBuyNow={(product, variant, qty) => {
                addToCart(product, variant, qty);
                setCartOpen(true);
              }}
              onToggleCompare={toggleCompare}
              onToggleFavorite={toggleFavorite}
            />
          </>
        ) : (
          <>
            {/* 2. Hero 2 cột + Dải 8 thương hiệu tự động chạy ngang */}
            <HeroShowcase
              activeCategoryId={filters.categoryId}
              activeBrand={filters.brand}
              suppressCategoryHover={suppressCategoryHover}
              onCategoryHoverSuppressionEnd={() => setSuppressCategoryHover(false)}
              onSelectBrand={handleOpenBrandPage}
              onSelectFilter={(partial) => {
                applyQuickFilter(partial);
                if (partial.brand !== undefined) {
                  handleOpenBrandPage(partial.brand);
                } else if (partial.categoryId && partial.categoryId !== 'all') {
                  handleExploreGroupById(partial.categoryId, partial);
                }
              }}
              onSelectProduct={handleOpenProduct}
              onOpenAdvisor={() => setAdvisorOpen(true)}
              onScrollToCatalog={(targetCat) => {
                if (!targetCat || targetCat === 'all') {
                  handleExploreGroupById('deal-hoi-hom-nay');
                } else {
                  scrollToCatalog(targetCat);
                }
              }}
            />

            {/* 3. Ảnh 2 (Trên): Deal hời mỗi ngày - Ưu đãi hot hôm nay */}
            <DailyDealsCarousel
              compareIds={compareIds}
              favoriteIds={favoriteIds}
              extraViewsById={extraViewsById}
              onSelectProduct={handleOpenProduct}
              onAddToCart={(product, qty) => addToCart(product, product.variants[0], qty)}
              onBuyNow={(product, qty) => {
                addToCart(product, product.variants[0], qty);
                setCartOpen(true);
              }}
              onToggleCompare={toggleCompare}
              onToggleFavorite={toggleFavorite}
              onViewAllDeals={() => handleExploreGroupById('deal-hoi-hom-nay')}
            />

            {/* Chức năng: Banner Đặc quyền thành viên (ảnh 2) đặt ngay trên mục Khám phá Danh mục nổi bật. */}
            {/* Liên quan: frontend/src/components/catalog/MemberPrivilegeBanner.tsx, FeaturedCategoryGrid, AccountModal (`setAccountOpen`) và nhóm deal. */}
            {/* Vị trí: frontend/src/App.tsx */}
            <MemberPrivilegeBanner
              onOpenAccount={handleOpenAccountPage}
              onViewDeals={() => handleExploreGroupById('deal-hoi-hom-nay')}
            />

            {/* 4. Ảnh 2 (Giữa): Khám phá Danh mục nổi bật (14 danh mục kèm thumbnails) */}
            <FeaturedCategoryGrid onSelectFeaturedCategory={handleOpenFeaturedCategory} />

            {/* Chức năng: Chuỗi khối sản phẩm nổi bật (banner máy khoan pin ảnh 1 nằm ngay trên mục Máy siết bulong). */}
            {/* Liên quan: frontend/src/components/catalog/ProductShowcaseSections.tsx. */}
            {/* Vị trí: frontend/src/App.tsx */}
            <ProductShowcaseSections
              compareIds={compareIds}
              favoriteIds={favoriteIds}
              extraViewsById={extraViewsById}
              onSelectProduct={handleOpenProduct}
              onAddToCart={(product, qty) => addToCart(product, product.variants[0], qty)}
              onBuyNow={(product, qty) => {
                addToCart(product, product.variants[0], qty);
                setCartOpen(true);
              }}
              onToggleCompare={toggleCompare}
              onToggleFavorite={toggleFavorite}
              onExploreGroup={handleExploreGroupById}
            />

            {/* 6. Ảnh 5 + image_d59d845d.png: Giải pháp cho người thợ -> Kiến thức & Hướng dẫn -> Review thực tế (TikTok) + Tin tức nổi bật */}
            <CommunityMediaSection
              onExploreGroup={handleExploreGroupById}
              onSelectProduct={handleOpenProduct}
              onShowAllNews={handleOpenNewsArchive}
              onBuyNow={(product) => {
                addToCart(product, product.variants[0], 1);
                setCartOpen(true);
              }}
            />

            {/* 8. Khu vực Tiêu chuẩn chọn máy & Hỗ trợ sau bán hàng */}
            <section
              id="lien-he"
              aria-label="Hỗ trợ chọn thiết bị và chính sách kỹ thuật"
              className="mx-auto max-w-[1360px] px-3 py-6 sm:py-12 sm:px-6 lg:px-8"
            >
              <div className="grid grid-cols-1 gap-5 rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:gap-8 sm:p-8 lg:grid-cols-12 lg:items-center">
                <div className="space-y-3 sm:space-y-4 lg:col-span-7">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#DC2626] sm:text-xs">
                    Hỗ trợ kỹ thuật tận tâm · GPA (Gia Phúc Ân) Tools
                  </p>
                  <h2
                    className="text-xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl"
                    style={{ textWrap: 'balance' }}
                  >
                    Chưa chắc nên chọn máy pin hay máy điện, công suất bao nhiêu là vừa tay?
                  </h2>
                  <p className="text-xs leading-relaxed text-[#52525B] sm:text-[15px]">
                    Mua sai công suất vừa tốn chi phí, vừa dễ gây mỏi tay hoặc mất an toàn khi thi
                    công. GPA (Gia Phúc Ân) Tools cung cấp bảng so sánh thông số trực quan, công cụ
                    tư vấn kỹ thuật theo vật liệu thực tế và tổng đài hướng dẫn chi tiết cho người
                    lớn tuổi.
                  </p>
                  <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:gap-3">
                    <button
                      type="button"
                      onClick={() => setAdvisorOpen(true)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:text-sm"
                    >
                      <Compass className="h-4 w-4" aria-hidden="true" />
                      <span>Mở công cụ tư vấn chọn máy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWarrantyOpen(true)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#D4D4D8] bg-white px-4 py-2 text-xs font-semibold text-[#0A0A0A] hover:bg-[#FAFAFA] transition-colors cursor-pointer sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:text-sm"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                      <span>Tra cứu đơn & Bảo hành</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:col-span-5">
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 sm:p-4">
                    <div className="font-mono text-xl font-bold text-[#0A0A0A] tabular-nums sm:text-2xl">
                      100%
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#0A0A0A] sm:text-sm">
                      Hàng chính hãng có tem chống giả
                    </div>
                    <p className="mt-1 text-[11px] text-[#52525B] sm:text-xs">
                      Đền bù 200% giá trị nếu phát hiện hàng nhái, hàng kém chất lượng.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 sm:p-4">
                    <div className="font-mono text-xl font-bold text-[#DC2626] tabular-nums sm:text-2xl">
                      15 ngày
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#0A0A0A] sm:text-sm">
                      Đổi mới tận nơi nếu lỗi kỹ thuật
                    </div>
                    <p className="mt-1 text-[11px] text-[#52525B] sm:text-xs">
                      Thủ tục đơn giản theo số điện thoại, không cần giữ hộp giấy phức tạp.
                    </p>
                  </div>
                  <div className="col-span-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 sm:p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0A0A0A] sm:text-sm">
                      <PhoneCall className="h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                      <span>
                        Kỹ thuật viên trực tổng đài:{' '}
                        {liveSettings?.hotline || liveSettings?.phone || '1800-6868'} (Miễn phí)
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#52525B] sm:text-xs">
                      Hướng dẫn lắp mũi khoan, thay đá cắt và bảo quản pin đúng cách qua điện thoại.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
      )}

      {/* Chân trang theo mẫu 4 cột + Bản đồ Showroom tương tác */}
      {!cartOpen && <Footer
        onSearchKeyword={(keyword) => {
          setFilters((prev) => ({ ...prev, searchQuery: keyword }));
          handleOpenFeaturedCategory(
            {
              ...SPECIAL_SHOWCASE_CATEGORIES['tat-ca-ket-qua'],
              name: `Thiết bị liên quan đến “${keyword}”`,
            },
            { searchQuery: keyword }
          );
        }}
        onOpenWarranty={() => setWarrantyOpen(true)}
        onOpenAdvisor={() => setAdvisorOpen(true)}
      />}

      {!cartOpen && !selectedProduct && (
        <CompareSelectionBar
          products={compareProducts}
          onAddProduct={(product) => toggleCompare(product.id)}
          onRemoveProduct={toggleCompare}
          onClearAll={clearCompare}
          onCompare={() => setCompareOpen(true)}
        />
      )}

      {/* Các hộp thoại chức năng */}
      <CompareDrawer
        open={compareOpen}
        products={compareProducts}
        onClose={() => setCompareOpen(false)}
        onRemoveProduct={toggleCompare}
        onClearAll={clearCompare}
        onAddToCart={(product) => {
          addToCart(product, product.variants[0], 1);
          setCartOpen(true);
        }}
      />

      <FavoritesDrawer
        open={favoritesOpen}
        products={favoriteProducts}
        onClose={() => setFavoritesOpen(false)}
        onSelectProduct={handleOpenProduct}
        onAddToCart={(product) => addToCart(product, product.variants[0], 1)}
        onRemoveFavorite={toggleFavorite}
      />

      <TechnicalAdvisorModal
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
        onSelectProduct={handleOpenProduct}
      />

      <WarrantyLookupModal
        open={warrantyOpen}
        orders={orders}
        onClose={() => setWarrantyOpen(false)}
      />

      <AccountModal
        open={accountOpen}
        currentUser={currentUser}
        onClose={() => setAccountOpen(false)}
        onLogin={(user) => setCurrentUser(user)}
        onLogout={() => {
          setCurrentUser(null);
          if (accountPageOpen) {
            handleGoHome();
          }
        }}
        resolveProfileByPhone={resolveProfileByPhone}
      />

      {/* Bảng danh mục 2 cột trên giao diện di động khi nhấn tab Danh mục */}
      <MobileCategoryDrawer
        open={mobileCategoryOpen && !cartOpen && !selectedProduct}
        totalCartItems={totalCartItems}
        onClose={() => setMobileCategoryOpen(false)}
        onGoHome={handleGoHome}
        onOpenCart={() => {
          setMobileCategoryOpen(false);
          setCartOpen(true);
        }}
        onSelectCategory={(catId, filterOverrides) => {
          setMobileCategoryOpen(false);
          handleExploreGroupById(catId, filterOverrides);
        }}
        onSelectBrand={(brand) => {
          setMobileCategoryOpen(false);
          handleOpenBrandPage(brand);
        }}
        onSelectProduct={(product) => {
          setMobileCategoryOpen(false);
          handleOpenProduct(product);
        }}
        onSearchSubmit={(q) => {
          setMobileCategoryOpen(false);
          const trimmed = q.trim();
          setFilters((prev) => ({ ...prev, searchQuery: trimmed }));
          handleOpenFeaturedCategory(
            {
              ...SPECIAL_SHOWCASE_CATEGORIES['tat-ca-ket-qua'],
              name: trimmed
                ? `Kết quả tìm kiếm cho “${trimmed}”`
                : 'Tất cả sản phẩm theo bộ lọc',
            },
            { searchQuery: trimmed }
          );
        }}
      />

      {/* Thanh công cụ nổi Quick Actions cố định phía dưới màn hình trên điện thoại */}
      {!cartOpen && !selectedProduct && (
        <MobileQuickActions
          currentUser={currentUser}
          activeTab={
            (mobileCategoryOpen
              ? 'categories'
              : promotionsPageOpen
                ? 'notifications'
                : accountPageOpen
                  ? 'account'
                  : 'home') as MobileTab
          }
          onGoHome={handleGoHome}
          onNavigateToCategories={() => setMobileCategoryOpen((prev) => !prev)}
          onOpenNotifications={handleOpenPromotionsPage}
          onOpenAccount={handleOpenAccountPage}
        />
      )}
      <PromoPopupModal
        suppressed={
          mobileCategoryOpen ||
          cartOpen ||
          Boolean(selectedProduct) ||
          promotionsPageOpen ||
          accountPageOpen ||
          compareOpen ||
          favoritesOpen ||
          advisorOpen ||
          warrantyOpen ||
          accountOpen
        }
        onVisibilityChange={setPromoPopupOpen}
        onExploreDeals={handleOpenPromotionsPage}
      />

      <FloatingSupportActions
        visible={
          !mobileCategoryOpen &&
          !cartOpen &&
          !selectedProduct &&
          !compareOpen &&
          !favoritesOpen &&
          !advisorOpen &&
          !warrantyOpen &&
          !accountOpen &&
          !promoPopupOpen
        }
      />
    </div>
  );
}
