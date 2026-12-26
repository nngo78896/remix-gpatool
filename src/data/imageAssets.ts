/**
 * @file src/data/imageAssets.ts
 * @description Central public URLs for storefront images.
 * [FE-39] Purpose: Keeps image references rooted at public/assets/images so both Vite and server SEO bundles resolve safely.
 * Related: data/products.ts, data/extendedProducts.ts, data/storeShowcase.ts, catalog components.
 */
export const PUBLIC_IMAGES = {
  heroWorkshop: '/assets/images/hero_power_tools_workshop_1796048679878.jpg',
  angleGrinder: '/assets/images/product_angle_grinder_1796048679713.jpg',
  cordlessDrill: '/assets/images/product_cordless_drill_1796048679613.jpg',
  handToolSet: '/assets/images/product_hand_tool_set_1796048681253.jpg',
  laserLevel: '/assets/images/product_laser_level_1796048680399.jpg',
  pressureWasher: '/assets/images/product_pressure_washer_1796048680528.jpg',
  stickWelder: '/assets/images/stick_welder_machine_1796877553490.jpg',
  tigWelder: '/assets/images/tig_welder_machine_1796877555078.jpg',
  migWelder: '/assets/images/mig_welder_machine_1796877553950.jpg',
  plasmaCutter: '/assets/images/plasma_cutter_unit_1796877554792.jpg',
  weldingAccessories: '/assets/images/welding_accessories_kit_1796877554265.jpg',
  weldingWire: '/assets/images/welding_wire_spool_1796877555358.jpg',
  bannerHeroPowerTools: '/assets/images/banner_hero_power_tools.jpg',
  bannerHeroCordlessCombo: '/assets/images/banner_hero_cordless_combo.jpg',
  bannerHeroWeldingCut: '/assets/images/banner_hero_welding_cut.jpg',
  bannerHeroLaserMeasure: '/assets/images/banner_hero_laser_measure.jpg',
  bannerSubHandTools: '/assets/images/banner_sub_hand_tools.jpg',
  bannerSubPressureClean: '/assets/images/banner_sub_pressure_clean.jpg',
  bannerPagePromotions: '/assets/images/banner_page_promotions.jpg',
  bannerPageBrands: '/assets/images/banner_page_brands.jpg',
  bannerPageCatalogue: '/assets/images/banner_page_catalogue.jpg',
  bannerPromoMember: '/assets/images/banner_promo_member.jpg',
  bannerPromoDrillSale: '/assets/images/banner_promo_drill_sale.jpg',
  bannerPromoVacuum: '/assets/images/banner_promo_vacuum.jpg',
} as const;

export const CUTOUT_IMAGES = {
  angleGrinder: '/assets/images/cutout_angle_grinder.png',
  cordlessDrill: '/assets/images/cutout_cordless_drill.png',
  handToolSet: '/assets/images/cutout_hand_tool_set.png',
  laserLevel: '/assets/images/cutout_laser_level.png',
  pressureWasher: '/assets/images/cutout_pressure_washer.png',
  stickWelder: '/assets/images/cutout_stick_welder.png',
  tigWelder: '/assets/images/cutout_tig_welder.png',
  migWelder: '/assets/images/cutout_mig_welder.png',
  plasmaCutter: '/assets/images/cutout_plasma_cutter.png',
  weldingAccessories: '/assets/images/cutout_welding_accessories.png',
  weldingWire: '/assets/images/cutout_welding_wire.png',
} as const;

const STUDIO_TO_CUTOUT_MAP: Record<string, string> = {
  [PUBLIC_IMAGES.angleGrinder]: CUTOUT_IMAGES.angleGrinder,
  [PUBLIC_IMAGES.cordlessDrill]: CUTOUT_IMAGES.cordlessDrill,
  [PUBLIC_IMAGES.handToolSet]: CUTOUT_IMAGES.handToolSet,
  [PUBLIC_IMAGES.laserLevel]: CUTOUT_IMAGES.laserLevel,
  [PUBLIC_IMAGES.pressureWasher]: CUTOUT_IMAGES.pressureWasher,
  [PUBLIC_IMAGES.stickWelder]: CUTOUT_IMAGES.stickWelder,
  [PUBLIC_IMAGES.tigWelder]: CUTOUT_IMAGES.tigWelder,
  [PUBLIC_IMAGES.migWelder]: CUTOUT_IMAGES.migWelder,
  [PUBLIC_IMAGES.plasmaCutter]: CUTOUT_IMAGES.plasmaCutter,
  [PUBLIC_IMAGES.weldingAccessories]: CUTOUT_IMAGES.weldingAccessories,
  [PUBLIC_IMAGES.weldingWire]: CUTOUT_IMAGES.weldingWire,
};

/**
 * Chức năng: Chuyển đổi đường dẫn ảnh studio nền xám/trắng sang phiên bản PNG xóa nền trong suốt tương ứng
 * để ảnh danh mục hòa hoàn toàn vào nền của website.
 */
export function resolveCutoutImageUrl(src?: string): string | undefined {
  if (!src) return src;
  const direct = STUDIO_TO_CUTOUT_MAP[src];
  if (direct) return direct;
  // Khớp linh hoạt nếu URL kèm origin hoặc query string
  const cleanPath = src.split('?')[0];
  for (const [studioPath, cutoutPath] of Object.entries(STUDIO_TO_CUTOUT_MAP)) {
    if (cleanPath.endsWith(studioPath)) {
      return cutoutPath;
    }
  }
  return src;
}
