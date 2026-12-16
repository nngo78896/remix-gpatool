import { STORE_CATEGORIES } from '../data/categories';
import { PUBLIC_IMAGES } from '../data/imageAssets';
import {
  getLiveCategories,
  getLiveProducts,
  isLiveCatalogLoaded,
  PublicCategoryNode,
} from '../data/liveCatalog';
import { STORE_PRODUCTS } from '../data/products';
import { FEATURED_CATEGORIES_16 } from '../data/storeShowcase';
import { CategoryNode, FeaturedCategoryItem, Product, VisualKind } from '../types/store';
import { normalizeVietnameseText } from './formatters';
import { toSeoSlug } from './seoUrls';

export interface CategoryDirectoryItem {
  subCategory: string;
  productCount: number;
  representativeProduct?: Product;
  thumbnailUrl?: string;
  visualKind?: VisualKind;
}

export interface DirectorySubcategorySpec {
  label: string;
  imageUrl?: string;
  visualKind: VisualKind;
  matches: (product: Product) => boolean;
}

export type WeldingSubcategorySpec = DirectorySubcategorySpec;

function textOf(product: Product): string {
  const extraSubs = (product.subCategories ?? []).join(' ');
  return normalizeVietnameseText(
    `${product.name} ${product.subCategory} ${extraSubs} ${product.shortSummary} ${product.description} ${product.showcaseTag ?? ''}`
  );
}

const SUB_FILTER_EQUIVALENTS: Record<string, string[]> = {
  'khoan pin 12v': ['may khoan pin 12v'],
  'may khoan pin 12v': ['khoan pin 12v'],
  'khoan pin 18v': ['may khoan pin 18v'],
  'may khoan pin 18v': ['khoan pin 18v'],
  'khoan pin 20v': ['may khoan pin 20v'],
  'may khoan pin 20v': ['khoan pin 20v'],
  'khoan bua pin': ['may khoan bua dung pin'],
  'may khoan bua dung pin': ['khoan bua pin'],
  'bulong 18v': ['may siet bu long pin 18v', 'may van bu long dung pin'],
  'bulong 20v': ['may siet bu long pin 20v', 'may van bu long dung pin'],
  'may han tig': ['may tig'],
  'may tig': ['may han tig'],
  'day han & que han': ['day han', 'day han co2', 'que han', 'que bu'],
};

export function inferCategoryVisualKind(idOrSlug: string, name = ''): VisualKind {
  const hay = `${idOrSlug} ${name}`.toLowerCase();
  if (hay.includes('han') || hay.includes('hàn') || hay.includes('plasma') || hay.includes('tig') || hay.includes('mig')) {
    return 'welder';
  }
  if (hay.includes('rua') || hay.includes('rửa') || hay.includes('ap luc') || hay.includes('áp lực')) return 'washer';
  if (hay.includes('khi nen') || hay.includes('khí nén') || hay.includes('nen khi') || hay.includes('nén khí')) return 'compressor';
  if (hay.includes('phat dien') || hay.includes('phát điện')) return 'generator';
  if (hay.includes('laser') || hay.includes('do luong') || hay.includes('đo lường') || hay.includes('kiem tra')) return 'laser';
  if (hay.includes('thang')) return 'ladder';
  if (hay.includes('bao ho') || hay.includes('bảo hộ') || hay.includes('an toan') || hay.includes('cách điện')) return 'safety';
  if (hay.includes('cam tay') || hay.includes('cầm tay') || hay.includes('do nghe') || hay.includes('đồ nghề')) return 'handtools';
  if (hay.includes('mai') || hay.includes('mài') || hay.includes('cha nham') || hay.includes('danh bong')) return 'grinder';
  if (hay.includes('cua') || hay.includes('cưa') || hay.includes('cat') || hay.includes('cắt')) return 'saw';
  if (hay.includes('pin')) return 'battery';
  return 'drill';
}

export function findLiveCategoryNode(
  idOrSlug: string,
  categories: PublicCategoryNode[] = getLiveCategories()
): PublicCategoryNode | undefined {
  if (!idOrSlug) return undefined;
  const targetSlug = toSeoSlug(idOrSlug);
  return categories.find(
    (c) =>
      c.id === idOrSlug ||
      c.slug === idOrSlug ||
      toSeoSlug(c.slug) === targetSlug ||
      toSeoSlug(c.name) === targetSlug
  );
}

export function hasCategoryMembership(
  product: Product,
  targetCategoryId: string,
  categories: PublicCategoryNode[] = getLiveCategories()
): boolean {
  const targetNode = findLiveCategoryNode(targetCategoryId, categories);
  const targetIds = new Set<string>([targetCategoryId]);
  if (targetNode) {
    targetIds.add(targetNode.id);
    if (targetNode.slug) targetIds.add(targetNode.slug);
  }

  const assignedIds = [product.categoryId, ...(product.categoryIds ?? [])].filter(Boolean);
  if (assignedIds.some((id) => targetIds.has(id))) return true;

  if (categories.length === 0) return false;
  const byId = new Map(categories.map((c) => [c.id, c]));

  for (const id of assignedIds) {
    let curr = byId.get(id);
    const visited = new Set<string>();
    while (curr?.parentId) {
      if (visited.has(curr.parentId)) break;
      visited.add(curr.parentId);
      if (targetIds.has(curr.parentId)) return true;
      curr = byId.get(curr.parentId);
    }
  }
  return false;
}

export function hasBrandMembership(
  product: Product,
  targetBrandOrSlug: string
): boolean {
  const target = targetBrandOrSlug.trim();
  if (!target || target === 'all') return true;
  const targetSlug = toSeoSlug(target);
  const productBrands = [product.brand, ...(product.brands ?? [])].filter(Boolean);
  return productBrands.some(
    (b) => b.toLowerCase() === target.toLowerCase() || toSeoSlug(b) === targetSlug
  );
}

export function doesProductMatchSubLabel(
  product: Product,
  targetLabel: string,
  categories: PublicCategoryNode[] = getLiveCategories()
): boolean {
  const targetNorm = normalizeVietnameseText(targetLabel);
  const targetSlug = toSeoSlug(targetLabel);
  if (!targetNorm) return false;

  const candidateTerms = new Set<string>([
    targetNorm,
    ...(SUB_FILTER_EQUIVALENTS[targetNorm] ?? []),
  ]);

  const productSubTexts = [product.subCategory, ...(product.subCategories ?? [])]
    .filter(Boolean)
    .map((s) => normalizeVietnameseText(s));
  if (productSubTexts.some((s) => candidateTerms.has(s) || toSeoSlug(s) === targetSlug)) {
    return true;
  }

  const assignedIds = [product.categoryId, ...(product.categoryIds ?? [])].filter(Boolean);
  if (assignedIds.some((id) => id === targetLabel || toSeoSlug(id) === targetSlug)) {
    return true;
  }

  if (categories.length > 0) {
    const byId = new Map(categories.map((c) => [c.id, c]));
    for (const id of assignedIds) {
      let curr = byId.get(id);
      const visited = new Set<string>();
      while (curr) {
        if (visited.has(curr.id)) break;
        visited.add(curr.id);
        const catNorm = normalizeVietnameseText(curr.name);
        if (
          candidateTerms.has(catNorm) ||
          curr.slug === targetSlug ||
          curr.id === targetLabel
        ) {
          return true;
        }
        curr = curr.parentId ? byId.get(curr.parentId) : undefined;
      }
    }
  }

  return false;
}

function hasAny(product: Product, ...terms: string[]): boolean {
  const hay = textOf(product);
  return terms.some((term) => hay.includes(normalizeVietnameseText(term)));
}

