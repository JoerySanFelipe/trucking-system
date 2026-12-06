import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { BillingStore } from '../../core/application/stores/billing.store';
import { DispatchStore } from '../../core/application/stores/dispatch.store';
import { TmsService } from '../../core/services/tms.service';
import { BillingBatch, PaymentRecord, TripDispatch } from '../../core/models';
import { CargillBillingExcelBuilder } from '../../core/infrastructure/export';
import { ModalTeleportDirective } from '../../shared/directives/modal-teleport.directive';

type ActiveLifecycleTab = 'ALL' | 'BILLED' | 'RECEIVED' | 'SHORT_PAID' | 'EXHIBIT';

@Component({
  selector: 'app-billings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ModalTeleportDirective],
  template: `
    <div class="w-full space-y-6 animate-fade-in-up pb-10">
      
      <!-- Page Header -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="badge bg-blue-100 text-blue-800 text-[10px] font-bold tracking-wider uppercase">Active Receivables</span>
            <span class="text-xs text-slate-400">• In-Flight Collections</span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">Active Billings</h1>
          <p class="text-sm text-slate-500 mt-0.5">
            Manage billing statements from client submission, receipt acknowledgment, through payment settlement. 
            Once fully settled, statements automatically transfer to <a routerLink="/paid-billings" class="font-semibold text-emerald-700 hover:underline">Paid Billings</a>.
          </p>
        </div>

        <div class="flex items-center gap-3">
          <a routerLink="/paid-billings" class="btn-secondary text-xs px-3.5 py-2 inline-flex items-center gap-1.5 cursor-pointer">
            <span class="material-symbols-outlined text-[16px] text-emerald-600">task_alt</span>
            <span>View Paid Billings</span>
            <span class="badge bg-emerald-100 text-emerald-800 text-[10px] ml-1">{{ billingStore.paidBatches().length }}</span>
          </a>

          <button 
            (click)="openCreateModal()" 
            class="btn-primary shadow-brand text-xs px-4 py-2 font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <span class="material-symbols-outlined text-[16px]">add_box</span>
            <span>Create New SOA</span>
          </button>
        </div>
      </div>

      <!-- Top Financial KPI Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <!-- Card 1: Total Active Collectibles -->
        <div class="card p-4 border-l-4 border-l-blue-600 bg-white shadow-sm">
          <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Active Balance Due</div>
          <div class="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            ₱{{ totalActiveBalanceDue() | number:'1.2-2' }}
          </div>
          <div class="text-xs text-slate-500 mt-1">Across {{ activeBatches().length }} active statements</div>
        </div>

        <!-- Card 2: Billed / Sent -->
        <div class="card p-4 border-l-4 border-l-blue-400 bg-white shadow-sm">
          <div class="text-[11px] font-bold text-blue-700 uppercase tracking-wider">1. Billed (Awaiting Receipt)</div>
          <div class="text-xl font-bold font-mono text-blue-900 mt-1 tabular-nums">
            {{ billedCount() }} <span class="text-xs font-normal text-slate-500">statements</span>
          </div>
          <div class="text-xs text-blue-700/80 font-mono mt-1 font-semibold">
            ₱{{ billedAmountTotal() | number:'1.2-2' }}
          </div>
        </div>

        <!-- Card 3: Received by Client -->
        <div class="card p-4 border-l-4 border-l-indigo-500 bg-white shadow-sm">
          <div class="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">2. Received (Awaiting Check)</div>
          <div class="text-xl font-bold font-mono text-indigo-900 mt-1 tabular-nums">
            {{ receivedCount() }} <span class="text-xs font-normal text-slate-500">statements</span>
          </div>
          <div class="text-xs text-indigo-700/80 font-mono mt-1 font-semibold">
            ₱{{ receivedAmountTotal() | number:'1.2-2' }}
          </div>
        </div>

        <!-- Card 4: Short Paid / Discrepancy -->
        <div class="card p-4 border-l-4 border-l-amber-500 bg-white shadow-sm">
          <div class="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Short Paid / Underpaid</div>
          <div class="text-xl font-bold font-mono text-amber-900 mt-1 tabular-nums">
            {{ shortPaidCount() }} <span class="text-xs font-normal text-slate-500">statements</span>
          </div>
          <div class="text-xs text-amber-700/80 font-mono mt-1 font-semibold">
            Bal: ₱{{ shortPaidBalanceTotal() | number:'1.2-2' }}
          </div>
        </div>
      </div>

      <!-- Lifecycle Stage Tabs -->
      <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          (click)="setTab('ALL')"
          [ngClass]="activeTab() === 'ALL' ? 'bg-slate-900 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span>All Active</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeTab() === 'ALL' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-600'">
            {{ activeBatches().length }}
          </span>
        </button>

        <button
          type="button"
          (click)="setTab('BILLED')"
          [ngClass]="activeTab() === 'BILLED' ? 'bg-blue-600 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span class="w-2 h-2 rounded-full bg-blue-400"></span>
          <span>1. Billed / Sent</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeTab() === 'BILLED' ? 'bg-blue-700 text-white' : 'bg-blue-50 text-blue-700'">
            {{ billedCount() }}
          </span>
        </button>

        <button
          type="button"
          (click)="setTab('RECEIVED')"
          [ngClass]="activeTab() === 'RECEIVED' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span class="w-2 h-2 rounded-full bg-indigo-400"></span>
          <span>2. Received by Client</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeTab() === 'RECEIVED' ? 'bg-indigo-700 text-white' : 'bg-indigo-50 text-indigo-700'">
            {{ receivedCount() }}
          </span>
        </button>

        <button
          type="button"
          (click)="setTab('SHORT_PAID')"
          [ngClass]="activeTab() === 'SHORT_PAID' ? 'bg-amber-600 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span class="w-2 h-2 rounded-full bg-amber-400"></span>
          <span>Short Paid / Discrepancy</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeTab() === 'SHORT_PAID' ? 'bg-amber-700 text-white' : 'bg-amber-50 text-amber-700'">
            {{ shortPaidCount() }}
          </span>
        </button>

        <button
          type="button"
          (click)="setTab('EXHIBIT')"
          [ngClass]="activeTab() === 'EXHIBIT' ? 'bg-teal-700 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span class="material-symbols-outlined text-[13px]">library_add</span>
          <span>Exhibit Statements</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeTab() === 'EXHIBIT' ? 'bg-teal-800 text-white' : 'bg-teal-50 text-teal-800'">
            {{ exhibitCount() }}
          </span>
        </button>
      </div>

      <!-- Filters Strip -->
      <div class="card p-3.5 flex flex-col md:flex-row gap-3 justify-between items-center bg-slate-50 border border-slate-200">
        <div class="flex flex-wrap gap-2.5 flex-1 items-center">
          <input 
            type="text" 
            [ngModel]="searchBillingNumber()" 
            (ngModelChange)="searchBillingNumber.set($event)" 
            placeholder="Search SA / Billing #" 
            class="form-input text-xs w-48" 
          />
          <select [ngModel]="searchClient()" (ngModelChange)="searchClient.set($event)" class="form-input text-xs w-48">
            <option value="">All Clients</option>
            <option *ngFor="let client of availableClients()" [value]="client">{{ client }}</option>
          </select>
          <button (click)="clearFilters()" class="btn-secondary text-xs px-2.5 py-1.5" *ngIf="searchBillingNumber() || searchClient()">Clear</button>
        </div>
      </div>

      <!-- Statements Table Area -->
      <div class="card overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div class="flex items-center gap-3">
            <h2 class="text-base font-bold text-slate-900">Active Statements</h2>
            <span class="badge badge-brand">{{ filteredBatches().length }} records</span>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="data-table w-full">
            <thead>
              <tr>
                <th class="w-[14%]">SA / BILLING #</th>
                <th class="w-[18%]">CLIENT</th>
                <th class="w-[11%]">PERIOD</th>
                <th class="w-[10%]">SENT DATE</th>
                <th class="text-center w-[6%]">TRIPS</th>
                <th class="text-right w-[9%]">WEIGHT (T)</th>
                <th class="text-right w-[11%]">PAYABLE TOTAL</th>
                <th class="text-right w-[10%]">PAID (₱)</th>
                <th class="text-center w-[11%]">STATUS</th>
                <th class="text-right w-[10%]">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let batch of paginatedBatches()" class="hover:bg-slate-50 transition-colors group">
                <!-- Col 1: Billing Number -->
                <td>
                  <div class="flex flex-col">
                    <a [routerLink]="['/billings', batch.id]" class="font-bold text-slate-900 font-mono text-sm hover:text-brand-600 hover:underline inline-flex items-center gap-1.5">
                      <span>{{ batch.billingNumber }}</span>
                    </a>
                    <div class="flex items-center gap-1 mt-0.5">
                      <span *ngIf="batch.isExhibit" class="badge bg-teal-100 text-teal-800 text-[9px] px-1.5 py-0.2 font-bold tracking-wider uppercase">
                        EXHIBIT
                      </span>
                      <span class="text-[10px] text-slate-400 font-mono">ID: {{ batch.id.slice(-6) }}</span>
                    </div>
                  </div>
                </td>

                <!-- Col 2: Client -->
                <td>
                  <div class="text-xs font-semibold text-slate-800 truncate max-w-[200px]" [title]="batch.client">
                    {{ batch.client }}
                  </div>
                  <div class="text-[10px] text-slate-400 truncate max-w-[200px]">
                    {{ batch.customerAddress || 'Bo. Dampol 1st, Pulilan, Bulacan' }}
                  </div>
                </td>

                <!-- Col 3: Period -->
                <td class="text-xs text-slate-600 font-mono">{{ batch.billingPeriod }}</td>

                <!-- Col 4: Sent Date -->
                <td class="text-xs text-slate-600">
                  <div class="font-medium text-slate-700">{{ (batch.sentDate || batch.creationDate) | date:'mediumDate' }}</div>
                  <div class="text-[10px] text-slate-400" *ngIf="batch.receivedDate">Recv: {{ batch.receivedDate | date:'shortDate' }}</div>
                </td>

                <!-- Col 5: Trips -->
                <td class="text-center font-bold text-slate-800 font-mono text-xs">{{ batch.tripIds.length }}</td>

                <!-- Col 6: Weight -->
                <td class="text-right font-mono text-xs tabular-nums text-slate-700">{{ batch.totalWeight | number:'1.2-2' }} T</td>

                <!-- Col 7: Payable Total -->
                <td class="text-right font-mono font-bold text-xs tabular-nums text-slate-900">
                  ₱{{ (batch.totalPayable ?? batch.grossFreight) | number:'1.2-2' }}
                </td>

                <!-- Col 8: Amount Paid & Balance Due -->
                <td class="text-right font-mono text-xs tabular-nums">
                  <div class="font-bold text-emerald-600">₱{{ billingStore.getAmountPaid(batch.id) | number:'1.2-2' }}</div>
                  <div *ngIf="billingStore.getBalanceDue(batch) > 0" class="text-[10px] font-semibold text-rose-600">
                    Bal: ₱{{ billingStore.getBalanceDue(batch) | number:'1.2-2' }}
                  </div>
                </td>

                <!-- Col 9: Status Badge -->
                <td class="text-center">
                  <span class="badge text-[10px] font-bold tracking-wider uppercase inline-flex items-center gap-1"
                    [ngClass]="{
                      'bg-blue-100 text-blue-800 border border-blue-200': batch.status === 'BILLED' || batch.status === 'SUBMITTED',
                      'bg-indigo-100 text-indigo-800 border border-indigo-200': batch.status === 'RECEIVED',
                      'bg-amber-100 text-amber-800 border border-amber-200': batch.status === 'SHORT_PAID',
                      'badge-neutral': batch.status === 'DRAFT'
                    }">
                    <span class="w-1.5 h-1.5 rounded-full"
                      [ngClass]="{
                        'bg-blue-500': batch.status === 'BILLED' || batch.status === 'SUBMITTED',
                        'bg-indigo-500': batch.status === 'RECEIVED',
                        'bg-amber-500': batch.status === 'SHORT_PAID',
                        'bg-slate-400': batch.status === 'DRAFT'
                      }"></span>
                    <span>{{ getStatusLabel(batch.status) }}</span>
                  </span>
                </td>

                <!-- Col 10: Actions -->
                <td class="text-right space-x-1.5">
                  <div class="flex items-center justify-end gap-1.5">
                    <!-- 1-Click Cargill Excel Download -->
                    <button 
                      (click)="downloadCargillExcel(batch)" 
                      class="btn-secondary text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300 text-xs px-2.5 py-1.5 flex items-center gap-1 cursor-pointer" 
                      title="Download Official Cargill Billing Summary Excel (.xlsx)">
                      <span class="material-symbols-outlined text-[15px] text-emerald-600">table_view</span>
                      <span class="font-bold text-[11px]">Excel</span>
                    </button>

                    <!-- Mark as Received (when Billed) -->
                    <button 
                      *ngIf="batch.status === 'BILLED' || batch.status === 'SUBMITTED'"
                      (click)="openReceivedModal(batch)" 
                      class="btn-secondary text-indigo-700 hover:bg-indigo-50 hover:border-indigo-300 text-xs px-2 py-1.5 flex items-center gap-1 cursor-pointer" 
                      title="Mark as Received / Acknowledged by Cargill">
                      <span class="material-symbols-outlined text-[15px]">mark_email_read</span>
                      <span class="hidden xl:inline text-[11px] font-semibold">Received</span>
                    </button>

                    <!-- Pay / Record Payment -->
                    <button 
                      (click)="openPaymentModal(batch)" 
                      class="btn-primary text-xs px-2.5 py-1.5 flex items-center gap-1 cursor-pointer shadow-sm" 
                      title="Record Client Settlement Check or Deposit">
                      <span class="material-symbols-outlined text-[15px]">payments</span>
                      <span class="text-[11px] font-bold">Pay</span>
                    </button>

                    <!-- View Statement Detail -->
                    <a [routerLink]="['/billings', batch.id]" class="btn-secondary text-slate-700 hover:text-slate-900 text-xs px-2 py-1.5" title="View Statement Document">
                      <span class="material-symbols-outlined text-[15px]">visibility</span>
                    </a>
                  </div>
                </td>
              </tr>

              <tr *ngIf="paginatedBatches().length === 0">
                <td colspan="10" class="text-center py-12 text-slate-500 font-medium bg-slate-50/50">
                  <div class="mb-2">
                    <span class="material-symbols-outlined text-[36px] text-slate-300 mx-auto mb-2">receipt_long</span>
                    <span class="text-lg font-bold text-slate-700 block">No active billing statements</span>
                  </div>
                  <div class="text-sm">
                    All statements may be fully settled in <a routerLink="/paid-billings" class="font-bold text-emerald-700 hover:underline">Paid Billings</a> or you can create a new SOA.
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div class="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50" *ngIf="filteredBatches().length > 0">
          <span class="text-xs text-slate-500 font-medium">
            Showing {{ (currentPage() - 1) * pageSize() + 1 }} - {{ Math.min(currentPage() * pageSize(), filteredBatches().length) }} of {{ filteredBatches().length }}
          </span>
          <div class="flex gap-2">
            <button class="btn-secondary px-3 py-1 text-xs" [disabled]="currentPage() === 1" (click)="currentPage.set(currentPage() - 1)">Previous</button>
            <button class="btn-secondary px-3 py-1 text-xs" [disabled]="currentPage() >= totalPages()" (click)="currentPage.set(currentPage() + 1)">Next</button>
          </div>
        </div>
      </div>
    </div>

    <!-- CREATE SOA MODAL (From Ready Completed Trips) -->
    <div *ngIf="isCreateModalOpen()" appModalTeleport class="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
      <div class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" (click)="closeCreateModal()"></div>
      <div class="flex min-h-full items-center justify-center p-4 text-center sm:p-6">
        <div (click)="$event.stopPropagation()" class="relative transform bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden my-auto text-left animate-scale-in flex flex-col max-h-[90vh]">
          
          <div class="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-blue-50/50">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-brand-600 text-[24px]">post_add</span>
              <div>
                <h2 class="text-base font-bold text-slate-900 uppercase tracking-wide">Create Statement of Account (SOA)</h2>
                <p class="text-xs text-slate-500">Select unbilled completed deliveries to generate a formal billing statement</p>
              </div>
            </div>
            <button (click)="closeCreateModal()" class="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
          </div>

          <div class="p-6 overflow-y-auto space-y-6">
            <!-- Form Details -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="form-label">SA / Billing Summary No. <span class="text-rose-500">*</span></label>
                <input 
                  type="text" 
                  [ngModel]="modalBillingNumber()" 
                  (ngModelChange)="modalBillingNumber.set($event)"
                  placeholder="e.g. 111, 1B, 101_B"
                  class="form-input text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label class="form-label">Billing Date <span class="text-rose-500">*</span></label>
                <input 
                  type="date" 
                  [ngModel]="modalDate()" 
                  (ngModelChange)="modalDate.set($event)"
                  class="form-input text-xs font-semibold"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="form-label">Customer Company Name</label>
                <input 
                  type="text" 
                  [ngModel]="modalClient()" 
                  (ngModelChange)="modalClient.set($event)"
                  class="form-input text-xs font-semibold"
                />
              </div>
              <div>
                <label class="form-label">Terms of Payment</label>
                <input 
                  type="text" 
                  [ngModel]="modalTerms()" 
                  (ngModelChange)="modalTerms.set($event)"
                  class="form-input text-xs font-semibold"
                />
              </div>
            </div>

            <!-- Financial Summary Box -->
            <div class="grid grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Selected Trips</span>
                <span class="text-base font-bold text-slate-900 font-mono">{{ selectedTripCount() }} deliveries</span>
              </div>
              <div>
                <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Weight</span>
                <span class="text-base font-bold text-slate-900 font-mono">{{ selectedWeightTotal() | number:'1.2-2' }} T</span>
              </div>
              <div>
                <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Gross Freight</span>
                <span class="text-base font-bold text-slate-900 font-mono">₱{{ selectedFreightTotal() | number:'1.2-2' }}</span>
              </div>
              <div class="border-l border-slate-200 pl-3">
                <span class="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Total Payable</span>
                <span class="text-base font-bold text-emerald-700 font-mono">₱{{ selectedPayableTotal() | number:'1.2-2' }}</span>
              </div>
            </div>

            <!-- Trips Selection Checklist -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <label class="text-xs font-bold text-slate-700 uppercase tracking-wider">Unbilled Completed Deliveries</label>
                <button 
                  type="button" 
                  (click)="toggleSelectAllTrips()" 
                  class="text-[11px] font-bold text-brand-600 hover:underline cursor-pointer">
                  {{ areAllTripsSelected() ? 'Deselect All' : 'Select All Ready Trips' }}
                </button>
              </div>

              <div class="max-h-56 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                <div 
                  *ngFor="let trip of readyToBillTrips()" 
                  (click)="toggleTripSelection(trip.id)"
                  class="p-2.5 flex items-center justify-between hover:bg-slate-50 cursor-pointer text-xs transition-colors"
                  [ngClass]="selectedTripIds().has(trip.id) ? 'bg-blue-50/50' : ''">
                  <div class="flex items-center gap-2.5">
                    <input 
                      type="checkbox" 
                      [checked]="selectedTripIds().has(trip.id)" 
                      (click)="$event.stopPropagation()"
                      (change)="toggleTripSelection(trip.id)"
                      class="rounded text-brand-600 focus:ring-brand-500 h-4 w-4"
                    />
                    <div>
                      <div class="font-mono font-bold text-slate-900">
                        TLO #{{ trip.tloNumber }} • {{ trip.plateNumber }} 
                        <span class="text-slate-400 font-normal">({{ (trip.deliveredDate || trip.dispatchedDate) | date:'shortDate' }})</span>
                      </div>
                      <div class="text-[10px] text-slate-500">
                        {{ trip.origin || 'Subic Port' }} ➔ {{ trip.destination || 'Pulilan' }} 
                        • {{ trip.tonnage }}T 
                        <span *ngIf="trip.rerouteFeeApplied" class="text-amber-700 font-semibold">• Re-route ₱3,600</span>
                      </div>
                    </div>
                  </div>
                  <div class="text-right">
                    <div class="font-mono font-bold text-slate-900">₱{{ getTripPayable(trip) | number:'1.2-2' }}</div>
                  </div>
                </div>

                <div *ngIf="readyToBillTrips().length === 0" class="p-8 text-center text-slate-400 text-xs">
                  No unbilled completed trips available. Complete active dispatches first.
                </div>
              </div>
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap justify-between items-center gap-3">
            <button 
              type="button"
              (click)="downloadExcelPreview()" 
              [disabled]="selectedTripCount() === 0"
              class="btn-secondary text-emerald-700 hover:bg-emerald-50 text-xs px-3.5 py-2 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
              <span class="material-symbols-outlined text-[15px] text-emerald-600">table_view</span>
              <span>Download Excel Preview</span>
            </button>

            <div class="flex gap-2">
              <button (click)="closeCreateModal()" class="btn-secondary px-4 py-2 text-xs font-bold cursor-pointer">Cancel</button>
              <button 
                (click)="submitAsBilled()" 
                [disabled]="selectedTripCount() === 0 || !modalBillingNumber().trim() || isSubmitting()"
                class="btn-primary shadow-brand px-5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[16px]">send</span>
                <span>{{ isSubmitting() ? 'Creating...' : 'Create & Submit SOA' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- MARK AS RECEIVED MODAL -->
    <div *ngIf="isReceivedModalOpen()" appModalTeleport class="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
      <div class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" (click)="closeReceivedModal()"></div>
      <div class="flex min-h-full items-center justify-center p-4 text-center sm:p-6">
        <div (click)="$event.stopPropagation()" class="relative transform bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden my-auto text-left animate-scale-in">
          <div class="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-indigo-50/50">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-indigo-600 text-[22px]">mark_email_read</span>
              <h2 class="text-base font-bold text-indigo-950 uppercase tracking-wide">Client Acknowledgment</h2>
            </div>
            <button (click)="closeReceivedModal()" class="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
          </div>
          
          <div class="p-6 space-y-4" *ngIf="activeReceivedBatch as batch">
            <p class="text-xs text-slate-600">
              Confirm that the client (<strong class="text-slate-900">{{ batch.client }}</strong>) has officially received and acknowledged Statement of Account 
              <strong class="text-indigo-700 font-mono">#{{ batch.billingNumber }}</strong>.
            </p>

            <div>
              <label class="form-label">Client Receipt Date <span class="text-rose-500">*</span></label>
              <input type="date" [(ngModel)]="clientReceivedDate" class="form-input w-full text-xs font-semibold" />
            </div>

            <div class="bg-indigo-50 rounded-lg p-3 text-[11px] text-indigo-800 space-y-1 border border-indigo-100">
              <div class="font-bold">Next Stage:</div>
              <div>This batch will transition to <strong>RECEIVED</strong> status, awaiting payment check or bank wire.</div>
            </div>
          </div>

          <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
            <button (click)="closeReceivedModal()" class="btn-secondary px-4 py-2 text-xs font-bold cursor-pointer">Cancel</button>
            <button (click)="confirmMarkReceived()" class="btn-primary bg-indigo-600 hover:bg-indigo-700 px-5 py-2 text-xs font-bold cursor-pointer shadow-sm">
              Confirm Acknowledgment
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- RECORD PAYMENT MODAL -->
    <div *ngIf="isPaymentModalOpen()" appModalTeleport class="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
      <div class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" (click)="closePaymentModal()"></div>
      <div class="flex min-h-full items-center justify-center p-4 text-center sm:p-6">
        <div (click)="$event.stopPropagation()" class="relative transform bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden my-auto text-left animate-scale-in">
          <div class="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-600 text-[22px]">payments</span>
              <h2 class="text-lg font-bold text-slate-900 uppercase tracking-wide">Record Settlement Check / Deposit</h2>
            </div>
            <button (click)="closePaymentModal()" class="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
          </div>
          
          <div class="p-6 space-y-6" *ngIf="activePaymentBatch">
            <div class="grid grid-cols-4 gap-3 bg-slate-50 rounded-xl p-4 border border-slate-200">
              <div class="space-y-1">
                <div class="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Billing #</div>
                <div class="font-mono font-bold text-slate-900 text-sm">{{ activePaymentBatch.billingNumber }}</div>
              </div>
              <div class="space-y-1 text-right">
                <div class="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Total Payable</div>
                <div class="font-mono font-bold text-slate-900 text-sm">₱{{ (activePaymentBatch.totalPayable ?? activePaymentBatch.grossFreight) | number:'1.2-2' }}</div>
              </div>
              <div class="space-y-1 text-right">
                <div class="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Amount Paid</div>
                <div class="font-mono font-bold text-emerald-600 text-sm">₱{{ billingStore.getAmountPaid(activePaymentBatch.id) | number:'1.2-2' }}</div>
              </div>
              <div class="space-y-1 text-right border-l border-slate-200 pl-3">
                <div class="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Balance Due</div>
                <div class="font-mono font-bold text-rose-600 text-base leading-none mt-1">
                  ₱{{ billingStore.getBalanceDue(activePaymentBatch) | number:'1.2-2' }}
                </div>
              </div>
            </div>

            <div class="space-y-4">
              <h3 class="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Settlement Particulars</h3>
              
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="form-label">Amount Received (₱) <span class="text-rose-500">*</span></label>
                  <input 
                    type="number" 
                    [(ngModel)]="paymentForm.amountReceived" 
                    class="form-input w-full font-mono text-base font-bold text-emerald-700" 
                    placeholder="0.00" 
                    min="0.01" 
                    step="0.01"
                  />
                </div>
                <div>
                  <label class="form-label">Payment Date <span class="text-rose-500">*</span></label>
                  <input type="date" [(ngModel)]="paymentForm.paymentDate" class="form-input w-full text-xs font-semibold" />
                </div>
              </div>

              <div>
                <label class="form-label">Payment Method <span class="text-rose-500">*</span></label>
                <select [(ngModel)]="paymentForm.paymentMethod" class="form-input w-full text-xs font-semibold">
                  <option value="" disabled>Select a method...</option>
                  <option value="Check">Client Check Deposit</option>
                  <option value="Bank Transfer">Bank Transfer (InstaPay/PESONet/Wire)</option>
                  <option value="Cash">Cash</option>
                  <option value="GCash">GCash / E-Wallet</option>
                </select>
              </div>

              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="text-xs font-medium text-slate-600 block mb-1">Check # / Ref Code <span class="text-rose-500">*</span></label>
                  <input type="text" [(ngModel)]="paymentForm.referenceCode" class="form-input w-full text-xs font-mono" placeholder="e.g. CHK-990421" />
                </div>
                <div>
                  <label class="text-xs font-medium text-slate-600 block mb-1">Receipt URL (Optional)</label>
                  <input type="text" [(ngModel)]="paymentForm.receiptImageUrl" class="form-input w-full text-xs" placeholder="Optional URL or scan" />
                </div>
              </div>
            </div>

            <div class="bg-emerald-50 text-emerald-900 p-3 rounded-xl border border-emerald-200/70 text-xs flex gap-2.5 items-start">
              <span class="material-symbols-outlined text-[18px] text-emerald-600 shrink-0 mt-0.5">task_alt</span>
              <div>
                <strong>Automatic Transfer Rule:</strong> If this payment covers the remaining balance due in full, this statement will be marked as <strong>PAID IN FULL</strong> and will automatically transfer to the <a routerLink="/paid-billings" class="underline font-bold text-emerald-950">Paid Billings</a> archive.
              </div>
            </div>
          </div>

          <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
            <button (click)="closePaymentModal()" class="btn-secondary px-5 py-2 text-xs font-bold cursor-pointer">Cancel</button>
            <button 
              (click)="confirmPayment()" 
              class="btn-primary px-6 py-2 text-xs shadow-brand font-bold cursor-pointer disabled:opacity-50" 
              [disabled]="!isPaymentFormValid()">
              Confirm Settlement
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class BillingsComponent {
  billingStore = inject(BillingStore);
  dispatchStore = inject(DispatchStore);
  tmsService = inject(TmsService);
  router = inject(Router);
  Math = Math;

  // Active Tab
  activeTab = signal<ActiveLifecycleTab>('ALL');

  // Search & Filter State
  searchBillingNumber = signal('');
  searchClient = signal('');

  // Pagination State
  currentPage = signal(1);
  pageSize = signal(15);

  // Active Batches (Excluding PAID in full)
  activeBatches = computed(() => this.billingStore.activeBatches());

  // Counters
  billedCount = computed(() => this.activeBatches().filter(b => b.status === 'BILLED' || b.status === 'SUBMITTED').length);
  receivedCount = computed(() => this.activeBatches().filter(b => b.status === 'RECEIVED').length);
  shortPaidCount = computed(() => this.activeBatches().filter(b => b.status === 'SHORT_PAID').length);
  exhibitCount = computed(() => this.activeBatches().filter(b => b.isExhibit === true).length);

  // Financial Sums
  totalActiveBalanceDue = computed(() => {
    return this.activeBatches().reduce((sum, b) => sum + this.billingStore.getBalanceDue(b), 0);
  });

  billedAmountTotal = computed(() => {
    return this.activeBatches()
      .filter(b => b.status === 'BILLED' || b.status === 'SUBMITTED')
      .reduce((sum, b) => sum + (b.totalPayable ?? b.grossFreight ?? 0), 0);
  });

  receivedAmountTotal = computed(() => {
    return this.activeBatches()
      .filter(b => b.status === 'RECEIVED')
      .reduce((sum, b) => sum + (b.totalPayable ?? b.grossFreight ?? 0), 0);
  });

  shortPaidBalanceTotal = computed(() => {
    return this.activeBatches()
      .filter(b => b.status === 'SHORT_PAID')
      .reduce((sum, b) => sum + this.billingStore.getBalanceDue(b), 0);
  });

  availableClients = computed(() => {
    const clients = new Set<string>();
    this.activeBatches().forEach(b => {
      if (b.client) clients.add(b.client);
    });
    return Array.from(clients).sort();
  });

  filteredBatches = computed(() => {
    let list = this.activeBatches();
    const tab = this.activeTab();
    const billingNum = this.searchBillingNumber().trim().toLowerCase();
    const client = this.searchClient().trim();

    if (tab === 'BILLED') {
      list = list.filter(b => b.status === 'BILLED' || b.status === 'SUBMITTED');
    } else if (tab === 'RECEIVED') {
      list = list.filter(b => b.status === 'RECEIVED');
    } else if (tab === 'SHORT_PAID') {
      list = list.filter(b => b.status === 'SHORT_PAID');
    } else if (tab === 'EXHIBIT') {
      list = list.filter(b => b.isExhibit === true);
    }

    if (billingNum) {
      list = list.filter(b => b.billingNumber.toLowerCase().includes(billingNum));
    }
    if (client) {
      list = list.filter(b => b.client === client);
    }

    return [...list].sort((a, b) => b.id.localeCompare(a.id));
  });

  paginatedBatches = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredBatches().slice(start, start + this.pageSize());
  });

  totalPages = computed(() => Math.ceil(this.filteredBatches().length / this.pageSize()) || 1);

  setTab(tab: ActiveLifecycleTab) {
    this.activeTab.set(tab);
    this.currentPage.set(1);
  }

  clearFilters() {
    this.searchBillingNumber.set('');
    this.searchClient.set('');
    this.currentPage.set(1);
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'BILLED':
      case 'SUBMITTED':
        return 'BILLED / SENT';
      case 'RECEIVED':
        return 'RECEIVED BY CLIENT';
      case 'SHORT_PAID':
        return 'SHORT PAID';
      case 'DRAFT':
        return 'DRAFT';
      default:
        return status;
    }
  }

  // 1-Click Cargill Excel Download
  async downloadCargillExcel(batch: BillingBatch) {
    const trips = this.dispatchStore.trips().filter(t => 
      (batch.tripIds || []).includes(t.id) || t.billingBatchId === batch.id
    );
    await CargillBillingExcelBuilder.buildAndDownload(batch, trips);
  }

  // ── CREATE SOA MODAL LOGIC ─────────────────────────────────────────────────
  isCreateModalOpen = signal(false);
  isSubmitting = signal(false);
  modalBillingNumber = signal('');
  modalDate = signal(new Date().toISOString().split('T')[0]);
  modalClient = signal('Cargill Philippines, Inc - Pulilan Plant');
  modalTerms = signal('30 days');
  selectedTripIds = signal<Set<string>>(new Set());

  // Ready Completed Trips
  readyToBillTrips = computed(() => {
    return this.dispatchStore.trips().filter(t => 
      (t.status === 'COMPLETED' || t.status === 'BILLED') && 
      (t.billingStatus || 'READY_TO_BILL') === 'READY_TO_BILL' && 
      !this.billingStore.isTripInActiveBilling(t.id)
    );
  });

  selectedTrips = computed(() => {
    const ids = this.selectedTripIds();
    return this.readyToBillTrips().filter(t => ids.has(t.id));
  });

  selectedTripCount = computed(() => this.selectedTrips().length);

  selectedWeightTotal = computed(() => {
    return this.selectedTrips().reduce((sum, t) => sum + Number((t as any).tonnage || (t as any).cargo?.tonnage || 0), 0);
  });

  selectedFreightTotal = computed(() => {
    return this.selectedTrips().reduce((sum, t) => sum + Number((t as any).totalFreightCharge || (t as any).pricing?.grossFreight || 0), 0);
  });

  selectedPayableTotal = computed(() => {
    return this.selectedTrips().reduce((sum, t) => sum + this.getTripPayable(t), 0);
  });

  areAllTripsSelected = computed(() => {
    const ready = this.readyToBillTrips();
    return ready.length > 0 && ready.every(t => this.selectedTripIds().has(t.id));
  });

  getTripPayable(trip: any): number {
    const freight = Number(trip.totalFreightCharge || trip.pricing?.grossFreight || 0);
    const reroute = trip.rerouteFeeApplied === true ? 3600 : Number(trip.rerouteFee || trip.pricing?.rerouteFee || 0);
    const extra = Number(trip.extraFees || trip.pricing?.extraFees || 0);
    return freight + reroute + extra;
  }

  openCreateModal() {
    this.selectedTripIds.set(new Set(this.readyToBillTrips().map(t => t.id)));
    this.modalBillingNumber.set(`${this.billingStore.batches().length + 101}`);
    this.modalDate.set(new Date().toISOString().split('T')[0]);
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal() {
    this.isCreateModalOpen.set(false);
    this.selectedTripIds.set(new Set());
  }

  toggleTripSelection(tripId: string) {
    this.selectedTripIds.update(set => {
      const next = new Set(set);
      if (next.has(tripId)) next.delete(tripId);
      else next.add(tripId);
      return next;
    });
  }

  toggleSelectAllTrips() {
    if (this.areAllTripsSelected()) {
      this.selectedTripIds.set(new Set());
    } else {
      this.selectedTripIds.set(new Set(this.readyToBillTrips().map(t => t.id)));
    }
  }

  async downloadExcelPreview() {
    const trips = this.selectedTrips();
    if (trips.length === 0) return;
    const dummyBatch: any = {
      billingNumber: this.modalBillingNumber() || 'PREVIEW',
      client: this.modalClient(),
      creationDate: this.modalDate(),
      terms: this.modalTerms(),
      totalPayable: this.selectedPayableTotal()
    };
    await CargillBillingExcelBuilder.buildAndDownload(dummyBatch, trips as any);
  }

  async submitAsBilled() {
    const trips = this.selectedTrips();
    if (trips.length === 0 || !this.modalBillingNumber().trim()) return;
    this.isSubmitting.set(true);
    try {
      const batch = await this.billingStore.createBatch({
        trips: trips as any,
        billingNumber: this.modalBillingNumber(),
        client: this.modalClient(),
        creationDate: this.modalDate(),
        terms: this.modalTerms(),
        status: 'BILLED'
      });
      await CargillBillingExcelBuilder.buildAndDownload(batch, trips as any);
      this.closeCreateModal();
    } finally {
      this.isSubmitting.set(false);
    }
  }

  // ── MARK RECEIVED MODAL ────────────────────────────────────────────────────
  isReceivedModalOpen = signal(false);
  activeReceivedBatch: BillingBatch | null = null;
  clientReceivedDate = '';

  openReceivedModal(batch: BillingBatch) {
    this.activeReceivedBatch = batch;
    this.clientReceivedDate = new Date().toISOString().split('T')[0];
    this.isReceivedModalOpen.set(true);
  }

  closeReceivedModal() {
    this.isReceivedModalOpen.set(false);
    this.activeReceivedBatch = null;
    this.clientReceivedDate = '';
  }

  async confirmMarkReceived() {
    if (!this.activeReceivedBatch) return;
    await this.billingStore.markAsReceived(this.activeReceivedBatch.id, this.clientReceivedDate);
    this.closeReceivedModal();
  }

  // ── PAYMENT MODAL ──────────────────────────────────────────────────────────
  isPaymentModalOpen = signal(false);
  activePaymentBatch: BillingBatch | null = null;
  paymentForm: Partial<PaymentRecord> = {};

  openPaymentModal(batch: BillingBatch) {
    this.activePaymentBatch = batch;
    const balanceDue = this.billingStore.getBalanceDue(batch);
    this.paymentForm = {
      billingBatchId: batch.id,
      amountReceived: balanceDue > 0 ? balanceDue : undefined,
      paymentDate: new Date().toISOString().split('T')[0],
      paymentMethod: 'Check',
      referenceCode: '',
      receiptImageUrl: ''
    };
    this.isPaymentModalOpen.set(true);
  }

  closePaymentModal() {
    this.isPaymentModalOpen.set(false);
    this.activePaymentBatch = null;
    this.paymentForm = {};
  }

  isPaymentFormValid(): boolean {
    const amountValid = !!this.paymentForm.amountReceived && this.paymentForm.amountReceived > 0;
    const dateValid = !!this.paymentForm.paymentDate;
    const methodValid = !!this.paymentForm.paymentMethod;
    const refValid = !!this.paymentForm.referenceCode && this.paymentForm.referenceCode.trim().length > 0;
    return amountValid && dateValid && methodValid && refValid;
  }

  async confirmPayment() {
    if (!this.isPaymentFormValid() || !this.activePaymentBatch) return;

    await this.billingStore.markAsPaid(this.activePaymentBatch.id, {
      amountReceived: Number(this.paymentForm.amountReceived),
      paymentDate: this.paymentForm.paymentDate,
      paymentMethod: this.paymentForm.paymentMethod,
      referenceCode: this.paymentForm.referenceCode
    });

    this.closePaymentModal();
  }
}
