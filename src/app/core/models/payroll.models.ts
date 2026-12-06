import { CrewRole, CrewMember, CashAdvanceRecord, CrewSalaryRecord } from './fleet.models';
import { Trip } from './trip.models';

export type PayoutChannel = 'GCASH' | 'BANK_TRANSFER' | 'CASH';

export type PayrollPayoutStatus = 'PENDING' | 'PAID' | 'NO_EARNINGS';

export type CompensationType = 'PER_TRIP' | 'DAILY_RATE';

export interface TripPayItem {
  tripId: string;
  tripNumber?: number;
  tloNumber: number | string;
  deliveredDate: string;
  dispatchedDate: string;
  origin: string;
  destination: string;
  plateNumber: string;
  rate: number;
  payrollStatus?: 'UNPAID' | 'PAID';
  paidAt?: string | null;
}

export interface CrewPayrollSummary {
  crewId: string;
  crewName: string;
  role: CrewRole;
  phone?: string;
  compensationType: CompensationType;
  // Drivers:
  completedTripsCount: number;
  trips: TripPayItem[];
  paidTripsCount?: number;
  paidTrips?: TripPayItem[];
  // Helpers:
  dailyRate?: number;
  daysWorked?: number;
  payoutDayOfMonth?: number;
  payoutSchedule?: string;
  // Shared financial figures:
  grossTripPay: number; // For driver: sum of completed trip pay. For helper: dailyRate * daysWorked
  outstandingCA: number;
  approvedDeduction: number;
  netPayable: number;
  payoutStatus: PayrollPayoutStatus;
  lastPayoutDate?: string;
  lastPayoutChannel?: PayoutChannel;
  lastPayoutRef?: string;
}

export interface PayrollPayoutRecord {
  id: string;
  crewId: string;
  crewName: string;
  role: CrewRole;
  periodLabel: string;
  fromDate: string;
  toDate: string;
  tripsIncluded: { tripId: string; tloNumber: string | number; amount: number }[];
  grossPay: number;
  caDeduction: number;
  netPayable: number;
  payoutChannel: PayoutChannel;
  referenceNumber?: string;
  notes?: string;
  paidAt: string;
  paidBy?: string;
}

export type PayrollPeriodType = 'THIS_WEEK' | '1ST_HALF' | '2ND_HALF' | 'THIS_MONTH' | 'ALL_PENDING' | 'CUSTOM';

export interface PayrollPeriodConfig {
  type: PayrollPeriodType;
  label: string;
  fromDate: string;
  toDate: string;
}