export const WELDING_LANDING_SUBCATEGORIES: DirectorySubcategorySpec[] = [
  {
    label: 'Bộ dụng cụ hàn kết hợp',
    imageUrl: PUBLIC_IMAGES.migWelder,
    visualKind: 'welder',
    matches: (p) =>
      p.subCategory === 'Bộ dụng cụ hàn kết hợp' ||
      p.subCategory === 'Máy hàn đa năng & Chuyên dụng',
  },
  {
    label: 'Máy hàn que',
    imageUrl: PUBLIC_IMAGES.stickWelder,
    visualKind: 'welder',
    matches: (p) => p.subCategory === 'Máy hàn que',
  },
  {
    label: 'Máy TIG',
    imageUrl: PUBLIC_IMAGES.tigWelder,
    visualKind: 'welder',
    matches: (p) => p.subCategory === 'Máy hàn TIG' || p.subCategory === 'Máy TIG',
  },
  {
    label: 'Máy hàn MIG',
    imageUrl: PUBLIC_IMAGES.migWelder,
    visualKind: 'welder',
    matches: (p) => p.subCategory === 'Máy hàn MIG',
  },
  {
    label: 'Máy cắt plasma',
    imageUrl: PUBLIC_IMAGES.plasmaCutter,
    visualKind: 'welder',
    matches: (p) => p.subCategory.toLowerCase() === 'máy cắt plasma',
  },
  {
    label: 'Máy hàn cơ',
    imageUrl: PUBLIC_IMAGES.stickWelder,
    visualKind: 'welder',
    matches: (p) => p.subCategory === 'Máy hàn cơ' || p.subCategory === 'Biến thế hàn',
  },
  {
    label: 'Phụ kiện hàn que',
    imageUrl: PUBLIC_IMAGES.weldingAccessories,
    visualKind: 'welding-accessory',
    matches: (p) => p.subCategory === 'Phụ kiện hàn que',
  },
  {
    label: 'Phụ kiện hàn MIG',
    imageUrl: PUBLIC_IMAGES.weldingAccessories,
    visualKind: 'welding-accessory',
    matches: (p) => p.subCategory === 'Phụ kiện hàn MIG',
  },
  {
    label: 'Phụ kiện hàn TIG',
    imageUrl: PUBLIC_IMAGES.tigWelder,
    visualKind: 'welding-accessory',
    matches: (p) => p.subCategory === 'Phụ kiện hàn TIG',
  },
  {
    label: 'Phụ kiện cắt plasma',
    imageUrl: PUBLIC_IMAGES.plasmaCutter,
    visualKind: 'welding-accessory',
    matches: (p) => p.subCategory.toLowerCase() === 'phụ kiện cắt plasma',
  },
  {
    label: 'Nón hàn',
    imageUrl: PUBLIC_IMAGES.weldingAccessories,
    visualKind: 'welding-accessory',
    matches: (p) => p.subCategory === 'Nón hàn',
  },
  {
    label: 'Dây hàn CO2',
    imageUrl: PUBLIC_IMAGES.weldingWire,
    visualKind: 'welding-accessory',
    matches: (p) => p.subCategory === 'Dây hàn CO2',
  },
  {
    label: 'Que hàn',
    imageUrl: PUBLIC_IMAGES.weldingWire,
    visualKind: 'welding-accessory',
    matches: (p) => p.subCategory === 'Que hàn',
  },
  {
    label: 'Que bù',
    imageUrl: PUBLIC_IMAGES.weldingWire,
    visualKind: 'welding-accessory',
    matches: (p) => p.subCategory === 'Que bù',
  },
  {
    label: 'Bộ dụng cụ an toàn khi hàn',
    imageUrl: PUBLIC_IMAGES.weldingAccessories,
    visualKind: 'safety',
    matches: (p) => p.subCategory === 'Bộ dụng cụ an toàn khi hàn',
  },
  {
    label: 'Phụ kiện gió đá',
    imageUrl: PUBLIC_IMAGES.plasmaCutter,
    visualKind: 'welding-accessory',
    matches: (p) => p.subCategory === 'Phụ kiện gió đá',
  },
];

