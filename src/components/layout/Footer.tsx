/**
 * @file frontend/src/components/layout/Footer.tsx
 * Chức năng: Chân trang (Footer) GPA (Gia Phúc Ân) Tools hiển thị thông tin Công Ty TNHH Gia Phúc Ân, Kết nối Facebook, Chính sách bán hàng, Liên kết nhanh, Hình thức thanh toán (AlePay, VNPAY, MoMo, mPOS.vn, VISA, ZaloPay), Cửa hàng uỷ quyền (JASIC, DEKTON), Form Đăng ký nhận tin khuyến mãi và Bản đồ Cửa hàng gần bạn.
 * Liên quan: frontend/src/App.tsx, frontend/src/data/storeShowcase.ts, frontend/src/utils/seoUrls.ts, frontend/src/components/warranty/WarrantyLookupModal.tsx, frontend/src/components/advisor/TechnicalAdvisorModal.tsx.
 * Vị trí: frontend/src/components/layout/Footer.tsx
 */

import React, { useState } from 'react';
import {
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  PhoneCall,
  X,
} from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';

/**
 * Chức năng: Khai báo kiểu props truyền từ App vào component Footer để tìm kiếm thương hiệu ủy quyền và mở hộp thoại bảo hành/tư vấn.
 * Liên quan: frontend/src/App.tsx.
 * Vị trí: frontend/src/components/layout/Footer.tsx
 */
interface FooterProps {
  onSearchKeyword?: (keyword: string) => void;
  onOpenWarranty: () => void;
  onOpenAdvisor: () => void;
}

/**
 * Chức năng: Định nghĩa cấu trúc dữ liệu tọa độ và thông tin chi nhánh cửa hàng cho bản đồ OpenStreetMap.
 * Liên quan: Mảng `SHOWROOMS` và khối `Cửa hàng gần bạn` bên dưới.
 * Vị trí: frontend/src/components/layout/Footer.tsx
 */
interface ShowroomLocation {
  id: 'pm';
  label: string;
  city: string;
  address: string;
  hours: string;
  phone: string;
  lat: number;
  lng: number;
  bbox: string;
}

/**
 * Chức năng: Danh sách chi nhánh cửa hàng trong mục Cửa hàng gần bạn (đã xóa TP.HCM và Hà Nội, chỉ giữ trụ sở chính TX Phú Mỹ).
 * Liên quan: Khối bản đồ tương tác `Cửa hàng gần bạn` trong `Footer`.
 * Vị trí: frontend/src/components/layout/Footer.tsx
 */
const SHOWROOMS: ShowroomLocation[] = [
  {
    id: 'pm',
    label: 'TX Phú Mỹ (Trụ sở chính)',
    city: 'TX Phú Mỹ, Bà Rịa - Vũng Tàu',
    address: '352 Độc Lập (QL 51), Phường Phú Mỹ, TX Phú Mỹ',
    hours: 'Mua hàng: 8h - 22h · Bảo hành: 8h - 17h',
    phone: '0977446556',
    lat: 10.5928,
    lng: 107.0496,
    bbox: '107.0410%2C10.5865%2C107.0585%2C10.5990',
  },
];

/**
 * Chức năng: Danh sách nội dung chi tiết cho 6 mục Chính sách bán hàng và các mục thông tin liên kết nhanh khi người dùng nhấp xem.
 * Liên quan: Hàm `openPolicyInfo` và hộp thoại modal chính sách trong `Footer`.
 * Vị trí: frontend/src/components/layout/Footer.tsx
 */
