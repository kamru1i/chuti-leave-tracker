import { ChutiRecord } from '@/utils/offlineSync';

export type HolidayItem = string | { date: string; name: string };

export interface GlobalSettings {
  office_leave_h1: number;
  office_leave_h2: number;
  /** @deprecated Use office_leave_h1 + office_leave_h2 instead. Kept for backward compatibility. */
  office_leave_default?: number;
  eid_fitr_leave: number;
  eid_adha_leave: number;
  govt_holidays: HolidayItem[];
  settlement_active_year?: string | null;
  settlement_active_period?: 'H1' | 'H2' | 'Instant' | null;
  settlement_active_category?: 'Office Leave' | 'Govt Holiday' | 'Eid-ul-Fitr' | 'Eid-ul-Adha' | null;
}

export interface NotificationItem {
  id: string;
  chutiId?: string;
  record?: ChutiRecord;
  profileRecord?: Profile;
  type: string;
  timestamp: string;
  title: string;
  body: string;
  text?: string;
  holidayDate?: string;
  holidayName?: string;
}

export interface Profile {
  id: string;
  username: string;
  role: 'admin' | 'supervisor' | 'user';
  username_changes?: number;
  username_request_status?: 'none' | 'pending' | 'approved';
  full_name?: string | null;
  working_hours?: number;
  break_time?: number;
  is_setup_completed?: boolean;
  job_role?: string | null;
  requested_full_name?: string | null;
  requested_working_hours?: number | null;
  requested_break_time?: number | null;
  requested_job_role?: string | null;
  profile_change_status?: 'none' | 'pending' | 'approved' | 'rejected';
  default_sign_in?: string | null;
  default_sign_out?: string | null;
  requested_default_sign_in?: string | null;
  requested_default_sign_out?: string | null;
  needs_supervisor_approval?: boolean;
  allow_reserve?: boolean;
  allow_overtime?: boolean;
  has_edited_profile?: boolean;
  has_changed_password?: boolean;
  max_full_leaves?: number;
  max_short_leaves?: number;
  eligible_office_leave?: boolean;
  eligible_govt_holiday?: boolean;
  converted_short_leaves_days?: number;
  converted_short_leaves_hours?: number;
  global_settings?: GlobalSettings | string | null;
  supervisor_ids?: string[] | null;
  password_reset_status?: 'none' | 'pending' | 'approved' | 'rejected';
  created_at?: string;
}

export interface ChutiRecordWithProfile extends ChutiRecord {
  id: string;
  profiles?: {
    username: string;
  } | null;
}

export interface BulkRepresentative extends ChutiRecordWithProfile {
  is_bulk?: boolean;
  all_bulk_dates?: string[];
  all_bulk_ids?: string[];
  all_bulk_records?: ChutiRecordWithProfile[];
  formatted_bulk_dates?: string;
}

export interface GovtHolidayResponse {
  id: string;
  user_id: string;
  holiday_date: string;
  holiday_name: string;
  response: 'paid' | 'reserve';
  created_at?: string;
  updated_by_admin?: boolean;
  profiles?: {
    full_name: string | null;
    username: string;
  } | null;
}

export type LeaveCategory = 'Govt Holiday' | 'Eid-ul-Fitr' | 'Eid-ul-Adha' | 'Office Leave';
export type SettlementPeriod = 'H1' | 'H2' | 'Instant';
export type SettlementActionType = 'carry_forward' | 'payment' | 'adjust_leave' | 'split';
export type SettlementStatus = 'initiated' | 'responded' | 'processed';

export interface LeaveSettlement {
  id: string;
  user_id: string;
  year: string;
  period: SettlementPeriod;
  leave_category: LeaveCategory;
  remaining_days: number;
  action_type: SettlementActionType;
  status: SettlementStatus;
  processed_by?: string | null;
  processed_at?: string | null;
  action_by?: string | null;
  created_at?: string;
  carry_forward_days?: number;
  payment_days?: number;
  adjust_leave_days?: number;
  profiles?: {
    full_name: string | null;
    username: string;
  } | null;
}

export type LeaveSettlementDraft = Omit<LeaveSettlement, 'id'> & { id?: string };

export interface SettlementUpsertInput {
  id?: string;
  user_id: string;
  year: string;
  period: SettlementPeriod;
  leave_category: LeaveCategory;
  remaining_days: number;
  action_type?: SettlementActionType;
  status?: SettlementStatus;
  processed_by?: string | null;
  action_by?: string | null;
  carry_forward_days?: number;
  payment_days?: number;
  adjust_leave_days?: number;
}