export const CATEGORY_DIRECTORY_SPECS: Record<string, DirectorySubcategorySpec[]> = {
  'may-rua-ap-luc': [
    {
      label: 'Bàn chải làm sạch',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'bàn chải'),
    },
    {
      label: 'Chất tẩy rửa',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'tẩy rửa', 'xà phòng'),
    },
    {
      label: 'Vòi phun chai tạo bọt',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'tạo bọt', 'bọt tuyết'),
    },
    {
      label: 'Phụ kiện ống tưới vườn',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'tưới vườn'),
    },
    {
      label: 'Máy rửa áp lực nước nóng',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'nước nóng'),
    },
    {
      label: 'Vòi phun tia nước, ống dẫn và cuộn dây',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'vòi phun tia nước'),
    },
    {
      label: 'Máy rửa áp lực Karcher',
      imageUrl: PUBLIC_IMAGES.pressureWasher,
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'karcher'),
    },
    {
      label: 'Bộ bảo vệ máy',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'bảo vệ máy'),
    },
    {
      label: 'Dịch vụ vệ sinh sân hiên & WhirlAWays',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'sân hiên', 'whirlaways'),
    },
    {
      label: 'Đầu nối máy rửa áp lực',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'đầu nối'),
    },
    {
      label: 'Ống và cuộn dây máy rửa áp lực',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'ống và cuộn dây', 'cuộn dây'),
    },
    {
      label: 'Vòi phun máy rửa áp lực',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'vòi phun máy rửa'),
    },
    {
      label: 'Máy bơm rửa áp lực',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'máy bơm rửa'),
    },
    {
      label: 'Máy rửa áp lực - Không dây',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && p.powerSource === 'pin',
    },
    {
      label: 'Máy rửa áp lực - Điện',
      imageUrl: PUBLIC_IMAGES.pressureWasher,
      visualKind: 'washer',
      matches: (p) =>
        p.categoryId === 'may-rua-ap-luc' &&
        (p.powerSource === 'dien' || p.subCategory === 'Máy rửa xe cao áp'),
    },
    {
      label: 'Máy rửa áp lực - Xăng',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'chạy xăng', 'áp lực - xăng'),
    },
    {
      label: 'Gậy và giáo',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'gậy và giáo', 'cần nối dài'),
    },
    {
      label: 'Bộ lọc nước',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'lọc nước'),
    },
    {
      label: 'Máy phun nước',
      visualKind: 'washer',
      matches: (p) => p.categoryId === 'may-rua-ap-luc' && hasAny(p, 'máy phun nước'),
    },
  ],

  thang: [
    { label: 'Đệm bọc đầu thang', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'đệm bọc') },
    { label: 'Cây chống tăng xây dựng', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'chống tăng') },
    {
      label: 'Thang chữ A hai mặt',
      visualKind: 'ladder',
      matches: (p) => p.categoryId === 'thang' && hasAny(p, 'chữ a', 'hai mặt', 'thang nhôm rút'),
    },
    {
      label: 'Thang đa năng chữ A & chữ I',
      visualKind: 'ladder',
      matches: (p) => p.categoryId === 'thang' && hasAny(p, 'đa năng', 'chữ i', 'thang công trình'),
    },
    {
      label: 'Thang trượt kéo dài',
      visualKind: 'ladder',
      matches: (p) => p.categoryId === 'thang' && hasAny(p, 'thang trượt', 'trượt'),
    },
    { label: 'Bộ chân đế cao su thay thế', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'chân đế') },
    { label: 'Bánh xe di chuyển thang', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'bánh xe') },
    { label: 'Bộ cân bằng chân thang', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'cân bằng chân') },
    { label: 'Thanh chống lật thang', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'chống lật') },
    { label: 'Thanh giằng ổn định thang', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'thanh giằng') },
    { label: 'Thiết bị nâng hạ', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'nâng hạ') },
    {
      label: 'Thang nhôm gấp đa đoạn',
      visualKind: 'ladder',
      matches: (p) => p.categoryId === 'thang' && hasAny(p, 'gấp 4 đoạn', 'gấp đa đoạn'),
    },
    { label: 'Cây chống đa năng', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'cây chống đa năng') },
    { label: 'Thang kho lấy hàng', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'lấy hàng', 'thang kho') },
    { label: 'Ê tô kẹp ống & Giá đỡ', visualKind: 'handtools', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'kẹp ống') },
    {
      label: 'Thang có bục đứng',
      visualKind: 'ladder',
      matches: (p) => p.categoryId === 'thang' && (p.subCategory === 'Thang nhôm ghế' || hasAny(p, 'bục đứng', 'bản to')),
    },
    { label: 'Ván sàn thao tác', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'ván sàn') },
    { label: 'Giá đỡ tựa cột', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'tựa cột') },
    { label: 'Dây kéo thay thế thang trượt', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'dây kéo') },
    { label: 'Giá treo thang nóc xe', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'nóc xe') },
    { label: 'Hàng rào an toàn', visualKind: 'safety', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'hàng rào') },
    { label: 'Cổng chắn an toàn', visualKind: 'safety', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'cổng chắn') },
    {
      label: 'Bục bước an toàn',
      visualKind: 'ladder',
      matches: (p) => p.categoryId === 'thang' && (p.subCategory === 'Thang nhôm ghế' || hasAny(p, 'bục bước')),
    },
    { label: 'Thang chữ A một mặt', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'một mặt') },
    {
      label: 'Thang nhôm rút gọn',
      visualKind: 'ladder',
      matches: (p) => p.categoryId === 'thang' && (p.subCategory === 'Thang nhôm rút' || hasAny(p, 'rút đơn', 'rút đôi')),
    },
    { label: 'Dây đai chằng buộc thang', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'dây đai') },
    { label: 'Băng dán chống trượt bậc thang', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'băng dán chống trượt') },
    { label: 'Ngàm nối thang giàn giáo', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'ngàm nối') },
    { label: 'Thang giàn giáo chữ A', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'giàn giáo') },
    { label: 'Bàn giàn thao tác di động', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'bàn giàn') },
    { label: 'Khay đựng đồ nghề gắn thang', visualKind: 'ladder', matches: (p) => p.categoryId === 'thang' && hasAny(p, 'khay đựng') },
  ],

  'thiet-bi-kiem-tra-do-luong': [
    { label: 'Máy đo chất lượng không khí', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'chất lượng không khí') },
    { label: 'Máy đo tốc độ gió', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'lưu lượng gió', 'tốc độ gió') },
    { label: 'Máy kiểm tra thiết bị điện', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'kiểm tra thiết bị điện') },
    { label: 'Ampe kìm', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'ampe kìm') },
    { label: 'Kìm đo dòng điện', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'đo dòng điện') },
    { label: 'Thiết bị chẩn đoán lỗi', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'chẩn đoán') },
    { label: 'Lò hiệu chuẩn nhiệt khô', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'nhiệt khô') },
    { label: 'Máy đo điện trở đất', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'điện trở đất') },
    { label: 'Bộ dụng cụ đo Fluke', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'fluke') },
    { label: 'Máy kiểm tra mạng Fluke', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'mạng fluke') },
    { label: 'Máy dò khí gas', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'khí gas') },
    { label: 'Thiết bị đo HVAC', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'hvac', 'âm thanh', 'ánh sáng') },
    { label: 'Camera nội soi & Phụ kiện', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'nội soi') },
    { label: 'Máy đo điện trở cách điện', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'cách điện') },
    { label: 'Thiết bị cân chỉnh Laser', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'cân chỉnh laser') },
    {
      label: 'Thước đo khoảng cách Laser',
      imageUrl: PUBLIC_IMAGES.laserLevel,
      visualKind: 'laser',
      matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && (p.subCategory === 'Thước đo laser' || hasAny(p, 'khoảng cách laser')),
    },
    { label: 'Máy dò rò rỉ', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'rò rỉ') },
    { label: 'Máy dò dây & Bộ phát tín hiệu', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'phát tín hiệu') },
    { label: 'Bể hiệu chuẩn đo lường', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'hiệu chuẩn đo lường') },
    { label: 'Máy đo độ ẩm', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'độ ẩm') },
    { label: 'Thiết bị giám sát & Điều khiển', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'giám sát') },
    { label: 'Máy kiểm tra điện đa năng', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'kiểm tra điện đa năng') },
    { label: 'Đồng hồ vạn năng', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'vạn năng') },
    { label: 'Thiết bị dò mạng', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'dò mạng') },
    { label: 'Máy đo thứ tự pha', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'thứ tự pha') },
    { label: 'Thiết bị kiểm tra ổ cắm điện', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'ổ cắm') },
    { label: 'Máy phân tích chất lượng điện năng', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'điện năng') },
    { label: 'Thiết bị hiệu chuẩn áp suất', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'hiệu chuẩn áp suất') },
    { label: 'Que đo & Đầu dò', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'que đo') },
    { label: 'Thiết bị hiệu chuẩn quy trình', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'quy trình') },
    { label: 'Thiết bị đo bức xạ', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'bức xạ') },
    { label: 'Máy quét nhiệt độ', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'quét nhiệt độ') },
    { label: 'Dây đo kiểm tra', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'dây đo') },
    { label: 'Bộ bơm kiểm tra áp suất', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'bơm kiểm tra') },
    { label: 'Camera chụp ảnh nhiệt', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'ảnh nhiệt') },
    { label: 'Nhiệt kế & Súng đo nhiệt độ', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'nhiệt kế', 'súng đo nhiệt') },
    { label: 'Đèn pin kiểm tra chuyên dụng', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'đèn pin') },
    { label: 'Thiết bị đo độ rung', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'độ rung') },
    { label: 'Bút thử điện không tiếp xúc', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'thử điện áp', 'bút thử điện') },
    { label: 'Máy dò đường dây điện', visualKind: 'laser', matches: (p) => p.categoryId === 'thiet-bi-kiem-tra-do-luong' && hasAny(p, 'dò đường dây') },
  ],

  'dung-cu-khi-nen': [
    { label: 'Máy nén khí 12V', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, '12v') },
    { label: 'Các bộ phận máy nén khí', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'bộ phận máy nén') },
    { label: 'Máy bơm khí nén', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'bơm khí nén') },
    {
      label: 'Máy nén khí',
      visualKind: 'compressor',
      matches: (p) => p.categoryId === 'dung-cu-khi-nen' && p.subCategory === 'Máy nén khí',
    },
    { label: 'Bình chứa khí nén', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'bình chứa') },
    { label: 'Máy sấy khí', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'sấy khí') },
    { label: 'Bộ lọc không khí', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'lọc không khí') },
    {
      label: 'Ống và cuộn khí',
      visualKind: 'compressor',
      matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'dây hơi', 'cuộn dây', 'ống và cuộn'),
    },
    {
      label: 'Phụ kiện dụng cụ khí nén',
      visualKind: 'handtools',
      matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'đồng hồ đo áp', 'phụ kiện'),
    },
    { label: 'Dầu máy nén', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'dầu máy nén') },
    { label: 'Máy nén khí diesel', visualKind: 'generator', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'diesel') },
    {
      label: 'Máy nén khí điện',
      visualKind: 'compressor',
      matches: (p) => p.categoryId === 'dung-cu-khi-nen' && p.subCategory === 'Máy nén khí',
    },
    { label: 'Máy nén khí chạy xăng', visualKind: 'generator', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'chạy xăng') },
    { label: 'Máy nén khí trục vít', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'trục vít') },
    {
      label: 'Máy nén khí giảm tiếng ồn',
      visualKind: 'compressor',
      matches: (p) => p.categoryId === 'dung-cu-khi-nen' && hasAny(p, 'giảm âm', 'không dầu'),
    },
  ],

  'may-phat-dien': [
    { label: 'Máy phát điện dự phòng tự động', visualKind: 'generator', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'dự phòng tự động') },
    { label: 'Máy phát điện diesel', visualKind: 'generator', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'diesel') },
    { label: 'Phụ kiện máy phát điện', visualKind: 'handtools', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'phụ kiện') },
    { label: 'Các bộ phận máy phát điện', visualKind: 'handtools', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'bộ phận') },
    {
      label: 'Máy phát điện',
      visualKind: 'generator',
      matches: (p) => p.categoryId === 'may-phat-dien' && p.subCategory === 'Máy phát điện',
    },
    { label: 'Máy phát điện tháp chiếu sáng', visualKind: 'generator', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'tháp chiếu sáng') },
    { label: 'Máy phát điện chuyên dụng cho mỏ', visualKind: 'generator', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'cho mỏ') },
    { label: 'Ổ cắm & Dây nối dài', visualKind: 'handtools', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'ổ cắm', 'nối dài') },
    {
      label: 'Máy phát điện chạy xăng',
      visualKind: 'generator',
      matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'chạy xăng'),
    },
    { label: 'Máy phát điện cắm trại di động', visualKind: 'generator', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'cắm trại') },
    {
      label: 'Máy phát điện im lặng',
      visualKind: 'generator',
      matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'inverter', 'chống ồn', 'im lặng'),
    },
    { label: 'Máy phát điện một pha', visualKind: 'generator', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'một pha', '220v') },
    { label: 'Trạm điện mặt trời và pin', visualKind: 'battery', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'mặt trời', 'trạm điện') },
    { label: 'Máy phát điện ba pha', visualKind: 'generator', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'ba pha', '380v') },
    { label: 'Máy phát điện hàn', visualKind: 'welder', matches: (p) => p.categoryId === 'may-phat-dien' && hasAny(p, 'phát điện hàn') },
  ],

  'dung-cu-cam-tay': [
    { label: 'Xà Beng', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'xà beng') },
    { label: 'Bút Thử Điện', visualKind: 'laser', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'bút thử điện') },
    { label: 'Bao Tay', visualKind: 'safety', matches: (p) => (p.categoryId === 'dung-cu-cam-tay' || p.categoryId === 'bao-ho-lao-dong') && hasAny(p, 'bao tay', 'găng tay') },
    { label: 'Cây Sủi Sơn', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'sủi sơn') },
    { label: 'Bình Châm Nhớt', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'châm nhớt') },
    { label: 'Bay Xây Dựng', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'bay') },
    { label: 'Chổi Quét Sơn', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'quét sơn') },
    { label: 'Bào gỗ', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'bào gỗ', 'máy bào') },
    { label: 'Bơm Hơi Cầm Tay', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'bơm hơi cầm tay') },
    { label: 'Dụng Cụ Dũa', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'dũa') },
    { label: 'Bút dò điện', visualKind: 'laser', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'bút dò điện', 'bút thử điện') },
    { label: 'Khẩu Trang, Mặt Nạ', visualKind: 'safety', matches: (p) => (p.categoryId === 'dung-cu-cam-tay' || p.categoryId === 'bao-ho-lao-dong') && hasAny(p, 'khẩu trang', 'mặt nạ') },
    { label: 'Bàn Cắt Gạch', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'bàn cắt gạch') },
    {
      label: 'Kìm',
      imageUrl: PUBLIC_IMAGES.handToolSet,
      visualKind: 'handtools',
      matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'kìm'),
    },
    { label: 'Búa Cầm Tay', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'búa') },
    {
      label: 'Tua Vít',
      imageUrl: PUBLIC_IMAGES.handToolSet,
      visualKind: 'handtools',
      matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'tua vít'),
    },
    {
      label: 'Dụng cụ tổng hợp',
      imageUrl: PUBLIC_IMAGES.handToolSet,
      visualKind: 'handtools',
      matches: (p) =>
        p.categoryId === 'dung-cu-cam-tay' &&
        (p.subCategory === 'Bộ tuýp cờ lê' ||
          p.subCategory === 'Bộ dụng cụ sửa chữa' ||
          p.subCategory === 'Dụng cụ cầm tay tổng hợp' ||
          p.subCategory === 'Dụng cụ cơ khí' ||
          p.subCategory === 'Hộp đồ nghề' ||
          p.subCategory === 'Thiết bị bảo quản đồ nghề'),
    },
    { label: 'Dụng Cụ Đục', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'đục') },
    { label: 'Bộ đóng số, đóng chữ', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'đóng số', 'đóng chữ') },
    { label: 'Dụng Cụ Hít Kính', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'hít kính') },
    { label: 'Dụng Cụ Kết Dính', visualKind: 'handtools', matches: (p) => p.categoryId === 'dung-cu-cam-tay' && hasAny(p, 'súng bắn keo', 'kết dính') },
  ],

  'dung-cu-dung-dien': [
    { label: 'Motor Điện', visualKind: 'generator', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'motor') },
    { label: 'Máy Phun Sơn Dùng Điện', visualKind: 'vacuum', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'phun sơn') },
    { label: 'Máy Đục Bê Tông', visualKind: 'demolition', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'đục bê tông') },
    { label: 'Máy Thổi Bụi', visualKind: 'vacuum', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'thổi bụi') },
    { label: 'Máy Vặn Bu Lông', visualKind: 'impact-wrench', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'vặn bu lông') },
    { label: 'Quạt Công Nghiệp', visualKind: 'vacuum', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'quạt công nghiệp') },
    { label: 'Dụng Cụ Điện Đa Năng', visualKind: 'drill', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'điện đa năng') },
    { label: 'Máy Khoan Rút Lõi Bê Tông', visualKind: 'drill', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'rút lõi') },
    { label: 'Máy Trộn Sơn', visualKind: 'drill', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'trộn sơn') },
    {
      label: 'Máy Khoan',
      imageUrl: PUBLIC_IMAGES.cordlessDrill,
      visualKind: 'drill',
      matches: (p) => p.categoryId === 'dung-cu-dung-dien' && (p.subCategory === 'Khoan động lực' || p.subCategory === 'Máy khoan chuyên dụng'),
    },
    { label: 'Máy Cắt', visualKind: 'chop-saw', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && (p.subCategory === 'Máy cắt sắt' || p.subCategory === 'Máy cắt chuyên dụng') },
    {
      label: 'Máy Mài',
      imageUrl: PUBLIC_IMAGES.angleGrinder,
      visualKind: 'grinder',
      matches: (p) => p.categoryId === 'dung-cu-dung-dien' && (p.subCategory === 'Máy mài góc' || p.subCategory === 'Máy mài chuyên dụng'),
    },
    { label: 'Máy Đánh Bóng', visualKind: 'grinder', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'đánh bóng') },
    { label: 'Máy Chà Nhám', visualKind: 'grinder', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'chà nhám') },
    { label: 'Máy Bào', visualKind: 'saw', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'máy bào') },
    { label: 'Máy Cưa', visualKind: 'saw', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'máy cưa') },
    { label: 'Máy Phay', visualKind: 'saw', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'máy phay') },
    { label: 'Máy Thổi Hơi Nóng', visualKind: 'vacuum', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'thổi hơi nóng') },
    { label: 'Máy Vặn Vít', visualKind: 'drill', matches: (p) => p.categoryId === 'dung-cu-dung-dien' && hasAny(p, 'vặn vít') },
  ],

  'dung-cu-dung-pin': [
    { label: 'Máy Bơm Hơi Dùng Pin', visualKind: 'compressor', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'bơm hơi') },
    { label: 'Loa Công Trường', visualKind: 'battery', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'loa công trường') },
    { label: 'Máy Bắn Đinh Dùng Pin', visualKind: 'drill', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'bắn đinh') },
    { label: 'Máy Ốp Gạch Pin', visualKind: 'laser', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'ốp gạch') },
    { label: 'Quạt Dùng Pin', visualKind: 'battery', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'quạt dùng pin') },
    {
      label: 'Máy Khoan Pin',
      imageUrl: PUBLIC_IMAGES.cordlessDrill,
      visualKind: 'drill',
      matches: (p) => p.categoryId === 'dung-cu-dung-pin' && (p.subCategory === 'Khoan pin không chổi than' || hasAny(p, 'máy khoan')),
    },
    { label: 'Máy Xịt Rửa Áp Lực Dùng Pin', visualKind: 'washer', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'xịt rửa') },
    { label: 'Máy Thủy Lực Dùng Pin', visualKind: 'impact-wrench', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'thủy lực') },
    { label: 'Máy Đánh Bóng Pin', visualKind: 'grinder', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'đánh bóng') },
    { label: 'Máy Thổi Nóng Dùng Pin', visualKind: 'vacuum', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'thổi nóng') },
    { label: 'Máy Mài Dùng Pin', visualKind: 'grinder', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'máy mài') },
    {
      label: 'Máy Vặn Bu Lông Dùng Pin',
      visualKind: 'impact-wrench',
      matches: (p) => p.categoryId === 'dung-cu-dung-pin' && (p.subCategory === 'Máy siết bu lông' || hasAny(p, 'bu lông')),
    },
    { label: 'Máy Vặn Vít Dùng Pin', visualKind: 'drill', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'vặn vít') },
    { label: 'Máy Cắt Cỏ Chạy Pin', visualKind: 'garden', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'cắt cỏ') },
    { label: 'Máy Thổi Bụi Chạy Pin', visualKind: 'vacuum', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'thổi bụi') },
    {
      label: 'Máy Hút Bụi Dùng Pin',
      visualKind: 'vacuum',
      matches: (p) => p.categoryId === 'dung-cu-dung-pin' && p.subCategory === 'Máy hút bụi công nghiệp',
    },
    { label: 'Máy Tỉa Hàng Rào Chạy Pin', visualKind: 'garden', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'hàng rào') },
    { label: 'Máy Phay Dùng Pin', visualKind: 'saw', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'máy phay') },
    { label: 'Máy Cắt Cây Cảnh Chạy Pin', visualKind: 'garden', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && (p.subCategory === 'Dụng cụ làm vườn' || hasAny(p, 'tỉa cành', 'cây cảnh')) },
    { label: 'Máy Chà Nhám Pin', visualKind: 'grinder', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'chà nhám') },
    { label: 'Máy Cưa Chạy Pin', visualKind: 'saw', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && (p.subCategory === 'Dụng cụ làm vườn' || hasAny(p, 'máy cưa')) },
    { label: 'Máy Cắt Dùng Pin', visualKind: 'chop-saw', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'máy cắt dùng pin') },
    {
      label: 'Phụ Kiện Pin & Bộ Sạc',
      visualKind: 'battery',
      matches: (p) => p.categoryId === 'dung-cu-dung-pin' && (p.subCategory === 'Pin & Sạc' || p.subCategory === 'Phụ kiện khoan'),
    },
    { label: 'Đèn LED Dùng Pin', visualKind: 'battery', matches: (p) => p.categoryId === 'dung-cu-dung-pin' && hasAny(p, 'đèn led') },
  ],

  'bao-ho-lao-dong': [
    {
      label: 'Dụng cụ cách điện',
      visualKind: 'safety',
      matches: (p) => p.categoryId === 'bao-ho-lao-dong' && p.subCategory === 'Dụng cụ cách điện',
    },
    {
      label: 'Kính Bảo Hộ',
      visualKind: 'safety',
      matches: (p) => p.categoryId === 'bao-ho-lao-dong' && hasAny(p, 'kính bảo hộ'),
    },
    {
      label: 'Giày Bảo Hộ',
      visualKind: 'safety',
      matches: (p) => p.categoryId === 'bao-ho-lao-dong' && hasAny(p, 'giày bảo hộ'),
    },
    {
      label: 'Găng Tay Bảo Hộ',
      visualKind: 'safety',
      matches: (p) => p.categoryId === 'bao-ho-lao-dong' && hasAny(p, 'găng tay', 'bao tay'),
    },
    {
      label: 'Nón bảo hộ',
      visualKind: 'safety',
      matches: (p) => p.categoryId === 'bao-ho-lao-dong' && hasAny(p, 'nón bảo hộ'),
    },
  ],

  'may-can-bang-laser': [
    { label: 'Máy dò góc', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'dò góc') },
    { label: 'Pin', visualKind: 'battery', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'pin dự phòng', 'pin 4000mah') },
    { label: 'Bộ sạc', visualKind: 'battery', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'bộ sạc') },
    { label: 'Máy đo góc kỹ thuật số', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'đo góc kỹ thuật số') },
    { label: 'Mức độ Dumpy', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'dumpy', 'thủy bình') },
    { label: 'Máy dò laser', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'máy dò laser') },
    { label: 'Máy đo khoảng cách bằng laser', visualKind: 'laser', matches: (p) => (p.categoryId === 'may-can-bang-laser' || p.categoryId === 'thiet-bi-kiem-tra-do-luong') && hasAny(p, 'đo khoảng cách') },
    { label: 'Cột Laser', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'cột laser') },
    { label: 'Mục tiêu Laser', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'mục tiêu laser') },
    { label: 'Gậy đo độ cao', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'gậy đo độ cao') },
    {
      label: 'Máy cân bằng laser dạng đường thẳng',
      imageUrl: PUBLIC_IMAGES.laserLevel,
      visualKind: 'laser',
      matches: (p) => p.categoryId === 'may-can-bang-laser' && p.subCategory === 'Máy laser tia xanh',
    },
    { label: 'Bánh xe đo', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'bánh xe đo') },
    { label: 'Máy cân bằng laser ống', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'laser ống') },
    { label: 'Máy cân bằng laser điểm', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'laser điểm') },
    { label: 'Máy cân bằng laser xoay', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'laser xoay') },
    { label: 'Kính bảo hộ và kính mắt', visualKind: 'safety', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'kính bảo hộ') },
    { label: 'Thước thủy', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'thước thủy') },
    { label: 'Chân máy', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'chân máy', 'tripod') },
    { label: 'Giá treo tường', visualKind: 'laser', matches: (p) => p.categoryId === 'may-can-bang-laser' && hasAny(p, 'giá treo tường', 'đế hít') },
  ],
};

