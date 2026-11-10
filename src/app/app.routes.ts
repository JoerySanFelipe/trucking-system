import { Routes } from '@angular/router';
import { permissionGuard } from './core/guards/permission.guard';

// Force HMR Trigger: V2

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'login', loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent) },
  { path: 'reset-pin', loadComponent: () => import('./features/auth/reset-pin.component').then(m => m.ResetPinComponent) },
  
  { path: 'dashboard', canActivate: [permissionGuard], loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
  
  // Pre-Dispatch Routes
  { path: 'pre-dispatch', canActivate: [permissionGuard], loadComponent: () => import('./features/dispatch/dispatch.component').then(m => m.DispatchComponent) },
  { path: 'pre-dispatch/post-dispatch', canActivate: [permissionGuard], loadComponent: () => import('./features/dispatch/post-dispatch.component').then(m => m.PostDispatchComponent) },
  { path: 'pre-dispatch/crew-requests', canActivate: [permissionGuard], loadComponent: () => import('./features/dispatch/crew-requests.component').then(m => m.CrewRequestsComponent) },
  
  // Legacy Dispatch Redirects
  { path: 'dispatch', redirectTo: 'pre-dispatch', pathMatch: 'full' },
  { path: 'dispatch/post-dispatch', redirectTo: 'pre-dispatch/post-dispatch', pathMatch: 'full' },
  { path: 'dispatch/crew-requests', redirectTo: 'pre-dispatch/crew-requests', pathMatch: 'full' },
  { path: 'post-dispatch', redirectTo: 'pre-dispatch/post-dispatch', pathMatch: 'full' },
  
  // Ongoing Trips Routes
  { path: 'ongoing-trips', canActivate: [permissionGuard], loadComponent: () => import('./features/trips/trips.component').then(m => m.TripsComponent) },
  { path: 'trips', redirectTo: 'ongoing-trips', pathMatch: 'full' },
  
  // Trip Overview & Edit Routes
  { path: 'trip-overview/:id', canActivate: [permissionGuard], loadComponent: () => import('./features/trips/trip-details.component').then(m => m.TripDetailsComponent) },
  { path: 'trip-overview/:id/edit', canActivate: [permissionGuard], loadComponent: () => import('./features/trips/edit-trip.component').then(m => m.EditTripComponent) },
  { path: 'trips/:id', redirectTo: (route) => `/trip-overview/${route.params['id']}` },
  { path: 'trips/:id/edit', redirectTo: (route) => `/trip-overview/${route.params['id']}/edit` },
  
  { path: 'completed-trips', canActivate: [permissionGuard], loadComponent: () => import('./features/trips/completed-trips.component').then(m => m.CompletedTripsComponent) },
  { path: 'billings', canActivate: [permissionGuard], loadComponent: () => import('./features/sales/sales-kanban.component').then(m => m.SalesKanbanComponent) },
  { path: 'reconciliation', canActivate: [permissionGuard], loadComponent: () => import('./features/sales/reconciliation.component').then(m => m.ReconciliationComponent) },
  { path: 'fleet', canActivate: [permissionGuard], loadComponent: () => import('./features/fleet/fleet.component').then(m => m.FleetComponent) },
  { path: 'rates', canActivate: [permissionGuard], loadComponent: () => import('./features/rates/rates.component').then(m => m.RatesComponent) },
  { path: 'payroll', canActivate: [permissionGuard], loadComponent: () => import('./features/payroll/payroll.component').then(m => m.PayrollComponent) },
  { path: 'reports', canActivate: [permissionGuard], loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent) },
  { path: 'audit', canActivate: [permissionGuard], loadComponent: () => import('./features/audit/audit-log.component').then(m => m.AuditLogComponent) },
  { path: 'users', canActivate: [permissionGuard], loadComponent: () => import('./features/users/users.component').then(m => m.UsersComponent) },
  { path: 'billing-queue', canActivate: [permissionGuard], loadComponent: () => import('./features/billing/billing-queue.component').then(m => m.BillingQueueComponent) },
  { path: 'draft-billing', canActivate: [permissionGuard], loadComponent: () => import('./features/billing/draft-billing.component').then(m => m.DraftBillingComponent) },
  { path: 'draft-billing/:id', canActivate: [permissionGuard], loadComponent: () => import('./features/billing/draft-billing-detail.component').then(m => m.DraftBillingDetailComponent) },
  { path: 'printed-billing', canActivate: [permissionGuard], loadComponent: () => import('./features/billing/printed-billing.component').then(m => m.PrintedBillingComponent) },
  { path: 'printed-billing/:id', canActivate: [permissionGuard], loadComponent: () => import('./features/billing/printed-billing-detail.component').then(m => m.PrintedBillingDetailComponent) },
  { path: 'reconciliation-workspace', canActivate: [permissionGuard], loadComponent: () => import('./features/reconciliation/reconciliation-workspace.component').then(m => m.ReconciliationWorkspaceComponent) },
  { path: 'reconciliation-workspace/:id', canActivate: [permissionGuard], loadComponent: () => import('./features/reconciliation/reconciliation-session-detail.component').then(m => m.ReconciliationSessionDetailComponent) },
  { path: '**', redirectTo: 'dashboard' }
];

