/**
 * @file src/data/categories.ts
 * @description Cây 12 danh mục sản phẩm chuẩn theo bản vẽ cấu trúc giao diện của GPA (Gia Phúc Ân) Tools:
 * 1. Mua sắm theo thương hiệu
 * 2. Máy hàn & Phụ kiện
 * 3. Dụng cụ dùng pin
 * 4. Dụng cụ dùng điện
 * 5. Dụng cụ cầm tay
 * 6. Dụng cụ khí nén
 * 7. Máy rửa áp lực
 * 8. Máy phát điện
 * 9. Máy cân bằng laser
 * 10. Thiết bị kiểm tra - đo lường
 * 11. Thang
 * 12. Bảo hộ lao động
 * [FE-29] Purpose: Defines the storefront category tree and featured brand list.
 * Related: types/store.ts, CategoryMegaMenu.tsx, Header.tsx, BrandMarqueeStrip.tsx.
 */

import { CategoryNode } from '../types/store';
import { PUBLIC_IMAGES } from './imageAssets';

/**
 * [FE-29-S01] Purpose: Provides the featured 8 brands configuration or data used by this module.
 * Related: types/store.ts, CategoryMegaMenu.tsx, Header.tsx, BrandMarqueeStrip.tsx.
 * File: src/data/categories.ts.
 */
export const FEATURED_8_BRANDS = [
  'Makita',
  'Total',
  'DCK',
  'Dekton',
  'Hukan',
  'Bosch',
  'Milwaukee',
  'DeWalt',
];

/**
 * [FE-29-S02] Purpose: Provides the store categories configuration or data used by this module.
 * Related: types/store.ts, CategoryMegaMenu.tsx, Header.tsx, BrandMarqueeStrip.tsx.
 * File: src/data/categories.ts.
 */
