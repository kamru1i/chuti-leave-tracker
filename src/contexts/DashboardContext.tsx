import React, { createContext, useContext } from 'react';
import type { useDashboardData } from '@/hooks/useDashboardData';
import type { useDerivedState } from '@/hooks/useDerivedState';
import type { useChutiOperations } from '@/hooks/useChutiOperations';
import type { useAdjustmentOperations } from '@/hooks/useAdjustmentOperations';
import type { useAdminStaffOperations } from '@/hooks/useAdminStaffOperations';
import type { useExportOperations } from '@/hooks/useExportOperations';
import type { useModalHandlers } from '@/hooks/useModalHandlers';

export interface DashboardContextValue {
  dashboardData: ReturnType<typeof useDashboardData>;
  derivedState: ReturnType<typeof useDerivedState>;
  chutiOps: ReturnType<typeof useChutiOperations> & {
    showAdminAddLeaveModal: boolean;
    setShowAdminAddLeaveModal: React.Dispatch<React.SetStateAction<boolean>>;
  };
  adjustmentOps: ReturnType<typeof useAdjustmentOperations>;
  adminStaffOps: ReturnType<typeof useAdminStaffOperations>;
  exportOps: ReturnType<typeof useExportOperations>;
  modalHandlers: ReturnType<typeof useModalHandlers>;
  handleDismissNotifications: (type: 'user' | 'admin') => void;
}

export const DashboardContext = createContext<DashboardContextValue | null>(null);

export const DashboardProvider = ({
  children,
  value,
}: {
  children: React.ReactNode;
  value: DashboardContextValue;
}) => {
  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
};

export const useDashboardContext = (): DashboardContextValue => {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error('useDashboardContext must be used within a DashboardProvider');
  }
  return context;
};
