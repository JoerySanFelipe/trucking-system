import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FleetStore } from '../../core/application/stores/fleet.store';
import { DispatchStore } from '../../core/application/stores/dispatch.store';
import { RatesStore } from '../../core/application/stores/rates.store';
import { COHEntry, RateType, RouteTag } from '../../core/models/tms.models';
import { TmsService } from '../../core/services/tms.service';
import { ModalComponent } from '../../shared/ui-kit/modal/modal.component';
import { CurrencyFieldComponent } from '../../shared/ui-kit/currency-field/currency-field.component';
import { CarryoverBalance } from '../../shared/ui-kit/transactions-table/transactions-table.component';
import { ActionModalComponent, ActionModalStep } from '../../shared/ui-kit/action-modal/action-modal.component';

@Component({
  selector: 'app-dispatch',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    RouterLink,
    ModalComponent,
    CurrencyFieldComponent,
    ActionModalComponent
  ],
  template: `
    <div class="w-full space-y-6 animate-fade-in-up max-w-5xl mx-auto pb-12">
      <!-- ── Page Header ────────────────────────────────────────────── -->
      <div>
        <h1 class="text-2xl font-semibold text-slate-900 tracking-tight">Dispatch Operations Hub</h1>
        <p class="text-sm text-slate-500 mt-0.5 font-medium">Select a dispatch mode below to record trips or review requests.</p>
      </div>

      <!-- ── 3-Card Hub Grid ────────────────────────────────────────────── -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        <!-- CARD 1: PRE-DISPATCH -->
        <div class="card card-interactive p-6 flex flex-col justify-between">
          <div>
            <div class="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-brand-600 mb-4 border border-blue-100 shadow-2xs">
              <span class="material-symbols-outlined text-[28px]">local_shipping</span>
            </div>
            <h2 class="text-base font-semibold text-slate-900 mb-1.5">Pre-Dispatch</h2>
            <p class="text-xs text-slate-500 font-normal leading-relaxed mb-6">Quick pre-trip registration before truck departure from garage/port.</p>
          </div>
          <button 
            type="button"
            (click)="openPreDispatchModal()" 
            class="btn-primary btn-sm w-full gap-2 cursor-pointer inline-flex items-center justify-center">
            <span class="material-symbols-outlined text-[18px]">local_shipping</span>
            <span>Start Pre-Dispatch</span>
          </button>
        </div>

        <!-- CARD 2: POST-DISPATCH -->
        <div class="card card-interactive p-6 flex flex-col justify-between">
          <div>
            <div class="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 mb-4 border border-emerald-100 shadow-2xs">
              <span class="material-symbols-outlined text-[28px]">history_edu</span>
            </div>
            <h2 class="text-base font-semibold text-slate-900 mb-1.5">Post-Dispatch</h2>
            <p class="text-xs text-slate-500 font-normal leading-relaxed mb-6">Encode and reconcile finished or historical backlogged trips.</p>
          </div>
          <a 
            routerLink="/pre-dispatch/post-dispatch" 
            class="btn-secondary btn-sm w-full gap-2 text-center cursor-pointer inline-flex items-center justify-center">
            <span class="material-symbols-outlined text-[18px]">history_edu</span>
            <span>Encode Completed Trip</span>
          </a>
        </div>

        <!-- CARD 3: CREW FLOATING REQUESTS -->
        <div class="card card-interactive p-6 flex flex-col justify-between relative">
          <div>
            <div class="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600 mb-4 border border-amber-100 shadow-2xs">
              <span class="material-symbols-outlined text-[28px]">phone_android</span>
            </div>
            <div *ngIf="dispatchStore.pendingSubmissions().length > 0" class="absolute top-6 right-6">
              <span class="badge badge-warning text-[11px] font-semibold animate-pulse shadow-2xs">
                {{ dispatchStore.pendingSubmissions().length }} Pending
              </span>
            </div>
            <h2 class="text-base font-semibold text-slate-900 mb-1.5">Crew Floating Requests</h2>
            <p class="text-xs text-slate-500 font-normal leading-relaxed mb-6">Review and approve driver-initiated TLO requests from mobile.</p>
          </div>

          <a 
            routerLink="/pre-dispatch/crew-requests" 
            class="btn-secondary btn-sm w-full gap-2 text-center cursor-pointer inline-flex items-center justify-center">
            <span class="material-symbols-outlined text-[18px]">pending_actions</span>
            <span>Review Queue</span>
          </a>
        </div>

      </div>
    </div>

    <!-- ── PRE-DISPATCH MODAL (100% UNIFORM WITH DESIGN SYSTEM) ──────────────── -->
    <app-modal
      [isOpen]="showPreDispatchModal()"
      title="Pre-Dispatch Entry"
      [showCloseButton]="true"
      subtitle=""
      size="lg"
      (closed)="closePreDispatchModal()">
      
      <form (ngSubmit)="onSubmitPreDispatch()" #preDispatchForm="ngForm" id="preDispatchForm" class="space-y-4">
        
        <!-- ── 1ST BOX: TRIP & CREW ASSIGNMENT ────────────────────────────── -->
        <div class="card p-5 space-y-4 border border-slate-200">
          <div class="pb-2.5 border-b border-slate-100 flex items-center justify-between">
            <span class="badge badge-brand text-xs font-semibold gap-1.5 py-1 px-2.5">
              <span class="w-4 h-4 rounded-full bg-brand-600 text-white flex items-center justify-center text-[10px] font-bold font-mono">1</span>
              <span>Trip &amp; Crew Assignment</span>
            </span>
          </div>

          <div class="space-y-3.5">
            <!-- 1st Row: Date Input tapos may Today na Button -->
            <div>
              <label class="form-label">
                Dispatch Date <span class="text-rose-500">*</span>
              </label>
              <div class="flex items-center gap-2">
                <input 
                  type="date" 
                  name="dispatchDate"
                  [(ngModel)]="dispatchDate"
                  required
                  class="form-input text-xs font-semibold flex-1"
                />
                <button
                  type="button"
                  (click)="setToday()"
                  class="btn-secondary text-xs h-9 px-3.5 font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 rounded-xl hover:bg-slate-100 transition-colors"
                  title="Set date to today">
                  <span class="material-symbols-outlined text-[16px] text-brand-600">calendar_today</span>
                  <span>Today</span>
                </button>
              </div>
            </div>

            <!-- 2nd Row: Booking #, TLO #, Trip # -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
              <!-- Booking # -->
              <div>
                <label class="form-label">
                  Booking #
                </label>
                <input 
                  type="text" 
                  name="bookingNumber"
                  [(ngModel)]="bookingNumber"
                  class="form-input text-xs font-semibold"
                />
              </div>

              <!-- TLO # -->
              <div>
                <label class="form-label">
                  TLO #
                </label>
                <input 
                  type="text" 
                  inputmode="numeric"
                  name="tloNumber"
                  [(ngModel)]="tloNumber"
                  (input)="validateTLO()"
                  class="form-input text-xs font-mono font-bold"
                  [class.is-error]="!!tloError()"
                />
                <p *ngIf="tloError()" class="form-error-msg">
                  <span class="material-symbols-outlined text-[13px]">error</span>
                  <span>{{ tloError() }}</span>
                </p>
              </div>

              <!-- Trip # (Read-Only) -->
              <div>
                <label class="form-label">
                  Trip #
                </label>
                <input 
                  type="text" 
                  [value]="computedNextTripNumber()" 
                  readonly 
                  tabindex="-1"
                  class="form-input text-xs font-mono font-bold bg-slate-50 text-slate-700 cursor-not-allowed select-none"
                />
              </div>
            </div>

            <!-- 3rd Row: Truck, Driver, Helper -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
              <!-- Truck Selection -->
              <div>
                <label class="form-label">
                  Truck <span class="text-rose-500">*</span>
                </label>
                <select 
                  name="plateNumber"
                  [ngModel]="selectedPlate()"
                  (ngModelChange)="onAssetSelect($event)"
                  required
                  class="form-input text-xs font-semibold cursor-pointer">
                  <option value="" disabled selected>Select Available Truck</option>
                  <option *ngFor="let asset of availableFleetAssets()" [value]="asset.plateNumber">
                    {{ asset.plateNumber }} ({{ asset.tonsCapacity || 30 }}T) {{ asset.truckType ? '• ' + asset.truckType : '' }}
                  </option>
                </select>
              </div>

              <!-- Driver (Auto-Filled from Truck) -->
              <div>
                <label class="form-label">
                  Driver
                </label>
                <input 
                  type="text" 
                  [value]="computedAssignedDriver()" 
                  readonly 
                  tabindex="-1"
                  class="form-input text-xs font-semibold bg-slate-50 cursor-not-allowed select-none transition-all"
                  [ngClass]="computedAssignedDriver() === 'Unassigned' ? 'text-slate-400 font-normal' : 'text-slate-800 font-bold'"
                />
              </div>

              <!-- Helper (Auto-Filled from Truck) -->
              <div>
                <label class="form-label">
                  Helper
                </label>
                <input 
                  type="text" 
                  [value]="computedAssignedHelper()" 
                  readonly 
                  tabindex="-1"
                  class="form-input text-xs font-semibold bg-slate-50 cursor-not-allowed select-none transition-all"
                  [ngClass]="computedAssignedHelper() === 'Unassigned' ? 'text-slate-400 font-normal' : 'text-slate-800 font-bold'"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- ── 2ND BOX: ROUTE & HAULING TARIFF ────────────────────────────── -->
        <div class="card p-5 space-y-4 border border-slate-200">
          <div class="pb-2.5 border-b border-slate-100 flex items-center justify-between">
            <span class="badge badge-brand text-xs font-semibold gap-1.5 py-1 px-2.5">
              <span class="w-4 h-4 rounded-full bg-brand-600 text-white flex items-center justify-center text-[10px] font-bold font-mono">2</span>
              <span>Route &amp; Tariff</span>
            </span>
            <span *ngIf="routeTag()" class="badge text-[11px] font-semibold"
                  [ngClass]="routeTag() === 'FRONTLOAD' ? 'badge-brand' : 'badge-neutral'">
              {{ routeTag() === 'FRONTLOAD' ? '🔵 Frontload' : '🟣 Backload' }}
            </span>
          </div>

          <div class="space-y-3.5">
            <!-- Route Preset Dropdown -->
            <div>
              <label class="form-label">
                Select Route Preset <span class="text-rose-500">*</span>
              </label>
              <select 
                name="selectedRouteId"
                [ngModel]="selectedRouteId()"
                (ngModelChange)="onRouteChange($event)"
                required
                class="form-input text-xs font-semibold cursor-pointer">
                <option value="" disabled>-- Select Route from Matrix --</option>
                <option *ngFor="let r of ratesStore.activeRoutes()" [value]="r.id">
                  {{ r.origin }} → {{ r.destination }} 
                  ({{ r.rateType === 'PER_TON' ? '₱' + (r.baseRate | number:'1.2-2') + '/T' : '₱' + (r.baseRate | number:'1.2-2') + ' Flat' }})
                </option>
                <option value="CUSTOM">⚡ Custom Route...</option>
              </select>
            </div>

            <!-- Origin & Destination Inputs -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="form-label">
                  Origin (FROM) <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="text" 
                  name="origin"
                  [ngModel]="origin()"
                  (ngModelChange)="origin.set($event)"
                  [readonly]="selectedRouteId() !== 'CUSTOM'"
                  [class.bg-slate-50]="selectedRouteId() !== 'CUSTOM'"
                  required
                  placeholder="e.g. Subic Port"
                  class="form-input text-xs font-semibold"
                />
              </div>

              <div>
                <label class="form-label">
                  Destination (TO) <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="text" 
                  name="destination"
                  [ngModel]="destination()"
                  (ngModelChange)="destination.set($event)"
                  [readonly]="selectedRouteId() !== 'CUSTOM'"
                  [class.bg-slate-50]="selectedRouteId() !== 'CUSTOM'"
                  required
                  placeholder="e.g. Cargill Pulilan Feeds Mill"
                  class="form-input text-xs font-semibold"
                />
              </div>
            </div>

            <!-- Rate Scheme, Customer Tariff & Driver Standard Trip Pay -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <!-- Rate Scheme -->
              <div>
                <label class="form-label">Rate Scheme</label>
                <select 
                  name="rateType"
                  [ngModel]="rateType()"
                  (ngModelChange)="rateType.set($event)"
                  [disabled]="selectedRouteId() !== 'CUSTOM'"
                  [class.bg-slate-50]="selectedRouteId() !== 'CUSTOM'"
                  class="form-input text-xs font-semibold cursor-pointer">
                  <option value="PER_TON">Per-Ton (₱/T)</option>
                  <option value="FLAT_RATE">Flat Rate (Fixed ₱)</option>
                </select>
              </div>

              <!-- Customer Base Rate -->
              <div>
                <label class="form-label">
                  Customer Tariff ({{ rateType() === 'PER_TON' ? '₱/Ton' : 'Fixed ₱' }})
                </label>
                <div class="relative">
                  <span class="absolute left-3 top-2 font-bold text-slate-400 text-xs">₱</span>
                  <input 
                    type="number"
                    step="0.01"
                    name="baseRate"
                    [ngModel]="baseRate()"
                    (ngModelChange)="baseRate.set($event)"
                    [readonly]="selectedRouteId() !== 'CUSTOM'"
                    [class.bg-slate-50]="selectedRouteId() !== 'CUSTOM'"
                    class="form-input text-xs font-mono font-bold pl-6"
                  />
                </div>
              </div>

              <!-- Driver Trip Salary -->
              <div>
                <label class="form-label">Driver Trip Pay</label>
                <div class="relative">
                  <span class="absolute left-3 top-2 font-bold text-slate-400 text-xs">₱</span>
                  <input 
                    type="number"
                    step="0.01"
                    name="driverSalary"
                    [ngModel]="driverSalary()"
                    (ngModelChange)="driverSalary.set($event)"
                    [readonly]="selectedRouteId() !== 'CUSTOM'"
                    [class.bg-slate-50]="selectedRouteId() !== 'CUSTOM'"
                    class="form-input text-xs font-mono font-bold pl-6 text-emerald-700"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ── 3RD BOX: CASH & ALLOWANCE ───────────────────────────────────── -->
        <div class="card p-5 space-y-4 border border-slate-200">
          <div class="pb-2.5 border-b border-slate-100 flex items-center justify-between">
            <span class="badge badge-brand text-xs font-semibold gap-1.5 py-1 px-2.5">
              <span class="w-4 h-4 rounded-full bg-brand-600 text-white flex items-center justify-center text-[10px] font-bold font-mono">3</span>
              <span>Cash &amp; Allowance</span>
            </span>
          </div>

          <!-- 1st Row: Previous Carryover at Dispatch Allowance -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <!-- Card 1: Previous Carryover (Configurable / Toggleable) -->
            <div class="card p-4 bg-slate-50/70 border border-slate-200 flex flex-col justify-between">
              <div class="flex items-center justify-between">
                <span class="form-label !mb-0">Previous Carryover</span>
                <div class="flex items-center gap-1.5">
                  <span class="badge text-[10px]" [ngClass]="!applyCarryover() ? 'badge-neutral' : (driverCarryover()?.type === 'SHORTAGE' ? 'badge-danger' : (driverCarryover()?.type === 'OVERAGE' ? 'badge-success' : 'badge-neutral'))">
                    {{ !applyCarryover() ? 'Excluded' : (driverCarryover()?.type === 'SHORTAGE' ? 'Shortage' : (driverCarryover()?.type === 'OVERAGE' ? 'Surplus' : 'None')) }}
                  </span>
                  <button *ngIf="driverCarryover() || !applyCarryover()" 
                          type="button" 
                          (click)="toggleCarryover()"
                          [title]="applyCarryover() ? 'Exclude carryover from this trip' : 'Include carryover in this trip'"
                          class="text-[10px] font-semibold px-1.5 py-0.5 rounded border transition-colors cursor-pointer"
                          [ngClass]="applyCarryover() ? 'bg-slate-200 text-slate-700 hover:bg-rose-100 hover:text-rose-700 hover:border-rose-300' : 'bg-brand-50 text-brand-600 border-brand-200 hover:bg-brand-100'">
                    {{ applyCarryover() ? 'Exclude' : 'Apply' }}
                  </button>
                </div>
              </div>
              <div class="mt-2.5">
                <span class="font-mono font-bold text-xl tabular-nums block leading-none"
                      [ngClass]="!applyCarryover() ? 'text-slate-400' : (driverCarryover()?.type === 'SHORTAGE' ? 'text-rose-600' : 'text-slate-900')">
                  {{ !applyCarryover() ? '₱0.00' : ((driverCarryover()?.type === 'SHORTAGE' ? '-₱' : '₱') + ((driverCarryover()?.amount || 0) | number:'1.2-2')) }}
                </span>
                <span class="form-hint mt-1 block">
                  {{ !applyCarryover() ? 'Carryover excluded (Driver starting fresh)' : (driverCarryover()?.lastTripTloNumber ? 'From TLO #' + driverCarryover()?.lastTripTloNumber : 'No previous balance') }}
                </span>
              </div>
            </div>

            <!-- Card 2: Dispatch Allowance (Dynamic Currency Field) -->
            <div class="card p-4 bg-blue-50/30 border border-blue-200/80 flex flex-col justify-between">
              <div class="flex items-center justify-between">
                <label class="form-label !mb-0 text-blue-950">Dispatch Allowance</label>
                <span class="badge badge-brand text-[10px]">Cash Issued</span>
              </div>
              <div class="mt-2.5">
                <app-currency-field
                  [value]="startingAdvance()"
                  (valueChange)="startingAdvance.set($event)"
                  placeholder=""
                  inputClass="border-blue-200 focus:ring-blue-500/20 focus:border-blue-500 text-xs font-mono font-bold"
                />
              </div>
            </div>
          </div>
        </div>

      </form>

      <!-- Modal Footer -->
      <div footer class="flex items-center justify-between w-full">
        <!-- Cancel Button -->
        <button 
          type="button" 
          (click)="closePreDispatchModal()" 
          class="btn-secondary btn-sm cursor-pointer hover:!bg-rose-50 hover:!text-rose-600 hover:!border-rose-300 transition-colors">
          Cancel
        </button>

        <!-- Dispatch Button -->
        <button
          type="button"
          (click)="requestSubmitPreDispatch()"
          [disabled]="!selectedPlate() || !dispatchDate || computedAssignedDriver() === 'Unassigned' || !origin() || !destination() || !!tloError()"
          class="btn-primary btn-sm gap-2 cursor-pointer inline-flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed">
          <span class="material-symbols-outlined text-[18px]">local_shipping</span>
          <span>Dispatch</span>
        </button>
      </div>

    </app-modal>

    <!-- ── SAVE CONFIRMATION & ANIMATION MODAL ────────────────────────── -->
    <app-action-modal
      [isOpen]="showSaveConfirmModal()"
      [step]="saveStep()"
      actionType="save"
      itemType="Trip"
      [itemLabel]="confirmItemLabel()"
      (confirmed)="executeSavePreDispatch()"
      (cancelled)="cancelSaveConfirm()">
    </app-action-modal>
  `
})
export class DispatchComponent implements OnInit {
  fleetStore = inject(FleetStore);
  dispatchStore = inject(DispatchStore);
  ratesStore = inject(RatesStore);
  tmsService = inject(TmsService);
  router = inject(Router);