const POLICY_DETAILS: Record<string, string> = {
  'Chính sách thanh toán':
    'Công Ty TNHH Gia Phúc Ân hỗ trợ đa dạng hình thức thanh toán: tiền mặt khi nhận hàng (COD), chuyển khoản ngân hàng, quét mã VNPAY, MoMo, ZaloPay, thẻ VISA và trả góp qua AlePay / mPOS.vn.',
  'Chính sách xử lí khiếu nại':
    'Mọi phản ánh về chất lượng máy, phụ kiện hoặc thái độ phục vụ được tiếp nhận trực tiếp qua số 0977446556 (8h - 22h) và email sale.giaphucan@gmail.com, cam kết phản hồi xử lý dứt điểm trong vòng 24 giờ.',
  'Chính sách vận chuyển và giao nhận':
    'Giao nhanh trong ngày khu vực TX Phú Mỹ, Bà Rịa - Vũng Tàu, TP.HCM và gửi chành xe / chuyển phát nhanh toàn quốc 1–3 ngày. Đơn hàng thiết bị được đóng gói chống sốc cẩn thận.',
  'Chính sách kiểm hàng':
    'Quý khách được quyền mở kiện hàng kiểm tra đúng mẫu mã, tem chống giả, đủ phụ kiện đi kèm và chạy thử máy không tải trước khi thanh toán cho đơn vị giao hàng.',
  'Chính sách bảo hành':
    'Thiết bị điện và máy pin chính hãng được bảo hành từ 6 đến 36 tháng theo tiêu chuẩn của từng hãng (Jasic, Dekton, Makita, Milwaukee, DeWalt, Bosch). Tiếp nhận bảo hành từ 8h - 17h hàng ngày tại 352 Độc Lập (QL 51), TX Phú Mỹ.',
  'Chính sách bảo mật thông tin':
    'Thông tin cá nhân, số điện thoại và lịch sử mua hàng của Quý khách chỉ phục vụ cho việc giao nhận, xuất hóa đơn và kích hoạt bảo hành điện tử; tuyệt đối không chia sẻ cho bên thứ ba.',
  'Đối tác & Khách hàng':
    'GPA Tools là cửa hàng uỷ quyền chính thức của Jasic, Dekton, Makita, Milwaukee, DeWalt, Bosch, Hukan, Total; đồng hành cung cấp vật tư thiết bị cho hàng trăm xưởng cơ khí, đội thợ và nhà thầu công trình.',
  'Kênh Facebook chính thức GPA Tools':
    'Theo dõi Fanpage Facebook chính thức của Công Ty TNHH Gia Phúc Ân (GPA Tools) để cập nhật livestream thử máy, hướng dẫn hàn cắt an toàn và lịch khuyến mãi hàng tuần.',
  'Kênh Zalo chính thức GPA Tools':
    'Kết nối trực tiếp Zalo GPA Tools qua số 0977446556 (8h - 22h) để nhận báo giá nhanh, gửi hình ảnh phụ kiện cần tìm và hỗ trợ bảo hành từ xa.',
};

/**
 * Chức năng: Component hiển thị biểu tượng 6 phương thức thanh toán theo mẫu (AlePay, VNPAY, MoMo, mPOS.vn, VISA, ZaloPay).
 * Liên quan: Cột 3 trong `Footer`.
 * Vị trí: frontend/src/components/layout/Footer.tsx
 */
