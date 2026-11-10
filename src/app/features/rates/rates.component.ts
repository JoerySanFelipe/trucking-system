import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RatesStore } from '../../core/application/stores/rates.store';
import { RouteRateRecord } from '../../core/models/rate.models';
import { RateType, RouteTag } from '../../core/models/tms.models';
import { FilterCardComponent } from '../../shared/ui-kit/filter-card/filter-card.component';
import { ToolbarComponent } from '../../shared/ui-kit/toolbar/toolbar.component';
import { EmptyStateComponent } from '../../shared/ui-kit/empty-state/empty-state.component';
import { ModalTeleportDirective } from '../../shared/directives/modal-teleport.directive';

@Component({
  selector: 'app-rates',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    FilterCardComponent,
    ToolbarComponent,
    EmptyStateComponent,
    ModalTeleportDirective
  ],
  template: `
    <div class="w-full space-y-6 animate-fade-in-up pb-16">

      <!-- ── PAGE HEADER ──────────────────────────────────────────────────────── -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-semibold text-slate-900 tracking-tight">Route &amp; Rates Matrix</h1>
          <p class="text-xs text-slate-500 font-medium mt-0.5">
            Centralized management for customer freight billing rates and standard driver trip compensation
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="openAddModal()"
            class="btn-primary text-xs h-9 px-4 inline-flex items-center gap-1.5 cursor-pointer rounded-xl font-semibold shadow-xs">
            <span class="material-symbols-outlined text-[18px]">add_road</span>
            <span>Add Master Route</span>
          </button>
        </div>
      </div>

      <!-- ── KPI METRICS CARDS ────────────────────────────────────────────────── -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <app-filter-card
          label="Total Routes"
          [value]="ratesStore.routes().length"
          icon="alt_route"
          theme="blue"
          [isActive]="selectedTagFilter() === 'ALL' && selectedStatusFilter() === 'ALL'"
          (selected)="resetFilters()">
        </app-filter-card>

        <app-filter-card
          label="Active Routes"
          [value]="ratesStore.activeRoutes().length"
          [total]="ratesStore.routes().length"
          icon="check_circle"
          theme="emerald"
          [isActive]="selectedStatusFilter() === 'ACTIVE'"
          (selected)="selectedStatusFilter.set('ACTIVE')">
        </app-filter-card>

        <app-filter-card
          label="Frontload Runs"
          [value]="frontloadCount()"
          icon="arrow_forward"
          theme="orange"
          [isActive]="selectedTagFilter() === 'FRONTLOAD'"
          (selected)="selectedTagFilter.set('FRONTLOAD')">
        </app-filter-card>

        <app-filter-card
          label="Backload Runs"
          [value]="backloadCount()"
          icon="keyboard_return"
          theme="violet"
          [isActive]="selectedTagFilter() === 'BACKLOAD'"
          (selected)="selectedTagFilter.set('BACKLOAD')">
        </app-filter-card>
      </div>

      <!-- ── TOOLBAR: SEARCH & FILTERS ────────────────────────────────────────── -->
      <app-toolbar
        [(searchQuery)]="searchQuery"
        searchPlaceholder="Search routes by origin, destination, or description...">
        
        <!-- Route Tag Filter -->
        <select
          [ngModel]="selectedTagFilter()"
          (ngModelChange)="selectedTagFilter.set($event)"
          class="form-input text-xs h-8.5 py-1 px-3 bg-white font-medium border-slate-200 cursor-pointer">
          <option value="ALL">All Route Types</option>
          <option value="FRONTLOAD">Frontload Only</option>
          <option value="BACKLOAD">Backload Only</option>
        </select>

        <!-- Status Filter -->
        <select
          [ngModel]="selectedStatusFilter()"
          (ngModelChange)="selectedStatusFilter.set($event)"
          class="form-input text-xs h-8.5 py-1 px-3 bg-white font-medium border-slate-200 cursor-pointer">
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>
      </app-toolbar>

      <!-- ── DATA TABLE: ROUTE & RATE MATRIX ─────────────────────────────────── -->
      <div class="card overflow-hidden shadow-xs border border-slate-200 bg-white rounded-2xl">
        <div class="overflow-x-auto">
          <table class="data-table w-full text-xs">
            <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th class="py-3 px-4 text-left">Route &amp; Tag</th>
                <th class="py-3 px-4 text-left">Origin &rarr; Destination</th>
                <th class="py-3 px-right text-right">Customer Freight Rate</th>
                <th class="py-3 px-right text-right">Driver Trip Pay</th>
                <th class="py-3 px-4 text-center">Status</th>
                <th class="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 font-medium">
              
              <!-- Real Data Rows -->
              <tr *ngFor="let route of filteredRoutes()" class="hover:bg-slate-50/80 transition-colors">
                
                <!-- Tag & Icon -->
                <td class="py-3 px-4 whitespace-nowrap">
                  <div class="flex items-center gap-2">
                    <span class="badge text-[10px] font-bold uppercase tracking-wider"
                          [ngClass]="route.routeTag === 'FRONTLOAD' ? 'badge-brand' : 'badge-neutral'">
                      {{ route.routeTag }}
                    </span>
                    <span *ngIf="route.rateType === 'PER_TON'" class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      PER TON
                    </span>
                    <span *ngIf="route.rateType === 'FLAT_RATE'" class="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                      FLAT RATE
                    </span>
                  </div>
                </td>

                <!-- Route Details -->
                <td class="py-3 px-4">
                  <div class="space-y-0.5">
                    <div class="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                      <span>{{ route.origin }}</span>
                      <span class="text-brand-500 font-mono">&rarr;</span>
                      <span>{{ route.destination }}</span>
                    </div>
                    <p *ngIf="route.description" class="text-[11px] text-slate-400 font-normal">
                      {{ route.description }}
                    </p>
                  </div>
                </td>

                <!-- Customer Freight Rate -->
                <td class="py-3 px-4 text-right whitespace-nowrap">
                  <div class="flex flex-col items-end">
                    <span class="font-mono font-bold text-brand-600 text-sm tabular-nums">
                      ₱{{ route.baseRate | number:'1.2-2' }}
                    </span>
                    <span class="text-[10px] text-slate-400 font-mono">
                      {{ route.rateType === 'PER_TON' ? 'per ton (min: 10T)' : 'standard flat rate' }}
                    </span>
                  </div>
                </td>

                <!-- Driver Standard Trip Salary -->
                <td class="py-3 px-4 text-right whitespace-nowrap">
                  <div class="flex flex-col items-end">
                    <span class="font-mono font-bold text-emerald-700 text-sm tabular-nums">
                      ₱{{ route.driverSalary | number:'1.2-2' }}
                    </span>
                    <span class="text-[10px] text-emerald-600 font-medium">
                      per completed haul
                    </span>
                  </div>
                </td>

                <!-- Status -->
                <td class="py-3 px-4 text-center whitespace-nowrap">
                  <button
                    type="button"
                    (click)="toggleRouteStatus(route)"
                    [title]="route.isActive ? 'Click to Deactivate' : 'Click to Activate'"
                    class="cursor-pointer transition-transform active:scale-95">
                    <span class="badge text-[10px] font-bold"
                          [ngClass]="route.isActive ? 'badge-success' : 'badge-neutral'">
                      {{ route.isActive ? 'ACTIVE' : 'INACTIVE' }}
                    </span>
                  </button>
                </td>

                <!-- Actions -->
                <td class="py-3 px-4 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1">
                    <button
                      (click)="openEditModal(route)"
                      title="Edit Route Rates"
                      class="btn-ghost btn-xs text-slate-500 hover:text-brand-600 p-1.5 cursor-pointer">
                      <span class="material-symbols-outlined text-[17px]">edit</span>
                    </button>
                    <button
                      (click)="confirmDeleteRoute(route)"
                      title="Delete Route"
                      class="btn-ghost btn-xs text-slate-500 hover:text-rose-600 p-1.5 cursor-pointer">
                      <span class="material-symbols-outlined text-[17px]">delete</span>
                    </button>
                  </div>
                </td>

              </tr>

              <!-- Empty State -->
              <tr *ngIf="filteredRoutes().length === 0">
                <td colspan="6" class="py-12 text-center">
                  <app-empty-state
                    title="No Routes Found"
                    description="No master routes match your active search or filter criteria."
                    actionLabel="Reset Filters"
                    (actionClicked)="resetFilters()">
                  </app-empty-state>
                </td>
              </tr>

            </tbody>
          </table>
        </div>
      </div>

      <!-- ── MODAL: ADD / EDIT ROUTE RATE RECORD ───────────────────────────────── -->
      <div *ngIf="isModalOpen()" appModalTeleport class="fixed inset-0 z-[120] overflow-y-auto" role="dialog" aria-modal="true">
        <div class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity" (click)="closeModal()"></div>
        
        <div class="flex min-h-full items-center justify-center p-4 text-center sm:p-6">
          <div (click)="$event.stopPropagation()" class="relative transform card max-w-lg w-full overflow-hidden shadow-2xl my-auto text-left animate-scale-in">
            
            <!-- Modal Header -->
            <div class="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 rounded-xl bg-brand-50 border border-brand-200 text-brand-600 flex items-center justify-center shadow-2xs">
                  <span class="material-symbols-outlined text-[20px]">{{ editingRouteId() ? 'edit_road' : 'add_road' }}</span>
                </div>
                <div>
                  <h3 class="font-bold text-sm text-slate-900">{{ editingRouteId() ? 'Edit Master Route' : 'Add New Master Route' }}</h3>
                  <p class="text-[11px] text-slate-500">Configure client freight tariff and driver trip salary</p>
                </div>
              </div>
              <button (click)="closeModal()" class="text-slate-400 hover:text-slate-600 font-bold text-base p-1 cursor-pointer">✕</button>
            </div>

            <!-- Modal Form Body -->
            <form class="p-6 space-y-4" (ngSubmit)="saveRoute()">
              
              <!-- Validation Alert Banner -->
              <div *ngIf="formError()" class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                <span class="material-symbols-outlined text-[18px]">error</span>
                <span>{{ formError() }}</span>
              </div>

              <!-- 1st Row: Origin & Destination -->
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="form-label text-slate-700">Origin / Loading Port <span class="text-rose-500 font-semibold">*</span></label>
                  <input
                    type="text"
                    [(ngModel)]="formOrigin"
                    name="formOrigin"
                    required
                    placeholder="e.g. Subic Port"
                    class="form-input text-xs"
                  />
                </div>
                <div>
                  <label class="form-label text-slate-700">Destination / Mill <span class="text-rose-500 font-semibold">*</span></label>
                  <input
                    type="text"
                    [(ngModel)]="formDestination"
                    name="formDestination"
                    required
                    placeholder="e.g. Cargill Pulilan Feeds Mill"
                    class="form-input text-xs"
                  />
                </div>
              </div>

              <!-- 2nd Row: Route Tag & Rate Type -->
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="form-label text-slate-700">Route Classification <span class="text-rose-500 font-semibold">*</span></label>
                  <select [(ngModel)]="formRouteTag" name="formRouteTag" class="form-input text-xs bg-white font-medium">
                    <option value="FRONTLOAD">FRONTLOAD (Primary Outbound)</option>
                    <option value="BACKLOAD">BACKLOAD (Return Inbound)</option>
                  </select>
                </div>
                <div>
                  <label class="form-label text-slate-700">Billing Rate Type <span class="text-rose-500 font-semibold">*</span></label>
                  <select [(ngModel)]="formRateType" name="formRateType" class="form-input text-xs bg-white font-medium">
                    <option value="PER_TON">PER_TON (Tonnage Multiplied)</option>
                    <option value="FLAT_RATE">FLAT_RATE (Fixed Lump Sum)</option>
                  </select>
                </div>
              </div>

              <!-- 3rd Row: Customer Freight Rate & Driver Trip Salary -->
              <div class="grid grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div>
                  <label class="form-label text-brand-900 font-bold">
                    Client Freight Rate <span class="text-rose-500">*</span>
                  </label>
                  <div class="relative">
                    <span class="absolute left-3 top-1/2 -translate-y-1/2 font-mono font-bold text-xs text-slate-400">₱</span>
                    <input
                      type="number"
                      [(ngModel)]="formBaseRate"
                      name="formBaseRate"
                      min="0"
                      step="50"
                      required
                      placeholder="e.g. 1100"
                      class="form-input text-xs pl-7 font-mono font-bold text-brand-700"
                    />
                  </div>
                  <span class="text-[10px] text-slate-500 font-medium mt-1 block">
                    {{ formRateType === 'PER_TON' ? 'Billed per ton to Cargill' : 'Total flat billing amount' }}
                  </span>
                </div>

                <div>
                  <label class="form-label text-emerald-900 font-bold">
                    Driver Trip Pay <span class="text-rose-500">*</span>
                  </label>
                  <div class="relative">
                    <span class="absolute left-3 top-1/2 -translate-y-1/2 font-mono font-bold text-xs text-slate-400">₱</span>
                    <input
                      type="number"
                      [(ngModel)]="formDriverSalary"
                      name="formDriverSalary"
                      min="0"
                      step="50"
                      required
                      placeholder="e.g. 2500"
                      class="form-input text-xs pl-7 font-mono font-bold text-emerald-700"
                    />
                  </div>
                  <span class="text-[10px] text-slate-500 font-medium mt-1 block">
                    Standard salary credit per trip
                  </span>
                </div>
              </div>

              <!-- 4th Row: Description / Route Notes -->
              <div>
                <label class="form-label text-slate-700">Description &amp; Route Notes (Optional)</label>
                <input
                  type="text"
                  [(ngModel)]="formDescription"
                  name="formDescription"
                  placeholder="e.g. Short-haul run via SCTEX / NLEX, 120km round-trip"
                  class="form-input text-xs"
                />
              </div>

              <!-- Active Status Switch -->
              <div class="flex items-center justify-between pt-2">
                <span class="text-xs text-slate-700 font-semibold">Active Operational Status</span>
                <label class="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" [(ngModel)]="formIsActive" name="formIsActive" class="sr-only peer">
                  <div class="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                  <span class="ml-2 text-xs font-semibold text-slate-700">{{ formIsActive ? 'Active' : 'Inactive' }}</span>
                </label>
              </div>

              <!-- Footer Actions -->
              <div class="p-4 bg-slate-50 border-t border-slate-100 -mx-6 -mb-6 mt-4 flex items-center justify-end gap-2.5">
                <button (click)="closeModal()" type="button" class="btn-secondary text-xs px-4 py-2 cursor-pointer font-semibold rounded-xl">
                  Cancel
                </button>
                <button
                  type="submit"
                  [disabled]="isSaving() || !formOrigin.trim() || !formDestination.trim()"
                  class="btn-primary text-xs px-5 py-2 cursor-pointer bg-brand-600 hover:bg-brand-700 border-brand-600 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors flex items-center gap-1.5 shadow-2xs">
                  <span *ngIf="isSaving()" class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  <span *ngIf="!isSaving()" class="material-symbols-outlined text-[16px]">save</span>
                  <span>{{ isSaving() ? 'Saving Route...' : (editingRouteId() ? 'Update Route' : 'Save Route') }}</span>
                </button>
              </div>

            </form>

          </div>
        </div>
      </div>

    </div>
  `
})
export class RatesComponent {
  ratesStore = inject(RatesStore);