export const STORE_CATEGORIES: CategoryNode[] = [
  {
    id: 'mua-sam-theo-thuong-hieu',
    name: 'Mua sắm theo thương hiệu',
    shortName: 'Theo thương hiệu',
    description: 'Đại lý ủy quyền chính hãng Makita, Total, DCK, Dekton, Hukan, Bosch, Milwaukee, DeWalt.',
    visualKind: 'brand',
    subGroups: [
      {
        title: 'Thương hiệu Nhật & Đức & Mỹ',
        items: [
          { label: 'Makita Nhật Bản', keyword: 'Makita', visualKind: 'drill' },
          { label: 'Bosch Đức chính hãng', keyword: 'Bosch', visualKind: 'laser' },
          { label: 'Milwaukee công nghệ Mỹ', keyword: 'Milwaukee', visualKind: 'drill' },
          { label: 'DeWalt Mỹ bền bỉ', keyword: 'DeWalt', visualKind: 'battery' },
        ],
      },
      {
        title: 'Thương hiệu phổ thông & công trình',
        items: [
          { label: 'Total đa dụng giá tốt', keyword: 'Total', visualKind: 'handtools' },
          { label: 'DCK chuyên công trình', keyword: 'DCK', visualKind: 'grinder' },
          { label: 'Dekton chuyên rửa xe & pin', keyword: 'Dekton', visualKind: 'washer' },
          { label: 'Hukan pin khỏe tiết kiệm', keyword: 'Hukan', visualKind: 'drill' },
        ],
      },
    ],
    featuredBrands: ['Makita', 'Total', 'DCK', 'Dekton'],
    priceBrackets: [
      { label: 'Dưới 1 triệu', min: 0, max: 1000000 },
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
      { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
    ],
  },
  {
    id: 'may-han-phu-kien',
    name: 'Máy hàn & Phụ kiện',
    shortName: 'Máy hàn',
    description: 'Máy hàn que, máy hàn TIG, máy hàn MIG, máy cắt Plasma, phụ kiện máy hàn và dây hàn chính hãng.',
    visualKind: 'welder',
    subGroups: [
      {
        title: 'Danh mục máy hàn & cắt chuyên dụng',
        items: [
          {
            label: 'Máy hàn que',
            subtitle: 'Inverter IGBT 200A - 315A',
            subCategory: 'Máy hàn que',
            visualKind: 'welder',
            imageUrl: PUBLIC_IMAGES.stickWelder,
          },
          {
            label: 'Máy hàn TIG',
            subtitle: 'Hàn Inox cao tần HF',
            subCategory: 'Máy hàn TIG',
            visualKind: 'welder',
            imageUrl: PUBLIC_IMAGES.tigWelder,
          },
          {
            label: 'Máy hàn MIG',
            subtitle: 'MIG CO2 & Lõi thuốc không khí',
            subCategory: 'Máy hàn MIG',
            visualKind: 'welder',
            imageUrl: PUBLIC_IMAGES.migWelder,
          },
          {
            label: 'Máy cắt Plasma',
            subtitle: 'Cắt thép, Inox 8mm - 25mm',
            subCategory: 'Máy cắt Plasma',
            visualKind: 'welder',
            imageUrl: PUBLIC_IMAGES.plasmaCutter,
          },
        ],
      },
      {
        title: 'Phụ kiện & Vật tư tiêu hao',
        items: [
          {
            label: 'Phụ kiện máy hàn',
            subtitle: 'Súng hàn, nón hàn, kìm mass, bép cắt',
            subCategory: 'Phụ kiện máy hàn',
            visualKind: 'welding-accessory',
            imageUrl: PUBLIC_IMAGES.weldingAccessories,
          },
          {
            label: 'Dây hàn',
            subtitle: 'Dây hàn CO2, que hàn, que bù TIG',
            subCategory: 'Dây hàn',
            visualKind: 'welding-accessory',
            imageUrl: PUBLIC_IMAGES.weldingWire,
          },
        ],
      },
    ],
    featuredBrands: ['Jasic', 'Dekton', 'Total', 'Hukan'],
    priceBrackets: [
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
      { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
    ],
  },
  {
    id: 'dung-cu-dung-pin',
    name: 'Dụng cụ dùng pin',
    shortName: 'Dụng cụ pin',
    description: 'Máy khoan pin 12V-21V, máy siết bu lông, máy mài pin, máy hút bụi và hệ sinh thái pin sạc Li-Ion.',
    visualKind: 'battery',
    subGroups: [
      {
        title: 'Khoan, Siết bu lông & Mài dùng pin',
        items: [
          {
            label: 'Máy Khoan Pin',
            subtitle: 'Khoan 12V - 21V không chổi than',
            subCategory: 'Máy Khoan Pin',
            visualKind: 'drill',
            imageUrl: PUBLIC_IMAGES.cordlessDrill,
          },
          {
            label: 'Máy Vặn Bu Lông Dùng Pin',
            subtitle: 'Lực siết 330Nm - 881Nm mở ốc khỏe',
            subCategory: 'Máy Vặn Bu Lông Dùng Pin',
            visualKind: 'impact-wrench',
          },
          {
            label: 'Máy Mài Dùng Pin',
            subtitle: 'Mài góc 100mm - 125mm linh hoạt',
            subCategory: 'Máy Mài Dùng Pin',
            visualKind: 'grinder',
            imageUrl: PUBLIC_IMAGES.angleGrinder,
          },
        ],
      },
      {
        title: 'Cưa cắt, Hút bụi & Hệ sinh thái Pin Sạc',
        items: [
          {
            label: 'Máy Cưa & Cắt Cỏ Chạy Pin',
            subtitle: 'Cưa xích, tỉa hàng rào, cắt cây cảnh',
            subCategory: 'Máy Cưa Chạy Pin',
            visualKind: 'garden',
          },
          {
            label: 'Máy Hút Bụi & Thổi Bụi Pin',
            subtitle: 'Hút khô ướt, thổi bụi công trường',
            subCategory: 'Máy Hút Bụi Dùng Pin',
            visualKind: 'vacuum',
          },
          {
            label: 'Phụ Kiện Pin & Bộ Sạc',
            subtitle: 'Pin 18V / 21V xả cao & sạc nhanh M21',
            subCategory: 'Phụ Kiện Pin & Bộ Sạc',
            visualKind: 'battery',
          },
        ],
      },
    ],
    featuredBrands: ['Milwaukee', 'DeWalt', 'Hukan', 'Makita'],
    priceBrackets: [
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
      { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
      { label: 'Trên 6 triệu', min: 6000000, max: null },
    ],
  },
  {
    id: 'dung-cu-dung-dien',
    name: 'Dụng cụ dùng điện',
    shortName: 'Dụng cụ điện',
    description: 'Máy khoan động lực, khoan bê tông, máy mài, máy cắt, máy cưa, motor điện và thiết bị công nghiệp 220V/380V.',
    visualKind: 'drill',
    subGroups: [
      {
        title: 'Khoan, Đục, Cắt & Motor điện',
        items: [
          {
            label: 'Máy Khoan',
            subtitle: 'Khoan động lực, khoan bàn & rút lõi',
            subCategory: 'Máy Khoan',
            visualKind: 'drill',
            imageUrl: PUBLIC_IMAGES.cordlessDrill,
          },
          {
            label: 'Máy Mài',
            subtitle: 'Mài góc 100mm, mài 2 đá & mài khuôn',
            subCategory: 'Máy Mài',
            visualKind: 'grinder',
            imageUrl: PUBLIC_IMAGES.angleGrinder,
          },
          {
            label: 'Máy Đục Bê Tông',
            subtitle: 'Đục phá 17mm - 30mm công suất lớn',
            subCategory: 'Máy Đục Bê Tông',
            visualKind: 'demolition',
          },
          {
            label: 'Máy Cắt',
            subtitle: 'Cắt sắt bàn 355mm, cắt nhôm, rãnh tường',
            subCategory: 'Máy Cắt',
            visualKind: 'chop-saw',
          },
        ],
      },
      {
        title: 'Cưa, Chà nhám, Phun sơn & Motor',
        items: [
          {
            label: 'Máy Cưa & Máy Phay',
            subtitle: 'Cưa đĩa, cưa lọng, cưa kiếm & phay gỗ',
            subCategory: 'Máy Cưa',
            visualKind: 'saw',
          },
          {
            label: 'Máy Đánh Bóng & Chà Nhám',
            subtitle: 'Đánh bóng, chà nhám rung & máy bào gỗ',
            subCategory: 'Máy Chà Nhám',
            visualKind: 'grinder',
          },
          {
            label: 'Motor Điện',
            subtitle: 'Motor 1 pha 220V & 3 pha 380V lõi đồng',
            subCategory: 'Motor Điện',
            visualKind: 'generator',
          },
          {
            label: 'Máy Phun Sơn, Thổi Bụi & Quạt',
            subtitle: 'Phun sơn điện, trộn sơn, khò nhiệt',
            subCategory: 'Máy Phun Sơn Dùng Điện',
            visualKind: 'vacuum',
          },
        ],
      },
    ],
    featuredBrands: ['Makita', 'Bosch', 'DCK', 'Total'],
    priceBrackets: [
      { label: 'Dưới 1 triệu', min: 0, max: 1000000 },
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
      { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
    ],
  },
  {
    id: 'dung-cu-cam-tay',
    name: 'Dụng cụ cầm tay',
    shortName: 'Đồ nghề cầm tay',
    description: 'Bộ tuýp cờ lê, kìm, tua vít, búa, đục, bàn cắt gạch, xà beng và dụng cụ sửa chữa cơ khí.',
    visualKind: 'handtools',
    subGroups: [
      {
        title: 'Đồ nghề cơ khí & Sửa chữa',
        items: [
          {
            label: 'Dụng cụ tổng hợp',
            subtitle: 'Bộ tuýp Cr-V, cờ lê, hộp & tủ đồ nghề',
            subCategory: 'Dụng cụ tổng hợp',
            visualKind: 'handtools',
            imageUrl: PUBLIC_IMAGES.handToolSet,
          },
          {
            label: 'Kìm & Tua Vít',
            subtitle: 'Kìm cắt, kìm điện VDE 1000V, tua vít',
            subCategory: 'Kìm',
            visualKind: 'handtools',
            imageUrl: PUBLIC_IMAGES.handToolSet,
          },
          {
            label: 'Búa Cầm Tay & Dụng Cụ Đục',
            subtitle: 'Búa đóng đinh, búa tạ, đục bê tông & sắt',
            subCategory: 'Búa Cầm Tay',
            visualKind: 'handtools',
          },
        ],
      },
      {
        title: 'Xây dựng, Thử điện & Phụ trợ',
        items: [
          {
            label: 'Bàn Cắt Gạch & Bay Xây Dựng',
            subtitle: 'Bàn cắt gạch men, bay, cây sủi sơn',
            subCategory: 'Bàn Cắt Gạch',
            visualKind: 'handtools',
          },
          {
            label: 'Bút Thử Điện & Bút dò điện',
            subtitle: 'Kiểm tra điện áp & dò mạch an toàn',
            subCategory: 'Bút Thử Điện',
            visualKind: 'laser',
          },
          {
            label: 'Dụng Cụ Hít Kính & Kết Dính',
            subtitle: 'Hít kính chân không, súng bắn keo, dũa',
            subCategory: 'Dụng Cụ Hít Kính',
            visualKind: 'handtools',
          },
        ],
      },
    ],
    featuredBrands: ['Total', 'Stanley', 'Milwaukee', 'Makita'],
    priceBrackets: [
      { label: 'Dưới 1 triệu', min: 0, max: 1000000 },
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
    ],
  },
  {
    id: 'dung-cu-khi-nen',
    name: 'Dụng cụ khí nén',
    shortName: 'Khí nén',
    description: 'Máy nén khí không dầu giảm âm, máy nén khí trục vít, bình chứa, dây hơi và phụ kiện khí nén.',
    visualKind: 'compressor',
    subGroups: [
      {
        title: 'Các dòng máy nén khí chính',
        items: [
          {
            label: 'Máy nén khí giảm tiếng ồn',
            subtitle: 'Không dầu chạy êm <65dB cho gia đình',
            subCategory: 'Máy nén khí giảm tiếng ồn',
            visualKind: 'compressor',
          },
          {
            label: 'Máy nén khí điện',
            subtitle: 'Motor dây đồng 1 pha & 3 pha bền bỉ',
            subCategory: 'Máy nén khí điện',
            visualKind: 'compressor',
          },
          {
            label: 'Máy nén khí chạy xăng & diesel',
            subtitle: 'Công suất lớn dùng công trình ngoài trời',
            subCategory: 'Máy nén khí chạy xăng',
            visualKind: 'generator',
          },
          {
            label: 'Máy nén khí trục vít & Bình chứa',
            subtitle: 'Cấp khí liên tục cho xưởng sản xuất',
            subCategory: 'Máy nén khí trục vít',
            visualKind: 'compressor',
          },
        ],
      },
      {
        title: 'Dây hơi & Phụ kiện khí nén',
        items: [
          {
            label: 'Ống và cuộn khí',
            subtitle: 'Dây hơi PU xoắn & rulo tự thu 15m-30m',
            subCategory: 'Ống và cuộn khí',
            visualKind: 'compressor',
          },
          {
            label: 'Phụ kiện & Bộ lọc không khí',
            subtitle: 'Van điều áp, lọc tách nước, dầu máy nén',
            subCategory: 'Phụ kiện dụng cụ khí nén',
            visualKind: 'handtools',
          },
        ],
      },
    ],
    featuredBrands: ['Dekton', 'Total', 'DCK', 'Bosch'],
    priceBrackets: [
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
      { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
    ],
  },
  {
    id: 'may-rua-ap-luc',
    name: 'Máy rửa áp lực',
    shortName: 'Máy rửa xe',
    description: 'Máy xịt rửa áp lực điện, không dây, chạy xăng, Karcher cùng dây, vòi phun và bình bọt tuyết.',
    visualKind: 'washer',
    subGroups: [
      {
        title: 'Các dòng máy rửa áp lực',
        items: [
          {
            label: 'Máy rửa áp lực - Điện',
            subtitle: 'Motor cảm ứng từ chỉnh áp 2200W-2800W',
            subCategory: 'Máy rửa áp lực - Điện',
            visualKind: 'washer',
            imageUrl: PUBLIC_IMAGES.pressureWasher,
          },
          {
            label: 'Máy rửa áp lực - Không dây',
            subtitle: 'Súng xịt rửa dùng pin gọn nhẹ cơ động',
            subCategory: 'Máy rửa áp lực - Không dây',
            visualKind: 'washer',
            imageUrl: PUBLIC_IMAGES.pressureWasher,
          },
          {
            label: 'Máy rửa áp lực - Xăng',
            subtitle: 'Áp lực siêu cao rửa xe tải, công trình',
            subCategory: 'Máy rửa áp lực - Xăng',
            visualKind: 'washer',
            imageUrl: PUBLIC_IMAGES.pressureWasher,
          },
          {
            label: 'Máy rửa áp lực Karcher',
            subtitle: 'Công nghệ Đức K2 - K7 chính hãng',
            subCategory: 'Máy rửa áp lực Karcher',
            visualKind: 'washer',
            imageUrl: PUBLIC_IMAGES.pressureWasher,
          },
        ],
      },
      {
        title: 'Phụ kiện & Hóa chất xịt rửa',
        items: [
          {
            label: 'Ống, Cuộn dây & Vòi phun',
            subtitle: 'Dây lõi thép, đầu nối nhanh, gậy & giáo',
            subCategory: 'Ống và cuộn dây máy rửa áp lực',
            visualKind: 'washer',
          },
          {
            label: 'Vòi phun chai tạo bọt & Tẩy rửa',
            subtitle: 'Bình bọt tuyết, bàn chải, bộ lọc nước',
            subCategory: 'Vòi phun chai tạo bọt',
            visualKind: 'washer',
          },
        ],
      },
    ],
    featuredBrands: ['Dekton', 'Bosch', 'Total', 'Hukan'],
    priceBrackets: [
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
      { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
    ],
  },
  {
    id: 'may-phat-dien',
    name: 'Máy phát điện',
    shortName: 'Máy phát điện',
    description: 'Máy phát điện chạy xăng, diesel, Inverter im lặng, trạm điện mặt trời và phụ kiện chính hãng.',
    visualKind: 'generator',
    subGroups: [
      {
        title: 'Các dòng máy phát điện chính',
        items: [
          {
            label: 'Máy phát điện chạy xăng',
            subtitle: 'Gia đình & công trình 2.2KW - 5KW',
            subCategory: 'Máy phát điện chạy xăng',
            visualKind: 'generator',
          },
          {
            label: 'Máy phát điện diesel',
            subtitle: 'Công suất lớn chạy liên tục tiết kiệm',
            subCategory: 'Máy phát điện diesel',
            visualKind: 'generator',
          },
          {
            label: 'Máy phát điện im lặng',
            subtitle: 'Inverter cách âm siêu êm sóng sin chuẩn',
            subCategory: 'Máy phát điện im lặng',
            visualKind: 'generator',
          },
          {
            label: 'Máy phát điện một pha & ba pha',
            subtitle: 'Nguồn 220V dân dụng & 380V nhà xưởng',
            subCategory: 'Máy phát điện một pha',
            visualKind: 'generator',
          },
        ],
      },
      {
        title: 'Trạm điện di động & Phụ kiện',
        items: [
          {
            label: 'Trạm điện mặt trời và pin',
            subtitle: 'Lưu điện dã ngoại, cắm trại & dự phòng',
            subCategory: 'Trạm điện mặt trời và pin',
            visualKind: 'battery',
          },
          {
            label: 'Phụ kiện & Ổ cắm dây nối dài',
            subtitle: 'Bộ chuyển nguồn, dây cáp & bảo vệ máy',
            subCategory: 'Phụ kiện máy phát điện',
            visualKind: 'handtools',
          },
        ],
      },
    ],
    featuredBrands: ['Total', 'Dekton', 'Makita'],
    priceBrackets: [
      { label: 'Trên 6 triệu', min: 6000000, max: null },
    ],
  },
  {
    id: 'may-can-bang-laser',
    name: 'Máy cân bằng laser',
    shortName: 'Cân bằng Laser',
    description: 'Máy cân bằng laser đường thẳng, laser xoay, laser điểm, thước đo laser, mức độ Dumpy và chân máy.',
    visualKind: 'laser',
    subGroups: [
      {
        title: 'Máy cân bằng & Đo lường Laser',
        items: [
          {
            label: 'Máy cân bằng laser dạng đường thẳng',
            subtitle: '5 tia - 12 tia xanh 3D tự cân bằng',
            subCategory: 'Máy cân bằng laser dạng đường thẳng',
            visualKind: 'laser',
            imageUrl: PUBLIC_IMAGES.laserLevel,
          },
          {
            label: 'Máy cân bằng laser xoay',
            subtitle: 'Lấy cốt mặt bằng ngoài trời tầm xa',
            subCategory: 'Máy cân bằng laser xoay',
            visualKind: 'laser',
            imageUrl: PUBLIC_IMAGES.laserLevel,
          },
          {
            label: 'Máy đo khoảng cách bằng laser',
            subtitle: 'Đo nhanh 40m - 100m chính xác ±1.5mm',
            subCategory: 'Máy đo khoảng cách bằng laser',
            visualKind: 'laser',
            imageUrl: PUBLIC_IMAGES.laserLevel,
          },
          {
            label: 'Máy cân bằng laser điểm & ống',
            subtitle: 'Dọi điểm tâm, căn thẳng đường ống',
            subCategory: 'Máy cân bằng laser điểm',
            visualKind: 'laser',
          },
        ],
      },
      {
        title: 'Thủy bình & Phụ kiện Laser',
        items: [
          {
            label: 'Mức độ Dumpy & Máy dò laser',
            subtitle: 'Thủy bình quang học & bộ thu tia nắng gắt',
            subCategory: 'Mức độ Dumpy',
            visualKind: 'laser',
          },
          {
            label: 'Chân máy, Giá treo tường & Pin sạc',
            subtitle: 'Tripod nhôm, cột Laser, mục tiêu & kính',
            subCategory: 'Chân máy',
            visualKind: 'laser',
          },
        ],
      },
    ],
    featuredBrands: ['Akuza', 'Bosch', 'Hukan', 'Makita'],
    priceBrackets: [
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
      { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
    ],
  },
  {
    id: 'thiet-bi-kiem-tra-do-luong',
    name: 'Thiết bị kiểm tra - đo lường',
    shortName: 'Đo lường',
    description: 'Đồng hồ vạn năng, ampe kìm, camera ảnh nhiệt, nội soi, đo độ ẩm, đo điện trở đất và thước đo laser.',
    visualKind: 'laser',
    subGroups: [
      {
        title: 'Thiết bị đo kiểm điện & Mạng',
        items: [
          {
            label: 'Đồng hồ vạn năng',
            subtitle: 'True-RMS đo V, A, Ohm chuẩn CAT III',
            subCategory: 'Đồng hồ vạn năng',
            visualKind: 'laser',
          },
          {
            label: 'Ampe kìm & Kìm đo dòng điện',
            subtitle: 'Đo dòng AC/DC nhanh không cần cắt dây',
            subCategory: 'Ampe kìm',
            visualKind: 'laser',
          },
          {
            label: 'Máy đo điện trở đất & Cách điện',
            subtitle: 'Kiểm tra tiếp địa & rò rỉ cách điện 1000V',
            subCategory: 'Máy đo điện trở cách điện',
            visualKind: 'laser',
          },
          {
            label: 'Bút thử điện không tiếp xúc',
            subtitle: 'Dò dây âm tường & kiểm tra thứ tự pha',
            subCategory: 'Bút thử điện không tiếp xúc',
            visualKind: 'laser',
          },
        ],
      },
      {
        title: 'Kiểm tra nhiệt, Nội soi & Môi trường',
        items: [
          {
            label: 'Camera ảnh nhiệt & Nội soi',
            subtitle: 'Soi ống kỹ thuật, phát hiện điểm nóng',
            subCategory: 'Camera chụp ảnh nhiệt',
            visualKind: 'laser',
          },
          {
            label: 'Thước đo khoảng cách Laser',
            subtitle: 'Đo chiều dài, diện tích, thể tích 50m',
            subCategory: 'Thước đo khoảng cách Laser',
            visualKind: 'laser',
            imageUrl: PUBLIC_IMAGES.laserLevel,
          },
          {
            label: 'Máy đo độ ẩm, Khí gas & Tốc độ gió',
            subtitle: 'Đo độ ẩm gỗ/tường, dò khí gas, HVAC',
            subCategory: 'Máy đo độ ẩm',
            visualKind: 'laser',
          },
        ],
      },
    ],
    featuredBrands: ['Bosch', 'Total', 'Milwaukee'],
    priceBrackets: [
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
      { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
    ],
  },
  {
    id: 'thang',
    name: 'Thang',
    shortName: 'Thang nhôm',
    description: 'Thang nhôm rút gọn, chữ A hai mặt, gấp đa đoạn, thang bục đứng, thang trượt kéo dài và phụ kiện thang.',
    visualKind: 'ladder',
    subGroups: [
      {
        title: 'Các dòng thang nhôm chính',
        items: [
          {
            label: 'Thang nhôm rút gọn',
            subtitle: 'Rút đơn & rút đôi gọn nhẹ bỏ cốp xe',
            subCategory: 'Thang nhôm rút gọn',
            visualKind: 'ladder',
          },
          {
            label: 'Thang chữ A hai mặt',
            subtitle: 'Chữ A tự đứng vững vàng chuẩn EN131',
            subCategory: 'Thang chữ A hai mặt',
            visualKind: 'ladder',
          },
          {
            label: 'Thang đa năng chữ A & chữ I',
            subtitle: 'Chuyển đổi linh hoạt chữ A, I, gấp đa đoạn',
            subCategory: 'Thang đa năng chữ A & chữ I',
            visualKind: 'ladder',
          },
          {
            label: 'Thang có bục đứng & Bục bước',
            subtitle: 'Thang ghế bản to có tay vịn cho gia đình',
            subCategory: 'Thang có bục đứng',
            visualKind: 'ladder',
          },
        ],
      },
      {
        title: 'Thang công trình & Phụ kiện an toàn',
        items: [
          {
            label: 'Thang trượt kéo dài',
            subtitle: 'Vươn cao thi công điện lực & công trình',
            subCategory: 'Thang trượt kéo dài',
            visualKind: 'ladder',
          },
          {
            label: 'Bàn giàn thao tác & Phụ kiện thang',
            subtitle: 'Sàn thao tác, bánh xe, chân đế chống trượt',
            subCategory: 'Bàn giàn thao tác di động',
            visualKind: 'ladder',
          },
        ],
      },
    ],
    featuredBrands: ['Nikawa', 'Stanley', 'Total'],
    priceBrackets: [
      { label: 'Từ 1 - 3 triệu', min: 1000000, max: 3000000 },
      { label: 'Từ 3 - 6 triệu', min: 3000000, max: 6000000 },
    ],
  },
  {
    id: 'bao-ho-lao-dong',
    name: 'Bảo hộ lao động',
    shortName: 'Bảo hộ lao động',
    description: 'Dụng cụ cách điện, kính bảo hộ, giày bảo hộ mũi thép, găng tay bảo hộ và nón bảo hộ chính hãng.',
    visualKind: 'safety',
    subGroups: [
      {
        title: 'Trang bị bảo hộ & Cách điện',
        items: [
          {
            label: 'Dụng cụ cách điện',
            subtitle: 'Găng tay, ủng, sào & ghế cách điện 10-35kV',
            subCategory: 'Dụng cụ cách điện',
            visualKind: 'safety',
          },
          {
            label: 'Kính Bảo Hộ',
            subtitle: 'Chống bụi mịn, tia UV & tia lửa cắt mài',
            subCategory: 'Kính Bảo Hộ',
            visualKind: 'safety',
          },
          {
            label: 'Giày Bảo Hộ',
            subtitle: 'Mũi thép chống va đập & đế Kevlar chống đinh',
            subCategory: 'Giày Bảo Hộ',
            visualKind: 'safety',
          },
          {
            label: 'Găng Tay Bảo Hộ',
            subtitle: 'Chống cắt cấp độ cao, phủ PU tăng độ bám',
            subCategory: 'Găng Tay Bảo Hộ',
            visualKind: 'safety',
          },
          {
            label: 'Nón bảo hộ',
            subtitle: 'Vỏ nhựa ABS chịu lực có khóa vặn chắc chắn',
            subCategory: 'Nón bảo hộ',
            visualKind: 'safety',
          },
        ],
      },
    ],
    featuredBrands: ['Total', 'Milwaukee', 'Stanley'],
    priceBrackets: [
      { label: 'Dưới 1 triệu', min: 0, max: 1000000 },
    ],
  },
];
