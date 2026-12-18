/**
 * @file server/services/flashSaleService.ts
 * @description Quản lý vòng đời Flash Sale tự động 24 giờ:
 * - Tự cài đặt khung thời gian 24 tiếng khi sản phẩm tham gia Flash Sale
 * - Lưu ảnh chụp giá gốc trước Flash Sale (kể cả biến thể)
 * - Tự động hoàn giá sản phẩm về giá cũ ngay khi hết 24 tiếng
 */

import type { AdminDatabaseSchema } from '../../admin_page/server/adminSeed';
import type { AdminProduct, MerchandisingZone } from '../../admin_page/types/admin';

export const FLASH_SALE_DURATION_MS = 24 * 60 * 60 * 1000;

function getEffectivePrice(p: Pick<AdminProduct, 'price' | 'originalPrice' | 'promoPrice'>): number {
  if (
    typeof p.promoPrice === 'number' &&
    p.promoPrice > 0 &&
    p.promoPrice < (p.originalPrice ?? p.price)
  ) {
    return p.promoPrice;
  }
  return p.price;
}

export function isFlashSaleProductActive(
  product: Pick<AdminProduct, 'flashSaleActive' | 'flashSaleEndsAt'>,
  nowMs = Date.now()
): boolean {
  if (!product.flashSaleActive) return false;
  if (!product.flashSaleEndsAt) return true;
  const endsMs = new Date(product.flashSaleEndsAt).getTime();
  if (Number.isNaN(endsMs)) return true;
  return nowMs < endsMs;
}

/**
 * Kích hoạt hoặc gia hạn Flash Sale 24h cho một sản phẩm, tự động lưu giá cũ để hoàn lại sau 24 giờ.
 */
export function activateProductFlashSale(
  product: AdminProduct,
  options: {
    nowMs?: number;
    flashSalePrice?: number;
    resetWindow?: boolean;
    syncPromoZone?: MerchandisingZone | null;
  } = {}
): boolean {
  const nowMs = options.nowMs ?? Date.now();
  const alreadyActiveValid =
    product.flashSaleActive === true &&
    Boolean(product.flashSaleEndsAt) &&
    new Date(product.flashSaleEndsAt!).getTime() > nowMs;

  if (alreadyActiveValid && !options.resetWindow && options.flashSalePrice === undefined) {
    return false;
  }

  const startIso = new Date(nowMs).toISOString();
  const endIso = new Date(nowMs + FLASH_SALE_DURATION_MS).toISOString();

  // Lưu snapshot giá cũ (trước Flash Sale) nếu chưa có
  if (product.flashSaleRegularPrice === undefined) {
    if (options.flashSalePrice !== undefined) {
      product.flashSaleRegularPrice = product.price;
      product.flashSaleRegularOriginalPrice =
        typeof product.originalPrice === 'number' && product.originalPrice > product.price
          ? product.originalPrice
          : undefined;
      product.flashSaleRegularPromoPrice =
        typeof product.promoPrice === 'number' &&
        product.promoPrice > 0 &&
        product.promoPrice < (product.originalPrice ?? product.price)
          ? product.promoPrice
          : undefined;
    } else {
      const currentEffective = getEffectivePrice(product);
      const revertTargetPrice =
        typeof product.originalPrice === 'number' && product.originalPrice > currentEffective
          ? product.originalPrice
          : product.price;

      product.flashSaleRegularPrice = revertTargetPrice;
      product.flashSaleRegularOriginalPrice =
        typeof product.originalPrice === 'number' && product.originalPrice > revertTargetPrice
          ? product.originalPrice
          : undefined;
      product.flashSaleRegularPromoPrice = undefined;
    }
    product.flashSaleRegularVariantPrices = (product.variants ?? []).map((v) => ({
      variantId: v.id,
      price:
        typeof v.originalPrice === 'number' && v.originalPrice > v.price && options.flashSalePrice === undefined
          ? v.originalPrice
          : v.price,
      originalPrice:
        options.flashSalePrice !== undefined ? v.originalPrice : undefined,
    }));
  }

  const comparePrice = product.flashSaleRegularOriginalPrice ?? product.flashSaleRegularPrice ?? product.price;
  if (
    typeof options.flashSalePrice === 'number' &&
    options.flashSalePrice > 0 &&
    options.flashSalePrice < comparePrice
  ) {
    product.originalPrice = comparePrice;
    product.promoPrice = options.flashSalePrice;
    product.discountPercent = Math.round(((comparePrice - options.flashSalePrice) / comparePrice) * 100);
  } else {
    const currentEff = getEffectivePrice(product);
    if (
      typeof product.originalPrice === 'number' &&
      product.originalPrice > currentEff &&
      (!product.promoPrice || product.promoPrice <= 0)
    ) {
      product.promoPrice = currentEff;
    }
    if (typeof product.originalPrice === 'number' && product.originalPrice > currentEff) {
      product.discountPercent = Math.round(
        ((product.originalPrice - currentEff) / product.originalPrice) * 100
      );
    }
  }

  product.flashSaleActive = true;
  product.flashSaleStartedAt = startIso;
  product.flashSaleEndsAt = endIso;
  product.updatedAt = startIso;

  if (options.syncPromoZone) {
    const existingItem = options.syncPromoZone.items.find((it) => it.productId === product.id);
    if (existingItem) {
      existingItem.isEnabled = true;
      existingItem.startAt = startIso;
      existingItem.endAt = endIso;
    } else {
      options.syncPromoZone.items.push({
        productId: product.id,
        sortOrder: options.syncPromoZone.items.length + 1,
        isEnabled: true,
        startAt: startIso,
        endAt: endIso,
      });
    }
    options.syncPromoZone.updatedAt = startIso;
  }

  return true;
}