  showPreDispatchModal = signal<boolean>(false);
  showSaveConfirmModal = signal<boolean>(false);
  saveStep = signal<ActionModalStep>('CONFIRM');

  // Fleet Assets derived from FleetStore
  fleetAssets = this.fleetStore.trucks;
  availableFleetAssets = computed(() => this.fleetAssets().filter(t => t.status === 'Available'));

  // Pre-Dispatch Form Fields
  bookingNumber = '';
  tloNumber = '';
  dispatchDate = '';
  selectedPlate = signal<string>('');

  // Route & Tariff Form State
  selectedRouteId = signal<string>('route-subic-pulilan');
  client = signal<string>('Cargill Philippines, Inc.');
  origin = signal<string>('Subic Port');
  destination = signal<string>('Cargill Pulilan Feeds Mill');
  routeTag = signal<RouteTag>('FRONTLOAD');
  rateType = signal<RateType>('PER_TON');
  baseRate = signal<number>(1100);
  driverSalary = signal<number>(2500);
  
  // Starting Cash Advance signal
  startingAdvance = signal<number | null>(null);
  applyCarryover = signal<boolean>(true);

  tloError = signal<string>('');

  confirmItemLabel = computed(() => {
    const tlo = this.tloNumber.trim();
    if (tlo) return `TLO #${tlo}`;
    const plate = this.selectedPlate();
    if (plate) return `Truck ${plate}`;
    return '';
  });

