/**
 * @file src/data/categoryGuides.ts
 * @description Nội dung giới thiệu đầu trang và bài viết kiến thức ngắn ở cuối mỗi trang danh mục (theo cấu trúc chuẩn của trang Máy hàn & Phụ kiện).
 * Related: CategoryLandingPage.tsx, CategoryExplorerPage.tsx, data/categories.ts.
 */

import { FeaturedCategoryItem } from '../types/store';

export interface CategoryGuideParagraph {
  lead?: string;
  body: string;
}

export interface CategoryEditorialCopy {
  headingTitle: string;
  introParagraphs: string[];
  brandsHighlight: string;
  articleTitle: string;
  articleLead: string;
  articlePoints: CategoryGuideParagraph[];
}

const CATEGORY_EDITORIAL_MAP: Record<string, CategoryEditorialCopy> = {
  'may-han': {
    headingTitle: 'Hàn — Máy hàn & Phụ kiện',
    introParagraphs: [
      'Bạn cần tìm mua máy hàn và phụ kiện ngành hàn chính hãng? GPA Tools cung cấp đầy đủ thiết bị từ xưởng cơ khí công nghiệp đến thợ lắp đặt dân dụng — bao gồm bộ dụng cụ hàn kết hợp, máy hàn que, máy TIG, máy hàn MIG, máy cắt plasma, máy hàn cơ cùng đầy đủ nón hàn, dây hàn CO2, que hàn, que bù và phụ kiện gió đá.',
    ],
    brandsHighlight: 'Jasic, Dekton, Total, Hukan',
    articleTitle: 'Sự khác biệt giữa hàn MIG, hàn que và hàn TIG là gì?',
    articleLead:
      'Có nhiều công nghệ hàn khác nhau, mỗi dòng máy phù hợp với độ dày kim loại và yêu cầu thẩm mỹ riêng của từng công việc:',
    articlePoints: [
      {
        lead: 'Hàn MIG (Wire-Feed):',
        body: 'Dễ làm quen và tốc độ hàn nhanh nhất. Phù hợp hàn sắt hộp mỏng, cửa cổng, khung kèo bằng cuộn dây lõi thuốc không dùng khí hoặc dùng khí bảo vệ CO2.',
      },
      {
        lead: 'Hàn Que (MMA / Hồ quang tay):',
        body: 'Chịu được môi trường gió bụi ngoài trời công trình, hàn kết cấu thép dày rất ngấu và ít phụ thuộc khí bảo vệ.',
      },
      {
        lead: 'Hàn TIG & Cắt Plasma:',
        body: 'Hàn TIG dùng kim Vonfram và khí Argon cho mối hàn Inox/Nhôm cực kỳ chính xác, sáng đẹp; còn máy cắt Plasma chuyên cắt tách thép tấm, bản mã nhanh gấp nhiều lần đá cắt truyền thống.',
      },
    ],
  },
  'phu-kien-may-han': {
    headingTitle: 'Phụ kiện máy hàn & Vật tư tiêu hao',
    introParagraphs: [
      'Tổng hợp đầy đủ phụ kiện thay thế và vật tư tiêu hao ngành hàn tại GPA Tools: từ nón hàn tự động tối, súng hàn MIG/TIG, bép cắt Plasma, kìm hàn đồng 500A đến cuộn dây hàn CO2, que hàn sắt, que bù Inox và bộ phụ kiện gió đá an toàn.',
    ],
    brandsHighlight: 'Jasic, Dekton, Total',
    articleTitle: 'Cách chọn phụ kiện & vật tư hàn đúng chuẩn theo từng dòng máy',
    articleLead:
      'Sử dụng đúng phụ kiện và vật tư tiêu hao giúp mối hàn ngấu đẹp, ít bắn tia và bảo vệ tối đa tuổi thọ máy:',
    articlePoints: [
      {
        lead: 'Phụ kiện hàn Que & Nón bảo hộ:',
        body: 'Nên chọn kìm hàn lõi đồng 300A–500A kèm cáp đồng mềm và nón hàn điện tử True Color cảm biến nhạy để bảo vệ mắt khỏi tia UV/IR.',
      },
      {
        lead: 'Phụ kiện MIG / TIG / Plasma:',
        body: 'Kiểm tra đúng chuẩn giắc kết nối (Euro, 2 chân, DKJ) và đúng cỡ bép đồng (0.8mm/1.0mm cho MIG; PT31/AG60 cho Plasma) để cấp dây và chia khí đều.',
      },
      {
        lead: 'Dây hàn, Que hàn & Que bù:',
        body: 'Bảo quản cuộn dây hàn CO2, que hàn E6013 và que bù Inox ER308L nơi khô ráo để tránh rỗ khí và giúp hồ quang bắt nhạy ngay lần chạm đầu tiên.',
      },
    ],
  },
  'dung-cu-dung-pin': {
    headingTitle: 'Dụng cụ dùng pin',
    introParagraphs: [
      'Khám phá hệ sinh thái dụng cụ dùng pin không chổi than chính hãng tại GPA Tools — từ máy khoan pin 12V–21V, máy siết bu lông lực lớn 330Nm–881Nm, máy hút bụi công nghiệp dùng pin đến máy cưa tỉa cành sân vườn và hệ pin sạc xả cao.',
    ],
    brandsHighlight: 'Milwaukee, DeWalt, Makita, Dekton, Hukan, DCK, Total',
    articleTitle: 'Lưu ý quan trọng khi chọn máy dùng pin & hệ chân pin phổ thông',
    articleLead:
      'Chọn đúng động cơ và nền tảng pin ngay từ đầu giúp anh em thợ tối ưu chi phí đầu tư lâu dài:',
    articlePoints: [
      {
        lead: 'Động cơ Không Chổi Than (Brushless):',
        body: 'Cho hiệu suất cao hơn 25–30%, máy chạy mát khi khoan/siết liên tục, tiết kiệm dung lượng pin và không cần thay chổi than định kỳ.',
      },
      {
        lead: 'Đồng bộ hệ chân pin (M21 / 18V):',
        body: 'Khi dùng chung một hệ pin phổ thông, chỉ cần 2 viên pin dung lượng 4.0Ah–5.0Ah là có thể luân phiên cho cả máy khoan, máy mài, máy siết bu lông và quạt pin công trình.',
      },
      {
        lead: 'Chọn đúng lực siết & cấp điện áp:',
        body: 'Gia đình và lắp tủ nội thất phù hợp dòng 12V–16.8V nhỏ gọn; thợ sắt, điện nước và gara ô tô nên ưu tiên dòng 18V–21V lực siết từ 90Nm trở lên.',
      },
    ],
  },
  'dung-cu-dung-dien': {
    headingTitle: 'Dụng cụ dùng điện 220V / 380V',
    introParagraphs: [
      'Danh mục dụng cụ dùng điện công suất lớn phục vụ thi công công trình và xưởng sản xuất: máy mài góc 100mm–180mm, khoan động lực, khoan bê tông SDS, máy cắt sắt bàn, máy khoan từ, máy cắt rãnh tường, motor điện 1 pha/3 pha và thiết bị nâng hạ tời điện.',
    ],
    brandsHighlight: 'Makita, Bosch, DCK, Total, Dekton',
    articleTitle: 'Phân biệt công dụng các nhóm dụng cụ điện trong xây dựng & cơ khí',
    articleLead:
      'Ưu điểm lớn nhất của dụng cụ cắm điện trực tiếp là duy trì công suất ổn định suốt ca làm việc nặng:',
    articlePoints: [
      {
        lead: 'Khoan động lực vs Khoan bê tông SDS:',
        body: 'Khoan động lực đầu kẹp 13mm linh hoạt cho sắt, gỗ, tường gạch; còn khoan đục bê tông chuẩn SDS-Plus/SDS-Max có lực đập piston mạnh chuyên khoan cấy thép và đục phá bê tông cứng.',
      },
      {
        lead: 'Máy mài góc & Máy cắt chuyên dụng:',
        body: 'Ưu tiên dòng có công tắc trượt an toàn hoặc tính năng chống khởi động lại (Anti-Restart) cùng động cơ dây đồng 100% chịu tải tốt khi cắt sắt, đá và gạch men.',
      },
      {
        lead: 'Motor điện & Tời nâng hạ:',
        body: 'Kiểm tra rõ điện áp nguồn (1 pha 220V hoặc 3 pha 380V) và tải trọng nâng định mức để đảm bảo vận hành an toàn tại nhà xưởng.',
      },
    ],
  },
  'dung-cu-cam-tay': {
    headingTitle: 'Dụng cụ cầm tay & Đồ nghề cơ khí',
    introParagraphs: [
      'Trang bị đầy đủ đồ nghề sửa chữa và cơ khí chuẩn xưởng tại GPA Tools: từ bộ tuýp cờ lê thép Cr-V, kìm cách điện 1000V, hộp và tủ xe đẩy đựng đồ nghề đến dụng cụ cắt, bộ taro ren, đinh vít công nghiệp và xe đẩy hàng thủy lực.',
    ],
    brandsHighlight: 'Total, Stanley, Milwaukee, Makita',
    articleTitle: 'Tiêu chí chọn bộ đồ nghề cầm tay bền bỉ cho thợ và gia đình',
    articleLead:
      'Đồ nghề chất lượng tốt giúp thao tác chính xác, không làm toét đầu ốc và đảm bảo an toàn điện cơ:',
    articlePoints: [
      {
        lead: 'Chất liệu thép hợp kim Cr-V & Cr-Mo:',
        body: 'Bộ tuýp, cờ lê, mỏ lết và cần siết chế tạo từ thép Chrome Vanadium (Cr-V) mạ mờ chống gỉ chịu lực vặn cao, hạn chế nứt vỡ ngàm khi siết bulong kẹt.',
      },
      {
        lead: 'Dụng cụ cách điện chuẩn VDE 1000V:',
        body: 'Thợ điện dân dụng và công nghiệp nên trang bị kìm cắt, kìm mũi nhọn và tua vít cách điện 2 lớp đạt chuẩn VDE để làm việc an toàn gần tủ điện.',
      },
      {
        lead: 'Giải pháp bảo quản gọn gàng:',
        body: 'Sử dụng tủ đồ nghề, thùng nhựa ABS chịu lực hoặc túi vải bố nhiều ngăn giúp phân loại rõ từng kích thước mũi khoan, đinh vít và dụng cụ đo.',
      },
    ],
  },
  'dung-cu-khi-nen': {
    headingTitle: 'Dụng cụ khí nén & Máy nén khí',
    introParagraphs: [
      'Cung cấp các dòng máy nén khí không dầu giảm âm 30L–50L chạy êm ái cùng trọn bộ đồng hồ đo áp suất, cuộn dây hơi áp lực cao và phụ kiện khí nén chuyên dụng cho tiệm sửa xe, phòng nha khoa, xưởng mộc và gia đình.',
    ],
    brandsHighlight: 'Dekton, Total, DCK, Bosch',
    articleTitle: 'Cách chọn dung tích bình nén khí và dây hơi phù hợp nhu cầu',
    articleLead:
      'Lựa chọn đúng công suất motor và dung tích bình chứa giúp máy nạp hơi nhanh và tiết kiệm điện:',
    articlePoints: [
      {
        lead: 'Máy nén khí không dầu giảm âm:',
        body: 'Vận hành cực êm dưới 60–65dB và cho nguồn khí sạch không lẫn hơi dầu, lý tưởng cho gia đình, phun sơn mỹ nghệ hoặc xịt vệ sinh thiết bị điện tử.',
      },
      {
        lead: 'Dung tích bình 30L – 50L:',
        body: 'Bình 30L gọn nhẹ dễ di chuyển để xì khô, bắn đinh gỗ, bơm lốp; còn bình 50L trở lên cho lượng hơi dự trữ lớn giúp bắn súng mở ốc liên tục không hụt áp.',
      },
      {
        lead: 'Kiểm tra dây hơi & khớp nối nhanh:',
        body: 'Chọn dây hơi PU chịu áp từ 8–12 Bar kết hợp đồng hồ đo áp chính xác để kiểm soát lưu lượng khí cấp cho từng thiết bị.',
      },
    ],
  },
  'may-rua-ap-luc': {
    headingTitle: 'Máy rửa áp lực & Phụ kiện xịt rửa',
    introParagraphs: [
      'Các dòng máy rửa xe cao áp chỉnh áp dùng motor cảm ứng từ lõi đồng chạy êm, áp lực xịt mạnh mẽ giúp rửa ô tô, xe máy, vệ sinh điều hòa, xịt rong rêu sân vườn và chuồng trại nhanh chóng.',
    ],
    brandsHighlight: 'Dekton, Bosch, Total, Hukan',
    articleTitle: 'Bí quyết chọn mua và sử dụng máy rửa xe chỉnh áp bền bỉ',
    articleLead:
      'Đầu tư máy rửa xe motor từ chỉnh áp mang lại độ bền cao gấp nhiều lần dòng chổi than giá rẻ:',
    articlePoints: [
      {
        lead: 'Motor cảm ứng từ lõi đồng 100%:',
        body: 'Chạy êm ái, tự hút nước từ xô chậu ổn định và chịu tải liên tục nhiều giờ mà không nóng quá nhiệt.',
      },
      {
        lead: 'Van chỉnh áp lực linh hoạt:',
        body: 'Khi rửa dàn lạnh máy lạnh hoặc xe máy nên hạ áp xuống mức 30–50 Bar; khi đánh bật bùn đất sân vườn có thể tăng lên mức tối đa 120–150 Bar.',
      },
      {
        lead: 'Lắp lọc rác & xả áp sau khi dùng:',
        body: 'Luôn gắn đầu lọc cặn ở dây cấp nước và bóp cò xả hết áp dư trước khi cất máy để bảo vệ phớt nước và rơ-le tự ngắt.',
      },
    ],
  },
  'may-phat-dien': {
    headingTitle: 'Máy phát điện dân dụng & Công trình',
    introParagraphs: [
      'Cung cấp các dòng máy phát điện chạy xăng công nghệ Inverter chống ồn siêu êm cho gia đình, văn phòng và máy phát điện công suất lớn phục vụ máy hàn, máy cắt tại công trường chưa có điện lưới.',
    ],
    brandsHighlight: 'Total, Dekton, Makita',
    articleTitle: 'Hướng dẫn tính công suất máy phát điện an toàn tránh quá tải',
    articleLead:
      'Chọn đúng mức công suất phát định mức giúp bảo vệ thiết bị gia dụng và máy móc thi công:',
    articlePoints: [
      {
        lead: 'Tính tổng công suất + hệ số khởi động:',
        body: 'Các thiết bị có motor như tủ lạnh, máy bơm nước, máy điều hòa cần dòng khởi động gấp 2–3 lần bình thường, vì vậy nên chọn máy phát dư 20–30% công suất.',
      },
      {
        lead: 'Máy phát điện Inverter sóng sin chuẩn:',
        body: 'Cho điện áp ra ổn định an toàn tuyệt đối cho tivi, laptop, hệ thống camera và tiết kiệm nhiên liệu tự động theo mức tải.',
      },
      {
        lead: 'Bảo dưỡng định kỳ:',
        body: 'Thay nhớt máy sau mỗi 50–100 giờ chạy và đặt máy ở nơi thông thoáng ngoài trời để đảm bảo an toàn khí thải.',
      },
    ],
  },
  'may-can-bang-laser': {
    headingTitle: 'Máy cân bằng Laser tia xanh',
    introParagraphs: [
      'Các dòng máy cân mực laser 5 tia, 12 tia xanh 3D siêu sáng tự cân bằng dùng cho thợ ốp lát gạch, thi công trần thạch cao, lắp đặt cửa nhôm kính và lấy cốt xây dựng ngoài trời.',
    ],
    brandsHighlight: 'Akuza, Bosch, Hukan, Makita',
    articleTitle: 'Kinh nghiệm chọn máy cân mực Laser rõ nét cả trong nhà và ngoài trời',
    articleLead:
      'Độ chính xác của bóng diode laser và cơ chế khóa tia quyết định tốc độ thi công công trình:',
    articlePoints: [
      {
        lead: 'Ưu tiên bóng Laser tia xanh công suất cao:',
        body: 'Tia xanh có độ sáng rõ hơn tia đỏ gấp 3–4 lần dưới ánh sáng ban ngày, giúp thợ dễ quan sát đường mực ở cự ly 15–30m.',
      },
      {
        lead: 'Chế độ 12 tia 3D & Chức năng khóa tia nghiêng:',
        body: 'Phủ 3 mặt phẳng 360° giúp lấy vuông góc tường-sàn-trần cùng lúc và hỗ trợ chế độ khóa tia khi thi công cầu thang, mái dốc.',
      },
      {
        lead: 'Kết hợp chân đế nâng & pin dung lượng lớn:',
        body: 'Nên chọn bộ có kèm 2 pin dung lượng cao, điều khiển từ xa và giá treo nam châm để thao tác một người cực kỳ nhàn.',
      },
    ],
  },
  'thiet-bi-kiem-tra-do-luong': {
    headingTitle: 'Thiết bị kiểm tra & Đo lường kỹ thuật',
    introParagraphs: [
      'Phân phối đầy đủ thiết bị đo đạc chính xác phục vụ kỹ sư cơ khí, thợ điện công nghiệp và xây dựng: thước đo khoảng cách laser, ampe kìm, đồng hồ vạn năng, máy đo điện trở đất, thước kẹp panme đồng hồ so và máy dò khí gas/độ ẩm/âm thanh.',
    ],
    brandsHighlight: 'Bosch, Total, Milwaukee',
    articleTitle: 'Cách chọn thiết bị đo điện & đo cơ khí chuẩn xác theo nhu cầu',
    articleLead:
      'Mỗi lĩnh vực kỹ thuật đòi hỏi thang đo và độ sai số tiêu chuẩn khác nhau:',
    articlePoints: [
      {
        lead: 'Đo điện dân dụng & Công nghiệp:',
        body: 'Ưu tiên đồng hồ vạn năng hoặc ampe kìm có tính năng True-RMS và chuẩn an toàn CAT III 600V giúp đo dòng AC/DC chính xác trên biến tần và tủ điện.',
      },
      {
        lead: 'Đo kiểm cơ khí chính xác:',
        body: 'Thước kẹp điện tử độ chia 0.01mm, panme đo ngoài và đồng hồ so giúp kiểm tra dung sai trục, lỗ gia công CNC nhanh chóng.',
      },
      {
        lead: 'Kiểm tra an toàn môi trường & công trình:',
        body: 'Máy đo độ ẩm gỗ/bê tông, máy dò rò rỉ khí gas và thước đo laser 50m giúp nghiệm thu công trình nhanh gọn và chuyên nghiệp.',
      },
    ],
  },
  thang: {
    headingTitle: 'Thang nhôm gia đình & Công trình',
    introParagraphs: [
      'Đa dạng các dòng thang nhôm rút đôi chữ A, thang nhôm ghế tay vịn bản to cho gia đình, thang gấp 4 đoạn, thang trượt chữ I, thang cách điện sợi thủy tinh và thang dây thoát hiểm đạt chuẩn an toàn Châu Âu EN131.',
    ],
    brandsHighlight: 'Nikawa, Stanley, Total',
    articleTitle: 'Chọn đúng loại thang nhôm an toàn cho gia đình, người lớn tuổi và thợ điện',
    articleLead:
      'Tải trọng khung nhôm, độ dày ống và thiết kế chân đế chống trượt là 3 yếu tố bắt buộc khi chọn thang:',
    articlePoints: [
      {
        lead: 'Thang ghế bản to có tay vịn (2–6 bậc):',
        body: 'Thiết kế bậc đứng rộng rãi, tay vịn chắc chắn giúp phụ nữ và người lớn tuổi thắp hương, lau dọn tủ bếp trên cao cực kỳ vững vàng.',
      },
      {
        lead: 'Thang nhôm rút đôi chữ A & Thang gấp 4 đoạn:',
        body: 'Thu gọn vừa cốp ô tô hoặc sau xe máy, dễ dàng chuyển đổi giữa thế chữ A tự đứng và thế chữ I duỗi thẳng đến 4.4m–5.6m.',
      },
      {
        lead: 'Thang cách điện sợi thủy tinh:',
        body: 'Lựa chọn bắt buộc cho thợ điện lực và kỹ thuật viên trạm biến áp nhờ khả năng cách điện an toàn lên tới hàng chục kV.',
      },
    ],
  },
  'bao-ho-lao-dong': {
    headingTitle: 'Bảo hộ lao động & Dụng cụ cách điện',
    introParagraphs: [
      'Cung cấp trang bị bảo hộ đạt chuẩn cho anh em thợ công trình và nhà máy: giày bảo hộ mũi thép chống đinh, kính chắn bụi tia UV, nón bảo hộ, găng tay chống cắt cấp độ cao cùng bộ găng, ủng, sào và ghế cách điện 10–35kV.',
    ],
    brandsHighlight: 'Milwaukee, Total, Stanley',
    articleTitle: 'Trang bị bảo hộ thiết yếu giúp giảm thiểu rủi ro tại xưởng và công trình',
    articleLead:
      'Đầu tư đúng thiết bị bảo hộ cá nhân giúp làm việc tự tin, thoải mái suốt cả ngày:',
    articlePoints: [
      {
        lead: 'Bảo vệ mắt, tai & hô hấp:',
        body: 'Luôn đeo kính bảo hộ đạt chuẩn ANSI khi cắt mài kim loại và mặt nạ lọc bụi mịn PM2.5 khi cắt gạch, chà nhám tường.',
      },
      {
        lead: 'Giày mũi thép & Găng tay chống cắt:',
        body: 'Giày bảo hộ mũi thép lót Kevlar bảo vệ bàn chân khỏi vật nặng rơi và đinh nhọn; găng tay phủ PU chống cắt tăng độ bám khi cầm tôn thép.',
      },
      {
        lead: 'Trang bị cách điện cao áp 10kV – 35kV:',
        body: 'Các kỹ thuật viên điện trung thế cần kiểm tra tem kiểm định định kỳ trên găng tay cao su, ủng cách điện và sào thao tác.',
      },
    ],
  },
};

