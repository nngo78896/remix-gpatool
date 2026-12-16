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
} as const;
