/**
 * @file src/components/catalog/BrandSeoArticle.tsx
 * @description Bài viết giới thiệu dài chuẩn SEO (E-E-A-T, H2/H3 ngữ nghĩa, liên kết nội bộ, FAQ + JSON-LD FAQPage)
 * hiển thị bên dưới danh mục sản phẩm của từng thương hiệu tại GPA (Gia Phúc Ân) Tools.
 */

import React, { useMemo } from 'react';
import { getBrandUrl } from '../../utils/seoUrls';

interface BrandCategoryLink {
  subCategory: string;
  productCount: number;
}

interface BrandSeoArticleProps {
  brand: string;
  brandOrigin: string;
  categories: BrandCategoryLink[];
  onSelectBrandCategory?: (brand: string, subCategory: string) => void;
}

interface BrandSeoProfile {
  foundedNote: string;
  ecosystemTitle: string;
  ecosystemParagraphs: string[];
  warrantyNote: string;
  flagshipExamples: string;
  specialTech: string;
}

const BRAND_SEO_PROFILES: Record<string, BrandSeoProfile> = {
  Makita: {
    foundedNote:
      'Được thành lập tại Nhật Bản từ năm 1915, Makita bắt đầu từ xưởng kinh doanh và sửa chữa động cơ điện trước khi vươn lên thành một trong những tập đoàn dụng cụ điện cầm tay hàng đầu thế giới.',
    ecosystemTitle: 'Phân biệt hệ sinh thái pin Makita LXT 18V và XGT 40V Max',
    ecosystemParagraphs: [
      'Makita hiện phát triển song song hai hệ thống pin chủ lực là LXT (18V) và XGT (40V Max). Hệ pin LXT 18V tương thích hàng trăm mã máy từ khoan, siết bu lông, cưa đĩa, máy mài góc đến máy hút bụi và quạt công trường, giúp tối ưu chi phí đầu tư khi chỉ cần dùng chung pin và bộ sạc.',
      'Ngược lại, nền tảng XGT 40V Max được thiết kế cho các công việc hạng nặng cần công suất và thời gian làm việc vượt trội thay thế dần máy dùng điện dây. Nếu bạn thường xuyên cắt bê tông, khoan rút lõi, cưa gỗ cứng hoặc thi công liên tục cả ngày tại công trường, XGT là lựa chọn bền bỉ và mạnh mẽ lâu dài.',
    ],
    warrantyNote:
      'Các sản phẩm Makita chính hãng được áp dụng chế độ bảo hành theo tiêu chuẩn hãng tại hệ thống trung tâm bảo hành ủy quyền toàn quốc.',
    flagshipExamples: 'máy khoan động lực, máy siết bu lông không chổi than, máy mài góc, máy cưa gỗ và hệ pin sạc LXT/XGT',
    specialTech: 'động cơ không chổi than (Brushless) kết hợp công nghệ XPT tăng cường gioăng chống bụi và chống ẩm vượt trội ngoài công trường',
  },
  Bosch: {
    foundedNote:
      'Bosch là thương hiệu kỹ thuật danh tiếng của Đức với hơn một thế kỷ dẫn đầu trong lĩnh vực dụng cụ điện công nghiệp, thiết bị đo laser chính xác và phụ kiện khoan cắt chuyên nghiệp.',
    ecosystemTitle: 'Tìm hiểu dòng Bosch Professional (Xanh dương) và hệ pin 18V',
    ecosystemParagraphs: [
      'Dòng Bosch Professional màu xanh dương được phát triển riêng cho thợ thi công, kỹ sư xây dựng và xưởng sản xuất nhờ khả năng chịu tải liên tục, mô-men xoắn ổn định và hệ thống an toàn như KickBack Control chống giật cổ tay.',
      'Với nhu cầu di động cao, hệ sinh thái pin Bosch 18V Professional kết hợp cell pin dung lượng cao và công nghệ sạc nhanh giúp duy trì tiến độ công việc tại những khu vực khó kéo dây điện như giàn giáo, mái tôn hoặc nhà xưởng rộng.',
    ],
    warrantyNote:
      'Sản phẩm Bosch chính hãng hỗ trợ kiểm tra tem chống giả và kích hoạt bảo hành điện tử nhanh chóng theo mã số trên thân máy.',
    flagshipExamples: 'máy khoan búa bê tông SDS-Plus, máy mài góc, máy cân bằng laser tia xanh và máy đo khoảng cách',
    specialTech: 'công nghệ KickBack Control giảm rủi ro kẹt mũi, vỏ máy chống va đập và hệ thống tản nhiệt tối ưu cho ca làm việc dài',
  },
  Milwaukee: {
    foundedNote:
      'Ra đời tại Mỹ từ năm 1924, Milwaukee là thương hiệu tiên phong trong phân khúc dụng cụ công nghiệp hạng nặng (Heavy Duty), được đông đảo thợ cơ điện lạnh, kết cấu thép và đội bảo trì nhà máy tin dùng.',
    ecosystemTitle: 'So sánh hai nền tảng pin Milwaukee M12 và M18',
    ecosystemParagraphs: [
      'Hệ thống Milwaukee M12 (12V) nổi bật nhờ thiết kế nhỏ gọn, dễ thao tác trong tủ điện, trần hẹp hoặc khoang máy ô tô nhưng vẫn sở hữu lực siết ấn tượng so với kích thước.',
      'Trong khi đó, nền tảng Milwaukee M18 (18V) hướng đến hiệu năng công trường hạng nặng như siết bu lông cỡ lớn, khoan đục bê tông, cắt sắt thép dày và chiếu sáng diện rộng. Hai hệ pin đều có thể sạc chung trên nhiều bộ sạc đa năng M12–M18 của hãng.',
    ],
    warrantyNote:
      'Dụng cụ Milwaukee chính hãng tại GPA Tools được bảo hành theo đúng quy định nhà sản xuất cùng hỗ trợ kỹ thuật tận tình.',
    flagshipExamples: 'máy siết bu lông M18 FUEL, máy khoan góc hẹp M12, máy mài pin và hệ hộp đồ nghề PACKOUT',
    specialTech: 'bộ ba công nghệ động cơ không chổi than POWERSTATE, mạch thông minh REDLINK PLUS và pin REDLITHIUM bền bỉ',
  },
  DeWalt: {
    foundedNote:
      'DeWalt là thương hiệu dụng cụ chuyên nghiệp lâu đời đến từ Mỹ, nổi tiếng với sắc vàng – đen đặc trưng và khả năng chịu va đập bền bỉ trong môi trường xây dựng khắc nghiệt.',
    ecosystemTitle: 'Chọn hệ pin DeWalt 20V MAX XR hay FLEXVOLT 60V?',
    ecosystemParagraphs: [
      'Dòng DeWalt 20V MAX và 20V MAX XR không chổi than là giải pháp cân bằng nhất giữa lực làm việc, trọng lượng và chi phí đầu tư cho thợ mộc, điện nước, lắp đặt nhôm kính và đội thi công nội thất.',
      'Với các thiết bị đòi hỏi sức mạnh tương đương máy điện công suất lớn như máy cưa bàn, máy cắt bê tông hay máy đục phá, pin FLEXVOLT tự chuyển đổi điện áp giữa 20V và 60V giúp tối ưu linh hoạt toàn bộ tủ đồ nghề.',
    ],
    warrantyNote:
      'Tất cả máy DeWalt chính hãng đi kèm tem bảo hành, hóa đơn VAT đầy đủ và hỗ trợ linh kiện thay thế minh bạch.',
    flagshipExamples: 'máy khoan bê tông pin, máy bắn vít lực xoắn cao, máy cưa đĩa và máy mài góc công nghiệp',
    specialTech: 'động cơ không chổi than XR hiệu suất cao, ly hợp chống quá tải và tay cầm công thái học bọc cao su chống trượt',
  },
  Jasic: {
    foundedNote:
      'Jasic là thương hiệu máy hàn và máy cắt Inverter công nghiệp phổ biến hàng đầu tại Việt Nam, nổi bật với hồ quang ổn định, tiết kiệm điện năng và độ bền cao trong xưởng cơ khí.',
    ecosystemTitle: 'Chọn máy hàn Que (MMA), MIG, TIG hay máy cắt Plasma Jasic?',
    ecosystemParagraphs: [
      'Nếu bạn chủ yếu hàn kết cấu thép, khung sắt ngoài trời hoặc sửa chữa lưu động, máy hàn que (MMA) gọn nhẹ, dễ dùng và ít phụ thuộc khí bảo vệ là lựa chọn kinh tế nhất. Với xưởng sản xuất tôn mỏng, cửa sắt, hàng rào số lượng lớn, máy hàn bán tự động MIG giúp tăng tốc độ hàn gấp nhiều lần.',
      'Đối với yêu cầu mối hàn inox bóng đẹp cho nội thất, bồn bể hoặc đường ống áp lực, máy hàn TIG cho khả năng kiểm soát nhiệt và dòng hàn cực mịn. Khi cần cắt thép tấm, inox nhanh gọn ít ba via, máy cắt Plasma Inverter là thiết bị gần như không thể thiếu.',
    ],
    warrantyNote:
      'Máy hàn Jasic chính hãng hỗ trợ kích hoạt bảo hành điện tử bằng mã vạch trên thân máy tại hệ thống trạm bảo hành toàn quốc.',
    flagshipExamples: 'máy hàn que Inverter ZX7/ARC, máy hàn MIG dùng khí và không khí, máy hàn TIG inox và máy cắt Plasma',
    specialTech: 'công nghệ biến tần IGBT tiên tiến, chế độ chống dính que (Anti-Stick), tự động bù áp khi điện yếu và bảo vệ quá nhiệt',
  },
  Dekton: {
    foundedNote:
      'Dekton là thương hiệu thiết bị điện, máy pin và máy rửa xe áp lực được ưa chuộng tại Việt Nam nhờ hiệu năng mạnh mẽ, mẫu mã đa dạng và mức giá dễ tiếp cận cho cả thợ chuyên lẫn người dùng gia đình.',
    ecosystemTitle: 'Tận dụng chân pin phổ thông Dekton M21 cho nhiều thân máy',
    ecosystemParagraphs: [
      'Hệ sinh thái Dekton M21 sử dụng chân pin phổ thông giúp người dùng tiết kiệm đáng kể chi phí khi nâng cấp từ máy khoan pin sang máy siết bu lông, máy mài góc, máy thổi bụi hoặc máy cắt rung mà không phải mua lại bộ pin sạc mới.',
      'Ở mảng vệ sinh công nghiệp và chăm sóc xe, các dòng máy rửa áp lực motor từ dây đồng của Dekton nổi tiếng với độ êm ái, lực phun ổn định và phụ kiện dây bố thép bền bỉ.',
    ],
    warrantyNote:
      'Sản phẩm Dekton chính hãng có đầy đủ phiếu bảo hành, linh kiện thay thế sẵn kho và tư vấn sử dụng chi tiết.',
    flagshipExamples: 'máy rửa xe chỉnh áp, thân máy khoan pin M21, máy siết bu lông và máy cắt nhôm',
    specialTech: 'motor từ dây đồng chịu tải tốt, chân pin phổ thông tiện lợi và hệ mạch bảo vệ quá dòng an toàn',
  },
};