/**
 * Hoàn lại giá gốc trước Flash Sale khi hết 24 giờ hoặc khi Admin gỡ Flash Sale.
 */
export function deactivateProductFlashSaleAndRevert(
  product: AdminProduct,
  promoZone?: MerchandisingZone | null,
  nowMs = Date.now()
): boolean {
  const wasActive =
    product.flashSaleActive === true ||
    Boolean(product.flashSaleStartedAt) ||
    Boolean(product.flashSaleEndsAt) ||
    product.flashSaleRegularPrice !== undefined;

  if (!wasActive) return false;

  const nowIso = new Date(nowMs).toISOString();
  const revertedPrice =
    typeof product.flashSaleRegularPrice === 'number' && product.flashSaleRegularPrice > 0
      ? product.flashSaleRegularPrice
      : typeof product.originalPrice === 'number' && product.originalPrice > product.price
        ? product.originalPrice
        : product.price;

  const revertedOriginal =
    typeof product.flashSaleRegularOriginalPrice === 'number' &&
    product.flashSaleRegularOriginalPrice > revertedPrice
      ? product.flashSaleRegularOriginalPrice
      : undefined;

  const revertedPromo =
    typeof product.flashSaleRegularPromoPrice === 'number' &&
    product.flashSaleRegularPromoPrice > 0 &&
    product.flashSaleRegularPromoPrice < (revertedOriginal ?? revertedPrice)
      ? product.flashSaleRegularPromoPrice
      : undefined;

  product.price = revertedPrice;
  product.originalPrice = revertedOriginal;
  product.promoPrice = revertedPromo;
  product.discountPercent =
    revertedOriginal && revertedOriginal > (revertedPromo ?? revertedPrice)
      ? Math.round(((revertedOriginal - (revertedPromo ?? revertedPrice)) / revertedOriginal) * 100)
      : undefined;

  if (Array.isArray(product.variants)) {
    const snapById = new Map(
      (product.flashSaleRegularVariantPrices ?? []).map((snap) => [snap.variantId, snap])
    );
    product.variants = product.variants.map((variant) => {
      const snap = snapById.get(variant.id);
      if (snap) {
        return {
          ...variant,
          price: snap.price,
          originalPrice:
            typeof snap.originalPrice === 'number' && snap.originalPrice > snap.price
              ? snap.originalPrice
              : undefined,
        };
      }
      if (typeof variant.originalPrice === 'number' && variant.originalPrice > variant.price) {
        return {
          ...variant,
          price: variant.originalPrice,
          originalPrice: undefined,
        };
      }
      return variant;
    });
  }

  product.flashSaleActive = false;
  product.flashSaleStartedAt = undefined;
  product.flashSaleEndsAt = undefined;
  product.flashSaleRegularPrice = undefined;
  product.flashSaleRegularOriginalPrice = undefined;
  product.flashSaleRegularPromoPrice = undefined;
  product.flashSaleRegularVariantPrices = undefined;
  product.updatedAt = nowIso;

  if (promoZone) {
    const nextItems = promoZone.items.filter((it) => it.productId !== product.id);
    if (nextItems.length !== promoZone.items.length) {
      promoZone.items = nextItems.map((it, idx) => ({ ...it, sortOrder: idx + 1 }));
      promoZone.updatedAt = nowIso;
    }
  }

  return true;
}

