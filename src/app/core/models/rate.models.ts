import { RateType, RouteTag } from './tms.models';

export interface RouteRateRecord {
  id: string;                  // e.g. "route-subic-pulilan"
  origin: string;              // e.g. "Subic Port"
  destination: string;         // e.g. "Cargill Pulilan Feeds Mill"
  rateType: RateType;          // "PER_TON" | "FLAT_RATE"
  baseRate: number;            // Customer Freight Rate (₱/Ton or ₱ Flat)
  driverSalary: number;        // Driver Standard Trip Salary (₱/Trip)
  routeTag: RouteTag;          // "FRONTLOAD" | "BACKLOAD"
  minTonnage?: number;         // e.g. 10
  maxTonnage?: number;         // e.g. 40
  description?: string;        // Optional notes / distance
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

