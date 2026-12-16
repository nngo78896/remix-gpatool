/**
 * @file src/data/storeShowcase.ts
 * @description Dữ liệu cấu trúc cho các khu vực giao diện theo bản phác thảo 2, 3, 4, 5:
 * - 16 Danh mục nổi bật kèm ảnh thumbnail đại diện
 * - 5 Giải pháp cho người thợ
 * - 5 Bài viết Kiến thức & Hướng dẫn (phân biệt máy hàn, chọn máy khoan...)
 * - 4 Video Review thực tế sản phẩm (TikTok)
 * - 5 Tin tức nổi bật / Tin tức sản phẩm đặt kế bên phải khu vực Review
 * [FE-32] Purpose: Defines featured categories, solutions, guides, reviews, and news.
 * Related: types/store.ts, FeaturedCategoryGrid.tsx, ProductShowcaseSections.tsx, CommunityMediaSection.tsx.
*/

import {
  FeaturedCategoryItem,
  GuideArticleItem,
  NewsArticleItem,
  TikTokReviewItem,
  TradeSolutionItem,
} from '../types/store';
import { PUBLIC_IMAGES } from './imageAssets';

/**
 * [FE-32-S01] Purpose: Provides the featured categories 16 configuration or data used by this module.
 * Related: types/store.ts, FeaturedCategoryGrid.tsx, ProductShowcaseSections.tsx, CommunityMediaSection.tsx.
 * File: src/data/storeShowcase.ts.
 */
export const FEATURED_CATEGORIES_16: FeaturedCategoryItem[] = [
  {
    id: 'may-han',
    name: 'Máy hàn',
    tagline: 'Que, MIG, TIG, Plasma, Laser',
    visualKind: 'welder',
    accentColor: '#EA580C',
    imageUrl: PUBLIC_IMAGES.stickWelder,
    categoryId: 'may-han-phu-kien',
    routeSegment: 'may-han',
    badgeText: 'Hot',
  },
  {
    id: 'may-khoan-pin',
    name: 'Máy khoan pin',
    tagline: '12V–21V Không chổi than',
    visualKind: 'drill',
    accentColor: '#DC2626',
    imageUrl: PUBLIC_IMAGES.cordlessDrill,
    categoryId: 'dung-cu-dung-pin',
    routeSegment: 'may-khoan-pin',
    badgeText: 'Đa màu',
  },
  {
    id: 'may-siet-bulong',
    name: 'Máy siết bulong',
    tagline: '330Nm – 881Nm mở ốc khỏe',
    visualKind: 'impact-wrench',
    accentColor: '#2563EB',
    categoryId: 'dung-cu-dung-pin',
    routeSegment: 'may-siet-bu-long-pin',
  },
  {
    id: 'may-mai',
    name: 'Máy mài',
    tagline: 'Mài góc 100mm điện & pin',
    visualKind: 'grinder',
    accentColor: '#0D9488',
    imageUrl: PUBLIC_IMAGES.angleGrinder,
    categoryId: 'dung-cu-dung-dien',
    routeSegment: 'may-mai',
  },
  {
    id: 'may-nen-khi',
    name: 'Máy nén khí',
    tagline: 'Không dầu giảm âm 30L–50L',
    visualKind: 'compressor',
    accentColor: '#2563EB',
    categoryId: 'dung-cu-khi-nen',
    routeSegment: 'may-nen-khi',
  },
  {
    id: 'may-rua-xe',
    name: 'Máy rửa xe',
    tagline: 'Chỉnh áp motor lõi đồng',
    visualKind: 'washer',
    accentColor: '#2563EB',
    imageUrl: PUBLIC_IMAGES.pressureWasher,
    categoryId: 'may-rua-ap-luc',
    routeSegment: 'may-rua-xe',
  },
  {
    id: 'may-duc-be-tong',
    name: 'Máy đục bê tông',
    tagline: 'Đục phá 17mm–30mm công trình',
    visualKind: 'demolition',
    accentColor: '#EA580C',
    categoryId: 'dung-cu-dung-dien',
  },
  {
    id: 'may-laser',
    name: 'Máy laser',
    tagline: 'Cân mực 12 tia xanh & thước đo',
    visualKind: 'laser',
    accentColor: '#16A34A',
    imageUrl: PUBLIC_IMAGES.laserLevel,
    categoryId: 'may-can-bang-laser',
  },
  {
    id: 'may-cat-sat',
    name: 'Máy cắt sắt',
    tagline: 'Cắt bàn 355mm & cắt hợp kim',
    visualKind: 'chop-saw',
    accentColor: '#0D9488',
    categoryId: 'dung-cu-dung-dien',
  },
  {
    id: 'thang-nhom',
    name: 'Thang nhôm',
    tagline: 'Thang rút đôi chữ A chuẩn EN131',
    visualKind: 'ladder',
    accentColor: '#64748B',
    categoryId: 'thang',
  },
  {
    id: 'do-nghe',
    name: 'Đồ nghề',
    tagline: 'Bộ tuýp Cr-V, kìm VDE, thùng đồ',
    visualKind: 'handtools',
    accentColor: '#0F766E',
    imageUrl: PUBLIC_IMAGES.handToolSet,
    categoryId: 'dung-cu-cam-tay',
  },
  {
    id: 'phu-kien-may-han',
    name: 'Phụ kiện máy hàn',
    tagline: 'Mặt nạ, súng MIG/TIG, bép cắt',
    visualKind: 'welding-accessory',
    accentColor: '#DC2626',
    imageUrl: PUBLIC_IMAGES.weldingAccessories,
    categoryId: 'may-han-phu-kien',
  },
  {
    id: 'dung-cu-lam-vuon',
    name: 'Dụng cụ làm vườn',
    tagline: 'Cưa xích mini & tỉa cành pin',
    visualKind: 'garden',
    accentColor: '#D97706',
    categoryId: 'dung-cu-dung-pin',
  },
  {
    id: 'pin-va-sac',
    name: 'Pin & Sạc',
    tagline: 'Pin dòng xả cao & sạc nhanh M21',
    visualKind: 'battery',
    accentColor: '#2563EB',
    categoryId: 'dung-cu-dung-pin',
    routeSegment: 'pin_va_sac',
  },
  {
    id: 'may-hut-bui',
    name: 'Máy hút bụi',
    tagline: 'Hút khô ướt thùng Inox & dùng pin',
    visualKind: 'vacuum',
    accentColor: '#F59E0B',
    categoryId: 'dung-cu-dung-dien',
  },
  {
    id: 'bao-ho-lao-dong',
    name: 'Bảo hộ lao động',
    tagline: 'Nón, kính chống tia, găng chống cắt',
    visualKind: 'safety',
    accentColor: '#DC2626',
    categoryId: 'bao-ho-lao-dong',
  },
];

