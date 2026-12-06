import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { BillingStore } from '../../core/application/stores/billing.store';
import { DispatchStore } from '../../core/application/stores/dispatch.store';
import { BillingBatch } from '../../core/models';
import { CargillBillingExcelBuilder } from '../../core/infrastructure/export';

@Component({
  selector: 'app-paid-billings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="w-full space-y-6 animate-fade-in-up pb-10">
      
      <!-- Page Header -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="badge bg-emerald-100 text-emerald-800 text-[10px] font-bold tracking-wider uppercase">Settled Archive</span>
            <span class="text-xs text-slate-400">• Cleared Collections</span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">Paid Billings</h1>
          <p class="text-sm text-slate-500 mt-0.5">
            Historical archive of fully settled billing statements with confirmed client payments and cleared balances.
          </p>
        </div>

        <div class="flex items-center gap-3">
          <a routerLink="/billings" class="btn-secondary text-xs px-3.5 py-2 inline-flex items-center gap-1.5 cursor-pointer">
            <span class="material-symbols-outlined text-[16px] text-blue-600">arrow_back</span>
            <span>Back to Active Billings</span>
            <span class="badge bg-blue-100 text-blue-800 text-[10px] ml-1">{{ billingStore.activeBatches().length }}</span>
          </a>
        </div>
      </div>

      <!-- Top Financial KPI Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <!-- Card 1: Total Settled Collections -->
        <div class="card p-4 border-l-4 border-l-emerald-600 bg-white shadow-sm">
          <div class="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Total Settled Collections</div>
          <div class="text-xl font-bold font-mono text-emerald-800 mt-1 tabular-nums">
            ₱{{ totalSettledAmount() | number:'1.2-2' }}
          </div>
          <div class="text-xs text-slate-500 mt-1">Across {{ paidBatches().length }} settled statements</div>
        </div>

        <!-- Card 2: Total Tonnage Cleared -->
        <div class="card p-4 border-l-4 border-l-emerald-500 bg-white shadow-sm">
          <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Tonnage Cleared</div>
          <div class="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {{ totalWeightCleared() | number:'1.2-2' }} <span class="text-xs font-normal text-slate-500">Tons</span>
          </div>
          <div class="text-xs text-slate-500 mt-1">{{ totalBagsCleared() | number:'1.0-0' }} total bags</div>
        </div>

        <!-- Card 3: Total Deliveries Cleared -->
        <div class="card p-4 border-l-4 border-l-blue-500 bg-white shadow-sm">
          <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Deliveries Cleared</div>
          <div class="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {{ totalTripsCleared() }} <span class="text-xs font-normal text-slate-500">trips</span>
          </div>
          <div class="text-xs text-slate-500 mt-1">100% verified deliveries</div>
        </div>

        <!-- Card 4: Outstanding Balance -->
        <div class="card p-4 border-l-4 border-l-slate-400 bg-white shadow-sm">
          <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Outstanding Balance</div>
          <div class="text-xl font-bold font-mono text-slate-500 mt-1 tabular-nums">
            ₱0.00
          </div>
          <div class="text-xs text-emerald-600 font-semibold mt-1 flex items-center gap-1">
            <span class="material-symbols-outlined text-[14px]">verified</span>
            <span>All accounts cleared</span>
          </div>
        </div>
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

      <!-- Paid Statements Table Area -->
      <div class="card overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div class="flex items-center gap-3">
            <h2 class="text-base font-bold text-slate-900">Settled Statements Archive</h2>
            <span class="badge bg-emerald-100 text-emerald-800">{{ filteredBatches().length }} statements</span>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="data-table w-full">
            <thead>
              <tr>
                <th class="w-[14%]">SA / BILLING #</th>
                <th class="w-[18%]">CLIENT</th>
                <th class="w-[11%]">PERIOD</th>
                <th class="w-[12%]">SETTLEMENT DETAILS</th>
                <th class="text-center w-[6%]">TRIPS</th>
                <th class="text-right w-[9%]">WEIGHT (T)</th>
                <th class="text-right w-[11%]">SETTLED AMOUNT (₱)</th>
                <th class="text-center w-[10%]">STATUS</th>
                <th class="text-right w-[9%]">ACTIONS</th>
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

                <!-- Col 4: Settlement Details -->
                <td class="text-xs">
                  <div class="font-bold text-slate-800">{{ getLatestPayment(batch)?.paymentMethod || 'Check Deposit' }}</div>
                  <div class="font-mono text-[10px] text-emerald-700" *ngIf="getLatestPayment(batch)?.referenceCode">
                    Ref: {{ getLatestPayment(batch)?.referenceCode }}
                  </div>
                  <div class="text-[10px] text-slate-400">
                    Paid: {{ (batch.paidDate || getLatestPayment(batch)?.paymentDate || batch.creationDate) | date:'mediumDate' }}
                  </div>
                </td>

                <!-- Col 5: Trips -->
                <td class="text-center font-bold text-slate-800 font-mono text-xs">{{ batch.tripIds.length }}</td>

                <!-- Col 6: Weight -->
                <td class="text-right font-mono text-xs tabular-nums text-slate-700">{{ batch.totalWeight | number:'1.2-2' }} T</td>

                <!-- Col 7: Settled Amount -->
                <td class="text-right font-mono font-bold text-xs tabular-nums text-emerald-700">
                  ₱{{ (batch.totalPayable ?? batch.grossFreight) | number:'1.2-2' }}
                </td>

                <!-- Col 8: Status Badge -->
                <td class="text-center">
                  <span class="badge bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold tracking-wider uppercase inline-flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>PAID IN FULL</span>
                  </span>
                </td>

                <!-- Col 9: Actions -->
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

                    <!-- View Statement Detail -->
                    <a [routerLink]="['/billings', batch.id]" class="btn-secondary text-slate-700 hover:text-slate-900 text-xs px-2 py-1.5" title="View Statement Document">
                      <span class="material-symbols-outlined text-[15px]">visibility</span>
                    </a>
                  </div>
                </td>
              </tr>

              <tr *ngIf="paginatedBatches().length === 0">
                <td colspan="9" class="text-center py-12 text-slate-500 font-medium bg-slate-50/50">
                  <div class="mb-2">
                    <span class="material-symbols-outlined text-[36px] text-slate-300 mx-auto mb-2">savings</span>
                    <span class="text-lg font-bold text-slate-700 block">No settled billing statements yet</span>
                  </div>
                  <div class="text-sm">
                    Statements will appear here once recorded as fully paid from the <a routerLink="/billings" class="font-bold text-blue-700 hover:underline">Active Billings</a> page.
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
  `
})
export class PaidBillingsComponent {
  billingStore = inject(BillingStore);
  dispatchStore = inject(DispatchStore);
  router = inject(Router);
  Math = Math;

  // Search & Filter State
  searchBillingNumber = signal('');
  searchClient = signal('');

  // Pagination State
  currentPage = signal(1);
  pageSize = signal(15);

  paidBatches = computed(() => this.billingStore.paidBatches());

  totalSettledAmount = computed(() => {
    return this.paidBatches().reduce((sum, b) => sum + (b.totalPayable ?? b.grossFreight ?? 0), 0);
  });

  totalWeightCleared = computed(() => {
    return this.paidBatches().reduce((sum, b) => sum + (b.totalWeight || 0), 0);
  });

  totalBagsCleared = computed(() => {
    return this.paidBatches().reduce((sum, b) => sum + (b.totalBags || 0), 0);
  });

  totalTripsCleared = computed(() => {
    return this.paidBatches().reduce((sum, b) => sum + (b.tripIds?.length || 0), 0);
  });

  availableClients = computed(() => {
    const clients = new Set<string>();
    this.paidBatches().forEach(b => {
      if (b.client) clients.add(b.client);
    });
    return Array.from(clients).sort();
  });

  filteredBatches = computed(() => {
    let list = this.paidBatches();
    const billingNum = this.searchBillingNumber().trim().toLowerCase();
    const client = this.searchClient().trim();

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

  clearFilters() {
    this.searchBillingNumber.set('');
    this.searchClient.set('');
    this.currentPage.set(1);
  }

  getLatestPayment(batch: BillingBatch) {
    const payments = this.billingStore.payments().filter(p => p.billingBatchId === batch.id && p.status === 'CONFIRMED');
    return payments.length > 0 ? payments[payments.length - 1] : null;
  }

  async downloadCargillExcel(batch: BillingBatch) {
    const trips = this.dispatchStore.trips().filter(t => 
      (batch.tripIds || []).includes(t.id) || t.billingBatchId === batch.id
    );
    await CargillBillingExcelBuilder.buildAndDownload(batch, trips);
  }
}