const FEATURED_TO_DIRECTORY_KEY: Record<string, string> = {
  'may-han': 'may-han-phu-kien',
  'may-han-phu-kien': 'may-han-phu-kien',
  'may-rua-xe': 'may-rua-ap-luc',
  'may-rua-ap-luc': 'may-rua-ap-luc',
  'may-nen-khi': 'dung-cu-khi-nen',
  'dung-cu-khi-nen': 'dung-cu-khi-nen',
  'may-laser': 'may-can-bang-laser',
  'may-can-bang-laser': 'may-can-bang-laser',
  'thang-nhom': 'thang',
  thang: 'thang',
  'do-nghe': 'dung-cu-cam-tay',
  'dung-cu-cam-tay': 'dung-cu-cam-tay',
  'may-phat-dien': 'may-phat-dien',
  'thiet-bi-kiem-tra-do-luong': 'thiet-bi-kiem-tra-do-luong',
  'dung-cu-dung-dien': 'dung-cu-dung-dien',
  'dung-cu-dung-pin': 'dung-cu-dung-pin',
  'bao-ho-lao-dong': 'bao-ho-lao-dong',
};

const ALL_DIRECTORY_SPECS: DirectorySubcategorySpec[] = [
  ...WELDING_LANDING_SUBCATEGORIES,
  ...Object.values(CATEGORY_DIRECTORY_SPECS).flat(),
];