/**
 * [FE-32-S02] Purpose: Provides the trade solutions configuration or data used by this module.
 * Related: types/store.ts, FeaturedCategoryGrid.tsx, ProductShowcaseSections.tsx, CommunityMediaSection.tsx.
 * File: src/data/storeShowcase.ts.
 */
export const TRADE_SOLUTIONS: TradeSolutionItem[] = [
  {
    id: 'sol-co-khi',
    title: 'Trọn bộ Thợ Cơ khí & Hàn sắt',
    audience: 'Xưởng cơ khí · Hàn cửa sắt',
    summary: 'Máy hàn Inverter / MIG không khí, máy cắt sắt bàn 355mm, mài góc 100mm và mặt nạ hàn tự tối.',
    visualKind: 'welder',
    accentColor: '#EA580C',
    featuredGroup: 'may-han',
    recommendedSkus: ['JS-ZX7-200E', 'DK-MIG250-MINI', 'MT-LW1401'],
  },
  {
    id: 'sol-dien-nuoc',
    title: 'Giải pháp Thợ Điện nước & Điều hòa',
    audience: 'Lắp đặt M&E · Sửa chữa dân dụng',
    summary: 'Khoan pin 18V không chổi than, laser 12 tia xanh, kìm cách điện 1000V và máy hút bụi đồng bộ.',
    visualKind: 'drill',
    accentColor: '#DC2626',
    featuredGroup: 'may-khoan-pin',
    recommendedSkus: ['MK-M18-FPD3', 'ST-INS-7PC', 'AK-12D-PRO'],
  },
  {
    id: 'sol-gara',
    title: 'Thiết bị Tiệm Sửa xe & Gara Ô tô',
    audience: 'Sửa xe máy · Bảo dưỡng ô tô',
    summary: 'Súng siết bu lông pin 550–881Nm, bộ tuýp 108 chi tiết Cr-V và máy nén khí giảm âm 30L.',
    visualKind: 'impact-wrench',
    accentColor: '#2563EB',
    featuredGroup: 'may-siet-bulong',
    recommendedSkus: ['DK-IW550PRO', 'TT-THT141108', 'DK-AC3930'],
  },
  {
    id: 'sol-xay-dung',
    title: 'Bộ máy Thợ Xây dựng & Ốp lát',
    audience: 'Hoàn thiện nội thất · Thợ hồ',
    summary: 'Máy cân mực 12 tia xanh ngoài trời, máy đục bê tông 17mm và thang nhôm rút chữ A EN131.',
    visualKind: 'laser',
    accentColor: '#16A34A',
    featuredGroup: 'may-laser',
    recommendedSkus: ['AK-12D-PRO', 'DCK-KZG06-6', 'NK-44AI-PRI'],
  },
  {
    id: 'sol-gia-dinh',
    title: 'Chăm sóc Nhà cửa & Sân vườn',
    audience: 'Gia đình · Người lớn tuổi dễ dùng',
    summary: 'Máy rửa xe chỉnh áp rửa sân, khoan pin 12V siêu nhẹ 1kg và cưa xích tỉa cành pin cầm tay.',
    visualKind: 'washer',
    accentColor: '#0D9488',
    featuredGroup: 'may-rua-xe',
    recommendedSkus: ['DK-CWR2800F', 'DW-DCD706', 'HK-CS600'],
  },
];