  searchQuery = signal<string>('');
  selectedTagFilter = signal<string>('ALL');
  selectedStatusFilter = signal<string>('ALL');

  // Modal State
  isModalOpen = signal<boolean>(false);
  editingRouteId = signal<string | null>(null);
  isSaving = signal<boolean>(false);
  formError = signal<string>('');

  formOrigin: string = '';
  formDestination: string = '';
  formRouteTag: RouteTag = 'FRONTLOAD';
  formRateType: RateType = 'PER_TON';
  formBaseRate: number | null = 1100;
  formDriverSalary: number | null = 2500;
  formDescription: string = '';
  formIsActive: boolean = true;

  // Computed Counts
  frontloadCount = computed(() =>
    this.ratesStore.routes().filter(r => r.routeTag === 'FRONTLOAD').length
  );

  backloadCount = computed(() =>
    this.ratesStore.routes().filter(r => r.routeTag === 'BACKLOAD').length
  );

  filteredRoutes = computed(() => {
    let list = this.ratesStore.routes();

    // 1. Tag Filter
    const tag = this.selectedTagFilter();
    if (tag !== 'ALL') {
      list = list.filter(r => r.routeTag === tag);
    }

    // 2. Status Filter
    const status = this.selectedStatusFilter();
    if (status === 'ACTIVE') {
      list = list.filter(r => r.isActive);
    } else if (status === 'INACTIVE') {
      list = list.filter(r => !r.isActive);
    }

    // 3. Search Filter
    const q = this.searchQuery().trim().toLowerCase();
    if (q) {
      list = list.filter(r =>
        r.origin.toLowerCase().includes(q) ||
        r.destination.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q))
      );
    }

