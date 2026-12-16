/**
 * @file src/utils/productFiltering.ts
 * @description Shared multi-criteria product filtering and facet calculation utilities
 * powering the Sydney Tools-style right-side filter column across Storefront views.
 */

import type { PublicCategoryNode } from '../data/liveCatalog';
import type { FilterState, PowerSource, Product } from '../types/store';
import {
  hasBrandMembership,
  matchesCategorySubFilter,
} from './categoryHierarchy';
import { normalizeVietnameseText } from './formatters';

export interface FacetOption {
  value: string;
  label: string;
  count: number;
}

export interface SpecFacetGroup {
  label: string;
  values: { value: string; count: number }[];
}

export interface ComputedFilterFacets {
  brands: FacetOption[];
  subCategories: FacetOption[];
  powerSources: FacetOption[];
  specGroups: SpecFacetGroup[];
  inStockCount: number;
  onSaleCount: number;
  rating45Count: number;
  rating40Count: number;
  minAvailablePrice: number;
  maxAvailablePrice: number;
}

export const POWER_SOURCE_LABELS: Record<PowerSource, string> = {
  pin: 'Dùng pin',
  dien: 'Dùng điện',
  khinen: 'Khí nén',
  thucong: 'Thủ công',
};

export function getActiveBrandsList(filters: FilterState): string[] {
  if (filters.selectedBrands && filters.selectedBrands.length > 0) {
    return filters.selectedBrands;
  }
  if (filters.brand && filters.brand !== 'all') {
    return [filters.brand];
  }
  return [];
}

export function getActiveSubCategoriesList(filters: FilterState, ignoreSingleSub = false): string[] {
  if (filters.selectedSubCategories && filters.selectedSubCategories.length > 0) {
    return filters.selectedSubCategories;
  }
  if (!ignoreSingleSub && filters.subCategory && filters.subCategory.trim()) {
    return [filters.subCategory.trim()];
  }
  return [];
}

export function getActivePowerSourcesList(filters: FilterState): PowerSource[] {
  if (filters.selectedPowerSources && filters.selectedPowerSources.length > 0) {
    return filters.selectedPowerSources;
  }
  if (filters.powerSource && filters.powerSource !== 'all') {
    return [filters.powerSource];
  }
  return [];
}

