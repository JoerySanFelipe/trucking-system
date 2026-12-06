import { Component, signal, inject, computed, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { TmsService } from '../../core/services/tms.service';
import { AuthStore } from '../../core/application/stores/auth.store';
import { BillingStore } from '../../core/application/stores/billing.store';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <!-- Mobile Slide-Over Backdrop -->
    <div
      *ngIf="isMobileOpen()"
      (click)="closeMobileMenu()"
      class="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 md:hidden animate-fade-in">
    </div>

    <!-- Responsive Sidebar / Tablet Touch Rail -->
    <aside
      [class.translate-x-0]="isMobileOpen()"
      [class.-translate-x-full]="!isMobileOpen()"
      [ngClass]="isMobileViewport() ? 'w-64' : (isCollapsed() ? 'w-20' : 'w-56')"
      class="fixed top-0 left-0 bottom-0 bg-white border-r border-slate-200 z-50 md:z-40 flex flex-col
             transition-all duration-300 ease-in-out md:translate-x-0 overflow-hidden select-none"
      style="box-shadow: 2px 0 12px rgba(0,0,0,0.04); padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px);">

      <!-- ── Logo Brand Block ───────────────────────────────── -->
      <div class="flex-shrink-0 h-14 lg:h-16 border-b border-slate-100 flex items-center"
           [ngClass]="isRailMode() ? 'justify-center px-2' : 'justify-between px-3.5'">

        <!-- Logo -->
        <div class="flex items-center gap-3 min-w-0 overflow-hidden">
          <!-- P monogram -->
          <div class="flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-base tracking-tight shadow-brand"
               style="background: linear-gradient(135deg, #262B35 0%, #172E8A 55%, #3361FF 100%);">
            P
          </div>

          <!-- Brand text (shown when expanded or in mobile drawer) -->
          <div *ngIf="!isRailMode()" class="min-w-0 animate-fade-in">
            <div class="flex items-center gap-1.5">
              <span class="font-bold text-sm text-[#262B35] tracking-tight leading-none">PORBIDO</span>
              <span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand-50 text-brand-500 border border-brand-200 leading-none">TMS</span>
            </div>
            <p class="text-[10px] text-slate-400 font-medium leading-none mt-1">Trucking &amp; Hauling</p>
          </div>
        </div>

        <!-- Close button on mobile drawer -->
        <button
          *ngIf="!isRailMode()"
          (click)="closeMobileMenu()"
          type="button"
          aria-label="Close navigation menu"
          class="md:hidden text-slate-400 hover:text-slate-600 w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer">
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      <!-- ── Navigation ─────────────────────────────────────── -->
      <nav aria-label="Primary Navigation"
           class="flex-1 overflow-y-auto overflow-x-hidden py-2.5"
           [ngClass]="isRailMode() ? 'px-1.5 space-y-1' : 'px-2.5 space-y-0.5'">

        <!-- MAIN GROUP -->
        <p *ngIf="!isRailMode() && hasAnyMainPermission()" class="section-title animate-fade-in">Main</p>

        <!-- Dashboard -->
        <a *ngIf="authStore.hasPermission('dashboard')"
           routerLink="/dashboard"
           routerLinkActive="active"
           #rlaDash="routerLinkActive"
           [attr.aria-current]="rlaDash.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">dashboard</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Dashboard</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Home</span>
        </a>

        <!-- Pre-Dispatch -->
        <a *ngIf="authStore.hasPermission('pre-dispatch')"
           routerLink="/pre-dispatch"
           routerLinkActive="active"
           #rlaDisp="routerLinkActive"
           [attr.aria-current]="rlaDisp.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">local_shipping</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Pre-Dispatch</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Dispatch</span>
        </a>

        <!-- Ongoing Trips -->
        <a *ngIf="authStore.hasPermission('ongoing-trips')"
           routerLink="/ongoing-trips"
           routerLinkActive="active"
           #rlaTrips="routerLinkActive"
           [attr.aria-current]="rlaTrips.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">alt_route</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Ongoing Trips</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Ongoing</span>
        </a>

        <!-- Completed Trips -->
        <a *ngIf="authStore.hasPermission('completed-trips')"
           routerLink="/completed-trips"
           routerLinkActive="active"
           #rlaComp="routerLinkActive"
           [attr.aria-current]="rlaComp.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">task_alt</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Completed Trips</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Completed</span>
        </a>

        <!-- FINANCE GROUP -->
        <div *ngIf="!isRailMode() && hasAnyFinancePermission()" class="pt-1">
          <p class="section-title animate-fade-in">Finance</p>
        </div>
        <div *ngIf="isRailMode() && hasAnyFinancePermission()" class="my-1.5 border-t border-slate-100"></div>

        <!-- Billings (Active Receivables) -->
        <a *ngIf="hasBillingAccess()"
           routerLink="/billings"
           routerLinkActive="active"
           #rlaBill="routerLinkActive"
           [attr.aria-current]="rlaBill.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center relative">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">receipt_long</span>
            <span *ngIf="isRailMode() && billingStore.activeBatches().length > 0"
                  class="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-brand-600 ring-2 ring-white"></span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in flex-1">Billings</span>
          <span *ngIf="!isRailMode() && billingStore.activeBatches().length > 0" class="badge bg-blue-100 text-blue-800 text-[10px] font-bold px-1.5 py-0.5">
            {{ billingStore.activeBatches().length }}
          </span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Billings</span>
        </a>

        <!-- Paid Billings (Settled Archive) -->
        <a *ngIf="hasBillingAccess()"
           routerLink="/paid-billings"
           routerLinkActive="active"
           #rlaPaid="routerLinkActive"
           [attr.aria-current]="rlaPaid.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] text-emerald-600 group-[.active]:text-white transition-transform duration-150 group-hover:scale-105" aria-hidden="true">task_alt</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in flex-1">Paid Billings</span>
          <span *ngIf="!isRailMode() && billingStore.paidBatches().length > 0" class="badge bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.5">
            {{ billingStore.paidBatches().length }}
          </span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Paid SOA</span>
        </a>

        <!-- Reconciliation -->
        <a *ngIf="authStore.hasPermission('reconciliation')"
           routerLink="/reconciliation-workspace"
           routerLinkActive="active"
           #rlaRec="routerLinkActive"
           [attr.aria-current]="rlaRec.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">compare_arrows</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Reconciliation</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Reconcile</span>
        </a>

        <!-- Payroll -->
        <a *ngIf="authStore.hasPermission('payroll')"
           routerLink="/payroll"
           routerLinkActive="active"
           #rlaPay="routerLinkActive"
           [attr.aria-current]="rlaPay.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">payments</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Payroll</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Payroll</span>
        </a>

        <!-- MANAGEMENT GROUP -->
        <div *ngIf="!isRailMode() && hasAnyManagementPermission()" class="pt-1">
          <p class="section-title animate-fade-in">Management</p>
        </div>
        <div *ngIf="isRailMode() && hasAnyManagementPermission()" class="my-1.5 border-t border-slate-100"></div>

        <!-- Fleet -->
        <a *ngIf="authStore.hasPermission('fleet')"
           routerLink="/fleet"
           routerLinkActive="active"
           #rlaFleet="routerLinkActive"
           [attr.aria-current]="rlaFleet.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">garage</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Fleet</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Fleet</span>
        </a>

        <!-- Rates & Routes -->
        <a *ngIf="authStore.hasPermission('rates')"
           routerLink="/rates"
           routerLinkActive="active"
           #rlaRates="routerLinkActive"
           [attr.aria-current]="rlaRates.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">alt_route</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Rates &amp; Routes</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Rates</span>
        </a>

        <!-- Reports -->
        <a *ngIf="authStore.hasPermission('reports')"
           routerLink="/reports"
           routerLinkActive="active"
           #rlaRep="routerLinkActive"
           [attr.aria-current]="rlaRep.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">analytics</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Reports</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Reports</span>
        </a>

        <!-- SYSTEM GROUP -->
        <div *ngIf="!isRailMode() && hasAnySystemPermission()" class="pt-1">
          <p class="section-title animate-fade-in">System</p>
        </div>
        <div *ngIf="isRailMode() && hasAnySystemPermission()" class="my-1.5 border-t border-slate-100"></div>

        <!-- Audit -->
        <a *ngIf="authStore.hasPermission('audit')"
           routerLink="/audit"
           routerLinkActive="active"
           #rlaAud="routerLinkActive"
           [attr.aria-current]="rlaAud.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">shield</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Audit</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Audit</span>
        </a>

        <!-- User Management (Visible to Owner or permitted users) -->
        <a *ngIf="authStore.hasPermission('users') || authStore.isOwner()"
           routerLink="/users"
           routerLinkActive="active"
           #rlaUsr="routerLinkActive"
           [attr.aria-current]="rlaUsr.isActive ? 'page' : null"
           (click)="closeMobileMenu()"
           [ngClass]="isRailMode() ? 'flex-col justify-center py-2 px-1 gap-1 min-h-[48px] text-center' : 'flex-row items-center min-h-[40px]'"
           class="nav-item group relative">
          <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-105" aria-hidden="true">manage_accounts</span>
          </div>
          <span *ngIf="!isRailMode()" class="ml-2.5 text-sm font-medium truncate animate-fade-in">Users &amp; Security</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold leading-none truncate max-w-full">Users</span>
        </a>

      </nav>

      <!-- ── Bottom: Collapse Toggle + User Card ────────────── -->
      <div class="flex-shrink-0 border-t border-slate-100">

        <!-- User Card (shown when expanded or in mobile drawer) -->
        <div *ngIf="!isRailMode()" class="px-3 py-2.5 flex items-center gap-2.5 animate-fade-in">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-xs flex-shrink-0 shadow-sm"
               style="background: linear-gradient(135deg, #1E3A5F 0%, #2563EB 100%);">
            {{ userInitials() }}
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-xs font-bold text-slate-800 leading-tight truncate">
              {{ authStore.currentUser()?.name || 'Guest User' }}
            </p>
            <p class="text-[10px] text-slate-400 font-medium truncate">
              {{ authStore.currentUser()?.roleLabel || 'Operator' }}
            </p>
          </div>
          <div class="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" title="Online"></div>
        </div>

        <!-- Collapse / Expand Toggle Button (Touch-sized 44px height on Tablet & Desktop) -->
        <button
          (click)="toggleCollapse()"
          type="button"
          [attr.aria-label]="isCollapsed() ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'"
          class="hidden md:flex w-full min-h-[44px] items-center justify-center gap-1.5 px-2 py-2 text-slate-500 hover:text-brand-600 hover:bg-brand-50 transition-all text-xs font-semibold border-t border-slate-100 cursor-pointer">
          <span class="material-symbols-outlined text-[18px] transition-transform duration-300" [class.rotate-180]="isCollapsed()" aria-hidden="true">keyboard_double_arrow_left</span>
          <span *ngIf="!isRailMode()" class="animate-fade-in">Collapse</span>
          <span *ngIf="isRailMode()" class="text-[10px] font-semibold">Menu</span>
        </button>
      </div>

    </aside>
  `,
  styles: [`
    :host { display: contents; }
    .nav-item.active svg { stroke: currentColor; }
  `]
})
export class SidebarComponent {
  tmsService = inject(TmsService);
  authStore = inject(AuthStore);
  billingStore = inject(BillingStore);
  router = inject(Router);
  
  viewportWidth = signal<number>(typeof window !== 'undefined' ? window.innerWidth : 1280);
  isMobileOpen = signal<boolean>(false);
  // Auto-collapse into Touch Rail on Tablet (< 1280px), auto-expand on Desktop (>= 1280px)
  isCollapsed = signal<boolean>(typeof window !== 'undefined' ? window.innerWidth < 1280 : false);
  private manualCollapseOverride = false;

  isMobileViewport = computed(() => this.viewportWidth() < 768);
  isRailMode = computed(() => !this.isMobileViewport() && this.isCollapsed());

  @HostListener('window:resize')
  onWindowResize() {
    if (typeof window === 'undefined') return;
    const w = window.innerWidth;
    const prevW = this.viewportWidth();
    this.viewportWidth.set(w);

    if (w >= 768 && this.isMobileOpen()) {
      this.isMobileOpen.set(false);
    }

    // Reset manual override when crossing between mobile (<768) and tablet/desktop (>=768)
    if ((prevW < 768 && w >= 768) || (prevW >= 768 && w < 768)) {
      this.manualCollapseOverride = false;
    }

    if (!this.manualCollapseOverride) {
      this.isCollapsed.set(w < 1280);
    }
  }

  userInitials = computed(() => {
    const user = this.authStore.currentUser();
    if (!user || !user.name) return 'U';
    const parts = user.name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  });

  toggleMobileMenu() { this.isMobileOpen.update(v => !v); }
  closeMobileMenu()  { this.isMobileOpen.set(false); }
  
  toggleCollapse() { 
    this.manualCollapseOverride = true;
    this.isCollapsed.update(v => !v); 
  }

  hasBillingAccess(): boolean {
    return this.authStore.hasPermission('billings') ||
           this.authStore.hasPermission('paid-billings') ||
           this.authStore.hasPermission('printed-billing') ||
           this.authStore.isOwner();
  }

  hasAnyMainPermission(): boolean {
    return this.authStore.hasPermission('dashboard') ||
           this.authStore.hasPermission('pre-dispatch') ||
           this.authStore.hasPermission('ongoing-trips') ||
           this.authStore.hasPermission('completed-trips');
  }

  hasAnyFinancePermission(): boolean {
    return this.hasBillingAccess() ||
           this.authStore.hasPermission('reconciliation') ||
           this.authStore.hasPermission('payroll');
  }

  hasAnyManagementPermission(): boolean {
    return this.authStore.hasPermission('fleet') ||
           this.authStore.hasPermission('rates') ||
           this.authStore.hasPermission('reports');
  }

  hasAnySystemPermission(): boolean {
    return this.authStore.hasPermission('audit') ||
           this.authStore.hasPermission('users') ||
           this.authStore.isOwner();
  }
}