    return list;
  });

  resetFilters() {
    this.selectedTagFilter.set('ALL');
    this.selectedStatusFilter.set('ALL');
    this.searchQuery.set('');
  }

  openAddModal() {
    this.editingRouteId.set(null);
    this.formError.set('');
    this.formOrigin = '';
    this.formDestination = '';
    this.formRouteTag = 'FRONTLOAD';
    this.formRateType = 'PER_TON';
    this.formBaseRate = 1100;
    this.formDriverSalary = 2500;
    this.formDescription = '';
    this.formIsActive = true;
    this.isModalOpen.set(true);
  }

  openEditModal(route: RouteRateRecord) {
    this.editingRouteId.set(route.id);
    this.formError.set('');
    this.formOrigin = route.origin;
    this.formDestination = route.destination;
    this.formRouteTag = route.routeTag;
    this.formRateType = route.rateType;
    this.formBaseRate = route.baseRate;
    this.formDriverSalary = route.driverSalary;
    this.formDescription = route.description || '';
    this.formIsActive = route.isActive;
    this.isModalOpen.set(true);
  }

  closeModal() {
    this.isModalOpen.set(false);
    this.editingRouteId.set(null);
    this.formError.set('');
  }

  async toggleRouteStatus(route: RouteRateRecord) {
    await this.ratesStore.updateRoute(route.id, {
      isActive: !route.isActive
    });
  }

  async confirmDeleteRoute(route: RouteRateRecord) {
    const confirmed = window.confirm(`Are you sure you want to delete the route "${route.origin} → ${route.destination}"?`);
    if (confirmed) {
      await this.ratesStore.deleteRoute(route.id);
    }
  }

  async saveRoute() {
    const orig = this.formOrigin.trim();
    const dest = this.formDestination.trim();
    if (!orig || !dest) {
      this.formError.set('Origin and Destination are strictly required.');
      return;
    }

    const baseRate = Number(this.formBaseRate);
    if (isNaN(baseRate) || baseRate < 0) {
      this.formError.set('Please provide a valid Customer Freight Rate (₱).');
      return;
    }

    const driverSalary = Number(this.formDriverSalary);
    if (isNaN(driverSalary) || driverSalary < 0) {
      this.formError.set('Please provide a valid Driver Trip Salary (₱).');
      return;
    }

    this.isSaving.set(true);
    this.formError.set('');

    try {
      const editingId = this.editingRouteId();
      if (editingId) {
        await this.ratesStore.updateRoute(editingId, {
          origin: orig,
          destination: dest,
          routeTag: this.formRouteTag,
          rateType: this.formRateType,
          baseRate,
          driverSalary,
          description: this.formDescription.trim(),
          isActive: this.formIsActive
        });
      } else {
        await this.ratesStore.addRoute({
          origin: orig,
          destination: dest,
          routeTag: this.formRouteTag,
          rateType: this.formRateType,
          baseRate,
          driverSalary,
          description: this.formDescription.trim(),
          isActive: this.formIsActive
        });
      }
      this.closeModal();
    } catch {
      this.formError.set('Failed to save route. Please try again.');
    } finally {
      this.isSaving.set(false);
    }
  }
}

