/**
 * @file src/utils/cartRecommendations.ts
 * @description Thuật toán gợi ý sản phẩm bổ trợ mua kèm trong CartDrawer
 * dựa trên các danh mục / nhóm sản phẩm đang có trong giỏ hàng.
 * [FE-35] Purpose: Ranks and selects complementary products for the current cart.
 * Related: CartDrawer.tsx, data/products.ts, types/store.ts.
*/

import { CartItem, Product } from '../types/store';

/**
 * [FE-35-S01] Purpose: Defines the data contract for cart recommendation item.
 * Related: CartDrawer.tsx, data/products.ts, types/store.ts.
 * File: src/utils/cartRecommendations.ts.
 */
export interface CartRecommendationItem {
  product: Product;
  reason: string;
}

/**
 * [FE-35-S02] Purpose: Defines the data contract for pairing rule.
 * Related: CartDrawer.tsx, data/products.ts, types/store.ts.
 * File: src/utils/cartRecommendations.ts.
 */
interface PairingRule {
  productId: string;
  reason: string;
  score: number;
}

/**
 * Trả về danh sách sản phẩm bổ trợ (ví dụ: mũi khoan, đá mài, pin sạc, mặt nạ hàn, bảo hộ)
 * phù hợp với các sản phẩm đang có trong giỏ hàng, loại trừ những món đã nằm trong giỏ.
 */
