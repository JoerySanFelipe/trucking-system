import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthStore } from '../../core/application/stores/auth.store';
import { UserAccount, APP_MODULE_PERMISSIONS, AppModulePermission } from '../../core/models/user.models';
import { ModalTeleportDirective } from '../../shared/directives/modal-teleport.directive';

interface ModuleCategoryGroup {
  name: string;
  category: 'OPERATIONS' | 'FINANCE' | 'MANAGEMENT' | 'SYSTEM';
  modules: AppModulePermission[];
}

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalTeleportDirective],
  template: `
    <div class="space-y-6 animate-fade-in pb-12">
      
      <!-- Top Action Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <h1 class="text-2xl font-bold text-slate-900 tracking-tight">User Management</h1>
            <span class="badge-neutral font-mono text-xs">RBAC & PIN Access</span>
          </div>
          <p class="text-sm text-slate-500 mt-0.5">
            Manage staff credentials, 4-digit security PINs, and granular page access permissions.
          </p>
        </div>

        <div class="flex items-center gap-2.5">
          <button
            (click)="openAddModal()"
            class="btn-primary flex items-center gap-2 px-4 py-2.5">
            <span class="material-symbols-outlined text-[18px]">person_add</span>
            <span>Add New User</span>
          </button>
        </div>
      </div>

      <!-- KPI Summary Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="card p-4 flex items-center gap-4">
          <div class="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
            <span class="material-symbols-outlined text-[24px]">group</span>
          </div>
          <div>
            <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Accounts</p>
            <p class="text-2xl font-bold text-slate-900 mt-0.5 font-mono">{{ totalUsersCount() }}</p>
          </div>
        </div>

        <div class="card p-4 flex items-center gap-4">
          <div class="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
            <span class="material-symbols-outlined text-[24px]">verified_user</span>
          </div>
          <div>
            <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Users</p>
            <p class="text-2xl font-bold text-emerald-600 mt-0.5 font-mono">{{ activeUsersCount() }}</p>
          </div>
        </div>

        <div class="card p-4 flex items-center gap-4">
          <div class="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
            <span class="material-symbols-outlined text-[24px]">local_shipping</span>
          </div>
          <div>
            <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Operations Staff</p>
            <p class="text-2xl font-bold text-slate-900 mt-0.5 font-mono">{{ opsCount() }}</p>
          </div>
        </div>

        <div class="card p-4 flex items-center gap-4">
          <div class="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600">
            <span class="material-symbols-outlined text-[24px]">receipt_long</span>
          </div>
          <div>
            <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Finance & Billing</p>
            <p class="text-2xl font-bold text-slate-900 mt-0.5 font-mono">{{ financeCount() }}</p>
          </div>
        </div>
      </div>

      <!-- Users Table Container -->
      <div class="card overflow-hidden">
        
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-slate-400 text-[20px]">badge</span>
            <h2 class="text-sm font-bold text-slate-800">Authorized System Accounts</h2>
            <span class="text-xs text-slate-400 font-mono">({{ users().length }} records)</span>
          </div>
          
          <div class="text-xs text-slate-400">
            Click <span class="font-semibold text-slate-600">Edit</span> to customize page permissions
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="data-table w-full text-left">
            <thead>
              <tr class="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th class="py-3 px-5">User</th>
                <th class="py-3 px-4">Role</th>
                <th class="py-3 px-4">PIN Code</th>
                <th class="py-3 px-4">Access Level</th>
                <th class="py-3 px-4">Status</th>
                <th class="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm">
              <tr *ngFor="let u of users()" class="hover:bg-slate-50/60 transition-colors">
                
                <!-- User Profile -->
                <td class="py-3.5 px-5">
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-xs shadow-sm bg-gradient-to-tr"
                         [ngClass]="u.avatarColor || 'from-slate-700 to-slate-900'">
                      {{ getInitials(u.name) }}
                    </div>
                    <div>
                      <div class="font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{{ u.name }}</span>
                        <span *ngIf="u.id === authStore.currentUser()?.id" class="badge-brand text-[10px] py-0 px-1">YOU</span>
                      </div>
                      <div class="text-xs text-slate-400 font-mono">{{ u.email }}</div>
                    </div>
                  </div>
                </td>

                <!-- Role -->
                <td class="py-3.5 px-4">
                  <span [ngClass]="getRoleBadgeClass(u.role)">
                    {{ u.roleLabel }}
                  </span>
                </td>

                <!-- PIN Code -->
                <td class="py-3.5 px-4 font-mono text-xs">
                  <span class="px-2 py-1 bg-slate-100 rounded text-slate-600 font-bold tracking-widest">
                    {{ showPins() ? u.pin : '••••' }}
                  </span>
                </td>

                <!-- Access Level -->
                <td class="py-3.5 px-4">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-slate-700">
                      {{ u.allowedRoutes.length }} of {{ totalModulesCount }} modules
                    </span>
                    <span *ngIf="u.allowedRoutes.length === totalModulesCount" class="badge-emerald text-[10px]">Full Access</span>
                  </div>
                  <div class="text-[11px] text-slate-400 truncate max-w-xs mt-0.5">
                    {{ getShortPermissionsSummary(u) }}
                  </div>
                </td>

                <!-- Status (One-Click Active/Disable Toggle) -->
                <td class="py-3.5 px-4">
                  <button
                    type="button"
                    (click)="toggleUserActive(u)"
                    class="cursor-pointer transition-all hover:opacity-80 active:scale-95"
                    [title]="u.isActive ? 'Click to deactivate account' : 'Click to reactivate account'">
                    <span *ngIf="u.isActive" class="badge-emerald flex items-center gap-1 w-max">
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      <span>Active</span>
                    </span>
                    <span *ngIf="!u.isActive" class="badge-neutral flex items-center gap-1 w-max text-slate-400">
                      <span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                      <span>Disabled</span>
                    </span>
                  </button>
                </td>

                <!-- Actions -->
                <td class="py-3.5 px-5 text-right">
                  <div class="flex items-center justify-end gap-1.5">
                    <button
                      (click)="openEditModal(u)"
                      class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-brand-600 hover:bg-brand-50 transition-colors flex items-center gap-1">
                      <span class="material-symbols-outlined text-[16px]">edit</span>
                      <span>Edit</span>
                    </button>

                    <button
                      *ngIf="u.id !== 'usr-owner-1' && u.id !== authStore.currentUser()?.id"
                      (click)="confirmDeleteUser(u)"
                      class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-1">
                      <span class="material-symbols-outlined text-[16px]">delete</span>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Table Footer Utility -->
        <div class="px-5 py-3 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <div class="flex items-center gap-2">
            <input
              type="checkbox"
              id="showPinToggle"
              [checked]="showPins()"
              (change)="toggleShowPins()"
              class="rounded border-slate-300 text-brand-600 focus:ring-brand-500">
            <label for="showPinToggle" class="cursor-pointer font-medium select-none">
              Reveal 4-digit PINs in table
            </label>
          </div>
          <div>
            Lockouts reset automatically after 30 seconds or via admin override.
          </div>
        </div>

      </div>

      <!-- ── Add / Edit User Modal ────────────────────────────── -->
      <div *ngIf="isModalOpen()" appModalTeleport class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
        
        <!-- Backdrop -->
        <div (click)="closeModal()" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"></div>

        <!-- Modal Dialog Surface -->
        <div class="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl my-8 overflow-hidden z-10 flex flex-col max-h-[90vh]">
          
          <!-- Header -->
          <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 flex-shrink-0">
            <div>
              <h3 class="text-base font-bold text-slate-900">
                {{ editingUserId() ? 'Edit Staff Account' : 'Create New Staff Account' }}
              </h3>
              <p class="text-xs text-slate-500 mt-0.5">
                Set credentials and select the exact modules this user is permitted to visit.
              </p>
            </div>
            <button
              (click)="closeModal()"
              class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors">
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <!-- Body Form Scrollable -->
          <div class="px-6 py-5 overflow-y-auto space-y-5 flex-1">
            
            <!-- Basic Details Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Full Name <span class="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  [(ngModel)]="formData.name"
                  placeholder="e.g. John Doe"
                  class="form-input w-full text-sm">
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Email Address <span class="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  [(ngModel)]="formData.email"
                  placeholder="e.g. user@porbidotrucking.com"
                  class="form-input w-full text-sm">
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Role Preset
                </label>
                <select
                  [(ngModel)]="formData.role"
                  (change)="onRoleChange(formData.role)"
                  class="form-input w-full text-sm">
                  <option value="OWNER">Owner / Admin</option>
                  <option value="DISPATCHER">Dispatcher</option>
                  <option value="BILLING">Billing Specialist</option>
                  <option value="STAFF">Custom Staff</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Role Display Title
                </label>
                <input
                  type="text"
                  [(ngModel)]="formData.roleLabel"
                  placeholder="e.g. Senior Dispatcher"
                  class="form-input w-full text-sm">
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>4-Digit PIN <span class="text-rose-500">*</span></span>
                  <button
                    type="button"
                    (click)="generateUniquePin()"
                    class="text-[10px] font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer">
                    Auto-Generate
                  </button>
                </label>
                <input
                  type="text"
                  maxlength="4"
                  [(ngModel)]="formData.pin"
                  placeholder="4 digits"
                  [class.border-rose-400]="duplicatePinOwner()"
                  [class.bg-rose-50]="duplicatePinOwner()"
                  class="form-input w-full text-sm font-mono tracking-widest text-center">
                <p *ngIf="duplicatePinOwner()" class="text-[10px] text-rose-600 font-semibold mt-1 flex items-center gap-1">
                  <span class="material-symbols-outlined text-[13px]">error</span>
                  <span>Already assigned to {{ duplicatePinOwner()?.name }}. Every PIN must be unique.</span>
                </p>
                <p *ngIf="!duplicatePinOwner()" class="text-[10px] text-slate-400 mt-1">
                  Unique 4-digit code used for direct sign-in.
                </p>
              </div>
            </div>

            <!-- Active Status Toggle -->
            <div class="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <p class="text-xs font-bold text-slate-800">Account Active</p>
                <p class="text-[11px] text-slate-500">Disabled users are blocked from signing in immediately.</p>
              </div>
              <input
                type="checkbox"
                [(ngModel)]="formData.isActive"
                class="w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 cursor-pointer">
            </div>

            <!-- Module Permission Matrix -->
            <div class="pt-2">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div>
                  <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Permitted Modules ({{ selectedRoutesCount() }} of {{ totalModulesCount }})
                  </h4>
                  <p class="text-[11px] text-slate-500">
                    Unchecked routes will trigger an Unauthorized Access prompt if visited or typed directly in the URL bar.
                  </p>
                </div>
                
                <!-- Quick Preset Buttons -->
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    (click)="selectAllModules()"
                    class="px-2 py-1 rounded text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors">
                    All
                  </button>
                  <button
                    type="button"
                    (click)="applyPreset('OPERATIONS')"
                    class="px-2 py-1 rounded text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors">
                    Operations
                  </button>
                  <button
                    type="button"
                    (click)="applyPreset('FINANCE')"
                    class="px-2 py-1 rounded text-[11px] font-semibold bg-purple-50 hover:bg-purple-100 text-purple-700 transition-colors">
                    Finance
                  </button>
                  <button
                    type="button"
                    (click)="clearAllModules()"
                    class="px-2 py-1 rounded text-[11px] font-semibold bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-colors">
                    Clear
                  </button>
                </div>
              </div>

              <!-- Permission Category Accordion / List -->
              <div class="space-y-4">
                <div *ngFor="let group of permissionGroups" class="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200/80">
                  <div class="flex items-center justify-between mb-2">
                    <div class="flex items-center gap-2">
                      <span class="w-2 h-2 rounded-full"
                            [ngClass]="{
                              'bg-blue-500': group.category === 'OPERATIONS',
                              'bg-purple-500': group.category === 'FINANCE',
                              'bg-amber-500': group.category === 'MANAGEMENT',
                              'bg-slate-600': group.category === 'SYSTEM'
                            }"></span>
                      <span class="text-xs font-bold text-slate-800">{{ group.name }}</span>
                    </div>
                    <span class="text-[10px] text-slate-400 font-mono">
                      {{ countCategorySelected(group) }} / {{ group.modules.length }}
                    </span>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                    <label
                      *ngFor="let mod of group.modules"
                      class="flex items-start gap-2.5 p-2 rounded-lg bg-white border border-slate-200/60 hover:border-brand-300 transition-all cursor-pointer select-none">
                      <input
                        type="checkbox"
                        [checked]="isModuleChecked(mod.id)"
                        (change)="toggleModule(mod.id)"
                        class="mt-0.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500">
                      <div class="min-w-0">
                        <p class="text-xs font-bold text-slate-800 leading-tight">{{ mod.label }}</p>
                        <p class="text-[10px] text-slate-400 leading-tight mt-0.5">{{ mod.description }}</p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

            </div>

            <!-- Form Validation Error -->
            <div *ngIf="formError()" class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <span class="material-symbols-outlined text-[18px]">error</span>
              <span>{{ formError() }}</span>
            </div>

          </div>

          <!-- Footer Actions -->
          <div class="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-3 bg-slate-50/50 flex-shrink-0">
            <button
              type="button"
              (click)="closeModal()"
              class="btn-secondary px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button
              type="button"
              (click)="saveUser()"
              [disabled]="isSaving() || duplicatePinOwner() !== null"
              class="btn-primary px-5 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50">
              <span *ngIf="isSaving()" class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
              <span>{{ editingUserId() ? 'Save Changes' : 'Create Account' }}</span>
            </button>
          </div>

        </div>
      </div>

      <!-- ── Delete User Confirmation Modal ────────────────────── -->
      <div *ngIf="userToDelete()" appModalTeleport class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div (click)="cancelDelete()" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"></div>
        <div class="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 text-center z-10 animate-fade-in">
          <div class="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mx-auto mb-3">
            <span class="material-symbols-outlined text-2xl">delete_forever</span>
          </div>
          <h3 class="text-base font-bold text-slate-900">Delete User Account?</h3>
          <p class="text-xs text-slate-500 mt-1 mb-5">
            Are you sure you want to delete <span class="font-bold text-slate-800">{{ userToDelete()?.name }}</span>? This will revoke all PIN access immediately.
          </p>
          <div class="flex items-center justify-center gap-2.5">
            <button (click)="cancelDelete()" class="btn-secondary px-4 py-2 text-xs font-semibold">Cancel</button>
            <button (click)="executeDelete()" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors">
              Yes, Delete
            </button>
          </div>
        </div>
      </div>

    </div>
  `
})
export class UsersComponent {
  authStore = inject(AuthStore);