const EXTRA_WELDING_GROUP_LABELS = ['Máy hàn TIG', 'Phụ kiện máy hàn', 'Dây hàn'] as const;

export function isWeldingCategory(featuredCategory?: FeaturedCategoryItem | null): boolean {
  if (!featuredCategory) return false;
  return (
    featuredCategory.id === 'may-han' ||
    featuredCategory.id === 'may-han-phu-kien'
  );
}

export function resolveWeldingSubCategorySlug(slugSegment: string): string | undefined {
  const normalizedSlug = toSeoSlug(slugSegment);
  const matchedSpec = WELDING_LANDING_SUBCATEGORIES.find(
    (spec) => toSeoSlug(spec.label) === normalizedSlug
  );
  if (matchedSpec) return matchedSpec.label;

  return EXTRA_WELDING_GROUP_LABELS.find(
    (label) => toSeoSlug(label) === normalizedSlug
  );
}

export function resolveCategorySubCategorySlug(
  categoryId: string,
  slugSegment: string,
  productsPool: Product[] = getLiveProducts(),
  categoriesPool: PublicCategoryNode[] = getLiveCategories()
): string | undefined {
  const normalizedSlug = toSeoSlug(slugSegment);
  if (categoryId === 'may-han-phu-kien') {
    const weldingMatch = resolveWeldingSubCategorySlug(slugSegment);
    if (weldingMatch) return weldingMatch;
  }

  const specs = CATEGORY_DIRECTORY_SPECS[categoryId] ?? [];
  const matchedSpec = specs.find((spec) => toSeoSlug(spec.label) === normalizedSlug);
  if (matchedSpec) return matchedSpec.label;

  const catMatch = categoriesPool.find(
    (c) => c.level >= 2 && (c.slug === normalizedSlug || toSeoSlug(c.name) === normalizedSlug)
  );
  if (catMatch) return catMatch.name;

  const productMatch = productsPool.find(
    (item) =>
      hasCategoryMembership(item, categoryId, categoriesPool) &&
      (toSeoSlug(item.subCategory) === normalizedSlug ||
        (item.subCategories ?? []).some((sub) => toSeoSlug(sub) === normalizedSlug))
  );
  if (productMatch) {
    return (
      (productMatch.subCategories ?? []).find((sub) => toSeoSlug(sub) === normalizedSlug) ??
      productMatch.subCategory
    );
  }
  return undefined;
}