/**
 * [FE-32-S03] Purpose: Provides the knowledge guides configuration or data used by this module.
 * Related: types/store.ts, FeaturedCategoryGrid.tsx, ProductShowcaseSections.tsx, CommunityMediaSection.tsx.
 * File: src/data/storeShowcase.ts.
 */
export const KNOWLEDGE_GUIDES: GuideArticleItem[] = [
  {
    id: 'guide-welder',
    title: 'Phân biệt máy hàn xịn và máy hàn kém chất lượng ngoài thị trường',
    readTime: '4 phút đọc',
    tag: 'Kỹ thuật hàn',
    summary: '4 dấu hiệu kiểm tra biến áp đồng, tụ lọc nguồn, dòng hàn thực tế và chế độ bảo hành điện tử.',
    visualKind: 'welder',
    accentColor: '#EA580C',
    relatedGroup: 'may-han',
    bulletPoints: [
      'Kiểm tra dòng hàn thực tế khi kéo que 2.5mm và 3.2mm liên tục 5–10 que, máy chuẩn giữ hồ quang êm không bị ngắt tụt áp.',
      'Quan sát cọc cắm dây hàn: máy chính hãng dùng cọc đồng lớn (35–50mm) chắc chắn, không nóng chảy khi tải cao.',
      'Trọng lượng ruột bo mạch và biến áp nguồn: tránh máy quá nhẹ rỗng ruột hoặc thiếu tản nhiệt nhôm dày.',
      'Luôn quét mã QR bảo hành điện tử chính hãng (Jasic, Dekton, Total) và yêu cầu thử máy trực tiếp trước khi thanh toán.',
    ],
  },
  {
    id: 'guide-drill',
    title: '5 điều lưu ý quan trọng khi chọn máy khoan pin & bàn cắt cho người mới',
    readTime: '5 phút đọc',
    tag: 'Chọn mua thông minh',
    summary: 'Cách chọn động cơ Brushless, lực siết Nm phù hợp và hệ chân pin phổ thông để tiết kiệm chi phí.',
    visualKind: 'drill',
    accentColor: '#DC2626',
    relatedGroup: 'may-khoan-pin',
    bulletPoints: [
      'Ưu tiên động cơ không chổi than (Brushless) giúp tiết kiệm 30% pin, máy mát hơn và không phải thay chổi than.',
      'Chọn lực siết đúng nhu cầu: gia đình & lắp tủ chọn 45–60 Nm (12V–16.8V); thợ khoan tường & sắt dày chọn 90–158 Nm.',
      'Chọn chân pin phổ thông (M21 / LXT 18V) để dùng chung 1 cục pin cho máy khoan, máy mài, máy siết bu lông và quạt pin.',
      'Chú ý tính năng bảo vệ cổ tay (Anti-Kickback / AutoStop) nếu thường xuyên khoan sắt hoặc khoan rút lõi.',
      'Nên chọn đầu kẹp kim loại 13mm có khóa trục Auto-Lock để không bị tuột mũi khoan khi đảo chiều.',
    ],
  },
  {
    id: 'guide-washer',
    title: 'Hướng dẫn dùng máy rửa xe chỉnh áp rửa điều hòa & ô tô đúng cách',
    readTime: '3 phút đọc',
    tag: 'Bảo dưỡng thiết bị',
    summary: 'Chỉnh áp lực 30–40 Bar khi xịt dàn lạnh điều hòa và xả air đúng cách giúp bền phớt máy.',
    visualKind: 'washer',
    accentColor: '#2563EB',
    relatedGroup: 'may-rua-xe',
    bulletPoints: [
      'Luôn lắp lọc rác ở đầu dây hút nước để tránh cát sỏi lọt vào buồng piston làm trầy xước phớt.',
      'Khi rửa dàn lạnh máy lạnh, vặn núm chỉnh áp xuống mức 30–40 Bar và xoay đầu béc sang tia quạt xòe rộng.',
      'Sau khi tắt công tắc máy, luôn bóp cò súng 2 giây để xả hết áp lực nước dư trong dây cao áp.',
    ],
  },
  {
    id: 'guide-battery',
    title: 'Bí quyết bảo quản Pin Lithium giúp tuổi thọ tăng gấp đôi sau 2 năm',
    readTime: '3 phút đọc',
    tag: 'Mẹo dùng pin',
    summary: 'Không sạc pin ngay khi vừa xả nóng và giữ mức dung lượng 40–60% nếu cất lâu ngày.',
    visualKind: 'battery',
    accentColor: '#0D9488',
    relatedGroup: 'pin-va-sac',
    bulletPoints: [
      'Để pin nguội tự nhiên 10–15 phút sau khi làm việc nặng trước khi cắm vào bộ sạc nhanh.',
      'Tránh để pin cạn kiệt về 0V trong thời gian dài vì dễ làm lệch cell pin.',
      'Vệ sinh sạch bụi kim loại ở khe tiếp xúc chân pin trước khi lắp vào máy để tránh đánh lửa.',
    ],
  },
  {
    id: 'guide-safety',
    title: 'An toàn lao động khi vận hành máy mài góc 100mm và máy cắt sắt bàn',
    readTime: '4 phút đọc',
    tag: 'An toàn thợ',
    summary: 'Tuyệt đối không tháo vành chắn tia lửa và luôn đeo kính bảo hộ đạt chuẩn ANSI.',
    visualKind: 'safety',
    accentColor: '#DC2626',
    relatedGroup: 'bao-ho-lao-dong',
    bulletPoints: [
      'Giữ nguyên vành bảo vệ thép trên máy mài và luôn đứng lệch hướng văng của tia lửa.',
      'Kiểm tra hạn sử dụng và vết nứt trên đá cắt trước khi lắp; không dùng đá cắt mỏng để mài ngang.',
      'Ưu tiên dòng máy mài có tính năng chống khởi động lại (Anti-Restart) khi mất điện đột ngột.',
    ],
  },
];