  users = this.authStore.users;
  totalModulesCount = APP_MODULE_PERMISSIONS.length;

  showPins = signal<boolean>(false);
  isModalOpen = signal<boolean>(false);
  editingUserId = signal<string | null>(null);
  formError = signal<string>('');
  isSaving = signal<boolean>(false);
  userToDelete = signal<UserAccount | null>(null);

  formData: {
    name: string;
    email: string;
    role: string;
    roleLabel: string;
    pin: string;
    allowedRoutes: string[];
    isActive: boolean;
  } = {
    name: '',
    email: '',
    role: 'STAFF',
    roleLabel: 'Staff Member',
    pin: '',
    allowedRoutes: [],
    isActive: true
  };

  // KPI computations
  totalUsersCount = computed(() => this.users().length);
  activeUsersCount = computed(() => this.users().filter(u => u.isActive).length);
  opsCount = computed(() => this.users().filter(u => u.role === 'DISPATCHER').length);
  financeCount = computed(() => this.users().filter(u => u.role === 'BILLING').length);

  // Group permissions by category
  permissionGroups: ModuleCategoryGroup[] = [
    {
      name: 'Operations Modules',
      category: 'OPERATIONS',
      modules: APP_MODULE_PERMISSIONS.filter(m => m.category === 'OPERATIONS')
    },
    {
      name: 'Finance & Billing Modules',
      category: 'FINANCE',
      modules: APP_MODULE_PERMISSIONS.filter(m => m.category === 'FINANCE')
    },
    {
      name: 'Management Modules',
      category: 'MANAGEMENT',
      modules: APP_MODULE_PERMISSIONS.filter(m => m.category === 'MANAGEMENT')
    },
    {
      name: 'System Modules',
      category: 'SYSTEM',
      modules: APP_MODULE_PERMISSIONS.filter(m => m.category === 'SYSTEM')
    }
  ];