  // Dynamic Read-Only Trip Number Computed from Selected Truck Asset
  computedNextTripNumber = computed<string>(() => {
    const plate = this.selectedPlate();
    if (!plate) return '—';
    const asset = this.fleetAssets().find(a => a.plateNumber === plate);
    if (!asset) return '—';
    const count = Number(asset.currentTripNumber ?? asset.tripNumber ?? 0) + 1;
    return count.toString();
  });

  // Dynamic Static/Read-Only Assigned Driver (Fetched from Truck Database Record)
  computedAssignedDriver = computed<string>(() => {
    const plate = this.selectedPlate();
    if (!plate) return 'Unassigned';
    const asset = this.fleetAssets().find(a => a.plateNumber === plate);
    const driverName = asset?.assignedCrew?.driver?.name?.trim();
    if (driverName && driverName !== 'None' && driverName !== 'Unassigned') {
      return driverName;
    }
    return 'Unassigned';
  });

  // Dynamic Static/Read-Only Assigned Helper (Fetched from Truck Database Record)
  computedAssignedHelper = computed<string>(() => {
    const plate = this.selectedPlate();
    if (!plate) return 'Unassigned';
    const asset = this.fleetAssets().find(a => a.plateNumber === plate);
    const helperName = asset?.assignedCrew?.helper?.name?.trim();
    if (helperName && helperName !== 'None' && helperName !== 'Unassigned') {
      return helperName;
    }
    return 'Unassigned';
  });

