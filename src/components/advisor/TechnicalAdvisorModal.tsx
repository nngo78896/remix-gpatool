/**
 * @file src/components/advisor/TechnicalAdvisorModal.tsx
 * @description Trợ lý Tư vấn Kỹ thuật Chọn máy (gọi API `/api/advisor` phía server).
 * Hỗ trợ mọi đối tượng người dùng mô tả công việc thực tế bằng tiếng Việt tự nhiên
 * để nhận phân tích kỹ thuật, lưu ý an toàn và gợi ý sản phẩm khớp trực tiếp trong kho.
 * [FE-05] Purpose: Collects consultation needs, calls the API, and displays equipment recommendations.
 * Related: App.tsx, server.ts /api/advisor, types/store.ts, data/products.ts.
*/

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useLiveCatalog } from '../../data/liveCatalog';
import { requestTechnicalAdvice } from '../../services/apiClient';
import { Product } from '../../types/store';
import { formatVND } from '../../utils/formatters';
import { ProductImage } from '../common/ProductImage';

/**
 * [FE-05-S01] Purpose: Defines the props contract for technical advisor modal.
 * Related: App.tsx, server.ts /api/advisor, types/store.ts, data/products.ts.
 * File: src/components/advisor/TechnicalAdvisorModal.tsx.
 */
interface TechnicalAdvisorModalProps {
  open: boolean;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
}

/**
 * [FE-05-S02] Purpose: Defines the data contract for advisor result.
 * Related: App.tsx, server.ts /api/advisor, types/store.ts, data/products.ts.
 * File: src/components/advisor/TechnicalAdvisorModal.tsx.
 */
interface AdvisorResult {
  summary: string;
  technicalReasons: string[];
  safetyNotes: string[];
  recommendedIds: string[];
}

/**
 * [FE-05-S03] Purpose: Provides the preset scenarios configuration or data used by this module.
 * Related: App.tsx, server.ts /api/advisor, types/store.ts, data/products.ts.
 * File: src/components/advisor/TechnicalAdvisorModal.tsx.
 */
const PRESET_SCENARIOS = [
  'Tôi lớn tuổi muốn mua 1 máy khoan nhẹ tay để tự treo tranh, bắt vít tủ gỗ tại nhà, ngân sách dưới 2.5 triệu.',
  'Cần tìm máy rửa xe chạy êm để cuối tuần tự rửa ô tô và xịt sân vườn ở khu dân cư.',
  'Đang mở đội thợ thi công trần thạch cao và ốp lát gạch, cần máy cân bằng tia laser nhìn rõ ban ngày.',
];

/**
 * [FE-05-S04] Purpose: Renders the technical advisor modal interface and connects its props to storefront behavior.
 * Related: App.tsx, server.ts /api/advisor, types/store.ts, data/products.ts.
 * File: src/components/advisor/TechnicalAdvisorModal.tsx.
 */
