/**
 * @file src/components/quote/QuoteRequestPage.tsx
 * @description Trang đích Phiếu báo giá (/bao-gia) gồm:
 * 1. Quy trình "Cách đặt hàng" 4 bước.
 * 2. Công tắc gạt ON/OFF chuyển đổi giữa "Yêu cầu báo giá" (cá nhân/thợ/xưởng) và "Yêu cầu báo giá cho nhà máy".
 * 3. Bắt buộc có ít nhất 1 sản phẩm / mã máy mới được bấm "Gửi yêu cầu báo giá".
 * 4. Hỗ trợ in trực tiếp (window.print) và tải xuống file PDF tiếng Việt sắc nét (html-to-image + jsPDF).
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  Factory,
  FileSpreadsheet,
  FileText,
  Loader2,
  MessageCircle,
  PhoneCall,
  Plus,
  Printer,
  Send,
  ShieldCheck,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { useLiveCatalog } from '../../data/liveCatalog';
import { CartItem } from '../../types/store';
import { ProductImage } from '../common/ProductImage';
import { PrintableQuoteData, QuotePrintableSheet } from './QuotePrintableSheet';

const CUSTOMER_TYPES = [
  'Thợ, mua dùng',
  'Xưởng cơ khí',
  'Nhà máy (kỹ thuật, thu mua)',
  'Nhà thầu, công trình',
  'Cửa hàng, đại lý',
] as const;

type CustomerType = (typeof CUSTOMER_TYPES)[number];
type CordlessOption = 'body_only' | 'full_kit';
type VatOption = 'yes' | 'no';

interface MachineRow {
  id: string;
  code: string;
  quantity: number;
}

interface QuoteSubmission {
  code: string;
  createdAt: string;
  mode: 'standard' | 'factory';
  customerName: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  deliveryLocation: string;
  customerType?: CustomerType;
  cordlessOption?: CordlessOption;
  vatOption?: VatOption;
  taxCode?: string;
  neededByDate?: string;
  machineRows?: { code: string; quantity: number }[];
  attachedFileNames?: string[];
  note: string;
  brandContext?: string;
  items: {
    name: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPrice?: number;
  }[];
}

const ORDER_STEPS = [
  {
    step: 1,
    title: 'Gửi danh sách',
    description: 'Mã máy, số lượng, nơi giao.',
    icon: ClipboardList,
  },
  {
    step: 2,
    title: 'Nhận báo giá',
    description: 'GPA gửi bảng báo giá cả đơn, đã gồm VAT.',
    icon: FileText,
  },
  {
    step: 3,
    title: 'Xác nhận đặt hàng',
    description: 'Theo đơn đặt hàng / hợp đồng của công ty.',
    icon: ShieldCheck,
  },
  {
    step: 4,
    title: 'Giao tận nhà máy',
    description: 'Kèm hoá đơn VAT, chứng từ giao hàng.',
    icon: Truck,
  },
];

const QUOTE_STORAGE_KEY = 'gpa_quote_requests';

function sanitizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

function formatPhoneDisplay(raw: string): string {
  const digits = sanitizePhoneDigits(raw);
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return raw;
}

function formatDateDisplay(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function generateQuoteCode(isFactory: boolean): string {
  const now = new Date();
  const datePart = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const randomPart = String(Math.floor(1000 + Math.random() * 9000));
  return `${isFactory ? 'BGNM' : 'BG'}-${datePart}-${randomPart}`;
}

function createMachineRow(code = '', quantity = 1): MachineRow {
  return {
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    code,
    quantity,
  };
}

function saveQuoteLocally(submission: QuoteSubmission): void {
  try {
    const raw = window.localStorage.getItem(QUOTE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? parsed : [];
    window.localStorage.setItem(QUOTE_STORAGE_KEY, JSON.stringify([submission, ...list].slice(0, 20)));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

interface QuoteRequestPageProps {
  cartItems: CartItem[];
  brandContext?: string;
  onBrowseProducts: () => void;
  onGoHome: () => void;
}

export const QuoteRequestPage: React.FC<QuoteRequestPageProps> = ({
  cartItems,
  brandContext,
  onBrowseProducts,
  onGoHome,
}) => {
  const { settings: liveSettings } = useLiveCatalog();

  const companyName =
    liveSettings?.storeName && liveSettings.storeName !== 'GPA Tools (Gia Phúc Ân)'
      ? liveSettings.storeName
      : 'Công Ty TNHH Gia Phúc Ân (GPA Tools)';
  const companyAddress =
    liveSettings?.address &&
    liveSettings.address !== 'TP. Hồ Chí Minh — Hệ thống phân phối toàn quốc 63 tỉnh thành'
      ? liveSettings.address
      : '352 Độc Lập (QL 51), Phường Phú Mỹ, TX Phú Mỹ';
  const rawPhone =
    liveSettings?.phone && liveSettings.phone !== '1800-6868'
      ? liveSettings.phone
      : '0977446556';
  const companyEmail =
    liveSettings?.email && liveSettings.email !== 'cskh@gpatools.vn'
      ? liveSettings.email
      : 'sale.giaphucan@gmail.com';
  const phoneDigits = sanitizePhoneDigits(rawPhone) || '0977446556';
  const phoneDisplay = formatPhoneDisplay(phoneDigits);
  const zaloHref =
    liveSettings?.socialZalo && /^https?:\/\//i.test(liveSettings.socialZalo)
      ? liveSettings.socialZalo
      : `https://zalo.me/${phoneDigits}`;

  // Công tắc ON/OFF: OFF = Báo giá thông thường, ON = Yêu cầu báo giá cho nhà máy
  const [isFactoryMode, setIsFactoryMode] = useState(false);

  // Trường dùng chung
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [note, setNote] = useState('');
  const [consent, setConsent] = useState(true);
  const [includeCartItems, setIncludeCartItems] = useState(true);

  // Trường biểu mẫu thường
  const [customerName, setCustomerName] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('Thợ, mua dùng');
  const [cordlessOption, setCordlessOption] = useState<CordlessOption>('body_only');

  // Trường biểu mẫu nhà máy
  const [companyInputName, setCompanyInputName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [machineRows, setMachineRows] = useState<MachineRow[]>(() =>
    cartItems.length > 0
      ? cartItems.map((it) => createMachineRow(it.product.sku, it.quantity))
      : [createMachineRow()]
  );
  const [vatOption, setVatOption] = useState<VatOption>('yes');
  const [taxCode, setTaxCode] = useState('');
  const [neededByDate, setNeededByDate] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);

  const [formError, setFormError] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [submittedQuote, setSubmittedQuote] = useState<QuoteSubmission | null>(null);
  const [copied, setCopied] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportFeedback, setExportFeedback] = useState('');
  const printSheetRef = useRef<HTMLDivElement | null>(null);

  const selectedItems = useMemo(() => {
    if (!includeCartItems) return [];
    return cartItems.map((item) => ({
      id: `${item.product.id}-${item.variant.id}`,
      name: item.product.name,
      sku: item.product.sku,
      variantLabel: item.variant.label,
      quantity: item.quantity,
      unitPrice: item.variant.price,
      imageUrl: item.product.imageUrl,
      visualKind: item.product.visualKind,
      brand: item.product.brand,
    }));
  }, [cartItems, includeCartItems]);

  const validFactoryRows = useMemo(
    () =>
      machineRows
        .map((r) => ({
          code: r.code.trim(),
          quantity: Math.max(1, Math.round(Number(r.quantity) || 1)),
        }))
        .filter((r) => r.code.length > 0),
    [machineRows]
  );

  // Chỉ cho phép gửi yêu cầu báo giá khi có ít nhất 1 sản phẩm (hoặc 1 mã máy ở chế độ nhà máy)
  const hasProductsToQuote = isFactoryMode
    ? validFactoryRows.length > 0
    : selectedItems.length > 0;

  // Dữ liệu bản in / xuất PDF (ưu tiên phiếu đã gửi; nếu đang điền thì dùng bản nháp)
  const printableData: PrintableQuoteData = useMemo(() => {
    if (submittedQuote) {
      return {
        code: submittedQuote.code,
        createdAt: submittedQuote.createdAt,
        mode: submittedQuote.mode,
        customerName: submittedQuote.customerName,
        contactPerson: submittedQuote.contactPerson,
        phone: formatPhoneDisplay(submittedQuote.phone),
        email: submittedQuote.email,
        deliveryLocation: submittedQuote.deliveryLocation,
        customerType: submittedQuote.customerType,
        cordlessOption: submittedQuote.cordlessOption,
        vatOption: submittedQuote.vatOption,
        taxCode: submittedQuote.taxCode,
        neededByDate: submittedQuote.neededByDate,
        attachedFileNames: submittedQuote.attachedFileNames,
        note: submittedQuote.note,
        brandContext: submittedQuote.brandContext,
        rows:
          submittedQuote.mode === 'factory'
            ? (submittedQuote.machineRows ?? []).map((row) => ({
                name: row.code,
                sku: row.code,
                quantity: row.quantity,
              }))
            : submittedQuote.items.map((item) => ({
                name: item.name,
                sku: item.sku,
                variantLabel: item.variantLabel,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
              })),
      };
    }

    return {
      code: isFactoryMode ? 'BGNM-NHAP' : 'BG-NHAP',
      createdAt: new Date().toISOString(),
      mode: isFactoryMode ? 'factory' : 'standard',
      customerName: isFactoryMode ? companyInputName.trim() : customerName.trim(),
      contactPerson: isFactoryMode ? contactPerson.trim() || undefined : undefined,
      phone: phone.trim() ? formatPhoneDisplay(phone.trim()) : '',
      email: email.trim() || undefined,
      deliveryLocation: deliveryLocation.trim(),
      customerType: isFactoryMode ? undefined : customerType,
      cordlessOption: isFactoryMode ? undefined : cordlessOption,
      vatOption: isFactoryMode ? vatOption : undefined,
      taxCode: isFactoryMode && vatOption === 'yes' ? taxCode.trim() || undefined : undefined,
      neededByDate: isFactoryMode ? neededByDate || undefined : undefined,
      attachedFileNames: isFactoryMode ? attachedFiles.map((f) => f.name) : undefined,
      note: note.trim(),
      brandContext: brandContext?.trim() || undefined,
      rows: isFactoryMode
        ? validFactoryRows.map((row) => ({
            name: row.code,
            sku: row.code,
            quantity: row.quantity,
          }))
        : selectedItems.map((item) => ({
            name: item.name,
            sku: item.sku,
            variantLabel: item.variantLabel,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
    };
  }, [
    attachedFiles,
    brandContext,
    companyInputName,
    contactPerson,
    cordlessOption,
    customerName,
    customerType,
    deliveryLocation,
    email,
    isFactoryMode,
    neededByDate,
    note,
    phone,
    selectedItems,
    submittedQuote,
    taxCode,
    validFactoryRows,
    vatOption,
  ]);

  const handlePrintQuote = () => {
    setExportFeedback('');
    window.print();
  };

  const handleDownloadPdf = async () => {
    const sheetEl = printSheetRef.current?.querySelector('#gpa-quote-print-sheet') as HTMLElement | null;
    if (!sheetEl) {
      window.print();
      return;
    }

    setExportingPdf(true);
    setExportFeedback('');
    try {
      const dataUrl = await toPng(sheetEl, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#FFFFFF',
      });

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
        img.src = dataUrl;
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const printableWidth = pageWidth - margin * 2;
      const printableHeight = pageHeight - margin * 2;
      const renderedHeight = (img.height * printableWidth) / img.width;

      let heightLeft = renderedHeight;
      let position = margin;

      pdf.addImage(dataUrl, 'PNG', margin, position, printableWidth, renderedHeight);
      heightLeft -= printableHeight;

      while (heightLeft > 1) {
        position = margin - (renderedHeight - heightLeft);
        pdf.addPage();
        pdf.addImage(dataUrl, 'PNG', margin, position, printableWidth, renderedHeight);
        heightLeft -= printableHeight;
      }

      const fileSlug = (printableData.code || 'phieu-bao-gia').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      pdf.save(`phieu-bao-gia-${fileSlug}.pdf`);
      setExportFeedback('Đã tải xuống file PDF phiếu báo giá.');
    } catch {
      setExportFeedback('Không thể tạo PDF tự động, đang mở chế độ in (chọn "Lưu dưới dạng PDF").');
      window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  const handleToggleFactoryMode = () => {
    setFormError('');
    setIsFactoryMode((prev) => {
      const next = !prev;
      if (next && !companyInputName.trim() && customerName.trim()) {
        setCompanyInputName(customerName.trim());
      } else if (!next && !customerName.trim() && companyInputName.trim()) {
        setCustomerName(companyInputName.trim());
      }
      if (next && machineRows.length === 1 && !machineRows[0].code.trim() && cartItems.length > 0) {
        setMachineRows(cartItems.map((it) => createMachineRow(it.product.sku, it.quantity)));
      }
      return next;
    });
  };

  const handleAddMachineRow = () => {
    setMachineRows((prev) => [...prev, createMachineRow()]);
  };

  const handleUpdateMachineRow = (id: string, patch: Partial<Pick<MachineRow, 'code' | 'quantity'>>) => {
    setMachineRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const handleRemoveMachineRow = (id: string) => {
    setMachineRows((prev) => {
      if (prev.length <= 1) {
        return [createMachineRow()];
      }
      return prev.filter((row) => row.id !== id);
    });
  };

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    if (incoming.length === 0) return;
    setAttachedFiles((prev) => {
      const existingKeys = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const uniqueNew = incoming.filter((f) => !existingKeys.has(`${f.name}-${f.size}`));
      return [...prev, ...uniqueNew].slice(0, 10);
    });
  };

  const handleRemoveFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setExportFeedback('');

    if (!hasProductsToQuote) {
      setFormError(
        isFactoryMode
          ? 'Vui lòng nhập ít nhất 1 mã máy và số lượng trước khi gửi yêu cầu báo giá.'
          : 'Vui lòng thêm ít nhất 1 sản phẩm vào giỏ hàng trước khi gửi yêu cầu báo giá.'
      );
      return;
    }

    const cleanedPhone = sanitizePhoneDigits(phone);
    if (!cleanedPhone || cleanedPhone.length < 9 || cleanedPhone.length > 12) {
      setFormError('Vui lòng nhập số điện thoại / Zalo hợp lệ (9–12 chữ số).');
      return;
    }

    if (!consent) {
      setFormError('Vui lòng đồng ý cho GPA liên hệ qua số điện thoại / Zalo để nhận báo giá.');
      return;
    }

    if (
      email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      setFormError('Vui lòng nhập địa chỉ email nhận báo giá hợp lệ.');
      return;
    }

    if (isFactoryMode) {
      if (companyInputName.trim().length < 2) {
        setFormError('Vui lòng nhập tên công ty / nhà máy.');
        return;
      }

      const submission: QuoteSubmission = {
        code: generateQuoteCode(true),
        createdAt: new Date().toISOString(),
        mode: 'factory',
        customerName: companyInputName.trim(),
        contactPerson: contactPerson.trim() || undefined,
        phone: cleanedPhone,
        email: email.trim() || undefined,
        deliveryLocation: deliveryLocation.trim(),
        vatOption,
        taxCode: vatOption === 'yes' ? taxCode.trim() || undefined : undefined,
        neededByDate: neededByDate || undefined,
        machineRows: validFactoryRows,
        attachedFileNames: attachedFiles.map((f) => f.name),
        note: note.trim(),
        brandContext: brandContext?.trim() || undefined,
        items: [],
      };

      saveQuoteLocally(submission);
      setSubmittedQuote(submission);
      setCopied(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const submission: QuoteSubmission = {
      code: generateQuoteCode(false),
      createdAt: new Date().toISOString(),
      mode: 'standard',
      customerName: customerName.trim(),
      phone: cleanedPhone,
      email: email.trim() || undefined,
      deliveryLocation: deliveryLocation.trim(),
      customerType,
      cordlessOption,
      note: note.trim(),
      brandContext: brandContext?.trim() || undefined,
      items: selectedItems.map((i) => ({
        name: i.name,
        sku: i.sku,
        variantLabel: i.variantLabel,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
    };

    saveQuoteLocally(submission);
    setSubmittedQuote(submission);
    setCopied(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildZaloSummary = (quote: QuoteSubmission): string => {
    const lines = [
      quote.mode === 'factory'
        ? `YÊU CẦU BÁO GIÁ CHO NHÀ MÁY - GPA TOOLS (${quote.code})`
        : `YÊU CẦU BÁO GIÁ GPA TOOLS (${quote.code})`,
      quote.brandContext ? `Thương hiệu: ${quote.brandContext}` : null,
      quote.mode === 'factory'
        ? `Công ty / Nhà máy: ${quote.customerName}`
        : quote.customerName
          ? `Khách hàng / Xưởng: ${quote.customerName}`
          : null,
      quote.contactPerson ? `Người liên hệ / Bộ phận: ${quote.contactPerson}` : null,
      `SĐT / Zalo: ${quote.phone}`,
      quote.email ? `Email nhận báo giá: ${quote.email}` : null,
      quote.deliveryLocation
        ? `${quote.mode === 'factory' ? 'Giao tới (KCN, phường, tỉnh)' : 'Nơi giao'}: ${quote.deliveryLocation}`
        : null,
      quote.mode === 'standard' && quote.customerType ? `Nhóm khách hàng: ${quote.customerType}` : null,
      quote.mode === 'standard' && quote.cordlessOption
        ? `Máy pin: ${quote.cordlessOption === 'body_only' ? 'Thân máy (đã có pin)' : 'Cả bộ pin sạc'}`
        : null,
      quote.mode === 'factory' && quote.vatOption
        ? `Xuất hoá đơn VAT: ${quote.vatOption === 'yes' ? `Có, xuất cho công ty${quote.taxCode ? ` (MST: ${quote.taxCode})` : ''}` : 'Không cần'}`
        : null,
      quote.neededByDate ? `Cần hàng trước ngày: ${formatDateDisplay(quote.neededByDate)}` : null,
      quote.machineRows && quote.machineRows.length > 0
        ? `Mã máy và số lượng:\n${quote.machineRows.map((it, idx) => `${idx + 1}. ${it.code} — SL: ${it.quantity}`).join('\n')}`
        : null,
      quote.items.length > 0
        ? `Danh sách máy:\n${quote.items.map((it, idx) => `${idx + 1}. ${it.name} (${it.sku} · ${it.variantLabel}) x${it.quantity}`).join('\n')}`
        : null,
      quote.attachedFileNames && quote.attachedFileNames.length > 0
        ? `File danh sách (gửi qua Zalo): ${quote.attachedFileNames.join(', ')}`
        : null,
      quote.note ? `Ghi chú: ${quote.note}` : null,
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleCopySummary = async () => {
    if (!submittedQuote) return;
    try {
      await navigator.clipboard.writeText(buildZaloSummary(submittedQuote));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleReset = () => {
    setSubmittedQuote(null);
    setNote('');
    setFormError('');
    setExportFeedback('');
    setCopied(false);
  };

  const headingTitle = isFactoryMode
    ? 'Yêu cầu báo giá cho nhà máy'
    : brandContext?.trim()
      ? `Yêu cầu báo giá ${brandContext.trim()}`
      : 'Yêu cầu báo giá';

  const headingSubtitle = isFactoryMode
    ? 'Điền thông tin, văn phòng GPA liên hệ lại báo giá.'
    : 'Điền vài dòng, GPA gọi hoặc nhắn Zalo báo giá cho khách hàng.';

  return (
    <div className="bg-[#F8FAFC] py-5 sm:py-8 lg:py-10">
      <div className="mx-auto max-w-[1160px] space-y-6 px-3 sm:space-y-8 sm:px-6 lg:px-8">
        {/* Khối 1: Cách đặt hàng — 4 bước */}
        <section aria-labelledby="quote-steps-heading" className="space-y-4">
          <div>
            <h1
              id="quote-steps-heading"
              className="text-xl font-bold tracking-tight text-[#0A0A0A] sm:text-2xl"
            >
              Cách đặt hàng
            </h1>
            <p className="mt-1 text-xs text-[#52525B] sm:text-sm">
              4 bước, làm qua phiếu, Zalo hoặc email của phòng thu mua.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ORDER_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.step}
                  className="flex items-start gap-3 rounded-xl border border-[#E4E4E7] bg-white p-4 shadow-2xs transition-colors hover:border-[#DC2626]/50"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DC2626] text-sm font-bold text-white"
                  >
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-bold text-[#0A0A0A]">{item.title}</h2>
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[#71717A]" aria-hidden="true" />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                      {item.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Khối 2: Biểu mẫu Yêu cầu báo giá + Công tắc gạt ON/OFF sang Nhà máy */}
        <section aria-labelledby="quote-form-heading" className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="quote-form-heading"
                className="text-xl font-bold tracking-tight text-[#0A0A0A] sm:text-2xl"
              >
                {headingTitle}
              </h2>
              <p className="mt-1 text-xs text-[#52525B] sm:text-sm">{headingSubtitle}</p>
            </div>

            {!submittedQuote && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2.5 shadow-2xs sm:justify-start">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isFactoryMode
                        ? 'bg-[#FEF2F2] text-[#DC2626]'
                        : 'bg-[#F4F4F5] text-[#52525B]'
                    }`}
                  >
                    <Factory className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="leading-tight">
                    <div className="text-xs font-bold text-[#0A0A0A]">
                      Báo giá cho nhà máy
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      {isFactoryMode ? 'Đang bật (nhiều mã, VAT)' : 'Gạt ON nếu cần hoá đơn VAT'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isFactoryMode}
                  aria-label="Chuyển sang yêu cầu báo giá cho nhà máy"
                  onClick={handleToggleFactoryMode}
                  className="inline-flex shrink-0 items-center gap-2 cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      isFactoryMode ? 'bg-[#DC2626]' : 'bg-[#D4D4D8]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        isFactoryMode ? 'translate-x-[22px]' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                  <span
                    className={`w-7 text-left text-[11px] font-bold ${
                      isFactoryMode ? 'text-[#DC2626]' : 'text-[#71717A]'
                    }`}
                  >
                    {isFactoryMode ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {submittedQuote ? (
            <div className="rounded-2xl border border-[#16A34A]/40 bg-white p-4 shadow-sm sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E4E7] pb-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F0FDF4] text-[#15803D]">
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-[#0A0A0A] sm:text-lg">
                      {submittedQuote.mode === 'factory'
                        ? 'Đã ghi nhận yêu cầu báo giá cho nhà máy!'
                        : 'Đã ghi nhận phiếu báo giá!'}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#52525B] sm:text-sm">
                      Mã phiếu:{' '}
                      <span className="font-mono font-bold text-[#DC2626]">
                        {submittedQuote.code}
                      </span>
                      . Văn phòng GPA sẽ gọi hoặc nhắn Zalo theo số{' '}
                      <span className="font-semibold text-[#0A0A0A]">
                        {formatPhoneDisplay(submittedQuote.phone)}
                      </span>{' '}
                      trong thời gian sớm nhất.
                    </p>
                  </div>
                </div>

                {/* Nút In trực tiếp & Tải PDF */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handlePrintQuote}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#0A0A0A] bg-white px-3.5 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>In phiếu báo giá</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={() => void handleDownloadPdf()}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {exportingPdf ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{exportingPdf ? 'Đang xuất PDF...' : 'Tải xuống PDF'}</span>
                  </button>
                </div>
              </div>

              {exportFeedback && (
                <p className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs font-medium text-[#15803D]">
                  {exportFeedback}
                </p>
              )}

              {/* Bản xem trước phiếu A4 chính thức */}
              <div className="overflow-x-auto rounded-xl bg-[#F1F5F9] p-2 sm:p-4">
                <div className="min-w-[720px]">
                  <QuotePrintableSheet
                    id="gpa-quote-preview-sheet"
                    companyName={companyName}
                    companyAddress={companyAddress}
                    companyPhone={phoneDisplay}
                    companyEmail={companyEmail}
                    data={printableData}
                  />
                </div>
              </div>

              {submittedQuote.attachedFileNames && submittedQuote.attachedFileNames.length > 0 && (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                  <div className="font-semibold">
                    File danh sách đã chọn ({submittedQuote.attachedFileNames.join(', ')})
                  </div>
                  <p className="mt-1">
                    File chưa gửi qua web được: vui lòng bấm nút nhắn Zalo {phoneDisplay} bên dưới để gửi file cho văn phòng GPA.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                <a
                  href={zaloHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-bold text-white hover:bg-[#B91C1C] transition-colors sm:text-sm"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Nhắn Zalo {phoneDisplay}</span>
                </a>
                <a
                  href={`tel:${phoneDigits}`}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-white hover:bg-[#27272A] transition-colors sm:text-sm"
                >
                  <PhoneCall className="h-4 w-4" aria-hidden="true" />
                  <span>Gọi trực tiếp</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#D4D4D8] bg-white px-4 py-2 text-xs font-semibold text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors cursor-pointer sm:text-sm"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>{copied ? 'Đã sao chép nội dung' : 'Sao chép nội dung báo giá'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#3F3F46] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer sm:text-sm"
                >
                  Gửi phiếu khác
                </button>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#E4E4E7] bg-white px-4 py-2 text-xs font-semibold text-[#52525B] hover:text-[#0A0A0A] transition-colors cursor-pointer sm:text-sm"
                >
                  Về trang chủ
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[#DC2626]/45 bg-white p-4 shadow-sm sm:p-6 space-y-5"
            >
              {isFactoryMode ? (
                /* ================= BIỂU MẪU: YÊU CẦU BÁO GIÁ CHO NHÀ MÁY (ON) ================= */
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Tên công ty, nhà máy <span className="text-[#DC2626]">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      value={companyInputName}
                      onChange={(e) => {
                        setFormError('');
                        setCompanyInputName(e.target.value);
                      }}
                      placeholder="vd Công ty TNHH Cơ Khí ABC"
                      className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Người liên hệ, bộ phận
                    </span>
                    <input
                      type="text"
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      placeholder="vd Anh Nam, phòng bảo trì"
                      className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Số điện thoại / Zalo <span className="text-[#DC2626]">*</span>
                    </span>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setFormError('');
                        setPhone(e.target.value);
                      }}
                      placeholder="vd 0977 446 556"
                      className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Email nhận báo giá
                    </span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setFormError('');
                        setEmail(e.target.value);
                      }}
                      placeholder="vd phongthumua@nhamay.vn"
                      className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                    />
                  </label>

                  {/* Mã máy và số lượng (nhiều dòng) */}
                  <div className="sm:col-span-2 space-y-2">
                    <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Mã máy và số lượng <span className="text-[#DC2626]">*</span>
                    </span>
                    <div className="space-y-2">
                      {machineRows.map((row, index) => (
                        <div key={row.id} className="flex items-center gap-2">
                          <input
                            type="text"
                            required={index === 0}
                            value={row.code}
                            onChange={(e) => {
                              setFormError('');
                              handleUpdateMachineRow(row.id, { code: e.target.value });
                            }}
                            placeholder="Mã máy, vd GA5010"
                            aria-label={`Mã máy dòng ${index + 1}`}
                            className="h-11 min-w-0 flex-1 rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                          />
                          <input
                            type="number"
                            min={1}
                            value={row.quantity}
                            onChange={(e) =>
                              handleUpdateMachineRow(row.id, {
                                quantity: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            aria-label={`Số lượng dòng ${index + 1}`}
                            className="h-11 w-20 shrink-0 rounded-lg border border-[#D4D4D8] bg-white px-3 text-sm text-[#0A0A0A] tabular-nums focus:border-[#DC2626] focus:outline-none sm:w-24"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveMachineRow(row.id)}
                            aria-label={`Xóa dòng mã máy ${index + 1}`}
                            title="Xóa dòng"
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#DC2626] hover:border-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleAddMachineRow}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] hover:text-[#B91C1C] hover:underline cursor-pointer sm:text-[13px]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Thêm mã</span>
                    </button>
                  </div>

                  {/* Cần xuất hoá đơn VAT? */}
                  <fieldset className="sm:col-span-2 space-y-1.5">
                    <legend className="text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Cần xuất hoá đơn VAT?
                    </legend>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label
                        className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                          vatOption === 'yes'
                            ? 'border-[#DC2626] bg-[#FEF2F2]/60 font-semibold text-[#0A0A0A]'
                            : 'border-[#D4D4D8] bg-white text-[#3F3F46] hover:border-[#0A0A0A]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="vatOption"
                          value="yes"
                          checked={vatOption === 'yes'}
                          onChange={() => setVatOption('yes')}
                          className="h-4 w-4 accent-[#DC2626]"
                        />
                        <span>Có, xuất cho công ty</span>
                      </label>
                      <label
                        className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                          vatOption === 'no'
                            ? 'border-[#DC2626] bg-[#FEF2F2]/60 font-semibold text-[#0A0A0A]'
                            : 'border-[#D4D4D8] bg-white text-[#3F3F46] hover:border-[#0A0A0A]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="vatOption"
                          value="no"
                          checked={vatOption === 'no'}
                          onChange={() => setVatOption('no')}
                          className="h-4 w-4 accent-[#DC2626]"
                        />
                        <span>Không cần</span>
                      </label>
                    </div>
                  </fieldset>

                  {/* Mã số thuế công ty */}
                  {vatOption === 'yes' && (
                    <label className="block sm:col-span-2 space-y-1.5">
                      <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                        Mã số thuế công ty
                      </span>
                      <input
                        type="text"
                        value={taxCode}
                        onChange={(e) => setTaxCode(e.target.value)}
                        placeholder="vd 3502456789"
                        className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                      />
                    </label>
                  )}

                  {/* Giao tới & Cần hàng trước ngày */}
                  <label className="block space-y-1.5">
                    <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Giao tới (KCN, phường, tỉnh)
                    </span>
                    <input
                      type="text"
                      value={deliveryLocation}
                      onChange={(e) => setDeliveryLocation(e.target.value)}
                      placeholder="vd KCN Phú Mỹ 1"
                      className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Cần hàng trước ngày
                    </span>
                    <input
                      type="date"
                      value={neededByDate}
                      onChange={(e) => setNeededByDate(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] focus:border-[#DC2626] focus:outline-none"
                    />
                  </label>

                  {/* Chọn file danh sách có sẵn */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Hoặc chọn file danh sách có sẵn (ảnh, Excel, PDF)
                    </span>
                    <div className="rounded-xl border-2 border-dashed border-[#D4D4D8] bg-[#FAFAFA] p-3">
                      <label className="flex flex-wrap items-center gap-3 cursor-pointer">
                        <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 text-xs font-semibold text-[#0A0A0A] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors">
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Chọn tệp</span>
                        </span>
                        <span className="text-xs text-[#52525B]">
                          {attachedFiles.length > 0
                            ? `Đã chọn ${attachedFiles.length} tệp`
                            : 'Chưa chọn tệp nào (ảnh, Excel, PDF)'}
                        </span>
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.xls,.xlsx,.csv,image/*"
                          onChange={handleFilesChange}
                          className="sr-only"
                        />
                      </label>
                      {attachedFiles.length > 0 && (
                        <ul className="mt-2.5 space-y-1.5 border-t border-[#E4E4E7] pt-2.5">
                          {attachedFiles.map((file, idx) => (
                            <li
                              key={`${file.name}-${file.size}-${idx}`}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs"
                            >
                              <span className="flex min-w-0 items-center gap-2 text-[#0A0A0A]">
                                <FileSpreadsheet
                                  className="h-3.5 w-3.5 shrink-0 text-[#DC2626]"
                                  aria-hidden="true"
                                />
                                <span className="truncate font-medium">{file.name}</span>
                                <span className="shrink-0 text-[11px] text-[#71717A]">
                                  ({formatFileSize(file.size)})
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveFile(idx)}
                                aria-label={`Bỏ tệp ${file.name}`}
                                className="shrink-0 text-[#71717A] hover:text-[#DC2626] cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <p className="text-[11px] text-[#52525B]">
                      File chưa gửi qua web được: gửi phiếu xong, anh chị gửi file qua Zalo{' '}
                      <a
                        href={zaloHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#DC2626] hover:underline"
                      >
                        {phoneDisplay}
                      </a>
                      .
                    </p>
                  </div>

                  {/* Ghi chú */}
                  <label className="block sm:col-span-2 space-y-1.5">
                    <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                      Ghi chú
                    </span>
                    <textarea
                      rows={4}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="vd cần pin sạc kèm, cần CO, CQ của máy, giao giờ hành chính"
                      className="w-full rounded-lg border border-[#D4D4D8] bg-white p-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                    />
                  </label>
                </div>
              ) : (
                /* ================= BIỂU MẪU: YÊU CẦU BÁO GIÁ THÔNG THƯỜNG (OFF) ================= */
                <>
                  {selectedItems.length > 0 ? (
                    <div className="space-y-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0A0A0A] sm:text-sm">
                          Đã đính kèm {selectedItems.length} sản phẩm từ giỏ hàng vào phiếu báo giá
                        </span>
                        <button
                          type="button"
                          onClick={() => setIncludeCartItems(false)}
                          className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Bỏ đính kèm
                        </button>
                      </div>
                      <ul className="divide-y divide-[#E4E4E7]">
                        {selectedItems.map((item) => (
                          <li key={item.id} className="flex items-center gap-3 py-2">
                            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-white">
                              <ProductImage
                                src={item.imageUrl}
                                alt={item.name}
                                visualKind={item.visualKind}
                                brand={item.brand}
                                className="h-full w-full"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-[#0A0A0A] sm:text-sm">
                                {item.name}
                              </div>
                              <div className="truncate text-[11px] text-[#71717A]">
                                Mã: {item.sku} · {item.variantLabel}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 text-xs font-bold text-[#0A0A0A] tabular-nums">
                              x{item.quantity}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#7F1D1D] sm:text-[13px]">
                      <span>
                        Chưa có sản phẩm nào. Vui lòng thêm ít nhất 1 sản phẩm để gửi yêu cầu báo giá.
                      </span>
                      {cartItems.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setIncludeCartItems(true)}
                          className="font-semibold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Đính kèm lại từ giỏ hàng ({cartItems.length})
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onBrowseProducts}
                          className="font-semibold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Xem sản phẩm →
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5">
                      <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                        Tên khách hàng / tên xưởng
                      </span>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="vd Anh Minh / Xưởng Cơ Khí Gia Phát"
                        className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                        Số điện thoại / Zalo <span className="text-[#DC2626]">*</span>
                      </span>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => {
                          setFormError('');
                          setPhone(e.target.value);
                        }}
                        placeholder="vd 0977 446 556"
                        className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                        Email (để nhận báo giá)
                      </span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setFormError('');
                          setEmail(e.target.value);
                        }}
                        placeholder="vd example@congty.vn"
                        className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                        Giao tới (xã, phường, tỉnh)
                      </span>
                      <input
                        type="text"
                        value={deliveryLocation}
                        onChange={(e) => setDeliveryLocation(e.target.value)}
                        placeholder="vd Phú Mỹ, Châu Đức"
                        className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                      />
                    </label>

                    <label className="block sm:col-span-2 space-y-1.5">
                      <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                        Khách hàng là
                      </span>
                      <select
                        value={customerType}
                        onChange={(e) => setCustomerType(e.target.value as CustomerType)}
                        className="h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3 text-sm text-[#0A0A0A] focus:border-[#DC2626] focus:outline-none"
                      >
                        {CUSTOMER_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </label>

                    <fieldset className="sm:col-span-2 space-y-1.5">
                      <legend className="text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                        Máy pin: cần thân máy hay cả bộ?
                      </legend>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <label
                          className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                            cordlessOption === 'body_only'
                              ? 'border-[#DC2626] bg-[#FEF2F2]/60 font-semibold text-[#0A0A0A]'
                              : 'border-[#D4D4D8] bg-white text-[#3F3F46] hover:border-[#0A0A0A]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="cordlessOption"
                            value="body_only"
                            checked={cordlessOption === 'body_only'}
                            onChange={() => setCordlessOption('body_only')}
                            className="h-4 w-4 accent-[#DC2626]"
                          />
                          <span>Thân máy (đã có pin)</span>
                        </label>
                        <label
                          className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                            cordlessOption === 'full_kit'
                              ? 'border-[#DC2626] bg-[#FEF2F2]/60 font-semibold text-[#0A0A0A]'
                              : 'border-[#D4D4D8] bg-white text-[#3F3F46] hover:border-[#0A0A0A]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="cordlessOption"
                            value="full_kit"
                            checked={cordlessOption === 'full_kit'}
                            onChange={() => setCordlessOption('full_kit')}
                            className="h-4 w-4 accent-[#DC2626]"
                          />
                          <span>Cả bộ pin sạc</span>
                        </label>
                      </div>
                    </fieldset>

                    <label className="block sm:col-span-2 space-y-1.5">
                      <span className="block text-xs font-semibold text-[#0A0A0A] sm:text-[13px]">
                        Ghi chú (mã máy khác, việc cần làm)
                      </span>
                      <textarea
                        rows={4}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="vd cần máy siết bu lông 3/4 cho bảo trì, 2 cái"
                        className="w-full rounded-lg border border-[#D4D4D8] bg-white p-3.5 text-sm text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                      />
                    </label>
                  </div>
                </>
              )}

              {/* Đồng ý chính sách bảo mật */}
              <div className="flex items-start gap-2.5 text-xs text-[#3F3F46] sm:text-[13px]">
                <input
                  id="quote-consent-checkbox"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => {
                    setFormError('');
                    setConsent(e.target.checked);
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#DC2626] cursor-pointer"
                />
                <label htmlFor="quote-consent-checkbox" className="leading-relaxed cursor-pointer">
                  Tôi đồng ý cho GPA dùng số điện thoại này để gọi, nhắn Zalo báo giá ({' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setPrivacyOpen(true);
                    }}
                    className="font-semibold text-[#DC2626] hover:underline cursor-pointer"
                  >
                    chính sách bảo mật
                  </button>{' '}
                  ).
                </label>
              </div>

              {!hasProductsToQuote && (
                <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-medium text-[#92400E]">
                  {isFactoryMode
                    ? 'Vui lòng nhập ít nhất 1 mã máy và số lượng để bật nút gửi yêu cầu báo giá.'
                    : 'Cần có ít nhất 1 sản phẩm trong giỏ hàng mới có thể gửi yêu cầu báo giá.'}
                </p>
              )}

              {formError && (
                <p
                  role="alert"
                  className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#DC2626]"
                >
                  {formError}
                </p>
              )}

              {exportFeedback && (
                <p className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs font-medium text-[#15803D]">
                  {exportFeedback}
                </p>
              )}

              {/* Nhóm nút Gửi + In trực tiếp + Tải xuống PDF */}
              <div className="space-y-3">
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="submit"
                    disabled={!hasProductsToQuote}
                    className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-6 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#B91C1C] disabled:bg-[#D4D4D8] disabled:text-[#71717A] disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Gửi yêu cầu báo giá</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasProductsToQuote}
                    onClick={handlePrintQuote}
                    className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#0A0A0A] bg-white px-4 text-sm font-bold text-[#0A0A0A] transition-colors hover:bg-[#F4F4F5] disabled:border-[#E4E4E7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>In phiếu</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasProductsToQuote || exportingPdf}
                    onClick={() => void handleDownloadPdf()}
                    className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0A0A0A] px-4 text-sm font-bold text-white transition-colors hover:bg-[#27272A] disabled:bg-[#E4E4E7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed cursor-pointer"
                  >
                    {exportingPdf ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{exportingPdf ? 'Đang tạo PDF...' : 'Tải PDF'}</span>
                  </button>
                </div>

                <p className="text-xs text-[#52525B]">
                  Cần gấp: nhắn Zalo{' '}
                  <a
                    href={zaloHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#DC2626] hover:underline"
                  >
                    {phoneDisplay}
                  </a>{' '}
                  hoặc{' '}
                  <a
                    href={`tel:${phoneDigits}`}
                    className="font-semibold text-[#0A0A0A] hover:text-[#DC2626] hover:underline"
                  >
                    gọi GPA
                  </a>
                  .
                </p>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Bản A4 chuẩn đặt ngoài khung nhìn để in trực tiếp & xuất PDF tiếng Việt sắc nét */}
      <div
        ref={printSheetRef}
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 print:static print:left-auto"
      >
        <QuotePrintableSheet
          id="gpa-quote-print-sheet"
          companyName={companyName}
          companyAddress={companyAddress}
          companyPhone={phoneDisplay}
          companyEmail={companyEmail}
          data={printableData}
        />
      </div>

      {/* Hộp thoại chính sách bảo mật */}
      {privacyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quote-privacy-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
          onClick={() => setPrivacyOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="quote-privacy-title" className="text-base font-bold text-[#0A0A0A]">
                Chính sách bảo mật thông tin
              </h3>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label="Đóng thông báo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#52525B] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#3F3F46]">
              Thông tin cá nhân, số điện thoại / Zalo và danh sách thiết bị của Quý khách chỉ được
              GPA Tools sử dụng để liên hệ báo giá, tư vấn kỹ thuật, giao nhận và xuất hóa đơn VAT;
              tuyệt đối không chia sẻ cho bên thứ ba.
            </p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="min-h-[38px] rounded-lg bg-[#0A0A0A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#DC2626] cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