/**
 * [FE-32-S04] Purpose: Provides the tiktok reviews configuration or data used by this module.
 * Related: types/store.ts, FeaturedCategoryGrid.tsx, ProductShowcaseSections.tsx, CommunityMediaSection.tsx.
 * File: src/data/storeShowcase.ts.
 */
export const TIKTOK_REVIEWS: TikTokReviewItem[] = [
  {
    id: 'tt-01',
    title: 'Test thực tế Dekton MIG-250 không dùng khí trên sắt hộp 1 ly siêu mỏng',
    reviewer: '@gpatools.review',
    duration: '01:18',
    viewsLabel: '128.4K lượt xem',
    likesLabel: '6.2K',
    productId: 'wl-mig-01',
    visualKind: 'welder',
    accentColor: '#2563EB',
    highlights: [
      'Hàn kéo liên tục trên tôn hộp 0.9mm không bị lủng',
      'Mối hàn sạch ít bắn tia, gõ nhẹ là bong lớp thuốc',
      'Thử thực tế cùng thợ mới làm quen trong 3 phút',
    ],
  },
  {
    id: 'tt-02',
    title: 'Thử độ bền chống vặn cổ tay Milwaukee M18 FPD3 khi kẹt mũi khoan sắt dày',
    reviewer: '@kythuat.gpa',
    duration: '00:54',
    viewsLabel: '94.1K lượt xem',
    likesLabel: '4.8K',
    productId: 'vl-drill-01',
    visualKind: 'drill',
    accentColor: '#DC2626',
    highlights: [
      'Cảm biến AutoStop tự ngắt trong tích tắc khi mũi khoan bị kẹt',
      'Khoan rút lõi phi 65mm qua tường gạch nhanh gấp đôi máy thường',
      'So sánh trực tiếp với dòng không có cảm biến chống giật',
    ],
  },
  {
    id: 'tt-03',
    title: 'Đo lực mở ốc bánh xe tải nhẹ bằng Dekton M21-IW550Pro & Hukan Gen 3',
    reviewer: '@gara.gpatools',
    duration: '01:32',
    viewsLabel: '165.0K lượt xem',
    likesLabel: '8.9K',
    productId: 'iw-dekton-01',
    visualKind: 'impact-wrench',
    accentColor: '#D97706',
    highlights: [
      'Tháo gọn bulong 22mm rỉ sét chỉ trong 2 giây bóp cò',
      'Chế độ tự dừng thông minh giúp ốc không rơi mất khi mở trên cao',
      'Pin 4.0Ah mở liên tục hơn 80 con bulong bánh xe',
    ],
  },
  {
    id: 'tt-04',
    title: 'So sánh hút bụi khoan tường Stanley 23L vs Dekton pin M21 cực gọn',
    reviewer: '@congtrinh.gpa',
    duration: '01:05',
    viewsLabel: '72.6K lượt xem',
    likesLabel: '3.5K',
    productId: 'vc-stanley-01',
    visualKind: 'vacuum',
    accentColor: '#F59E0B',
    highlights: [
      'Hút sạch vụn bê tông và nước đọng chỉ sau 1 lượt đi đầu hút',
      'Màng lọc HEPA rửa nước sạch lại như mới sau công trình',
      'Gợi ý chọn máy pin cầm tay hay máy thùng điện 23L cho từng nhà',
    ],
  },
];

