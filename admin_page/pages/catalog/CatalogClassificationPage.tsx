/**
 * @file admin_page/pages/catalog/CatalogClassificationPage.tsx
 * @description Nhóm 3: Danh mục & Thương hiệu — Gộp Tab A (Danh mục nhiều cấp) và Tab B (Thương hiệu).
 */

import React, { useEffect, useState } from 'react';
import { FolderTree, Tag } from 'lucide-react';
import { AdminPageHeader } from '../../components/common/AdminUi';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { BrandsPage } from '../brands/BrandsPage';
import { CategoriesPage } from '../categories/CategoriesPage';

type CatalogTab = 'categories' | 'brands';

interface CatalogClassificationPageProps {
  onToast: (type: 'success' | 'error', message: string) => void;
  onNavigate?: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  initialTab?: CatalogTab;
  focusItemId?: string;
}

export const CatalogClassificationPage: React.FC<CatalogClassificationPageProps> = ({
  onToast,
  onNavigate,
  initialTab = 'categories',
  focusItemId,
}) => {
  const { canView } = useAdminAuth();
  const canCategories = canView('categories');
  const canBrands = canView('brands');

  const [activeTab, setActiveTab] = useState<CatalogTab>(
    initialTab === 'brands' && canBrands
      ? 'brands'
      : canCategories
      ? 'categories'
      : 'brands'
  );

  useEffect(() => {
    if (initialTab === 'brands' && canBrands) setActiveTab('brands');
    if (initialTab === 'categories' && canCategories) setActiveTab('categories');
  }, [initialTab, canBrands, canCategories]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <AdminPageHeader
        title="Danh mục & Thương hiệu"
        subtitle="Tổ chức cây danh mục không giới hạn cấp và quản lý trang thương hiệu (hiển thị thông tin hãng & lưới danh mục sản phẩm)."
      />

      <div className="flex w-full sm:inline-flex sm:w-auto items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white p-1">
        {canCategories && (
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'categories'
                ? 'bg-[#0F172A] text-white'
                : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
            }`}
          >
            <FolderTree className="h-3.5 w-3.5" />
            <span>Danh mục sản phẩm</span>
          </button>
        )}
        {canBrands && (
          <button
            type="button"
            onClick={() => setActiveTab('brands')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'brands'
                ? 'bg-[#0F172A] text-white'
                : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            <span>Thương hiệu</span>
          </button>
        )}
      </div>

      {activeTab === 'categories' && canCategories ? (
        <CategoriesPage
          embedded
          onToast={onToast}
          onNavigate={onNavigate}
          focusItemId={focusItemId}
        />
      ) : (
        <BrandsPage
          embedded
          onToast={onToast}
          onNavigate={onNavigate}
          focusItemId={focusItemId}
        />
      )}
    </div>
  );
};
