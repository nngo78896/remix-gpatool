/**
 * @file frontend/admin_page/pages/seo/SeoManagementPage.tsx
 * @description Quản lý SEO trực quan, dễ hiểu cho người vận hành GPA Tools:
 * Tối ưu từng trang kèm xem trước Google, gợi ý từ khóa và cài đặt chung / chuyển hướng.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Monitor,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AdminThumbnail, ImageInputField } from '../../components/common/AdminImageField';
import {
  AdminPageHeader,
  EmptyState,
  ErrorBanner,
  LoadingState,
  StatCard,
} from '../../components/common/AdminUi';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import {
  SeoEntityAuditItem,
  SeoEntityType,
  SeoFields,
  SeoGlobalConfig,
  SeoRedirectRule,
  SeoTop6Plan,
} from '../../types/admin';
import { formatDateTimeVN, normalizeTextVN, toSlug } from '../../utils/formatters';

interface SeoResponse {
  config: SeoGlobalConfig;
  redirects: SeoRedirectRule[];
  entities: SeoEntityAuditItem[];
  savedPlans: SeoTop6Plan[];
  audit: {
    duplicateTitles: { title: string; targets: string[] }[];
    missingDescriptions: { id: string; name: string; type: string }[];
    missingImageAlt: { id: string; name: string }[];
    invalidSlugs: { id: string; name: string; slug: string }[];
    totalIndexedPages: number;
    summary: {
      avgScore: number;
      top6ReadyCount: number;
      needsTuningCount: number;
      weakCount: number;
    };
  };
}

type SeoTab = 'pages' | 'keywords' | 'settings';

const ENTITY_TYPE_LABELS: Record<SeoEntityType, { label: string; badgeClass: string }> = {
  product: { label: 'Sản phẩm', badgeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]' },
  category: { label: 'Danh mục', badgeClass: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]' },
  brand: { label: 'Thương hiệu', badgeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]' },
  article: { label: 'Bài viết', badgeClass: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]' },
};

const INTENT_LABELS: Record<'transactional' | 'commercial' | 'informational', string> = {
  transactional: 'Tìm mua ngay',
  commercial: 'So sánh / Đánh giá',
  informational: 'Hướng dẫn / Hỏi đáp',
};

function computeSimpleChecks(draft: SeoFields, hasImage: boolean) {
  const title = draft.seoTitle.trim();
  const desc = draft.metaDescription.trim();
  const focusKeywords = draft.focusKeywords.map((k) => k.trim()).filter(Boolean);
  const slug = draft.slug.trim();

  const titleOk = title.length >= 30 && title.length <= 65;
  const descOk = desc.length >= 110 && desc.length <= 165;
  const slugOk = /^[a-z0-9-]+$/.test(slug) && slug.length >= 3;
  const hasKeywords = focusKeywords.length >= 1;
  const hasImageAlt = !hasImage || Boolean(draft.imageAlt.trim());

  let score = 0;
  if (titleOk) score += 25;
  else if (title.length >= 15) score += 12;

  if (descOk) score += 25;
  else if (desc.length >= 50) score += 12;

  if (slugOk) score += 20;
  if (hasKeywords) score += 15;
  if (hasImageAlt) score += 15;

  return {
    score,
    titleOk,
    descOk,
    slugOk,
    hasKeywords,
    hasImageAlt,
  };
}

function summarizeIssue(entity: SeoEntityAuditItem): { label: string; tone: 'green' | 'amber' | 'red' } {
  if (entity.score >= 85) {
    return { label: 'Đạt chuẩn SEO', tone: 'green' };
  }
  const firstIssue = entity.issues[0];
  if (firstIssue) {
    return { label: firstIssue, tone: entity.score >= 60 ? 'amber' : 'red' };
  }
  return { label: 'Cần bổ sung nội dung', tone: 'amber' };
}

export const SeoManagementPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
}> = ({ onToast, embedded = false }) => {
  const { can } = useAdminAuth();
  const editable = can('seo', 'edit');

  const [activeTab, setActiveTab] = useState<SeoTab>('pages');
  const [data, setData] = useState<SeoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Tab 1: Tối ưu từng trang
  const [entitySearch, setEntitySearch] = useState('');
  const [entityTypeFilter, setEntityTypeFilter] = useState<'all' | SeoEntityType>('all');
  const [onlyNeedsFix, setOnlyNeedsFix] = useState(false);

  // Modal chỉnh sửa SEO
  const [editingEntity, setEditingEntity] = useState<SeoEntityAuditItem | null>(null);
  const [seoDraft, setSeoDraft] = useState<SeoFields | null>(null);
  const [keywordInput, setKeywordInput] = useState('');
  const [serpMode, setSerpMode] = useState<'desktop' | 'mobile'>('desktop');
  const [showAdvancedFields, setShowAdvancedFields] = useState(false);
  const [savingEntity, setSavingEntity] = useState(false);

  // Tab 2: Gợi ý từ khóa
  const [researchTargetKey, setResearchTargetKey] = useState('global');
  const [researchKeyword, setResearchKeyword] = useState('máy khoan pin chính hãng');
  const [researchLoading, setResearchLoading] = useState(false);
  const [activePlanId, setActivePlanId] = useState<string>('');

  // Tab 3: Cài đặt chung & Chuyển hướng
  const [configDraft, setConfigDraft] = useState<SeoGlobalConfig | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [showTechnicalPanel, setShowTechnicalPanel] = useState(false);
  const [sitemapPreview, setSitemapPreview] = useState<{ xml: string; urlCount: number } | null>(null);
  const [loadingSitemap, setLoadingSitemap] = useState(false);
  const [redirectForm, setRedirectForm] = useState({
    fromPath: '',
    toPath: '',
    statusCode: 301 as 301 | 302,
  });

  const loadSeo = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<SeoResponse>('/seo');
      setData(res);
      setConfigDraft(res.config);
      if (res.savedPlans.length > 0) {
        setActivePlanId((prev) => prev || res.savedPlans[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu SEO.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSeo();
  }, [loadSeo]);

  const entities = data?.entities ?? [];
  const savedPlans = data?.savedPlans ?? [];
  const activePlan = useMemo(
    () => savedPlans.find((p) => p.id === activePlanId) ?? savedPlans[0] ?? null,
    [savedPlans, activePlanId]
  );

  const filteredEntities = useMemo(() => {
    const q = normalizeTextVN(entitySearch);
    return entities.filter((e) => {
      if (entityTypeFilter !== 'all' && e.entityType !== entityTypeFilter) return false;
      if (onlyNeedsFix && e.score >= 85) return false;
      if (!q) return true;
      const hay = normalizeTextVN(
        `${e.name} ${e.subLabel} ${e.urlPath} ${e.seo.seoTitle} ${e.seo.focusKeywords.join(' ')}`
      );
      return hay.includes(q);
    });
  }, [entities, entitySearch, entityTypeFilter, onlyNeedsFix]);

  const entitiesPagination = usePagination(filteredEntities);
  const primaryKeywordsPagination = usePagination(activePlan?.primaryKeywords ?? []);
  const longTailPagination = usePagination(activePlan?.longTailKeywords ?? []);
  const competitorsPagination = usePagination(activePlan?.competitors ?? []);
  const redirectsPagination = usePagination(data?.redirects ?? []);

  useEffect(() => {
    entitiesPagination.setPage(1);
  }, [entitySearch, entityTypeFilter, onlyNeedsFix, entitiesPagination.setPage]);

  useEffect(() => {
    primaryKeywordsPagination.setPage(1);
    longTailPagination.setPage(1);
    competitorsPagination.setPage(1);
  }, [
    activePlanId,
    primaryKeywordsPagination.setPage,
    longTailPagination.setPage,
    competitorsPagination.setPage,
  ]);

  const openEditor = (entity: SeoEntityAuditItem) => {
    setEditingEntity(entity);
    setSeoDraft({
      ...entity.seo,
      focusKeywords: [...(entity.seo.focusKeywords ?? [])],
    });
    setKeywordInput('');
    setShowAdvancedFields(false);
  };

  const openEntityById = (id: string) => {
    const found = entities.find((e) => e.id === id);
    if (found) {
      setActiveTab('pages');
      openEditor(found);
    }
  };

  const handleAddKeyword = () => {
    if (!seoDraft) return;
    const kw = keywordInput.trim();
    if (!kw) return;
    if (!seoDraft.focusKeywords.includes(kw)) {
      setSeoDraft({
        ...seoDraft,
        focusKeywords: [...seoDraft.focusKeywords, kw],
      });
    }
    setKeywordInput('');
  };

  const handleSaveEntitySeo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntity || !seoDraft) return;
    setSavingEntity(true);
    try {
      const res = await adminFetch<{
        entity: SeoEntityAuditItem;
        audit: SeoResponse['audit'];
      }>(`/seo/entity/${editingEntity.entityType}/${editingEntity.id}`, {
        method: 'PUT',
        body: {
          ...seoDraft,
          ogTitle: seoDraft.ogTitle.trim() || seoDraft.seoTitle.trim(),
          ogDescription: seoDraft.ogDescription.trim() || seoDraft.metaDescription.trim(),
        },
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              entities: prev.entities.map((item) =>
                item.entityType === res.entity.entityType && item.id === res.entity.id
                  ? res.entity
                  : item
              ),
              audit: res.audit,
            }
          : prev
      );
      onToast('success', `Đã lưu SEO cho "${res.entity.name}" (${res.entity.score}/100 điểm).`);
      setEditingEntity(null);
      setSeoDraft(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu cấu hình SEO.');
    } finally {
      setSavingEntity(false);
    }
  };

  const handleJumpToKeywords = (entity: SeoEntityAuditItem) => {
    setResearchTargetKey(`${entity.entityType}:${entity.id}`);
    setResearchKeyword(entity.seo.focusKeywords[0] || entity.name);
    setEditingEntity(null);
    setSeoDraft(null);
    setActiveTab('keywords');
  };

  const handleRunResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!researchKeyword.trim()) return;
    setResearchLoading(true);
    try {
      let targetType: 'global' | SeoEntityType = 'global';
      let targetId: string | undefined;
      if (researchTargetKey !== 'global' && researchTargetKey.includes(':')) {
        const [typePart, idPart] = researchTargetKey.split(':');
        targetType = typePart as SeoEntityType;
        targetId = idPart;
      }

      const res = await adminFetch<{ plan: SeoTop6Plan; plans: SeoTop6Plan[] }>('/seo/research', {
        method: 'POST',
        body: {
          keyword: researchKeyword.trim(),
          niche: 'Dụng cụ cầm tay và thiết bị công nghiệp tại Việt Nam',
          targetType,
          targetId,
        },
      });
      setData((prev) => (prev ? { ...prev, savedPlans: res.plans } : prev));
      setActivePlanId(res.plan.id);
      onToast('success', `Đã tạo gợi ý từ khóa cho "${res.plan.targetKeyword}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể tìm gợi ý từ khóa.');
    } finally {
      setResearchLoading(false);
    }
  };

  const handleDeletePlan = async (planId: string) => {
    try {
      const res = await adminFetch<{ plans: SeoTop6Plan[] }>(`/seo/plans/${planId}`, {
        method: 'DELETE',
      });
      setData((prev) => (prev ? { ...prev, savedPlans: res.plans } : prev));
      if (activePlanId === planId) {
        setActivePlanId(res.plans[0]?.id ?? '');
      }
      onToast('success', 'Đã xóa gợi ý từ khóa.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa gợi ý.');
    }
  };

  const handleApplyPlanToTarget = (plan: SeoTop6Plan) => {
    const kws = [
      plan.targetKeyword,
      ...plan.primaryKeywords.slice(0, 3).map((k) => k.keyword),
      ...plan.longTailKeywords.slice(0, 2),
    ].filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);

    if (plan.targetType !== 'global' && plan.targetId) {
      const matched = entities.find(
        (e) => e.entityType === plan.targetType && e.id === plan.targetId
      );
      if (matched) {
        setActiveTab('pages');
        setEditingEntity(matched);
        setSeoDraft({
          ...matched.seo,
          seoTitle: plan.recommendedTitle || matched.seo.seoTitle,
          metaDescription: plan.recommendedMetaDescription || matched.seo.metaDescription,
          slug: plan.recommendedSlug || matched.seo.slug,
          ogTitle: plan.recommendedTitle || matched.seo.ogTitle,
          ogDescription: plan.recommendedMetaDescription || matched.seo.ogDescription,
          focusKeywords: kws,
        });
        onToast('success', `Đã điền gợi ý vào trang "${matched.name}". Hãy kiểm tra và bấm Lưu.`);
        return;
      }
    }

    if (configDraft) {
      setConfigDraft({
        ...configDraft,
        titleTemplate: plan.recommendedTitle
          ? `${plan.recommendedTitle} | %s`
          : configDraft.titleTemplate,
        defaultDescription: plan.recommendedMetaDescription || configDraft.defaultDescription,
        savedKeywords: Array.from(new Set([...(configDraft.savedKeywords ?? []), ...kws])),
      });
      setActiveTab('settings');
      onToast('success', 'Đã điền gợi ý vào Cài đặt SEO toàn trang. Hãy bấm Lưu cài đặt.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configDraft) return;
    setSavingConfig(true);
    try {
      const res = await adminFetch<{ config: SeoGlobalConfig }>('/seo/config', {
        method: 'PUT',
        body: configDraft,
      });
      setConfigDraft(res.config);
      setData((prev) => (prev ? { ...prev, config: res.config } : prev));
      onToast('success', 'Đã lưu cài đặt SEO chung.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu cài đặt SEO.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleLoadSitemap = async () => {
    setLoadingSitemap(true);
    try {
      const res = await adminFetch<{ xml: string; urlCount: number }>('/seo/sitemap-preview');
      setSitemapPreview(res);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể tạo Sitemap XML.');
    } finally {
      setLoadingSitemap(false);
    }
  };

  const handleDownloadSitemap = () => {
    if (!sitemapPreview) return;
    const blob = new Blob([sitemapPreview.xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sitemap.xml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('success', `Đã sao chép ${label}.`);
    } catch {
      onToast('error', 'Không thể sao chép vào bộ nhớ tạm.');
    }
  };

  const handleAddRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!redirectForm.fromPath.trim() || !redirectForm.toPath.trim()) {
      onToast('error', 'Vui lòng nhập đầy đủ đường dẫn cũ và đường dẫn mới.');
      return;
    }
    try {
      const res = await adminFetch<{ item: SeoRedirectRule }>('/seo/redirects', {
        method: 'POST',
        body: redirectForm,
      });
      setData((prev) => (prev ? { ...prev, redirects: [res.item, ...prev.redirects] } : prev));
      setRedirectForm({ fromPath: '', toPath: '', statusCode: 301 });
      onToast('success', `Đã thêm chuyển hướng ${res.item.statusCode}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể thêm chuyển hướng.');
    }
  };

  const handleDeleteRedirect = async (id: string) => {
    try {
      await adminFetch(`/seo/redirects/${id}`, { method: 'DELETE' });
      setData((prev) =>
        prev ? { ...prev, redirects: prev.redirects.filter((r) => r.id !== id) } : prev
      );
      onToast('success', 'Đã xóa quy tắc chuyển hướng.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa chuyển hướng.');
    }
  };

  const liveChecks = useMemo(() => {
    if (!seoDraft || !editingEntity) return null;
    return computeSimpleChecks(seoDraft, Boolean(editingEntity.imageUrl));
  }, [seoDraft, editingEntity]);

  const readyCount = data?.audit.summary?.top6ReadyCount ?? 0;
  const needsFixCount =
    (data?.audit.summary?.needsTuningCount ?? 0) + (data?.audit.summary?.weakCount ?? 0);
  const avgScore = data?.audit.summary?.avgScore ?? 0;
  const totalIssuesCount =
    (data?.audit.duplicateTitles.length ?? 0) +
    (data?.audit.missingDescriptions.length ?? 0) +
    (data?.audit.invalidSlugs.length ?? 0);

  return (
    <div className="space-y-6">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
              SEO mặc định, Từ khóa & Chuyển hướng
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Cấu hình tiêu đề/mô tả chuẩn Google cho sản phẩm, danh mục, thương hiệu và bài viết.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('keywords')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Gợi ý từ khóa</span>
          </button>
        </div>
      ) : (
        <AdminPageHeader
          title="Quản lý SEO"
          subtitle="Chỉnh sửa tiêu đề, mô tả hiển thị trên Google cho từng trang và quản lý chuyển hướng liên kết."
          actions={
            <button
              type="button"
              onClick={() => setActiveTab('keywords')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Gợi ý từ khóa</span>
            </button>
          }
        />
      )}

      {error && <ErrorBanner message={error} onRetry={loadSeo} />}
      {loading && !data ? (
        <LoadingState label="Đang tải danh sách trang SEO..." />
      ) : (
        data &&
        configDraft && (
          <>
            {/* 3 thẻ tóm tắt ngắn gọn, dễ quét */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                label="Trang đạt chuẩn SEO"
                value={`${readyCount} / ${entities.length}`}
                subText="Đủ tiêu đề, mô tả và đường dẫn sạch"
                tone="green"
                icon={<CheckCircle2 className="h-4 w-4" />}
              />
              <StatCard
                label="Trang cần bổ sung"
                value={String(needsFixCount)}
                subText={`${data.audit.missingDescriptions.length} trang chưa có mô tả Google`}
                tone={needsFixCount > 0 ? 'amber' : 'green'}
                icon={<AlertCircle className="h-4 w-4" />}
              />
              <StatCard
                label="Điểm SEO trung bình"
                value={`${avgScore}/100`}
                subText={`${data.audit.totalIndexedPages} trang đang bật hiển thị trên Google`}
                tone={avgScore >= 85 ? 'green' : 'default'}
                icon={<Globe className="h-4 w-4" />}
              />
            </div>

            {/* 3 Tab rõ ràng, không rườm rà */}
            <div className="flex w-full sm:w-fit items-center gap-1.5 overflow-x-auto no-scrollbar rounded-xl border border-[#E2E8F0] bg-white p-1.5">
              {(
                [
                  { id: 'pages', label: 'Tối ưu từng trang' },
                  { id: 'keywords', label: 'Gợi ý từ khóa' },
                  {
                    id: 'settings',
                    label:
                      totalIssuesCount > 0
                        ? `Cài đặt SEO & Chuyển hướng (${totalIssuesCount})`
                        : 'Cài đặt SEO & Chuyển hướng',
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-3 sm:px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: TỐI ƯU TỪNG TRANG */}
            {activeTab === 'pages' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 rounded-xl border border-[#E2E8F0] bg-white p-2.5 sm:p-3.5">
                  <div className="flex w-full sm:w-auto items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
                    {(
                      [
                        { id: 'all', label: 'Tất cả' },
                        { id: 'product', label: 'Sản phẩm' },
                        { id: 'category', label: 'Danh mục' },
                        { id: 'brand', label: 'Thương hiệu' },
                        { id: 'article', label: 'Bài viết' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setEntityTypeFilter(f.id)}
                        className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          entityTypeFilter === f.id
                            ? 'bg-[#0F172A] text-white'
                            : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setOnlyNeedsFix((v) => !v)}
                      className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        onlyNeedsFix
                          ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                          : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {onlyNeedsFix ? 'Đang lọc: Trang cần sửa' : 'Chỉ xem trang cần sửa'}
                    </button>
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                    <input
                      type="search"
                      value={entitySearch}
                      onChange={(e) => setEntitySearch(e.target.value)}
                      placeholder="Tìm tên trang, đường dẫn..."
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white pr-3 pl-9 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                    />
                  </div>
                </div>

                {filteredEntities.length === 0 ? (
                  <EmptyState
                    title="Không tìm thấy trang nào phù hợp"
                    subtitle="Thử bỏ bộ lọc 'Trang cần sửa' hoặc đổi từ khóa tìm kiếm."
                  />
                ) : (
                  <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
                        <thead className="bg-[#F8FAFC] font-semibold text-[#475569]">
                          <tr>
                            <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Trang & Đường dẫn</th>
                            <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Hiển thị trên Google</th>
                            <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 w-40 sm:w-48">Trạng thái SEO</th>
                            <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {entitiesPagination.pagedItems.map((item) => {
                            const typeMeta = ENTITY_TYPE_LABELS[item.entityType];
                            const summary = summarizeIssue(item);
                            const previewTitle = item.seo.seoTitle || item.name;
                            const previewDesc =
                              item.seo.metaDescription || 'Chưa nhập mô tả ngắn cho Google';

                            return (
                              <tr key={`${item.entityType}-${item.id}`} className="hover:bg-[#F8FAFC]">
                                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                                  <div className="flex items-center gap-2.5 sm:gap-3">
                                    <AdminThumbnail src={item.imageUrl} alt={item.name} size="sm" />
                                    <div className="min-w-0 max-w-[175px] sm:max-w-none">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span
                                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${typeMeta.badgeClass}`}
                                        >
                                          {typeMeta.label}
                                        </span>
                                        <span className="truncate font-semibold text-[#0F172A]">
                                          {item.name}
                                        </span>
                                      </div>
                                      <div className="mt-0.5 truncate font-mono text-[11px] text-[#64748B]">
                                        {item.urlPath}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 max-w-[190px] sm:max-w-md">
                                  <div className="truncate font-medium text-[#1D4ED8]">
                                    {previewTitle}
                                  </div>
                                  <div
                                    className={`mt-0.5 truncate text-[11px] ${
                                      item.seo.metaDescription
                                        ? 'text-[#475569]'
                                        : 'italic text-[#B45309]'
                                    }`}
                                  >
                                    {previewDesc}
                                  </div>
                                </td>

                                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tabular-nums">
                                    <span
                                      className={
                                        summary.tone === 'green'
                                          ? 'text-[#15803D]'
                                          : summary.tone === 'amber'
                                          ? 'text-[#B45309]'
                                          : 'text-[#DC2626]'
                                      }
                                    >
                                      {summary.label}
                                    </span>
                                    <span className="shrink-0 text-[#475569]">{item.score}/100</span>
                                  </div>
                                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                                    <div
                                      className={`h-full rounded-full transition-all ${
                                        item.score >= 85
                                          ? 'bg-[#15803D]'
                                          : item.score >= 60
                                          ? 'bg-[#D97706]'
                                          : 'bg-[#DC2626]'
                                      }`}
                                      style={{ width: `${Math.min(100, item.score)}%` }}
                                    />
                                  </div>
                                </td>

                                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">
                                  <div className="inline-flex shrink-0 items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditor(item)}
                                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                      <span>Chỉnh sửa</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <PaginationBar
                      page={entitiesPagination.page}
                      pageSize={entitiesPagination.pageSize}
                      totalItems={entitiesPagination.totalItems}
                      onPageChange={entitiesPagination.setPage}
                      unitLabel="trang"
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: GỢI Ý TỪ KHÓA */}
            {activeTab === 'keywords' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleRunResearch}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:p-5 space-y-4"
                >
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Tìm gợi ý tiêu đề, mô tả & từ khóa cho trang
                    </h2>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Chọn trang cần tối ưu và nhập từ khóa khách hàng thường tìm kiếm, hệ thống sẽ gợi ý tiêu đề & mô tả chuẩn.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                    <label className="block md:col-span-4 text-xs font-medium text-[#0F172A]">
                      Trang cần tối ưu
                      <select
                        value={researchTargetKey}
                        onChange={(e) => {
                          const val = e.target.value;
                          setResearchTargetKey(val);
                          if (val !== 'global') {
                            const [t, id] = val.split(':');
                            const found = entities.find(
                              (ent) => ent.entityType === t && ent.id === id
                            );
                            if (found) {
                              setResearchKeyword(found.seo.focusKeywords[0] || found.name);
                            }
                          }
                        }}
                        className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                      >
                        <option value="global">Trang chủ & Toàn website</option>
                        {entities.map((ent) => (
                          <option
                            key={`${ent.entityType}:${ent.id}`}
                            value={`${ent.entityType}:${ent.id}`}
                          >
                            [{ENTITY_TYPE_LABELS[ent.entityType].label}] {ent.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block md:col-span-5 text-xs font-medium text-[#0F172A]">
                      Từ khóa chính *
                      <input
                        required
                        value={researchKeyword}
                        onChange={(e) => setResearchKeyword(e.target.value)}
                        placeholder="Ví dụ: máy khoan pin makita 18v"
                        className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] px-3 text-xs"
                      />
                    </label>

                    <div className="flex items-end md:col-span-3">
                      <button
                        type="submit"
                        disabled={researchLoading}
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                      >
                        {researchLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                        <span>{researchLoading ? 'Đang tìm gợi ý...' : 'Gợi ý từ khóa'}</span>
                      </button>
                    </div>
                  </div>
                </form>

                {savedPlans.length > 0 && activePlan && (
                  <div className="space-y-5">
                    {savedPlans.length > 1 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-[#64748B]">Gợi ý đã tạo:</span>
                        {savedPlans.map((plan) => (
                          <div
                            key={plan.id}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                              plan.id === activePlan.id
                                ? 'border-[#0F172A] bg-[#0F172A] text-white'
                                : 'border-[#E2E8F0] bg-white text-[#475569]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setActivePlanId(plan.id)}
                              className="cursor-pointer"
                            >
                              {plan.targetKeyword}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePlan(plan.id)}
                              aria-label="Xóa gợi ý"
                              className="opacity-70 hover:opacity-100 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Gợi ý áp dụng ngay */}
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#64748B]">
                            Gợi ý hiển thị Google cho: {activePlan.targetName || 'Trang chủ'}
                          </div>
                          <h3 className="mt-0.5 text-sm sm:text-base font-bold text-[#0F172A]">
                            Từ khóa: &ldquo;{activePlan.targetKeyword}&rdquo;
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleApplyPlanToTarget(activePlan)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F172A] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
                        >
                          <span>Áp dụng gợi ý này</span>
                        </button>
                      </div>

                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:p-4 space-y-1.5">
                        <div className="truncate text-xs text-[#475569]">
                          {configDraft.siteUrl || 'https://gpa-tools.vn'}/{activePlan.recommendedSlug}
                        </div>
                        <div className="text-sm sm:text-base font-medium text-[#1A0DAB]">
                          {activePlan.recommendedTitle}
                        </div>
                        <p className="text-xs leading-relaxed text-[#4D5156]">
                          {activePlan.recommendedMetaDescription}
                        </p>
                      </div>
                    </div>

                    {/* Danh sách từ khóa gợi ý */}
                    <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
                      <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                        <div className="space-y-3 p-3.5 sm:p-5">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <h3 className="text-sm font-bold text-[#0F172A]">
                              Từ khóa chính nên thêm vào tiêu đề & nội dung
                            </h3>
                            <span className="text-xs text-[#64748B]">Bấm để sao chép</span>
                          </div>
                          <div className="divide-y divide-[#F1F5F9]">
                            {primaryKeywordsPagination.pagedItems.map((kw, idx) => (
                              <div
                                key={`${kw.keyword}-${idx}`}
                                className="flex items-center justify-between gap-3 py-2.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-[#0F172A]">{kw.keyword}</div>
                                  <div className="text-[11px] text-[#64748B]">
                                    {INTENT_LABELS[kw.intent]} · Độ khó: {kw.difficulty}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(kw.keyword, 'từ khóa')}
                                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-medium text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A] cursor-pointer"
                                >
                                  <Copy className="h-3 w-3" />
                                  <span>Chép</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                        <PaginationBar
                          compact
                          page={primaryKeywordsPagination.page}
                          pageSize={primaryKeywordsPagination.pageSize}
                          totalItems={primaryKeywordsPagination.totalItems}
                          onPageChange={primaryKeywordsPagination.setPage}
                          unitLabel="từ khóa"
                        />
                      </div>

                      <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                        <div className="space-y-3 p-3.5 sm:p-5">
                          <h3 className="text-sm font-bold text-[#0F172A]">
                            Từ khóa mở rộng & Câu hỏi khách hàng hay tìm
                          </h3>
                          <div className="flex flex-wrap gap-2">
                            {longTailPagination.pagedItems.map((kw, idx) => (
                              <button
                                key={`${kw}-${idx}`}
                                type="button"
                                onClick={() => handleCopyText(kw, 'từ khóa mở rộng')}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 sm:px-3 py-1.5 text-left text-xs text-[#0F172A] hover:border-[#DC2626] cursor-pointer"
                              >
                                <span>{kw}</span>
                                <Copy className="h-3 w-3 shrink-0 text-[#64748B]" />
                              </button>
                            ))}
                          </div>
                        </div>
                        <PaginationBar
                          compact
                          page={longTailPagination.page}
                          pageSize={longTailPagination.pageSize}
                          totalItems={longTailPagination.totalItems}
                          onPageChange={longTailPagination.setPage}
                          unitLabel="từ khóa"
                        />
                      </div>
                    </div>

                    {/* Tham khảo đối thủ cùng ngách dạng bảng gọn gàng */}
                    {activePlan.competitors.length > 0 && (
                      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                        <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 sm:px-5 sm:py-3">
                          <h3 className="text-sm font-bold text-[#0F172A]">
                            Trang đang lên Top Google cùng từ khóa để tham khảo
                          </h3>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
                            <thead className="bg-white font-semibold text-[#475569]">
                              <tr>
                                <th className="px-3 py-2.5 sm:px-5 sm:py-3 w-16 sm:w-20">Hạng</th>
                                <th className="px-3 py-2.5 sm:px-5 sm:py-3">Website</th>
                                <th className="px-3 py-2.5 sm:px-5 sm:py-3">Gợi ý cải thiện để vượt qua</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9]">
                              {competitorsPagination.pagedItems.map((comp, idx) => (
                                <tr key={`${comp.domain}-${idx}`}>
                                  <td className="px-3 py-2.5 sm:px-5 sm:py-3 font-bold text-[#DC2626] tabular-nums">
                                    #{comp.estimatedRank}
                                  </td>
                                  <td className="px-3 py-2.5 sm:px-5 sm:py-3">
                                    <div className="font-semibold text-[#0F172A]">{comp.name}</div>
                                    <div className="text-[11px] text-[#64748B]">{comp.domain}</div>
                                  </td>
                                  <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-[#475569]">{comp.contentGapToBeat}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <PaginationBar
                          page={competitorsPagination.page}
                          pageSize={competitorsPagination.pageSize}
                          totalItems={competitorsPagination.totalItems}
                          onPageChange={competitorsPagination.setPage}
                          unitLabel="đối thủ"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: CÀI ĐẶT SEO & CHUYỂN HƯỚNG */}
            {activeTab === 'settings' && (
              <div className="space-y-6">
                {/* 1. Các lỗi cần sửa nhanh */}
                {totalIssuesCount > 0 && (
                  <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 sm:p-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#92400E]">
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#B45309]" />
                      <span>Danh sách trang cần bổ sung thông tin SEO ({totalIssuesCount})</span>
                    </div>
                    <div className="divide-y divide-[#FDE68A]/70 rounded-lg border border-[#FDE68A] bg-white">
                      {data.audit.missingDescriptions.slice(0, 6).map((item) => (
                        <div
                          key={`desc-${item.id}`}
                          className="flex items-center justify-between gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#0F172A]">{item.name}</span>
                            <span className="ml-1.5 text-[#B45309]">· Chưa có mô tả Google</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openEntityById(item.id)}
                            className="shrink-0 whitespace-nowrap font-semibold text-[#DC2626] hover:underline cursor-pointer"
                          >
                            Sửa ngay →
                          </button>
                        </div>
                      ))}
                      {data.audit.invalidSlugs.slice(0, 4).map((item) => (
                        <div
                          key={`slug-${item.id}`}
                          className="flex items-center justify-between gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#0F172A]">{item.name}</span>
                            <span className="ml-1.5 text-[#B45309]">· Đường dẫn URL cần làm sạch</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openEntityById(item.id)}
                            className="shrink-0 whitespace-nowrap font-semibold text-[#DC2626] hover:underline cursor-pointer"
                          >
                            Sửa ngay →
                          </button>
                        </div>
                      ))}
                      {data.audit.duplicateTitles.slice(0, 3).map((dup, idx) => (
                        <div key={`dup-${idx}`} className="px-3 py-2 sm:px-4 sm:py-2.5 text-xs text-[#78350F]">
                          Trùng tiêu đề Google: <strong>{dup.title}</strong> ({dup.targets.join(', ')})
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Thông tin SEO mặc định toàn website */}
                <form
                  onSubmit={handleSaveConfig}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
                    <div>
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        Cài đặt SEO mặc định toàn website
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Dùng làm mẫu chung khi trang chưa thiết lập tiêu đề hoặc ảnh chia sẻ riêng.
                      </p>
                    </div>
                    {editable && (
                      <button
                        type="submit"
                        disabled={savingConfig}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                      >
                        <span>{savingConfig ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                    <label className="block font-medium text-[#0F172A]">
                      Tên website hiển thị
                      <input
                        disabled={!editable}
                        value={configDraft.siteName}
                        onChange={(e) =>
                          setConfigDraft({ ...configDraft, siteName: e.target.value })
                        }
                        className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] px-3 text-sm disabled:bg-[#F8FAFC]"
                      />
                    </label>
                    <label className="block font-medium text-[#0F172A]">
                      Mẫu tiêu đề tự động (%s là tên trang)
                      <input
                        disabled={!editable}
                        value={configDraft.titleTemplate}
                        onChange={(e) =>
                          setConfigDraft({ ...configDraft, titleTemplate: e.target.value })
                        }
                        className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] px-3 text-sm disabled:bg-[#F8FAFC]"
                      />
                    </label>
                    <label className="block md:col-span-2 font-medium text-[#0F172A]">
                      Mô tả mặc định khi chia sẻ link website
                      <textarea
                        rows={2}
                        disabled={!editable}
                        value={configDraft.defaultDescription}
                        onChange={(e) =>
                          setConfigDraft({ ...configDraft, defaultDescription: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[#CBD5E1] p-2.5 text-sm disabled:bg-[#F8FAFC]"
                      />
                    </label>
                    <div className="md:col-span-2">
                      <ImageInputField
                        label="Ảnh mặc định khi chia sẻ lên Facebook / Zalo"
                        disabled={!editable}
                        value={configDraft.defaultOgImage ?? ''}
                        onChange={(url) =>
                          setConfigDraft({ ...configDraft, defaultOgImage: url })
                        }
                        onErrorToast={(msg) => onToast('error', msg)}
                      />
                    </div>
                  </div>

                  {/* Khu vực kỹ thuật thu gọn để tránh rối mắt */}
                  <div className="border-t border-[#F1F5F9] pt-3">
                    <button
                      type="button"
                      onClick={() => setShowTechnicalPanel((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
                    >
                      {showTechnicalPanel ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                      <span>Cài đặt kỹ thuật (Sitemap XML, Robots.txt, Google Search Console)</span>
                    </button>

                    {showTechnicalPanel && (
                      <div className="mt-4 space-y-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <label className="block font-medium text-[#0F172A]">
                            Tên miền chính (Site URL)
                            <input
                              disabled={!editable}
                              value={configDraft.siteUrl ?? ''}
                              onChange={(e) =>
                                setConfigDraft({ ...configDraft, siteUrl: e.target.value })
                              }
                              className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3"
                            />
                          </label>
                          <label className="block font-medium text-[#0F172A]">
                            Mã xác minh Google Search Console
                            <input
                              disabled={!editable}
                              value={configDraft.googleSiteVerification ?? ''}
                              onChange={(e) =>
                                setConfigDraft({
                                  ...configDraft,
                                  googleSiteVerification: e.target.value,
                                })
                              }
                              placeholder="google-site-verification=..."
                              className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3"
                            />
                          </label>
                        </div>

                        <label className="block font-medium text-[#0F172A]">
                          Nội dung file Robots.txt
                          <textarea
                            rows={4}
                            disabled={!editable}
                            value={configDraft.robotsTxt}
                            onChange={(e) =>
                              setConfigDraft({ ...configDraft, robotsTxt: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 font-mono text-xs"
                          />
                        </label>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[#475569]">
                            Tạo Sitemap lần cuối: {formatDateTimeVN(configDraft.lastSitemapGeneratedAt)}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleLoadSitemap}
                              disabled={loadingSitemap}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-semibold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                            >
                              {loadingSitemap && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              <span>Xem trước Sitemap XML</span>
                            </button>
                            {sitemapPreview && (
                              <button
                                type="button"
                                onClick={handleDownloadSitemap}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 font-semibold text-white cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>Tải sitemap.xml ({sitemapPreview.urlCount} URL)</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {sitemapPreview && (
                          <pre className="max-h-48 overflow-auto rounded-lg border border-[#E2E8F0] bg-white p-3 font-mono text-[11px] text-[#334155]">
                            {sitemapPreview.xml}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                </form>

                {/* 3. Chuyển hướng liên kết (Redirect 301/302) */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:p-5 space-y-4">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                      <Link2 className="h-4 w-4 text-[#DC2626]" />
                      <span>Chuyển hướng đường dẫn cũ (Redirect 301/302)</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Khi đổi đường dẫn sản phẩm hoặc bài viết, thêm chuyển hướng để khách truy cập link cũ không bị lỗi 404.
                    </p>
                  </div>

                  {editable && (
                    <form
                      onSubmit={handleAddRedirect}
                      className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 text-xs"
                    >
                      <input
                        value={redirectForm.fromPath}
                        onChange={(e) =>
                          setRedirectForm({ ...redirectForm, fromPath: e.target.value })
                        }
                        placeholder="Đường dẫn cũ (VD: /may-khoan-cu)"
                        className="h-9 rounded-lg border border-[#CBD5E1] px-3 sm:col-span-4"
                      />
                      <input
                        value={redirectForm.toPath}
                        onChange={(e) =>
                          setRedirectForm({ ...redirectForm, toPath: e.target.value })
                        }
                        placeholder="Đường dẫn mới (VD: /san-pham/may-khoan-moi)"
                        className="h-9 rounded-lg border border-[#CBD5E1] px-3 sm:col-span-4"
                      />
                      <select
                        value={redirectForm.statusCode}
                        onChange={(e) =>
                          setRedirectForm({
                            ...redirectForm,
                            statusCode: Number(e.target.value) as 301 | 302,
                          })
                        }
                        className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 sm:col-span-2"
                      >
                        <option value={301}>301 (Vĩnh viễn)</option>
                        <option value={302}>302 (Tạm thời)</option>
                      </select>
                      <button
                        type="submit"
                        className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#0F172A] px-3 font-semibold text-white hover:bg-[#1E293B] sm:col-span-2 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Thêm mới</span>
                      </button>
                    </form>
                  )}

                  <div className="overflow-hidden rounded-lg border border-[#E2E8F0]">
                    <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
                      <thead className="bg-[#F8FAFC] font-semibold text-[#475569]">
                        <tr>
                          <th className="px-2.5 py-2 sm:px-4 sm:py-2.5">Từ đường dẫn cũ</th>
                          <th className="px-2.5 py-2 sm:px-4 sm:py-2.5">Chuyển sang đường dẫn mới</th>
                          <th className="px-2.5 py-2 sm:px-4 sm:py-2.5">Loại</th>
                          <th className="px-2.5 py-2 sm:px-4 sm:py-2.5 text-right">Xóa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {data.redirects.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-6 text-center text-[#64748B]">
                              Chưa có quy tắc chuyển hướng nào.
                            </td>
                          </tr>
                        ) : (
                          redirectsPagination.pagedItems.map((rule) => (
                            <tr key={rule.id}>
                              <td className="px-2.5 py-2 sm:px-4 sm:py-2.5 font-mono text-[#0F172A]">
                                {rule.fromPath}
                              </td>
                              <td className="px-2.5 py-2 sm:px-4 sm:py-2.5 font-mono text-[#15803D]">
                                {rule.toPath}
                              </td>
                              <td className="px-2.5 py-2 sm:px-4 sm:py-2.5 tabular-nums font-semibold">
                                {rule.statusCode}
                              </td>
                              <td className="px-2.5 py-2 sm:px-4 sm:py-2.5 text-right">
                                {editable && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRedirect(rule.id)}
                                    aria-label="Xóa quy tắc chuyển hướng"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                    </div>
                    <PaginationBar
                      page={redirectsPagination.page}
                      pageSize={redirectsPagination.pageSize}
                      totalItems={redirectsPagination.totalItems}
                      onPageChange={redirectsPagination.setPage}
                      unitLabel="quy tắc"
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )
      )}

      {/* MODAL CHỈNH SỬA SEO TRỰC QUAN KÈM XEM TRƯỚC GOOGLE */}
      {editingEntity && seoDraft && liveChecks && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-2 sm:p-4 backdrop-blur-[1px]"
          onClick={() => {
            setEditingEntity(null);
            setSeoDraft(null);
          }}
        >
          <form
            onSubmit={handleSaveEntitySeo}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl"
          >
            {/* Header Modal */}
            <div className="sticky top-0 z-10 flex items-center justify-between gap-2 sm:gap-3 border-b border-[#E2E8F0] bg-white px-4 py-3 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                      ENTITY_TYPE_LABELS[editingEntity.entityType].badgeClass
                    }`}
                  >
                    {ENTITY_TYPE_LABELS[editingEntity.entityType].label}
                  </span>
                  <h2 className="truncate text-sm sm:text-base font-bold text-[#0F172A]">
                    Chỉnh sửa SEO: {editingEntity.name}
                  </h2>
                </div>
                <div className="mt-0.5 truncate font-mono text-xs text-[#64748B]">
                  {editingEntity.urlPath}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingEntity(null);
                  setSeoDraft(null);
                }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Thân 2 cột: Form bên trái + Xem trước Google & Checklist bên phải */}
            <div className="grid grid-cols-1 gap-4 sm:gap-6 p-3.5 sm:p-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7 text-xs">
                {/* Tiêu đề Google */}
                <div>
                  <div className="flex items-center justify-between font-medium text-[#0F172A]">
                    <span>Tiêu đề hiển thị trên Google *</span>
                    <span
                      className={`tabular-nums ${
                        liveChecks.titleOk ? 'text-[#15803D]' : 'text-[#B45309]'
                      }`}
                    >
                      {seoDraft.seoTitle.trim().length}/65 ký tự (nên 30–65)
                    </span>
                  </div>
                  <input
                    required
                    disabled={!editable}
                    value={seoDraft.seoTitle}
                    onChange={(e) => setSeoDraft({ ...seoDraft, seoTitle: e.target.value })}
                    placeholder="VD: Máy khoan pin Makita 18V chính hãng, giá tốt | GPA Tools"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#CBD5E1] px-3 text-sm focus:border-[#DC2626] focus:outline-none"
                  />
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className={`h-full transition-all ${
                        liveChecks.titleOk ? 'bg-[#15803D]' : 'bg-[#D97706]'
                      }`}
                      style={{
                        width: `${Math.min(100, (seoDraft.seoTitle.trim().length / 65) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Mô tả Google */}
                <div>
                  <div className="flex items-center justify-between font-medium text-[#0F172A]">
                    <span>Mô tả ngắn trên Google *</span>
                    <span
                      className={`tabular-nums ${
                        liveChecks.descOk ? 'text-[#15803D]' : 'text-[#B45309]'
                      }`}
                    >
                      {seoDraft.metaDescription.trim().length}/165 ký tự (nên 110–165)
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    disabled={!editable}
                    value={seoDraft.metaDescription}
                    onChange={(e) =>
                      setSeoDraft({ ...seoDraft, metaDescription: e.target.value })
                    }
                    placeholder="Mô tả ngắn gọn điểm nổi bật, bảo hành và ưu đãi để khách muốn bấm vào xem..."
                    className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] p-3 text-sm leading-relaxed focus:border-[#DC2626] focus:outline-none"
                  />
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className={`h-full transition-all ${
                        liveChecks.descOk ? 'bg-[#15803D]' : 'bg-[#D97706]'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          (seoDraft.metaDescription.trim().length / 165) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Đường dẫn URL */}
                <div>
                  <div className="flex items-center justify-between font-medium text-[#0F172A]">
                    <span>Đường dẫn trang (URL thân thiện)</span>
                    {editable && (
                      <button
                        type="button"
                        onClick={() =>
                          setSeoDraft({ ...seoDraft, slug: toSlug(editingEntity.name) })
                        }
                        className="text-[11px] font-semibold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Tạo tự động từ tên
                      </button>
                    )}
                  </div>
                  <input
                    disabled={!editable}
                    value={seoDraft.slug}
                    onChange={(e) => setSeoDraft({ ...seoDraft, slug: e.target.value })}
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-xs"
                  />
                </div>

                {/* Từ khóa tìm kiếm */}
                <div>
                  <label className="block font-medium text-[#0F172A]">
                    Từ khóa chính khách hàng hay tìm
                  </label>
                  <div className="mt-1.5 flex flex-col min-[380px]:flex-row gap-2">
                    <input
                      disabled={!editable}
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddKeyword();
                        }
                      }}
                      placeholder="Nhập từ khóa rồi nhấn Thêm..."
                      className="h-9 w-full min-w-0 min-[380px]:flex-1 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!editable}
                      onClick={handleAddKeyword}
                      className="h-9 shrink-0 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 font-semibold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                    >
                      Thêm
                    </button>
                  </div>
                  {seoDraft.focusKeywords.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {seoDraft.focusKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                        >
                          <span>{kw}</span>
                          {editable && (
                            <button
                              type="button"
                              onClick={() =>
                                setSeoDraft({
                                  ...seoDraft,
                                  focusKeywords: seoDraft.focusKeywords.filter((k) => k !== kw),
                                })
                              }
                              className="text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mô tả ảnh Alt */}
                <label className="block font-medium text-[#0F172A]">
                  Mô tả hình ảnh (Alt Text cho Google Hình ảnh)
                  <input
                    disabled={!editable}
                    value={seoDraft.imageAlt}
                    onChange={(e) => setSeoDraft({ ...seoDraft, imageAlt: e.target.value })}
                    placeholder={`VD: Hình ảnh ${editingEntity.name} chính hãng tại GPA Tools`}
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#CBD5E1] px-3 text-xs"
                  />
                </label>

                {/* Tùy chọn nâng cao (thu gọn mặc định) */}
                <div className="border-t border-[#F1F5F9] pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedFields((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showAdvancedFields ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                    <span>Cài đặt nâng cao (Canonical, Robots, Open Graph)</span>
                  </button>

                  {showAdvancedFields && (
                    <div className="mt-3 space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block font-medium text-[#0F172A]">
                          Cho phép Google lập chỉ mục
                          <select
                            disabled={!editable}
                            value={seoDraft.metaRobots}
                            onChange={(e) =>
                              setSeoDraft({
                                ...seoDraft,
                                metaRobots: e.target.value as SeoFields['metaRobots'],
                              })
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5"
                          >
                            <option value="index,follow">Hiển thị trên Google (index, follow)</option>
                            <option value="noindex,follow">Ẩn khỏi Google (noindex)</option>
                            <option value="noindex,nofollow">Ẩn hoàn toàn (noindex, nofollow)</option>
                          </select>
                        </label>
                        <label className="block font-medium text-[#0F172A]">
                          URL chuẩn (Canonical)
                          <input
                            disabled={!editable}
                            value={seoDraft.canonicalUrl}
                            onChange={(e) =>
                              setSeoDraft({ ...seoDraft, canonicalUrl: e.target.value })
                            }
                            placeholder="Để trống nếu dùng mặc định"
                            className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3"
                          />
                        </label>
                      </div>
                      <label className="block font-medium text-[#0F172A]">
                        Tiêu đề khi chia sẻ Facebook / Zalo (OG Title)
                        <input
                          disabled={!editable}
                          value={seoDraft.ogTitle}
                          onChange={(e) => setSeoDraft({ ...seoDraft, ogTitle: e.target.value })}
                          placeholder="Mặc định lấy theo tiêu đề Google"
                          className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3"
                        />
                      </label>
                      <ImageInputField
                        label="Ảnh riêng khi chia sẻ Facebook / Zalo (OG Image)"
                        disabled={!editable}
                        value={seoDraft.ogImage}
                        onChange={(url) => setSeoDraft({ ...seoDraft, ogImage: url })}
                        onErrorToast={(msg) => onToast('error', msg)}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Cột phải: Xem trước kết quả tìm kiếm Google + Checklist 5 bước */}
              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A]">
                      Xem trước trên Google
                    </span>
                    <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setSerpMode('desktop')}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                          serpMode === 'desktop'
                            ? 'bg-[#0F172A] text-white'
                            : 'text-[#64748B]'
                        }`}
                      >
                        <Monitor className="h-3 w-3" />
                        <span>Máy tính</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSerpMode('mobile')}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                          serpMode === 'mobile'
                            ? 'bg-[#0F172A] text-white'
                            : 'text-[#64748B]'
                        }`}
                      >
                        <Smartphone className="h-3 w-3" />
                        <span>Điện thoại</span>
                      </button>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-1.5 ${
                      serpMode === 'mobile' ? 'max-w-[340px]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 text-[11px] text-[#475569]">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FEF2F2] text-[10px] font-bold text-[#DC2626]">
                        G
                      </span>
                      <span className="truncate">
                        {configDraft?.siteUrl || 'https://gpa-tools.vn'}
                        {editingEntity.urlPath}
                      </span>
                    </div>
                    <div className="text-base font-medium leading-snug text-[#1A0DAB]">
                      {seoDraft.seoTitle.trim() || editingEntity.name}
                    </div>
                    <p className="text-xs leading-relaxed text-[#4D5156]">
                      {seoDraft.metaDescription.trim() ||
                        'Chưa có mô tả ngắn. Hãy viết 1–2 câu rõ ràng giới thiệu sản phẩm để tăng lượt nhấp từ Google.'}
                    </p>
                  </div>
                </div>

                {/* Checklist đơn giản 5 mục */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A]">Kiểm tra nhanh SEO</span>
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        liveChecks.score >= 85 ? 'text-[#15803D]' : 'text-[#B45309]'
                      }`}
                    >
                      {liveChecks.score}/100 điểm
                    </span>
                  </div>

                  <ul className="space-y-2 text-xs">
                    {[
                      { ok: liveChecks.titleOk, label: 'Độ dài tiêu đề phù hợp (30–65 ký tự)' },
                      { ok: liveChecks.descOk, label: 'Độ dài mô tả Google phù hợp (110–165 ký tự)' },
                      { ok: liveChecks.slugOk, label: 'Đường dẫn URL sạch, không dấu' },
                      { ok: liveChecks.hasKeywords, label: 'Đã thêm ít nhất 1 từ khóa chính' },
                      { ok: liveChecks.hasImageAlt, label: 'Đã có mô tả hình ảnh (Alt text)' },
                    ].map((check, i) => (
                      <li key={i} className="flex items-center gap-2">
                        {check.ok ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
                        ) : (
                          <AlertCircle className="h-4 w-4 shrink-0 text-[#D97706]" />
                        )}
                        <span className={check.ok ? 'text-[#0F172A]' : 'text-[#64748B]'}>
                          {check.label}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => handleJumpToKeywords(editingEntity)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#DC2626]" />
                    <span>Gợi ý từ khóa cho trang này</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:px-6 sm:py-3.5">
              <button
                type="button"
                onClick={() => {
                  setEditingEntity(null);
                  setSeoDraft(null);
                }}
                className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                Đóng
              </button>
              {editable && (
                <button
                  type="submit"
                  disabled={savingEntity}
                  className="rounded-lg bg-[#DC2626] px-5 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                >
                  {savingEntity ? 'Đang lưu...' : 'Lưu thay đổi SEO'}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