function navigateInternal(e: React.MouseEvent<HTMLAnchorElement>, url: string) {
  e.preventDefault();
  window.history.pushState(null, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export const BrandSeoArticle: React.FC<BrandSeoArticleProps> = ({
  brand,
  brandOrigin,
  categories,
  onSelectBrandCategory,
}) => {
  const profile = useMemo<BrandSeoProfile>(() => {
    const known = BRAND_SEO_PROFILES[brand];
    if (known) return known;
    return {
      foundedNote: `${brand} là thương hiệu dụng cụ và thiết bị kỹ thuật (${brandOrigin}) được nhiều xưởng cơ khí, đội thi công và người tiêu dùng tin chọn nhờ độ ổn định cao và tính thực dụng trong công việc hằng ngày.`,
      ecosystemTitle: `Kinh nghiệm chọn dòng sản phẩm ${brand} phù hợp nhu cầu thực tế`,
      ecosystemParagraphs: [
        `Khi đầu tư thiết bị ${brand}, yếu tố quan trọng nhất là xác định đúng tần suất sử dụng và vật liệu thi công. Đối với công việc cố định tại xưởng cần nguồn điện liên tục và công suất lớn, các dòng máy dùng điện dây sẽ tối ưu chi phí và không phải lo thay pin giữa ca.`,
        `Trong trường hợp phải di chuyển linh hoạt ngoài công trường, làm việc trên cao hoặc không gian hẹp, các dòng dụng cụ dùng pin hay bộ đồ nghề đồng bộ ${brand} giúp rút ngắn thời gian chuẩn bị và tăng độ an toàn khi thao tác.`,
      ],
      warrantyNote: `Mọi sản phẩm ${brand} phân phối tại GPA Tools đều có nguồn gốc rõ ràng, hỗ trợ xuất hóa đơn VAT và áp dụng chế độ bảo hành minh bạch theo quy định hãng.`,
      flagshipExamples:
        categories.length > 0
          ? categories
              .slice(0, 4)
              .map((c) => c.subCategory.toLowerCase())
              .join(', ')
          : 'máy khoan, máy mài, dụng cụ cầm tay và phụ kiện kỹ thuật',
      specialTech:
        'thiết kế tối ưu cho độ bền cơ học, khả năng tản nhiệt ổn định và phụ tùng thay thế dễ tìm khi cần bảo dưỡng định kỳ',
    };
  }, [brand, brandOrigin, categories]);

  const faqItems = useMemo(
    () => [
      {
        q: `Những dòng sản phẩm ${brand} nào được giới thợ chuyên nghiệp ưa chuộng nhất?`,
        a: `Các dòng được chọn mua nhiều nhất gồm ${profile.flagshipExamples}. Đây đều là thiết bị dễ sử dụng, hoạt động ổn định và đáp ứng tốt cường độ làm việc tại công trường lẫn nhà xưởng.`,
      },
      {
        q: `Nên chọn máy ${brand} động cơ không chổi than hay có chổi than?`,
        a: `Nếu làm việc liên tục mỗi ngày, máy không chổi than (Brushless) là lựa chọn tối ưu nhờ ít sinh nhiệt, tiết kiệm pin, không phải thay than và tuổi thọ cao hơn. Với nhu cầu sửa chữa nhẹ hoặc tần suất thưa, máy có chổi than sẽ giúp tiết kiệm chi phí ban đầu.`,
      },
      {
        q: `Sản phẩm ${brand} không dây có đi kèm sẵn pin và bộ sạc không?`,
        a: `Tùy theo phiên bản nhà sản xuất đóng gói theo "thân máy (solo)" hay "bộ combo đủ pin sạc". Nếu đã có sẵn pin cùng hệ sinh thái, bạn có thể chọn thân máy để tối ưu chi phí; nếu mua mới lần đầu, nên chọn bộ combo kèm pin và sạc đồng bộ.`,
      },
      {
        q: `Dụng cụ ${brand} có phù hợp cho nhà máy, xưởng cơ khí và công trình lớn không?`,
        a: `Có. Tại GPA (Gia Phúc Ân) Tools, các dòng ${brand} được phân phối đa dạng từ phân khúc gia đình đến công nghiệp chịu tải cao, sẵn sàng cung cấp báo giá số lượng lớn cho xưởng, nhà thầu và phòng vật tư nhà máy.`,
      },
      {
        q: `Mua ${brand} tại GPA Tools có xuất hóa đơn VAT và chứng từ rõ ràng không?`,
        a: `Hoàn toàn có. GPA (Gia Phúc Ân) Tools cam kết 100% hàng chính hãng, hỗ trợ xuất hóa đơn VAT đầy đủ theo thông tin công ty/nhà máy và gửi báo giá chi tiết qua email hoặc Zalo nhanh chóng.`,
      },
      {
        q: `Có thể mua phụ kiện và vật tư thay thế cho ${brand} tại GPA Tools không?`,
        a: `Có. Ngoài máy chính, GPA Tools cung cấp đầy đủ pin sạc, mũi khoan, lưỡi cắt, đá mài, phụ kiện hàn và vật tư tiêu hao đồng bộ giúp thiết bị ${brand} của bạn luôn vận hành an toàn và hiệu quả.`,
      },
      {
        q: `Chính sách bảo hành đối với sản phẩm ${brand} như thế nào?`,
        a: `${profile.warrantyNote} Đội ngũ kỹ thuật viên GPA Tools luôn hỗ trợ kiểm tra lỗi, hướng dẫn bảo dưỡng và kết nối bảo hành nhanh chóng theo số điện thoại mua hàng.`,
      },
      {
        q: `GPA Tools có giao hàng ${brand} tận nơi toàn quốc không?`,
        a: `Có. GPA Tools giao hàng nhanh toàn quốc, hỗ trợ kiểm tra đúng mã sản phẩm trước khi nhận hàng và tư vấn lựa chọn công suất phù hợp qua Hotline 0898.6666.18 / 0977446556.`,
      },
    ],
    [brand, profile]
  );

  const faqJsonLd = useMemo(
    () =>
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqItems.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      }),
    [faqItems]
  );

  return (
    <article
      aria-label={`Thông tin chi tiết và hướng dẫn chọn mua ${brand}`}
      className="mt-12 border-t border-[#E4E4E7] pt-10 text-[#27272A]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: faqJsonLd }}
      />

      <div className="max-w-5xl space-y-8 text-[15px] leading-relaxed">
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0A0A0A] sm:text-2xl">
            Phụ kiện và vật tư bổ sung của {brand}
          </h2>
          <p>
            Khi đã chọn được thân máy hoặc bộ dụng cụ {brand} phù hợp, bước tiếp theo để tối ưu năng
            suất là chuẩn bị đầy đủ phụ kiện đồng bộ. Tại GPA (Gia Phúc Ân) Tools, bạn có thể dễ
            dàng tìm thấy pin sạc dự phòng, mũi khoan, lưỡi cưa, đá cắt mài, đầu vặn vít và hộp
            đựng đồ nghề chuyên dụng đi kèm.
          </p>
          <p>
            Đừng quên theo dõi{' '}
            <a
              href="/uu-dai"
              onClick={(e) => navigateInternal(e, '/uu-dai')}
              className="font-semibold text-[#DC2626] hover:underline"
            >
              các chương trình ưu đãi {brand} mới nhất
            </a>{' '}
            hoặc mở{' '}
            <a
              href="/catalogue"
              onClick={(e) => navigateInternal(e, '/catalogue')}
              className="font-semibold text-[#DC2626] hover:underline"
            >
              catalogue kỹ thuật chính hãng
            </a>{' '}
            để đối chiếu chính xác mã phụ kiện tương thích trước khi đặt hàng.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0A0A0A] sm:text-2xl">
            Ứng dụng thực tế của dụng cụ {brand}
          </h2>
          <p>
            Thiết bị {brand} không chỉ phục vụ một ngành nghề đơn lẻ mà đáp ứng linh hoạt nhiều môi
            trường thi công khác nhau. Thợ điện nước và lắp đặt cơ điện tin dùng nhóm máy khoan, máy
            đục và thiết bị đo tia xanh để thi công nhanh gọn trên tường bê tông; thợ cơ khí kết cấu
            và gara ô tô ưu tiên máy mài góc, máy siết bu lông và máy hàn chịu tải cao.
          </p>
          <p>
            Bên cạnh đó, xưởng mộc và đơn vị thi công nội thất tận dụng tốt sự chính xác của máy cưa,
            máy chà nhám, máy phay và bộ dụng cụ cầm tay thép Cr-V. Ngay cả nhu cầu sửa chữa gia đình
            hay tự lắp đặt (DIY) cũng trở nên nhẹ nhàng, an toàn và bền bỉ hơn khi sở hữu công cụ
            chính hãng {brand}.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0A0A0A] sm:text-2xl">
            Tại sao nên chọn GPA (Gia Phúc Ân) Tools khi mua {brand} chính hãng?
          </h2>
          <p>
            {profile.foundedNote} Với vai trò đơn vị cung ứng dụng cụ và thiết bị kỹ thuật cho hàng
            nghìn khách lẻ, xưởng cơ khí và nhà máy trên toàn quốc, GPA Tools luôn cam kết hàng chính
            hãng 100%, nguồn gốc minh bạch và mức giá cạnh tranh rõ ràng.
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-[#27272A]">
            <li>Tư vấn chọn đúng công suất, điện áp và phụ kiện theo vật liệu thi công thực tế.</li>
            <li>Hỗ trợ báo giá nhanh theo lô cho xưởng, công trình và nhà máy kèm xuất hóa đơn VAT đầy đủ.</li>
            <li>Chính sách bảo hành chính hãng minh bạch, hướng dẫn kỹ thuật trực tiếp qua Hotline 0898.6666.18.</li>
            <li>Giao hàng nhanh toàn quốc, kiểm tra đúng mã sản phẩm trước khi thanh toán.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0A0A0A] sm:text-2xl">
            Các dòng sản phẩm {brand} hiện có tại GPA Tools
          </h2>
          <p>
            Hệ thống GPA Tools liên tục cập nhật đầy đủ các nhóm thiết bị {brand} phổ biến nhất hiện
            nay gồm {profile.flagshipExamples}. Bạn có thể chọn trực tiếp từng nhóm hàng bên dưới để
            so sánh thông số và nhận báo giá nhanh:
          </p>
          {categories.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {categories.map((cat) => (
                <a
                  key={cat.subCategory}
                  href={getBrandUrl(brand, cat.subCategory)}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectBrandCategory?.(brand, cat.subCategory);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-1.5 text-xs font-semibold text-[#18181B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
                >
                  <span>{cat.subCategory}</span>
                  <span className="tabular-nums text-[#71717A]">({cat.productCount})</span>
                </a>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0A0A0A] sm:text-2xl">
            Các tính năng và lợi ích nổi bật cần xem xét khi mua {brand}
          </h2>
          <p>
            Một trong những ưu điểm giúp {brand} giữ vững lòng tin của người thợ là {profile.specialTech}.
            Khi lựa chọn giữa nhiều model cùng phân khúc, bạn nên lưu ý các tiêu chí kỹ thuật cốt lõi
            gồm: loại động cơ (không chổi than hay có chổi than), công suất hoặc điện áp pin, mức
            mô-men xoắn cực đại, tốc độ không tải và khả năng điều chỉnh cấp lực.
          </p>
          <p>
            Trọng lượng máy và độ êm tay cầm cũng rất đáng quan tâm nếu thường xuyên thao tác trên cao
            hoặc trong không gian hẹp. Những model có khởi động mềm, tay cầm chống rung và gioăng
            chống bụi ẩm sẽ giúp bảo vệ sức khỏe người vận hành đồng thời kéo dài đáng kể tuổi thọ
            thiết bị qua nhiều năm làm việc.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0A0A0A] sm:text-2xl">
            {profile.ecosystemTitle}
          </h2>
          {profile.ecosystemParagraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </section>

        <section className="space-y-5 border-t border-[#E4E4E7] pt-8">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0A0A0A] sm:text-2xl">
            Câu hỏi thường gặp (FAQ) về {brand}
          </h2>
          <div className="space-y-5">
            {faqItems.map((item, idx) => (
              <div key={idx} className="space-y-1.5">
                <h3 className="text-[15.5px] font-bold text-[#0A0A0A]">{item.q}</h3>
                <p className="text-[14.5px] leading-relaxed text-[#3F3F46]">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
};