  selectedRoutesCount = computed(() => this.formData.allowedRoutes.length);

  duplicatePinOwner = computed<UserAccount | null>(() => {
    const pin = this.formData.pin?.trim();
    if (!pin || pin.length !== 4) return null;
    const editId = this.editingUserId();
    return this.users().find(u => u.pin === pin && u.id !== editId) || null;
  });

  generateUniquePin() {
    let candidate = '';
    const editId = this.editingUserId() || undefined;
    do {
      candidate = Math.floor(1000 + Math.random() * 9000).toString();
    } while (!this.authStore.isPinUnique(candidate, editId));
    this.formData.pin = candidate;
  }

  toggleShowPins() {
    this.showPins.update(v => !v);
  }

  getInitials(name: string): string {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  getRoleBadgeClass(role: string): string {
    switch (role) {
      case 'OWNER':
        return 'badge-brand';
      case 'DISPATCHER':
        return 'badge-emerald';
      case 'BILLING':
        return 'badge-purple';
      default:
        return 'badge-neutral';
    }
  }

  getShortPermissionsSummary(user: UserAccount): string {
    if (user.allowedRoutes.length === this.totalModulesCount) {
      return 'All modules authorized';
    }
    const sampleLabels = APP_MODULE_PERMISSIONS
      .filter(m => user.allowedRoutes.includes(m.id))
      .map(m => m.label)
      .slice(0, 3);
    const remaining = user.allowedRoutes.length - sampleLabels.length;
    return sampleLabels.join(', ') + (remaining > 0 ? ` +${remaining} more` : '');
  }

  openAddModal() {
    this.editingUserId.set(null);
    this.formData = {
      name: '',
      email: '',
      role: 'DISPATCHER',
      roleLabel: 'Dispatcher',
      pin: '',
      allowedRoutes: ['dashboard', 'pre-dispatch', 'ongoing-trips', 'completed-trips', 'trip-overview'],
      isActive: true
    };
    this.formError.set('');
    this.isModalOpen.set(true);
  }

  openEditModal(user: UserAccount) {
    this.editingUserId.set(user.id);
    this.formData = {
      name: user.name,
      email: user.email,
      role: user.role,
      roleLabel: user.roleLabel,
      pin: user.pin,
      allowedRoutes: [...user.allowedRoutes],
      isActive: user.isActive
    };
    this.formError.set('');
    this.isModalOpen.set(true);
  }

  closeModal() {
    this.isModalOpen.set(false);
  }

  async toggleUserActive(user: UserAccount) {
    if (user.role === 'OWNER' && user.isActive) {
      alert('Cannot deactivate the Primary Owner account to prevent permanent system lockout.');
      return;
    }
    const newStatus = !user.isActive;
    await this.authStore.updateUser(user.id, { isActive: newStatus });
  }

  onRoleChange(role: string) {
    if (role === 'OWNER') {
      this.formData.roleLabel = 'Owner / Administrator';
      this.selectAllModules();
    } else if (role === 'DISPATCHER') {
      this.formData.roleLabel = 'Operations Dispatcher';
      this.applyPreset('OPERATIONS');
    } else if (role === 'BILLING') {
      this.formData.roleLabel = 'Billing Specialist';
      this.applyPreset('FINANCE');
    } else {
      this.formData.roleLabel = 'Staff Specialist';
    }
  }

  isModuleChecked(id: string): boolean {
    return this.formData.allowedRoutes.includes(id);
  }

  toggleModule(id: string) {
    if (this.isModuleChecked(id)) {
      this.formData.allowedRoutes = this.formData.allowedRoutes.filter(r => r !== id);
    } else {
      this.formData.allowedRoutes.push(id);
    }
  }

  countCategorySelected(group: ModuleCategoryGroup): number {
    return group.modules.filter(m => this.isModuleChecked(m.id)).length;
  }

  selectAllModules() {
    this.formData.allowedRoutes = APP_MODULE_PERMISSIONS.map(m => m.id);
  }

  clearAllModules() {
    this.formData.allowedRoutes = [];
  }

  applyPreset(type: 'OPERATIONS' | 'FINANCE') {
    if (type === 'OPERATIONS') {
      this.formData.allowedRoutes = ['dashboard', 'pre-dispatch', 'ongoing-trips', 'completed-trips', 'trip-overview', 'fleet'];
    } else {
      this.formData.allowedRoutes = ['dashboard', 'completed-trips', 'trip-overview', 'billing-queue', 'draft-billing', 'printed-billing', 'billings-kanban', 'reconciliation', 'payroll'];
    }
  }

  async saveUser() {
    this.formError.set('');

    if (!this.formData.name.trim()) {
      this.formError.set('Full Name is required.');
      return;
    }

    if (!this.formData.email.trim() || !this.formData.email.includes('@')) {
      this.formError.set('A valid email address is required.');
      return;
    }

    if (!/^\d{4}$/.test(this.formData.pin)) {
      this.formError.set('Security PIN must be exactly 4 numeric digits.');
      return;
    }

    const dup = this.duplicatePinOwner();
    if (dup) {
      this.formError.set(`This 4-digit PIN is already assigned to ${dup.name}. Every user PIN must be strictly unique.`);
      return;
    }

    if (this.formData.allowedRoutes.length === 0) {
      this.formError.set('Please select at least one permitted module.');
      return;
    }

    this.isSaving.set(true);

    try {
      const editId = this.editingUserId();
      if (editId) {
        await this.authStore.updateUser(editId, {
          name: this.formData.name.trim(),
          email: this.formData.email.trim().toLowerCase(),
          role: this.formData.role,
          roleLabel: this.formData.roleLabel.trim(),
          pin: this.formData.pin,
          allowedRoutes: this.formData.allowedRoutes,
          isActive: this.formData.isActive
        });
      } else {
        await this.authStore.addUser({
          name: this.formData.name.trim(),
          email: this.formData.email.trim().toLowerCase(),
          role: this.formData.role,
          roleLabel: this.formData.roleLabel.trim(),
          pin: this.formData.pin,
          allowedRoutes: this.formData.allowedRoutes,
          isActive: this.formData.isActive
        });
      }
      this.closeModal();
    } catch {
      this.formError.set('Failed to save user account. Please check network connection.');
    } finally {
      this.isSaving.set(false);
    }
  }

  confirmDeleteUser(user: UserAccount) {
    this.userToDelete.set(user);
  }

  cancelDelete() {
    this.userToDelete.set(null);
  }

  async executeDelete() {
    const user = this.userToDelete();
    if (!user) return;

    try {
      await this.authStore.deleteUser(user.id);
      this.userToDelete.set(null);
    } catch {
      alert('Failed to delete user.');
    }
  }
}