export function getComplementaryCartRecommendations(
  cartItems: CartItem[],
  allProducts: Product[],
  limit = 4
): CartRecommendationItem[] {
  if (cartItems.length === 0) return [];

  const inCartIds = new Set(cartItems.map((item) => item.product.id));
  const candidateScores = new Map<string, { score: number; reason: string }>();

  const addRule = (rule: PairingRule) => {
    if (inCartIds.has(rule.productId)) return;
    const prev = candidateScores.get(rule.productId);
    if (!prev || rule.score > prev.score) {
      candidateScores.set(rule.productId, {
        score: (prev?.score ?? 0) + rule.score,
        reason: rule.reason,
      });
    } else {
      candidateScores.set(rule.productId, {
        score: prev.score + Math.round(rule.score * 0.5),
        reason: prev.reason,
      });
    }
  };

  cartItems.forEach(({ product }) => {
    const cat = product.categoryId;
    const group = product.featuredGroup ?? '';
    const sub = product.subCategory.toLowerCase();

    // 1. Nhóm máy khoan / siết bulong / dụng cụ dùng pin
    if (
      cat === 'dung-cu-dung-pin' ||
      group === 'may-khoan-pin' ||
      group === 'may-siet-bulong' ||
      sub.includes('khoan')
    ) {
      addRule({
        productId: 'acc-drill-bits-01',
        reason: 'Mũi khoan & đầu vít dùng kèm máy khoan',
        score: 100,
      });
      addRule({
        productId: 'bt-dekton-01',
        reason: 'Pin dự phòng 21V 4.0Ah & Sạc nhanh',
        score: 92,
      });
      addRule({
        productId: 'vl-hand-01',
        reason: 'Bộ tuýp 108 chi tiết mở ốc đa năng',
        score: 76,
      });
      addRule({
        productId: 'vl-safety-01',
        reason: 'Kính & găng tay bảo hộ khi khoan cắt',
        score: 68,
      });
    }

    // 2. Nhóm máy mài, máy cắt sắt, máy đục bê tông, dụng cụ dùng điện
    if (
      cat === 'dung-cu-dung-dien' ||
      group === 'may-mai' ||
      group === 'may-cat-sat' ||
      group === 'may-duc-be-tong' ||
      sub.includes('mài') ||
      sub.includes('cắt')
    ) {
      addRule({
        productId: 'acc-grinder-disc-01',
        reason: 'Đá cắt sắt & đá mài 100mm dùng ngay',
        score: 105,
      });
      addRule({
        productId: 'vl-safety-01',
        reason: 'Chống tia lửa & bụi khi mài cắt',
        score: 90,
      });
      addRule({
        productId: 'acc-drill-bits-01',
        reason: 'Bộ 32 mũi khoan & đầu vít đa năng',
        score: 74,
      });
      addRule({
        productId: 'vc-dekton-01',
        reason: 'Hút bụi công trình sau khi cắt đục',
        score: 66,
      });
    }

    // 3. Nhóm máy hàn & phụ kiện hàn
    if (cat === 'may-han-phu-kien' || group === 'may-han' || group === 'phu-kien-may-han') {
      addRule({
        productId: 'wa-mask-01',
        reason: 'Mặt nạ hàn tự tối bảo vệ mắt khi hàn',
        score: 110,
      });
      addRule({
        productId: 'acc-grinder-disc-01',
        reason: 'Đá cắt & đá mài làm sạch mối hàn',
        score: 98,
      });
      addRule({
        productId: 'wa-mig-01',
        reason: 'Súng hàn MIG & 10 bép đồng dự phòng',
        score: 85,
      });
      addRule({
        productId: 'wa-tig-01',
        reason: 'Bộ súng hàn TIG & kim Vonfram',
        score: 78,
      });
      addRule({
        productId: 'vl-safety-01',
        reason: 'Găng tay & kính bảo hộ thợ hàn',
        score: 72,
      });
    }

    // 4. Nhóm cân bằng Laser & đo lường
    if (
      cat === 'may-can-bang-laser' ||
      cat === 'thiet-bi-kiem-tra-do-luong' ||
      group === 'may-laser'
    ) {
      addRule({
        productId: 'acc-drill-bits-01',
        reason: 'Mũi khoan lấy dấu treo lắp sau khi cân tia',
        score: 88,
      });
      addRule({
        productId: 'ht-stanley-01',
        reason: 'Bộ kìm & tua vít cách điện thi công',
        score: 82,
      });
      addRule({
        productId: 'vl-safety-01',
        reason: 'Trang bị bảo hộ công trình',
        score: 65,
      });
    }

    // 5. Nhóm rửa xe, khí nén, hút bụi, phát điện, thang, đồ nghề, bảo hộ
    if (
      cat === 'may-rua-ap-luc' ||
      cat === 'dung-cu-khi-nen' ||
      cat === 'may-phat-dien' ||
      cat === 'dung-cu-cam-tay' ||
      cat === 'thang' ||
      cat === 'bao-ho-lao-dong' ||
      group === 'may-hut-bui' ||
      group === 'do-nghe'
    ) {
      addRule({
        productId: 'ht-stanley-01',
        reason: 'Bộ kìm & tua vít cách điện tiện lợi',
        score: 84,
      });
      addRule({
        productId: 'vl-safety-01',
        reason: 'Bảo hộ an toàn lao động cá nhân',
        score: 80,
      });
      addRule({
        productId: 'acc-drill-bits-01',
        reason: 'Bộ 32 mũi khoan & đầu vít đa năng',
        score: 76,
      });
      addRule({
        productId: 'acc-grinder-disc-01',
        reason: 'Combo đá cắt & đá mài dự phòng',
        score: 70,
      });
    }
  });

  // Fallback bổ trợ phổ thông nếu giỏ hàng chỉ chứa phụ kiện chưa khớp sâu
  addRule({
    productId: 'vl-safety-01',
    reason: 'Bảo hộ an toàn khi thi công',
    score: 40,
  });
  addRule({
    productId: 'acc-drill-bits-01',
    reason: 'Phụ kiện mũi khoan & đầu vít tiện ích',
    score: 35,
  });
  addRule({
    productId: 'acc-grinder-disc-01',
    reason: 'Đá cắt & đá mài tiêu hao xưởng cơ khí',
    score: 30,
  });

  const productById = new Map(allProducts.map((p) => [p.id, p]));

  return Array.from(candidateScores.entries())
    .sort((a, b) => b[1].score - a[1].score)
    .map(([id, info]) => {
      const product = productById.get(id);
      if (!product) return null;
      return { product, reason: info.reason };
    })
    .filter((entry): entry is CartRecommendationItem => entry !== null)
    .slice(0, limit);
}
