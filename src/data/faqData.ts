/**
 * @file frontend/src/data/faqData.ts
 * Chức năng: Lưu danh sách câu hỏi thường gặp (FAQ) phục vụ hiển thị giao diện và xuất Schema.org FAQPage cho SEO.
 * Liên quan: frontend/src/components/catalog/FaqSection.tsx, frontend/src/hooks/useStorefrontSeo.ts, frontend/admin_page/server/storefrontSeo.ts.
 * Vị trí: frontend/src/data/faqData.ts
 */

/**
 * Chức năng: Định nghĩa nhóm chủ đề câu hỏi thường gặp dùng cho bộ lọc tab FAQ.
 * Liên quan: frontend/src/components/catalog/FaqSection.tsx (`FaqSection`).
 * Vị trí: frontend/src/data/faqData.ts
 */
export type FaqCategoryId = 'all' | 'warranty' | 'shipping' | 'technical' | 'payment';

/**
 * Chức năng: Khai báo cấu trúc dữ liệu một mục câu hỏi - trả lời FAQ.
 * Liên quan: Mảng `STORE_FAQ_ITEMS` bên dưới và `FaqSection.tsx`.
 * Vị trí: frontend/src/data/faqData.ts
 */
export interface FaqItem {
  id: string;
  category: Exclude<FaqCategoryId, 'all'>;
  categoryLabel: string;
  question: string;
  answer: string;
}

/**
 * Chức năng: Danh sách 8 câu hỏi thường gặp chuẩn hóa dùng cho trang chủ và JSON-LD FAQPage.
 * Liên quan: frontend/src/components/catalog/FaqSection.tsx, frontend/src/hooks/useStorefrontSeo.ts, frontend/admin_page/server/storefrontSeo.ts.
 * Vị trí: frontend/src/data/faqData.ts
 */