export function matchesCategorySubFilter(
  product: Product,
  selectedSubCategory: string,
  categoriesPool: PublicCategoryNode[] = getLiveCategories()
): boolean {
  if (!selectedSubCategory) return true;
  const trimmed = selectedSubCategory.trim();

  if (doesProductMatchSubLabel(product, trimmed, categoriesPool)) {
    return true;
  }

  if (trimmed === 'Phụ kiện máy hàn') {
    return (
      hasCategoryMembership(product, 'may-han-phu-kien', categoriesPool) &&
      product.featuredGroup === 'phu-kien-may-han'
    );
  }
  if (trimmed === 'Dây hàn') {
    return ['Dây hàn CO2', 'Que hàn', 'Que bù'].some(
      (label) =>
        product.subCategory === label || (product.subCategories ?? []).includes(label)
    );
  }

  const normalizedTarget = normalizeVietnameseText(trimmed);

  // Kiểm tra trên mọi nhóm danh mục mà sản phẩm đã được tick
  for (const [dirKey, specs] of Object.entries(CATEGORY_DIRECTORY_SPECS)) {
    const belongs =
      hasCategoryMembership(product, dirKey, categoriesPool) ||
      (dirKey === 'bao-ho-lao-dong' &&
        hasCategoryMembership(product, 'dung-cu-cam-tay', categoriesPool)) ||
      (dirKey === 'thiet-bi-kiem-tra-do-luong' &&
        hasCategoryMembership(product, 'may-can-bang-laser', categoriesPool));
    if (!belongs) continue;
    const spec = specs.find((item) => normalizeVietnameseText(item.label) === normalizedTarget);
    if (spec) {
      const viewProduct =
        product.categoryId === dirKey ? product : { ...product, categoryId: dirKey };
      if (spec.matches(viewProduct)) return true;
    }
  }

  const fallbackSpec = ALL_DIRECTORY_SPECS.find(
    (item) => normalizeVietnameseText(item.label) === normalizedTarget
  );
  if (fallbackSpec) {
    return fallbackSpec.matches(product);
  }

  return false;
}

export function getCategoryProducts(
  featuredCategory: FeaturedCategoryItem,
  productsPool: Product[] = getLiveProducts(),
  categoriesPool: PublicCategoryNode[] = getLiveCategories()
): Product[] {
  const pool = productsPool.length > 0 ? productsPool : STORE_PRODUCTS;

  if (featuredCategory.id === 'tat-ca-ket-qua') {
    return pool;
  }
  if (featuredCategory.id === 'deal-hoi-hom-nay') {
    return pool.filter(
      (product) =>
        product.isDailyDeal ||
        (product.originalPrice !== undefined && product.originalPrice > product.price)
    );
  }
  if (featuredCategory.id === 'combo-gia-tot') {
    return pool.filter(
      (product) =>
        product.isCombo ||
        (hasCategoryMembership(product, 'dung-cu-dung-pin', categoriesPool) &&
          product.variants.some(
            (variant) =>
              variant.label.toLowerCase().includes('bộ') ||
              variant.label.toLowerCase().includes('combo')
          ))
    );
  }
  if (featuredCategory.id === 'do-nghe') {
    return pool.filter(
      (product) =>
        product.featuredGroup === 'do-nghe' ||
        product.featuredGroup === 'thang-nhom' ||
        hasCategoryMembership(product, 'dung-cu-cam-tay', categoriesPool) ||
        hasCategoryMembership(product, 'thiet-bi-kiem-tra-do-luong', categoriesPool)
    );
  }

  if (featuredCategory.id === 'may-han') {
    return pool.filter(
      (product) =>
        product.featuredGroup === 'may-han' ||
        product.featuredGroup === 'phu-kien-may-han' ||
        hasCategoryMembership(product, 'may-han-phu-kien', categoriesPool)
    );
  }

  // Nếu featuredCategory là danh mục cấp 1 chuẩn (id trùng categoryId), lấy tất cả sản phẩm thuộc nhánh đó (bao gồm đa danh mục & danh mục con)
  if (
    featuredCategory.categoryId &&
    featuredCategory.id === featuredCategory.categoryId
  ) {
    return pool.filter(
      (product) =>
        product.featuredGroup === featuredCategory.id ||
        hasCategoryMembership(product, featuredCategory.categoryId!, categoriesPool)
    );
  }

  // Nếu là chuyên mục nổi bật (VD: may-khoan-pin, may-siet-bulong, may-rua-xe, pin-va-sac...)
  const matched = pool.filter((product) => {
    if (product.featuredGroup === featuredCategory.id) return true;
    if (doesProductMatchSubLabel(product, featuredCategory.name, categoriesPool)) return true;
    if (featuredCategory.routeSegment) {
      const routeLabel = featuredCategory.routeSegment.replace(/[-_]+/g, ' ');
      if (doesProductMatchSubLabel(product, routeLabel, categoriesPool)) return true;
    }
    return false;
  });

  if (matched.length > 0) return matched;
  if (featuredCategory.categoryId) {
    return pool.filter((product) =>
      hasCategoryMembership(product, featuredCategory.categoryId!, categoriesPool)
    );
  }
  return pool;
}

