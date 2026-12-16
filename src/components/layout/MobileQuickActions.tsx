/**
 * @file src/components/layout/MobileQuickActions.tsx
 * @description Thanh điều hướng cố định ở cạnh dưới màn hình điện thoại.
 */

import React, { useState } from 'react';
import { Bell, CircleUserRound, Home, LayoutGrid } from 'lucide-react';

export type MobileTab = 'home' | 'categories' | 'notifications' | 'account';

interface MobileQuickActionsProps {
  currentUser?: { name: string; phone: string } | null;
  activeTab?: MobileTab;
  onGoHome: () => void;
  onNavigateToCategories: () => void;
  onOpenNotifications: () => void;
  onOpenAccount: () => void;
}

export const MobileQuickActions: React.FC<MobileQuickActionsProps> = ({
  currentUser,
  activeTab: controlledActiveTab,
  onGoHome,
  onNavigateToCategories,
  onOpenNotifications,
  onOpenAccount,
}) => {
  const [localActiveTab, setLocalActiveTab] = useState<MobileTab>('home');
  const activeTab = controlledActiveTab ?? localActiveTab;

  const tabs: {
    id: MobileTab;
    label: string;
    Icon: typeof Home;
    onClick: () => void;
  }[] = [
    { id: 'home', label: 'Trang chủ', Icon: Home, onClick: onGoHome },
    { id: 'categories', label: 'Danh mục', Icon: LayoutGrid, onClick: onNavigateToCategories },
    {
      id: 'notifications',
      label: 'Thông báo',
      Icon: Bell,
      onClick: onOpenNotifications,
    },
    {
      id: 'account',
      label: currentUser ? currentUser.name : 'Tài khoản',
      Icon: CircleUserRound,
      onClick: onOpenAccount,
    },
  ];

  return (
    <nav
      aria-label="Điều hướng trên điện thoại"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#E4E4E7] bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_rgba(10,10,10,0.08)] backdrop-blur-md md:hidden"
    >
      <div className="grid grid-cols-4 items-stretch">
        {tabs.map(({ id, label, Icon, onClick }) => {
          const selected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={selected ? 'page' : undefined}
              onClick={() => {
                setLocalActiveTab(id);
                onClick();
              }}
              className={`relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 transition-colors ${
                selected
                  ? 'text-[#DC2626]'
                  : 'text-[#71717A] hover:text-[#DC2626] active:bg-[#F4F4F5]'
              }`}
            >
              {selected && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-6 rounded-full bg-[#DC2626]"
                />
              )}
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
              <span className="max-w-full truncate text-[10px] font-semibold leading-none">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