const PaymentMethodTiles: React.FC = () => {
  return (
    <div
      className="mt-3 flex flex-wrap items-center gap-2"
      aria-label="Các hình thức thanh toán được chấp nhận"
    >
      {/* Chức năng: Thẻ logo AlePay (thanh toán trả góp & cổng thanh toán trực tuyến). */}
      {/* Liên quan: `PaymentMethodTiles` trong `Footer`. */}
      {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
      <div
        title="AlePay"
        className="flex h-11 w-11 flex-col items-center justify-center rounded-lg border border-[#E4E4E7] bg-white px-1 shadow-xs"
      >
        <div className="flex items-center text-[10px] font-extrabold leading-none tracking-tight">
          <span className="text-[#F59E0B]">Ale</span>
          <span className="text-[#0284C7]">Pay</span>
        </div>
        <span className="mt-0.5 text-[5.5px] font-medium leading-none text-[#71717A]">
          payment simplified
        </span>
      </div>

      {/* Chức năng: Thẻ logo VNPAY (quét mã QR VNPAY). */}
      {/* Liên quan: `PaymentMethodTiles` trong `Footer`. */}
      {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
      <div
        title="VNPAY"
        className="flex h-11 w-11 flex-col items-center justify-center rounded-lg border border-[#E4E4E7] bg-white px-1 shadow-xs"
      >
        <div className="flex items-center justify-center">
          <span className="inline-block h-2.5 w-2.5 -rotate-45 rounded-[2px] bg-[#005BAA]" />
          <span className="-ml-1 inline-block h-2.5 w-2.5 -rotate-45 rounded-[2px] bg-[#ED1C24]" />
        </div>
        <div className="mt-1 text-[8px] font-black leading-none tracking-tight">
          <span className="text-[#ED1C24]">VN</span>
          <span className="text-[#005BAA]">PAY</span>
        </div>
      </div>

      {/* Chức năng: Thẻ logo ví điện tử MoMo nền hồng đặc trưng. */}
      {/* Liên quan: `PaymentMethodTiles` trong `Footer`. */}
      {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
      <div
        title="MoMo"
        className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white p-1.5 shadow-xs"
      >
        <div className="flex h-full w-full flex-col items-center justify-center rounded-[5px] bg-[#A50064] text-[9px] font-black leading-[0.88] text-white">
          <span>mo</span>
          <span>mo</span>
        </div>
      </div>

      {/* Chức năng: Thẻ logo máy quẹt thẻ trả góp mPOS.vn. */}
      {/* Liên quan: `PaymentMethodTiles` trong `Footer`. */}
      {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
      <div
        title="mPOS.vn"
        className="flex h-11 w-11 flex-col items-center justify-center rounded-lg border border-[#E4E4E7] bg-white px-0.5 shadow-xs"
      >
        <div className="flex items-center gap-0.5 text-[7.5px] font-black leading-none">
          <span className="rounded-[2px] bg-[#EA580C] px-1 py-0.5 text-white">m</span>
          <span className="text-[#D97706]">POS</span>
          <span className="text-[6px] font-semibold text-[#71717A]">.vn</span>
        </div>
      </div>

      {/* Chức năng: Thẻ logo thanh toán quốc tế VISA nền xanh đậm. */}
      {/* Liên quan: `PaymentMethodTiles` trong `Footer`. */}
      {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
      <div
        title="VISA"
        className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#1E3A8A] bg-[#1434CB] shadow-xs"
      >
        <span className="text-[11px] font-black italic tracking-wider text-white">VISA</span>
      </div>

      {/* Chức năng: Thẻ logo ví điện tử ZaloPay. */}
      {/* Liên quan: `PaymentMethodTiles` trong `Footer`. */}
      {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
      <div
        title="ZaloPay"
        className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#0068FF] bg-[#0068FF] p-[3px] shadow-xs"
      >
        <div className="flex h-full w-full flex-col items-center justify-center rounded-[5px] bg-white leading-none">
          <span className="text-[8.5px] font-extrabold text-[#0068FF]">Zalo</span>
          <span className="mt-0.5 rounded-[2px] bg-[#00B14F] px-1 py-[1px] text-[7.5px] font-extrabold text-white">
            Pay
          </span>
        </div>
      </div>
    </div>
  );
};

/**
 * Chức năng: Component hiển thị footer hoàn chỉnh cho GPA Tools theo thông tin Công Ty TNHH Gia Phúc Ân và các ảnh mẫu đính kèm.
 * Liên quan: frontend/src/App.tsx, `SHOWROOMS`, `POLICY_DETAILS`, `PaymentMethodTiles`.
 * Vị trí: frontend/src/components/layout/Footer.tsx
 */
export const Footer: React.FC<FooterProps> = ({
  onSearchKeyword,
  onOpenWarranty,
  onOpenAdvisor,
}) => {
  const { settings: liveSettings, contentBlocks: liveContentBlocks } = useLiveCatalog();

  const SEED_DEFAULT_STORE_NAME = 'GPA Tools (Gia Phúc Ân)';
  const SEED_DEFAULT_ADDRESS = 'TP. Hồ Chí Minh — Hệ thống phân phối toàn quốc 63 tỉnh thành';
  const SEED_DEFAULT_PHONE = '1800-6868';
  const SEED_DEFAULT_EMAIL = 'cskh@gpatools.vn';

  const displayCompanyName =
    liveSettings?.storeName && liveSettings.storeName !== SEED_DEFAULT_STORE_NAME
      ? liveSettings.storeName
      : 'Công Ty TNHH Gia Phúc Ân';
  const displayAddress =
    liveSettings?.address && liveSettings.address !== SEED_DEFAULT_ADDRESS
      ? liveSettings.address
      : '352 Độc Lập (QL 51), Phường Phú Mỹ, TX Phú Mỹ';
  const displayPhone =
    liveSettings?.phone && liveSettings.phone !== SEED_DEFAULT_PHONE
      ? liveSettings.phone
      : '0977446556';
  const displayEmail =
    liveSettings?.email && liveSettings.email !== SEED_DEFAULT_EMAIL
      ? liveSettings.email
      : 'sale.giaphucan@gmail.com';
  const warrantyBlock = liveContentBlocks.find((b) => b.type === 'page_warranty');
  const shippingBlock = liveContentBlocks.find((b) => b.type === 'page_shipping');
  const footerBlocks = liveContentBlocks.filter((b) => b.type === 'footer');

  // Chức năng: Lưu email/SĐT đăng ký nhận tin khuyến mãi và hộp thoại xem nhanh chính sách (bản đồ cố định chi nhánh duy nhất tại TX Phú Mỹ).
  // Liên quan: Mục `Cửa hàng gần bạn`, form `Đăng ký nhận tin khuyến mãi` và modal `activePolicyModal`.
  // Vị trí: frontend/src/components/layout/Footer.tsx
  const [promoEmail, setPromoEmail] = useState('');
  const [promoPhone, setPromoPhone] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [activePolicyModal, setActivePolicyModal] = useState<{
    title: string;
    body: string;
    showWarrantyButton?: boolean;
  } | null>(null);

  const activeShowroom = SHOWROOMS[0];
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${activeShowroom.bbox}&layer=mapnik&marker=${activeShowroom.lat}%2C${activeShowroom.lng}`;
  const externalMapUrl = `https://www.openstreetmap.org/?mlat=${activeShowroom.lat}&mlon=${activeShowroom.lng}#map=17/${activeShowroom.lat}/${activeShowroom.lng}`;

  // Chức năng: Kiểm tra định dạng email/số điện thoại và phản hồi trạng thái khi khách gửi form Đăng ký nhận tin khuyến mãi.
  // Liên quan: Form `Đăng ký nhận tin khuyến mãi` và state `promoFeedback`.
  // Vị trí: frontend/src/components/layout/Footer.tsx
  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emailTrim = promoEmail.trim();
    const phoneTrim = promoPhone.trim();

    if (!emailTrim.includes('@') || emailTrim.length < 5) {
      setPromoFeedback({
        type: 'error',
        message: 'Vui lòng nhập địa chỉ email hợp lệ để nhận voucher 10%.',
      });
      return;
    }
    if (!/^[0-9+\s]{9,14}$/.test(phoneTrim)) {
      setPromoFeedback({
        type: 'error',
        message: 'Vui lòng nhập số điện thoại hợp lệ (9–11 chữ số).',
      });
      return;
    }

    setPromoFeedback({
      type: 'success',
      message: `Đã ghi nhận thông tin nhận ưu đãi! Để nhận voucher sớm nhất, Quý khách có thể gọi ${displayPhone} hoặc gửi mail về ${displayEmail}.`,
    });
  };

  // Chức năng: Mở hộp thoại tóm tắt chi tiết chính sách hoặc thông tin liên kết khi người dùng bấm vào từng mục.
  // Liên quan: `POLICY_DETAILS` và state `activePolicyModal`.
  // Vị trí: frontend/src/components/layout/Footer.tsx
  const openPolicyInfo = (title: string, showWarrantyButton = false) => {
    let body =
      POLICY_DETAILS[title] ??
      `GPA Tools (${displayCompanyName}) cam kết bảo hành chính hãng, hỗ trợ kiểm tra máy trước khi thanh toán. Liên hệ ${displayPhone} hoặc ${displayEmail}.`;
    if (title === 'Chính sách bảo hành') {
      if (warrantyBlock?.bodyText) {
        body = warrantyBlock.bodyText;
      } else if (liveSettings?.warrantyPolicySummary) {
        body = liveSettings.warrantyPolicySummary;
      }
    } else if (title === 'Chính sách vận chuyển và giao nhận' && shippingBlock?.bodyText) {
      body = shippingBlock.bodyText;
    }
    setActivePolicyModal({ title, body, showWarrantyButton });
  };

  // Chức năng: Cuộn mượt tới khu vực mục tiêu trên trang chủ Storefront khi bấm vào Liên kết nhanh.
  // Liên quan: `AboutGpaSection` (`#doi-net-ve-gpa-tools`), `CommunityMediaSection` (`[aria-label="Tin tức nổi bật"]`), `#showrooms`.
  // Vị trí: frontend/src/components/layout/Footer.tsx
  const scrollToElement = (selector: string, fallbackTitle?: string) => {
    const target = document.querySelector(selector);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (fallbackTitle) {
      openPolicyInfo(fallbackTitle);
    }
  };

  return (
    <footer className="border-t border-[#E4E4E7] bg-white text-[#27272A]">
      {/* Chức năng: Phần thân chính của Footer gồm 4 cột cân đối + khối Cửa hàng gần bạn tương tác bản đồ. */}
      {/* Liên quan: `PaymentMethodTiles`, `SHOWROOMS`, `openPolicyInfo`, `scrollToElement`. */}
      {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
      <div className="mx-auto max-w-[1360px] px-3 py-6 sm:px-6 sm:py-10 lg:px-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
          {/* Chức năng: Cột 1 — Thông tin Công Ty TNHH Gia Phúc Ân, nút kết nối duy nhất Facebook và dải tem chứng nhận pháp lý. */}
          {/* Liên quan: Ảnh mẫu thứ 3 và yêu cầu chỉ giữ logo Facebook trong Kết nối với GPA Tools. */}
          {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
          <div className="space-y-5">
            <div>
              <h2 className="text-[16px] font-bold text-[#0A0A0A]">{displayCompanyName}</h2>
              <ul className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-[#3F3F46]">
                <li className="flex items-start gap-2.5">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]"
                    aria-hidden="true"
                  />
                  <span>{displayAddress}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                  <a
                    href={`tel:${displayPhone.replace(/\s+/g, '')}`}
                    className="font-medium text-[#27272A] hover:text-[#DC2626] transition-colors"
                  >
                    {displayPhone} (8h - 22h)
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                  <a
                    href={`mailto:${displayEmail}`}
                    className="text-[#27272A] hover:text-[#DC2626] transition-colors"
                  >
                    {displayEmail}
                  </a>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                  <div>
                    <div>Thời gian làm việc:</div>
                    <div>Mua hàng: 8h - 22h</div>
                    <div>Bảo hành: 8h - 17h</div>
                  </div>
                </li>
              </ul>
            </div>

            {/* Chức năng: Khối "Kết nối với GPA Tools" hiển thị 2 nút Facebook và Zalo theo yêu cầu mới nhất. */}
            {/* Liên quan: Hàm `openPolicyInfo` cho Facebook và Zalo của GPA Tools. */}
            {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
            <div>
              <h3 className="text-[14px] font-bold text-[#0A0A0A]">Kết nối với GPA Tools</h3>
              <div className="mt-2.5 flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Kết nối GPA Tools trên Facebook"
                  onClick={() => openPolicyInfo('Kênh Facebook chính thức GPA Tools')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-xs transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.5-1.5h1.7V4.9c-.3 0-1.3-.1-2.5-.1-2.4 0-4.1 1.5-4.1 4.2V11H7.5v3h2.6v8h3.4z" />
                  </svg>
                </button>

                <button
                  type="button"
                  aria-label="Kết nối GPA Tools trên Zalo"
                  onClick={() => openPolicyInfo('Kênh Zalo chính thức GPA Tools')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0068FF] text-white shadow-xs transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                    <path
                      d="M12 3C6.8 3 2.5 6.6 2.5 11.1c0 2.5 1.3 4.8 3.5 6.3-.2 1.2-.8 2.4-1.5 3.2 1.6-.1 3.3-.7 4.4-1.4 1 .3 2 .4 3.1.4 5.2 0 9.5-3.6 9.5-8.5S17.2 3 12 3z"
                      fill="#FFFFFF"
                    />
                    <text
                      x="12"
                      y="13.2"
                      textAnchor="middle"
                      fill="#0068FF"
                      fontSize="5.8"
                      fontWeight="900"
                      fontFamily="sans-serif"
                    >
                      Zalo
                    </text>
                  </svg>
                </button>
              </div>
            </div>

            {/* Chức năng: Dải 4 huy hiệu chứng nhận thương mại điện tử và bảo vệ bản quyền giống ảnh mẫu thứ 3. */}
            {/* Liên quan: Thông tin pháp lý Công Ty TNHH Gia Phúc Ân. */}
            {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {/* Đã thông báo Bộ Công Thương */}
              <div className="inline-flex h-8 items-center gap-1 rounded bg-[#007BC1] px-2 text-white shadow-2xs">
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-white/70 text-[10px] font-black">
                  ✓
                </span>
                <div className="leading-[0.95]">
                  <div className="text-[7px] font-bold uppercase tracking-tight">ĐÃ THÔNG BÁO</div>
                  <div className="text-[6.5px] font-semibold uppercase text-white/90">
                    BỘ CÔNG THƯƠNG
                  </div>
                </div>
              </div>

              {/* Con dấu đỏ chứng nhận đại lý chính hãng */}
              <div
                title="Chứng nhận thương hiệu chính hãng"
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#DC2626] bg-[#FEF2F2] text-[7px] font-black uppercase leading-none text-[#DC2626]"
              >
                <span className="text-center">GPA
                <br />
                100%</span>
              </div>

              {/* DMCA PROTECTED */}
              <div className="inline-flex h-8 overflow-hidden rounded border border-[#65A30D] bg-white shadow-2xs">
                <span className="flex items-center bg-[#65A30D] px-1.5 text-[8px] font-black tracking-tight text-white">
                  DMCA
                </span>
                <span className="flex items-center px-1.5 text-[7px] font-extrabold text-[#365314]">
                  PROTECTED
                </span>
              </div>

              {/* NCSC Tín Nhiệm Mạng */}
              <div className="inline-flex h-8 items-center gap-1 rounded border border-[#EAB308] bg-white px-1.5 shadow-2xs">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#CA8A04] text-[8px] font-black text-white">
                  ★
                </span>
                <div className="leading-[0.95]">
                  <div className="text-[7px] font-black text-[#1E3A8A]">NCSC</div>
                  <div className="text-[6px] font-bold text-[#92400E]">TÍN NHIỆM MẠNG</div>
                </div>
              </div>
            </div>
          </div>

          {/* Chức năng: Cột 2 — Danh sách 6 mục Chính sách bán hàng theo đúng ảnh mẫu thứ 3. */}
          {/* Liên quan: `POLICY_DETAILS`, `openPolicyInfo`, callback `onOpenWarranty` và `onOpenAdvisor`. */}
          {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
          <div className="space-y-4">
            <div>
              <h2 className="text-[16px] font-bold text-[#0A0A0A]">Chính sách bán hàng</h2>
              <ul className="mt-3 space-y-2.5 text-[13.5px] text-[#3F3F46]">
                {[
                  { label: 'Chính sách thanh toán', warranty: false },
                  { label: 'Chính sách xử lí khiếu nại', warranty: false },
                  { label: 'Chính sách vận chuyển và giao nhận', warranty: false },
                  { label: 'Chính sách kiểm hàng', warranty: false },
                  { label: 'Chính sách bảo hành', warranty: true },
                  { label: 'Chính sách bảo mật thông tin', warranty: false },
                ].map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => openPolicyInfo(item.label, item.warranty)}
                      className="text-left hover:text-[#DC2626] hover:underline transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Chức năng: Liên kết hỗ trợ kỹ thuật nhanh giúp khách tra cứu bảo hành hoặc mở tư vấn chọn máy. */}
            {/* Liên quan: `onOpenWarranty` và `onOpenAdvisor` từ frontend/src/App.tsx. */}
            {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenWarranty}
                className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-xs font-semibold text-[#27272A] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer"
              >
                Tra cứu bảo hành
              </button>
              <button
                type="button"
                onClick={onOpenAdvisor}
                className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-xs font-semibold text-[#27272A] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer"
              >
                Tư vấn chọn máy
              </button>
            </div>
          </div>

          {/* Chức năng: Cột 3 — Liên kết nhanh (4 mục), Hình thức thanh toán (ảnh 4) và Cửa hàng uỷ quyền JASIC & DEKTON (ảnh 5). */}
          {/* Liên quan: `PaymentMethodTiles`, `scrollToElement`, callback `onSearchKeyword`. */}
          {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
          <div className="space-y-5">
            <div>
              <h2 className="text-[16px] font-bold text-[#0A0A0A]">Liên kết nhanh</h2>
              <ul className="mt-3 space-y-2.5 text-[13.5px] text-[#3F3F46]">
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      scrollToElement(
                        '[aria-label="Tin tức nổi bật"]',
                        'Tin tức & Kinh nghiệm kỹ thuật GPA Tools'
                      )
                    }
                    className="text-left hover:text-[#DC2626] hover:underline transition-colors cursor-pointer"
                  >
                    Tin tức
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      scrollToElement(
                        '#doi-net-ve-gpa-tools',
                        'Giới thiệu Công Ty TNHH Gia Phúc Ân'
                      )
                    }
                    className="text-left hover:text-[#DC2626] hover:underline transition-colors cursor-pointer"
                  >
                    Giới thiệu công ty
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openPolicyInfo('Đối tác & Khách hàng')}
                    className="text-left hover:text-[#DC2626] hover:underline transition-colors cursor-pointer"
                  >
                    Đối tác & Khách hàng
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToElement('#showrooms')}
                    className="text-left hover:text-[#DC2626] hover:underline transition-colors cursor-pointer"
                  >
                    Liên hệ
                  </button>
                </li>
              </ul>
            </div>

            {/* Chức năng: Hiển thị 6 biểu tượng hình thức thanh toán giống ảnh mẫu số 4. */}
            {/* Liên quan: Component `PaymentMethodTiles` ở trên. */}
            {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
            <div>
              <h3 className="text-[15px] font-bold text-[#0A0A0A]">Hình thức thanh toán</h3>
              <PaymentMethodTiles />
            </div>

            {/* Chức năng: Hiển thị mục Cửa hàng uỷ quyền (JASIC và DEKTON by Robert Metabo) thay thế hoàn toàn mục tải app cũ, giống ảnh mẫu số 5. */}
            {/* Liên quan: Callback `onSearchKeyword` từ frontend/src/App.tsx để lọc sản phẩm hãng tương ứng khi bấm vào logo. */}
            {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
            <div>
              <h3 className="text-[15px] font-bold text-[#0A0A0A]">Cửa hàng uỷ quyền</h3>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                {/* Thẻ đại lý uỷ quyền JASIC */}
                <button
                  type="button"
                  onClick={() => onSearchKeyword?.('Jasic')}
                  title="Xem sản phẩm máy hàn JASIC chính hãng"
                  className="flex h-12 items-center justify-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#EA580C] cursor-pointer"
                >
                  <svg viewBox="0 0 36 28" className="h-5 w-6 shrink-0" aria-hidden="true">
                    <polygon points="10,2 2,20 18,12" fill="#EA580C" />
                    <polygon points="18,12 2,20 14,26 30,10" fill="#27272A" />
                  </svg>
                  <span className="text-[15px] font-black tracking-tight text-[#27272A]">
                    JASIC
                  </span>
                </button>

                {/* Thẻ đại lý uỷ quyền DEKTON by Robert Metabo */}
                <button
                  type="button"
                  onClick={() => onSearchKeyword?.('Dekton')}
                  title="Xem sản phẩm DEKTON chính hãng"
                  className="flex h-12 items-center justify-center gap-1.5 rounded-lg border border-[#14532D] bg-[#1B4332] px-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#14532D] cursor-pointer"
                >
                  <svg viewBox="0 0 26 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                    <path
                      d="M6 3h11c5 0 7 3.5 5.5 9S17 21 11 21H2l1.2-4.2h7c2.7 0 4.5-1.8 5.2-4.8.7-3-.4-4.8-3.2-4.8H4.8L6 3z"
                      fill="#FFFFFF"
                    />
                  </svg>
                  <div className="text-left leading-none">
                    <div className="text-[12px] font-black italic tracking-tight text-[#EF4444]">
                      DEKTON<sup className="ml-0.5 text-[6px] font-normal text-white">®</sup>
                    </div>
                    <div className="mt-0.5 border-t border-white/40 pt-0.5 text-[7px] font-medium italic text-white/95">
                      by Robert Metabo
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Chức năng: Cột 4 — Khối Đăng ký nhận tin khuyến mãi được giữ nguyên và tích hợp với thông tin hỗ trợ mới. */}
          {/* Liên quan: `handleNewsletterSubmit`, state `promoEmail`, `promoPhone`, `promoFeedback`. */}
          {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
          <div>
            <h3 className="text-[13px] font-bold uppercase tracking-wide text-[#0A0A0A]">
              ĐĂNG KÝ NHẬN TIN KHUYẾN MÃI
            </h3>
            <div className="mt-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 text-xs">
              <p className="font-bold text-[#DC2626]">Nhận ngay voucher 10%</p>
              <p className="mt-0.5 text-[11px] text-[#52525B]">
                Voucher sẽ được gửi sau 24h, chỉ áp dụng cho khách hàng mới
              </p>
            </div>

            <form onSubmit={handleNewsletterSubmit} className="mt-2.5 space-y-2.5">
              <div>
                <label
                  htmlFor="footer-promo-email"
                  className="block text-xs font-medium text-[#3F3F46]"
                >
                  Email
                </label>
                <input
                  id="footer-promo-email"
                  type="email"
                  value={promoEmail}
                  onChange={(e) => setPromoEmail(e.target.value)}
                  placeholder="Nhập email của bạn"
                  className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] bg-white px-3 text-xs text-[#0A0A0A] placeholder:text-[#A1A1AA] focus:border-[#DC2626] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="footer-promo-phone"
                  className="block text-xs font-medium text-[#3F3F46]"
                >
                  Số điện thoại
                </label>
                <input
                  id="footer-promo-phone"
                  type="tel"
                  value={promoPhone}
                  onChange={(e) => setPromoPhone(e.target.value)}
                  placeholder="Nhập số điện thoại của bạn"
                  className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] bg-white px-3 text-xs text-[#0A0A0A] placeholder:text-[#A1A1AA] focus:border-[#DC2626] focus:outline-none"
                />
              </div>

              <p className="text-[11px] leading-snug text-[#52525B]">
                Bằng việc đăng ký nhận tin, bạn đã đọc và đồng ý với{' '}
                <button
                  type="button"
                  onClick={() => openPolicyInfo('Chính sách bảo mật thông tin')}
                  className="font-semibold text-[#DC2626] hover:underline cursor-pointer"
                >
                  Chính sách bảo mật của GPA Tools.
                </button>
              </p>

              {promoFeedback && (
                <div
                  role="status"
                  className={`rounded-lg border px-2.5 py-2 text-[11px] font-medium ${
                    promoFeedback.type === 'success'
                      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  }`}
                >
                  {promoFeedback.message}
                </div>
              )}

              <button
                type="submit"
                className="h-10 w-full rounded-lg bg-[#D70018] text-xs font-bold uppercase tracking-wide text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
              >
                ĐĂNG KÝ NGAY
              </button>
            </form>
          </div>
        </div>

        {/* Chức năng: Giữ nguyên mục "Cửa hàng gần bạn" với bộ chọn chi nhánh (mặc định 352 Độc Lập - TX Phú Mỹ) và bản đồ OpenStreetMap tương tác. */}
        {/* Liên quan: `SHOWROOMS`, state `selectedBranch`, `activeShowroom`, `osmEmbedUrl`, `externalMapUrl`. */}
        {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
        <div
          id="showrooms"
          className="mt-6 rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 sm:mt-8 sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2 lg:max-w-md">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#0A0A0A]">Cửa hàng gần bạn</h3>
              </div>
              <p className="text-xs leading-relaxed text-[#52525B]">
                Quý khách có thể đến trực tiếp cửa hàng để cầm thử máy, kiểm tra lực siết, test mối
                hàn và nhận hỗ trợ kỹ thuật tận tình.
              </p>

              {/* Chức năng: Hiển thị nhãn chi nhánh duy nhất tại TX Phú Mỹ (đã xóa TP.HCM và Hà Nội khỏi danh sách cửa hàng gần bạn). */}
              {/* Liên quan: Mảng `SHOWROOMS` và `activeShowroom` trong `Footer`. */}
              {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
              <div className="inline-flex items-center rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white">
                {activeShowroom.label}
              </div>

              <div className="rounded-xl border border-[#E4E4E7] bg-white p-2.5 sm:p-3 text-xs space-y-1.5">
                <div className="font-bold text-[#0A0A0A]">{activeShowroom.address}</div>
                <div className="flex items-center gap-1.5 text-[#52525B]">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#DC2626]" aria-hidden="true" />
                  <span>{activeShowroom.hours}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <a
                    href={`tel:${activeShowroom.phone}`}
                    className="inline-flex items-center gap-1 font-mono font-bold text-[#0A0A0A] hover:text-[#DC2626]"
                  >
                    <PhoneCall className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                    <span>{activeShowroom.phone}</span>
                  </a>
                  <a
                    href={externalMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#DC2626] transition-colors"
                  >
                    <span>Mở bản đồ lớn</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
              <iframe
                key={activeShowroom.id}
                title={`Bản đồ Showroom GPA Tools ${activeShowroom.city}`}
                src={osmEmbedUrl}
                loading="lazy"
                className="h-40 sm:h-56 w-full border-0"
              />
            </div>
          </div>
        </div>
        {footerBlocks.length > 0 && (
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {footerBlocks.map((block) => (
              <div
                key={block.id}
                className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 text-xs"
              >
                <div className="font-bold text-[#0A0A0A]">{block.title}</div>
                {block.summary && (
                  <p className="mt-1 font-medium text-[#52525B]">{block.summary}</p>
                )}
                {block.bodyText && (
                  <p className="mt-1 leading-relaxed text-[#3F3F46]">{block.bodyText}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Chức năng: Dải chân xám dưới cùng hiển thị thông tin pháp lý doanh nghiệp. */}
      {/* Liên quan: Thông tin liên hệ của Công Ty TNHH Gia Phúc Ân. */}
      {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
      <div className="border-t border-[#E4E4E7] bg-[#F4F4F5] py-5 sm:py-7 text-[#52525B]">
        <div className="mx-auto max-w-[1360px] px-3 text-center sm:px-6 lg:px-8">
          {/* Chức năng: Thông tin pháp lý doanh nghiệp đồng bộ với địa chỉ và thông tin liên hệ của Công Ty TNHH Gia Phúc Ân. */}
          {/* Liên quan: Thông tin cột 1 của `Footer` và liên kết `/sitemap.xml`. */}
          {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
          <div className="space-y-2">
            <p className="mx-auto max-w-4xl text-[11px] leading-relaxed text-[#52525B]">
              {displayCompanyName} (GPA Tools) — Địa chỉ: {displayAddress}. Điện thoại:{' '}
              {displayPhone} (8h - 22h) · Email: {displayEmail}.
            </p>
            <div>
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-[#D4D4D8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3F3F46] hover:border-[#DC2626] hover:text-[#DC2626] shadow-2xs transition-colors"
              >
                <span>Sitemap XML</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Chức năng: Hộp thoại xem nhanh chi tiết chính sách bán hàng hoặc thông tin đối tác/Facebook GPA Tools. */}
      {/* Liên quan: State `activePolicyModal` và callback `onOpenWarranty`. */}
      {/* Vị trí: frontend/src/components/layout/Footer.tsx */}
      {activePolicyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-policy-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
          onClick={() => setActivePolicyModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="footer-policy-title" className="text-base font-bold text-[#0A0A0A]">
                {activePolicyModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                aria-label="Đóng thông báo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#52525B] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#3F3F46]">{activePolicyModal.body}</p>
            <div className="mt-4 flex justify-end gap-2">
              {activePolicyModal.showWarrantyButton && (
                <button
                  type="button"
                  onClick={() => {
                    setActivePolicyModal(null);
                    onOpenWarranty();
                  }}
                  className="min-h-[38px] rounded-lg border border-[#DC2626] bg-[#FEF2F2] px-4 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626] hover:text-white transition-colors cursor-pointer"
                >
                  Tra cứu bảo hành
                </button>
              )}
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                className="min-h-[38px] rounded-lg bg-[#0A0A0A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#DC2626] cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