export function getActiveSpecsList(filters: FilterState): string[] {
  if (filters.selectedSpecs && filters.selectedSpecs.length > 0) {
    return filters.selectedSpecs;
  }
  if (filters.specFilter && filters.specFilter.trim()) {
    return filters.specFilter
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function countActiveFilterCriteria(
  filters: FilterState,
  options?: { ignoreSingleSub?: boolean; ignoreSingleBrand?: boolean; maxPriceLimit?: number }
): number {
  let count = 0;
  const brands = getActiveBrandsList(filters);
  if (!options?.ignoreSingleBrand) {
    count += brands.length;
  }
  const subs = getActiveSubCategoriesList(filters, options?.ignoreSingleSub);
  count += subs.length;
  count += getActivePowerSourcesList(filters).length;
  count += getActiveSpecsList(filters).length;
  if (filters.inStockOnly) count += 1;
  if (filters.onSaleOnly) count += 1;
  if (filters.minRating && filters.minRating > 0) count += 1;
  const maxLimit = options?.maxPriceLimit ?? 50_000_000;
  if (
    filters.priceRange !== 'all' &&
    !(filters.priceRange === 'custom' && filters.minPrice <= 0 && filters.maxPrice >= maxLimit)
  ) {
    count += 1;
  }
  if (filters.searchQuery.trim()) count += 1;
  return count;
}

export function matchesMultiSpecTokens(product: Product, specTokens: string[]): boolean {
  if (specTokens.length === 0) return true;
  const grouped = new Map<string, string[]>();
  const ungrouped: string[] = [];

  for (const token of specTokens) {
    const cleaned = token.trim();
    if (!cleaned) continue;
    const colon = cleaned.indexOf(':');
    if (colon > 0) {
      const labelNorm = normalizeVietnameseText(cleaned.slice(0, colon));
      const valNorm = normalizeVietnameseText(cleaned.slice(colon + 1));
      if (labelNorm && valNorm) {
        grouped.set(labelNorm, [...(grouped.get(labelNorm) ?? []), valNorm]);
        continue;
      }
    }
    ungrouped.push(normalizeVietnameseText(cleaned));
  }

  const fallbackText = normalizeVietnameseText(
    `${(product.specs ?? []).map((s) => `${s.label} ${s.value}`).join(' ')} ${product.name}`
  );

  for (const [labelNorm, values] of grouped.entries()) {
    const matchedGroup = values.some((valNorm) => {
      const direct = (product.specs ?? []).some(
        (s) =>
          normalizeVietnameseText(s.label).includes(labelNorm) &&
          normalizeVietnameseText(s.value).includes(valNorm)
      );
      return direct || fallbackText.includes(valNorm);
    });
    if (!matchedGroup) return false;
  }

  return ungrouped.every((valNorm) => fallbackText.includes(valNorm));
}

export function matchesMultiCriteriaFilters(
  product: Product,
  filters: FilterState,
  liveCategories: PublicCategoryNode[],
  options?: { ignoreSingleSub?: boolean }
): boolean {
  const activeSubs = getActiveSubCategoriesList(filters, options?.ignoreSingleSub);
  if (activeSubs.length > 0) {
    const matchesAnySub = activeSubs.some((sub) =>
      matchesCategorySubFilter(product, sub, liveCategories)
    );
    if (!matchesAnySub) return false;
  }

  const activeBrands = getActiveBrandsList(filters);
  if (activeBrands.length > 0) {
    const matchesAnyBrand = activeBrands.some((b) => hasBrandMembership(product, b));
    if (!matchesAnyBrand) return false;
  }

  const activePowerSources = getActivePowerSourcesList(filters);
  if (activePowerSources.length > 0 && !activePowerSources.includes(product.powerSource)) {
    return false;
  }

  if (filters.inStockOnly && !product.inStock) {
    return false;
  }

  if (
    filters.onSaleOnly &&
    !(
      (typeof product.originalPrice === 'number' && product.originalPrice > product.price) ||
      product.isDailyDeal
    )
  ) {
    return false;
  }

  if (filters.minRating && filters.minRating > 0 && product.rating < filters.minRating) {
    return false;
  }

  if (filters.priceRange === 'custom') {
    if (product.price < filters.minPrice || product.price > filters.maxPrice) return false;
  } else if (filters.priceRange !== 'all') {
    if (filters.priceRange === 'under-1m' && product.price >= 1000000) return false;
    if (filters.priceRange === '1m-3m' && (product.price < 1000000 || product.price > 3000000)) {
      return false;
    }
    if (filters.priceRange === '3m-6m' && (product.price <= 3000000 || product.price > 6000000)) {
      return false;
    }
    if (filters.priceRange === 'over-6m' && product.price <= 6000000) return false;
  }

  const activeSpecs = getActiveSpecsList(filters);
  if (!matchesMultiSpecTokens(product, activeSpecs)) {
    return false;
  }

  const queryNorm = normalizeVietnameseText(filters.searchQuery);
  if (queryNorm) {
    const skuText = product.variants.map((v) => v.sku).join(' ');
    const extraSubs = (product.subCategories ?? []).join(' ');
    const extraBrands = (product.brands ?? []).join(' ');
    const hay = normalizeVietnameseText(
      `${product.name} ${product.brand} ${extraBrands} ${product.sku} ${skuText} ${product.subCategory} ${extraSubs} ${product.shortSummary} ${product.recommendedFor}`
    );
    if (!hay.includes(queryNorm)) return false;
  }

  return true;
}

export function computeProductFacets(
  products: Product[],
  specGroupsOverride?: SpecFacetGroup[]
): ComputedFilterFacets {
  const brandCounts = new Map<string, number>();
  const subCounts = new Map<string, number>();
  const powerCounts = new Map<PowerSource, number>();
  const specByLabel = new Map<string, { displayLabel: string; counts: Map<string, number> }>();

  let inStockCount = 0;
  let onSaleCount = 0;
  let rating45Count = 0;
  let rating40Count = 0;
  let minAvailablePrice = Number.POSITIVE_INFINITY;
  let maxAvailablePrice = 0;

  for (const p of products) {
    if (p.inStock) inStockCount += 1;
    if (
      (typeof p.originalPrice === 'number' && p.originalPrice > p.price) ||
      p.isDailyDeal
    ) {
      onSaleCount += 1;
    }
    if (p.rating >= 4.5) rating45Count += 1;
    if (p.rating >= 4.0) rating40Count += 1;
    if (p.price < minAvailablePrice) minAvailablePrice = p.price;
    if (p.price > maxAvailablePrice) maxAvailablePrice = p.price;

    const pBrands = Array.from(new Set([p.brand, ...(p.brands ?? [])].filter(Boolean)));
    for (const b of pBrands) {
      brandCounts.set(b, (brandCounts.get(b) ?? 0) + 1);
    }

    const pSub = (p.subCategory || '').trim();
    if (pSub) {
      subCounts.set(pSub, (subCounts.get(pSub) ?? 0) + 1);
    }

    if (p.powerSource) {
      powerCounts.set(p.powerSource, (powerCounts.get(p.powerSource) ?? 0) + 1);
    }

    for (const spec of p.specs ?? []) {
      const label = spec.label?.trim();
      const value = spec.value?.trim();
      if (!label || !value || value.length > 42) continue;
      const key = normalizeVietnameseText(label);
      let entry = specByLabel.get(key);
      if (!entry) {
        entry = { displayLabel: label, counts: new Map<string, number>() };
        specByLabel.set(key, entry);
      }
      entry.counts.set(value, (entry.counts.get(value) ?? 0) + 1);
    }
  }

  const brands: FacetOption[] = Array.from(brandCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([value, count]) => ({ value, label: value, count }));

  const subCategories: FacetOption[] = Array.from(subCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'))
    .map(([value, count]) => ({ value, label: value, count }));

  const powerOrder: PowerSource[] = ['pin', 'dien', 'khinen', 'thucong'];
  const powerSources: FacetOption[] = powerOrder
    .filter((ps) => (powerCounts.get(ps) ?? 0) > 0)
    .map((ps) => ({
      value: ps,
      label: POWER_SOURCE_LABELS[ps],
      count: powerCounts.get(ps) ?? 0,
    }));

  const localSpecGroups: SpecFacetGroup[] = Array.from(specByLabel.values())
    .map((entry) => ({
      label: entry.displayLabel,
      values: Array.from(entry.counts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 8)
        .map(([value, count]) => ({ value, count })),
    }))
    .filter((g) => g.values.length >= 2)
    .sort((a, b) => {
      const sumB = b.values.reduce((acc, v) => acc + v.count, 0);
      const sumA = a.values.reduce((acc, v) => acc + v.count, 0);
      return sumB - sumA;
    })
    .slice(0, 5);

  return {
    brands,
    subCategories,
    powerSources,
    specGroups:
      specGroupsOverride && specGroupsOverride.length > 0 ? specGroupsOverride : localSpecGroups,
    inStockCount,
    onSaleCount,
    rating45Count,
    rating40Count,
    minAvailablePrice: Number.isFinite(minAvailablePrice) ? minAvailablePrice : 0,
    maxAvailablePrice,
  };
}