export const STORE_FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-authentic',
    category: 'warranty',
    categoryLabel: 'Chính hãng',
    question: 'Làm sao kiểm tra máy móc tại GPA Tools có phải hàng chính hãng 100% không?',
    answer:
      'Mỗi sản phẩm từ các thương hiệu Makita, Milwaukee, DeWalt, Bosch, Dekton, Hukan, Jasic, Total đều có nguyên tem chống giả của hãng, mã QR/Serial kích hoạt bảo hành điện tử trực tiếp trên hệ thống nhà sản xuất. GPA Tools cam kết đền bù 200% giá trị đơn hàng nếu phát hiện hàng giả hoặc hàng dựng kém chất lượng.',
  },
  {
    id: 'faq-warranty-15d',
    category: 'warranty',
    categoryLabel: 'Bảo hành & Đổi trả',
    question: 'Chính sách đổi mới trong 15 ngày và bảo hành điện tử theo số điện thoại hoạt động ra sao?',
    answer:
      'Nếu máy phát sinh lỗi kỹ thuật từ nhà sản xuất trong 15 ngày đầu, GPA Tools hỗ trợ đổi mới 1-1 tận nơi mà không yêu cầu giữ lại vỏ hộp giấy. Sau thời gian đổi mới, toàn bộ thông tin bảo hành (từ 6 đến 36 tháng tùy hãng) được lưu tự động theo số điện thoại đặt hàng để bạn tra cứu bất cứ lúc nào.',
  },
  {
    id: 'faq-battery-compat',
    category: 'technical',
    categoryLabel: 'Pin & Sạc',
    question: 'Pin 21V chân phổ thông M21 (Dekton, Hukan) có dùng chung được với thân máy Makita 18V không?',
    answer:
      'Các dòng máy dùng chân pin phổ thông M21 (như Dekton, Hukan và một số mẫu thân máy chuẩn chân Makita 18V LXT) có thể lắp chung pin với nhau. Tuy nhiên, với các máy tải nặng như máy mài góc, máy cắt hoặc máy siết bulong lực lớn trên 500Nm, bạn nên ưu tiên pin dòng xả cao (10 cell hoặc 15 cell dòng xả 15C–20C) để máy chạy đủ công suất và không bị ngắt mạch bảo vệ.',
  },
  {
    id: 'faq-drill-vs-hammer',
    category: 'technical',
    categoryLabel: 'Chọn máy đúng việc',
    question: 'Nên chọn máy khoan động lực 2-3 chức năng đầu kẹp 13mm hay máy khoan bê tông chuyên dụng SDS-Plus?',
    answer:
      'Nếu bạn chủ yếu bắt vít, khoan gỗ, khoan sắt và thỉnh thoảng khoan tường gạch treo kệ bằng mũi 6–8mm, máy khoan pin 18V/21V đầu kẹp 13mm là lựa chọn gọn nhẹ và đa năng nhất. Nếu bạn thường xuyên khoan bê tông mác cao, đục rãnh điện nước hoặc đi tắc kê nở sắt từ phi 10mm trở lên, hãy chọn máy khoan búa 3 chức năng đầu gài SDS-Plus.',
  },
  {
    id: 'faq-welding-type',
    category: 'technical',
    categoryLabel: 'Máy hàn',
    question: 'Thợ mới hoặc dùng gia đình nên mua máy hàn que (MMA) hay máy hàn MIG không dùng khí?',
    answer:
      'Máy hàn MIG mini không dùng khí rất dễ thao tác cho người mới vì chỉ cần bóp cò là ra hồ quang ổn định, mối hàn ít xỉ và không bị thủng khi hàn sắt hộp mỏng 0.8–1.4mm. Trong khi đó, máy hàn que (MMA) gọn nhẹ, chi phí que hàn rẻ và phù hợp hơn khi phải leo trèo ngoài công trình gió lớn hoặc hàn kết cấu thép dày.',
  },
  {
    id: 'faq-shipping-inspect',
    category: 'shipping',
    categoryLabel: 'Giao nhận',
    question: 'Tôi có được mở hộp kiểm tra và chạy thử máy trước khi thanh toán COD không?',
    answer:
      'Có. GPA Tools áp dụng đồng kiểm 100% đơn hàng trên toàn quốc: bạn được mở kiện hàng kiểm tra đúng model, đầy đủ phụ kiện, tem chính hãng và lắp pin hoặc cắm điện chạy thử không tải trước khi thanh toán cho nhân viên giao hàng. Đơn nội thành TP.HCM và Hà Nội giao hỏa tốc trong 2 giờ.',
  },
  {
    id: 'faq-vat-b2b',
    category: 'payment',
    categoryLabel: 'Hóa đơn & Doanh nghiệp',
    question: 'GPA Tools có xuất hóa đơn VAT điện tử và báo giá chiết khấu cho đội thợ / doanh nghiệp không?',
    answer:
      'GPA Tools xuất hóa đơn VAT điện tử ngay trong ngày cho mọi đơn hàng cá nhân lẫn doanh nghiệp. Với nhà thầu xây dựng, xưởng cơ khí hoặc đội thi công đặt từ 5 thiết bị trở lên, bộ phận B2B sẽ gửi báo giá riêng kèm chính sách chiết khấu và hỗ trợ kỹ thuật định kỳ.',
  },
  {
    id: 'faq-installment',
    category: 'payment',
    categoryLabel: 'Trả góp 0%',
    question: 'Mua máy móc công trình giá trị cao có hỗ trợ trả góp 0% lãi suất không?',
    answer:
      'Các đơn hàng từ 2.000.000₫ trở lên đều hỗ trợ trả góp 0% lãi suất qua thẻ tín dụng (kỳ hạn 3–12 tháng) hoặc thanh toán chia kỳ qua Kredivo / Fundiin duyệt hồ sơ trực tuyến trong 3 phút, không cần chứng minh thu nhập.',
  },
];
