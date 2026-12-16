import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';
import { STORE_CATEGORIES } from '../src/data/categories';
import { STORE_PRODUCTS } from '../src/data/products';
import { STORE_FAQ_ITEMS } from '../src/data/faqData';
import { FEATURED_NEWS, FEATURED_CATEGORIES_16, KNOWLEDGE_GUIDES } from '../src/data/storeShowcase';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(scriptDirectory, '../..');
const outputFlag = argv.find((argument) => argument.startsWith('--output='));
const outputPath = path.resolve(
  outputFlag ? outputFlag.slice('--output='.length) : path.join(workspaceRoot, 'wordpress/import/catalog.json')
);

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const categoryById = new Map<string, (typeof STORE_CATEGORIES)[number]>(
  STORE_CATEGORIES
    .filter((category) => category.id !== 'mua-sam-theo-thuong-hieu')
    .map((category): [string, (typeof STORE_CATEGORIES)[number]] => [category.id, category])
);

const usedCategoryIds = new Set(STORE_PRODUCTS.map((product) => product.categoryId));
const categories = Array.from(usedCategoryIds).flatMap((categoryId) => {
  const sourceCategory = categoryById.get(categoryId);
  const categoryProducts = STORE_PRODUCTS.filter((product) => product.categoryId === categoryId);
  const parent = {
    sourceId: categoryId,
    name: sourceCategory?.name ?? categoryId,
    slug: categoryId,
    description: sourceCategory?.description ?? '',
    parentSourceId: null,
  };
  const subcategories = Array.from(new Set(categoryProducts.map((product) => product.subCategory)))
    .filter(Boolean)
    .map((subCategory) => ({
      sourceId: `${categoryId}:subcategory:${slugify(subCategory)}`,
      name: subCategory,
      slug: slugify(subCategory),
      description: '',
      parentSourceId: categoryId,
    }));
  return [parent, ...subcategories];
});

const products = STORE_PRODUCTS.map((product) => ({
  sourceId: product.id,
  slug: product.slug,
  sku: product.sku,
  name: product.name,
  brand: product.brand,
  categoryId: product.categoryId,
  subCategory: product.subCategory,
  powerSource: product.powerSource,
  imageUrl: product.imageUrl ?? '',
  galleryImages: product.galleryImages ?? [],
  shortDescription: product.shortSummary,
  description: product.description,
  price: product.price,
  regularPrice:
    product.originalPrice && product.originalPrice > product.price
      ? product.originalPrice
      : product.price,
  salePrice:
    product.originalPrice && product.originalPrice > product.price
      ? product.price
      : null,
  inStock: product.inStock,
  origin: product.origin,
  warrantyMonths: product.warrantyMonths,
  colorName: product.colorName ?? '',
  colorHex: product.colorHex ?? '',
  versionLabel: product.versionLabel ?? '',
  featuredGroup: product.featuredGroup ?? '',
  isCombo: product.isCombo ?? false,
  isDailyDeal: product.isDailyDeal ?? false,
  recommendedFor: product.recommendedFor,
  highlights: product.highlights,
  specs: product.specs,
  variants: product.variants.map((variant) => ({
    id: variant.id,
    label: variant.label,
    sku: variant.sku,
    price: variant.price,
    regularPrice:
      variant.originalPrice && variant.originalPrice > variant.price
        ? variant.originalPrice
        : variant.price,
    salePrice:
      variant.originalPrice && variant.originalPrice > variant.price
        ? variant.price
        : null,
    inStock: variant.inStock,
    colorName: variant.colorName ?? product.colorName ?? '',
    colorHex: variant.colorHex ?? product.colorHex ?? '',
  })),
}));

const brands = Array.from(new Set(STORE_PRODUCTS.map((product) => product.brand))).map((name) => ({
  sourceId: slugify(name),
  name,
  slug: slugify(name),
}));

const articles = [
  ...KNOWLEDGE_GUIDES.map((article) => ({
    sourceId: article.id,
    slug: slugify(article.title),
    title: article.title,
    category: 'guide',
    summary: article.summary,
    content: article.bulletPoints,
    imageUrl: '',
  })),
  ...FEATURED_NEWS.map((article) => ({
    sourceId: article.id,
    slug: slugify(article.title),
    title: article.title,
    category: 'news',
    summary: article.summary,
    content: article.content,
    imageUrl: article.imageUrl ?? '',
  })),
];

const exportData = {
  schemaVersion: 1,
  source: 'frontend/src/data',
  generatedAt: new Date().toISOString(),
  categories,
  brands,
  featuredCategories: FEATURED_CATEGORIES_16.map((category) => ({
    id: category.id,
    name: category.name,
    tagline: category.tagline,
    categoryId: category.categoryId ?? category.id,
    routeSegment: category.routeSegment ?? category.id,
    imageUrl:
      category.imageUrl ??
      STORE_PRODUCTS.find((product) => product.categoryId === (category.categoryId ?? category.id))?.imageUrl ??
      '',
  })),
  products,
  articles,
  faqs: STORE_FAQ_ITEMS.map((item) => ({
    question: item.question,
    answer: item.answer,
  })),
};

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(exportData, null, 2)}\n`, 'utf8');
console.log(
  `Exported ${products.length} products, ${categories.length} category terms, ${brands.length} brands and ${articles.length} articles to ${outputPath}`
);