  toggleCarryover() {
    this.applyCarryover.update(v => !v);
  }

  // Dynamic Driver Carryover fetched from FleetStore by Driver Name
  driverCarryover = computed<CarryoverBalance | null>(() => {
    if (!this.applyCarryover()) return null;
    const driverName = this.computedAssignedDriver();
    if (!driverName || driverName === 'Unassigned') return null;
    return this.fleetStore.getDriverCOHBalance(driverName);
  });

  ngOnInit() {
    this.resetForm();
  }

  setToday() {
    this.dispatchDate = new Date().toISOString().split('T')[0];
  }

  openPreDispatchModal() {
    this.resetForm();
    this.showPreDispatchModal.set(true);
  }

  closePreDispatchModal() {
    this.showPreDispatchModal.set(false);
  }

  onAssetSelect(plate: string) {
    this.selectedPlate.set(plate);
  }

  validateTLO() {
    const trimmed = (this.tloNumber || '').trim();
    if (!trimmed) {
      this.tloError.set('');
      return;
    }
    if (!/^\d+$/.test(trimmed)) {
      this.tloError.set('TLO# must contain numeric digits only');
      return;
    }
    const exists = this.dispatchStore.dispatches().some(d => String(d.tloNumber) === trimmed);
    if (exists) {
      this.tloError.set(`TLO# ${trimmed} already exists in database!`);
      return;
    }
    this.tloError.set('');
  }