export const TechnicalAdvisorModal: React.FC<TechnicalAdvisorModalProps> = ({
  open,
  onClose,
  onSelectProduct,
}) => {
  const { products: liveProducts } = useLiveCatalog();
  const [userLevel, setUserLevel] = useState<'beginner' | 'diy' | 'pro'>('diy');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AdvisorResult | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleAnalyze = async (customText?: string) => {
    const promptText = (customText ?? query).trim();
    if (!promptText) {
      setError('Vui lòng nhập công việc bạn dự định làm để kỹ sư phân tích.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const catalogSummary = liveProducts.map((p) => ({
        id: p.id,
        name: p.name,
        brand: p.brand,
        category: p.subCategory,
        price: p.price,
        powerSource: p.powerSource,
        keySpecs: `${p.highlights.powerOrVoltage}, ${p.highlights.performance}, ${p.highlights.weight}`,
      }));

      const data = await requestTechnicalAdvice({
        query: promptText,
        userLevel,
        catalog: catalogSummary,
      });

      setResult(data);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Đã xảy ra lỗi khi phân tích yêu cầu. Vui lòng thử lại.'
      );
    } finally {
      setLoading(false);
    }
  };

  const recommendedProducts = result
    ? liveProducts.filter((p) => result.recommendedIds.includes(p.id))
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="advisor-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-6"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-3.5 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <Compass className="h-4 w-4 shrink-0 text-[#DC2626] sm:h-5 sm:w-5" aria-hidden="true" />
            <h2 id="advisor-title" className="truncate text-sm font-bold text-[#0F172A] sm:text-lg">
              Tư vấn kỹ thuật chọn máy phù hợp
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại tư vấn"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer sm:h-10 sm:w-10"
          >
            <X className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>

        <div className="space-y-4 p-3.5 sm:space-y-5 sm:p-6">
          <p className="text-xs leading-relaxed text-[#475569] sm:text-sm">
            Mô tả công việc bạn cần làm (chất liệu tường/gỗ/sắt, tần suất sử dụng, ngân sách), hệ
            thống sẽ phân tích thông số an toàn và chọn ra thiết bị phù hợp nhất từ kho hàng.
          </p>

          {/* Bước 1: Chọn nhóm đối tượng người dùng */}
          <div className="space-y-2">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B] sm:text-xs">
              1. Đối tượng sử dụng chính
            </span>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-2">
              {[
                { id: 'beginner', label: 'Người mới / Lớn tuổi (Ưu tiên nhẹ, dễ dùng)' },
                { id: 'diy', label: 'Gia đình tự sửa chữa (DIY)' },
                { id: 'pro', label: 'Thợ chuyên nghiệp / Công trình' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setUserLevel(opt.id as 'beginner' | 'diy' | 'pro')}
                  className={`min-h-[40px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer sm:min-h-[44px] ${
                    userLevel === opt.id
                      ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                      : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bước 2: Nhập mô tả hoặc chọn ví dụ nhanh */}
          <div className="space-y-2">
            <label htmlFor="advisor-input" className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B] sm:text-xs">
              2. Mô tả nhu cầu công việc của bạn
            </label>
            <textarea
              id="advisor-input"
              rows={3}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ví dụ: Nhà tôi có tường gạch cũ, cần treo máy lạnh và khoan tắc kê, nên chọn khoan pin hay khoan điện?"
              className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm text-[#0F172A] focus:border-[#DC2626] focus:outline-none sm:p-3.5"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5 sm:gap-2 sm:pt-1">
              {PRESET_SCENARIOS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setQuery(preset);
                    handleAnalyze(preset);
                  }}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-left text-[11px] leading-snug text-[#334155] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer sm:px-3 sm:text-xs"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleAnalyze()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 transition-colors cursor-pointer sm:min-h-[48px] sm:px-5 sm:py-3 sm:text-base"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin sm:h-5 sm:w-5" aria-hidden="true" />
                <span>Đang phân tích thông số kỹ thuật...</span>
              </>
            ) : (
              <>
                <span>Phân tích & Đề xuất thiết bị</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Hiển thị kết quả phân tích kỹ thuật */}
          {result && (
            <div className="space-y-5 border-t border-[#E2E8F0] pt-5">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <h3 className="text-sm font-bold text-[#0F172A]">Kết luận tư vấn</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#1E293B]">{result.summary}</p>
              </div>

              {result.technicalReasons.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-[#0F172A]">Căn cứ kỹ thuật:</h4>
                  <ul className="list-disc space-y-1.5 pl-5 text-sm text-[#334155]">
                    {result.technicalReasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.safetyNotes.length > 0 && (
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#92400E]">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Lưu ý an toàn khi vận hành</span>
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#78350F]">
                    {result.safetyNotes.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}

              {recommendedProducts.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-[#0F172A]">
                    Thiết bị phù hợp nhất trong kho hiện tại:
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {recommendedProducts.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(product);
                        }}
                        className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3 text-left hover:border-[#DC2626] transition-colors cursor-pointer"
                      >
                        <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F1F5F9]">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            visualKind={product.visualKind}
                            brand={product.brand}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-[#0F172A]">
                            {product.name}
                          </div>
                          <div className="mt-1 font-mono text-sm font-bold text-[#DC2626] tabular-nums">
                            {formatVND(product.price)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