function buildDirectoryFromSpecs(
  specs: DirectorySubcategorySpec[],
  pool: Product[],
  directoryKey?: string,
  categoriesPool: PublicCategoryNode[] = getLiveCategories()
): CategoryDirectoryItem[] {
  const byId = new Map(categoriesPool.map((c) => [c.id, c]));
  const hasAncestor = (cat: PublicCategoryNode, rootId: string): boolean => {
    let curr: PublicCategoryNode | undefined = cat;
    const visited = new Set<string>();
    while (curr?.parentId) {
      if (visited.has(curr.parentId)) break;
      visited.add(curr.parentId);
      if (curr.parentId === rootId) return true;
      curr = byId.get(curr.parentId);
    }
    return false;
  };

  const liveChildren =
    directoryKey && categoriesPool.length > 0
      ? categoriesPool.filter((c) => c.level >= 2 && hasAncestor(c, directoryKey))
      : [];
  const hasSeededLiveTree =
    Boolean(directoryKey) &&
    liveChildren.some((c) => c.id.startsWith(`${directoryKey}__`));
  const liveById = new Map(liveChildren.map((c) => [c.id, c]));
  const liveBySlug = new Map(liveChildren.map((c) => [toSeoSlug(c.name), c]));

  const items: CategoryDirectoryItem[] = [];
  const usedLabels = new Set<string>();

  for (const spec of specs) {
    const expectedId = directoryKey ? `${directoryKey}__${toSeoSlug(spec.label)}` : '';
    const liveMatch =
      (expectedId ? liveById.get(expectedId) : undefined) ??
      liveBySlug.get(toSeoSlug(spec.label));

    // Nếu cây danh mục đã đồng bộ từ Admin mà mục con này bị ẩn/xóa thì bỏ qua trên Storefront
    if (hasSeededLiveTree && !liveMatch) {
      continue;
    }

    const displayLabel = liveMatch?.name || spec.label;
    const matched = pool.filter((product) => {
      if (liveMatch && hasCategoryMembership(product, liveMatch.id, categoriesPool)) return true;
      if (doesProductMatchSubLabel(product, displayLabel, categoriesPool)) return true;
      if (displayLabel !== spec.label && doesProductMatchSubLabel(product, spec.label, categoriesPool)) {
        return true;
      }
      const viewProduct =
        directoryKey && hasCategoryMembership(product, directoryKey, categoriesPool)
          ? { ...product, categoryId: directoryKey }
          : product;
      return spec.matches(viewProduct);
    });
    const representativeProduct =
      matched.find((product) => Boolean(product.imageUrl)) ?? matched[0];
    usedLabels.add(toSeoSlug(displayLabel));
    items.push({
      subCategory: displayLabel,
      productCount: matched.length,
      representativeProduct,
      thumbnailUrl: liveMatch?.imageUrl || spec.imageUrl,
      visualKind: spec.visualKind,
    });
  }

  // Bổ sung tất cả các danh mục con cấp 2 / cấp 3 thêm mới từ Admin (hiển thị cả khi có 0 sản phẩm)
  if (directoryKey && liveChildren.length > 0) {
    const extraDynamicCategories = liveChildren.filter(
      (cat) => !usedLabels.has(toSeoSlug(cat.name))
    );

    for (const dynCat of extraDynamicCategories) {
      const matched = pool.filter(
        (product) =>
          hasCategoryMembership(product, dynCat.id, categoriesPool) ||
          doesProductMatchSubLabel(product, dynCat.name, categoriesPool)
      );
      const representativeProduct =
        matched.find((product) => Boolean(product.imageUrl)) ?? matched[0];
      usedLabels.add(toSeoSlug(dynCat.name));
      items.push({
        subCategory: dynCat.name,
        productCount: matched.length,
        representativeProduct,
        thumbnailUrl: dynCat.imageUrl || representativeProduct?.imageUrl,
        visualKind:
          representativeProduct?.visualKind ??
          inferCategoryVisualKind(dynCat.slug, dynCat.name),
      });
    }
  }

  return items;
}

export function buildWeldingDirectoryItems(
  products: Product[],
  productsPool: Product[] = getLiveProducts(),
  categoriesPool: PublicCategoryNode[] = getLiveCategories()
): CategoryDirectoryItem[] {
  const sourcePool = productsPool.length > 0 ? productsPool : STORE_PRODUCTS;
  const weldingPool =
    products.length > 0
      ? products
      : sourcePool.filter((p) => hasCategoryMembership(p, 'may-han-phu-kien', categoriesPool));

  return buildDirectoryFromSpecs(
    WELDING_LANDING_SUBCATEGORIES,
    weldingPool,
    'may-han-phu-kien',
    categoriesPool
  );
}

export function buildCategoryDirectoryItems(products: Product[]): CategoryDirectoryItem[] {
  const grouped = new Map<string, Product[]>();
  products.forEach((product) => {
    const subCategory = product.subCategory.trim();
    if (!subCategory) return;
    grouped.set(subCategory, [...(grouped.get(subCategory) ?? []), product]);
  });

  return Array.from(grouped, ([subCategory, items]) => ({
    subCategory,
    productCount: items.length,
    representativeProduct:
      items.find((product) => Boolean(product.imageUrl)) ?? items[0],
  }));
}

export function buildDirectoryItemsForCategory(
  featuredCategory: FeaturedCategoryItem,
  categoryProducts: Product[],
  productsPool: Product[] = getLiveProducts(),
  categoriesPool: PublicCategoryNode[] = getLiveCategories()
): CategoryDirectoryItem[] {
  if (isWeldingCategory(featuredCategory)) {
    return buildWeldingDirectoryItems(categoryProducts, productsPool, categoriesPool);
  }

  const sourcePool = productsPool.length > 0 ? productsPool : STORE_PRODUCTS;
  const directoryKey = FEATURED_TO_DIRECTORY_KEY[featuredCategory.id];
  const specs = directoryKey ? CATEGORY_DIRECTORY_SPECS[directoryKey] : undefined;
  if (specs && specs.length > 0 && directoryKey) {
    const categoryProductIds = new Set(categoryProducts.map((p) => p.id));
    const pool =
      directoryKey === 'dung-cu-cam-tay'
        ? sourcePool.filter(
            (p) =>
              hasCategoryMembership(p, 'dung-cu-cam-tay', categoriesPool) ||
              hasCategoryMembership(p, 'bao-ho-lao-dong', categoriesPool) ||
              categoryProductIds.has(p.id)
          )
        : sourcePool.filter(
            (p) =>
              hasCategoryMembership(p, directoryKey, categoriesPool) ||
              categoryProductIds.has(p.id)
          );
    return buildDirectoryFromSpecs(specs, pool, directoryKey, categoriesPool);
  }

  // Hỗ trợ danh mục cấp 1 mới tạo từ Admin (chưa có CATEGORY_DIRECTORY_SPECS)
  const targetRootId = featuredCategory.categoryId ?? featuredCategory.id;
  const rootNode = findLiveCategoryNode(targetRootId, categoriesPool);
  if (rootNode) {
    const byId = new Map(categoriesPool.map((c) => [c.id, c]));
    const hasAncestor = (cat: PublicCategoryNode, rootId: string): boolean => {
      let curr: PublicCategoryNode | undefined = cat;
      const visited = new Set<string>();
      while (curr?.parentId) {
        if (visited.has(curr.parentId)) break;
        visited.add(curr.parentId);
        if (curr.parentId === rootId) return true;
        curr = byId.get(curr.parentId);
      }
      return false;
    };

    const childNodes = categoriesPool.filter(
      (c) => c.level >= 2 && hasAncestor(c, rootNode.id)
    );
    const dynamicItems: CategoryDirectoryItem[] = childNodes.map((child) => {
      const matched = sourcePool.filter(
        (p) =>
          hasCategoryMembership(p, child.id, categoriesPool) ||
          doesProductMatchSubLabel(p, child.name, categoriesPool)
      );
      const rep = matched.find((p) => Boolean(p.imageUrl)) ?? matched[0];
      return {
        subCategory: child.name,
        productCount: matched.length,
        representativeProduct: rep,
        thumbnailUrl: child.imageUrl || rep?.imageUrl,
        visualKind: rep?.visualKind ?? inferCategoryVisualKind(child.slug, child.name),
      };
    });

    const seen = new Set(dynamicItems.map((item) => toSeoSlug(item.subCategory)));
    for (const item of buildCategoryDirectoryItems(categoryProducts)) {
      if (!seen.has(toSeoSlug(item.subCategory))) {
        seen.add(toSeoSlug(item.subCategory));
        dynamicItems.push(item);
      }
    }
    if (dynamicItems.length > 0) return dynamicItems;
  }

  return buildCategoryDirectoryItems(categoryProducts);
}