const FEATURED_TO_ROOT_FALLBACK: Record<string, string> = {
  'may-han-phu-kien': 'may-han',
  'may-khoan-pin': 'dung-cu-dung-pin',
  'may-siet-bulong': 'dung-cu-dung-pin',
  'dung-cu-lam-vuon': 'dung-cu-dung-pin',
  'pin-va-sac': 'dung-cu-dung-pin',
  'may-mai': 'dung-cu-dung-dien',
  'may-duc-be-tong': 'dung-cu-dung-dien',
  'may-cat-sat': 'dung-cu-dung-dien',
  'may-hut-bui': 'dung-cu-dung-dien',
  'do-nghe': 'dung-cu-cam-tay',
  'may-nen-khi': 'dung-cu-khi-nen',
  'may-rua-xe': 'may-rua-ap-luc',
  'may-laser': 'may-can-bang-laser',
  'thang-nhom': 'thang',
};

export function getCategoryEditorialCopy(
  category: FeaturedCategoryItem,
  brands: string[],
  overview?: string
): CategoryEditorialCopy {
  const mappedKey =
    CATEGORY_EDITORIAL_MAP[category.id]
      ? category.id
      : FEATURED_TO_ROOT_FALLBACK[category.id] ?? category.categoryId ?? '';

  const preset = CATEGORY_EDITORIAL_MAP[mappedKey];
  if (preset) {
    const isExactMatch = mappedKey === category.id || (category.id === 'may-han-phu-kien' && mappedKey === 'may-han');
    if (isExactMatch) {
      return preset;
    }
    return {
      ...preset,
      headingTitle: category.name,
      introParagraphs: [
        overview
          ? `${category.tagline}. ${overview}`
          : `${category.tagline}. Khám phá các dòng ${category.name.toLowerCase()} chính hãng đang phân phối tại GPA Tools.`,
      ],
      brandsHighlight: brands.length > 0 ? brands.join(', ') : preset.brandsHighlight,
    };
  }

  return {
    headingTitle: category.name,
    introParagraphs: [
      overview
        ? `${category.tagline}. ${overview}`
        : `${category.tagline}. GPA Tools cung cấp đầy đủ sản phẩm chính hãng, sẵn hàng giao nhanh toàn quốc.`,
    ],
    brandsHighlight: brands.length > 0 ? brands.join(', ') : 'Makita, Milwaukee, DeWalt, Dekton, Total',
    articleTitle: `Hướng dẫn chọn mua ${category.name} phù hợp nhu cầu`,
    articleLead: `Khi lựa chọn thiết bị trong nhóm ${category.name}, anh em thợ nên cân nhắc 3 yếu tố chính sau:`,
    articlePoints: [
      {
        lead: 'Công suất & Tần suất làm việc:',
        body: 'Chọn dòng máy phù hợp với vật liệu thi công thực tế để tránh quá tải động cơ và đảm bảo hiệu suất ổn định.',
      },
      {
        lead: 'Nguồn linh kiện & Phụ kiện thay thế:',
        body: 'Ưu tiên sản phẩm sử dụng chuẩn phụ kiện thông dụng giúp dễ dàng tìm mua vật tư tiêu hao và bảo dưỡng lâu dài.',
      },
      {
        lead: 'Chế độ bảo hành chính hãng:',
        body: 'Tất cả thiết bị tại GPA Tools đều được kiểm tra tải kỹ lưỡng và hỗ trợ bảo hành điện tử minh bạch.',
      },
    ],
  };
}
