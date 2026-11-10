export interface AppModulePermission {
  id: string;              // e.g. "dashboard"
  label: string;           // e.g. "Executive Dashboard"
  path: string;            // Primary path, e.g. "/dashboard"
  category: 'OPERATIONS' | 'FINANCE' | 'MANAGEMENT' | 'SYSTEM';
  description: string;
}

export const APP_MODULE_PERMISSIONS: AppModulePermission[] = [
  // Operations
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard', category: 'OPERATIONS', description: 'Executive KPIs, active fleet counts, and quick dispatch' },
  { id: 'pre-dispatch', label: 'Pre-Dispatch', path: '/pre-dispatch', category: 'OPERATIONS', description: 'Create bookings, assign assets, and dispatch trucks' },
  { id: 'ongoing-trips', label: 'Ongoing Trips', path: '/ongoing-trips', category: 'OPERATIONS', description: 'Track in-transit trucks and pending liquidations' },
  { id: 'completed-trips', label: 'Completed Trips', path: '/completed-trips', category: 'OPERATIONS', description: 'Archived trips, cash on hand balances, and net income' },
  { id: 'trip-overview', label: 'Trip Overview Hub', path: '/trip-overview', category: 'OPERATIONS', description: 'Trip details, cash ledgers, documents, and audit dossier' },
  
  // Finance
  { id: 'billing-queue', label: 'Billing Queue', path: '/billing-queue', category: 'FINANCE', description: 'Batch completed unbilled trips into billing runs' },
  { id: 'draft-billing', label: 'Draft Billings', path: '/draft-billing', category: 'FINANCE', description: 'Review, edit, and finalize draft Statements of Account' },
  { id: 'printed-billing', label: 'Printed Billings', path: '/printed-billing', category: 'FINANCE', description: 'Submitted statements and customer billing tracking' },
  { id: 'billings-kanban', label: 'Sales & Billings Kanban', path: '/billings', category: 'FINANCE', description: 'Cargill load tracking and billing pipeline board' },
  { id: 'reconciliation', label: 'Reconciliation Hub', path: '/reconciliation-workspace', category: 'FINANCE', description: 'Match Cargill billing statements against Porbido records' },
  { id: 'payroll', label: 'Crew Payroll', path: '/payroll', category: 'FINANCE', description: 'Crew earnings, cash advances (bale), and printable payslips' },

  // Management
  { id: 'fleet', label: 'Fleet Management', path: '/fleet', category: 'MANAGEMENT', description: 'Manage 10-wheeler trucks, crew rosters, and maintenance' },
  { id: 'rates', label: 'Route & Rates Matrix', path: '/rates', category: 'MANAGEMENT', description: 'Configure customer freight rates and driver trip salaries' },
  { id: 'reports', label: 'Reports & Analytics', path: '/reports', category: 'MANAGEMENT', description: 'Export business intelligence and financial summaries' },

  // System
  { id: 'audit', label: 'Audit Trail', path: '/audit', category: 'SYSTEM', description: 'Immutable system event logs and operational accountability' },
  { id: 'users', label: 'User Management', path: '/users', category: 'SYSTEM', description: 'Manage staff accounts, 4-digit PINs, and access permissions' },
];

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: 'OWNER' | 'DISPATCHER' | 'BILLING' | 'STAFF' | string;
  roleLabel: string;
  pin: string; // Strictly 4 numeric digits e.g. "1234"
  avatarColor?: string;
  allowedRoutes: string[]; // List of module IDs e.g. ['dashboard', 'pre-dispatch', ...]
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PinResetRequest {
  id: string;
  userId: string;
  userEmail: string;
  token: string;
  expiresAt: number; // Timestamp in milliseconds
  used: boolean;
  createdAt: string;
}

// Default Seed Accounts for Initial Launch & Fast Testing
export const DEFAULT_USERS: UserAccount[] = [
  {
    id: 'usr-owner-1',
    name: 'Joemar Porbido',
    email: 'joemar.porbido@gmail.com',
    role: 'OWNER',
    roleLabel: 'Owner / Administrator',
    pin: '1234',
    avatarColor: 'from-blue-900 to-blue-600',
    allowedRoutes: APP_MODULE_PERMISSIONS.map(m => m.id),
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'usr-disp-1',
    name: 'Rowel Ortiz',
    email: 'rowel.dispatch@gmail.com',
    role: 'DISPATCHER',
    roleLabel: 'Lead Dispatcher',
    pin: '2024',
    avatarColor: 'from-emerald-800 to-emerald-600',
    allowedRoutes: ['dashboard', 'pre-dispatch', 'ongoing-trips', 'completed-trips', 'trip-overview', 'fleet'],
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'usr-bill-1',
    name: 'Maria Santos',
    email: 'maria.billing@gmail.com',
    role: 'BILLING',
    roleLabel: 'Billing Specialist',
    pin: '5678',
    avatarColor: 'from-violet-800 to-violet-600',
    allowedRoutes: ['dashboard', 'completed-trips', 'trip-overview', 'billing-queue', 'draft-billing', 'printed-billing', 'billings-kanban', 'reconciliation', 'payroll'],
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
];