export function buildMergedStoreCategories(
  liveCategories: PublicCategoryNode[] = getLiveCategories(),
  loaded: boolean = isLiveCatalogLoaded()
): CategoryNode[] {
  const hasLiveRootNodes = loaded && liveCategories.some((c) => c.level === 1);
  if (!hasLiveRootNodes) {
    return STORE_CATEGORIES;
  }

  const byId = new Map(liveCategories.map((c) => [c.id, c]));
  const liveRoots = liveCategories
    .filter((c) => c.level === 1 && c.id !== 'mua-sam-theo-thuong-hieu')
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

  const hasAncestor = (cat: PublicCategoryNode, rootId: string): boolean => {
    let curr: PublicCategoryNode | undefined = cat;
    const visited = new Set<string>();
    while (curr?.parentId) {
      if (visited.has(curr.parentId)) break;
      visited.add(curr.parentId);
      if (curr.parentId === rootId) return true;
      curr = byId.get(curr.parentId);
    }
    return false;
  };

  const brandRoot = STORE_CATEGORIES.find((c) => c.id === 'mua-sam-theo-thuong-hieu');
  const staticById = new Map(
    STORE_CATEGORIES.filter((c) => c.id !== 'mua-sam-theo-thuong-hieu').map((c) => [c.id, c])
  );
  const staticBySlug = new Map(
    STORE_CATEGORIES.filter((c) => c.id !== 'mua-sam-theo-thuong-hieu').map((c) => [
      toSeoSlug(c.id),
      c,
    ])
  );

  const mergedNonBrand: CategoryNode[] = [];

  for (const liveRoot of liveRoots) {
    const staticMatch =
      staticById.get(liveRoot.id) ?? staticBySlug.get(toSeoSlug(liveRoot.slug || liveRoot.id));
    const childNodes = liveCategories.filter(
      (c) => c.level >= 2 && hasAncestor(c, liveRoot.id)
    );
    const childBySlug = new Map(childNodes.map((c) => [toSeoSlug(c.name), c]));

    if (staticMatch) {
      const existingLabels = new Set<string>();
      const updatedSubGroups = staticMatch.subGroups.map((group) => ({
        ...group,
        items: group.items.map((item) => {
          existingLabels.add(toSeoSlug(item.label));
          if (item.subCategory) existingLabels.add(toSeoSlug(item.subCategory));
          const childMatch =
            childNodes.find((c) => c.id === `${staticMatch.id}__${toSeoSlug(item.label)}`) ??
            childBySlug.get(toSeoSlug(item.label)) ??
            (item.subCategory ? childBySlug.get(toSeoSlug(item.subCategory)) : undefined);
          return childMatch
            ? {
                ...item,
                imageUrl: childMatch.imageUrl || item.imageUrl,
              }
            : item;
        }),
      }));

      // Bổ sung các danh mục con cấp 2 mới tạo thêm vào Mega-Menu của danh mục gốc
      const extraChildren = childNodes.filter(
        (c) => c.level === 2 && !c.id.startsWith(`${staticMatch.id}__`) && !existingLabels.has(toSeoSlug(c.name))
      );
      if (extraChildren.length > 0) {
        const extraItems = extraChildren.map((child) => ({
          label: child.name,
          subtitle: child.description || `Xem ${child.name}`,
          subCategory: child.name,
          visualKind: inferCategoryVisualKind(child.slug, child.name),
          imageUrl: child.imageUrl,
        }));
        if (updatedSubGroups.length > 0) {
          updatedSubGroups[0] = {
            ...updatedSubGroups[0],
            items: [...updatedSubGroups[0].items, ...extraItems],
          };
        } else {
          updatedSubGroups.push({
            title: `Nhóm ${liveRoot.name}`,
            items: extraItems,
          });
        }
      }

      mergedNonBrand.push({
        ...staticMatch,
        slug: liveRoot.slug || staticMatch.id,
        name: liveRoot.name || staticMatch.name,
        shortName: liveRoot.name || staticMatch.shortName,
        description: liveRoot.description || staticMatch.description,
        subGroups: updatedSubGroups,
      });
    } else {
      const level2Or3 = childNodes.length > 0 ? childNodes : [];
      mergedNonBrand.push({
        id: liveRoot.id,
        slug: liveRoot.slug,
        name: liveRoot.name,
        shortName: liveRoot.name,
        description: liveRoot.description || `Danh mục ${liveRoot.name} chính hãng tại GPA Tools.`,
        visualKind: inferCategoryVisualKind(liveRoot.slug, liveRoot.name),
        subGroups:
          level2Or3.length > 0
            ? [
                {
                  title: `Danh mục ${liveRoot.name}`,
                  items: level2Or3.map((child) => ({
                    label: child.name,
                    subtitle: child.description || undefined,
                    subCategory: child.name,
                    visualKind: inferCategoryVisualKind(child.slug, child.name),
                    imageUrl: child.imageUrl,
                  })),
                },
              ]
            : [],
        featuredBrands: [],
        priceBrackets: [],
      });
    }
  }

  return brandRoot ? [brandRoot, ...mergedNonBrand] : mergedNonBrand;
}

export function buildMergedFeaturedCategories(
  liveCategories: PublicCategoryNode[] = getLiveCategories(),
  loaded: boolean = isLiveCatalogLoaded()
): FeaturedCategoryItem[] {
  const baseFeatured = FEATURED_CATEGORIES_16.filter(
    (category) => category.id !== 'may-hut-bui' && category.id !== 'bao-ho-lao-dong'
  );
  const hasLiveRootNodes = loaded && liveCategories.some((c) => c.level === 1);
  if (!hasLiveRootNodes) {
    return baseFeatured;
  }

  const liveRoots = liveCategories
    .filter((c) => c.level === 1 && c.id !== 'mua-sam-theo-thuong-hieu')
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

  const visibleRootIds = new Set(liveRoots.map((c) => c.id));
  const staticRootIds = new Set(
    STORE_CATEGORIES.filter((c) => c.id !== 'mua-sam-theo-thuong-hieu').map((c) => c.id)
  );

  const mergedBase = baseFeatured
    .filter((cat) => !cat.categoryId || visibleRootIds.has(cat.categoryId))
    .map((cat) => {
      const directMatch = findLiveCategoryNode(cat.id, liveCategories);
      const routeMatch = cat.routeSegment
        ? findLiveCategoryNode(cat.routeSegment, liveCategories)
        : undefined;
      const matched = directMatch ?? routeMatch;
      if (!matched) return cat;
      return {
        ...cat,
        name: matched.name || cat.name,
        imageUrl: matched.imageUrl || cat.imageUrl,
      };
    });

  const newRootItems: FeaturedCategoryItem[] = liveRoots
    .filter((root) => !staticRootIds.has(root.id) && !staticRootIds.has(toSeoSlug(root.slug)))
    .map((root) => ({
      id: root.id,
      slug: root.slug,
      name: root.name,
      tagline: root.description || 'Sản phẩm chính hãng tại GPA Tools',
      visualKind: inferCategoryVisualKind(root.slug, root.name),
      accentColor: '#DC2626',
      imageUrl: root.imageUrl,
      categoryId: root.id,
      badgeText: 'Mới',
    }));

  return [...mergedBase, ...newRootItems];
}

export function findMergedCategoryBySegment(
  idOrSlug: string,
  liveCategories: PublicCategoryNode[] = getLiveCategories(),
  loaded: boolean = isLiveCatalogLoaded()
): CategoryNode | undefined {
  if (!idOrSlug) return undefined;
  const targetSlug = toSeoSlug(idOrSlug);
  const merged = buildMergedStoreCategories(liveCategories, loaded);
  return merged.find(
    (c) =>
      c.id === idOrSlug ||
      c.slug === idOrSlug ||
      toSeoSlug(c.slug ?? c.id) === targetSlug ||
      toSeoSlug(c.name) === targetSlug
  );
}