  onRouteChange(routeId: string) {
    this.selectedRouteId.set(routeId);
    if (!routeId || routeId === 'CUSTOM') {
      return;
    }
    const matched = this.ratesStore.activeRoutes().find(r => r.id === routeId);
    if (matched) {
      this.origin.set(matched.origin);
      this.destination.set(matched.destination);
      this.routeTag.set(matched.routeTag);
      this.rateType.set(matched.rateType);
      this.baseRate.set(matched.baseRate);
      this.driverSalary.set(matched.driverSalary);
    }
  }

  resetForm() {
    this.bookingNumber = '';
    this.tloNumber = '';
    this.dispatchDate = new Date().toISOString().split('T')[0];
    this.selectedPlate.set('');
    this.startingAdvance.set(null);
    this.applyCarryover.set(true);
    this.tloError.set('');

    const firstRoute = this.ratesStore.activeRoutes()[0];
    if (firstRoute) {
      this.selectedRouteId.set(firstRoute.id);
      this.origin.set(firstRoute.origin);
      this.destination.set(firstRoute.destination);
      this.routeTag.set(firstRoute.routeTag);
      this.rateType.set(firstRoute.rateType);
      this.baseRate.set(firstRoute.baseRate);
      this.driverSalary.set(firstRoute.driverSalary);
    } else {
      this.selectedRouteId.set('route-subic-pulilan');
      this.origin.set('Subic Port');
      this.destination.set('Cargill Pulilan Feeds Mill');
      this.routeTag.set('FRONTLOAD');
      this.rateType.set('PER_TON');
      this.baseRate.set(1100);
      this.driverSalary.set(2500);
    }
  }

