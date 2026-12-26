/**
 * @file src/utils/cataloguePdf.ts
 * @description Tạo file PDF chuẩn (PDF 1.4 hợp lệ) trực tiếp trên trình duyệt cho từng Catalogue thương hiệu,
 * giúp người dùng bấm "Download pdf" là tải ngay tài liệu mở được bằng mọi trình đọc PDF.
 */

import { Product } from '../types/store';
import { formatVND, normalizeVietnameseText } from './formatters';

function escapePdfText(text: string): string {
  // Chuẩn hóa tiếng Việt sang ASCII rõ nghĩa vì font Helvetica mặc định trong PDF Type1 chỉ hỗ trợ WinAnsi/ASCII
  return normalizeVietnameseText(text)
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CataloguePdfInput {
  brand: string;
  title: string;
  updatedAt: string;
  language: string;
  companyName?: string;
  hotline?: string;
  address?: string;
  products: Product[];
}

export function buildCataloguePdfBlob(input: CataloguePdfInput): Blob {
  const lines: string[] = [];
  const company = input.companyName || 'Cong Ty TNHH Gia Phuc An - GPA Tools';
  const hotline = input.hotline || '0977446556';
  const address = input.address || '352 Doc Lap (QL 51), Phuong Phu My, TX Phu My';

  const drawText = (
    text: string,
    x: number,
    y: number,
    fontSize: number,
    bold = false,
    r = 0.08,
    g = 0.08,
    b = 0.1
  ) => {
    const safe = escapePdfText(text);
    const fontRef = bold ? '/F2' : '/F1';
    lines.push(
      `BT ${r.toFixed(2)} ${g.toFixed(2)} ${b.toFixed(2)} rg ${fontRef} ${fontSize} Tf 1 0 0 1 ${x} ${y} Tm (${safe}) Tj ET`
    );
  };

  // Header banner (đỏ thương hiệu GPA Tools)
  lines.push('0.80 0.00 0.00 rg 36 742 523 64 re f');
  drawText(company.toUpperCase(), 52, 782, 12, true, 1, 1, 1);
  drawText(input.title, 52, 758, 17, true, 1, 1, 1);

  // Thông tin metadata catalogue
  lines.push('0.96 0.96 0.97 rg 36 690 523 42 re f');
  lines.push('0.89 0.89 0.91 RG 0.7 w 36 690 523 42 re S');
  drawText(`Thuong hieu: ${input.brand}`, 50, 714, 10, true, 0.08, 0.08, 0.1);
  drawText(`Ngay cap nhat: ${input.updatedAt}`, 240, 714, 10, false, 0.25, 0.25, 0.28);
  drawText(`Ngon ngu: ${input.language}`, 415, 714, 10, false, 0.25, 0.25, 0.28);
  drawText(`Hotline: ${hotline}  |  Dia chi: ${address}`, 50, 698, 9, false, 0.35, 0.35, 0.38);

  // Tiêu đề bảng sản phẩm
  drawText('DANH MUC SAN PHAM TIEU BIEU & GIA THAM KHAO', 36, 666, 11, true, 0.8, 0, 0);
  lines.push('0.10 0.10 0.12 rg 36 640 523 20 re f');
  drawText('STT', 44, 646, 9, true, 1, 1, 1);
  drawText('TEN SAN PHAM / MA SKU', 80, 646, 9, true, 1, 1, 1);
  drawText('DANH MUC', 355, 646, 9, true, 1, 1, 1);
  drawText('GIA THAM KHAO', 462, 646, 9, true, 1, 1, 1);

  let y = 624;
  const maxRows = 22;
  const rows = input.products.slice(0, maxRows);

  if (rows.length === 0) {
    drawText(
      `Lien he hotline ${hotline} de nhan bao gia chi tiet toan bo san pham ${input.brand}.`,
      44,
      y,
      10,
      false,
      0.3,
      0.3,
      0.35
    );
  } else {
    rows.forEach((product, idx) => {
      if (idx % 2 === 1) {
        lines.push(`0.97 0.97 0.98 rg 36 ${y - 6} 523 20 re f`);
      }
      const priceText = formatVND(product.price).replace('₫', 'd');
      const shortName =
        product.name.length > 46 ? `${product.name.slice(0, 44)}...` : product.name;
      const shortSub = (product.subCategory || 'Thiet bi chinh hang').slice(0, 20);
      drawText(String(idx + 1), 46, y, 9, false, 0.35, 0.35, 0.38);
      drawText(shortName, 80, y, 9, true, 0.08, 0.08, 0.1);
      drawText(shortSub, 355, y, 8.5, false, 0.3, 0.3, 0.35);
      drawText(priceText, 462, y, 9, true, 0.8, 0, 0);
      lines.push(`0.90 0.90 0.92 RG 0.4 w 36 ${y - 6} m 559 ${y - 6} l S`);
      y -= 22;
    });
  }

  // Footer
  lines.push('0.89 0.89 0.91 RG 0.7 w 36 58 m 559 58 l S');
  drawText(
    `Tai lieu duoc xuat tu dong boi ${company} - Cap nhat ${input.updatedAt}.`,
    36,
    42,
    8.5,
    false,
    0.4,
    0.4,
    0.45
  );
  drawText(
    'Gia co the thay doi theo chuong trinh khuyen mai. Vui long lien he de nhan chiet khau dai ly.',
    36,
    28,
    8,
    false,
    0.45,
    0.45,
    0.5
  );

  const streamContent = lines.join('\n');

  // Lắp ráp file PDF 1.4 tối giản chuẩn xác kèm bảng xref
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function triggerCatalogueDownload(input: CataloguePdfInput, fileName: string): void {
  const blob = buildCataloguePdfBlob(input);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