/**
 * [FE-32-S05] Purpose: Provides the featured news configuration or data used by this module.
 * Related: types/store.ts, FeaturedCategoryGrid.tsx, ProductShowcaseSections.tsx, CommunityMediaSection.tsx.
 * File: src/data/storeShowcase.ts.
 */
export const FEATURED_NEWS: NewsArticleItem[] = [
  {
    id: 'news-01',
    title: 'Bảng giá Combo Pin & Sạc M21 giảm đến 20% tại GPA Tools tháng này',
    publishedAt: '30/11/2026',
    category: 'Khuyến mãi',
    summary: 'Áp dụng cho toàn bộ combo Makita, Dekton, Hukan và Milwaukee kèm ưu đãi miễn phí vận chuyển.',
    visualKind: 'battery',
    accentColor: '#DC2626',
    imageUrl: PUBLIC_IMAGES.cordlessDrill,
    relatedProductId: 'cb-dekton-01',
    content: [
      'Chương trình ưu đãi đặc biệt cuối tháng tại hệ thống GPA (Gia Phúc Ân) Tools giúp anh em thợ tối ưu chi phí lên đời bộ máy dùng pin không chổi than.',
      'Toàn bộ combo máy khoan, máy mài góc, máy siết bu lông thuộc hệ sinh thái chân pin phổ thông M21 được giảm trực tiếp từ 15% đến 20%, tặng kèm túi đựng và hỗ trợ đổi mới 15 ngày nếu phát sinh lỗi kỹ thuật.',
      'Khách hàng đặt đơn từ 1.500.000đ được miễn phí giao hàng toàn quốc và kiểm tra, thử tải máy trước khi thanh toán COD.',
    ],
  },
  {
    id: 'news-02',
    title: 'Ra mắt dòng máy hàn Laser Fiber 1500W làm mát khí nhỏ gọn cho xưởng vừa',
    publishedAt: '28/11/2026',
    category: 'Công nghệ mới',
    summary: 'Không cần bình nước làm mát cồng kềnh, dễ di chuyển ra công trình thi công cửa Inox.',
    visualKind: 'welder',
    accentColor: '#EA580C',
    relatedProductId: 'wl-laser-weld-01',
    content: [
      'Thế hệ máy hàn Laser làm mát khí 1500W mới đã có mặt tại showroom GPA Tools Quận 10 & Đống Đa để anh em thợ cơ khí trải nghiệm thực tế.',
      'Ưu điểm lớn nhất là tốc độ hàn nhanh gấp 4–5 lần máy hàn TIG truyền thống, đường hàn trắng sáng gần như không cần đánh bóng lại và tích hợp sẵn chế độ cắt laser + tẩy rỉ bề mặt.',
    ],
  },
  {
    id: 'news-03',
    title: 'Khai trương trạm bảo hành & kiểm tra pin miễn phí tại TP.HCM và Hà Nội',
    publishedAt: '24/11/2026',
    category: 'Dịch vụ GPA',
    summary: 'Hỗ trợ đo nội trở cell pin, vệ sinh cổ góp và tra mỡ hộp số miễn phí cho khách hàng đã mua máy.',
    visualKind: 'handtools',
    accentColor: '#0F766E',
    imageUrl: PUBLIC_IMAGES.handToolSet,
    relatedProductId: 'bt-dekton-01',
    content: [
      'Nhằm đồng hành lâu dài cùng khách hàng công trình, GPA Tools chính thức triển khai khu vực bảo dưỡng nhanh tại cả hai chi nhánh TP.HCM và Hà Nội.',
      'Chỉ cần đọc số điện thoại mua hàng, kỹ thuật viên sẽ kiểm tra tình trạng cell pin, vệ sinh máy khoan/mài và cập nhật bảo hành điện tử trong vòng 15 phút.',
    ],
  },
  {
    id: 'news-04',
    title: 'So sánh chi tiết máy rửa xe chỉnh áp Dekton 2800W bản dây 12m và 20m',
    publishedAt: '19/11/2026',
    category: 'Đánh giá sản phẩm',
    summary: 'Đo thực tế áp lực 150 Bar và lưu lượng nước khi rửa xe bán tải, sân rong rêu.',
    visualKind: 'washer',
    accentColor: '#2563EB',
    imageUrl: PUBLIC_IMAGES.pressureWasher,
    relatedProductId: 'vl-washer-01',
    content: [
      'Dekton DK-CWR2800F sử dụng motor cảm ứng từ lõi đồng chạy êm vượt trội so với dòng chổi than truyền thống.',
      'Nếu bạn chỉ rửa xe máy hoặc vệ sinh ban công gần vòi nước, bản dây 12m đã rất gọn gàng; với nhà có sân rộng hoặc rửa ô tô vòng quanh xe không cần dời máy, bản dây 20m khớp nối nhanh đồng sẽ tiện lợi hơn nhiều.',
    ],
  },
  {
    id: 'news-05',
    title: 'Top 4 dụng cụ cầm tay không thể thiếu trong cốp xe gia đình dịp cuối năm',
    publishedAt: '14/11/2026',
    category: 'Tư vấn',
    summary: 'Bộ tuýp Cr-V 108 chi tiết, máy bơm lốp không dầu và đèn pin làm việc siêu sáng.',
    visualKind: 'handtools',
    accentColor: '#0D9488',
    imageUrl: PUBLIC_IMAGES.angleGrinder,
    relatedProductId: 'vl-hand-01',
    content: [
      'Chuẩn bị sẵn một bộ tuýp 108 chi tiết thép Cr-V và bộ kìm cách điện 1000V giúp bạn tự xử lý nhanh các sự cố nhỏ tại nhà hoặc trên đường.',
      'Tất cả sản phẩm tại GPA Tools đều được đóng hộp gọn gàng với khay đúc định hình chống xô lệch khi để trong cốp xe.',
    ],
  },
];
