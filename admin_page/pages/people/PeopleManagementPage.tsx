/**
 * @file admin_page/pages/people/PeopleManagementPage.tsx
 * @description Nhóm 7: Khách hàng & Nhân sự — Gộp Tab Khách hàng và Tab Nhân sự (Phân quyền & Nhật ký thao tác).
 */

import React, { useEffect, useMemo, useState } from 'react';
import { History, ShieldCheck, Users } from 'lucide-react';
import { AdminPageHeader } from '../../components/common/AdminUi';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { ActivityLogsPage } from '../activity-logs/ActivityLogsPage';
import { CustomersPage } from '../customers/CustomersPage';
import { EmployeesRbacPage } from '../employees/EmployeesRbacPage';

export type PeopleHubTab = 'customers' | 'employees' | 'activity_logs';

interface PeopleManagementPageProps {
  onToast: (type: 'success' | 'error', message: string) => void;
  initialTab?: PeopleHubTab;
}

export const PeopleManagementPage: React.FC<PeopleManagementPageProps> = ({
  onToast,
  initialTab = 'customers',
}) => {
  const { canView } = useAdminAuth();

  const availableTabs = useMemo(() => {
    const list: { id: 'customers' | 'staff'; label: string; icon: React.ReactNode }[] = [];
    if (canView('customers')) {
      list.push({
        id: 'customers',
        label: 'Tab A · Khách hàng',
        icon: <Users className="h-3.5 w-3.5" />,
      });
    }
    if (canView('employees') || canView('activity_logs')) {
      list.push({
        id: 'staff',
        label: 'Tab B · Nhân sự & Nhật ký',
        icon: <ShieldCheck className="h-3.5 w-3.5" />,
      });
    }
    return list;
  }, [canView]);

  const [activeTab, setActiveTab] = useState<'customers' | 'staff'>(() => {
    if ((initialTab === 'employees' || initialTab === 'activity_logs') && (canView('employees') || canView('activity_logs'))) {
      return 'staff';
    }
    return availableTabs[0]?.id ?? 'customers';
  });

  const [staffSubTab, setStaffSubTab] = useState<'employees' | 'activity_logs'>(() =>
    initialTab === 'activity_logs' && canView('activity_logs')
      ? 'activity_logs'
      : canView('employees')
        ? 'employees'
        : 'activity_logs'
  );

  useEffect(() => {
    if (initialTab === 'customers' && canView('customers')) {
      setActiveTab('customers');
    } else if (initialTab === 'employees' && canView('employees')) {
      setActiveTab('staff');
      setStaffSubTab('employees');
    } else if (initialTab === 'activity_logs' && canView('activity_logs')) {
      setActiveTab('staff');
      setStaffSubTab('activity_logs');
    }
  }, [initialTab, canView]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <AdminPageHeader
        title="Khách hàng & Nhân sự"
        subtitle="Quản lý tập trung hồ sơ khách hàng, tài khoản nhân viên, phân quyền RBAC và nhật ký thao tác."
      />

      {availableTabs.length > 1 && (
        <div className="flex w-full sm:inline-flex sm:w-auto overflow-x-auto no-scrollbar items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white p-1">
          {availableTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      )}

      {activeTab === 'customers' && canView('customers') && (
        <CustomersPage embedded onToast={onToast} />
      )}

      {activeTab === 'staff' && (
        <div className="space-y-4">
          {canView('employees') && canView('activity_logs') && (
            <div className="flex w-fit items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1 text-xs">
              <button
                type="button"
                onClick={() => setStaffSubTab('employees')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
                  staffSubTab === 'employees'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Tài khoản & Phân quyền</span>
              </button>
              <button
                type="button"
                onClick={() => setStaffSubTab('activity_logs')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
                  staffSubTab === 'activity_logs'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span>Nhật ký thao tác & Sao lưu</span>
              </button>
            </div>
          )}

          {staffSubTab === 'employees' && canView('employees') ? (
            <EmployeesRbacPage embedded onToast={onToast} />
          ) : (
            <ActivityLogsPage embedded onToast={onToast} />
          )}
        </div>
      )}
    </div>
  );
};