/**
 * Đối soát toàn bộ DB:
 * 1) Tự động hoàn giá những sản phẩm Flash Sale đã quá 24 giờ.
 * 2) Tự động khởi tạo khung 24 giờ cho các sản phẩm thuộc zone `home-promo` chưa có lịch.
 */
export function reconcileFlashSaleLifecycle(
  db: AdminDatabaseSchema,
  nowMs = Date.now()
): boolean {
  let changed = false;
  const promoZone =
    (db.merchandisingZones ?? []).find((z) => z.key === 'home-promo') ?? null;

  for (const product of db.products) {
    if (product.flashSaleActive) {
      if (product.flashSaleEndsAt) {
        const endsMs = new Date(product.flashSaleEndsAt).getTime();
        if (!Number.isNaN(endsMs) && nowMs >= endsMs) {
          if (deactivateProductFlashSaleAndRevert(product, promoZone, nowMs)) {
            changed = true;
          }
          continue;
        }
      } else {
        if (activateProductFlashSale(product, { nowMs, resetWindow: true, syncPromoZone: promoZone })) {
          changed = true;
        }
      }
    }
  }

  // Khởi tạo tự động 24h cho các sản phẩm nằm trong zone `home-promo` lần đầu (flashSaleActive === undefined)
  if (promoZone && promoZone.isEnabled) {
    const productById = new Map(db.products.map((p) => [p.id, p]));
    for (const item of promoZone.items) {
      if (!item.isEnabled) continue;
      const product = productById.get(item.productId);
      if (!product || !product.isPublished) continue;
      if (product.flashSaleActive === undefined) {
        const hasDiscount =
          (typeof product.originalPrice === 'number' && product.originalPrice > getEffectivePrice(product)) ||
          (typeof product.promoPrice === 'number' && product.promoPrice > 0 && product.promoPrice < product.price);
        if (hasDiscount) {
          if (activateProductFlashSale(product, { nowMs, syncPromoZone: promoZone })) {
            changed = true;
          }
        }
      }
    }
  }

  return changed;
}

/**
 * Trả về thời điểm (ms) kết thúc Flash Sale gần nhất trong tương lai để đồng bộ TTL bộ nhớ đệm.
 */
export function getSoonestFlashSaleEndMs(
  db: AdminDatabaseSchema,
  nowMs = Date.now()
): number | null {
  let soonest: number | null = null;
  for (const product of db.products) {
    if (!product.flashSaleActive || !product.flashSaleEndsAt) continue;
    const endMs = new Date(product.flashSaleEndsAt).getTime();
    if (!Number.isNaN(endMs) && endMs > nowMs) {
      if (soonest === null || endMs < soonest) {
        soonest = endMs;
      }
    }
  }
  return soonest;
}
