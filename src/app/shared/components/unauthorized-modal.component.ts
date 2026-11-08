import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthStore } from '../../core/application/stores/auth.store';
import { ModalTeleportDirective } from '../directives/modal-teleport.directive';
import { APP_MODULE_PERMISSIONS } from '../../core/models/user.models';

@Component({
  selector: 'app-unauthorized-modal',
  standalone: true,
  imports: [CommonModule, ModalTeleportDirective],
  template: `
    <!-- Teleported Global Security Modal -->
    <div *ngIf="authStore.showUnauthorizedModal()"
         appModalTeleport
         class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 animate-fade-in"
         (click)="onBackdropClick($event)">
      
      <div class="card w-full max-w-md bg-white shadow-2xl rounded-2xl border border-rose-200 p-6 relative animate-scale-in"
           (click)="$event.stopPropagation()">

        <!-- Shield Icon Header -->
        <div class="flex flex-col items-center text-center space-y-3">
          <div class="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shadow-2xs">
            <span class="material-symbols-outlined text-[32px]">gpp_maybe</span>
          </div>

          <div class="space-y-1">
            <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold font-mono tracking-wider uppercase">
              Security Notice
            </div>
            <h3 class="text-lg font-bold text-slate-900 tracking-tight">Unauthorized Access</h3>
            <p class="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
              You do not have permission to access <strong class="text-slate-800">{{ authStore.unauthorizedModuleName() }}</strong>
              <span *ngIf="authStore.unauthorizedAttemptedPath()" class="font-mono text-[11px] text-rose-600 block mt-0.5">({{ authStore.unauthorizedAttemptedPath() }})</span>
            </p>
          </div>
        </div>

        <!-- User Role & Allowed Modules Information Card -->
        <div class="mt-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div class="flex items-center justify-between">
            <span class="text-slate-500 font-medium">Logged in as:</span>
            <span class="font-bold text-slate-800">{{ authStore.currentUser()?.name || 'Guest' }}</span>
          </div>
          <div class="flex items-center justify-between border-t border-slate-200/60 pt-2">
            <span class="text-slate-500 font-medium">Assigned Role:</span>
            <span class="font-semibold px-2 py-0.5 rounded bg-blue-50 text-brand-600 border border-blue-200 text-[10px]">
              {{ authStore.currentUser()?.roleLabel || authStore.currentUser()?.role || 'Restricted User' }}
            </span>
          </div>

          <div class="border-t border-slate-200/60 pt-2 space-y-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block">Your Allowed Modules:</span>
            <div class="flex flex-wrap gap-1">
              <span *ngFor="let routeId of authStore.currentUser()?.allowedRoutes" 
                    class="px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200 text-[10px] font-medium font-mono">
                {{ getModuleLabel(routeId) }}
              </span>
              <span *ngIf="!authStore.currentUser()?.allowedRoutes?.length" class="text-slate-400 italic text-[11px]">
                No operational modules assigned.
              </span>
            </div>
          </div>
        </div>

        <p class="text-center text-[11px] text-slate-400 font-medium mt-4">
          Contact the System Administrator (Owner) to request access permissions.
        </p>

        <!-- Action Buttons -->
        <div class="flex items-center justify-end gap-2.5 mt-5 pt-4 border-t border-slate-100">
          <button
            type="button"
            (click)="onSwitchUser()"
            class="btn-secondary text-xs py-2 px-3.5 cursor-pointer">
            Switch Account
          </button>
          <button
            type="button"
            (click)="onReturnHome()"
            class="btn-primary text-xs py-2 px-4 shadow-brand cursor-pointer">
            Return to Allowed Page
          </button>
        </div>

      </div>
    </div>
  `
})
export class UnauthorizedModalComponent {
  authStore = inject(AuthStore);
  private router = inject(Router);

  getModuleLabel(id: string): string {
    const mod = APP_MODULE_PERMISSIONS.find(m => m.id === id);
    return mod?.label || id;
  }

  onBackdropClick(event: MouseEvent) {
    // Prevent accidental dismiss
  }

  onReturnHome() {
    this.authStore.closeUnauthorizedModal();
    const user = this.authStore.currentUser();
    const allowed = user?.allowedRoutes || [];
    if (allowed.includes('dashboard')) {
      this.router.navigate(['/dashboard']);
    } else if (allowed.length > 0) {
      const firstMod = APP_MODULE_PERMISSIONS.find(m => m.id === allowed[0]);
      this.router.navigate([firstMod?.path || '/dashboard']);
    } else {
      this.router.navigate(['/login']);
    }
  }

  onSwitchUser() {
    this.authStore.closeUnauthorizedModal();
    this.router.navigate(['/login']);
  }
}