  onSubmitPreDispatch(): void {
    this.requestSubmitPreDispatch();
  }

  requestSubmitPreDispatch(): void {
    this.validateTLO();
    const driverName = this.computedAssignedDriver();
    if (!this.selectedPlate() || !this.dispatchDate || driverName === 'Unassigned' || !this.origin() || !this.destination() || !!this.tloError()) {
      return;
    }
    this.saveStep.set('CONFIRM');
    this.showSaveConfirmModal.set(true);
  }

  cancelSaveConfirm(): void {
    if (this.saveStep() !== 'CONFIRM') return;
    this.showSaveConfirmModal.set(false);
  }

  async executeSavePreDispatch(): Promise<void> {
    this.saveStep.set('SAVING');

    try {
      const driverName = this.computedAssignedDriver();
      const helperName = this.computedAssignedHelper();
      const driverMember = this.fleetStore.getCrewByName(driverName);
      const helperMember = helperName !== 'Unassigned' ? this.fleetStore.getCrewByName(helperName) : null;
      const carryover = this.applyCarryover() ? this.driverCarryover() : null;

      const initialAdvance = Number(this.startingAdvance()) || 0;
      const cohEntries: COHEntry[] = [];
      if (initialAdvance > 0) {
        cohEntries.push({
          id: `coh-${Date.now()}-1`,
          tripId: '',
          category: 'DISPATCH_ADVANCE',
          amount: initialAdvance,
          type: 'CREDIT',
          description: 'Dispatch Allowance',
          timestamp: new Date(this.dispatchDate).toISOString(),
          proofStatus: 'APPROVED'
        });
      }

      const rawTripNum = this.computedNextTripNumber();
      const cleanTripNum = rawTripNum !== '—' 
        ? (Number(rawTripNum.replace(/\D/g, '')) || (this.dispatchStore.dispatches().length + 1)) 
        : (this.dispatchStore.dispatches().length + 1);
      const cleanTlo = this.tloNumber.trim() ? (Number(this.tloNumber.trim().replace(/\D/g, '')) || this.tloNumber.trim()) : '';

      const newTrip = await this.dispatchStore.addTrip({
        client: this.client() || 'Cargill Philippines, Inc.',
        bookingNumber: this.bookingNumber.trim(),
        tloNumber: cleanTlo,
        tripNumber: cleanTripNum,
        dispatchedDate: this.dispatchDate,
        originFrom: this.origin(),
        destinationTo: this.destination(),
        routeTag: this.routeTag(),
        rateType: this.rateType(),
        baseRate: this.baseRate(),
        truckRate: this.baseRate(),
        truck: {
          plateNumber: this.selectedPlate(),
          driver: {
            id: driverMember?.id || 'crew-d-1',
            name: driverName
          },
          helper: helperMember ? {
            id: helperMember.id,
            name: helperMember.name
          } : (helperName !== 'Unassigned' ? { id: 'crew-h-1', name: helperName } : null)
        },
        cost: initialAdvance,
        costItems: [],
        cohEntries: cohEntries,
        previousCarryover: carryover ? {
          amount: carryover.amount,
          type: carryover.type,
          fromTripId: carryover.lastTripId,
          fromTloNumber: carryover.lastTripTloNumber
        } : undefined,
        plateNumber: this.selectedPlate(),
        driverName: driverName,
        helperName: helperName !== 'Unassigned' ? helperName : '',
        origin: this.origin(),
        destination: this.destination(),
        commodity: '',
        rerouteFeeApplied: false,
        extraFees: 0,
        driverSalary: this.driverSalary(),
        helperSalary: 0,
        dispatchedAt: new Date(this.dispatchDate).toISOString(),
        status: 'DISPATCHED',
        billingStatus: 'READY_TO_BILL',
        podStatus: 'PENDING'
      });

      // Update Truck, Driver, and Helper live status in FleetStore
      await this.fleetStore.updateTruckStatus(this.selectedPlate(), 'In Transit');
      if (driverMember) {
        await this.fleetStore.updateCrewMember(driverMember.id, { status: 'In Transit' });
      }
      if (helperMember) {
        await this.fleetStore.updateCrewMember(helperMember.id, { status: 'In Transit' });
      }

      // Sync to legacy TmsService signal if active
      try {
        this.tmsService.dispatches.update(list => [newTrip, ...list]);
      } catch {}

      // Step 1: Let the user clearly see the Saving animation (1.1 seconds)
      await new Promise(r => setTimeout(r, 1100));

      // Step 2: Show the green checkmark Success confirmation (1.0 seconds)
      this.saveStep.set('SUCCESS');
      await new Promise(r => setTimeout(r, 1000));

      // Step 3: Cleanly close modals and navigate to /trip-overview/:id
      this.showSaveConfirmModal.set(false);
      this.saveStep.set('CONFIRM');
      this.closePreDispatchModal();
      this.router.navigate(['/trip-overview', newTrip.id]);
    } catch (err) {
      console.error('Error saving pre-dispatch trip:', err);
      this.saveStep.set('CONFIRM');
      this.showSaveConfirmModal.set(false);
    }
  }
}
